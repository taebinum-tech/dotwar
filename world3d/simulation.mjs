import { ACTIVITIES as ORIGINAL_ACTIVITIES, createRoutine } from "../world/life.mjs";

export const ACTIVITIES = {
    ...ORIGINAL_ACTIVITIES,
    gather: "자원 채집",
    build: "거처 건설"
};

const villageStops = [
    { place: "camp", activity: "camp", seconds: 4 },
    { place: "supply", activity: "gather", seconds: 6 },
    { place: "training", activity: "build", seconds: 7 },
    { place: "rest", activity: "rest", seconds: 8 },
    { place: "legion", activity: "legion", seconds: 5 }
];
const materialPerDelivery = 2;
const materialPerShift = 2;
const constructionGoal = 16;

export function createVillageRoutine(grid, chunk) {
    const localGrid = { walkable: (x, y) => grid.chunkAt(x, y) === chunk && grid.walkable(x, y) };
    const routine = createRoutine(localGrid, chunk, villageStops);
    let incoming = routine.steps.at(-1);
    for (const step of routine.steps) {
        if (step.activity === "walk") incoming = step;
        else {
            step.directionX = incoming.to.x - incoming.from.x;
            step.directionY = incoming.to.y - incoming.from.y;
        }
    }
    routine.deliveries = routine.steps.find(step => step.activity === "gather").start + villageStops[1].seconds;
    routine.shifts = routine.steps.find(step => step.activity === "build").start + villageStops[2].seconds;
    return routine;
}

function eventsSinceStart(actor, end, time) {
    const { phase, routine: { duration } } = actor;
    return Math.floor((phase + time - end) / duration) - Math.floor((phase - end) / duration);
}

export function settlementWork(actors, time) {
    let gathered = 0;
    let shifts = 0;
    for (const actor of actors) {
        gathered += materialPerDelivery * eventsSinceStart(actor, actor.routine.deliveries, time);
        shifts += materialPerShift * eventsSinceStart(actor, actor.routine.shifts, time);
    }
    const built = Math.min(constructionGoal, shifts, gathered);
    return { materials: gathered - built, progress: built / constructionGoal };
}
