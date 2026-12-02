import { validateDatabase } from "../engine/soldier-manager.js";
import { settlementPlan } from "./growth.mjs";
import { CHUNK_SIZE, TILE_SIZE } from "./grid.mjs";

const worldURL = new URL("../data/world.json", import.meta.url);
const rosterURL = new URL("../data/soldiers.json", import.meta.url);

async function getJSON(url) {
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) throw new Error(`${url.pathname}: HTTP ${response.status}`);
    return response.json();
}

let rosterPromise;
export function publicRoster() {
    rosterPromise ??= getJSON(rosterURL).then(data => {
        validateDatabase(data);
        return data.soldiers;
    }).catch(error => {
        rosterPromise = undefined;
        throw error;
    });
    return rosterPromise;
}

function checkWorldConfig(config) {
    const { version, capacityPerChunk, developedPopulation, eras } = config;
    if (version !== 1 || !Number.isSafeInteger(capacityPerChunk) || capacityPerChunk < 1 ||
        !Number.isSafeInteger(developedPopulation) || developedPopulation < 0 ||
        !Array.isArray(eras) || !eras.length ||
        eras[0].population !== 0 || !eras[0].atlas || !eras[0].layout) {
        throw new Error("월드 설정 형식 오류");
    }
    const ids = new Set();
    for (const [i, era] of eras.entries()) {
        if (!era.id || ids.has(era.id) || !era.name || !Number.isSafeInteger(era.population) ||
            (i > 0 && eras[i - 1].population >= era.population) || Boolean(era.atlas) !== Boolean(era.layout)) {
            throw new Error("월드 시대 설정 오류");
        }
        ids.add(era.id);
    }
}

function checkArt(atlas, layout) {
    const isTile = (x, y) => [x, y].every(n => Number.isInteger(n) && n >= 0 && n < CHUNK_SIZE);
    if (atlas.tileSize !== TILE_SIZE || atlas.grass.length !== 3 || !atlas.dirt || !atlas.edges ||
        !atlas.sprites?.E03 || !atlas.sprites?.E05) throw new Error("월드 아틀라스 형식 오류");
    for (const sprite of Object.values(atlas.sprites)) {
        if (!Array.isArray(sprite.size) || sprite.size.length !== 2 ||
            !sprite.size.every(n => Number.isInteger(n) && n > 0) ||
            !Array.isArray(sprite.pivot) || sprite.pivot.length !== 2 ||
            !sprite.pivot.every((n, i) => Number.isInteger(n) && n >= 0 && n < sprite.size[i])) {
            throw new Error("월드 스프라이트 기준점 오류");
        }
    }
    for (const template of [layout.home, layout.frontier]) {
        if (!template?.roads.every(([lx, ly, rx, ry]) =>
            isTile(lx, ly) && isTile(rx, ry) && lx <= rx && ly <= ry) ||
            !template.objects.every(([id, x, y]) => atlas.sprites[id] && isTile(x, y) &&
                (atlas.sprites[id].blocks || []).every(([dx, dy]) => isTile(x + dx, y + dy))) ||
            !["camp", "rest", "training", "legion", "supply"].every(zone =>
                Array.isArray(template.zones[zone]) && isTile(...template.zones[zone]))) {
            throw new Error("월드 배치 형식 오류");
        }
    }
}

export async function publicSettlement() {
    const [roster, config] = await Promise.all([publicRoster(), getJSON(worldURL)]);
    checkWorldConfig(config);
    const living = roster.filter(soldier => soldier.status === "alive");
    const plan = settlementPlan(config, living.length);
    return { roster, living, config, plan };
}

export async function publicWorld() {
    const settlement = await publicSettlement();
    const { plan } = settlement;
    const atlasURL = new URL(plan.visualEra.atlas, worldURL);
    const [atlas, layout] = await Promise.all([
        getJSON(atlasURL), getJSON(new URL(plan.visualEra.layout, worldURL))
    ]);
    checkArt(atlas, layout);
    return { ...settlement, atlas, layout, atlasURL };
}
