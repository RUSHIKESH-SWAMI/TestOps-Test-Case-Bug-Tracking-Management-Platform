import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE_URL = process.env.FRONTEND_URL || "http://127.0.0.1:5173";
const OUT_DIR = path.resolve(process.cwd(), "docs/screenshots");

fs.mkdirSync(OUT_DIR, { recursive: true });

async function run() {
  const launchOpts = { headless: true };
  if (fs.existsSync("/usr/bin/google-chrome")) {
    launchOpts.executablePath = "/usr/bin/google-chrome";
  }
  const browser = await chromium.launch(launchOpts);
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const shot = async (name) => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, name), fullPage: false });
    console.log(`Captured ${name}`);
  };

  // 1. Login page
  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await shot("01-login.png");

  // 2. Inline/Backend validation error on Login
  await page.fill('input[type="email"]', "admin@testops.dev");
  await page.fill('input[type="password"]', "WrongPass!");
  await page.click('button[type="submit"]');
  await page.waitForSelector('[role="alert"]');
  await shot("02-login-validation-error.png");

  // 3. Register page
  await page.goto(`${BASE_URL}/register`, { waitUntil: "networkidle" });
  await shot("03-register.png");

  // Login as Admin for full views
  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', "admin@testops.dev");
  await page.fill('input[type="password"]', "DemoPass123!");
  await page.click('button[type="submit"]');
  await page.waitForSelector('h1:has-text("Quality Dashboard")');
  await page.waitForTimeout(500);

  // 4. Dashboard desktop
  await shot("04-dashboard-desktop.png");

  // 5. Dashboard filtered by project ECOM
  const dashSelect = page.locator("select").first();
  const options = await dashSelect.locator("option").allTextContents();
  const ecomIdx = options.findIndex((t) => t.includes("ECOM"));
  if (ecomIdx > 0) {
    const val = await dashSelect.locator("option").nth(ecomIdx).getAttribute("value");
    if (val) {
      await dashSelect.selectOption(val);
      await page.waitForTimeout(400);
    }
  }
  await shot("05-dashboard-filtered.png");

  // 6. Projects (Admin view)
  await page.click('a[href="/projects"]');
  await page.waitForSelector('h1:has-text("Projects")');
  await page.waitForTimeout(400);
  await shot("06-projects-admin.png");

  // 7. Create Project modal
  await page.click('button:has-text("New Project")');
  await page.waitForSelector('[role="dialog"]');
  await shot("07-create-project-modal.png");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  // 8. Archive Confirm Dialog
  await page.click('button[aria-label="Archive PAY"]');
  await page.waitForSelector('[role="dialog"]');
  await shot("08-archive-confirm-dialog.png");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  const selectEcomProject = async () => {
    await page.waitForSelector('select option:has-text("ECOM")', { state: "attached" });
    const select = page.locator("select").first();
    const opts = await select.locator("option").allTextContents();
    const idx = opts.findIndex((t) => t.includes("ECOM"));
    if (idx >= 0) {
      const val = await select.locator("option").nth(idx).getAttribute("value");
      if (val) await select.selectOption(val);
    }
  };

  // 9. Test Cases view
  await page.click('a[href="/test-cases"]');
  await page.waitForSelector('h1:has-text("Test Cases")');
  await selectEcomProject();
  await page.waitForSelector('text=TC-ECOM-001');
  await shot("09-test-cases.png");

  // 10. Executions runner view
  await page.click('a[href="/executions"]');
  await page.waitForSelector('h1:has-text("Test Executions")');
  await selectEcomProject();
  await page.waitForSelector('text=v2.1.0 Release Candidate');
  await page.waitForTimeout(400);
  await shot("10-executions-runner.png");

  // 11. Bugs view + Bug Detail Modal
  await page.click('a[href="/bugs"]');
  await page.waitForSelector('h1:has-text("Bugs & Defects")');
  await selectEcomProject();
  await page.waitForSelector('text=BUG-ECOM-001');
  await page.click('text=Expired promo code triggers 500 error at checkout');
  await page.waitForSelector('[role="dialog"]');
  await page.waitForTimeout(400);
  await shot("11-bugs-detail-modal.png");
  await page.keyboard.press("Escape");

  // 12. Mobile responsive view (375px wide)
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await page.waitForSelector('h1:has-text("Quality Dashboard")');
  await page.click('button[aria-label="Toggle navigation menu"]');
  await shot("12-dashboard-mobile.png");

  await browser.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
