// Only public values belong here (Supabase URL + anon key, the same ones the website ships).
// Expo inlines EXPO_PUBLIC_* at build time; set them in mobile/.env.local (gitignored).
export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  webUrl: process.env.EXPO_PUBLIC_WEB_URL ?? 'https://www.trainingcourt.app',
};

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);
