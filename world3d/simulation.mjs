import { DIRECTIONS, tileKey } from "../world/grid.mjs";
import { ACTIVITIES as ORIGINAL_ACTIVITIES, createRoutine } from "../world/life.mjs";

export const ACTIVITIES = {
    ...ORIGINAL_ACTIVITIES,
    gather: "자원 채집"
};

const villageStops = [
    { place: "camp", activity: "camp", seconds: 4 },
    { place: "supply", activity: "gather", seconds: 6 },
    { place: "training", activity: "training", seconds: 7 },
    { place: "rest", activity: "rest", seconds: 8 },
    { place: "legion", activity: "legion", seconds: 5 }
];
function activityTiles(grid, origin, count) {
    const tiles = [origin];
    const seen = new Set([tileKey(origin.x, origin.y)]);
    for (let i = 0; i < tiles.length && tiles.length < count; i++) {
        const { x, y } = tiles[i];
        for (const [dx, dy] of DIRECTIONS) {
            const next = { x: x + dx, y: y + dy };
            const key = tileKey(next.x, next.y);
            if (seen.has(key) || !grid.walkable(next.x, next.y)) continue;
            seen.add(key);
            tiles.push(next);
        }
    }
    return tiles;
}

function chunkGrid(grid, chunk) {
    return { walkable: (x, y) => grid.chunkAt(x, y) === chunk && grid.walkable(x, y) };
}

export function assignActivityZones(grid, chunk, count) {
    const localGrid = chunkGrid(grid, chunk);
    const candidates = villageStops.map(({ place }) => activityTiles(
        localGrid, chunk.zones[place], count * villageStops.length
    ));
    const reserved = new Set();
    return Array.from({ length: count }, () => Object.fromEntries(villageStops.map(({ place }, index) => {
        const tile = candidates[index].find(({ x, y }) => !reserved.has(tileKey(x, y))) ?? chunk.zones[place];
        reserved.add(tileKey(tile.x, tile.y));
        return [place, tile];
    })));
}

export function createVillageRoutine(grid, chunk, soldierId, zones) {
    // A stable per-soldier seed preserves the route when a streamed chunk reloads.
    let seed = Number(soldierId.slice(4)) >>> 0;
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    const stops = [];
    for (let round = 0; round < 3; round++) {
        const shuffled = villageStops.slice();
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        if (stops.at(-1)?.place === shuffled[0].place) {
            [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
        }
        if (round === 2 && stops[0].place === shuffled.at(-1).place) {
            [shuffled[3], shuffled[4]] = [shuffled[4], shuffled[3]];
        }
        stops.push(...shuffled.map(stop => ({ ...stop, seconds: stop.seconds * (.65 + random() * .7) })));
    }
    const heading = Math.floor(random() * DIRECTIONS.length);
    const directions = [...DIRECTIONS.slice(heading), ...DIRECTIONS.slice(0, heading)];
    const routine = createRoutine(chunkGrid(grid, chunk), { zones }, stops, {
        walkSeconds: .69 + random() * .35, directions
    });
    let incoming = routine.steps.at(-1);
    for (const step of routine.steps) {
        if (step.activity === "walk") incoming = step;
        else {
            step.directionX = incoming.to.x - incoming.from.x;
            step.directionY = incoming.to.y - incoming.from.y;
        }
    }
    return routine;
}
