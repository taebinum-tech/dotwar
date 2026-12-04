const { open, ready, assert, world } = require("./browser.cjs");
const fs = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { execFileSync } = require("node:child_process");
const { mkdtempSync } = require("node:fs");
const { join } = require("node:path");
(async () => {
    const temp = mkdtempSync(join(tmpdir(), "dotwar-qa-"));
    const admin = join(__dirname, "../tools/studio-grant.mjs");
    const privateKey = join(temp, "private.pem");
    const publicKey = join(temp, "public.json");
    execFileSync("node", [admin, "init", privateKey, publicKey]);
    const link = execFileSync("node", [admin, "link", privateKey, world]).toString().trim();
    const { browser, page, errors } = await open();
    try {
        await page.route("**/studio-key.json", route => route.fulfill({ path: publicKey, contentType: "application/json" }));
        await ready(page);
        assert.equal(await page.locator("#studio-toggle").isVisible(), false);
        const forged = link.replace(/\.[A-Za-z0-9_-]+$/, ".AA");
        await page.goto(forged);
        await page.waitForTimeout(300);
        assert.equal(await page.locator("#studio-toggle").isVisible(), false);
        await page.goto(link);
        await page.locator("#studio-toggle").click();
        assert.ok(!page.url().includes("#"));
        await page.locator("#speed").selectOption("0");
        const activity = await page.locator("#residents").textContent();
        await page.waitForTimeout(700);
        assert.equal(await page.locator("#residents").textContent(), activity);
        await page.locator("#speed").selectOption("4");
        await page.locator("#add-point").click();
        await page.mouse.move(530, 350);
        await page.mouse.down();
        await page.mouse.move(680, 390, { steps: 6 });
        await page.mouse.up();
        await page.locator("#add-point").click();
        assert.match(await page.locator("#waypoints").textContent(), /2개 지점/);
        const [pathDownload] = await Promise.all([
            page.waitForEvent("download"), page.locator("#save-path").click()
        ]);
        const json = await fs.readFile(await pathDownload.path(), "utf8");
        assert.equal(JSON.parse(json).waypoints.length, 2);
        await page.locator("#clear-path").click();
        await page.locator("#load-path").setInputFiles({ name: "route.json", mimeType: "application/json", buffer: Buffer.from(json) });
        await page.locator("#play-path:enabled").click();
        await page.locator("#play-path:enabled").waitFor();
        await page.locator("#hide-ui").click();
        assert.equal(await page.locator("#hud").isVisible(), false);
        await page.keyboard.press("Escape");
        assert.equal(await page.locator("#hud").isVisible(), true);
        await page.locator("#record").click();
        assert.deepEqual(await page.locator("canvas").evaluate(el => [el.width, el.height]), [1080, 1920]);
        await page.waitForTimeout(2200);
        await page.locator("#record").click();
        await page.locator("#recording").waitFor();
        const [video] = await Promise.all([page.waitForEvent("download"), page.locator("#recording").click()]);
        const target = join(temp, video.suggestedFilename());
        await video.saveAs(target);
        const frames = execFileSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0",
            "-show_entries", "stream=width,height,nb_read_frames", "-of", "json", target]);
        const [track] = JSON.parse(frames).streams;
        assert.equal(track.width, 1080);
        assert.equal(track.height, 1920);
        assert.ok(Number(track.nb_read_frames) > 2, JSON.stringify(track));
        await page.reload();
        await page.locator("#studio-toggle").click();
        assert.match(await page.locator("#waypoints").textContent(), /2개 지점/);
        assert.deepEqual(errors.filter(error => !error.includes("ERR_ABORTED")), []);
        console.log("Phase 4.7 PASS: signed access, forged/anonymous denial, speed, clean UI, path persistence/import/export, and", track);
    } finally {
        await browser.close();
        await fs.rm(temp, { recursive: true, force: true });
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
