const { open, ready, pixels, assert, root } = require("./browser.cjs");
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
        await ready(page);
        const model = await page.evaluate(async () => (await import(new URL("test-residents.mjs", location.href).href)).testResidents[0]);
        const count = 12000;
        const soldiers = Array.from({ length: count }, (_, i) => ({
            ...model, name: undefined, soldierId: "DWS-" + String(i + 1).padStart(6, "0"),
            username: "stress_" + (i + 1), rank: i < 5 ? "commander" : "soldier"
        }));
        await page.route("**/data/soldiers.json", route => route.fulfill({ json: { version: 1, nextId: count + 1, soldiers } }));
        await ready(page);
        await page.waitForFunction(() => window.metrics.frames > 2);
        assert.equal(await page.locator("h1").textContent(), "현대시대");
        assert.equal(await page.locator("#status").textContent(), "12,000명 · 영토 1,500개");
        assert.equal(await page.locator("#residents li").count(), 8);
        for (const id of ["DWS-011997", "DWS-005410", "DWS-012000"]) {
            await page.locator("#query").fill(id);
            await page.locator("#lookup button").click();
            assert.match(await page.locator("#selection").textContent(), new RegExp(id));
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
        soldiers.splice(9);
        await page.route("**/data/soldiers.json", route => route.fulfill({ json: { version: 1, nextId: count + 1, soldiers } }));
        await page.goto(root.href);
        await page.locator("#population").waitFor();
        await page.waitForFunction(() => document.querySelector("#population").textContent === "9명");
        assert.equal(await page.locator("#territory").textContent(), "2개");
        await page.locator("#enter-village").click();
        await page.locator("#lookup").fill("DWS-000009");
        await page.locator("#locate button").click();
        assert.equal(await page.locator("#soldier-name").textContent(), "@stress_9");
        console.log("Phase 4.9 regression PASS: existing 2D roster, territory and soldier lookup.");
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
