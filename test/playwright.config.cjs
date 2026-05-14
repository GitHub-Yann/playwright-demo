const { defineConfig, devices } = require('@playwright/test');
const authFile = './artifacts/.auth/admin.json';

module.exports = defineConfig({
  testDir: './e2e',
  timeout: 120000,
  expect: { timeout: 15000 },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: './artifacts/html-report', open: 'never' }]
  ],
  outputDir: './artifacts/test-results',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:7510',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [
    {
      name: 'setup',
      testMatch: /.*\.setup\.cjs/,
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          slowMo: process.env.E2E_HEADED === 'false' ? 0 : 180
        }
      }
    },
    {
      name: 'chromium',
      dependencies: ['setup'],
      testIgnore: /.*\.setup\.cjs/,
      use: {
        ...devices['Desktop Chrome'],
        storageState: authFile,
        launchOptions: {
          slowMo: process.env.E2E_HEADED === 'false' ? 0 : 180
        }
      }
    }
  ]
});
