import { DIRECTIONS, tileKey } from "./grid.mjs";
import { createActor, createRoutine } from "./life.mjs";

const FOUNDER_TITLES = new Map([
    ["primitive", "불씨지기"],
    ["bronze", "전사장"],
    ["iron", "부대장"],
    ["medieval", "기사단장"],
    ["industrial", "연대장"],
    ["modern", "군단장"]
]);

export function founderTitle(era) {
    return FOUNDER_TITLES.get(era.id) ?? "개국공신";
}

export function settlementPlan(config, livingPopulation) {
    const population = Math.max(livingPopulation, config.developedPopulation);
    const reached = config.eras.filter(era => era.population <= population);
    const era = reached.at(-1);
    const visualEra = reached.findLast(candidate => candidate.atlas && candidate.layout);
    return { era, visualEra, chunkCount: Math.max(1, Math.ceil(population / config.capacityPerChunk)) };
}

export function populate(grid, soldiers, config, plan, makeRoutine = createRoutine) {
    const queue = [[0, 0]];
    const queued = new Set([tileKey(0, 0)]);
    for (let i = 0; i < plan.chunkCount; i++) {
        const [cx, cy] = queue[i];
        grid.addChunk(cx, cy);
        for (const [dx, dy] of DIRECTIONS) {
            const x = cx + dx;
            const y = cy + dy;
            const key = tileKey(x, y);
            if (queued.has(key)) continue;
            queued.add(key);
            queue.push([x, y]);
        }
    }
    const routines = new Map();
    const sorted = soldiers.slice().sort((a, b) => Number(a.soldierId.slice(4)) - Number(b.soldierId.slice(4)));
    return sorted.map((soldier, i) => {
        const index = Math.floor(i / config.capacityPerChunk);
        if (!routines.has(index)) {
            const [cx, cy] = queue[index];
            routines.set(index, makeRoutine(grid, grid.chunks.get(tileKey(cx, cy))));
        }
        return createActor(soldier, routines.get(index));
    });
}
