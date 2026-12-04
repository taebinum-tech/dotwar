import { compileScript, exampleScript } from "./shot-script.mjs";

const pathKey = "dotwar-camera-path-v1";
const scriptKey = "dotwar-shot-script-v1";
const waypointLimit = 40;
const segmentDuration = 2;
const recordingLimit = 120_000;
const videoFormats = ["video/mp4;codecs=avc1.420034", "video/mp4", "video/webm;codecs=vp8", "video/webm"];

function validVector(point) {
    return Array.isArray(point) && point.length === 3 &&
        point.every(value => Number.isFinite(value) && Math.abs(value) <= 1e7);
}

function readPath(raw) {
    const { version, waypoints } = JSON.parse(raw);
    if (version !== 1 || !Array.isArray(waypoints) || waypoints.length > waypointLimit ||
        !waypoints.every(({ position, target }) => validVector(position) && validVector(target) &&
            Math.hypot(...position.map((value, i) => value - target[i])) > .08)) throw new Error("Invalid camera path");
    return waypoints;
}

function fileURL(blob) {
    return URL.createObjectURL(blob);
}

export function createStudio({ rig, renderer, resize, expiresAt, changeMode, findResident, territory }) {
    const element = id => document.getElementById(id);
    const opener = element("studio-toggle");
    const panel = element("studio");
    const message = element("studio-status");
    const edit = element("waypoints");
    const stopButton = element("record");
    const portrait = element("portrait");
    const restore = element("restore-ui");
    const download = element("recording");
    const speed = element("speed");
    const scriptInput = element("shot-script");
    const scriptStatus = element("shot-status");
    const scriptPreview = element("preview-shots");
    const scriptRecord = element("record-shots");
    const canvas = renderer.domElement;
    const recordSupported = typeof canvas.captureStream === "function" && typeof MediaRecorder !== "undefined";
    let waypoints = [];
    let recording = null;
    let playback = null;
    let authorized = true;
    let videoURL = null;
    try { waypoints = readPath(localStorage.getItem(pathKey) ?? '{"version":1,"waypoints":[]}'); } catch { /* Invalid or unavailable storage. */ }

    try { scriptInput.value = (localStorage.getItem(scriptKey) ?? "").slice(0, scriptInput.maxLength); } catch { /* Storage can be unavailable. */ }

    function hasAccess() {
        return authorized && Date.now() < expiresAt;
    }

    function setPortrait(on) {
        portrait.checked = on;
        document.body.classList.toggle("portrait", on);
        resize(on);
    }

    function syncPath() {
        edit.textContent = `카메라 경로 · ${waypoints.length}개 지점`;
        element("add-point").disabled = waypoints.length >= waypointLimit || Boolean(playback);
        element("play-path").disabled = waypoints.length < 2 || Boolean(playback);
        element("stop-path").disabled = playback?.type !== "path";
        element("stop-shots").disabled = playback?.type !== "script";
        scriptPreview.disabled = Boolean(playback);
        scriptRecord.disabled = !recordSupported || Boolean(playback || recording);
        element("save-path").disabled = waypoints.length === 0;
        element("clear-path").disabled = waypoints.length === 0 || Boolean(playback);
        element("load-path").disabled = Boolean(playback);
    }

    function writePath() {
        return JSON.stringify({ version: 1, waypoints }, null, 2);
    }

    function persistPath() {
        try { localStorage.setItem(pathKey, writePath()); } catch { message.textContent = "브라우저 저장이 제한됩니다. 경로를 파일로 저장할 수 있습니다."; }
        syncPath();
    }

    function setClean(on) {
        document.body.classList.toggle("clean", on);
        restore.hidden = !on;
        if (on) restore.focus();
    }

    function stopPlayback(completed = false) {
        const active = playback;
        if (!active) return;
        playback = null;
        if (active.type === "script") {
            scriptStatus.textContent = completed ? "촬영 지시 재생을 완료했습니다." : "촬영 지시 재생을 중지했습니다.";
            if (active.autoRecord) stopRecording();
        }
        changeMode("free");
        syncPath();
    }

    function stopRecording() {
        if (recording?.recorder.state === "recording") recording.recorder.stop();
    }

    function revoke() {
        authorized = false;
        panel.hidden = true;
        opener.hidden = true;
        opener.setAttribute("aria-expanded", "false");
        setClean(false);
        setPortrait(false);
        if (playback) stopPlayback();
        stopRecording();
    }

    opener.hidden = false;
    opener.addEventListener("click", () => {
        if (!hasAccess()) return;
        panel.hidden = !panel.hidden;
        opener.setAttribute("aria-expanded", String(!panel.hidden));
    });
    portrait.addEventListener("change", () => { if (hasAccess()) setPortrait(portrait.checked); });
    element("hide-ui").addEventListener("click", () => { if (hasAccess()) setClean(true); });
    restore.addEventListener("click", () => { setClean(false); element("hide-ui").focus(); });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !restore.hidden) setClean(false);
    });
    element("add-point").addEventListener("click", () => {
        if (!hasAccess() || playback || waypoints.length >= waypointLimit) return;
        waypoints.push(rig.snapshot());
        persistPath();
    });
    element("clear-path").addEventListener("click", () => {
        if (!hasAccess() || playback) return;
        waypoints = [];
        persistPath();
    });
    element("play-path").addEventListener("click", () => {
        if (!hasAccess() || playback || waypoints.length < 2) return;
        changeMode("free");
        rig.orbit.enabled = false;
        playback = { type: "path", start: null };
        syncPath();
    });
    element("stop-path").addEventListener("click", () => stopPlayback());
    element("save-path").addEventListener("click", () => {
        if (!hasAccess() || !waypoints.length) return;
        const url = fileURL(new Blob([writePath()], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "dotwar-camera.json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
    });
    element("load-path").addEventListener("change", async event => {
        const file = event.target.files[0];
        event.target.value = "";
        if (!hasAccess() || playback || !file) return;
        try {
            if (file.size > 32000) throw new Error("Oversized camera path");
            const imported = readPath(await file.text());
            if (!hasAccess() || playback) return;
            waypoints = imported;
            message.textContent = "카메라 경로를 불러왔습니다.";
            persistPath();
        } catch {
            message.textContent = "카메라 경로 파일을 읽을 수 없습니다.";
        }
    });

    stopButton.disabled = !recordSupported;
    if (!recordSupported) message.textContent = "이 브라우저에서는 화면 녹화를 지원하지 않습니다.";
    function startRecording() {
        if (!hasAccess() || !recordSupported || recording) return false;
        let stream;
        try {
            setPortrait(true);
            resize(true, true);
            stream = canvas.captureStream(30);
            const mimeType = videoFormats.find(type => MediaRecorder.isTypeSupported(type));
            const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), videoBitsPerSecond: 8_000_000 });
            const chunks = [];
            const finish = () => {
                clearTimeout(recording?.timeout);
                stream.getTracks().forEach(track => track.stop());
                recording = null;
                resize(portrait.checked);
                portrait.disabled = false;
                stopButton.textContent = "녹화";
                syncPath();
            };
            recorder.addEventListener("dataavailable", event => { if (event.data.size) chunks.push(event.data); });
            recorder.addEventListener("stop", () => {
                finish();
                if (!chunks.length) return;
                const type = recorder.mimeType || chunks[0].type || "video/webm";
                if (videoURL) URL.revokeObjectURL(videoURL);
                videoURL = fileURL(new Blob(chunks, { type }));
                download.href = videoURL;
                download.download = `dotwar-reel-${Date.now()}.${type.includes("mp4") ? "mp4" : "webm"}`;
                download.hidden = false;
                message.textContent = "녹화가 완료됐습니다.";
            });
            recorder.addEventListener("error", () => { message.textContent = "녹화 중 오류가 발생했습니다."; });
            recorder.start(1000);
            recording = { recorder, timeout: setTimeout(stopRecording, recordingLimit) };
            portrait.disabled = true;
            stopButton.textContent = "녹화 종료";
            download.hidden = true;
            message.textContent = "9:16 · 1080×1920 · 녹화 중";
            syncPath();
            return true;
        } catch {
            stream?.getTracks().forEach(track => track.stop());
            resize(portrait.checked);
            message.textContent = "녹화를 시작할 수 없습니다.";
            return false;
        }
    }

    stopButton.addEventListener("click", () => {
        if (playback?.autoRecord) stopPlayback();
        else if (recording) stopRecording();
        else startRecording();
    });

    function startScript(autoRecord) {
        if (!hasAccess() || playback || (autoRecord && recording)) return;
        let script;
        try { script = compileScript(scriptInput.value, findResident); }
        catch (error) {
            scriptStatus.textContent = error.message;
            return;
        }
        if (autoRecord && !startRecording()) return;
        try { localStorage.setItem(scriptKey, scriptInput.value); } catch { /* The script can still play. */ }
        changeMode("free");
        rig.orbit.enabled = false;
        playback = { type: "script", start: null, chapter: -1, ...script, autoRecord };
        syncPath();
    }

    element("shot-example").addEventListener("click", () => {
        if (!hasAccess()) return;
        scriptInput.value = exampleScript;
        scriptInput.focus();
    });
    scriptPreview.addEventListener("click", () => startScript(false));
    scriptRecord.addEventListener("click", () => startScript(true));
    element("stop-shots").addEventListener("click", () => stopPlayback());

    function playScript(active, time, seconds) {
        if (time >= active.duration) {
            stopPlayback(true);
            return;
        }
        let chapter = 0;
        let start = 0;
        while (time >= start + active.shots[chapter].seconds) {
            start += active.shots[chapter].seconds;
            chapter++;
        }
        const shot = active.shots[chapter];
        if (chapter !== active.chapter) {
            active.chapter = chapter;
            active.from = chapter === 0 ? null : rig.snapshot();
            active.actor = shot.type === "follow" ? territory.loadSoldier(shot.index) : null;
            scriptStatus.textContent = `${chapter + 1}/${active.shots.length} · ${shot.label} · ${shot.seconds}초`;
        }
        if (active.actor) territory.sample(active.actor, seconds);
        const end = rig.shotPose(shot, active.actor, territory.locate);
        const transition = Math.min(shot.seconds * .55, shot.slow ? 2.5 : .9);
        const progress = Math.min(1, (time - start) / transition);
        rig.interpolate(active.from ?? end, end, progress * progress * (3 - 2 * progress));
    }

    syncPath();
    return {
        authorize(newExpiry) {
            expiresAt = newExpiry;
            authorized = true;
            opener.hidden = false;
        },
        get speed() { return hasAccess() ? Number(speed.value) : 1; },
        get forcingPortrait() { return Boolean(recording); },
        get portrait() { return portrait.checked; },
        get playing() { return Boolean(playback); },
        get cameraActor() { return playback?.actor; },
        stopPlayback,
        update(now, seconds) {
            if (!hasAccess()) {
                if (authorized) revoke();
                return false;
            }
            if (!playback) return false;
            playback.start ??= now;
            const elapsed = Math.max(0, (now - playback.start) / 1000);
            if (playback.type === "script") {
                playScript(playback, elapsed, seconds);
                return true;
            }
            const time = elapsed / segmentDuration;
            const index = Math.floor(time);
            if (index >= waypoints.length - 1) {
                const last = waypoints.at(-1);
                rig.interpolate(last, last, 0);
                stopPlayback();
            } else {
                const progress = time - index;
                rig.interpolate(waypoints[index], waypoints[index + 1], progress * progress * (3 - 2 * progress));
            }
            return true;
        }
    };
}
