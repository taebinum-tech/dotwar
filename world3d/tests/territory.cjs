const { open, ready, pixels, assert, root, world } = require("./browser.cjs");
(async () => {
    const { browser, page, errors } = await open({ viewport: { width: 900, height: 640 }, deviceScaleFactor: 2 });
    try {
        await page.addInitScript(() => {
            const results = { instances: 0, draws: 0, peak: 0, frames: 0 };
            window.metrics = results;
            const proto = WebGL2RenderingContext.prototype;
            const clear = proto.clear;
            const draw = proto.drawElementsInstanced;
            proto.clear = function(...args) {
                if (results.draws) {
                    results.frames++;
                    results.peak = Math.max(results.peak, results.draws);
                    results.draws = 0;
                }
                return clear.apply(this, args);
            };
            proto.drawElementsInstanced = function(...args) {
                results.draws++;
                results.instances += args[4];
                return draw.apply(this, args);
            };
        });
        await page.goto(root.href);
        await page.waitForURL(world);
        await page.locator("#overview:enabled").waitFor();
        assert.equal(await page.locator("#village, #dashboard-frame, #residents-toggle, #residents").count(), 0);
        assert.equal(await page.locator("#status").textContent(), "생존 병사 0명 · 영토 1개");
        assert.equal(await page.locator("#work").isVisible(), false);
        await page.locator("#query").fill("@demo_1");
        await page.locator("#lookup button").click();
        assert.match(await page.locator("#selection").textContent(), /공개 명부에서.+찾을 수 없어요/);
        assert.equal(await page.locator("#camera-mode").isDisabled(), true);
        assert.equal(await page.getByText("기존 월드", { exact: false }).count(), 0);
        const forces = page.locator("#forces-dialog");
        assert.equal(await forces.isVisible(), false);
        await page.locator("#open-forces").click();
        assert.equal(await forces.isVisible(), true);
        assert.equal(await page.locator("#forces-total").textContent(), "0명");
        assert.equal(await page.locator("#forces-alive").textContent(), "0명");
        assert.equal(await page.locator("#forces-dead").textContent(), "0명");
        assert.equal(await page.locator("#forces-empty").isVisible(), true);
        assert.equal(await page.getByText("공석", { exact: true }).count(), 5);
        assert.match(await page.locator("#forces-countdown").textContent(), /^\d+일 \d{2}:\d{2}:\d{2}$/);
        if (process.env.DOTWAR_FORCES_SCREENSHOT) await page.screenshot({ path: process.env.DOTWAR_FORCES_SCREENSHOT });
        await page.keyboard.press("Escape");
        assert.equal(await forces.isVisible(), false);
        assert.equal(await page.locator("#open-forces").evaluate(element => element === document.activeElement), true);
        const { testSoldiers: [model] } = await import("./soldier-fixture.mjs");
        const count = 12000;
        const soldiers = Array.from({ length: count }, (_, i) => ({
            ...model, name: undefined, soldierId: "DWS-" + String(i + 1).padStart(6, "0"),
            username: "stress_" + (i + 1), rank: i < 5 ? "commander" : "soldier"
        }));
        await page.route("**/data/soldiers.json", route => route.fulfill({ json: { version: 1, nextId: count + 1, soldiers } }));
        await ready(page);
        await page.waitForFunction(() => window.metrics.frames > 2);
        assert.equal(await page.locator("h1").textContent(), "현대시대");
        assert.equal(await page.locator("#status").textContent(), "생존 병사 12,000명 · 영토 1,500개");
        for (const id of ["DWS-011997", "DWS-005410", "DWS-012000"]) {
            await page.locator("#query").fill("stress_" + Number(id.slice(4)));
            await page.locator("#lookup button").click();
            assert.match(await page.locator("#selection").textContent(), new RegExp(id));
            assert.equal(await page.locator("#camera-mode").inputValue(), "third");
            await page.waitForFunction(() => window.metrics.frames > 2);
            assert.ok((await pixels(page)).length > 20, "Distant resident remains renderable in follow mode");
            await page.locator("#camera-mode").selectOption("first");
            await page.waitForTimeout(350);
            assert.ok((await pixels(page)).length > 4, "First-person camera renders the surrounding village");
            await page.locator("#overview").click();
        }
        const metrics = await page.evaluate(() => window.metrics);
        assert.ok(metrics.draws + metrics.peak > 20, JSON.stringify(metrics));
        assert.ok(metrics.peak < 400, JSON.stringify(metrics));
        assert.deepEqual(await page.locator("canvas").evaluate(canvas => [canvas.width, canvas.height]), [1350, 960]);
        assert.deepEqual(errors.filter(error => !error.includes("ERR_ABORTED")), []);
        console.log("Phase 4.9 stress PASS: 12,000 residents / 1,500 chunks, distant camera tracking and bounded draw calls.", metrics);

        await page.unroute("**/data/soldiers.json");
        soldiers.splice(10);
        soldiers[5] = { ...soldiers[5], username: "stress_9", platform: "tiktok" };
        soldiers[6] = { ...soldiers[6], platform: "tiktok" };
        const dead = soldiers[9];
        dead.status = "dead";
        dead.stats = { ...dead.stats, hp: 0 };
        await page.route("**/data/soldiers.json", route => route.fulfill({ json: { version: 1, nextId: count + 1, soldiers } }));
        await page.goto(root.href);
        await page.waitForURL(world);
        const instagram = page.locator("#query");
        const findMe = page.locator("#lookup button");
        await instagram.fill("stress_7");
        await findMe.click();
        assert.match(await page.locator("#selection").textContent(), /찾을 수 없어요/);
        await instagram.fill("@stress_10");
        await findMe.click();
        assert.match(await page.locator("#selection").textContent(), /@stress_10 · 전사/);
        assert.equal(await page.locator("#camera-mode").inputValue(), "free");
        await instagram.fill("https://instagram.com/");
        await findMe.click();
        assert.match(await page.locator("#selection").textContent(), /인스타그램 아이디를 입력/);
        await instagram.fill("@StReSs_9");
        await findMe.click();
        assert.match(await page.locator("#selection").textContent(), /@stress_9.*DWS-000009/);
        assert.equal(await page.locator("#camera-mode").inputValue(), "third");
        await page.locator("#open-forces").click();
        assert.equal(await page.locator("#forces-total").textContent(), "10명");
        assert.equal(await page.locator("#forces-alive").textContent(), "9명");
        assert.equal(await page.locator("#forces-dead").textContent(), "1명");
        assert.equal(await page.locator("#forces-empty").isVisible(), false);
        assert.equal(await page.locator("#forces-commanders li").count(), 5);
        assert.match(await page.locator("#forces-commanders li").first().textContent(), /불씨지기.*@stress_1/);

        const query = page.locator("#forces-query");
        const submit = page.locator("#forces-search button");
        await query.fill("DWS-000010");
        await submit.click();
        assert.match(await page.locator("#forces-results").textContent(), /이등병 · 전사/);
        assert.equal(await page.locator("#forces-results button").count(), 0);
        await query.fill("없음");
        await submit.click();
        assert.match(await page.locator("#forces-message").textContent(), /일치하는 공개 병사가 없어요/);
        await query.fill("instagram:@stress_9");
        await submit.click();
        assert.match(await page.locator("#forces-results").textContent(), /@stress_9.*DWS-000009/);
        await page.keyboard.press("Escape");
        await page.locator("#camera-mode").selectOption("first");
        await page.locator("#open-forces").click();
        await page.getByRole("button", { name: "3D 월드에서 보기" }).click();
        assert.equal(await forces.isVisible(), false);
        assert.equal(await page.locator("#camera-mode").inputValue(), "third");
        assert.match(await page.locator("#selection").textContent(), /@stress_9.*DWS-000009/);
        assert.deepEqual(errors.filter(error => !error.includes("ERR_ABORTED")), []);
        console.log("Public 3D entry and forces panel PASS: real public roster, Instagram-only lookup, case normalization, deceased/missing accounts and third-person tracking.");

        const fallback = await browser.newPage();
        await fallback.addInitScript(() => {
            const getContext = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function(type, ...args) {
                return type.startsWith("webgl") ? null : getContext.call(this, type, ...args);
            };
        });
        await fallback.goto(world);
        await fallback.waitForFunction(() => document.querySelector("#status").textContent.includes("WebGL"));
        await fallback.locator("#open-forces").click();
        assert.equal(await fallback.locator("#forces-dialog").isVisible(), true);
        assert.equal(await fallback.locator("#forces-total").textContent(), "0명");
        await fallback.close();
        console.log("Roster fallback PASS: forces can be inspected without WebGL.");
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
