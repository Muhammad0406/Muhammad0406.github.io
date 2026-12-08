/* Cloud sync + reminders settings. Leave supabaseUrl / supabaseAnonKey empty and the app works
   exactly as before (local only, no sign-in). Fill them in after creating your Supabase project:
   Dashboard -> Project Settings -> API -> "Project URL" and the "anon public" key.
   These two values are PUBLIC by design (they are protected by Row Level Security), so it is safe to host this file.
   NEVER put the service_role key or the VAPID private key here. */
window.APP_CONFIG = {
  supabaseUrl: 'https://etoavcgvzxtbunpmuvzz.supabase.co',
  supabaseAnonKey: 'sb_publishable_URl9GEqTUPUGZTr8wLoBlA_NJyjg3jP',
  vapidPublicKey: 'BGFK1U37OWcnzZTo_juN92jWzvouF8PNF-St6klq2PwFnVTNAw24E6JYz-zvTYGS2yXgbOI3hs8IiDQlmaaZvIE'
};
