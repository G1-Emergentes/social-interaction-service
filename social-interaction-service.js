import { createApp } from './app.js';
import { DigitalClosetOutfitSource } from './post/infrastructure/DigitalClosetOutfitSource.js';
import { IamIdentityProvider } from './shared/infrastructure/IamIdentityProvider.js';
import { supabaseClient } from './shared/infrastructure/supabaseClient.js';

const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.error('Falta SUPABASE_URL o SUPABASE_SECRET_KEY en .env (ver .env.example).');
  process.exit(1);
}

const port = Number(process.env.PORT) || 8083;
createApp({
  db: supabaseClient(SUPABASE_URL, SUPABASE_SECRET_KEY),
  iam: new IamIdentityProvider(process.env.IAM_URL || 'http://127.0.0.1:8080'),
  closet: new DigitalClosetOutfitSource(process.env.CLOSET_URL || 'http://127.0.0.1:8081/api/v1'),
}).listen(port, '0.0.0.0', () => console.log(`Social Interactions en http://localhost:${port}`));
