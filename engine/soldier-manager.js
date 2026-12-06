
// OFOA · 1F1A
// Soldier Management Engine v1.0

import {
    createSoldier,
    soldierToCharacter,
    validateCharacter
} from "./character-generator.js";

import { accrueUntil, validResourceLedger } from "./resources.mjs";

const STORAGE_KEY = "dws-soldiers-v1";
const COMMANDER_LIMIT = 5;

export const BASE_STATS = Object.freeze({
    maxHp: 100,
    hp: 100,
    attack: 10,
    defense: 5,
    speed: 5,
    experience: 0,
    kills: 0,
    deaths: 0,
    wins: 0,
    battles: 0
});

function emptyDatabase() {
    return {
        version: 1,
        nextId: 1,
        soldiers: []
    };
}

// Database validation

export function validateDatabase(data) {
    if (
        !data ||
        data.version !== 1 ||
        !Array.isArray(data.soldiers) ||
        !Number.isSafeInteger(data.nextId) ||
        data.nextId < 1
    ) {
        throw new Error("잘못된 데이터 형식입니다.");
    }

    const ids = new Set();
    const accounts = new Set();
    let maxId = 0;
    let commanders = 0;

    for (const soldier of data.soldiers) {
        if (
            !soldier ||
            typeof soldier.soldierId !== "string" ||
            !/^DWS-\d{6,}$/.test(soldier.soldierId) ||
            typeof soldier.username !== "string" ||
            !["instagram", "tiktok"].includes(soldier.platform) ||
            !["alive", "dead"].includes(soldier.status) ||
            !["commander", "soldier"].includes(soldier.rank) ||
            soldier.civilization !== "primitive" ||
            !Number.isInteger(soldier.level) ||
            soldier.level < 1 ||
            !soldier.appearance ||
            !soldier.equipment ||
            !soldier.stats ||
            !validateCharacter(soldierToCharacter(soldier))
        ) {
            throw new Error("잘못된 병사 데이터가 있습니다.");
        }

        if (soldier.resourceLedger !== undefined && !validResourceLedger(soldier.resourceLedger)) {
            throw new Error("잘못된 채집 기록입니다.");
        }

        for (const key of Object.keys(BASE_STATS)) {
            if (
                !Number.isFinite(soldier.stats[key]) ||
                soldier.stats[key] < 0
            ) {
                throw new Error("잘못된 능력치입니다.");
            }
        }

        if (
            soldier.stats.maxHp <= 0 ||
            soldier.stats.hp > soldier.stats.maxHp ||
            (soldier.status === "dead" && soldier.stats.hp !== 0) ||
            (soldier.status === "alive" && soldier.stats.hp <= 0)
        ) {
            throw new Error("잘못된 생존 상태입니다.");
        }

        const account = normalizeUsername(
            soldier.username
        );

        const key = `${soldier.platform}:${account}`;
        const number = Number(soldier.soldierId.slice(4));

        if (!Number.isSafeInteger(number) || number < 1) {
            throw new Error("잘못된 병사 번호입니다.");
        }

        if (ids.has(number) || accounts.has(key)) {
            throw new Error("중복 병사 데이터가 있습니다.");
        }

        ids.add(number);
        accounts.add(key);

        maxId = Math.max(maxId, number);

        if (soldier.rank === "commander") {
            commanders++;
        }
    }

    if (
        data.nextId <= maxId ||
        commanders > COMMANDER_LIMIT
    ) {
        throw new Error("병사 번호 또는 계급 오류입니다.");
    }

    return true;
}

// Local database

function readDatabase() {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw === null) {
        return emptyDatabase();
    }

    const data = JSON.parse(raw);

    validateDatabase(data);

    return data;
}

function saveDatabase(data) {
    validateDatabase(data);

    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(data)
    );
}

// Username normalization

export function normalizeUsername(username) {
    const value = String(username)
        .trim()
        .replace(/^@/, "")
        .toLowerCase();

    if (!/^[a-z0-9._]{1,30}$/.test(value)) {
        throw new Error("올바른 SNS 계정명을 입력해주세요.");
    }

    return value;
}

// Get all soldiers

export function getSoldiers() {
    return readDatabase().soldiers;
}

// Find soldier by ID

export function getSoldier(soldierId) {
    return getSoldiers().find(
        soldier => soldier.soldierId === soldierId
    ) || null;
}

// Register follower and summon soldier

export function registerFollower(
    username,
    platform = "instagram"
) {
    const account = normalizeUsername(username);

    const source = String(platform).toLowerCase();

    if (!["instagram", "tiktok"].includes(source)) {
        throw new Error("지원하지 않는 SNS 플랫폼입니다.");
    }

    const database = readDatabase();

    const duplicate = database.soldiers.some(
        soldier =>
            soldier.platform === source &&
            normalizeUsername(soldier.username) === account
    );

    if (duplicate) {
        throw new Error("이미 등록된 팔로워입니다.");
    }

    const soldierId =
        "DWS-" +
        String(database.nextId).padStart(6, "0");

    const soldier = createSoldier(
        account,
        soldierId
    );

    soldier.platform = source;

    soldier.rank =
        database.nextId <= COMMANDER_LIMIT
            ? "commander"
            : "soldier";

    soldier.stats = { ...BASE_STATS };

    soldier.status = "alive";

    soldier.updatedAt = new Date().toISOString();

    soldier.resourceLedger = { accruedMs: 0, since: Date.parse(soldier.updatedAt) };
    soldier.lastBattleAt = null;

    database.soldiers.push(soldier);

    database.nextId++;

    saveDatabase(database);

    return soldier;
}

// Search soldiers

export function searchSoldiers(query = "") {
    const keyword = String(query)
        .trim()
        .toLowerCase()
        .replace(/^@/, "");

    return getSoldiers().filter(soldier =>
        soldier.username.toLowerCase().includes(keyword) ||
        soldier.soldierId.toLowerCase().includes(keyword)
    );
}

// Population statistics

export function getPopulationStats() {
    const soldiers = getSoldiers();

    return {
        total: soldiers.length,

        alive: soldiers.filter(
            s => s.status === "alive"
        ).length,

        dead: soldiers.filter(
            s => s.status === "dead"
        ).length,

        commanders: soldiers.filter(
            s => s.rank === "commander"
        ).length,

        regular: soldiers.filter(
            s => s.rank === "soldier"
        ).length,

        instagram: soldiers.filter(
            s => s.platform === "instagram"
        ).length,

        tiktok: soldiers.filter(
            s => s.platform === "tiktok"
        ).length
    };
}

// Mark soldier as dead

export function markSoldierDead(soldierId) {
    const database = readDatabase();

    const soldier = database.soldiers.find(
        s => s.soldierId === soldierId
    );

    if (!soldier) {
        throw new Error("병사를 찾을 수 없습니다.");
    }

    if (soldier.status === "dead") {
        throw new Error("이미 사망한 병사입니다.");
    }

    const now = Date.now();
    soldier.resourceLedger = accrueUntil(soldier, now);
    soldier.status = "dead";

    soldier.stats.hp = 0;

    soldier.stats.deaths++;

    soldier.updatedAt = new Date(now).toISOString();

    saveDatabase(database);

    return soldier;
}

// Revive soldier

export function reviveSoldier(soldierId) {
    const database = readDatabase();

    const soldier = database.soldiers.find(
        s => s.soldierId === soldierId
    );

    if (!soldier) {
        throw new Error("병사를 찾을 수 없습니다.");
    }

    if (soldier.status === "alive") {
        throw new Error("이미 생존 중인 병사입니다.");
    }

    const now = Date.now();
    soldier.resourceLedger = accrueUntil(soldier, now);
    soldier.status = "alive";

    soldier.stats.hp = soldier.stats.maxHp;

    soldier.updatedAt = new Date(now).toISOString();

    saveDatabase(database);

    return soldier;
}

export function updateSoldierAppearance(soldierId, changes) {
    const database = readDatabase();
    const soldier = database.soldiers.find(entry => entry.soldierId === soldierId);
    if (!soldier) throw new Error("병사를 찾을 수 없습니다.");
    for (const part of ["hair", "top", "bottom", "accessory"]) {
        if (Object.hasOwn(changes, part)) soldier.appearance[part] = changes[part];
    }
    const now = Date.now();
    soldier.resourceLedger ??= accrueUntil(soldier, now);
    soldier.updatedAt = new Date(now).toISOString();
    saveDatabase(database);
    return soldier;
}

// Convert soldier data for rendering

export function getSoldierCharacter(soldierId) {
    const soldier = getSoldier(soldierId);

    if (!soldier) {
        throw new Error("병사를 찾을 수 없습니다.");
    }

    return soldierToCharacter(soldier);
}

// Export database

export function exportDatabase() {
    return JSON.stringify(
        readDatabase(),
        null,
        2
    );
}

// Import database
// Existing database will be replaced.

export function importDatabase(json) {
    const data =
        typeof json === "string"
            ? JSON.parse(json)
            : json;

    validateDatabase(data);

    saveDatabase(data);

    return getPopulationStats();
}
