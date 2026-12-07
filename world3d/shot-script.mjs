export const exampleScript = "마을 전체를 위에서 3초 보여줘. 그다음 거처를 가까이에서 5초 보여줘. 마지막은 모닥불을 비추면서 끝내.";
export const scriptLimit = 110;

const landmarks = [
    ["안개 숲 입구", /안개\s*숲\s*(?:입구|길)|숲\s*입구/],
    ["숲 앞 큰 바위", /(?:숲\s*앞\s*)?큰\s*바위/],
    ["모닥불", /모닥불|캠프/],
    ["창고", /창고|보급소/],
    ["훈련장", /훈련장|훈련소/],
    ["집결지", /집결지|군단장 거처/],
    ["거처", /거처|움막/],
    ["중앙 광장", /중앙\s*광장|마을\s*중앙/]
];

const subjectBeforeAction = /([\p{Letter}\p{Number}_@.:-]+?)(?:에게|한테|을|를)\s/u;
const explicitId = /(?:DWS-\d{6,}|(?:instagram:|tiktok:)?@[\w.]+|(?:instagram:|tiktok:)[\w.]+)/i;
const namedAfterFollow = /(?:(?:병사|주민)\s*추적|추적)\s+([\p{Letter}\p{Number}_.:-]+)/u;
const closeShot = /가까이|클로즈업|다가가|줌인/;

export function compileScript(text, resolveSoldier) {
    const lines = text.normalize("NFC").split(/[\n!?;]+|[.,](?=\s|$)|\s+(?=그\s*다음|그리고|마지막(?:으로|은)?\s)/)
        .map(line => line.trim().replace(/^(?:그\s*다음(?:에|은)?|그리고|마지막(?:으로|은)?|처음(?:에|은)?|먼저)\s*/, ""))
        .filter(Boolean);
    if (!lines.length) throw new Error("촬영할 장면을 입력하세요.");
    if (lines.length > 12) throw new Error("촬영 지시는 최대 12개 장면까지 입력할 수 있습니다.");

    const shots = lines.map((line, index) => {
        const problem = description => new Error(`${index + 1}번째 장면 · ${description}`);
        const durations = [...line.matchAll(/([+-]?\d+(?:\.\d+)?)\s*초/g)];
        if (durations.length > 1) throw problem("장면마다 시간을 한 번만 지정하세요.");
        const seconds = durations.length ? Number(durations[0][1]) : 3;
        if (!Number.isFinite(seconds) || seconds < 1 || seconds > 60) throw problem("장면 시간은 1~60초로 입력하세요.");
        const slow = /천천히|부드럽게/.test(line);

        if (/따라|추적/.test(line)) {
            const query = (line.match(explicitId)?.[0] ?? line.match(subjectBeforeAction)?.[1] ??
                line.match(namedAfterFollow)?.[1])?.replace(/^(instagram|tiktok):@/i, "$1:");
            if (!query) throw problem("따라갈 병사의 @계정 또는 병사 ID를 적어 주세요.");
            const soldier = resolveSoldier(query);
            if (soldier.ambiguous) throw problem(`‘${query}’가 여러 명입니다. 병사 ID를 적어 주세요.`);
            if (soldier.index === -1) throw problem(`‘${query}’ 병사를 찾을 수 없습니다.`);
            return { type: "follow", label: soldier.label + " 추적", index: soldier.index, seconds, slow,
                close: closeShot.test(line) };
        }

        const landmark = landmarks.find(([, pattern]) => pattern.test(line));
        if (landmark) return { type: "place", label: landmark[0], seconds, slow,
            close: closeShot.test(line), high: /위에서|상공/.test(line) };
        if (/전체|전경|전망/.test(line) && /마을|월드|전체\s*보기|전경/.test(line)) {
            return { type: "overview", label: "마을 전체", seconds, slow, high: /위에서|상공/.test(line) };
        }
        throw problem("전체 보기, 병사 따라가기 또는 장소 촬영을 지정하세요.");
    });
    const duration = shots.reduce((sum, shot) => sum + shot.seconds, 0);
    if (duration > scriptLimit) throw new Error(`촬영 지시 전체는 ${scriptLimit}초 이내로 입력하세요.`);
    return { shots, duration };
}
