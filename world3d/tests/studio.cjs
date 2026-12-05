const { open, ready, pixels, assert, world } = require("./browser.cjs");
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
        const { testSoldiers } = await import("./soldier-fixture.mjs");
        await page.route("**/data/soldiers.json", route => route.fulfill({
            json: { version: 1, nextId: 6, soldiers: testSoldiers }
        }));
        await page.emulateMedia({ reducedMotion: "reduce" });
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
        await page.waitForTimeout(400);
        const pausedFrame = await pixels(page);
        await page.waitForTimeout(700);
        assert.deepEqual(await pixels(page), pausedFrame);
        await page.emulateMedia({ reducedMotion: "no-preference" });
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
        assert.equal(pathDownload.suggestedFilename(), "ofoa-camera.json");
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
        await page.waitForTimeout(4200);
        await page.locator("#record").click();
        await page.locator("#recording").waitFor();
        const [video] = await Promise.all([page.waitForEvent("download"), page.locator("#recording").click()]);
        assert.match(video.suggestedFilename(), /^ofoa-reel-/);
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

        await page.locator("#shot-settings summary").click();
        const script = page.locator("#shot-script");
        const shotStatus = page.locator("#shot-status");
        await script.fill("없는병사를 3초간 따라가");
        await page.locator("#record-shots").click();
        assert.match(await shotStatus.textContent(), /병사를 찾을 수 없습니다/);
        assert.equal(await page.locator("#record").textContent(), "녹화");
        await page.locator("#shot-example").click();
        const example = await script.inputValue();
        assert.match(example, /거처를 가까이에서/);
        await script.fill("마을 전체를 위에서 3초 보여줘. DWS-000001에게 천천히 다가가서 5초간 따라가. 마지막은 모닥불을 비춰줘.");
        await page.locator("#preview-shots").click();
        await page.getByText("1/3 · 마을 전체 · 3초", { exact: true }).waitFor();
        const opening = await pixels(page);
        await page.getByText("2/3 · 마루 추적 · 5초", { exact: true }).waitFor();
        await page.waitForTimeout(600);
        assert.notDeepEqual(await pixels(page), opening);
        await page.getByText("3/3 · 모닥불 · 3초", { exact: true }).waitFor();
        await page.getByText("촬영 지시 재생을 완료했습니다.", { exact: true }).waitFor();

        await page.setViewportSize({ width: 390, height: 844 });
        await page.locator("#shot-settings summary").scrollIntoViewIfNeeded();
        await script.fill("마을 전체를 2초 보여줘. DWS-000001을 2초 따라가. 모닥불을 2초 비춰줘.");
        const timedScript = await script.inputValue();
        await page.locator("#preview-shots").click();
        await page.locator("#stop-shots").click();
        assert.match(await shotStatus.textContent(), /중지했습니다/);
        await page.locator("#record-shots").click();
        assert.equal(await page.locator("#record").textContent(), "녹화 종료");
        await page.locator("#recording").waitFor({ timeout: 20000 });
        assert.equal(await page.locator("#record").textContent(), "녹화");
        assert.match(await shotStatus.textContent(), /완료했습니다/);
        const [scriptVideo] = await Promise.all([page.waitForEvent("download"), page.locator("#recording").click()]);
        const scriptedTarget = join(temp, "script-" + scriptVideo.suggestedFilename());
        await scriptVideo.saveAs(scriptedTarget);
        const { streams: [scriptTrack] } = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0",
            "-show_entries", "stream=width,height,nb_read_frames", "-of", "json", scriptedTarget]));
        assert.deepEqual([scriptTrack.width, scriptTrack.height], [1080, 1920]);
        assert.ok(Number(scriptTrack.nb_read_frames) > 2);
        await page.reload();
        await page.locator("#studio-toggle").click();
        await page.locator("#shot-settings summary").click();
        assert.equal(await page.locator("#shot-script").inputValue(), timedScript);
        console.log("Shot script PASS: Korean multi-shot preview, validation, interruption, mobile auto recording and persistence.", scriptTrack);
        assert.deepEqual(errors.filter(error => !error.includes("ERR_ABORTED")), []);
        console.log("Phase 4.7 PASS: signed access, forged/anonymous denial, speed, clean UI, path persistence/import/export, and", track);
    } finally {
        await browser.close();
        await fs.rm(temp, { recursive: true, force: true });
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
