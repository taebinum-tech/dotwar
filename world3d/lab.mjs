import { createStudio } from "./studio.mjs";
import { studioAccess } from "./studio-access.mjs";
import { createCameraRig } from "./camera.mjs";
import { publicWorld } from "../world/data.mjs";
import { createScene } from "./scene.mjs";
import { ACTIVITIES } from "./simulation.mjs";
import { founderTitle, settlementPlan } from "../world/growth.mjs";
import { createTerritory } from "./territory.mjs";
import { matchesSoldier, mountForcesPanel, normalizeSoldierQuery } from "./forces.mjs";
import { testResidents } from "./test-residents.mjs";

const byId = id => document.getElementById(id);
const stage = byId("stage");

function updateText(element, next) {
    if (element.textContent !== next) element.textContent = next;
}

async function start() {
    const { roster, living, plan: publicPlan, config, atlas, layout } = await publicWorld();
    const isDemo = roster.length === 0;
    const soldiers = isDemo ? testResidents : living;
    const plan = isDemo ? settlementPlan(config, soldiers.length) : publicPlan;
    const forces = mountForcesPanel({ roster, living, era: publicPlan.era });
    const { renderer, scene, camera } = createScene(stage);
    const rig = createCameraRig(camera, renderer.domElement);
    const territory = createTerritory({ atlas, layout, soldiers, scene, plan, capacity: config.capacityPerChunk });
    const { home, ordered } = territory;
    const list = byId("residents");
    const entries = new Map();
    for (const actor of home.actors.slice(0, 24)) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        item.append(button);
        list.append(item);
        entries.set(actor, button);
    }
    const work = byId("work");
    let lastHUD = -Infinity;
    let lastFrame = performance.now();
    let seconds = 0;
    let studio = null;

    const mode = byId("camera-mode");
    const residentPanel = byId("resident-panel");
    const residentToggle = byId("residents-toggle");
    const mobile = matchMedia("(max-width: 720px), (max-width: 940px) and (max-height: 480px)");
    new ResizeObserver(([entry]) => {
        const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.offsetHeight;
        if (height) document.body.style.setProperty("--controls-height", height + "px");
    }).observe(byId("controls"));
    function showResidents(open) {
        residentPanel.hidden = !open || !soldiers.length;
        residentToggle.setAttribute("aria-expanded", String(!residentPanel.hidden));
    }
    residentToggle.hidden = !soldiers.length;
    showResidents(!mobile.matches);
    mobile.addEventListener("change", () => showResidents(!mobile.matches));
    residentToggle.addEventListener("click", () => {
        if (mobile.matches && residentPanel.hidden && !byId("studio").hidden) byId("studio-toggle").click();
        showResidents(residentPanel.hidden);
    });
    byId("studio-toggle").addEventListener("click", () => {
        if (mobile.matches && byId("studio").hidden) showResidents(false);
    });
    const selection = byId("selection");
    const lookup = byId("lookup");
    let selected = null;
    const label = soldier => soldier.name ?? "@" + soldier.username;
    function select(actor) {
        entries.get(selected)?.removeAttribute("aria-current");
        selected = actor;
        entries.get(actor)?.setAttribute("aria-current", "true");
        const { soldier } = actor;
        const title = soldier.rank === "commander" ? founderTitle(plan.era) + " · " : "";
        selection.textContent = `${label(soldier)} · ${title}${soldier.soldierId}`;
    }
    function changeMode(value) {
        if (value !== "free" && !selected && home.actors.length) select(home.actors[0]);
        mode.value = value;
        rig.setMode(value, selected);
    }
    function follow(actor, view = mode.value === "free" ? "follow" : mode.value) {
        if (studio?.playing) studio.stopPlayback();
        select(actor);
        changeMode(view);
    }
    for (const [actor, item] of entries) item.addEventListener("click", () => follow(actor));
    function findResident(input) {
        const query = normalizeSoldierQuery(input);
        if (!query) return { index: -1 };
        let index = -1;
        for (const [i, soldier] of ordered.entries()) {
            if (!matchesSoldier(soldier, query)) continue;
            if (index !== -1) return { index: -1, ambiguous: true };
            index = i;
        }
        return { index, label: index === -1 ? "" : label(ordered[index]) };
    }
    lookup.addEventListener("submit", event => {
        event.preventDefault();
        const { index, ambiguous } = findResident(byId("query").value);
        if (index === -1) {
            selection.textContent = ambiguous ? "계정이 여러 개입니다. 병사 ID로 검색하세요." : "일치하는 생존 주민이 없습니다.";
            return;
        }
        follow(territory.loadSoldier(index));
    });
    forces.enableTracking(id => {
        const { index } = findResident(id);
        if (index === -1) return;
        follow(territory.loadSoldier(index), "follow");
        renderer.domElement.focus();
    });
    function resize(portrait = studio?.portrait, recording = studio?.forcingPortrait) {
        const width = stage.clientWidth;
        const height = Math.max(1, stage.clientHeight);
        camera.aspect = portrait ? 9 / 16 : width / height;
        camera.updateProjectionMatrix();
        const ratio = recording ? 1 : Math.min(window.devicePixelRatio, 1.5);
        if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
        renderer.setSize(recording ? 1080 : width, recording ? 1920 : height, false);
    }
    resize();
    rig.overview();
    new ResizeObserver(() => resize()).observe(stage);
    const button = byId("overview");
    button.disabled = false;
    button.addEventListener("click", () => {
        if (studio?.playing) studio.stopPlayback();
        mode.value = "free";
        rig.overview();
    });
    mode.disabled = !soldiers.length;
    mode.addEventListener("change", () => {
        const value = mode.value;
        if (studio?.playing) studio.stopPlayback();
        changeMode(value);
    });
    async function authorizeStudio() {
        const expiresAt = await studioAccess();
        if (!expiresAt) return;
        if (studio) studio.authorize(expiresAt);
        else studio = createStudio({ rig, renderer, resize, expiresAt, changeMode, findResident, territory });
    }
    window.addEventListener("hashchange", authorizeStudio);
    authorizeStudio();
    byId("era").textContent = plan.era.name;
    const count = new Intl.NumberFormat("ko-KR");
    byId("status").textContent = `${count.format(soldiers.length)}명 · 영토 ${count.format(plan.chunkCount)}개${isDemo ? " · 테스트 주민" : ""}`;
    renderer.setAnimationLoop(now => {
        const elapsed = Math.max(0, (now - lastFrame) / 1000);
        lastFrame = now;
        seconds += elapsed * (studio?.speed ?? 1);
        const tracked = rig.resident;
        if (tracked) territory.sample(tracked, seconds);
        if (!studio?.update(now, seconds)) {
            const eyeHeading = rig.mode === "first" && tracked ? territory.eyeHeading(tracked) : undefined;
            rig.update(Math.min(.1, elapsed), eyeHeading);
        }
        territory.draw(camera, rig.orbit.target, seconds, studio?.cameraActor ?? tracked,
            rig.mode === "first" ? tracked : null, tracked, now / 1000);
        if (seconds - lastHUD >= .25) {
            lastHUD = seconds;
            const { materials, progress } = home.work;
            updateText(work, `자원 ${materials} · 건설 ${Math.round(progress * 100)}%`);
            for (const [actor, item] of entries) {
                updateText(item, `${label(actor.soldier)} · ${ACTIVITIES[actor.activity]}`);
            }
        }
        renderer.render(scene, camera);
    });
}

start().catch(error => {
    byId("status").textContent = "3D 월드를 불러올 수 없습니다. WebGL 지원 및 연결을 확인하세요.";
    console.error(error);
});
