import { Group } from "three";
import { OrbitControls } from "three/addons/OrbitControls.js";
import { publicWorld } from "../world/data.mjs";
import { createGrid, tileKey } from "../world/grid.mjs";
import { createConstruction, createScene, drawTerrain } from "./scene.mjs";

import { sampleActor } from "../world/life.mjs";
import { createResident, poseResident } from "./residents.mjs";
import { ACTIVITIES, createVillageRoutine, settlementWork } from "./simulation.mjs";
import { populate, settlementPlan } from "../world/growth.mjs";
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
            item = document.createElement("li");
            list.append(item);
        }
        scene.add(model.root);
        return { actor, model, item };
    });
    const work = byId("work");
    let lastHUD = -Infinity;
    const startSeconds = performance.now() / 1000;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 5;
    controls.maxDistance = 70;
    controls.maxPolarAngle = Math.PI * .47;
    function overview() {
        const scale = Math.max(1, Math.min(1.5, .74 / camera.aspect));
        controls.enableDamping = false;
        controls.update();
        controls.target.set(8, 0, 8);
        camera.position.set(8 + 17 * scale, 18 * scale, 8 + 21 * scale);
        controls.update();
        controls.enableDamping = true;
    }
    function resize() {
        camera.aspect = stage.clientWidth / Math.max(1, stage.clientHeight);
        camera.updateProjectionMatrix();
        renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    }
    resize();
    overview();
    new ResizeObserver(resize).observe(stage);
    const button = byId("overview");
    button.disabled = false;
    button.addEventListener("click", overview);
    byId("era").textContent = plan.era.name;
    const count = new Intl.NumberFormat("ko-KR");
    byId("status").textContent = `${count.format(actors.length)}명 · 영토 ${count.format(plan.chunkCount)}개${isDemo ? " · 테스트 주민" : ""}`;
    renderer.setAnimationLoop(now => {
        const seconds = Math.max(0, now / 1000 - startSeconds);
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
                if (item) item.textContent = `${actor.soldier.name ?? "@" + actor.soldier.username} · ${ACTIVITIES[actor.activity]}`;
            }
        }
        controls.update();
        renderer.render(scene, camera);
    });
}

start().catch(error => {
    byId("status").textContent = "3D 월드를 불러올 수 없습니다. WebGL 지원 및 연결을 확인하세요.";
    console.error(error);
});
