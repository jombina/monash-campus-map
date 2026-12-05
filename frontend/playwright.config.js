import { defineConfig } from '@playwright/test'

// Phone-size end-to-end pass against the dev server (:5173 proxies the API to :8000).
export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  expect: { timeout: 15000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    geolocation: { latitude: 3.06417, longitude: 101.59996 }, // outside Auditorium 2
    permissions: ['geolocation'],
    hasTouch: true,
    isMobile: true,
  },
  projects: [
    { name: 'phone-390', use: { viewport: { width: 390, height: 844 } } },
    { name: 'phone-360', use: { viewport: { width: 360, height: 740 } } },
  ],
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 60000 },
})
