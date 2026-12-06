import { findPath, TILE_SIZE } from "./grid.mjs";

export const ACTIVITIES = {
    camp: "모닥불 옆 휴식",
    rest: "거처에서 휴식",
    training: "훈련",
    legion: "군단 집결",
    supply: "물자 정리",
    walk: "이동 중"
};

const ROUTINE = ["camp", "rest", "supply", "training", "legion"];
const TILE_WALK_SECONDS = 0.86;
const DWELL_SECONDS = [6, 8, 5, 9, 5];

function zonePoint(chunk, name) {
    const { x, y } = chunk.zones[name];
    return { x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE };
}

export function createRoutine(grid, chunk, stops = ROUTINE.map((place, index) => ({
    place, activity: place, seconds: DWELL_SECONDS[index]
})), { walkSeconds = TILE_WALK_SECONDS, directions } = {}) {
    const steps = [];
    let duration = 0;
    function add(from, to, activity, seconds) {
        steps.push({ from, to, activity, start: duration, seconds });
        duration += seconds;
    }
    for (let i = 0; i < stops.length; i++) {
        const { place, activity, seconds } = stops[i];
        const next = stops[(i + 1) % stops.length].place;
        let from = zonePoint(chunk, place);
        add(from, from, activity, seconds);
        const path = findPath(grid, chunk.zones[place], chunk.zones[next], directions);
        if (!path.length) throw new Error(`생활 구역 경로 없음: ${place} → ${next}`);
        for (const tile of path) {
            const to = { x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE };
            add(from, to, "walk", walkSeconds);
            from = to;
        }
    }
    return { steps, duration };
}

export function createActor(soldier, routine) {
    const index = Number(soldier.soldierId.slice(4));
    return {
        id: soldier.soldierId,
        soldier,
        routine,
        phase: index * 5.137,
        offsetX: ((index % 5) - 2) * 2,
        offsetY: ((Math.floor(index / 5) % 3) - 1) * 2,
        x: 0, y: 0, moving: false, walkTime: 0, activity: "camp"
    };
}

export function sampleActor(actor, seconds) {
    const { steps, duration } = actor.routine;
    const position = ((seconds + actor.phase) % duration + duration) % duration;
    const step = steps.find(step => position < step.start + step.seconds) || steps[0];
    const elapsed = position - step.start;
    const progress = Math.max(0, elapsed / step.seconds);
    actor.x = step.from.x + (step.to.x - step.from.x) * progress + actor.offsetX;
    actor.y = step.from.y + (step.to.y - step.from.y) * progress + actor.offsetY;
    actor.moving = step.activity === "walk";
    actor.activity = step.activity;
    actor.walkTime = elapsed;
    actor.directionX = step.directionX ?? step.to.x - step.from.x;
    actor.directionY = step.directionY ?? step.to.y - step.from.y;
}
