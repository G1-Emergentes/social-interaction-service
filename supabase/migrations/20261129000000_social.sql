-- Social Interactions database. Users live in IAM: user_id is a logical reference, no FK.
-- Only the service (secret key) reaches these objects; RLS stays on with no policies.

create table public.social_profiles (
    user_id uuid primary key,
    username text not null unique check (username ~ '^[a-z0-9_.]{3,30}$'),
    display_name text not null check (length(btrim(display_name)) between 1 and 80),
    bio text not null default '' check (length(bio) <= 200),
    created_at timestamptz not null default now()
);

create table public.social_posts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.social_profiles(user_id),
    caption text not null default '' check (length(caption) <= 500),
    image_path text not null,
    -- Snapshot of the shared pieces, so a post survives changes in the author's closet.
    pieces jsonb not null default '[]'::jsonb check (jsonb_typeof(pieces) = 'array'),
    created_at timestamptz not null default now(),
    deleted_at timestamptz
);
create index social_posts_recent on public.social_posts(created_at desc) where deleted_at is null;
create index social_posts_author on public.social_posts(user_id, created_at desc) where deleted_at is null;

create table public.social_follows (
    follower_id uuid not null references public.social_profiles(user_id),
    followee_id uuid not null references public.social_profiles(user_id),
    created_at timestamptz not null default now(),
    primary key (follower_id, followee_id),
    check (follower_id <> followee_id)
);
create index social_follows_followee on public.social_follows(followee_id);

create table public.social_likes (
    post_id uuid not null references public.social_posts(id),
    user_id uuid not null references public.social_profiles(user_id),
    created_at timestamptz not null default now(),
    primary key (post_id, user_id)
);
create index social_likes_user on public.social_likes(user_id);

create table public.social_saves (
    post_id uuid not null references public.social_posts(id),
    user_id uuid not null references public.social_profiles(user_id),
    created_at timestamptz not null default now(),
    primary key (post_id, user_id)
);
create index social_saves_user on public.social_saves(user_id);

create table public.social_comments (
    id uuid primary key default gen_random_uuid(),
    post_id uuid not null references public.social_posts(id),
    user_id uuid not null references public.social_profiles(user_id),
    body text not null check (length(btrim(body)) between 1 and 300),
    created_at timestamptz not null default now(),
    deleted_at timestamptz
);
create index social_comments_post on public.social_comments(post_id, created_at) where deleted_at is null;
create index social_comments_user on public.social_comments(user_id);

alter table public.social_profiles enable row level security;
alter table public.social_posts enable row level security;
alter table public.social_follows enable row level security;
alter table public.social_likes enable row level security;
alter table public.social_saves enable row level security;
alter table public.social_comments enable row level security;
revoke all on public.social_profiles, public.social_posts, public.social_follows,
    public.social_likes, public.social_saves, public.social_comments from anon, authenticated;

-- One query for the feed, the following tab, saved looks, a profile's looks, search and one post.
create function public.social_feed(
    p_viewer uuid, p_mode text, p_author uuid, p_post uuid, p_query text,
    p_before timestamptz, p_limit int)
returns jsonb language sql stable security invoker set search_path = '' as $$
    select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc), '[]'::jsonb)
    from (
        select p.id, p.caption, p.image_path, p.pieces, p.created_at,
            jsonb_build_object('user_id', a.user_id, 'username', a.username,
                               'display_name', a.display_name) as author,
            (select count(*) from public.social_likes l where l.post_id = p.id) as likes,
            (select count(*) from public.social_comments c
              where c.post_id = p.id and c.deleted_at is null) as comments,
            exists (select 1 from public.social_likes l
                     where l.post_id = p.id and l.user_id = p_viewer) as liked,
            exists (select 1 from public.social_saves s
                     where s.post_id = p.id and s.user_id = p_viewer) as saved,
            p.user_id = p_viewer as mine
        from public.social_posts p
        join public.social_profiles a on a.user_id = p.user_id
        where p.deleted_at is null
          and (p_post is null or p.id = p_post)
          and (p_author is null or p.user_id = p_author)
          and (p_before is null or p.created_at < p_before)
          and (p_mode <> 'following' or exists (select 1 from public.social_follows f
                where f.follower_id = p_viewer and f.followee_id = p.user_id))
          and (p_mode <> 'saved' or exists (select 1 from public.social_saves s
                where s.user_id = p_viewer and s.post_id = p.id))
          and (p_query is null
               or position(lower(p_query) in lower(p.caption)) > 0
               or position(lower(p_query) in lower(a.username)) > 0
               or position(lower(p_query) in lower(a.display_name)) > 0)
        order by p.created_at desc
        limit least(greatest(p_limit, 1), 50)
    ) t
$$;

-- Profile search (p_user null) and one profile (p_user set).
create function public.social_people(p_viewer uuid, p_query text, p_user uuid, p_limit int)
returns jsonb language sql stable security invoker set search_path = '' as $$
    select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.display_name), '[]'::jsonb)
    from (
        select a.user_id, a.username, a.display_name, a.bio,
            (select count(*) from public.social_follows f where f.followee_id = a.user_id) as followers,
            (select count(*) from public.social_follows f where f.follower_id = a.user_id) as following,
            (select count(*) from public.social_posts p
              where p.user_id = a.user_id and p.deleted_at is null) as looks,
            exists (select 1 from public.social_follows f
                     where f.follower_id = p_viewer and f.followee_id = a.user_id) as followed,
            a.user_id = p_viewer as me
        from public.social_profiles a
        where (p_user is null or a.user_id = p_user)
          and (p_query is null
               or position(lower(p_query) in lower(a.username)) > 0
               or position(lower(p_query) in lower(a.display_name)) > 0)
        order by a.display_name
        limit least(greatest(p_limit, 1), 50)
    ) t
$$;

revoke all on function public.social_feed(uuid, text, uuid, uuid, text, timestamptz, int)
    from public, anon, authenticated;
revoke all on function public.social_people(uuid, text, uuid, int) from public, anon, authenticated;
grant execute on function public.social_feed(uuid, text, uuid, uuid, text, timestamptz, int) to service_role;
grant execute on function public.social_people(uuid, text, uuid, int) to service_role;

-- Private bucket: the service signs short-lived links for signed-in users.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('social-images', 'social-images', false, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
