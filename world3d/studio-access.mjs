const sessionKey = "dotwar-studio-grant-v1";
const decoder = new TextDecoder();
const encoder = new TextEncoder();
const maxLifetime = 8 * 60 * 60;

function decode(value) {
    if (!/^[\w-]+$/.test(value)) throw new Error("Invalid base64url");
    return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), char => char.charCodeAt(0));
}

export async function studioAccess() {
    let token = new URLSearchParams(location.hash.slice(1)).get("studio");
    if (token !== null) history.replaceState(history.state, "", location.pathname + location.search);
    try {
        if (token === null) token = sessionStorage.getItem(sessionKey);
        if (!token || token.length > 2048 || !globalThis.crypto?.subtle) return null;

        const [payload, signature, extra] = token.split(".");
        if (!payload || !signature || extra !== undefined) return null;
        const grant = JSON.parse(decoder.decode(decode(payload)));
        const now = Math.floor(Date.now() / 1000);
        const audience = new URL("./", location.href).href;
        if (grant.role !== "studio" || grant.aud !== audience ||
            !Number.isSafeInteger(grant.iat) || !Number.isSafeInteger(grant.exp) ||
            grant.iat > now + 30 || grant.exp <= now || grant.exp - grant.iat > maxLifetime) return null;

        const response = await fetch(new URL("./studio-key.json", import.meta.url), { cache: "no-store" });
        if (!response.ok) return null;
        const key = await crypto.subtle.importKey("jwk", await response.json(),
            { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
        if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, decode(signature), encoder.encode(payload))) return null;

        try { sessionStorage.setItem(sessionKey, token); } catch { /* Private browsing can deny storage. */ }
        return grant.exp * 1000;
    } catch {
        return null;
    }
}
