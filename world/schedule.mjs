export const jobs = Object.freeze({
    guard: "수호병",
    scout: "정찰병",
    gather: "채집병",
    smith: "대장장이",
    farmer: "농부",
    woodcutter: "나무꾼",
    expedition_cook: "원정 조리사",
    toolmaker: "도구 장인"
});
export const activities = Object.freeze({ expedition: "원정 중", scout: "정찰 중", gather: "채집 중", guard: "순찰 중" });

const scheduleURL = new URL("../data/schedule.json", import.meta.url);
const has = (object, key) => Object.hasOwn(object, key);
const isText = value => typeof value === "string" && value.trim().length > 0 && value.length <= 80;

export function validateSchedule(data, roster) {
    if (data?.version !== 1 || !data.jobs || typeof data.jobs !== "object" || Array.isArray(data.jobs) ||
        !Array.isArray(data.missions)) throw Error("일정 파일 형식이 올바르지 않습니다.");
    const soldiers = new Map(roster.map(soldier => [soldier.soldierId, soldier]));
    for (const [id, job] of Object.entries(data.jobs)) {
        if (!soldiers.has(id) || !has(jobs, job)) {
            throw Error("직업 배정을 확인해 주세요.");
        }
    }
    const ids = new Set();
    const assignments = new Map();
    for (const mission of data.missions) {
        if (!mission || !isText(mission.id) || ids.has(mission.id) || !isText(mission.name) ||
            !isText(mission.destination) || !has(activities, mission.kind) ||
            !Number.isSafeInteger(mission.start) || !Number.isSafeInteger(mission.end) ||
            mission.start <= 0 || mission.end > 8640000000000000 || mission.start >= mission.end ||
            !Array.isArray(mission.members) || !mission.members.length ||
            new Set(mission.members).size !== mission.members.length) {
            throw Error("일정 이름, 목적지, 시간, 파티 구성을 확인해 주세요.");
        }
        ids.add(mission.id);
        for (const id of mission.members) {
            if (!soldiers.has(id)) throw Error("명부에 없는 병사가 편성되어 있습니다.");
            if (!assignments.has(id)) assignments.set(id, []);
            assignments.get(id).push(mission);
        }
    }
    for (const [id, missions] of assignments) {
        missions.sort((first, second) => first.start - second.start);
        for (let i = 1; i < missions.length; i++) {
            if (missions[i].start < missions[i - 1].end) {
                throw Error(`@${soldiers.get(id).username} 병사의 일정이 겹칩니다.`);
            }
        }
    }
    return data;
}

export function activeMissions(schedule, now) {
    const active = new Map();
    for (const mission of schedule.missions) {
        if (mission.start <= now && now < mission.end) {
            for (const id of mission.members) active.set(id, mission);
        }
    }
    return active;
}

export async function fetchSchedule(roster) {
    const response = await fetch(scheduleURL, { cache: "no-cache" });
    if (!response.ok) throw Error(`일정을 불러오지 못했습니다. HTTP ${response.status}`);
    return validateSchedule(await response.json(), roster);
}
