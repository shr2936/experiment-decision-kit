import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:8162' },
  webServer: {
    command: 'npm run build && npx vite preview --port 8162 --strictPort',
    url: 'http://localhost:8162',
    reuseExistingServer: false,
  },
});
