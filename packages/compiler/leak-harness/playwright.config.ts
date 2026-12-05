import { defineConfig, devices } from '@playwright/test';
import { BASE_URL } from './tests/server';

export default defineConfig({
    testDir: './tests',
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    workers: 1,
    reporter: 'list',
    globalSetup: './tests/global-setup.ts',
    globalTeardown: './tests/global-teardown.ts',
    use: {
        baseURL: BASE_URL,
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
