import { Group } from "three";
import { OrbitControls } from "three/addons/OrbitControls.js";
import { publicWorld } from "../world/data.mjs";
import { createGrid } from "../world/grid.mjs";
import { createScene, drawTerrain } from "./scene.mjs";

import { createActor, createRoutine, sampleActor } from "../world/life.mjs";
import { createResident, placeResident } from "./residents.mjs";
import { testResidents } from "./test-residents.mjs";

const byId = id => document.getElementById(id);
const stage = byId("stage");

async function start() {
    const { plan, atlas, layout } = await publicWorld();
    const grid = createGrid(atlas, layout);
    const { renderer, scene, camera } = createScene(stage);
    const chunk = new Group();
    drawTerrain(grid.chunkAt(0, 0), chunk);
    scene.add(chunk);

    const routine = createRoutine(grid, grid.chunkAt(0, 0));
    const actors = testResidents.map(soldier => createActor(soldier, routine));
    for (const actor of actors) {
        sampleActor(actor, 0);
        const model = createResident(actor);
        placeResident(model, actor);
        model.root.rotation.y = Math.PI / 4;
        scene.add(model.root);
    }
    const roster = byId("residents");
    for (const { soldier } of actors) {
        const item = document.createElement("li");
        item.textContent = soldier.name;
        roster.append(item);
    }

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
    renderer.setAnimationLoop(() => {
        controls.update();
        renderer.render(scene, camera);
    });
}

start().catch(error => {
    byId("status").textContent = "3D 월드를 불러올 수 없습니다. WebGL 지원 및 연결을 확인하세요.";
    console.error(error);
});
