const { open, ready, pixels, assert } = require("./browser.cjs");
(async () => {
    const { browser, page, errors } = await open({
        viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true
    });
    try {
        const { testSoldiers } = await import("./soldier-fixture.mjs");
        await page.route("**/data/soldiers.json", route => route.fulfill({
            json: { version: 1, nextId: 6, soldiers: testSoldiers }
        }));
        await ready(page);
        assert.equal(await page.locator("#lookup").isVisible(), true);
        assert.equal(await page.locator("#residents-toggle").count(), 0);
        const original = await pixels(page);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 165, y: 388 }] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 240, y: 421 }] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        assert.notDeepEqual(await pixels(page), original);
        await cdp.send("Input.dispatchTouchEvent", {
            type: "touchStart", touchPoints: [{ x: 135, y: 400, id: 1 }, { x: 205, y: 400, id: 2 }]
        });
        await cdp.send("Input.dispatchTouchEvent", {
            type: "touchMove", touchPoints: [{ x: 88, y: 400, id: 1 }, { x: 252, y: 400, id: 2 }]
        });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.locator("#overview").tap();
        if (process.env.DOTWAR_MOBILE_SCREENSHOT) {
            await page.screenshot({ path: process.env.DOTWAR_MOBILE_SCREENSHOT, animations: "disabled" });
        }
        for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
            await page.setViewportSize(viewport);
            const panel = await page.locator("#lookup").boundingBox();
            const controls = await page.locator("#controls").boundingBox();
            const actual = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
            assert.equal(actual.width, actual.scroll);
            assert.ok(panel.x >= 0 && panel.x + panel.width <= viewport.width && panel.y >= 0);
            assert.ok(panel.y + panel.height <= controls.y || panel.y >= controls.y + controls.height);
            await page.locator("#query").fill("@demo_3");
            await page.locator("#lookup button").tap();
            assert.match(await page.locator("#selection").textContent(), /@demo_3/);
            assert.equal(await page.locator("#camera-mode").inputValue(), "third");
        }
        await page.setViewportSize({ width: 320, height: 568 });
        await page.locator("#open-forces").tap();
        const dialog = page.locator("#forces-dialog");
        const modal = await dialog.boundingBox();
        assert.ok(modal.x >= 0 && modal.y >= 0 && modal.x + modal.width <= 320 && modal.y + modal.height <= 568);
        assert.equal(await dialog.evaluate(element => element.scrollWidth), await dialog.evaluate(element => element.clientWidth));
        await page.getByRole("button", { name: "병력 현황 닫기" }).tap();
        assert.equal(await dialog.isVisible(), false);
        assert.deepEqual(errors, []);
        console.log("Phase 4.8 PASS: narrow phone, portrait, landscape and native Chromium touch gestures");
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
