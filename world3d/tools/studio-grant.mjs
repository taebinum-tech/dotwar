import { generateKeyPairSync, createPrivateKey, sign } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const [operation, keyFile, argument, lifetime = "60"] = process.argv.slice(2);
const root = fileURLToPath(new URL("../../", import.meta.url));
const world3d = dirname(fileURLToPath(import.meta.url)).replace(/[\\/]tools$/, "");

async function run() {
    if (!keyFile) throw new Error("Usage: studio-grant.mjs init PRIVATE_KEY [PUBLIC_KEY] | link PRIVATE_KEY WORLD3D_URL [MINUTES]");
    const keyPath = resolve(keyFile);
    const localKey = relative(root, keyPath);
    if (!localKey.startsWith(".." + sep)) throw new Error("Keep the private key outside the website root.");

    if (operation === "init") {
        const publicPath = argument ?? resolve(world3d, "studio-key.json");
        const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
        await writeFile(keyPath, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600, flag: "wx" });
        await writeFile(publicPath, JSON.stringify(publicKey.export({ format: "jwk" })) + "\n", { flag: "wx" });
        return;
    }
    if (operation !== "link" || !argument) throw new Error("Provide link PRIVATE_KEY WORLD3D_URL [MINUTES].");
    const url = new URL(argument);
    if ((!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.protocol !== "https:") ||
        !["http:", "https:"].includes(url.protocol) || !url.pathname.endsWith("/")) {
        throw new Error("Use the HTTPS world directory URL with a trailing slash. Loopback HTTP is supported.");
    }
    const minutes = Number(lifetime);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 480) throw new Error("Use a lifetime from 1 to 480 minutes.");
    url.hash = "";
    url.search = "";
    const iat = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(JSON.stringify({ role: "studio", aud: url.href, iat, exp: iat + minutes * 60 })).toString("base64url");
    const key = createPrivateKey(await readFile(keyPath));
    const signature = sign("sha256", Buffer.from(payload), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
    url.hash = "studio=" + payload + "." + signature;
    console.log(url.href);
}

run().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
