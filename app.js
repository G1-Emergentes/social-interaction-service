// Composition root: the only place that knows which adapter implements each port.
import express from 'express';
import { PostCommandService } from './post/application/PostCommandService.js';
import { PostQueryService } from './post/application/PostQueryService.js';
import { SupabasePostRepository } from './post/infrastructure/SupabasePostRepository.js';
import { postController } from './post/interfaces/PostController.js';
import { ProfileCommandService } from './profile/application/ProfileCommandService.js';
import { ProfileQueryService } from './profile/application/ProfileQueryService.js';
import { SupabaseProfileRepository } from './profile/infrastructure/SupabaseProfileRepository.js';
import { profileController } from './profile/interfaces/ProfileController.js';
import { apiDocumentation } from './shared/interfaces/apiDocumentation.js';
import { authenticate, errorHandler, unknownRoute } from './shared/interfaces/httpSupport.js';

/** db: Supabase client (tables and bucket); iam: identity provider; closet: outfit source. */
export function createApp({ db, iam, closet }) {
  const profiles = new SupabaseProfileRepository(db);
  const profileCommands = new ProfileCommandService(profiles);
  const posts = new SupabasePostRepository(db);
  const postQueries = new PostQueryService({ posts, storage: db });

  const api = express.Router();
  // The social profile is created on the first visit.
  api.use(authenticate(iam, (user) => profileCommands.ensure(user)));
  // Parsed after authentication, so strangers cannot make the service buffer large bodies.
  api.use(express.json({ limit: '12mb' }));
  profileController(api, { commands: profileCommands, queries: new ProfileQueryService(profiles) });
  postController(api, {
    commands: new PostCommandService({ posts, queries: postQueries, outfits: closet, storage: db }),
    queries: postQueries,
  });

  const app = express();
  app.disable('x-powered-by');
  app.get('/health', (_req, res) => res.type('text').send('ok'));
  apiDocumentation(app);
  app.use('/api/v1/social', api);
  app.use(unknownRoute);
  app.use(errorHandler);
  return app;
}
