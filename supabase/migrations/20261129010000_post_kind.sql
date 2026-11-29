-- What was shared: a photo, a saved outfit (its pieces) or an AI look with the pieces used.
alter table public.social_posts add column kind text not null default 'PHOTO'
    check (kind in ('PHOTO','OUTFIT','LOOK'));

create or replace function public.social_feed(
    p_viewer uuid, p_mode text, p_author uuid, p_post uuid, p_query text,
    p_before timestamptz, p_limit int)
returns jsonb language sql stable security invoker set search_path = '' as $$
    select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc), '[]'::jsonb)
    from (
        select p.id, p.kind, p.caption, p.image_path, p.pieces, p.created_at,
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
