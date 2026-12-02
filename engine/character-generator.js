
// Dot War Simulation
// Character Generation Engine v1.0

export const PARTS = {
    body: ["C01"],
    face: ["F01"],
    hair: ["H01", "H02", "H04"],
    beard: ["B01", "B02"],
    top: ["T01", "T02", "T03", "T04", "T05"],
    bottom: ["P01", "P02", "P03", "P04", "P05"],
    accessory: ["A00", "A01", "A02"],
    weapon: ["W01", "W02"],
    shield: ["S01"]
};

// 기본 캐릭터
export function createDefaultCharacter() {
    const character = {};

    for (const [category, options] of Object.entries(PARTS)) {
        character[category] = options[0];
    }

    return character;
}

// 랜덤 캐릭터 생성
export function generateRandomCharacter() {
    const character = {};

    for (const [category, options] of Object.entries(PARTS)) {
        const index = Math.floor(Math.random() * options.length);
        character[category] = options[index];
    }

    return character;
}

// 외형 조합 ID 생성
export function getCharacterId(character) {
    return Object.keys(PARTS)
        .map(category => character[category])
        .join("-");
}

// 전체 조합 수 계산
export function getTotalCombinations() {
    return Object.values(PARTS)
        .reduce((total, options) => total * options.length, 1);
}

// 전체 캐릭터 조합 생성
export function generateAllCharacters() {
    let combinations = [{}];

    for (const [category, options] of Object.entries(PARTS)) {
        combinations = combinations.flatMap(character =>
            options.map(option => ({
                ...character,
                [category]: option
            }))
        );
    }

    return combinations;
}

// 캐릭터 데이터 유효성 검사
export function validateCharacter(character) {
    if (!character || typeof character !== "object") {
        return false;
    }

    return Object.entries(PARTS).every(
        ([category, options]) =>
            options.includes(character[category])
    );
}

// 가상 팔로워 병사 생성
export function createSoldier(username, soldierId) {
    const character = generateRandomCharacter();

    return {
        soldierId,
        username,
        civilization: "primitive",
        appearance: {
            body: character.body,
            face: character.face,
            hair: character.hair,
            beard: character.beard,
            top: character.top,
            bottom: character.bottom,
            accessory: character.accessory
        },
        equipment: {
            weapon: character.weapon,
            shield: character.shield
        },
        rank: "soldier",
        level: 1,
        status: "alive",
        createdAt: new Date().toISOString()
    };
}

// 병사 데이터를 렌더링용 데이터로 변환
export function soldierToCharacter(soldier) {
    return {
        ...soldier.appearance,
        ...soldier.equipment
    };
}
