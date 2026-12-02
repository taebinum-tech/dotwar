import { renderCharacter } from "../engine/character-renderer.js";
import { getCharacterId, soldierToCharacter } from "../engine/character-generator.js";
import { publicWorld } from "./data.mjs";
import { createGrid } from "./grid.mjs";
import { founderTitle, populate } from "./growth.mjs";
import { ACTIVITIES, sampleActor } from "./life.mjs";
import { makeView } from "./view.mjs";

const byId = id => document.getElementById(id);
const dialog = byId("dashboard");
const frame = byId("dashboard-frame");
const visitKey = "dws-dashboard-seen-v1";
let openedManually = false;

function openDashboard(manual = false) {
    if (!frame.hasAttribute("src")) frame.src = "./dashboard/?v=pixel-ui-1";
    openedManually = manual;
    dialog.showModal();
}
byId("open-dashboard").addEventListener("click", () => openDashboard(true));
byId("close-dashboard").addEventListener("click", () => dialog.close());
byId("enter-village").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
    try { localStorage.setItem(visitKey, "1"); } catch { /* Temporary visits can still use the map. */ }
    byId(openedManually ? "open-dashboard" : "village").focus();
});
frame.addEventListener("dws:close-dashboard", () => {
    if (dialog.open) dialog.close();
});
let seen = false;
try { seen = localStorage.getItem(visitKey) === "1"; } catch { /* Storage can be disabled. */ }
if (!seen) openDashboard();

const canvas = byId("village");
const status = byId("world-status");
const details = byId("soldier-details");
const feedback = byId("search-feedback");
const matches = byId("search-matches");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

async function startVillage() {
    const { roster, living, config, plan, atlas, layout, atlasURL } = await publicWorld();
    const grid = createGrid(atlas, layout);
    const actors = populate(grid, living, config, plan);
    const actorsById = new Map(actors.map(actor => [actor.id, actor]));
    const view = makeView(canvas, grid, atlas, atlasURL);
    const portraits = new Map();

    await Promise.all([view.ready, ...actors.map(async actor => {
        const character = soldierToCharacter(actor.soldier);
        const key = getCharacterId(character);
        if (!portraits.has(key)) {
            portraits.set(key, renderCharacter(document.createElement("canvas"), character));
        }
        actor.sprite = await portraits.get(key);
    })]);

    byId("era").textContent = plan.era.name;
    byId("population").textContent = `${living.length.toLocaleString("ko-KR")}명`;
    byId("territory").textContent = `${grid.chunks.size.toLocaleString("ko-KR")}개`;
    byId("map-tag").hidden = false;
    byId("map-tag").querySelector("strong").textContent = plan.visualEra.id === "primitive" ? "원시 부족" : plan.visualEra.name;
    status.hidden = true;
    document.querySelectorAll(".map-controls button, #locate button").forEach(button => {
        button.disabled = false;
    });

    let selected = null;
    let tracking = false;
    let dirty = true;
    let lastDraw = -Infinity;
    const activity = byId("soldier-activity");

    function activityText(actor) {
        const soldier = actor.soldier;
        const title = soldier.rank === "commander" ? founderTitle(plan.era) + " · " : "";
        return `${title}${soldier.soldierId} · ${ACTIVITIES[actor.activity]}`;
    }

    function cameraChanged() {
        tracking = false;
        dirty = true;
    }

    function select(actor, follow = false) {
        selected = actor;
        tracking = follow;
        const soldier = actor.soldier;
        byId("soldier-name").textContent = `@${soldier.username}`;
        const portrait = byId("portrait").getContext("2d");
        portrait.clearRect(0, 0, 64, 64);
        portrait.drawImage(actor.sprite, 0, 0);
        activity.textContent = activityText(actor);
        details.hidden = false;
        dirty = true;
    }

    byId("close-details").addEventListener("click", () => {
        details.hidden = true;
        selected = null;
        cameraChanged();
        canvas.focus();
    });
    function zoom(factor, point = { x: canvas.width / 2, y: canvas.height / 2 }) {
        view.zoomAt(point, factor);
        cameraChanged();
    }
    byId("zoom-in").addEventListener("click", () => zoom(1.25));
    byId("zoom-out").addEventListener("click", () => zoom(1 / 1.25));
    byId("center-map").addEventListener("click", () => {
        view.center(256, 252);
        cameraChanged();
    });

    const pointers = new Map();
    let tap = null;
    const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    canvas.addEventListener("pointerdown", event => {
        if (event.button !== 0 || pointers.size >= 2) return;
        const point = view.onCanvas(event.clientX, event.clientY);
        canvas.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, point);
        tap = pointers.size === 1 ? point : null;
    });
    canvas.addEventListener("pointermove", event => {
        if (!pointers.has(event.pointerId)) return;
        const previous = pointers.get(event.pointerId);
        const point = view.onCanvas(event.clientX, event.clientY);
        pointers.set(event.pointerId, point);
        if (pointers.size === 2) {
            const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)[1];
            const before = midpoint(previous, other);
            const after = midpoint(point, other);
            view.zoomAt(before, distance(point, other) / Math.max(1, distance(previous, other)));
            view.move(after.x - before.x, after.y - before.y);
            cameraChanged();
        } else if (!tap || distance(tap, point) > 5) {
            const from = tap || previous;
            view.move(point.x - from.x, point.y - from.y);
            tap = null;
            cameraChanged();
        }
    });
    function endPointer(event) {
        if (!pointers.has(event.pointerId)) return;
        if (tap && event.type === "pointerup") {
            const { x, y } = view.toWorld(view.onCanvas(event.clientX, event.clientY));
            let hit;
            for (const actor of actors) {
                if (Math.abs(actor.x - x) <= 12 && y >= actor.y - 23 && y <= actor.y + 7 &&
                    (!hit || actor.y > hit.y)) hit = actor;
            }
            if (hit) select(hit);
        }
        tap = null;
        pointers.delete(event.pointerId);
    }
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
        canvas.addEventListener(type, endPointer);
    }
    canvas.addEventListener("wheel", event => {
        event.preventDefault();
        zoom(event.deltaY < 0 ? 1.15 : 1 / 1.15, view.onCanvas(event.clientX, event.clientY));
    }, { passive: false });
    canvas.addEventListener("keydown", event => {
        const arrows = { ArrowLeft: [28, 0], ArrowRight: [-28, 0], ArrowUp: [0, 28], ArrowDown: [0, -28] };
        if (arrows[event.key]) {
            view.move(...arrows[event.key]);
            cameraChanged();
        } else if (event.key === "+" || event.key === "=") zoom(1.25);
        else if (event.key === "-") zoom(1 / 1.25);
        else return;
        event.preventDefault();
    });

    function announce(message) {
        feedback.hidden = !message;
        feedback.textContent = message;
    }
    function locate(soldier) {
        const actor = actorsById.get(soldier.soldierId);
        if (actor) {
            select(actor, true);
            announce(`@${soldier.username} 위치를 추적 중입니다.`);
        } else {
            announce(`@${soldier.username} 병사는 전사 상태입니다.`);
        }
    }
    byId("locate").addEventListener("submit", event => {
        event.preventDefault();
        matches.hidden = true;
        matches.replaceChildren();
        const query = byId("lookup").value.trim().replace(/^@/, "").toLowerCase();
        const results = roster.filter(soldier =>
            soldier.username.toLowerCase() === query || soldier.soldierId.toLowerCase() === query);
        if (!results.length) {
            announce(roster.length ? "일치하는 병사가 없습니다." : "아직 공개 등록된 병사가 없습니다.");
        } else if (results.length === 1) {
            locate(results[0]);
        } else {
            announce("플랫폼을 선택해 주세요.");
            matches.hidden = false;
            for (const soldier of results) {
                const item = document.createElement("li");
                const button = document.createElement("button");
                button.type = "button";
                button.textContent = `@${soldier.username} · ${soldier.platform === "instagram" ? "Instagram" : "TikTok"}`;
                button.addEventListener("click", () => locate(soldier));
                item.append(button);
                matches.append(item);
            }
        }
    });

    const resizer = new ResizeObserver(() => {
        view.resize();
        dirty = true;
    });
    resizer.observe(canvas);
    view.resize();

    function tick(now) {
        const interval = reduceMotion.matches ? 500 : 32;
        if (dirty || (actors.length && now - lastDraw >= interval)) {
            const seconds = Date.now() / 1000;
            for (const actor of actors) sampleActor(actor, seconds);
            if (selected) {
                if (tracking) view.center(selected.x, selected.y);
                const text = activityText(selected);
                if (activity.textContent !== text) activity.textContent = text;
            }
            view.draw(actors, selected?.id);
            lastDraw = now;
            dirty = false;
        }
        requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}

startVillage().catch(error => {
    status.textContent = "마을 데이터를 불러오지 못했습니다. 새로고침해 주세요.";
    console.error(error);
});
