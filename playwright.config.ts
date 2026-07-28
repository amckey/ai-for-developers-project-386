import { defineConfig, devices } from '@playwright/test'

const backendURL = 'http://127.0.0.1:3100'
const frontendURL = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['line'],
    ['html', { open: 'never' }],
  ],
  use: {
    baseURL: frontendURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      name: 'Rails API',
      command: 'cd backend && bundle exec rails server',
      url: `${backendURL}/api/v1/event-types`,
      env: {
        ...process.env,
        PORT: '3100',
        PIDFILE: 'tmp/pids/playwright-server.pid',
      },
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      name: 'Vite',
      command: 'cd frontend && ../node_modules/.bin/vite --host 127.0.0.1 --port 4173 --strictPort',
      url: frontendURL,
      env: {
        ...process.env,
        API_PROXY_TARGET: backendURL,
      },
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
  ],
})