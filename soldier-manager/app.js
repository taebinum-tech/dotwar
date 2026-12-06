
// OFOA · 1F1A
// Soldier Manager Controller v1.0

import {
    registerFollower,
    getSoldiers,
    getPopulationStats,
    markSoldierDead,
    reviveSoldier,
    getSoldierCharacter,
    exportDatabase,
    importDatabase
} from "../engine/soldier-manager.js";

import {
    getCharacterId
} from "../engine/character-generator.js";

const $ = id => document.getElementById(id);

const PAGE_SIZE = 30;

let currentPage = 0;

// Message

function showMessage(message, error = false) {
    $("message").textContent = message;
    $("message").className =
        error ? "error" : "success";
}

// Population statistics

function updateStats() {
    const stats = getPopulationStats();

    $("totalCount").textContent = stats.total;
    $("aliveCount").textContent = stats.alive;
    $("deadCount").textContent = stats.dead;
    $("commanderCount").textContent = stats.commanders;
}

// DOM helper

function element(tag, className, text) {
    const node = document.createElement(tag);

    if (className) {
        node.className = className;
    }

    if (text !== undefined) {
        node.textContent = text;
    }

    return node;
}

// Soldier card

function createSoldierCard(soldier) {

    const card = element(
        "article",
        `soldier-card ${soldier.rank} ${soldier.status}`
    );

    const id = element(
        "p",
        "soldier-id",
        soldier.soldierId
    );

    const name = element(
        "h3",
        "soldier-name",
        `@${soldier.username}`
    );

    const platform =
        soldier.platform === "instagram"
            ? "Instagram"
            : "TikTok";

    const rank =
        soldier.rank === "commander"
            ? "개국공신"
            : "일반 병사";

    const meta = element(
        "p",
        "soldier-meta",
        `${platform} · ${rank} · Lv.${soldier.level}`
    );

    if (soldier.rank === "commander") {
        meta.classList.add("rank-commander");
    }

    const status = element(
        "p",
        soldier.status === "alive"
            ? "status-alive"
            : "status-dead",
        soldier.status === "alive"
            ? "생존"
            : "사망"
    );

    const hpText = element(
        "p",
        "soldier-meta",
        `HP ${soldier.stats.hp} / ${soldier.stats.maxHp}`
    );

    const hpTrack = element("div", "hp-track");
    const hpFill = element("div", "hp-fill");

    const hpPercent = Math.max(
        0,
        Math.min(
            100,
            soldier.stats.hp /
            soldier.stats.maxHp * 100
        )
    );

    hpFill.style.width = `${hpPercent}%`;

    hpTrack.appendChild(hpFill);

    const stats = element("div", "soldier-stats");

    const base = soldier.rank === "commander" ? 7 : 5;
    const statItems = [
        ["근력", soldier.attributes?.strength ?? base],
        ["민첩", soldier.attributes?.agility ?? base],
        ["체력", soldier.attributes?.vitality ?? base],
        ["경험치", soldier.stats.experience],
        ["전투", soldier.stats.battles],
        ["승리", soldier.stats.wins],
        ["처치", soldier.stats.kills],
        ["사망", soldier.stats.deaths]
    ];

    for (const [label, value] of statItems) {
        stats.appendChild(
            element("div", "", `${label}: ${value}`)
        );
    }

    const character = getSoldierCharacter(
        soldier.soldierId
    );

    const appearance = element(
        "p",
        "appearance-id",
        getCharacterId(character)
    );

    const actions = element("div", "soldier-actions");

    const statusButton = element(
        "button",
        soldier.status === "alive" ? "danger" : "",
        soldier.status === "alive"
            ? "사망 처리"
            : "부활"
    );

    statusButton.addEventListener("click", () => {
        try {
            if (soldier.status === "alive") {
                if (!confirm(
                    `@${soldier.username} 병사를 사망 처리할까요?`
                )) return;

                markSoldierDead(soldier.soldierId);

                showMessage(
                    `${soldier.soldierId} 사망 처리 완료`
                );

            } else {
                if (!confirm(
                    `@${soldier.username} 병사를 부활시킬까요?`
                )) return;

                reviveSoldier(soldier.soldierId);

                showMessage(
                    `${soldier.soldierId} 부활 완료`
                );
            }

            refresh();

        } catch (error) {
            showMessage(error.message, true);
        }
    });

    const jsonButton = element(
        "button",
        "",
        "정보 저장"
    );

    jsonButton.addEventListener("click", () => {
        downloadJSON(
            JSON.stringify(soldier, null, 2),
            `${soldier.soldierId}.json`
        );
    });

    const preview = element("button", "", "3D 외형");
    preview.addEventListener("click", () => window.dispatchEvent(new CustomEvent("ofoa:appearance", {
        detail: soldier.soldierId
    })));
    actions.append(preview, statusButton, jsonButton);

    card.append(
        id,
        name,
        meta,
        status,
        hpText,
        hpTrack,
        stats,
        appearance,
        actions
    );

    return card;
}

// Filtering

function getFilteredSoldiers() {

    const query = $("searchInput")
        .value.trim()
        .toLowerCase()
        .replace(/^@/, "");

    const status = $("statusFilter").value;
    const rank = $("rankFilter").value;
    const platform = $("platformFilter").value;

    return getSoldiers()
        .filter(soldier => {

            const matchQuery =
                soldier.username
                    .toLowerCase()
                    .includes(query) ||
                soldier.soldierId
                    .toLowerCase()
                    .includes(query);

            const matchStatus =
                status === "all" ||
                soldier.status === status;

            const matchRank =
                rank === "all" ||
                soldier.rank === rank;

            const matchPlatform =
                platform === "all" ||
                soldier.platform === platform;

            return matchQuery &&
                matchStatus &&
                matchRank &&
                matchPlatform;
        })
        .sort((a, b) =>
            Number(a.soldierId.slice(4)) -
            Number(b.soldierId.slice(4))
        );
}

// Render soldier list

function renderSoldiers() {

    const list = $("soldierList");

    const soldiers = getFilteredSoldiers();

    const totalPages = Math.max(
        1,
        Math.ceil(soldiers.length / PAGE_SIZE)
    );

    currentPage = Math.max(
        0,
        Math.min(currentPage, totalPages - 1)
    );

    list.replaceChildren();

    $("listCount").textContent =
        `${soldiers.length}명`;

    $("pageInfo").textContent =
        `${currentPage + 1} / ${totalPages}`;

    $("prevPage").disabled = currentPage === 0;

    $("nextPage").disabled =
        currentPage >= totalPages - 1;

    if (soldiers.length === 0) {

        const message = getSoldiers().length === 0
            ? "아직 소환된 병사가 없습니다."
            : "검색 조건에 맞는 병사가 없습니다.";

        list.appendChild(
            element("div", "empty-state", message)
        );

        return;
    }

    const start = currentPage * PAGE_SIZE;

    const pageSoldiers = soldiers.slice(
        start,
        start + PAGE_SIZE
    );

    for (const soldier of pageSoldiers) {
        list.appendChild(
            createSoldierCard(soldier)
        );
    }
}

// Refresh

function refresh() {
    try {
        updateStats();
        renderSoldiers();
    } catch (error) {
        showMessage(error.message, true);
        console.error(error);
    }
}

// Summon follower

$("summonForm").addEventListener(
    "submit",
    event => {

        event.preventDefault();

        try {
            const soldier = registerFollower(
                $("username").value,
                $("platform").value
            );

            $("username").value = "";

            $("searchInput").value = "";
            $("statusFilter").value = "all";
            $("rankFilter").value = "all";
            $("platformFilter").value = "all";

            currentPage = Math.floor(
                (getSoldiers().length - 1) / PAGE_SIZE
            );

            showMessage(
                `소환 완료: ${soldier.soldierId}`
                + ` · @${soldier.username}`
            );

            refresh();

        } catch (error) {
            showMessage(error.message, true);
        }
    }
);

// Search and filters

$("searchInput").addEventListener("input", () => {
    currentPage = 0;
    refresh();
});

for (const id of [
    "statusFilter",
    "rankFilter",
    "platformFilter"
]) {
    $(id).addEventListener("change", () => {
        currentPage = 0;
        refresh();
    });
}

// Pagination

$("prevPage").addEventListener("click", () => {
    currentPage--;
    refresh();
});

$("nextPage").addEventListener("click", () => {
    currentPage++;
    refresh();
});

// Download JSON

function downloadJSON(json, filename) {

    const blob = new Blob(
        [json],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(
        () => URL.revokeObjectURL(url),
        1000
    );
}

// Database export

$("exportButton").addEventListener("click", () => {
    try {
        const date = new Date()
            .toISOString()
            .slice(0, 10);

        downloadJSON(
            exportDatabase(),
            `OFOA-soldiers-${date}.json`
        );

        showMessage("백업 파일 생성 완료");

    } catch (error) {
        showMessage(error.message, true);
    }
});

// Database import

$("importButton").addEventListener("click", () => {
    $("importFile").click();
});

$("importFile").addEventListener(
    "change",
    async event => {

        const file = event.target.files[0];

        if (!file) return;

        try {
            if (!confirm(
                "기존 병사 데이터가 백업 파일의 내용으로 "
                + "교체됩니다. 계속할까요?"
            )) return;

            const json = await file.text();

            importDatabase(json);

            currentPage = 0;

            refresh();

            showMessage("병사 데이터 복원 완료");

        } catch (error) {
            showMessage(error.message, true);

        } finally {
            event.target.value = "";
        }
    }
);

async function loadPublishedRoster() {
    const response = await fetch(new URL("../data/soldiers.json", import.meta.url), { cache: "no-cache" });
    if (!response.ok) throw new Error("운영 명부를 불러올 수 없습니다.");
    importDatabase(await response.json());
    currentPage = 0;
    refresh();
}

$("loadPublicRoster").addEventListener("click", async () => {
    if (!confirm("운영 명부로 이 브라우저의 현재 초안을 교체할까요?")) return;
    try {
        await loadPublishedRoster();
        $("roster-sync").textContent = "운영 명부를 불러왔습니다.";
    } catch (error) {
        $("roster-sync").textContent = error.message;
    }
});

$("copyRoster").addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(exportDatabase() + "\n");
        $("roster-sync").textContent = "명부를 복사했습니다. GitHub 편집 화면에 붙여넣으세요.";
    } catch {
        $("roster-sync").textContent = "복사할 수 없습니다. 데이터 백업으로 JSON을 내려받으세요.";
    }
});

export { refresh };

// Sync between browser tabs

window.addEventListener("storage", event => {
    if (
        event.key === "dws-soldiers-v1" ||
        event.key === null
    ) {
        refresh();
    }
});

if (localStorage.getItem("dws-soldiers-v1") === null) {
    await loadPublishedRoster();
} else {
    $("roster-sync").textContent = "이 브라우저에 저장된 명부 초안을 열었습니다.";
    refresh();
}
