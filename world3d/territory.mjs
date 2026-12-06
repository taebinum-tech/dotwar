import { Box3, Frustum, Group, Matrix4, Vector3 } from "three";
import { CHUNK_SIZE, createGrid, tileKey, TILE_SIZE } from "../world/grid.mjs";
import { orderSoldiers, settlementChunks } from "../world/growth.mjs";
import { createActor, sampleActor } from "../world/life.mjs";
import { createCampfire, createForestBackdrop } from "./atmosphere.mjs";
import { drawVillage } from "./buildings.mjs";
import { createResidentBatch, sampleHeading } from "./residents.mjs";
import { createConstruction, drawTerrain } from "./scene.mjs";
import { assignActivityZones, createVillageRoutine, settlementWork } from "./simulation.mjs";

const visibleLimit = 24;
const cacheLimit = 34;
const loadPerFrame = 3;

export function createTerritory({ atlas, layout, soldiers, scene, plan, capacity }) {
    const grid = createGrid(atlas, layout);
    const villages = new Map();
    const coordinates = new Map();
    const coordinateOrder = [];
    const ordered = orderSoldiers(soldiers);
    const frontier = settlementChunks(plan.chunkCount);
    const budgetPerFrame = 512;

    function indexTerritory() {
        for (let i = 0; i < budgetPerFrame && coordinateOrder.length < plan.chunkCount; i++) {
            const { value: coordinate } = frontier.next();
            coordinates.set(tileKey(coordinate.cx, coordinate.cy), coordinate);
            coordinateOrder.push(coordinate);
        }
    }

    indexTerritory();
    const frustum = new Frustum();
    const matrix = new Matrix4();
    const bounds = new Box3();
    const center = new Vector3();

    function load(coordinate) {
        const { cx, cy, index } = coordinate;
        const key = tileKey(cx, cy);
        if (villages.has(key)) {
            const existing = villages.get(key);
            villages.delete(key);
            villages.set(key, existing);
            return existing;
        }
        const chunk = grid.addChunk(cx, cy);
        const group = new Group();
        group.visible = false;
        drawTerrain(chunk, group);
        drawVillage(chunk, group, plan.era.id);
        const soldiersHere = ordered.slice(index * capacity, (index + 1) * capacity);
        let actors = [];
        let construction = null;
        if (soldiersHere.length) {
            const activityZones = assignActivityZones(grid, chunk, soldiersHere.length);
            actors = soldiersHere.map((soldier, slot) => {
                const actor = createActor(soldier,
                    createVillageRoutine(grid, chunk, soldier.soldierId, activityZones[slot]));
                const angle = slot * (2 * Math.PI / soldiersHere.length);
                // Keep each travel lane inside its walkable tile.
                const radius = soldiersHere.length > 1 ? .3 * TILE_SIZE : 0;
                actor.offsetX = Math.cos(angle) * radius;
                actor.offsetY = Math.sin(angle) * radius;
                return actor;
            });
            construction = createConstruction(chunk.zones.training);
            group.add(construction.root);
        }
        const drawResidents = createResidentBatch(group, actors);
        const village = { group, actors, construction, drawResidents, lastWork: -Infinity, work: null };
        villages.set(key, village);
        scene.add(group);
        return village;
    }

    const home = load({ cx: 0, cy: 0, index: 0 });
    const homeChunk = grid.chunkAt(0, 0);
    const campfire = createCampfire(home.group, homeChunk.objects.find(object => object.id === "E06"));
    const forest = createForestBackdrop(scene);
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const locations = {
        "모닥불": ["E06", "camp"],
        "창고": ["BD04", "supply"],
        "훈련장": ["BD05", "training"],
        "거처": ["BD01", "rest"],
        "집결지": ["BD03", "legion"]
    };

    function locate(label) {
        if (label === "중앙 광장") return [8, .35, 8];
        const [objectId, zoneId] = locations[label];
        const object = homeChunk.objects.find(candidate => candidate.id === objectId);
        if (object) return [object.x / TILE_SIZE, .45, object.y / TILE_SIZE];
        const zone = homeChunk.zones[zoneId];
        return [zone.x + .5, .35, zone.y + .5];
    }

    function loadSoldier(index) {
        const wanted = Math.floor(index / capacity);
        while (coordinateOrder.length <= wanted) indexTerritory();
        const coordinate = coordinateOrder[wanted];
        const village = load(coordinate);
        return village.actors[index % capacity];
    }

    function work(village, seconds) {
        if (seconds - village.lastWork < .25) return village.work;
        village.lastWork = seconds;
        village.work = settlementWork(village.actors, seconds);
        if (village.construction) {
            const { walls, roof } = village.construction;
            walls.scale.y = Math.max(.02, village.work.progress);
            roof.visible = village.work.progress === 1;
        }
        return village.work;
    }

    function sample(actor, seconds) {
        sampleActor(actor, seconds);
        sampleHeading(actor);
    }

    function eyeHeading(actor) {
        const heading = actor.heading ?? Math.PI / 4;
        if (actor.moving) return heading;
        const x = actor.x / TILE_SIZE;
        const z = actor.y / TILE_SIZE;
        for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
            const angle = heading + turn;
            const aheadX = Math.floor(x + Math.sin(angle) * .94);
            const aheadZ = Math.floor(z + Math.cos(angle) * .94);
            if (grid.walkable(aheadX, aheadZ)) return angle;
        }
        return heading;
    }

    function bordersTerritory(x, z) {
        for (let dz = -1; dz <= 1; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (coordinates.has(tileKey(x + dx, z + dz))) return true;
            }
        }
        return false;
    }

    function draw(camera, target, seconds, tracked, hiddenActor, selectedActor, ambientTime, away) {
        indexTerritory();
        camera.updateMatrixWorld();
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const span = Math.min(6, 1 + Math.ceil(camera.position.distanceTo(target) / (CHUNK_SIZE * 1.55)));
        const cx = Math.floor(target.x / CHUNK_SIZE);
        const cy = Math.floor(target.z / CHUNK_SIZE);
        const candidates = [];
        const forestCandidates = [];
        for (let y = cy - span; y <= cy + span; y++) {
            for (let x = cx - span; x <= cx + span; x++) {
                const key = tileKey(x, y);
                const coordinate = coordinates.get(key);
                if (!coordinate && (coordinateOrder.length < plan.chunkCount || !bordersTerritory(x, y))) continue;
                bounds.min.set(x * CHUNK_SIZE, -1, y * CHUNK_SIZE);
                bounds.max.set((x + 1) * CHUNK_SIZE, 5, (y + 1) * CHUNK_SIZE);
                if (frustum.intersectsBox(bounds)) {
                    center.set((x + .5) * CHUNK_SIZE, 0, (y + .5) * CHUNK_SIZE);
                    const distance = center.distanceToSquared(target);
                    if (coordinate) candidates.push({ key, coordinate, distance });
                    else forestCandidates.push({ key, x, z: y, distance });
                }
            }
        }
        candidates.sort((a, b) => a.distance - b.distance);
        forestCandidates.sort((a, b) => a.distance - b.distance);

        for (const village of villages.values()) village.group.visible = false;
        let loadingBudget = loadPerFrame;
        for (const { key, coordinate } of candidates.slice(0, visibleLimit)) {
            if (!villages.has(key) && loadingBudget-- <= 0) continue;
            const village = load(coordinate);
            village.group.visible = true;
            for (const actor of village.actors) if (actor !== tracked) sample(actor, seconds);
            work(village, seconds);
            village.drawResidents(hiddenActor, away);
        }

        if (!home.group.visible) {
            for (const actor of home.actors) if (actor !== tracked) sample(actor, seconds);
        }
        work(home, seconds);
        campfire(ambientTime, reducedMotion.matches);
        forest.draw(forestCandidates, reducedMotion.matches ? 0 : ambientTime);
        if (villages.size <= cacheLimit) return;
        for (const [key, village] of villages) {
            if (village === home || village.group.visible || village.actors.includes(tracked) || village.actors.includes(selectedActor)) continue;
            village.group.traverse(node => { if (node.isInstancedMesh) node.dispose(); });
            scene.remove(village.group);
            villages.delete(key);
            grid.chunks.delete(key);
            if (villages.size <= cacheLimit) break;
        }
    }

    return { home, ordered, loadSoldier, sample, eyeHeading, locate, draw };
}
