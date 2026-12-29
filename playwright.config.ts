import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  outputDir: 'test-screenshots',
  timeout: 60000,
  expect: { timeout: 15000 },
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4187',
    viewport: { width: 393, height: 852 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'logic',
      testMatch: ['**/assets.spec.ts', '**/storage.spec.ts', '**/analysis.spec.ts', '**/graphify.spec.ts'],
    },
    ...(['chromium', 'webkit', 'firefox'] as const).map((browserName) => ({
      name: browserName,
      testMatch: ['**/viewer.spec.ts', '**/creation.spec.ts', '**/items.spec.ts'],
      use: { browserName, channel: browserName === 'chromium' ? 'chromium' : undefined },
    })),
  ],
  webServer: {
    command:
      'npm run build:web && python3 -m http.server 4187 --bind 127.0.0.1 --directory .expo/web-test',
    url: 'http://127.0.0.1:4187',
    reuseExistingServer: false,
    timeout: 180000,
  },
});
