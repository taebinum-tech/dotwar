import { publicSettlement } from "../world/data.mjs";
import { founderTitle } from "../world/growth.mjs";
import { renderCharacter } from "../engine/character-renderer.js";
import { soldierToCharacter } from "../engine/character-generator.js";
import { updateCountdown } from "./countdown.mjs?v=p0-1";

const INSTAGRAM_URL = "https://www.instagram.com/";

// Attach when the dashboard module runs, independently of the iframe's load event.
const hostFrame = window.frameElement;
if (hostFrame) {
    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        hostFrame.dispatchEvent(new Event("dws:close-dashboard"));
    });
}

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

// 이모지 대신 실제 병사 도트 스프라이트를 표시한다 (구형 기기 글리프 깨짐 방지).
function avatar(soldier) {
    const box = element("div", "pixel-avatar");
    const canvas = element("canvas");
    canvas.setAttribute("aria-hidden", "true");
    box.append(canvas);
    renderCharacter(canvas, soldierToCharacter(soldier)).catch(error => console.error(error));
    return box;
}

function showRoster({ roster, living, plan }) {
    const era = plan.era;
    const rankTitle = founderTitle(era);
    const eraBadge = document.getElementById("dashboardEra");
    eraBadge.textContent = era.name;
    eraBadge.hidden = false;
    const commanders = roster.filter(soldier => soldier.rank === "commander")
        .sort((a, b) => Number(a.soldierId.slice(4)) - Number(b.soldierId.slice(4)));
    document.getElementById("totalTroops").textContent = `${living.length} 명`;
    const list = document.getElementById("commanderList");
    for (let i = 0; i < 5; i++) {
        const row = element("div", "commander-row");
        const commander = commanders[i];
        const slot = era.id === "modern" ? `제${i + 1}군단장` : `${i + 1}. ${rankTitle}`;
        row.append(element("span", "legion-name", slot));
        row.append(commander ? element("strong", "", `@${commander.username}`)
            : element("span", "vacant", "[공석 - 지금 팔로우 시 임명!]"));
        list.append(row);
    }

    function showSoldier(found) {
        const isCommander = found.rank === "commander";
        const card = element("div", "soldier-card");
        const header = element("div", "card-header");
        const title = element("div");
        title.append(element("div", `rank-tag ${isCommander ? "rank-commander" : "rank-soldier"}`,
            isCommander ? rankTitle : "이등병"),
            element("div", "user-handle", `@${found.username}`));
        header.append(avatar(found), title);
        const founderSlot = commanders.indexOf(found) + 1;
        const assignment = isCommander && era.id !== "modern"
            ? ["개국공신 순번", `${founderSlot}번`]
            : ["소속 부대", isCommander ? `제${founderSlot}군단` : "원시 부족"];
        const stats = element("div", "card-stats");
        for (const [label, value] of [
            assignment,
            ["보유 무기", found.equipment.weapon === "W02" ? "돌도끼" : "나무 몽둥이"],
            ["누적 처치(킬)", `${found.stats.kills} 킬`],
            ["현재 상태", found.status === "alive" ? "생존" : "전사"]
        ]) {
            const item = element("div", "c-item");
            item.append(element("span", "", label), element("strong", "", value));
            stats.append(item);
        }
        card.append(header, stats);
        return card;
    }

    const form = document.getElementById("searchForm");
    form.querySelector("button").disabled = false;
    form.addEventListener("submit", event => {
        event.preventDefault();
        const name = document.getElementById("usernameInput").value.trim().replace(/^@/, "").toLowerCase();
        const result = document.getElementById("resultArea");
        result.style.display = "block";
        const matches = roster.filter(soldier => soldier.username.toLowerCase() === name);
        if (matches.length) {
            result.replaceChildren(...matches.map(showSoldier));
        } else {
            const missing = element("div", "not-found-box");
            const link = element("a", "insta-link-btn", "인스타그램 팔로우하고 입대하기 →");
            link.href = INSTAGRAM_URL;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            missing.append(element("strong", "", `@${name}`),
                " 병사를 찾을 수 없습니다. ", link);
            result.replaceChildren(missing);
        }
    });
}

updateCountdown();
setInterval(updateCountdown, 1000);
publicSettlement().then(showRoster).catch(error => {
    document.getElementById("dashboardError").hidden = false;
    console.error(error);
});
