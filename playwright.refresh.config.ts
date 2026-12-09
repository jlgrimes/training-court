import { defineConfig, devices } from '@playwright/test';

const backend = 'http://127.0.0.1:3199';

export default defineConfig({
  testDir: './e2e/refresh',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:3198',
    locale: 'ja-JP',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node e2e/refresh/supabase.cjs',
      url: backend,
    },
    {
      command: 'npm run dev -- --port 3198 --hostname 127.0.0.1',
      url: 'http://127.0.0.1:3198',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: backend,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'local-refresh-test-key',
      },
    },
  ],
});
