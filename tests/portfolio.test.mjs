import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { chromium, firefox } from "playwright";

let browser;
before(async () => { browser = await (process.env.BROWSER === "firefox" ? firefox : chromium).launch(); });
after(async () => { await browser?.close(); });

async function openPortfolio(t, options = {}) {
  const page = await browser.newPage({ reducedMotion: "reduce", ...options });
  const errors = [];
  page.setDefaultTimeout(5000);
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" && !message.text().includes("503")) errors.push(message.text());
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  // Only serve local build files. Even an unmatched email request cannot leave the browser.
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://portfolio.test") {
      errors.push("Unexpected external request to " + url.origin);
      return route.abort();
    }
    await route.fulfill({ path: "build" + (url.pathname === "/" ? "/index.html" : url.pathname) });
  });
  await page.goto("https://portfolio.test/");
  await page.waitForSelector("#contact");
  await page.evaluate(() => document.fonts.ready);
  return page;
}

test("sections and controls fit phone, tablet, desktop and zoomed viewports", async t => {
  const page = await openPortfolio(t, { hasTouch: true });
  for (const [width, height] of [
    [320,568], [360,640], [390,844], [844,390], [440,740], [441,740],
    [619,890], [620,900], [621,900], [767,1024], [768,1024], [800,920],
    [801,920], [820,910], [821,910], [850,1000], [851,1000], [1024,768],
    [1025,720], [1440,900], [667,375], [568,320], [740,510], [1280,450], [360,400],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    const clipped = await page.evaluate(() => {
      const issues = [];
      if (document.documentElement.scrollWidth > innerWidth) issues.push("page overflow");
      for (const el of document.querySelectorAll("h1,h2,h3,h4,a,button,p,strong,input,textarea,#home img,#skills img")) {
        if (!el.offsetWidth || el.closest("[inert]")) continue;
        const box = el.getBoundingClientRect();
        const section = el.closest("section").getBoundingClientRect();
        if (box.left < -1 || box.right > innerWidth + 1 || box.top < section.top - 1 || box.bottom > section.bottom + 1)
          issues.push(el.textContent || el.tagName);
      }
      const cards = [...document.querySelectorAll("[data-stage]")];
      cards.forEach((card, i) => {
        if (getComputedStyle(card, "::before").top !== "0px") issues.push("glow overflow");
        if (innerWidth < 768) {
          if (i && card.offsetTop <= cards[i-1].offsetTop + cards[i-1].offsetHeight)
            issues.push("stage overlap");
          return;
        }
        const box = card.getBoundingClientRect();
        const node = card.querySelector("[data-node]").getBoundingClientRect();
        const title = card.querySelector("h3");
        if (card.querySelector("li svg").getBoundingClientRect().left - box.left < 8)
          issues.push("missing tool inset");
        if (i < 3 && Math.abs(card.querySelector("li:last-child").getBoundingClientRect().top -
            cards[0].querySelector("li:last-child").getBoundingClientRect().top) > 1)
          issues.push("uneven tool rows");
        if (Math.abs(node.x + node.width / 2 - box.x - box.width / 2) > 1 ||
            getComputedStyle(title).textAlign !== "center") issues.push("off-center heading or node");
        if (card.offsetTop !== cards[0].offsetTop || card.scrollWidth > card.clientWidth)
          issues.push("misaligned or overflowing skills row");
      });
      return issues;
    });
    assert.deepEqual(clipped, [], width + "x" + height + " " + clipped.join(", "));
  }
  await page.locator("#works button").nth(1).tap();
  await page.waitForSelector('#works article[data-active=true] h3:has-text("Clinic")');
  await page.getByRole("button", { name: "Billing" }).tap();
  assert.equal(await page.locator('#works img[aria-hidden=false][alt$="Billing"]').count(), 1);
});

test("keyboard navigation, project selection and local assets", async t => {
  const page = await openPortfolio(t);
  for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").getAttribute("href"), "#about");
  assert.notEqual(await page.locator(":focus").evaluate(el => getComputedStyle(el).outlineStyle), "none");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/#about");
  await page.locator("#about a").click();
  await page.waitForURL("**/#contact");
  assert.equal(await page.locator("#skills a").getAttribute("href"), "https://buyout-challenge.vercel.app/");
  assert.equal(await page.getByText("View source").count(), 0);
  for (const title of ["QuillPocket", "Clinic Management", "Artista", "QuillPocket"]) {
    const button = page.locator("#works button").filter({ hasText: title });
    await button.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(name => document.querySelector("#works article[data-active=true] h3").textContent === name, title);
  }
  await page.evaluate(() => Promise.all([...document.images].map(img => {
    img.loading = "eager";
    return img.decode();
  })));
});

test("EmailJS validation, pending state, failure, retry and success", async t => {
  const page = await openPortfolio(t);
  let requests = 0, release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route("https://api.emailjs.com/**", async route => {
    requests++;
    await pending;
    await route.fulfill({ status: requests === 1 ? 503 : 200, body: "mock" });
  });
  const submit = page.locator("form button");
  const message = page.locator("textarea");
  const status = page.getByRole("status");
  await submit.click();
  await page.fill("[name=name]", "Test");
  await page.fill("[name=email]", "invalid");
  await message.fill("Hello");
  await submit.click();
  await page.fill("[name=email]", "example@example.test");
  await message.fill("   ");
  await submit.click();
  await status.filter({ hasText: "Please write a message" }).waitFor();
  assert.equal(requests, 0);
  await message.fill("Hello");
  await submit.click();
  await page.locator("form button:disabled").waitFor();
  assert.ok(await submit.isDisabled());
  await page.locator("form").evaluate(form => form.requestSubmit());
  release();
  await status.filter({ hasText: "Try again" }).waitFor();
  assert.equal(requests, 1);
  assert.equal(await message.inputValue(), "Hello");
  await submit.click();
  await status.filter({ hasText: "Message sent" }).waitFor();
  assert.equal(requests, 2);
  assert.equal(await message.inputValue(), "");
  await message.fill("New message");
  assert.equal(await status.textContent(), "");
});

test("Skills runs a full loop, synchronizes Data and pauses offscreen", async t => {
  const page = await openPortfolio(t, { reducedMotion: "no-preference", viewport: {width: 390, height: 844} });
  await page.evaluate(() => document.querySelector("#skills").scrollIntoView({ behavior: "instant" }));
  for (const stage of ["Interface", "API", "Data", "Ship", "Boardroom", "Interface"]) {
    await page.waitForFunction(name => document.querySelector("#skills [data-lit=true] h3")?.textContent === name, stage, { timeout: 10000 });
    if (stage === "Data") {
      await page.waitForFunction(() => {
        const card = document.querySelector('[data-stage][data-lit=true]');
        if (card?.querySelector("h3").textContent !== "Data") return false;
        const glow = getComputedStyle(card, "::before");
        return Number(glow.opacity) > 0 && Number(glow.opacity) < 1 &&
          new DOMMatrix(glow.transform).a < 1;
      }, null, { timeout: 1500 });
      const colors = await page.locator("[data-lit=true] strong").evaluateAll(nodes => nodes.map(n => getComputedStyle(n).color));
      assert.equal(colors.length, 2);
      assert.equal(colors[0], colors[1]);
    }
  }
  await page.evaluate(() => window.scrollTo({top: 0, behavior: "instant"}));
  await page.waitForSelector('#skills-flow[data-visible=false]');
  const dot = page.locator("[data-dot]");
  const position = await dot.getAttribute("style");
  await page.waitForTimeout(1200);
  assert.equal(await dot.getAttribute("style"), position);
});

test("a stalled delivery unlocks the form and never clears a newer draft", async t => {
  const page = await openPortfolio(t);
  await page.clock.install();
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route("https://api.emailjs.com/**", async route => {
    await pending;
    await route.fulfill({ status: 200, body: "mock" });
  });
  await page.fill("[name=name]", "Test");
  await page.fill("[name=email]", "example@example.test");
  await page.fill("textarea", "Hello");
  const request = page.waitForRequest("https://api.emailjs.com/**");
  await page.click("form button");
  await request;
  await page.clock.fastForward(31000);
  await page.getByRole("status").filter({hasText: "unconfirmed"}).waitFor();
  await page.fill("textarea", "Updated");
  const response = page.waitForResponse("https://api.emailjs.com/**");
  release();
  await response;
  assert.equal(await page.inputValue("textarea"), "Updated");
});

test("live labels shimmer without moving or duplicating the text", async t => {
  const page = await openPortfolio(t, { reducedMotion: "no-preference" });
  for (const text of ["pursuing", "Currently working on"]) {
    const label = page.getByText(text, { exact: true }).first();
    await label.scrollIntoViewIfNeeded();
    await page.waitForFunction(el => el.getAnimations().some(a => a.playState === "running"), await label.elementHandle());
    const frames = await label.evaluate(el => {
      const animation = el.getAnimations()[0];
      animation.pause();
      return [0, .4, .8, .99].map(progress => {
        animation.currentTime = progress * animation.effect.getTiming().duration;
        const { x, y, width, height } = el.getBoundingClientRect();
        return { bounds: [x, y, width, height], position: getComputedStyle(el).backgroundPosition };
      });
    });
    assert.equal(await label.textContent(), text);
    for (const frame of frames) assert.deepEqual(frame.bounds, frames[0].bounds);
    assert.notEqual(frames[0].position, frames[1].position);
    assert.notEqual(frames[1].position, frames[2].position);
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.ok(await label.evaluate(el => !el.getAnimations().length && getComputedStyle(el).color !== "rgba(0, 0, 0, 0)"));
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
});
