import { studioAccess } from "../studio-access.mjs";

const byId = id => document.getElementById(id);
const access = byId("admin-access");
const message = byId("admin-message");
const tools = byId("admin-tools");

async function start() {
    const expiresAt = await studioAccess(new URL("../", import.meta.url).href);
    if (!expiresAt) return;
    const { refresh } = await import("../../soldier-manager/app.js");
    const missionReady = import("../../soldier-manager/missions.mjs")
        .then(module => module.mountMissionManager(expiresAt))
        .catch(error => {
            const errorBox = byId("mission-load-error");
            errorBox.textContent = error.message;
            errorBox.hidden = false;
        });
    let appearance;
    let pendingSoldier;
    function showSection() {
        const key = location.hash.slice(1);
        const section = ["roster", "mission-manager", "appearance"].includes(key) ? key : "roster";
        for (const link of byId("admin-nav").querySelectorAll("a")) {
            if (link.hash === "#" + section) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
        }
        byId("roster").hidden = section !== "roster";
        byId("appearance").hidden = section !== "appearance";
        if (section !== "mission-manager") {
            byId("mission-manager").hidden = true;
            byId("mission-load-error").hidden = true;
        }
        if (section === "appearance") {
            appearance ??= import("./appearance.mjs").then(module => module.mountAppearance(refresh));
            appearance.then(view => {
                if (location.hash === "#appearance") view.open(pendingSoldier);
                pendingSoldier = undefined;
            }).catch(() => {
                byId("appearance-status").textContent = "3D 모델을 열 수 없습니다. WebGL 지원을 확인해 주세요.";
            });
        }
        if (section === "mission-manager") {
            missionReady.then(() => {
                if (location.hash !== "#mission-manager") return;
                const error = byId("mission-load-error");
                error.hidden = !error.textContent;
                byId("mission-manager").hidden = Boolean(error.textContent);
            });
        }
    }
    window.addEventListener("hashchange", showSection);
    window.addEventListener("ofoa:appearance", event => {
        pendingSoldier = event.detail;
        location.hash = "appearance";
    });
    await missionReady;
    if (Date.now() >= expiresAt) throw Error("관리자 인증이 만료되었습니다. 관리자 링크를 다시 열어 주세요.");
    access.hidden = true;
    tools.hidden = false;
    showSection();
    setTimeout(() => {
        tools.hidden = true;
        access.hidden = false;
        message.textContent = "관리자 인증이 만료되었습니다. 관리자 링크를 다시 열어 주세요.";
    }, expiresAt - Date.now());
}

start().catch(error => { message.textContent = error.message; });
