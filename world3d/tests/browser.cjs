const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const root = new URL(process.env.DOTWAR_TEST_URL || "http://127.0.0.1:3000/");
const world = new URL("world3d/", root).href;

async function open(options = {}) {
    const browser = await chromium.launch({
        executablePath: process.env.DOTWAR_CHROMIUM || "/usr/bin/chromium",
        chromiumSandbox: process.env.DOTWAR_NO_CHROMIUM_SANDBOX !== "1",
        args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
    });
    const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, ...options });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("requestfailed", request => errors.push(request.failure().errorText + " " + request.url()));
    return { browser, page, errors };
}
async function ready(page) {
    const response = await page.goto(world);
    assert.equal(response.status(), 200);
    await page.locator("#overview:enabled").waitFor();
    await page.locator("canvas").evaluate(canvas => {
        if (!canvas.getContext("webgl2")) throw Error("Missing WebGL2");
    });
}
async function pixels(page) {
    return page.locator("canvas").evaluate(canvas => new Promise(resolve => {
        requestAnimationFrame(() => {
            const gl = canvas.getContext("webgl2");
            const samples = new Uint8Array(4);
            const colors = new Set();
            for (let y = 10; y < canvas.height; y += 45) {
                for (let x = 10; x < canvas.width; x += 45) {
                    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, samples);
                    colors.add(samples.join(","));
                }
            }
            resolve([...colors]);
        });
    }));
}
module.exports = { open, ready, pixels, assert, root, world };
