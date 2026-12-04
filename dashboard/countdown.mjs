// 토요일 전쟁 카운트다운: 방문자 기기 시간대와 무관하게 한국 시간(KST, UTC+9) 기준
const KST_OFFSET = 9 * 60 * 60 * 1000;
const WAR_DAY = 6;   // 토요일
const WAR_HOUR = 21; // 21:00 KST

export function nextWarTime(now = Date.now()) {
    // UTC 필드가 KST 벽시계 시각을 가리키도록 이동해 계산한다.
    const kst = new Date(now + KST_OFFSET);
    const target = new Date(kst);
    target.setUTCDate(kst.getUTCDate() + (WAR_DAY - kst.getUTCDay() + 7) % 7);
    target.setUTCHours(WAR_HOUR, 0, 0, 0);
    // 이미 토요일 21:00(KST)이 지났다면 다음 주 토요일
    if (target <= kst) target.setUTCDate(target.getUTCDate() + 7);
    return target.getTime() - KST_OFFSET;
}

export function remainingWarTime(now = Date.now()) {
    const diff = nextWarTime(now) - now;
    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const m = Math.floor((diff / 1000 / 60) % 60);
    const s = Math.floor((diff / 1000) % 60);

    return { d, h, m, s };
}

export function updateCountdown() {
    const { d, h, m, s } = remainingWarTime();
    const pad = (n) => String(n).padStart(2, "0");
    document.getElementById("countdown").innerText = `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s`;
}
