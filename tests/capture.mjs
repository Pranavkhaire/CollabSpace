import { chromium } from "playwright-core";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
await p.goto("http://localhost:3000");
await p.waitForSelector("h1");
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: "docs/landing.png" });
await p.setViewportSize({ width: 390, height: 844 });
await p.screenshot({ path: "/tmp/mobile.png" });
await b.close();
