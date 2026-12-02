
// Dot War Simulation
// Character Lab Controller v1.0

import {
    renderCharacter,
    loadSprite,
    downloadCharacter,
    LAYER_ORDER
} from "../engine/character-renderer.js";

import {
    PARTS,
    createDefaultCharacter,
    generateRandomCharacter,
    generateAllCharacters,
    getCharacterId,
    getTotalCombinations,
    validateCharacter
} from "../engine/character-generator.js";

const $ = id => document.getElementById(id);

const canvas = $("characterCanvas");

const LABELS = {
    body: "베이스 바디",
    face: "얼굴",
    hair: "헤어",
    beard: "수염",
    top: "상체 의상",
    bottom: "하체 의상",
    accessory: "머리 장신구",
    weapon: "무기",
    shield: "방패"
};

const PART_NAMES = {
    C01: "기본 체형",
    F01: "기본 얼굴",
    H01: "헝클어진 짧은 머리",
    H02: "덥수룩한 머리",
    H04: "짧은 삭발 스타일",
    B01: "수염 없음",
    B02: "수염",
    A00: "장신구 없음",
    A01: "장신구 1",
    A02: "장신구 2",
    S01: "나무껍질 방패"
};

let character = createDefaultCharacter();

const hiddenLayers = new Set();

let renderRequest = 0;

let allCharacters = [];
let currentPage = 0;
let galleryRequest = 0;

const PAGE_SIZE = 60;
const ISSUE_KEY = "dws-character-lab-issues";

const selects = {};

// Character preview

async function updateCharacter() {
    const request = ++renderRequest;
    const snapshot = { ...character };

    $("characterId").textContent =
        getCharacterId(snapshot);

    $("renderStatus").textContent =
        "캐릭터 렌더링 중...";

    $("renderStatus").className = "";

    $("downloadPngButton").disabled = true;

    try {
        await renderCharacter(canvas, snapshot, {
            hiddenLayers: [...hiddenLayers]
        });

        if (request !== renderRequest) return;

        $("renderStatus").textContent =
            "캐릭터 렌더링 완료";

        $("renderStatus").className = "success";
        $("downloadPngButton").disabled = false;

    } catch (error) {
        if (request !== renderRequest) return;

        $("renderStatus").textContent =
            error.message;

        $("renderStatus").className = "error";

        canvas.getContext("2d").clearRect(
            0, 0, 64, 64
        );

        console.error(error);
    }
}

// Part selectors

function buildPartControls() {
    const container = $("partControls");

    container.replaceChildren();

    for (const [category, options]
        of Object.entries(PARTS)) {

        const row = document.createElement("div");
        row.className = "part-row";

        const label = document.createElement("label");
        label.textContent = LABELS[category];
        label.htmlFor = `part-${category}`;

        const select = document.createElement("select");
        select.id = `part-${category}`;

        for (const id of options) {
            const option = document.createElement("option");

            option.value = id;

            option.textContent = PART_NAMES[id]
                ? `${id} - ${PART_NAMES[id]}`
                : id;

            select.appendChild(option);
        }

        select.value = character[category];

        select.disabled = options.length === 1;

        select.addEventListener("change", () => {
            character[category] = select.value;
            updateCharacter();
        });

        selects[category] = select;

        row.append(label, select);
        container.appendChild(row);
    }
}

function syncControls() {
    for (const [category, select]
        of Object.entries(selects)) {

        select.value = character[category];
    }
}

function applyCharacter(data) {
    character = { ...data };

    syncControls();
    updateCharacter();
}

// Random and reset

$("randomButton").addEventListener("click", () => {
    applyCharacter(generateRandomCharacter());
});

$("resetButton").addEventListener("click", () => {
    hiddenLayers.clear();

    $("layerControls")
        .querySelectorAll("input")
        .forEach(input => input.checked = true);

    applyCharacter(createDefaultCharacter());
});

// Zoom

function updateZoom() {
    const zoom = Number($("zoomSelect").value);
    const size = 64 * zoom;

    $("canvasWrapper").style.width = `${size}px`;
    $("canvasWrapper").style.height = `${size}px`;
}

$("zoomSelect").addEventListener(
    "change",
    updateZoom
);

// Background

$("backgroundSelect").addEventListener(
    "change",
    event => {
        $("previewStage").className =
            `preview-stage ${event.target.value}`;
    }
);

// Pixel grid

$("gridToggle").addEventListener(
    "change",
    event => {
        $("pixelGrid").hidden =
            !event.target.checked;
    }
);

// Layer visibility

function buildLayerControls() {
    const container = $("layerControls");

    container.replaceChildren();

    for (const layer of LAYER_ORDER) {
        const label = document.createElement("label");
        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.checked = true;

        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                hiddenLayers.delete(layer);
            } else {
                hiddenLayers.add(layer);
            }

            updateCharacter();
        });

        label.append(
            checkbox,
            ` ${LABELS[layer]}`
        );

        container.appendChild(label);
    }
}

// PNG download

$("downloadPngButton").addEventListener(
    "click",
    () => {
        downloadCharacter(
            canvas,
            `${getCharacterId(character)}.png`
        );
    }
);

// JSON download

function downloadJSON(data, filename) {
    const blob = new Blob(
        [JSON.stringify(data, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$("downloadJsonButton").addEventListener(
    "click",
    () => {
        downloadJSON(
            character,
            `${getCharacterId(character)}.json`
        );
    }
);

// JSON import

$("loadJsonButton").addEventListener(
    "click",
    () => $("jsonFileInput").click()
);

$("jsonFileInput").addEventListener(
    "change",
    async event => {
        const file = event.target.files[0];

        if (!file) return;

        try {
            const data = JSON.parse(await file.text());

            if (!validateCharacter(data)) {
                throw new Error(
                    "유효하지 않은 캐릭터 데이터입니다."
                );
            }

            applyCharacter(data);

        } catch (error) {
            alert(error.message);
        } finally {
            event.target.value = "";
        }
    }
);

// Character gallery

async function renderGallery() {
    const request = ++galleryRequest;

    const gallery = $("characterGallery");

    gallery.replaceChildren();

    const start = currentPage * PAGE_SIZE;

    const end = Math.min(
        start + PAGE_SIZE,
        allCharacters.length
    );

    const totalPages = Math.ceil(
        allCharacters.length / PAGE_SIZE
    );

    $("pageInfo").textContent =
        `${currentPage + 1} / ${totalPages}`;

    $("prevPageButton").disabled =
        currentPage === 0;

    $("nextPageButton").disabled =
        currentPage >= totalPages - 1;

    $("galleryStatus").textContent =
        "갤러리 렌더링 중...";

    const jobs = [];

    for (let index = start; index < end; index++) {
        const data = allCharacters[index];

        const card = document.createElement("button");
        card.type = "button";
        card.className = "gallery-card";

        const sprite = document.createElement("canvas");
        sprite.width = 64;
        sprite.height = 64;

        const number = document.createElement("small");

        number.textContent =
            `#${String(index + 1).padStart(3, "0")}`;

        card.title = getCharacterId(data);

        card.append(sprite, number);

        card.addEventListener("click", () => {
            applyCharacter(data);

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        });

        gallery.appendChild(card);

        jobs.push(
            renderCharacter(sprite, data)
                .catch(error => {
                    number.textContent = "ERROR";
                    number.className = "error";
                    card.title = error.message;
                    throw error;
                })
        );
    }

    const results = await Promise.allSettled(jobs);

    if (request !== galleryRequest) return;

    const errors = results.filter(
        result => result.status === "rejected"
    ).length;

    $("galleryStatus").textContent =
        `${start + 1}~${end} / ${allCharacters.length}`
        + ` | 오류: ${errors}개`;
}

$("generateGalleryButton").addEventListener(
    "click",
    () => {
        allCharacters = generateAllCharacters();

        currentPage = 0;

        renderGallery();
    }
);

$("prevPageButton").addEventListener(
    "click",
    () => {
        if (currentPage > 0) {
            currentPage--;
            renderGallery();
        }
    }
);

$("nextPageButton").addEventListener(
    "click",
    () => {
        if (
            (currentPage + 1) * PAGE_SIZE
            < allCharacters.length
        ) {
            currentPage++;
            renderGallery();
        }
    }
);

// Asset inspection

$("inspectButton").addEventListener(
    "click",
    async () => {
        const output = $("inspectionResult");

        $("inspectButton").disabled = true;

        output.textContent = "검사 진행 중...";

        const ids = [
            ...new Set(
                LAYER_ORDER.flatMap(
                    layer => PARTS[layer]
                )
            )
        ];

        const lines = [];

        let passed = 0;
        let failed = 0;

        for (const id of ids) {
            try {
                const image = await loadSprite(id);

                const testCanvas =
                    document.createElement("canvas");

                testCanvas.width = 64;
                testCanvas.height = 64;

                const ctx = testCanvas.getContext("2d");

                ctx.drawImage(image, 0, 0);

                const pixels = ctx.getImageData(
                    0, 0, 64, 64
                ).data;

                let transparent = 0;
                let visible = 0;

                for (let i = 3; i < pixels.length; i += 4) {
                    if (pixels[i] === 0) {
                        transparent++;
                    } else {
                        visible++;
                    }
                }

                if (transparent === 0) {
                    throw new Error(
                        "투명 배경 없음"
                    );
                }

                if (
                    visible === 0 &&
                    !["A00", "B01"].includes(id)
                ) {
                    throw new Error(
                        "이미지가 완전히 비어 있음"
                    );
                }

                lines.push(
                    `[PASS] ${id}.png | 64x64 | `
                    + `표시 픽셀: ${visible}`
                );

                passed++;

            } catch (error) {
                lines.push(
                    `[FAIL] ${id}.png | ${error.message}`
                );

                failed++;
            }

            output.textContent = lines.join("\n");
        }

        output.textContent = [
            "DWS ASSET INSPECTION",
            "----------------------------",
            `전체 파츠: ${ids.length}`,
            `정상: ${passed}`,
            `오류: ${failed}`,
            `전체 조합: ${getTotalCombinations()}`,
            "----------------------------",
            ...lines
        ].join("\n");

        $("inspectButton").disabled = false;
    }
);

// Issue records

function readIssues() {
    try {
        const data = JSON.parse(
            localStorage.getItem(ISSUE_KEY) || "[]"
        );

        return Array.isArray(data) ? data : [];

    } catch {
        return [];
    }
}

function showIssues() {
    const container = $("issueList");

    container.replaceChildren();

    const issues = readIssues();

    if (!issues.length) {
        container.textContent =
            "저장된 문제 기록이 없습니다.";

        return;
    }

    issues.forEach((issue, index) => {
        const item = document.createElement("div");
        item.className = "issue-item";

        const title = document.createElement("strong");
        title.textContent = issue.characterId;

        const note = document.createElement("p");
        note.textContent = issue.note;

        const date = document.createElement("small");
        date.textContent = issue.date;

        const remove = document.createElement("button");
        remove.textContent = "삭제";

        remove.addEventListener("click", () => {
            try {
                const records = readIssues();

                records.splice(index, 1);

                localStorage.setItem(
                    ISSUE_KEY,
                    JSON.stringify(records)
                );

                showIssues();

            } catch {
                alert("기록을 삭제할 수 없습니다.");
            }
        });

        item.append(title, note, date, remove);

        container.appendChild(item);
    });
}

$("saveIssueButton").addEventListener(
    "click",
    () => {
        const note = $("issueNote").value.trim();

        if (!note) {
            alert("문제 내용을 입력해주세요.");
            return;
        }

        try {
            const issues = readIssues();

            issues.unshift({
                characterId: getCharacterId(character),
                character: { ...character },
                note,
                date: new Date().toLocaleString("ko-KR")
            });

            localStorage.setItem(
                ISSUE_KEY,
                JSON.stringify(issues)
            );

            $("issueNote").value = "";

            showIssues();

        } catch {
            alert("문제 기록을 저장할 수 없습니다.");
        }
    }
);

// Initialization

function init() {
    $("totalCombinations").textContent =
        getTotalCombinations().toLocaleString();

    buildPartControls();
    buildLayerControls();

    updateZoom();
    showIssues();
    updateCharacter();
}

init();
