const { open, ready, assert, world } = require("./browser.cjs");
(async () => {
    const { browser, page, errors } = await open();
    try {
        page.on("console", message => {
            if (message.type() === "error" && /THREE|Shader/.test(message.text())) errors.push(message.text());
        });
        await ready(page);
        await page.waitForTimeout(1000);
        assert.match(await page.locator("#status").textContent(), /영토 1개/);
        if (process.env.DOTWAR_ATMOSPHERE_SCREENSHOT) {
            await page.screenshot({ path: process.env.DOTWAR_ATMOSPHERE_SCREENSHOT });
        }
        const result = await page.evaluate(async () => {
            const { createForestBackdrop, createCampfire } = await import(new URL("atmosphere.mjs", location.href));
            const { Group, Scene } = await import("three");
            const scene = new Scene();
            const forest = createForestBackdrop(scene);
            const chunk = { key: "1,0", x: 1, z: 0 };
            forest.draw([chunk], 1);
            const cell = scene.children[0];
            const trees = cell.children.filter(child => child.isInstancedMesh);
            const mist = cell.children.at(-1);
            forest.draw([chunk], 8);
            const advances = mist.material.uniforms.seconds.value === 8;
            forest.draw([], 0);
            const hidden = cell.visible === false;
            const village = new Group();
            const fire = createCampfire(village, { x: 240, y: 272 });
            const camp = village.children[0];
            fire(1, false);
            const flame = camp.children[0];
            const embers = camp.children.at(-1);
            const before = flame.scale.y;
            const matrix = embers.instanceMatrix.array.slice(0, 16);
            fire(3, false);
            const flameMoved = flame.scale.y !== before;
            const embersMoved = matrix.some((value, i) => value !== embers.instanceMatrix.array[i]);
            fire(4, true);
            const stillHeight = flame.scale.y;
            fire(9, true);
            return {
                trees: trees[1].count, advances, hidden, flameMoved, embersMoved,
                reducedMotion: embers.count === 0 && stillHeight === flame.scale.y
            };
        });
        assert.ok(result.trees > 40);
        for (const field of ["advances", "hidden", "flameMoved", "embersMoved", "reducedMotion"]) {
            assert.equal(result[field], true, field);
        }
        await page.route("**/data/world.json", async route => {
            const original = await route.fetch();
            await route.fulfill({ json: { ...await original.json(), developedPopulation: 9 } });
        });
        await page.goto(world);
        await page.locator("#overview:enabled").waitFor();
        assert.match(await page.locator("#status").textContent(), /영토 2개/);
        assert.deepEqual(errors.filter(error => !error.includes("ERR_ABORTED")), []);
        console.log("Atmosphere PASS: real WebGL, animated fog, flames/embers, reduced motion and expansion.");
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
