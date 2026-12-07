import { Vector3 } from "three";
import { OrbitControls } from "three/addons/OrbitControls.js";
import { TILE_SIZE } from "../world/grid.mjs";
import { scoutPose } from "./scout-field.mjs";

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
    const followOffset = new Vector3(4, 6, 5);
    let mode = "free";
    let resident = null;
    let snap = true;

    function setMode(next, selected = resident) {
        mode = next;
        resident = selected;
        orbit.enabled = mode === "free";
        snap = true;
    }

    function overviewPose(high = false) {
        const scale = Math.max(.86, Math.min(2.65, 1.02 / camera.aspect));
        return {
            position: high ? [8 + 9 * scale, 29 * scale, 8 + 12 * scale] :
                [8 + 16 * scale, 17 * scale, 8 + 19 * scale],
            target: [8, 0, 8]
        };
    }

    function viewPose(pose) {
        setMode("free");
        orbit.enableDamping = false;
        orbit.update();
        orbit.target.fromArray(pose.target);
        camera.position.fromArray(pose.position);
        orbit.update();
        orbit.enableDamping = true;
    }

    function overview() {
        viewPose(overviewPose());
    }

    function viewScoutSite(label) {
        const pose = scoutPose(label, camera.aspect);
        if (pose) viewPose(pose);
    }

    function update(delta, eyeHeading) {
        if (mode === "free") {
            orbit.update(delta);
            return;
        }
        if (!resident) return;
        const actor = resident;
        const heading = (mode === "first" ? eyeHeading : actor.heading) ?? Math.PI / 4;
        target.set(actor.x / TILE_SIZE, .64, actor.y / TILE_SIZE);
        direction.set(Math.sin(heading), 0, Math.cos(heading));
        if (mode === "first") {
            position.copy(target).addScaledVector(direction, .20);
            position.y = .86;
            target.copy(position).addScaledVector(direction, 4);
            target.y -= .18;
        } else if (mode === "third") {
            position.copy(target).addScaledVector(direction, -4.75);
            position.y += 2.4;
        } else {
            position.copy(target).add(followOffset);
        }
        const blend = snap ? 1 : 1 - Math.exp(-delta * (mode === "first" ? 10 : 5));
        camera.position.lerp(position, blend);
        orbit.target.lerp(target, blend);
        camera.lookAt(orbit.target);
        snap = false;
    }

    function snapshot() {
        return { position: camera.position.toArray(), target: orbit.target.toArray() };
    }

    function interpolate(from, to, progress) {
        position.fromArray(to.position);
        target.fromArray(to.target);
        camera.position.fromArray(from.position).lerp(position, progress);
        orbit.target.fromArray(from.target).lerp(target, progress);
        if (camera.position.distanceToSquared(orbit.target) > .0064) camera.lookAt(orbit.target);
    }

    function shotPose(shot, actor, locate) {
        if (shot.type === "overview") return overviewPose(shot.high);
        const site = shot.type === "place" && scoutPose(shot.label, camera.aspect, shot);
        if (site) return site;
        const point = actor ? [actor.x / TILE_SIZE, .62, actor.y / TILE_SIZE] : locate(shot.label);
        const offset = shot.high ? [1.8, 5.5, 2.6] :
            shot.close ? [1.6, 1.5, 2.15] :
            shot.type === "follow" ? [3.2, 3.5, 4.2] : [2.6, 2.7, 3.55];
        return { position: point.map((value, i) => value + offset[i]), target: point };
    }

    return {
        overview, viewScoutSite, shotPose, setMode, update, snapshot, interpolate, orbit,
        get mode() { return mode; },
        get resident() { return resident; }
    };
}
