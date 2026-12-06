import { publicRoster } from "../world/data.mjs";
import { activities, fetchSchedule, jobs, validateSchedule } from "../world/schedule.mjs";
import { studioAccess } from "../world3d/studio-access.mjs";

const byId = id => document.getElementById(id);
const draftKey = "ofoa-mission-draft-v1";
const kst = 9 * 60 * 60 * 1000;
const dateLabel = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short"
});
const dateInput = time => new Date(time + kst).toISOString().slice(0, 16);
const parseTime = text => Date.parse(text + "+09:00");

async function start() {
    const expiresAt = await studioAccess(new URL("../world3d/", location.href).href);
    if (!expiresAt) return;
    const roster = await publicRoster();
    const published = await fetchSchedule(roster);
    const living = roster.filter(soldier => soldier.status === "alive");
    const names = new Map(roster.map(soldier => [soldier.soldierId, "@" + soldier.username]));
    const message = byId("mission-message");
    let data = published;
    try {
        const draft = localStorage.getItem(draftKey);
        if (draft) {
            const { base, schedule } = JSON.parse(draft);
            if (base === JSON.stringify(published) || JSON.stringify(schedule) === JSON.stringify(published)) {
                data = validateSchedule(schedule, roster);
            } else {
                message.textContent = "공개 일정이 다른 곳에서 변경되어 최신 명단을 열었습니다.";
            }
        }
    } catch {
        message.textContent = "로컬 초안을 읽을 수 없어 공개 일정을 열었습니다.";
    }

    const jobSoldier = byId("job-soldier");
    const jobValue = byId("job-value");
    const form = byId("mission-form");
    const kind = byId("mission-kind");
    const memberList = byId("mission-members");
    const jobMembers = byId("mission-job-members");
    let editing = null;

    for (const soldier of living.filter(soldier => soldier.rank !== "commander")) {
        jobSoldier.add(new Option(names.get(soldier.soldierId), soldier.soldierId));
    }
    jobValue.add(new Option("없음", ""));
    for (const [id, name] of Object.entries(jobs)) jobValue.add(new Option(name, id));
    for (const [id, name] of Object.entries(activities)) {
        kind.add(new Option(id === "expedition" ? "파티 원정" : jobs[id] + " 활동", id));
    }
    function refreshJob() {
        jobValue.value = data.jobs[jobSoldier.value] ?? "";
    }
    jobSoldier.addEventListener("change", refreshJob);
    function save(next) {
        if (Date.now() >= expiresAt) throw Error("관리자 인증이 만료되었습니다.");
        validateSchedule(next, roster);
        localStorage.setItem(draftKey, JSON.stringify({ base: JSON.stringify(published), schedule: next }));
        data = next;
        message.textContent = "초안을 저장했습니다. 공개하려면 일정 JSON을 GitHub에 반영하세요.";
        renderList();
    }
    byId("job-form").addEventListener("submit", event => {
        event.preventDefault();
        if (!jobSoldier.value) return;
        const next = structuredClone(data);
        if (jobValue.value) next.jobs[jobSoldier.value] = jobValue.value;
        else delete next.jobs[jobSoldier.value];
        try {
            save(next);
            showMembers();
        } catch (error) { message.textContent = error.message; }
    });
    function checkedMembers() {
        return [...memberList.querySelectorAll("input:checked")].map(input => input.value);
    }
    function showMembers(checked = checkedMembers()) {
        const cache = new Set(checked);
        const visible = new Set([...living.map(soldier => soldier.soldierId), ...checked]);
        memberList.replaceChildren(...[...visible].map(id => {
            const label = document.createElement("label");
            const input = document.createElement("input");
            input.type = "checkbox";
            input.value = id;
            input.checked = cache.has(id);
            label.append(input, " " + names.get(id) + (data.jobs[id] ? " · " + jobs[data.jobs[id]] : ""));
            return label;
        }));
    }
    function setKind() {
        jobMembers.hidden = kind.value === "expedition";
    }
    kind.addEventListener("change", setKind);
    jobMembers.addEventListener("click", () => {
        showMembers(living.filter(soldier => data.jobs[soldier.soldierId] === kind.value).map(soldier => soldier.soldierId));
    });
    function resetForm() {
        editing = null;
        form.reset();
        byId("mission-cancel").hidden = true;
        showMembers([]);
        setKind();
    }
    byId("mission-cancel").addEventListener("click", resetForm);
    form.addEventListener("submit", event => {
        event.preventDefault();
        const mission = {
            id: editing ?? crypto.randomUUID(),
            name: byId("mission-name").value.trim(),
            destination: byId("mission-destination").value.trim(),
            kind: kind.value,
            start: parseTime(byId("mission-start").value),
            end: parseTime(byId("mission-end").value),
            members: checkedMembers()
        };
        if (mission.kind !== "expedition" && mission.members.some(id => data.jobs[id] !== mission.kind) &&
            !data.missions.some(item => item.id === editing && item.kind === mission.kind &&
                mission.members.every(id => item.members.includes(id)))) {
            message.textContent = "직업 활동에는 해당 직업을 배정받은 병사만 편성할 수 있습니다.";
            return;
        }
        const next = { ...data, missions: [...data.missions.filter(item => item.id !== editing), mission] };
        try {
            save(next);
            resetForm();
        } catch (error) { message.textContent = error.message; }
    });
    function edit(mission) {
        editing = mission.id;
        kind.value = mission.kind;
        byId("mission-name").value = mission.name;
        byId("mission-destination").value = mission.destination;
        byId("mission-start").value = dateInput(mission.start);
        byId("mission-end").value = dateInput(mission.end);
        byId("mission-cancel").hidden = false;
        showMembers(mission.members);
        setKind();
        byId("mission-name").focus();
    }
    function renderList() {
        const list = byId("mission-list");
        list.replaceChildren(...[...data.missions].sort((a, b) => a.start - b.start).map(mission => {
            const item = document.createElement("li");
            const title = document.createElement("strong");
            title.textContent = mission.name + " · " + mission.destination;
            const detail = document.createElement("p");
            detail.textContent = dateLabel.format(mission.start) + " – " + dateLabel.format(mission.end) +
                " · " + mission.members.map(id => names.get(id)).join(", ");
            const controls = document.createElement("div");
            controls.className = "mission-actions";
            const change = document.createElement("button");
            change.textContent = "편집";
            change.addEventListener("click", () => edit(mission));
            const remove = document.createElement("button");
            remove.textContent = "삭제";
            remove.addEventListener("click", () => {
                if (!confirm(`‘${mission.name}’ 일정을 삭제할까요?`)) return;
                try {
                    save({ ...data, missions: data.missions.filter(entry => entry.id !== mission.id) });
                    if (editing === mission.id) resetForm();
                } catch (error) { message.textContent = error.message; }
            });
            controls.append(change, remove);
            item.append(title, detail, controls);
            return item;
        }));
    }
    const json = () => JSON.stringify(data, null, 2) + "\n";
    byId("copy-schedule").addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(json());
            message.textContent = "복사했습니다. GitHub 편집 화면에 붙여넣으세요.";
        } catch { message.textContent = "복사할 수 없습니다. 일정 JSON 다운로드를 이용하세요."; }
    });
    byId("download-schedule").addEventListener("click", () => {
        const url = URL.createObjectURL(new Blob([json()], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "schedule.json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    renderList();
    refreshJob();
    resetForm();
    byId("mission-access").hidden = true;
    byId("mission-manager").hidden = false;
    setTimeout(() => {
        byId("mission-manager").hidden = true;
        byId("mission-access-message").textContent = "관리자 인증이 만료되었습니다. 관리자 링크를 다시 열어 주세요.";
        byId("mission-access").hidden = false;
    }, Math.max(0, expiresAt - Date.now()));
}

start().catch(error => { byId("mission-access-message").textContent = error.message; });
