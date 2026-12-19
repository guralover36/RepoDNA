import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/browser.spec.ts",
  use: {
    baseURL: "http://127.0.0.1:4391/RepoDNA/",
    channel: process.platform === "win32" ? "chrome" : undefined,
    viewport: { width: 1440, height: 900 },
  },
});
