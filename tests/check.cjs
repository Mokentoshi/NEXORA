const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: "reduce",
      deviceScaleFactor: Number(process.env.SCALE || 1),
    });
    const base = "http://127.0.0.1:" + (process.env.QA_PORT || 3731);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log("Error", e.message);
    });
    p.on("console", (m) => {
      if (["warning", "error"].includes(m.type()))
        console.log(m.type(), m.text().slice(0, 200));
    });
    p.setDefaultTimeout(7500);
    const click = (s) => p.locator(s).first().click(),
      nav = (i) => click("nav>div:nth-child(" + i + ") button");
    const wait = async () => {
      await p.waitForTimeout(500);
      await p.evaluate(() => document.fonts.ready);
    };
    const shot = async (n) => {
      await wait();
      await p.mouse.move(1, 1);
      await p.screenshot({ path: "case/" + n + ".png", fullPage: true });
    };
    fs.mkdirSync("case", { recursive: true });
    await p.goto(base, { timeout: 60000 });
    await p.locator(".cards").waitFor({ timeout: 20000 });
    await shot("dashboard");
    console.log((await p.locator("main").innerText()).slice(0, 1100));
    await click('[aria-label="Сменить тему"]');
    await shot("night");
    await click(".insight button");
    await shot("analyst");
    await click('[aria-label="Сменить тему"]');
    await nav(3);
    await p.fill('input[placeholder*="продажи"]', "Продажи за месяц");
    await shot("reports");
    await nav(2);
    await shot("forecast");
    await nav(5);
    await shot("alerts");
    await nav(6);
    await shot("team");
    await nav(1);
    for (const width of [1280, 1080, 860, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await wait();
      const scroll = await p.evaluate(
        () => document.documentElement.scrollWidth,
      );
      console.log("viewport", width, scroll);
      assert.equal(scroll, width);
      if (width === 390 || width === 320) await shot("mobile" + width);
    }
    await click('[aria-label="Меню"]');
    await nav(3);
    await wait();
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      320,
    );
    for (const n of [2,4,5,6]) {
      await click('[aria-label="Меню"]');
      await nav(n);
      await wait();
      const width=await p.evaluate(()=>document.documentElement.scrollWidth)
      console.log("mobile section",n,width)
      assert.equal(width,320)
    }
    await p.setViewportSize({width:390,height:844})
    await click('[aria-label="Меню"]');await nav(4);
    await click('[aria-label="Сменить тему"]');await shot('mobileAI')
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
