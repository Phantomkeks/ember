import {defineConfig} from "@playwright/test";

export default defineConfig({
    testDir: "./tests/browser",
    timeout: 30000,
    fullyParallel: false,
    workers: 1,
    use: {
        baseURL: "http://localhost:4173",
        viewport: {width: 390, height: 844},
        isMobile: true,
        hasTouch: true,
        trace: "retain-on-failure",
        launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
            ? {executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}
            : {},
    },
    webServer: {
        command: "npm run build && node tests/serve.mjs",
        url: "http://localhost:4173",
        reuseExistingServer: !process.env.CI,
        timeout: 60000,
    },
});
