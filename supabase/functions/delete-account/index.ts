// "मेरा खाता और सारा डेटा मिटाइए" (spec 2026-12-27 login and coach, sections 4 and 8).
// Deletes the calling user. Every table's owner column references auth.users with ON DELETE CASCADE, so profiles,
// classes, memberships, stats, homework, progress, nudges and consents go with it. The service key lives only in
// Supabase's function secrets (SUPABASE_SERVICE_ROLE_KEY is set there by Supabase itself).
// Deployed with verify_jwt off (supabase/config.toml): it verifies the caller's token itself, below.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method' });

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jwt) return reply(401, { error: 'denied' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Who is asking comes from their own token, never from the request body.
  const { data, error } = await admin.auth.getUser(jwt);
  if (error || !data.user) return reply(401, { error: 'denied' });

  const gone = await admin.auth.admin.deleteUser(data.user.id);
  if (gone.error) return reply(500, { error: 'failed' });
  return reply(200, { ok: true });
});
