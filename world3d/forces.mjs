import { remainingWarTime } from "../dashboard/countdown.mjs";
import { founderTitle, orderSoldiers } from "../world/growth.mjs";

const number = new Intl.NumberFormat("ko-KR");

export function normalizeSoldierQuery(input) {
    return input.trim().toLowerCase().replace(/^@/, "").replace(/^(instagram|tiktok):@/, "$1:");
}

export function matchesSoldier(soldier, query) {
    const account = soldier.username.toLowerCase();
    return [soldier.name?.toLowerCase(), account, soldier.soldierId.toLowerCase(),
        `${soldier.platform}:${account}`].includes(query);
}

function node(tag, text, className) {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
}

export function mountForcesPanel({ roster, living, era }) {
    const byId = id => document.getElementById(id);
    const dialog = byId("forces-dialog");
    const opener = byId("open-forces");
    const results = byId("forces-results");
    const message = byId("forces-message");
    const commanders = orderSoldiers(roster.filter(soldier => soldier.rank === "commander"));
    const title = founderTitle(era);
    let locateSoldier;
    const count = value => number.format(value) + "명";
    byId("forces-era").textContent = era.name;
    byId("forces-total").textContent = count(roster.length);
    byId("forces-alive").textContent = count(living.length);
    byId("forces-dead").textContent = count(roster.length - living.length);
    byId("forces-empty").hidden = roster.length > 0;
    const slots = byId("forces-commanders");
    for (let i = 0; i < 5; i++) {
        const soldier = commanders[i];
        const row = document.createElement("li");
        const name = era.id === "modern" ? `제${i + 1}군단장` : `${title} ${i + 1}`;
        row.append(node("span", name), node("strong", soldier ? `@${soldier.username}` : "공석"));
        slots.append(row);
    }

    function showSoldier(soldier) {
        const item = document.createElement("li");
        const alive = soldier.status === "alive";
        const rank = soldier.rank === "commander" ? title : "이등병";
        const affiliation = soldier.platform === "instagram" ? "Instagram" : "TikTok";
        item.append(node("strong", `@${soldier.username}`),
            node("p", `${soldier.soldierId} · ${affiliation}`, "forces-meta"),
            node("p", `${rank} · ${alive ? "생존" : "전사"} · 처치 ${number.format(soldier.stats.kills)}`, "forces-meta"),
            node("p", `장비 · ${soldier.equipment.weapon === "W02" ? "돌도끼" : "나무 몽둥이"}`, "forces-meta"));
        if (alive && locateSoldier) {
            const follow = node("button", "3D 월드에서 보기", "forces-follow");
            follow.type = "button";
            follow.addEventListener("click", () => {
                dialog.close();
                locateSoldier(soldier.soldierId);
            });
            item.append(follow);
        }
        return item;
    }

    byId("forces-search").addEventListener("submit", event => {
        event.preventDefault();
        const input = normalizeSoldierQuery(byId("forces-query").value);
        const matches = input ? roster.filter(soldier => matchesSoldier(soldier, input)) : [];
        results.replaceChildren(...matches.map(showSoldier));
        message.textContent = matches.length ? `${count(matches.length)} 검색됨` : "일치하는 공개 병사가 없어요.";
    });

    let timer;
    const countdown = byId("forces-countdown");
    function updateClock() {
        const { d, h, m, s } = remainingWarTime();
        countdown.textContent = `${d}일 ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
        countdown.dateTime = `P${d}DT${h}H${m}M${s}S`;
    }
    opener.disabled = false;
    opener.addEventListener("click", () => {
        if (dialog.open) return;
        clearInterval(timer);
        updateClock();
        dialog.showModal();
        timer = setInterval(updateClock, 1000);
    });
    dialog.addEventListener("close", () => { if (!dialog.open) clearInterval(timer); });
    return { enableTracking(callback) { locateSoldier = callback; } };
}
