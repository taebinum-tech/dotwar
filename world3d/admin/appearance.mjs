import { Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { PARTS } from "../../engine/character-generator.js";
import { getSoldiers, updateSoldierAppearance } from "../../engine/soldier-manager.js";
import { createResident } from "../residents.mjs";

const byId = id => document.getElementById(id);
const labels = {
    hair: ["갈색", "밝은 갈색", "검은색"],
    top: ["적갈색", "파랑", "황토색", "녹색", "보라"],
    bottom: ["갈색", "남색", "황토색", "회녹색", "자주색"],
    accessory: ["없음", "장신구 A", "장신구 B"]
};

export function mountAppearance(onSave) {
    const stage = byId("model-view");
    const soldierSelect = byId("appearance-soldier");
    const angle = byId("model-angle");
    const status = byId("appearance-status");
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new Scene();
    scene.add(new HemisphereLight(0xeef8ff, 0x827058, 2.4));
    const key = new DirectionalLight(new Color(0xffe4bd), 1.7);
    key.position.set(3, 5, 4);
    scene.add(key);
    const camera = new PerspectiveCamera(34, 1, .05, 20);
    camera.position.set(0, .78, 2.3);
    camera.lookAt(0, .51, 0);
    stage.append(renderer.domElement);
    let model;
    let roster = new Map();
    const fields = Object.entries({ hair: "머리 색", top: "상의", bottom: "하의", accessory: "장신구" }).map(([part, title]) => {
        const label = document.createElement("label");
        const select = document.createElement("select");
        for (const [index, value] of PARTS[part].entries()) select.add(new Option(labels[part][index], value));
        label.append(title, select);
        byId("appearance-parts").append(label);
        select.addEventListener("change", preview);
        return [part, select];
    });

    function draw() {
        if (!stage.clientWidth) return;
        renderer.setSize(stage.clientWidth, 270, false);
        camera.aspect = stage.clientWidth / 270;
        camera.updateProjectionMatrix();
        if (model) model.rotation.y = Number(angle.value) * Math.PI / 180;
        renderer.render(scene, camera);
    }

    const changes = () => Object.fromEntries(fields.map(([part, select]) => [part, select.value]));
    function preview() {
        if (model) scene.remove(model);
        const soldier = roster.get(soldierSelect.value);
        model = soldier && createResident({
            id: soldier.soldierId,
            soldier: { ...soldier, appearance: { ...soldier.appearance, ...changes() } }
        }).root;
        if (model) scene.add(model);
        byId("save-appearance").disabled = !model;
        byId("save-model-image").disabled = !model;
        draw();
    }
    function fill() {
        const soldier = roster.get(soldierSelect.value);
        if (soldier) for (const [part, select] of fields) select.value = soldier.appearance[part];
        status.textContent = soldier ? "" : "명부에 병사를 먼저 등록해 주세요.";
        for (const [, select] of fields) select.disabled = !soldier;
        preview();
    }
    soldierSelect.addEventListener("change", fill);
    angle.addEventListener("input", draw);
    new ResizeObserver(draw).observe(stage);
    byId("appearance-form").addEventListener("submit", event => {
        event.preventDefault();
        try {
            const updated = updateSoldierAppearance(soldierSelect.value, changes());
            roster.set(updated.soldierId, updated);
            onSave();
            status.textContent = "명부 초안에 외형을 저장했습니다.";
        } catch (error) { status.textContent = error.message; }
    });
    byId("save-model-image").addEventListener("click", () => {
        draw();
        const link = document.createElement("a");
        link.href = renderer.domElement.toDataURL("image/png");
        link.download = soldierSelect.value + ".png";
        link.click();
    });
    return {
        open(selected) {
            roster = new Map(getSoldiers().map(soldier => [soldier.soldierId, soldier]));
            const previous = selected ?? soldierSelect.value;
            soldierSelect.replaceChildren(...[...roster.values()].map(soldier =>
                new Option("@" + soldier.username, soldier.soldierId)));
            if (roster.has(previous)) soldierSelect.value = previous;
            fill();
        }
    };
}
