import { createStudio } from "./studio.mjs";
import { studioAccess } from "./studio-access.mjs";
import { createCameraRig } from "./camera.mjs";
import { publicWorld } from "../world/data.mjs";
import { activities, activeMissions, fetchSchedule, jobs } from "../world/schedule.mjs";
import { createScene } from "./scene.mjs";
import { founderTitle } from "../world/growth.mjs";
import { createTerritory } from "./territory.mjs";
import { matchesSoldier, mountForcesPanel, normalizeSoldierQuery } from "./forces.mjs";
import { villageResources } from "../engine/resources.mjs";
import { normalizeUsername } from "../engine/soldier-manager.js";

const byId = id => document.getElementById(id);
const stage = byId("stage");

function updateText(element, next) {
    if (element.textContent !== next) element.textContent = next;
}

async function start() {
    const { roster, living, plan, config, atlas, layout } = await publicWorld();
    let schedule = await fetchSchedule(roster).catch(() => ({ jobs: {}, missions: [] }));
    let away = activeMissions(schedule, Date.now());
    let lastMissions = 0;
    let cardSoldier = null;
    const returnTime = new Intl.DateTimeFormat("ko-KR", {
        timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "short"
    });
    const forces = mountForcesPanel({ roster, living, era: plan.era });
    const { renderer, scene, camera } = createScene(stage);
    const rig = createCameraRig(camera, renderer.domElement);
    const territory = createTerritory({ atlas, layout, soldiers: living, scene, plan, capacity: config.capacityPerChunk });
    const { ordered } = territory;
    const work = byId("work");
    work.hidden = !roster.length;
    let lastFrame = performance.now();
    let seconds = 0;
    let studio = null;

    const mode = byId("camera-mode");
    new ResizeObserver(([entry]) => {
        const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.offsetHeight;
        if (height) document.body.style.setProperty("--controls-height", height + "px");
    }).observe(byId("world-controls"));
    const selection = byId("selection");
    const lookup = byId("lookup");
    const card = byId("soldier-card");
    const closeCard = byId("close-soldier-card");
    function dismissCard() {
        card.hidden = true;
        lookup.querySelector("button").focus({ preventScroll: true });
    }
    closeCard.addEventListener("click", dismissCard);
    card.addEventListener("keydown", event => {
        if (event.key === "Escape") dismissCard();
    });
    function updateMissionCard() {
        if (!cardSoldier || card.hidden) return;
        const mission = away.get(cardSoldier.soldierId);
        const job = jobs[schedule.jobs[cardSoldier.soldierId]];
        updateText(byId("soldier-job"), job ?? "없음");
        if (cardSoldier.rank === "commander") {
            updateText(byId("soldier-role"), "칭호 · " + founderTitle(plan.era) + (job ? " · " + job : ""));
        }
        updateText(byId("soldier-mission"), cardSoldier.status !== "alive" ? "전사" : mission
            ? `${activities[mission.kind]} · ${mission.destination} · 귀환 ${returnTime.format(mission.end)} (한국시간)`
            : "마을에 있음");
    }
    function showSoldierCard(soldier) {
        cardSoldier = soldier;
        const founder = soldier.rank === "commander";
        const base = founder ? 7 : 5;
        byId("soldier-name").textContent = soldier.name ?? "@" + normalizeUsername(soldier.username);
        const role = byId("soldier-role");
        role.hidden = !founder;
        role.textContent = "";
        for (const attribute of ["strength", "agility", "vitality"]) {
            byId("soldier-" + attribute).textContent = soldier.attributes?.[attribute] ?? base;
        }
        card.hidden = false;
        updateMissionCard();
        closeCard.focus({ preventScroll: true });
    }
    let selected = null;
    const label = soldier => soldier.name ?? "@" + soldier.username;
    function select(actor) {
        selected = actor;
        mode.disabled = away.has(actor.id);
        const { soldier } = actor;
        showSoldierCard(soldier);
        const title = soldier.rank === "commander" ? founderTitle(plan.era) + " · " : "";
        selection.textContent = `@${normalizeUsername(soldier.username)} · ${title}${soldier.soldierId}`;
    }
    function changeMode(value) {
        mode.value = value;
        rig.setMode(value, selected);
    }
    function trackSoldier(actor) {
        if (studio?.playing) studio.stopPlayback();
        select(actor);
        if (away.has(actor.id)) {
            mode.value = "free";
            rig.overview();
        } else changeMode("third");
    }
    function findSoldier(input) {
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
    const instagram = new Map(roster.filter(soldier => soldier.platform === "instagram")
        .map(soldier => [normalizeUsername(soldier.username), soldier]));
    function trackById(id) {
        const index = ordered.findIndex(soldier => soldier.soldierId === id);
        if (index !== -1) trackSoldier(territory.loadSoldier(index));
    }
    lookup.querySelector("button").disabled = false;
    lookup.addEventListener("submit", event => {
        event.preventDefault();
        card.hidden = true;
        let username;
        try { username = normalizeUsername(byId("query").value); }
        catch {
            selection.textContent = "인스타그램 아이디를 입력해 주세요.";
            return;
        }
        const soldier = instagram.get(username);
        if (!soldier) {
            selection.textContent = "공개 명부에서 이 인스타그램 계정을 찾을 수 없어요.";
        } else if (soldier.status !== "alive") {
            selection.textContent = `@${username} · 전사`;
            showSoldierCard(soldier);
        } else {
            trackById(soldier.soldierId);
        }
    });
    forces.enableTracking(trackById);
    if (location.hash === "#forces") byId("open-forces").click();
    window.addEventListener("hashchange", event => {
        if (new URL(event.newURL).hash === "#forces") byId("open-forces").click();
        else if (new URL(event.oldURL).hash === "#forces") byId("forces-dialog").close();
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
    for (const shortcut of byId("scout-controls").querySelectorAll("button")) {
        shortcut.disabled = false;
        shortcut.addEventListener("click", () => {
            if (studio?.playing) studio.stopPlayback();
            mode.value = "free";
            rig.viewScoutSite(shortcut.textContent.trim());
        });
    }
    mode.addEventListener("change", () => {
        const value = mode.value;
        if (studio?.playing) studio.stopPlayback();
        changeMode(value);
    });
    async function authorizeStudio() {
        const expiresAt = await studioAccess();
        if (!expiresAt) return;
        if (studio) studio.authorize(expiresAt);
        else studio = createStudio({ rig, renderer, resize, expiresAt, changeMode, findSoldier, territory });
    }
    window.addEventListener("hashchange", authorizeStudio);
    authorizeStudio();
    setInterval(async () => {
        try { schedule = await fetchSchedule(roster); } catch { /* Retain the last valid schedule. */ }
    }, 60_000);
    byId("era").textContent = plan.era.name;
    const count = new Intl.NumberFormat("ko-KR");
    const bronze = config.eras.find(era => era.id === "bronze");
    if (bronze) {
        const population = Math.max(living.length, config.developedPopulation);
        const remaining = Math.max(0, bronze.population - population);
        const progress = byId("bronze-progress");
        progress.max = bronze.population;
        progress.value = Math.min(population, bronze.population);
        byId("bronze-count").textContent = `${count.format(progress.value)} / ${count.format(bronze.population)}명`;
        byId("bronze-remaining").textContent = remaining ? `${count.format(remaining)}명 남음` : "개방 완료 · 대장장이 전직";
        byId("bronze-goal").hidden = false;
    }
    const forgeTarget = territory.forgePoint;
    const replayStatus = byId("bronze-replay-status");
    if (forgeTarget) {
        byId("bronze-actions").hidden = false;
        function focusForge(wide) {
            if (studio?.playing) studio.stopPlayback();
            mode.value = "free";
            rig.setMode("free", null);
            const [x, , z] = forgeTarget;
            const offset = wide ? [5, 5, 8] : [2.4, 2.5, 5.2];
            const pose = { target: forgeTarget, position: [x + offset[0], offset[1], z + offset[2]] };
            rig.interpolate(pose, pose, 0);
        }
        byId("forge-view").addEventListener("click", () => focusForge(false));
        byId("bronze-replay").addEventListener("click", () => {
            const animated = territory.replayBronze(performance.now() / 1000);
            focusForge(animated);
            replayStatus.hidden = false;
            replayStatus.textContent = animated ? "원시 마을에서 청동기 마을로 전환 중" : "청동기 대장간 완성";
        });
    }
    function refreshResources(now) {
        updateText(work, `자원 ${count.format(villageResources(roster, now))} · 시간당 +${count.format(living.length)}`);
    }
    refreshResources(Date.now());
    byId("status").textContent = `생존 병사 ${count.format(living.length)}명 · 영토 ${count.format(plan.chunkCount)}개`;
    renderer.setAnimationLoop(now => {
        const elapsed = Math.max(0, (now - lastFrame) / 1000);
        lastFrame = now;
        seconds += elapsed * (studio?.speed ?? 1);
        if (now - lastMissions >= 1000) {
            lastMissions = now;
            const wallTime = Date.now();
            const next = activeMissions(schedule, wallTime);
            refreshResources(wallTime);
            if (next.size !== away.size || [...next].some(([id, mission]) => away.get(id) !== mission)) away = next;
            if (selected) {
                mode.disabled = away.has(selected.id);
                if (mode.disabled && rig.mode !== "free") {
                    mode.value = "free";
                    rig.overview();
                }
            }
            updateMissionCard();
        }
        const tracked = rig.resident;
        if (tracked) territory.sample(tracked, seconds);
        if (!studio?.update(now, seconds)) {
            const eyeHeading = rig.mode === "first" && tracked ? territory.eyeHeading(tracked) : undefined;
            rig.update(Math.min(.1, elapsed), eyeHeading);
        }
        territory.draw(camera, rig.orbit.target, seconds, studio?.cameraActor ?? tracked,
            rig.mode === "first" ? tracked : null, tracked, now / 1000, away);
        if (!replayStatus.hidden && !territory.replayingBronze) updateText(replayStatus, "청동기 대장간 완성");
        renderer.render(scene, camera);
    });
}

start().catch(error => {
    byId("status").textContent = "3D 월드를 불러올 수 없습니다. WebGL 지원 및 연결을 확인하세요.";
    console.error(error);
});
