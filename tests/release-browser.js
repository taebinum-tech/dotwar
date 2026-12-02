(() => {
    const page = document.querySelector("#release-frame");
    const view = page?.contentWindow;
    const doc = page?.contentDocument;
    if (!doc?.querySelector("#village") && !window.releaseStep) return "PENDING village loading";
    const get = id => doc.getElementById(id);
    const step = window.releaseStep || 0;
    if (step === 0) {
        if (get("map-tag").hidden || get("dashboard-frame").contentDocument?.getElementById("totalTroops")?.textContent !== "9 명") return "PENDING fixture";
        if (get("population").textContent !== "9명" || get("territory").textContent !== "2개") return "FAIL population/territory";
        const dashboard = get("dashboard-frame").contentDocument;
        const founderSlots = [...dashboard.querySelectorAll(".commander-row .legion-name")];
        if (founderSlots.length !== 5 || founderSlots.some(slot => !slot.textContent.includes("불씨지기"))) return "FAIL founder slots";
        for (const [account, title] of [["release_1", "불씨지기"], ["release_6", "이등병"]]) {
            dashboard.getElementById("usernameInput").value = account;
            dashboard.getElementById("searchForm").requestSubmit();
            if (dashboard.querySelector(".rank-tag")?.textContent !== title) return `FAIL dashboard title for ${account}`;
        }
        get("enter-village").click();
        window.releaseStep = 1;
        return "PENDING modal persistence";
    }
    if (step === 1) {
        if (view.localStorage.getItem("dws-dashboard-seen-v1") !== "1") return "PENDING storage";
        view.location.reload();
        window.releaseStep = 2;
        return "PENDING reload";
    }
    if (step === 2) {
        if (!get("map-tag") || get("map-tag").hidden) return "PENDING map reload";
        if (get("dashboard").open) return "FAIL popup reappeared";
        get("lookup").value = "release_10";
        get("locate").requestSubmit();
        if (!get("search-feedback").textContent.includes("전사")) return "FAIL dead soldier filter";
        get("lookup").value = "DWS-000001";
        get("locate").requestSubmit();
        if (get("soldier-details").hidden || get("soldier-name").textContent !== "@release_1") return "FAIL locate living soldier";
        if (!get("soldier-activity").textContent.startsWith("불씨지기 · ")) return "FAIL village founder title";
        const map = get("village");
        const ctx = map.getContext("2d");
        const original = ctx.drawImage;
        ctx.drawImage = function(source, ...coordinates) {
            if (source instanceof view.HTMLCanvasElement && coordinates.length === 4) {
                const [x, y] = coordinates;
                const t = this.getTransform();
                const p = [t.e + t.a * (x + 16), t.f + t.d * (y + 13)];
                if (p[0] > 30 && p[0] < map.width - 55 && p[1] > 45 && p[1] < map.height - 82) {
                    window.actorPoint = p;
                }
            }
            return original.call(this, source, ...coordinates);
        };
        const now = view.Date.now();
        view.Date.now = () => now;
        window.fixedTime = now;
        window.releaseStep = 3;
        return "PENDING actor draw";
    }
    if (step === 3) {
        if (!window.actorPoint) return "PENDING visible actor";
        const map = get("village");
        const [x, y] = window.actorPoint;
        const rect = map.getBoundingClientRect();
        const send = (type, id, px, py) => map.dispatchEvent(new view.PointerEvent(type, {
            pointerId: id, pointerType: "touch", button: 0, clientX: px + rect.left, clientY: py + rect.top
        }));
        // Injected pointer events have no native pointer capture slot.
        map.setPointerCapture = () => {};
        get("close-details").click();
        send("pointerdown", 1, x, y);
        send("pointerup", 1, x, y);
        if (get("soldier-details").hidden) return "FAIL tap details";
        window.initialScale = map.getContext("2d").getTransform().a;
        send("pointerdown", 1, 120, 200);
        send("pointerdown", 2, 190, 200);
        send("pointermove", 2, 245, 200);
        send("pointerup", 2, 245, 200);
        send("pointerup", 1, 120, 200);
        window.releaseStep = 4;
        return "PENDING pinch";
    }
    if (step === 4) {
        const map = get("village");
        const t = map.getContext("2d").getTransform();
        if (t.a <= window.initialScale) return "PENDING pinch render";
        window.panOffset = t.e;
        window.still = map.toDataURL();
        const rect = map.getBoundingClientRect();
        function send(type, x) {
            map.dispatchEvent(new view.PointerEvent(type, {
                pointerId: 5, pointerType: "touch", button: 0, clientX: rect.left + x, clientY: rect.top + 190
            }));
        }
        send("pointerdown", 230);
        send("pointermove", 130);
        send("pointerup", 130);
        window.releaseStep = 5;
        return "PENDING drag";
    }
    if (step === 5) {
        const map = get("village");
        if (map.getContext("2d").getTransform().e === window.panOffset) return "PENDING drag render";
        window.still = map.toDataURL();
        view.Date.now = () => window.fixedTime + 6832;
        window.releaseStep = 6;
        return "PENDING automatic movement";
    }
    if (step === 6) {
        if (get("village").toDataURL() === window.still) return "PENDING actor motion";
        page.src = "./soldier-manager/";
        window.releaseStep = 7;
        return "PENDING manager";
    }
    if (step === 7) {
        if (!get("summonForm") || !get("prevPage").disabled) return "PENDING manager initialization";
        get("username").value = "regression_account";
        get("summonForm").requestSubmit();
        if (get("totalCount").textContent !== "1") return "FAIL local registration";
        if (JSON.parse(view.localStorage.getItem("dws-soldiers-v1")).soldiers[0].username !== "regression_account") return "FAIL v1 storage";
        page.src = "./character-lab/";
        window.releaseStep = 8;
        return "PENDING Character Lab";
    }
    if (get("characterId")?.textContent.includes("C01") && get("partControls")?.children.length) {
        return "PASS fixture, two chunks, reload, live/dead search, tap, pinch, pan, automatic motion, local v1 registration, Character Lab";
    }
    return "PENDING Character Lab render";
})()
