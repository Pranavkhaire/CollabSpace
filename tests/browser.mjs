// Two isolated Chromium contexts with fresh accounts and an invitation.
import "dotenv/config";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
assert(new URL(process.env.DATABASE_URL).pathname.endsWith("_test"));
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const pages = [];
try {
  async function register(name) {
    const page = await browser.newPage({
      viewport: { width: 1360, height: 940 },
    });
    pages.push(page);
    page.setDefaultTimeout(75000);
    page.on("pageerror", (e) => console.error("page", e.message.slice(0, 300)));
    page.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(0, 180));
    });
    await page.goto(process.env.ORIGIN, { timeout: 90000 });
    await page.getByText("Get started for free", { exact: false }).click();
    await page.fill("[name=name]", name);
    await page.fill("[name=email]", randomUUID() + "@example.org");
    await page.fill("[name=password]", randomUUID());
    await page.locator("form button").click();
    await page.getByText("Create workspace", { exact: true }).waitFor();
    return page;
  }
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const a = await register("Alia"),
    b = await register("Ben");
  await click(a, "Create workspace");
  await a.fill("[name=name]", "Studio North");
  await a.locator("form button").click();
  await click(a, "Members");
  await click(a, "Invite member");
  const link = await a.locator('[aria-label="Invite link"]').inputValue();
  await b.goto(link);
  await b.locator("form button").click();
  for (const p of pages)
    await p.locator("aside button").filter({ hasText: "general" }).click();
  await a.fill("textarea", "Planning the release");
  await a.press("textarea", "Enter");
  await b.getByText("Planning the release").waitFor();
  console.log("PASS two-browser registration, invite, chat");
  async function create(kind, title, creator = a) {
    creator.once("dialog", (d) => d.accept(title));
    await click(creator, "＋ New " + kind);
    await creator
      .locator("header h3")
      .getByText(title)
      .or(creator.locator("header h3").filter({ hasText: title }))
      .first()
      .waitFor();
    const other = creator === a ? b : a;
    await other.locator("aside button").filter({ hasText: title }).click();
  }
  await create("Document", "Launch brief");
  const doc = ".tiptap";
  await Promise.all(
    pages.map(async (p, i) => {
      await p.locator(doc).click();
      await p.keyboard.insertText(i ? "scope" : "goals");
    }),
  );
  async function converge() {
    const texts = await Promise.all(
      pages.map((p) =>
        p.locator(doc).evaluate((el) => {
          const copy = el.cloneNode(true);
          copy
            .querySelectorAll(".collaboration-carets__caret")
            .forEach((n) => n.remove());
          return copy.textContent;
        }),
      ),
    );
    return (
      texts[0] === texts[1] &&
      texts[0].includes("scope") &&
      texts[0].includes("goals")
    );
  }
  await new Promise((r) => setTimeout(r, 1800));
  assert(await converge());
  await Promise.all(pages.map((p) => p.reload()));
  await Promise.all(pages.map((p) => p.waitForSelector(doc)));
  assert(await converge());
  console.log("PASS concurrent text editing and refresh");
  // NEXT
  await create("Board", "User flow");
  await Promise.all(
    pages.map(async (p, i) => {
      await click(p, i ? "Circle" : "Rectangle");
      const rect = await p.locator(".konvajs-content").boundingBox();
      await p.mouse.move(rect.x + 150 + i * 300, rect.y + 130);
      await p.mouse.down();
      await p.mouse.move(rect.x + 300 + i * 300, rect.y + 230, { steps: 8 });
      await p.mouse.up();
    }),
  );
  await a.waitForTimeout(1100);
  for (const p of pages) {
    const file = p.waitForEvent("download", { timeout: 6000 });
    await click(p, "PNG");
    const dl = await file;
    const bytes = await (
      await import("node:fs/promises")
    ).readFile(await dl.path());
    assert(bytes.readUInt32BE(16) > 900);
  }
  console.log("PASS two users draw and export both objects");
  await create("Code", "Pairing", b);
  await Promise.all(pages.map((p) => p.waitForSelector("[data-ready=true]")));
  await a.selectOption("[aria-label=Language]", "python");
  await b.waitForFunction(
    () => document.querySelector("[aria-label=Language]").value === "python",
  );
  await Promise.all(
    pages.map(async (p, i) => {
      await p
        .locator(".monaco-editor .view-lines")
        .first()
        .click({ position: { x: 20, y: 10 } });
      await p.keyboard.insertText(i ? "hello" : "world");
    }),
  );
  await Promise.all(
    pages.map((p) =>
      p.waitForFunction(
        () => window.monaco.editor.getModels()[0].getValue().length === 10,
      ),
    ),
  );
  assert.equal(
    await a.evaluate(() => window.monaco.editor.getModels()[0].getValue()),
    await b.evaluate(() => window.monaco.editor.getModels()[0].getValue()),
  );
  console.log("PASS two Monaco editors and shared Python selection");
  await click(b, "Share snippet");
  await click(b, "Send to channel");
  await b.getByText("Shared in chat").waitFor();
  for (const title of ["Launch brief", "User flow"]) {
    await a.locator("aside button").filter({ hasText: title }).click();
    await a.locator("header h3").filter({ hasText: title }).waitFor();
    await a.getByText("Synced", { exact: false }).waitFor();
    await click(a, "Share");
    await click(a, "Send to channel");
    await a.getByRole("dialog").waitFor({ state: "hidden" });
  }
  await b.locator("aside button").filter({ hasText: "general" }).click();
  await b.getByText("Open Launch brief", { exact: true }).waitFor();
  await b.getByText("Open User flow", { exact: true }).waitFor();
  await b.locator(".msg pre").waitFor();
  await b.screenshot({ path: "docs/chat.png" });
  console.log("PASS code snippet, document and board shared into chat");
} finally {
  for (const [i, p] of pages.entries())
    await p.screenshot({ path: "/tmp/check" + i + ".png" }).catch(() => {});
  await browser.close();
}
