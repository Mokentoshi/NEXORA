const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 960 },
      reducedMotion: "reduce",
    });
    const url = "http://127.0.0.1:3731",
      api = url + "/api/workspace";
    p.setDefaultTimeout(7500);
    const click = (s) => p.locator(s).first().click(),
      nav = (i) => click("nav>div:nth-child(" + i + ") button");
    const waitPost = async (fn) => {
      const [r] = await Promise.all([
        p.waitForResponse(
          (r) => r.url() === api && r.request().method() === "POST",
        ),
        fn(),
      ]);
      assert.equal(
        r.status(),
        200,
        await r.text().then((x) => x.slice(0, 100)),
      );
      await p.waitForTimeout(300);
    };
    const post = (data) => p.request.post(api, { data });
    await p.goto(url);
    await p.locator(".cards").waitFor();
    await click(".kpi:nth-child(4)");
    assert.match(await p.locator(".graph h2").innerText(), /Конверсия/);
    await p.selectOption('[aria-label="Период"]', "7");
    await p.selectOption('[aria-label="Канал"]', "Реклама");
    await click(".compare");
    assert.equal(
      await p.locator(".compare").getAttribute("aria-pressed"),
      "false",
    );
    const download = p.waitForEvent("download");
    await click(".actions .primary");
    const path = await (await download).path();
    const lines = require("node:fs").readFileSync(path, "utf8").split("\r\n");
    assert.equal(lines.length, 8);
    assert.ok(lines[1].includes("Реклама"));
    await nav(4);
    await p.fill(".ask input", "Какая конверсия?");
    await click(".ask button");
    assert.match(await p.locator(".reply").last().innerText(), /заказов/);
    await nav(3);
    const title = "Тест " + Date.now();
    await p.fill('input[placeholder*="продажи"]', title);
    await click(".check input");
    await waitPost(() => click("form .primary"));
    await p.reload();
    await p.getByText(title, { exact: true }).click();
    assert.equal(await p.locator("thead th").count(), 4);
    await click('[aria-label="Удалить ' + title + '"]');
    await waitPost(() => click(".saved .danger"));
    assert.equal(
      (
        await post({
          action: "report",
          metrics: [],
          period: 5,
          title: "",
          channel: "Что",
        })
      ).status(),
      400,
    );
    await nav(6);
    const email = "test" + Date.now() + "@example.test";
    await p.fill("input[name=name]", "Тест QA");
    await p.fill("input[name=email]", email);
    await waitPost(() => click(".addTeam button"));
    assert.equal(
      (
        await post({ action: "member", email, name: "Тест QA", role: "viewer" })
      ).status(),
      409,
    );
    await waitPost(() =>
      p
        .locator('select[aria-label="Роль Тест QA"]')
        .last()
        .selectOption("editor"),
    );
    await waitPost(() => p.selectOption(".actor select", "viewer"));
    assert.equal(
      (
        await post({
          action: "report",
          metrics: ["revenue"],
          period: 30,
          channel: "Все каналы",
          title: "Тест",
        })
      ).status(),
      403,
    );
    assert.equal(
      (
        await post({
          action: "export",
          metrics: ["revenue"],
          period: 30,
          channel: "Все каналы",
        })
      ).status(),
      403,
    );
    await waitPost(() => p.selectOption(".actor select", "editor"));
    assert.equal(
      (await post({ action: "role", id: "viewer", role: "editor" })).status(),
      403,
    );
    await waitPost(() => p.selectOption(".actor select", "owner"));
    await nav(5);
    if (await p.locator(".signals .btn").count())
      await waitPost(() => click(".signals .btn"));
    assert.equal(await p.locator(".unread").count(), 0);
    await click(".event button");
    await p.locator(".cards").waitFor();
    console.log(
      "PASS metrics, compare, period, channel, CSV, assistant, report create/persist/delete, validation, member add/role/duplicate, viewer and analyst denial, alerts",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
