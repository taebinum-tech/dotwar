import { Vector3 } from "three";
import { OrbitControls } from "three/addons/OrbitControls.js";
import { TILE_SIZE } from "../world/grid.mjs";

export function createCameraRig(camera, canvas) {
    const orbit = new OrbitControls(camera, canvas);
    orbit.enableDamping = true;
    orbit.minDistance = 2;
    orbit.maxDistance = 90;
    orbit.maxPolarAngle = Math.PI * .48;
    orbit.listenToKeyEvents(canvas);
    canvas.tabIndex = 0;

    const position = new Vector3();
    const target = new Vector3();
    const direction = new Vector3();
    let mode = "free";
    let resident = null;
    let snap = true;

    function setMode(next, selected = resident) {
        mode = next;
        resident = selected;
        orbit.enabled = mode === "free";
        snap = true;
    }

    function overview() {
        setMode("free");
        const scale = Math.max(.86, Math.min(1.65, .74 / camera.aspect));
        orbit.enableDamping = false;
        orbit.update();
        orbit.target.set(8, 0, 8);
        camera.position.set(8 + 16 * scale, 17 * scale, 8 + 19 * scale);
        orbit.update();
        orbit.enableDamping = true;
    }

    function update(delta) {
        if (mode === "free") {
            orbit.update(delta);
            return;
        }
        if (!resident) return;
        const { actor } = resident;
        const heading = actor.heading ?? Math.PI / 4;
        target.set(actor.x / TILE_SIZE, .64, actor.y / TILE_SIZE);
        direction.set(Math.sin(heading), 0, Math.cos(heading));
        if (mode === "first") {
            position.copy(target).addScaledVector(direction, .20);
            position.y = .82;
            target.copy(position).addScaledVector(direction, 4);
            target.y += .03;
        } else if (mode === "third") {
            position.copy(target).addScaledVector(direction, -2.5);
            position.y += 1.15;
        } else {
            position.copy(target).add(new Vector3(4, 6, 5));
        }
        const blend = snap ? 1 : 1 - Math.exp(-delta * (mode === "first" ? 10 : 5));
        camera.position.lerp(position, blend);
        orbit.target.lerp(target, blend);
        camera.lookAt(orbit.target);
        snap = false;
    }

    return { overview, setMode, update, orbit, get mode() { return mode; }, get resident() { return resident; } };
}
