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
    const button = page.getByRole("button", { name: title, exact: true });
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

test("multi-image carousels autoplay every 4s, loop, support drag/keyboard, pause on hover/focus/tab/offscreen", async t => {
  const page = await openPortfolio(t, { reducedMotion: "no-preference", viewport: { width: 1280, height: 800 } });
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"));
  await page.evaluate(() => document.querySelector("#works").scrollIntoView({ behavior: "instant" }));
  await page.waitForSelector('#works section[data-visible=true]');
  await page.waitForSelector('#works article[data-active=true] h3:has-text("QuillPocket")');
  await page.clock.runFor(0);

  const notesDot = page.getByRole("button", { name: "Notes workspace" });
  const tasksDot = page.getByRole("button", { name: "My Tasks workspace" });
  const visibleImg = () => page.locator('#works [role="region"] img[aria-hidden=false]');
  const activeProject = () => page.locator('#works article[data-active=true] h3').textContent();

  // No visible pause button and no previous/next arrow buttons or hitboxes.
  assert.equal(await page.getByRole("button", { name: /pause slideshow|play slideshow/i }).count(), 0);
  assert.equal(await page.locator('#works [aria-label^="Previous "]').count(), 0);
  assert.equal(await page.locator('#works [aria-label^="Next "]').count(), 0);
  const regionBox = await page.locator('#works [role="region"]').boundingBox();
  const edgeHits = await page.evaluate(({ x, y, width, height }) => {
    const left = document.elementFromPoint(x + 28, y + height / 2)?.closest("button");
    const right = document.elementFromPoint(x + width - 28, y + height / 2)?.closest("button");
    return [Boolean(left), Boolean(right)];
  }, regionBox);
  assert.deepEqual(edgeHits, [false, false]);

  // Frame size stays identical across slide transitions (zero layout shift).
  const initialBox = regionBox;

  // Both local QuillPocket images decode with non-zero dimensions.
  const sizes = await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('#works [role="region"] img[alt]:not([alt=""])')];
    for (const img of imgs) {
      img.loading = "eager";
      await img.decode();
    }
    return imgs.map(img => [img.naturalWidth, img.naturalHeight]);
  });
  assert.equal(sizes.length, 2);
  for (const [w, h] of sizes) assert.ok(w > 0 && h > 0);

  // Autoplays every 4s and wraps continuously back to slide 0.
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");
  assert.match(await visibleImg().getAttribute("alt"), /Notes workspace$/);
  await page.clock.runFor(3999);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");
  await page.clock.runFor(1);
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");
  assert.match(await visibleImg().getAttribute("alt"), /My Tasks workspace$/);
  assert.deepEqual(await page.locator('#works [role="region"]').boundingBox(), initialBox);
  await page.clock.runFor(4000);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");

  // Desktop mouse drag works in both directions, wraps, resets timer, and never changes project.
  const drag = async (dx) => {
    const cx = regionBox.x + regionBox.width / 2;
    const cy = regionBox.y + regionBox.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + dx / 2, cy, { steps: 3 });
    await page.mouse.move(cx + dx, cy, { steps: 3 });
    await page.mouse.up();
  };
  await drag(-140);
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");
  assert.equal(await activeProject(), "QuillPocket");
  await drag(140);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");
  assert.equal(await activeProject(), "QuillPocket");
  await drag(140);
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");
  await page.mouse.move(10, 10);
  await page.clock.runFor(3000);
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");
  await page.clock.runFor(1000);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");

  // Hover pauses autoplay; leaving starts a fresh 4s timer.
  await page.locator('#works [role="region"]').hover();
  await page.clock.runFor(6000);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");
  await page.mouse.move(10, 10);
  await page.clock.runFor(3000);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");
  await page.clock.runFor(1000);
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");

  // Keyboard focus pauses autoplay, ArrowRight/ArrowLeft navigate, Escape toggles stop.
  await page.getByRole("button", { name: "Artista", exact: true }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");
  await page.clock.runFor(6000);
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "QuillPocket", exact: true }).focus();
  await page.clock.runFor(8000);
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");

  // Re-enable via Escape while focused inside, then blur to verify resume.
  await page.getByRole("button", { name: "Artista", exact: true }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "QuillPocket", exact: true }).focus();
  await page.clock.runFor(4000);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");

  // Inactive tab pauses autoplay; returning resumes with a fresh 4s timer.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(8000);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(3000);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");
  await page.clock.runFor(1000);
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");

  // Clinic Management (3 images) has its own independent carousel with autoplay and drag, zero arrow buttons.
  await page.getByRole("button", { name: "Clinic Management", exact: true }).click();
  await page.waitForSelector('#works article[data-active=true] h3:has-text("Clinic")');
  await page.clock.runFor(0);
  assert.equal(await page.locator('#works [aria-label^="Previous "]').count(), 0);
  assert.equal(await page.locator('#works [aria-label^="Next "]').count(), 0);
  assert.match(await visibleImg().getAttribute("alt"), /Patient records$/);
  await drag(140);
  assert.match(await visibleImg().getAttribute("alt"), /Sign in$/);
  assert.equal(await activeProject(), "Clinic Management");
  await drag(-140);
  assert.match(await visibleImg().getAttribute("alt"), /Patient records$/);
  await page.mouse.move(10, 10);
  await page.clock.runFor(4000);
  assert.match(await visibleImg().getAttribute("alt"), /Billing$/);

  // Returning to QuillPocket preserves its independent slide (My Tasks).
  await page.getByRole("button", { name: "QuillPocket", exact: true }).click();
  await page.waitForSelector('#works article[data-active=true] h3:has-text("QuillPocket")');
  assert.match(await visibleImg().getAttribute("alt"), /My Tasks workspace$/);

  // Single-image project (Artista) renders without carousel controls or region.
  await page.getByRole("button", { name: "Artista", exact: true }).click();
  await page.waitForSelector('#works article[data-active=true] h3:has-text("Artista")');
  assert.equal(await page.locator('#works [role="region"]').count(), 0);
  assert.equal(await page.locator('#works [aria-label^="Previous "]').count(), 0);
  assert.equal(await page.locator('#works [aria-label^="Next "]').count(), 0);

  // Scrolling offscreen (keeping QuillPocket selected) pauses autoplay until returning.
  await page.getByRole("button", { name: "QuillPocket", exact: true }).click();
  await page.waitForSelector('#works article[data-active=true] h3:has-text("QuillPocket")');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForSelector('#works section[data-visible=false]', { state: "attached" });
  await page.clock.runFor(10000);
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");
  await page.evaluate(() => document.querySelector("#works").scrollIntoView({ behavior: "instant" }));
  await page.waitForSelector('#works section[data-visible=true]');
  await page.clock.runFor(4000);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");
});

test("carousels support mobile swipe, respect reduced motion, and ignore small gestures", async t => {
  const page = await openPortfolio(t, { hasTouch: true, viewport: { width: 390, height: 844 } });
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"));
  await page.evaluate(() => document.querySelector("#works").scrollIntoView({ behavior: "instant" }));
  await page.waitForSelector('#works section[data-visible=true]');
  await page.waitForSelector('#works article[data-active=true] h3:has-text("QuillPocket")');
  await page.clock.runFor(0);

  const notesDot = page.getByRole("button", { name: "Notes workspace" });
  const tasksDot = page.getByRole("button", { name: "My Tasks workspace" });

  // Reduced motion disables autoplay while keeping manual controls usable.
  await page.clock.runFor(10000);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");

  // Helper to dispatch pointer swipe across the viewport.
  async function swipe(dx, dy = 0) {
    const box = await page.locator('#works [role="region"]').boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.evaluate(({ x, y, dx, dy }) => {
      const target = document.elementFromPoint(x, y);
      target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: x, clientY: y }));
      target.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: x + dx / 2, clientY: y + dy / 2 }));
      target.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: x + dx, clientY: y + dy }));
      target.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: x + dx, clientY: y + dy }));
    }, { x, y, dx, dy });
  }

  // Minor gesture does not navigate.
  await swipe(-10, 0);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");

  // Swipe left moves forward; swipe right moves back.
  await swipe(-120, 0);
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");
  await swipe(120, 0);
  assert.equal(await notesDot.getAttribute("aria-pressed"), "true");

  // Tap pagination dot works.
  await tasksDot.tap();
  assert.equal(await tasksDot.getAttribute("aria-pressed"), "true");
});

test("project navigation suns only respond inside their circular surface", async t => {
  const page = await openPortfolio(t, { viewport: { width: 1440, height: 900 } });
  await page.evaluate(() => document.querySelector("#works").scrollIntoView({ behavior: "instant" }));
  await page.waitForSelector('#works article[data-active=true] h3:has-text("QuillPocket")');

  const activeTitle = () => page.locator("#works article[data-active=true] h3").textContent();
  const names = ["QuillPocket", "Clinic Management", "Artista"];

  // Probe every sun individually using real document.elementFromPoint, cursor, hover, and clicks.
  for (let i = 0; i < names.length; i++) {
    const targetName = names[i];
    const startName = i === 0 ? "Artista" : "QuillPocket";
    await page.getByRole("button", { name: startName, exact: true }).click();
    await page.waitForFunction(n => document.querySelector("#works article[data-active=true] h3").textContent === n, startName);

    const sun = page.getByRole("button", { name: targetName, exact: true });
    const metrics = await sun.evaluate(el => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const radius = r.width / 2;
      const numEl = el.parentElement.querySelector("span");
      const nameEl = el.parentElement.querySelectorAll("span")[1];
      const nr = numEl.getBoundingClientRect();
      const tr = nameEl.getBoundingClientRect();
      const hit = (x, y) => {
        const node = document.elementFromPoint(x, y);
        return { isSun: node === el, cursor: node ? getComputedStyle(node).cursor : null };
      };
      return {
        cx, cy, radius,
        center: hit(cx, cy),
        insideEdge: hit(cx + radius - 2, cy),
        outsideRight: hit(cx + radius + 3, cy),
        outsideLeft: hit(cx - radius - 3, cy),
        outsideTop: hit(cx, cy - radius - 3),
        outsideBottom: hit(cx, cy + radius + 3),
        outerRing: hit(cx + radius * 1.35, cy),
        farLeft: hit(cx - 100, cy),
        farRight: hit(cx + 100, cy),
        above: hit(cx, cy - 35),
        below: hit(cx, cy + 35),
        cornerTL: hit(r.left + 1, r.top + 1),
        cornerTR: hit(r.right - 1, r.top + 1),
        cornerBL: hit(r.left + 1, r.bottom - 1),
        cornerBR: hit(r.right - 1, r.bottom - 1),
        number: hit(nr.left + nr.width / 2, nr.top + nr.height / 2),
        title: hit(tr.left + tr.width / 2, tr.top + tr.height / 2),
        points: {
          farLeft: [cx - 100, cy],
          farRight: [cx + 100, cy],
          outsideRight: [cx + radius + 3, cy],
          above: [cx, cy - 35],
          outerRing: [cx + radius * 1.35, cy],
          cornerTL: [r.left + 1, r.top + 1],
          number: [nr.left + nr.width / 2, nr.top + nr.height / 2],
          title: [tr.left + tr.width / 2, tr.top + tr.height / 2],
          insideEdge: [cx + radius - 2, cy],
        },
      };
    });

    // Hit testing and pointer cursor must match ONLY the visible circle.
    assert.equal(metrics.center.isSun, true, `${targetName} center`);
    assert.equal(metrics.center.cursor, "pointer", `${targetName} center cursor`);
    assert.equal(metrics.insideEdge.isSun, true, `${targetName} insideEdge`);

    for (const key of [
      "outsideRight", "outsideLeft", "outsideTop", "outsideBottom",
      "outerRing", "farLeft", "farRight", "above", "below",
      "cornerTL", "cornerTR", "cornerBL", "cornerBR",
      "number", "title",
    ]) {
      assert.equal(metrics[key].isSun, false, `${targetName} ${key} should not hit sun`);
      assert.notEqual(metrics[key].cursor, "pointer", `${targetName} ${key} cursor should not be pointer`);
    }

    // Real mouse clicks outside the circle must leave selection unchanged.
    for (const [label, [x, y]] of Object.entries(metrics.points)) {
      if (label === "insideEdge") continue;
      await page.mouse.click(x, y);
      assert.equal(await activeTitle(), startName, `${targetName} click ${label} changed selection`);
    }

    // Clicking inside the circular edge must select the project.
    await page.mouse.click(...metrics.points.insideEdge);
    await page.waitForFunction(n => document.querySelector("#works article[data-active=true] h3").textContent === n, targetName);
  }

  // Connecting line midpoint between sun 0 and sun 1 must not trigger selection.
  await page.getByRole("button", { name: "QuillPocket", exact: true }).click();
  await page.waitForFunction(() => document.querySelector("#works article[data-active=true] h3").textContent === "QuillPocket");
  const midLine = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('#works [aria-labelledby^="works-project-"]')];
    const r0 = btns[0].getBoundingClientRect();
    const r1 = btns[1].getBoundingClientRect();
    const x = (r0.left + r0.width / 2 + r1.left + r1.width / 2) / 2;
    const y = r0.top + r0.height / 2;
    return [x, y];
  });
  await page.mouse.click(...midLine);
  assert.equal(await activeTitle(), "QuillPocket");
});
