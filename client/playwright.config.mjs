import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
// The .NET API checkout: next to this repo (multirent-api, or nexorarent-api from before the
// rename) unless API_DIR says otherwise (CI checks it out there).
const siblingApi = ['multirent-api', 'nexorarent-api'].map((name) => path.join(here, '..', '..', name)).find((dir) => existsSync(dir));
const apiDir = path.resolve(process.env.API_DIR || siblingApi || path.join(here, '..', '..', 'multirent-api'));

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3003',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: [
    {
      command: `dotnet run --project "${path.join(apiDir, 'src', 'NexoraRent.Api')}" -c Release --no-launch-profile -- --urls http://127.0.0.1:5081`,
      url: 'http://127.0.0.1:5081/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        ...process.env,
        // Development allows the 127.0.0.1 origin for CORS and the refresh cookie checks.
        ASPNETCORE_ENVIRONMENT: 'Development',
        UPLOADS_DIR: path.join(here, 'test-results', 'uploads'),
      },
    },
    {
      command: 'npm run dev -- --hostname 127.0.0.1 --port 3003',
      url: 'http://127.0.0.1:3003',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        ...process.env,
        // As in production: the browser calls this site and Next.js forwards to the API.
        NEXT_PUBLIC_API_URL: '/api/v1',
        API_URL: 'http://127.0.0.1:5081',
        NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3003',
      },
    },
  ],
});
