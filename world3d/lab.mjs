import { Group } from "three";
import { OrbitControls } from "three/addons/OrbitControls.js";
import { publicWorld } from "../world/data.mjs";
import { createGrid } from "../world/grid.mjs";
import { createConstruction, createScene, drawTerrain } from "./scene.mjs";

import { createActor, sampleActor } from "../world/life.mjs";
import { createResident, poseResident } from "./residents.mjs";
import { ACTIVITIES, createVillageRoutine, settlementWork } from "./simulation.mjs";
import { drawVillage } from "./buildings.mjs";
import { testResidents } from "./test-residents.mjs";

const byId = id => document.getElementById(id);
const stage = byId("stage");

async function start() {
    const { plan, atlas, layout } = await publicWorld();
    const grid = createGrid(atlas, layout);
    const { renderer, scene, camera } = createScene(stage);
    const chunk = new Group();
    drawTerrain(grid.chunkAt(0, 0), chunk);
    drawVillage(grid.chunkAt(0, 0), chunk, plan.era.id);
    scene.add(chunk);

    const home = grid.chunkAt(0, 0);
    const routine = createVillageRoutine(grid, home);
    const construction = createConstruction(home.zones.training);
    chunk.add(construction.root);
    const roster = byId("residents");
    const residents = testResidents.map(soldier => {
        const actor = createActor(soldier, routine);
        const model = createResident(actor);
        const item = document.createElement("li");
        roster.append(item);
        scene.add(model.root);
        return { actor, model, item };
    });
    const actors = residents.map(resident => resident.actor);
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
    byId("status").textContent = `${actors.length}명 · 테스트 주민`;
    renderer.setAnimationLoop(now => {
        const seconds = Math.max(0, now / 1000 - startSeconds);
        for (const { actor, model } of residents) {
            sampleActor(actor, seconds);
            poseResident(model, actor);
        }
        if (seconds - lastHUD >= .25) {
            lastHUD = seconds;
            const { materials, progress } = settlementWork(actors, seconds);
            construction.walls.scale.y = Math.max(.02, progress);
            construction.roof.visible = progress === 1;
            work.textContent = `자원 ${materials} · 건설 ${Math.round(progress * 100)}%`;
            for (const { actor, item } of residents) {
                item.textContent = `${actor.soldier.name} · ${ACTIVITIES[actor.activity]}`;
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
