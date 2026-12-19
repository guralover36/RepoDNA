import { test, expect } from "@playwright/test";
import JSZip from "jszip";
// @ts-ignore Local static server shared with Windows launcher
let server: import("node:http").Server;
test.beforeAll(async () => {
  // @ts-ignore Local static server
  server = (await import("./serve.mjs")).server;
});
test.afterAll(() => {
  server.close();
});
test("local workflow", async ({ page }) => {
  page.on("pageerror", (e) => console.log(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await page.goto("./");
  const click = (s: string) =>
    page.getByText(s, { exact: true }).first().click();
  const shot = async (name: string) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: "docs/" + name + ".png" });
  };
  await shot("home");
  for (const i of [0, 1, 2]) {
    await page.locator(".card").nth(i).click();
    await expect(page.locator(".node").first()).toBeVisible();
    await expect(page.locator(".react-flow__edge").first()).toBeAttached();
    await page.waitForTimeout(450);
    if (i === 0) await shot("graph");
    await page.locator(".node").nth(1).click();
    await click("View source");
    await expect(page.locator(".monaco-editor").first()).toBeVisible();
    await page.locator("nav button").nth(3).click();
    await expect(page.locator(".issue").first()).toBeVisible();
    await click("Overview");
    await expect(page.locator("tbody tr").first()).toBeVisible();
    await page.locator(".brand").click();
  }
  const zip = new JSZip();
  zip
    .file("sample/index.js", "import './bar'")
    .file("sample/bar.js", "export function bar(){}");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "test.zip",
      mimeType: "application/zip",
      buffer: await zip.generateAsync({ type: "nodebuffer" }),
    });
  await expect(page.locator(".node")).toHaveCount(2);
  for (const format of [
    "json",
    "png",
    "svg",
    "metrics csv",
    "diagnostics csv",
    "md",
  ]) {
    const wait = page.waitForEvent("download");
    await page.getByLabel("Export", { exact: true }).selectOption(format);
    const download = await wait;
    expect(await download.failure()).toBeNull();
  }
  await page.getByTitle("Switch theme").click();
  await expect(page.locator("body")).toHaveClass(/light/);
  await click("Compare");
  await page.locator("article select").selectOption("Market API");
  await expect(page.getByText(/Modified files/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("test.zip")).toBeVisible();
});

test("mobile explorer, directory import, filters and malformed input", async ({
  page,
}, info) => {
  const fs = await import("node:fs/promises");
  const folder = info.outputPath("fixture");
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(folder + "/app.py", "from other import sum_all");
  await fs.writeFile(
    folder + "/other.py",
    "def sum_all(items):\n    return sum(items)",
  );
  await page.goto("./");
  await page.locator("input[type=file]").last().setInputFiles(folder);
  await expect(page.locator(".node")).toHaveCount(2);
  await page.getByLabel("Graph mode").selectOption("Directories");
  await expect(page.locator(".node")).toHaveCount(1);
  await page.getByLabel("Graph mode").selectOption("Files");
  await page.getByText("Cycles", { exact: true }).click();
  await expect(page.getByText("No matching files")).toBeVisible();
  await page.getByText("Cycles", { exact: true }).click();
  await page.locator(".brand").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator(".card").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.locator(".card").first().click();
  await expect(page.locator(".node")).toHaveCount(9);
  await page.getByTitle("Explorer", { exact: true }).click();
  await page.getByPlaceholder("Find file or symbol").fill("checkout");
  await page.getByText("checkout.py", { exact: true }).first().click();
  await expect(page.locator(".bar b")).toContainText("checkout.py");
  await page.locator(".brand").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "broken.zip",
      mimeType: "application/zip",
      buffer: Buffer.from("invalid"),
    });
  await expect(page.getByRole("alert")).toBeVisible();
});
