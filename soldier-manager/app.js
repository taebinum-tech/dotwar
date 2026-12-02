
// Dot War Simulation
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
    renderCharacter
} from "../engine/character-renderer.js";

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

    const stage = element("div", "sprite-stage");

    const canvas = document.createElement("canvas");

    canvas.width = 64;
    canvas.height = 64;

    stage.appendChild(canvas);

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
            ? "지휘관"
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

    const statItems = [
        ["공격력", soldier.stats.attack],
        ["방어력", soldier.stats.defense],
        ["이동속도", soldier.stats.speed],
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

    actions.append(statusButton, jsonButton);

    card.append(
        stage,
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

    Promise.resolve()
        .then(() => renderCharacter(canvas, character))
        .catch(error => {
            stage.replaceChildren(
                element(
                    "p",
                    "error",
                    "이미지 로딩 오류"
                )
            );

            console.error(error);
        });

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
            `DWS-soldiers-${date}.json`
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

// Reset database

$("resetDatabaseButton").addEventListener(
    "click",
    () => {

        const answer = prompt(
            "모든 병사 데이터가 삭제됩니다.\n"
            + "초기화하려면 RESET을 입력하세요."
        );

        if (answer !== "RESET") return;

        try {
            // Backup before reset
            downloadJSON(
                exportDatabase(),
                `DWS-before-reset-${Date.now()}.json`
            );

            importDatabase({
                version: 1,
                nextId: 1,
                soldiers: []
            });

            currentPage = 0;

            refresh();

            showMessage(
                "전체 초기화 완료. 다음 병사 번호: DWS-000001"
            );

        } catch (error) {
            showMessage(error.message, true);
        }
    }
);

// Sync between browser tabs

window.addEventListener("storage", event => {
    if (
        event.key === "dws-soldiers-v1" ||
        event.key === null
    ) {
        refresh();
    }
});

// Initialization

refresh();
