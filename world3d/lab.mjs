import { createStudio } from "./studio.mjs";
import { studioAccess } from "./studio-access.mjs";
import { Group } from "three";
import { createCameraRig } from "./camera.mjs";
import { publicWorld } from "../world/data.mjs";
import { createGrid, tileKey } from "../world/grid.mjs";
import { createConstruction, createScene, drawTerrain } from "./scene.mjs";

import { sampleActor } from "../world/life.mjs";
import { createResident, poseResident } from "./residents.mjs";
import { ACTIVITIES, createVillageRoutine, settlementWork } from "./simulation.mjs";
import { founderTitle, populate, settlementPlan } from "../world/growth.mjs";
import { drawVillage } from "./buildings.mjs";
import { testResidents } from "./test-residents.mjs";

const byId = id => document.getElementById(id);
const stage = byId("stage");

async function start() {
    const { roster, living, config, atlas, layout } = await publicWorld();
    const isDemo = roster.length === 0;
    const soldiers = isDemo ? testResidents : living;
    const plan = settlementPlan(config, soldiers.length);
    const grid = createGrid(atlas, layout);
    const { renderer, scene, camera } = createScene(stage);
    const rig = createCameraRig(camera, renderer.domElement);
    const actors = populate(grid, soldiers, config, plan, (grid, chunk) => ({
        ...createVillageRoutine(grid, chunk), chunkKey: tileKey(chunk.cx, chunk.cy)
    }));
    const villages = new Map();
    for (const [key, chunk] of grid.chunks) {
        const group = new Group();
        drawTerrain(chunk, group);
        drawVillage(chunk, group, plan.era.id);
        const construction = createConstruction(chunk.zones.training);
        group.add(construction.root);
        scene.add(group);
        villages.set(key, { construction, actors: [] });
    }
    const list = byId("residents");
    const residents = actors.map(actor => {
        const village = villages.get(actor.routine.chunkKey);
        village.actors.push(actor);
        const model = createResident(actor);
        let item = null;
        if (actor.routine.chunkKey === "0,0") {
            const entry = document.createElement("li");
            item = document.createElement("button");
            item.type = "button";
            entry.append(item);
            list.append(entry);
        }
        scene.add(model.root);
        return { actor, model, item };
    });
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
        const height = entry.borderBoxSize[0]?.blockSize ?? entry.target.offsetHeight;
        if (height) document.body.style.setProperty("--controls-height", height + "px");
    }).observe(byId("controls"));
    function showResidents(open) {
        residentPanel.hidden = !open || !residents.length;
        residentToggle.setAttribute("aria-expanded", String(!residentPanel.hidden));
    }
    residentToggle.hidden = !residents.length;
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
    function select(resident) {
        selected?.item?.removeAttribute("aria-current");
        selected = resident;
        selected.item?.setAttribute("aria-current", "true");
        const soldier = resident.actor.soldier;
        const title = soldier.rank === "commander" ? founderTitle(plan.era) + " · " : "";
        selection.textContent = `${label(soldier)} · ${title}${soldier.soldierId}`;
    }
    function changeMode(value) {
        if (value !== "free" && !selected && residents.length) select(residents[0]);
        mode.value = value;
        if (rig.resident) rig.resident.model.root.visible = true;
        rig.setMode(value, selected);
    }
    for (const resident of residents) {
        resident.item?.addEventListener("click", () => {
            if (studio?.playing) studio.stopPlayback();
            select(resident);
            changeMode(mode.value === "free" ? "follow" : mode.value);
        });
    }
    lookup.addEventListener("submit", event => {
        event.preventDefault();
        const query = byId("query").value.trim().toLowerCase().replace(/^@/, "");
        const matches = residents.filter(({ actor: { soldier } }) => [
            soldier.name?.toLowerCase(), soldier.username.toLowerCase(),
            soldier.soldierId.toLowerCase(), `${soldier.platform}:${soldier.username.toLowerCase()}`
        ].includes(query));
        if (matches.length !== 1) {
            selection.textContent = matches.length ? "계정이 여러 개입니다. 병사 ID로 검색하세요." : "일치하는 생존 주민이 없습니다.";
            return;
        }
        if (studio?.playing) studio.stopPlayback();
        select(matches[0]);
        changeMode(mode.value === "free" ? "follow" : mode.value);
    });
    function resize(portrait = studio?.portrait, recording = studio?.forcingPortrait) {
        const width = stage.clientWidth;
        const height = Math.max(1, stage.clientHeight);
        camera.aspect = portrait ? 9 / 16 : width / height;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(recording ? 1 : Math.min(window.devicePixelRatio, 1.5));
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
        if (rig.resident) rig.resident.model.root.visible = true;
        rig.overview();
    });
    mode.disabled = !residents.length;
    mode.addEventListener("change", () => {
        const value = mode.value;
        if (studio?.playing) studio.stopPlayback();
        changeMode(value);
    });
    async function authorizeStudio() {
        const expiresAt = await studioAccess();
        if (!expiresAt) return;
        if (studio) studio.authorize(expiresAt);
        else studio = createStudio({ rig, renderer, resize, expiresAt, changeMode });
    }
    window.addEventListener("hashchange", authorizeStudio);
    authorizeStudio();
    byId("era").textContent = plan.era.name;
    const count = new Intl.NumberFormat("ko-KR");
    byId("status").textContent = `${count.format(actors.length)}명 · 영토 ${count.format(plan.chunkCount)}개${isDemo ? " · 테스트 주민" : ""}`;
    renderer.setAnimationLoop(now => {
        const elapsed = Math.max(0, (now - lastFrame) / 1000);
        lastFrame = now;
        seconds += elapsed * (studio?.speed ?? 1);
        for (const { actor, model } of residents) {
            sampleActor(actor, seconds);
            poseResident(model, actor);
        }
        if (seconds - lastHUD >= .25) {
            lastHUD = seconds;
            for (const [key, { construction, actors }] of villages) {
                const { materials, progress } = settlementWork(actors, seconds);
                construction.root.visible = actors.length > 0;
                construction.walls.scale.y = Math.max(.02, progress);
                construction.roof.visible = progress === 1;
                if (key === "0,0") work.textContent = `자원 ${materials} · 건설 ${Math.round(progress * 100)}%`;
            }
            for (const { actor, item } of residents) {
                if (item) item.textContent = `${label(actor.soldier)} · ${ACTIVITIES[actor.activity]}`;
            }
        }
        if (!studio?.update(now)) rig.update(Math.min(.1, elapsed));
        if (rig.resident?.model) rig.resident.model.root.visible = rig.mode !== "first";
        renderer.render(scene, camera);
    });
}

start().catch(error => {
    byId("status").textContent = "3D 월드를 불러올 수 없습니다. WebGL 지원 및 연결을 확인하세요.";
    console.error(error);
});
