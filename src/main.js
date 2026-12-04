import "./styles.css";
import {
    PLANS,
    PLATES,
    localDate,
    newWorkout,
    newExercise,
    prepareWorkout,
    previousExercise,
    setCount,
    sortedWorkouts,
    validateBackup,
    uid,
} from "./data.js";
import {records, saveWorkout, getDraft, saveDraft} from "./storage.js";
import {
    validateConfig,
    makeClient,
    accountScope,
    synchronize,
} from "./cloud.js";

const icons = {
    barbell: '<path d="M6 5v14M18 5v14M3 8v8M21 8v8M6 12h12"/>',
    home: '<path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/>',
    history: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/><path d="M12 7v5l3 2"/>',
    plan: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h4"/>',
    settings:
        '<path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    back: '<path d="M19 12H5m5-5-5 5 5 5"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
    cloud: '<path d="M6 18a4 4 0 0 1-.6-8A7 7 0 0 1 19 9a4.5 4.5 0 0 1 0 9H6Z"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
};
const icon = (name, className = "") =>
    `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.barbell}</svg>`;
const escape = (value) =>
    String(value ?? "").replace(
        /[&<>"']/g,
        (char) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
            })[char],
    );
const dateText = (value) =>
    new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
const app = document.querySelector("#app");
let config;
try {
    config = JSON.parse(localStorage.getItem("ember-cloud") || "null");
} catch {
    config = null;
}
if (
    !config &&
    import.meta.env.VITE_SUPABASE_URL &&
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
)
    config = {
    url: import.meta.env.VITE_SUPABASE_URL,
        key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    };
const state = {
    view: "home",
    config,
    client: null,
    user: null,
    scope: "device",
    workouts: [],
    rows: [],
    draft: null,
    detailId: null,
    phase: "intro",
    filter: "all",
    search: "",
    authMode: "signin",
    sync: "idle",
    syncError: "",
    installPrompt: null,
};
state.openNotes = new Map();
let authSubscription,
    draftTimer,
    toastTimer,
    activeSync,
    sessionVersion = 0,
    busy = false;

function toast(message, error = false) {
    const element = document.querySelector("#toast");
    element.textContent = message;
    element.className = `visible${error ? " error" : ""}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(
        () => {
            element.className = "";
        },
        error ? 6500 : 3500,
    );
}

function confirmAction(title, message, label = "Continue") {
    const dialog = document.querySelector("#confirm-dialog");
    document.querySelector("#confirm-title").textContent = title;
    document.querySelector("#confirm-message").textContent = message;
    document.querySelector("#confirm-accept").textContent = label;
    return new Promise((resolve) => {
        const close = (answer) => {
            dialog.close();
            clean();
            resolve(answer);
        };
        const cancel = (event) => {
            event.preventDefault();
            close(false);
        };
        const yes = () => close(true),
            no = () => close(false);
        const clean = () => {
            document
                .querySelector("#confirm-accept")
                .removeEventListener("click", yes);
            document
                .querySelector("#confirm-cancel")
                .removeEventListener("click", no);
            dialog.removeEventListener("cancel", cancel);
        };
        document.querySelector("#confirm-accept").addEventListener("click", yes);
        document.querySelector("#confirm-cancel").addEventListener("click", no);
        dialog.addEventListener("cancel", cancel);
        dialog.showModal();
        document.querySelector("#confirm-cancel").focus();
    });
}

function connectionLabel() {
    if (!state.user) return "On this device";
    if (!navigator.onLine) return "Offline";
    if (state.sync === "syncing") return "Syncing";
    if (state.syncError) return "Sync needs attention";
    if (state.rows.some((row) => row.dirty)) return "Pending sync";
    return "Cloud connected";
}

function refreshStatus() {
    const status = document.querySelector("#connection-label");
    if (status) status.textContent = connectionLabel();
    const cloud = document.querySelector("#cloud-status");
    if (cloud)
        cloud.textContent =
            state.syncError ||
            (state.user
                ? `${connectionLabel()} · ${state.rows.filter((row) => row.dirty).length} pending changes`
                : "Workouts are saved on this device. Connect an account to sync.");
}

function navigation() {
    return `<nav class="bottom-nav" aria-label="Main navigation">${[
        ["home", "home", "Today"],
        ["history", "history", "History"],
        ["plan", "plan", "Plan"],
        ["settings", "settings", "Settings"],
    ]
        .map(
            ([view, name, label]) =>
                `<button data-action="navigate" data-view="${view}" class="nav-item ${state.view === view || (view === "history" && state.view === "detail") ? "active" : ""}" ${state.view === view ? 'aria-current="page"' : ""}>${icon(name)}<span>${label}</span></button>`,
        )
        .join("")}</nav>`;
}

function render() {
    app
        .querySelectorAll(".exercise-notes")
        .forEach((element) =>
            state.openNotes.set(element.dataset.exerciseId, element.open),
        );
    app.innerHTML = `<header class="app-header"><button class="brand" data-action="navigate" data-view="home" aria-label="Ember home"><span class="brand-mark">${icon("barbell")}</span><span class="brand-name">ember<span>WORKOUT JOURNAL</span></span></button><button class="connection" data-action="navigate" data-view="settings"><span class="status-dot ${state.user && !state.syncError ? "connected" : ""}"></span><span id="connection-label">${connectionLabel()}</span></button></header><main id="main" class="main ${state.view === "editor" ? "editor-main" : ""}">${(
        {
            home: homePage,
            history: historyPage,
            plan: planPage,
            settings: settingsPage,
            editor: editorPage,
            detail: detailPage,
        }[state.view] || homePage
    )()}</main>${navigation()}`;
}

function workoutRow(workout) {
    return `<button class="workout-row" data-action="detail" data-id="${escape(workout.id)}"><span class="workout-letter ${workout.template === "B" ? "letter-b" : ""}">${escape(workout.template || "•")}</span><span class="row-info"><strong>${escape(workout.name)}</strong><span>${escape(dateText(workout.workout_date))} <span class="dot-separator">·</span> ${workout.exercises.length} exercises <span class="dot-separator">·</span> ${setCount(workout)} sets</span></span>${icon("chevron")}</button>`;
}

function homePage() {
    const sorted = sortedWorkouts(state.workouts);
    const last = sorted.find((item) => item.template);
    const next = last?.template === "A" ? "B" : "A";
    const monday = new Date();
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const thisWeek = state.workouts.filter(
        (workout) =>
            workout.workout_date >= localDate(monday) &&
            workout.workout_date <= localDate(),
    );
    return `<section class="page-intro"><p class="eyebrow">${escape(
        new Date().toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
        }),
    )}</p><h1>Make every<br>set count<span class="orange">.</span></h1><p class="intro-copy">A little stronger. One workout at a time.</p></section>
    <div class="home-grid"><section class="routine-section"><div class="section-heading"><h2>Your next session</h2><span class="micro-label">A / B ROTATION</span></div>
    ${state.draft ? `<button class="resume-banner" data-action="resume"><span>${icon("clock")} Continue ${escape(state.draft.name || "your workout")}<small>Your draft is saved on this device</small></span>${icon("arrow")}</button>` : ""}
    <div class="phase-control"><span>Planned sets</span><div class="segmented" role="group" aria-label="Workout phase"><button data-action="phase" data-phase="intro" class="${state.phase === "intro" ? "selected" : ""}" aria-pressed="${state.phase === "intro"}">Intro</button><button data-action="phase" data-phase="target" class="${state.phase === "target" ? "selected" : ""}" aria-pressed="${state.phase === "target"}">Target</button></div></div>
    <div class="template-grid">${["A", "B"].map((key) => `<button class="template-card ${key === next ? "recommended" : ""}" data-action="start" data-template="${key}"><span class="template-top"><span class="micro-label">${key === next ? "UP NEXT" : "ALTERNATE"}</span>${icon("arrow")}</span><span class="template-letter">${key}</span><span class="template-title">${PLANS[key].subtitle}</span><span class="template-meta">${PLANS[key].exercises.length} exercises · ${PLANS[key].exercises.reduce((total, item) => total + item[state.phase], 0)} sets</span><span class="template-cta">Start Workout ${key} ${icon("plus")}</span></button>`).join("")}</div>
    <button class="button secondary full-width custom-button" data-action="start">${icon("plus")} Create a custom workout</button><p class="helper">Use intro sets for your first two A and B sessions. Build toward target sets at your own pace.</p></section>
    <section class="journal-section"><div class="stats-grid"><div class="stat"><span class="micro-label">THIS WEEK</span><strong>${thisWeek.length}<span>/ 3</span></strong><span>workouts</span></div><div class="stat"><span class="micro-label">TOTAL LOGGED</span><strong>${state.workouts.length}</strong><span>workouts</span></div><div class="stat"><span class="micro-label">THIS WEEK</span><strong>${thisWeek.reduce((total, item) => total + setCount(item), 0)}</strong><span>working sets</span></div></div><div class="section-heading"><h2>Recent workouts</h2><button class="text-button" data-action="navigate" data-view="history">View all ${icon("arrow")}</button></div>${sorted.length ? `<div class="workout-list">${sorted.slice(0, 4).map(workoutRow).join("")}</div>` : `<div class="empty-state"><span class="empty-icon">${icon("barbell")}</span><h3>Your story starts here.</h3><p>Start a workout and log your first set.<br>We’ll keep the history for you.</p></div>`}<div class="training-note"><span class="tiny-orange-line"></span><p>Consistency over intensity.<br><span>Three days a week. Rest between sessions.</span></p></div></section></div>`;
}

function historyPage() {
    return `<section class="page-intro compact"><p class="eyebrow">YOUR TRAINING, RECORDED</p><h1>Workout history<span class="orange">.</span></h1><p class="intro-copy">Look back. Build on what you’ve done.</p></section><div class="history-tools"><label class="search-box">${icon("search")}<input id="history-search" type="search" placeholder="Search workouts or exercises" aria-label="Search workouts or exercises" value="${escape(state.search)}"></label><div class="segmented filter-control" role="group" aria-label="Filter workouts">${[
        ["all", "All"],
        ["A", "A"],
        ["B", "B"],
    ]
        .map(
            ([key, label]) =>
                `<button data-action="filter" data-filter="${key}" class="${state.filter === key ? "selected" : ""}" aria-pressed="${state.filter === key}">${label}</button>`,
        )
        .join(
            "",
        )}</div></div><div id="history-results">${historyResults()}</div><button class="button primary history-add" data-action="start">${icon("plus")} New workout</button>`;
}

function historyResults() {
    const query = state.search.trim().toLowerCase();
    const matches = sortedWorkouts(state.workouts).filter(
        (workout) =>
            (state.filter === "all" || workout.template === state.filter) &&
            (!query ||
                workout.name.toLowerCase().includes(query) ||
                workout.exercises.some((item) =>
                    item.name.toLowerCase().includes(query),
                )),
    );
    return matches.length
        ? `<p class="helper result-count">${matches.length} workout${matches.length === 1 ? "" : "s"}</p><div class="workout-list">${matches.map(workoutRow).join("")}</div>`
        : `<div class="empty-state"><span class="empty-icon">${icon("history")}</span><h3>${state.workouts.length ? "No matching workouts." : "A fresh start."}</h3><p>${state.workouts.length ? "Try a different search or filter." : "Your saved workouts will appear here."}</p></div>`;
}

function editorPage() {
    const draft = state.draft;
    if (!draft) {
        state.view = "home";
        return homePage();
    }
    return `<div class="editor-heading"><button class="text-button back-button" data-action="navigate" data-view="home">${icon("back")} Back</button><span class="draft-status" id="draft-status">Draft saved on this device</span></div><section class="page-intro compact"><p class="eyebrow">${draft.template ? `${draft.phase === "intro" ? "INTRODUCTORY" : draft.phase === "target" ? "TARGET" : "CUSTOM"} SESSION · PLAN ${draft.template}` : "YOUR SESSION"}</p><h1>Let’s put in<br>the work<span class="orange">.</span></h1></section><form id="workout-form" novalidate><section class="panel workout-basics"><div class="basics-grid"><label>Workout name<input name="workout-name" data-field="name" value="${escape(draft.name)}" placeholder="e.g. Workout A" maxlength="160" required autocomplete="off"></label><label>Day<input name="workout-date" type="date" data-field="workout_date" value="${escape(draft.workout_date)}" required></label></div><label>Workout notes <span class="optional">optional</span><textarea name="workout-comment" data-field="comment" rows="3" maxlength="10000" placeholder="Warm-up, cooldown, HIIT, how you’re feeling…">${escape(draft.comment)}</textarea></label></section><div class="section-heading exercise-section-heading"><h2>Exercises <span class="count-label">${draft.exercises.length}</span></h2><span class="micro-label">WEIGHTS IN KG</span></div><p class="helper logging-helper">Enter actual reps. Blank sets are left out when you save. Use 0 kg for bodyweight; dumbbell loads are per dumbbell.</p><div class="exercise-list">${draft.exercises.map(exerciseCard).join("")}</div><button type="button" class="button secondary full-width add-exercise" data-action="add-exercise">${icon("plus")} Add exercise</button><p id="form-error" class="form-message error-text" role="alert"></p><div class="save-bar"><div><strong id="draft-set-count">${setCount(draft)} sets logged</strong><span>Draft saved as you type</span></div><button type="submit" class="button primary">${icon("check")} Save workout</button></div></form><button class="text-button danger discard-button" data-action="discard">Discard draft</button>`;
}

function exerciseCard(item, index) {
    const previous = previousExercise(state.workouts, item.name, state.draft.id);
    const prefix = `exercise-${index}`;
    return `<section class="panel exercise-card" data-exercise-card="${index}"><div class="exercise-card-top"><span class="exercise-number">${String(index + 1).padStart(2, "0")}</span><label class="exercise-name-label"><span class="sr-only">Exercise ${index + 1} name</span><input data-exercise="${index}" data-field="name" value="${escape(item.name)}" placeholder="Exercise name" maxlength="160" autocomplete="off" required></label><button type="button" class="icon-button muted" data-action="remove-exercise" data-index="${index}" aria-label="Remove exercise ${index + 1}">${icon("trash")}</button></div>${item.range ? `<div class="exercise-prescription"><span>Target ${escape(item.range)} reps</span>${item.guidance ? `<details class="guidance"><summary>Plan notes</summary><p>${escape(item.guidance)}</p></details>` : ""}</div>` : ""}${previous ? `<p class="previous-result">Last time <span>${escape(previous.sets.map((set) => `${set.reps}${previous.unilateral ? "/" + set.rightReps : ""} × ${set.weight} kg`).join(" · "))}</span></p>` : ""}<div class="set-table ${item.unilateral ? "unilateral" : ""}"><div class="set-table-header"><span>SET</span><span>KG</span><span>${item.unilateral ? "LEFT" : "REPS"}</span>${item.unilateral ? "<span>RIGHT</span>" : ""}<span></span></div>${item.sets.map((set, setIndex) => `<div class="set-row"><span class="set-number">${setIndex + 1}</span><input aria-label="${escape(item.name || `Exercise ${index + 1}`)} set ${setIndex + 1} weight" type="number" inputmode="decimal" min="0" max="1000" step="any" placeholder="0" data-exercise="${index}" data-set="${setIndex}" data-field="weight" value="${escape(set.weight)}"><input aria-label="${escape(item.name || `Exercise ${index + 1}`)} set ${setIndex + 1} ${item.unilateral ? "left reps" : "reps"}" type="number" inputmode="numeric" min="1" max="1000" step="1" placeholder="${escape(item.range?.split(" / ")[0] || "Reps")}" data-exercise="${index}" data-set="${setIndex}" data-field="reps" value="${escape(set.reps)}">${item.unilateral ? `<input aria-label="${escape(item.name || `Exercise ${index + 1}`)} set ${setIndex + 1} right reps" type="number" inputmode="numeric" min="1" max="1000" step="1" placeholder="Reps" data-exercise="${index}" data-set="${setIndex}" data-field="rightReps" value="${escape(set.rightReps)}">` : ""}<button type="button" class="icon-button remove-set" data-action="remove-set" data-index="${index}" data-set="${setIndex}" aria-label="Remove set ${setIndex + 1} from exercise ${index + 1}">×</button></div>`).join("")}</div><button type="button" class="text-button add-set" data-action="add-set" data-index="${index}">${icon("plus")} Add set</button><details class="exercise-notes" data-exercise-id="${escape(item.id)}" ${(state.openNotes.get(item.id) ?? Boolean(item.comment || item.rir !== "" || item.rest !== "")) ? "open" : ""}><summary>Notes & details <span class="optional">optional</span></summary><div class="notes-content"><label>Exercise comment<textarea id="${prefix}-comment" data-exercise="${index}" data-field="comment" rows="2" maxlength="10000" placeholder="Variation, technique, assisted reps…">${escape(item.comment)}</textarea></label><div class="detail-fields"><label>Last-set RIR<input type="number" inputmode="numeric" min="0" max="10" step="1" placeholder="e.g. 2" data-exercise="${index}" data-field="rir" value="${escape(item.rir)}"></label><label>Actual rest (sec)<input type="number" inputmode="numeric" min="0" max="3600" step="1" placeholder="e.g. 150" data-exercise="${index}" data-field="rest" value="${escape(item.rest)}"></label></div><label class="checkbox-label"><input type="checkbox" data-exercise="${index}" data-field="unilateral" ${item.unilateral ? "checked" : ""}> Log left and right reps separately</label></div></details></section>`;
}

function detailPage() {
    const workout = state.workouts.find((item) => item.id === state.detailId);
    if (!workout) return "<p>Workout not found.</p>";
    return `<button class="text-button back-button" data-action="navigate" data-view="history">${icon("back")} History</button><section class="page-intro compact"><p class="eyebrow">${escape(dateText(workout.workout_date))}</p><h1>${escape(workout.name)}<span class="orange">.</span></h1><p class="intro-copy">${workout.exercises.length} exercises · ${setCount(workout)} working sets${workout.template ? ` · ${workout.phase === "intro" ? "Intro" : "Target"} phase` : ""}</p></section><div class="detail-actions"><button class="button primary" data-action="repeat">${icon("plus")} Repeat workout</button><button class="button secondary" data-action="edit">Edit</button></div>${workout.comment ? `<section class="panel saved-notes"><p class="micro-label">WORKOUT NOTES</p><p class="preserve-lines">${escape(workout.comment)}</p></section>` : ""}<div class="saved-exercises">${workout.exercises.map((item, index) => `<section class="panel saved-exercise"><h2><span class="orange">${String(index + 1).padStart(2, "0")}</span> ${escape(item.name)}</h2><div class="saved-sets">${item.sets.map((set, setIndex) => `<div><span>Set ${setIndex + 1}</span><strong>${set.reps}${item.unilateral ? ` L / ${set.rightReps} R` : ""} <span>reps</span></strong><strong>${set.weight === 0 ? "Bodyweight" : `${set.weight} <span>kg</span>`}</strong></div>`).join("")}</div>${item.rir !== "" || item.rest !== "" ? `<p class="saved-metrics">${item.rir !== "" ? `Last-set RIR: ${item.rir}` : ""}${item.rir !== "" && item.rest !== "" ? " · " : ""}${item.rest !== "" ? `Rest: ${item.rest} sec` : ""}</p>` : ""}${item.comment ? `<p class="preserve-lines exercise-saved-comment">${escape(item.comment)}</p>` : ""}</section>`).join("")}</div><button class="text-button danger delete-workout" data-action="delete">${icon("trash")} Delete workout</button>`;
}

function planPage() {
    return `<section class="page-intro compact"><p class="eyebrow">MUSCLE GROWTH · A / B</p><h1>A plan to<br>grow with<span class="orange">.</span></h1><p class="intro-copy">Your routine, updated 13 November 2026.</p></section><section class="panel schedule-panel"><div><h2>Three days. Keep alternating.</h2><p>Train Monday, Wednesday and Friday, with at least one rest day between strength sessions.</p></div><div class="schedule"><span></span><span>MON</span><span>WED</span><span>FRI</span><span>Week 1</span><strong>A</strong><strong>B</strong><strong>A</strong><span>Week 2</span><strong>B</strong><strong>A</strong><strong>B</strong></div></section><p class="helper">Use intro sets for the first two appearances of each workout. Then add one set to one exercise at a time as performance and recovery allow. Loads below are editable starting suggestions, not recorded results.</p><div class="plan-grid">${["A", "B"].map((key) => `<section class="panel plan-card"><div class="plan-card-heading"><span class="workout-letter ${key === "B" ? "letter-b" : ""}">${key}</span><div><h2>Workout ${key}</h2><p>${PLANS[key].subtitle}</p></div></div><div class="plan-table-header"><span>EXERCISE</span><span>SETS¹</span></div>${PLANS[key].exercises.map((item) => `<details class="plan-exercise"><summary><span><strong>${escape(item.name)}</strong><small>${escape(item.range)} reps · ${item.weight === 0 ? "Bodyweight" : `${item.weight} kg`}</small></span><span class="plan-set-count">${item.intro} → ${item.target}</span></summary><p>${escape(item.note)}</p><p class="helper">Suggested rest: ${item.rest === 150 ? "2–3 min" : item.rest === 105 ? "90–120 sec" : item.rest === 75 ? "60–90 sec" : "2 min"}${item.unilateral ? " after both sides" : ""}.</p></details>`).join("")}<p class="helper">¹ Intro → target. ${PLANS[key].exercises.reduce((n, e) => n + e.intro, 0)} → ${PLANS[key].exercises.reduce((n, e) => n + e.target, 0)} working sets.</p><button class="button secondary full-width" data-action="start" data-template="${key}">${icon("plus")} Start Workout ${key}</button></section>`).join("")}</div><div class="plan-reference"><details class="panel reference-card"><summary>Warm-up & cooldown</summary><div><h3>Prepare for the session</h3><p>Walk or march for a few minutes. Add comfortable arm circles, bodyweight squats and unloaded hip hinges (about 8–10 each), plus an easy glute bridge set if helpful.</p><p>Do 2–3 progressively heavier, easy preparation sets before the first main lower-body lift, and 1–2 lighter sets before the first row and press. Warm-up sets do not count as working sets.</p><h3>Ease down for 3–5 minutes</h3><p>Walk or march for 1–2 minutes, then choose 2–3 comfortable stretches for 20–30 seconds each. Record your choices in the workout notes.</p></div></details><details class="panel reference-card"><summary>Effort, rest & progression</summary><div><p>Keep most working sets at 1–3 reps in reserve (RIR); start new movements near 3 RIR. Use controlled technique and take enough rest to maintain performance.</p><p>When every set reaches the top of its rep range with at least 2 RIR on the last set, repeat that result at the next appearance. Then increase by the smallest balanced increment and rebuild from the lower end.</p><p>The smallest increase with your current plates is 2.5 kg per dumbbell. Progress reps first if that jump is too large. Arm and shoulder exercises can extend toward 20–25 controlled reps.</p><p>Use the same load and reps on both sides for unilateral exercises. Record actual rest and final-set RIR in Notes & details.</p></div></details><details class="panel reference-card"><summary>Optional cardio & extras</summary><div><p>Start with one hard cardio circuit per week and one round. Build to two rounds when recovery is good. Keep effort around 7–8/10 with controlled movements.</p><p>Timer: 1 min preparation, 8 exercises × (30 sec work + 15 sec recovery), then 1 min easing down: 8 min for one round. Add 1 min easy walking and another 6 min round for a 15 min two-round session.</p><div class="cardio-grid">${["A", "B"].map((key) => `<div><h3>After Workout ${key}</h3><ol>${PLANS[key].cardio.map((name) => `<li>${escape(name)}</li>`).join("")}</ol></div>`).join("")}</div><p>Use stepping versions or standing knee drives when needed. Keep harder cardio modest while increasing strength volume; moderate cardio or a walk is optional on other days.</p><p>Optional extras: 2 × 10 crisp kettlebell swings at 16 kg before A’s squats, if they do not reduce lifting quality; 1–2 easy sets of 15–20 band pull-aparts.</p><p>Log the circuit, rounds, interval timing, substitutions and effort in workout notes.</p></div></details><details class="panel reference-card"><summary>Dumbbell plate guide</summary><div><p>Each unloaded dumbbell is 2.4 kg including its collars. Loads are per dumbbell. Match the plates on both ends and, for a pair, all four ends.</p><div class="plate-table"><div><strong>Per dumbbell</strong><strong>Plates on each end (kg)</strong></div>${PLATES.map(([weight, plates]) => `<div><span>${weight} kg</span><span>${plates}</span></div>`).join("")}</div><p class="helper">Inventory: 4 × 1.25 kg, 4 × 2.5 kg, 8 × 5 kg. All combinations above fit the shared plate inventory; handle capacity and sleeve space still apply.</p></div></details></div>`;
}

function settingsPage() {
    return `<section class="page-intro compact"><p class="eyebrow">YOUR JOURNAL, YOUR DATA</p><h1>Make it yours<span class="orange">.</span></h1><p class="intro-copy">Connect, back up, and take Ember with you.</p></section><div class="settings-grid"><section class="panel settings-card"><div class="settings-title">${icon("cloud")}<h2>Cloud & account</h2></div><p id="cloud-status" class="helper ${state.syncError ? "error-text" : ""}">${escape(state.syncError || (state.user ? `${connectionLabel()} · ${state.rows.filter((row) => row.dirty).length} pending changes` : "Workouts are saved on this device. Connect an account to sync."))}</p>${state.user ? `<div class="account-card"><span class="account-avatar">${escape((state.user.email || "U")[0].toUpperCase())}</span><div><strong>Signed in</strong><span>${escape(state.user.email)}</span></div></div><div class="settings-buttons"><button class="button primary" data-action="sync">${icon("cloud")} Sync now</button><button class="button secondary" data-action="signout">Sign out</button></div><button class="text-button copy-device-button" data-action="copy-device">Copy device workouts to this account ${icon("arrow")}</button><p class="helper">Account workouts and unsigned device workouts are kept separately.</p>` : state.client ? `<div class="segmented auth-tabs" role="group" aria-label="Account action"><button data-action="auth-mode" data-mode="signin" class="${state.authMode === "signin" ? "selected" : ""}">Sign in</button><button data-action="auth-mode" data-mode="signup" class="${state.authMode === "signup" ? "selected" : ""}">Create account</button></div><form id="auth-form"><label>Email<input type="email" name="email" autocomplete="email" required placeholder="you@example.com"></label><label>Password<input type="password" name="password" autocomplete="${state.authMode === "signin" ? "current-password" : "new-password"}" minlength="8" required placeholder="At least 8 characters"></label><button class="button primary full-width" type="submit">${state.authMode === "signin" ? "Sign in" : "Create account"}</button><p id="auth-message" class="form-message" role="status"></p></form>` : '<p class="settings-description">Add your Supabase project below, then sign in to keep your workouts backed up and available on your other devices.</p>'}<details class="connection-settings" ${state.config ? "" : "open"}><summary>Supabase connection</summary><form id="config-form"><label>Project URL<input name="url" type="url" placeholder="https://your-project.supabase.co" value="${escape(state.config?.url || "")}" required ${state.user ? "disabled" : ""}></label><label>Publishable key / public anon key<input name="key" type="password" autocomplete="off" placeholder="sb_publishable_…" value="${escape(state.config?.key || "")}" required ${state.user ? "disabled" : ""}></label><p class="helper">Find these in Supabase → Project Settings → API. Run the included database schema first. Use a browser-safe key; never a secret or service_role key.</p><button type="submit" class="button secondary full-width" ${state.user ? "disabled" : ""}>${state.user ? "Sign out to change project" : "Save connection"}</button><p id="config-message" class="form-message" role="status"></p></form></details></section><div><section class="panel settings-card"><div class="settings-title">${icon("download")}<h2>Keep a backup</h2></div><p class="settings-description">Export your saved workouts as JSON. Import an Ember backup to restore them. Existing entries with the same ID are kept.</p><div class="settings-buttons"><button class="button secondary" data-action="export">Export JSON</button><button class="button secondary" data-action="import">Import JSON</button></div><input type="file" id="import-file" accept=".json,application/json" hidden><p class="helper">${state.workouts.length} saved workout${state.workouts.length === 1 ? "" : "s"} in ${state.user ? "this account" : "device storage"}. Drafts are saved separately on this device.</p></section><section class="panel settings-card"><div class="settings-title">${icon("barbell")}<h2>Ember on your phone</h2></div><p class="settings-description">Add Ember to your home screen for quick access and offline workout logging.</p>${state.installPrompt ? '<button class="button primary" data-action="install">Install Ember</button>' : '<p class="helper install-instructions"><strong>iPhone:</strong> Open in Safari → Share → Add to Home Screen.<br><strong>Android:</strong> Browser menu → Install app / Add to Home screen.</p>'}<p class="helper">Installation requires HTTPS hosting, such as GitHub Pages. Offline entries sync while the app is open and connected.</p></section><p class="app-footer">EMBER · ONE SET AT A TIME</p></div></div>`;
}

async function loadWorkouts(scope = state.scope) {
    const rows = await records(scope);
    if (scope !== state.scope) return;
    state.rows = rows;
    state.workouts = rows.filter((row) => !row.deleted).map((row) => row.payload);
    refreshStatus();
}

async function flushDraft() {
    clearTimeout(draftTimer);
    const scope = state.scope,
        draft = state.draft ? structuredClone(state.draft) : null;
    await saveDraft(scope, draft);
    const status = document.querySelector("#draft-status");
    if (status) status.textContent = "Draft saved on this device";
}

function scheduleDraft() {
    const status = document.querySelector("#draft-status");
    if (status) status.textContent = "Saving draft…";
    clearTimeout(draftTimer);
    draftTimer = setTimeout(
        () => flushDraft().catch((error) => toast(error.message, true)),
        250,
    );
}

async function beginWorkout(draft) {
    if (
        state.draft &&
        !(await confirmAction(
            "Replace your draft?",
            "Your current unsaved session will be replaced. Saved workouts stay in your history.",
            "Replace draft",
        ))
    )
        return;
    clearTimeout(draftTimer);
    state.draft = draft;
    await flushDraft();
    state.view = "editor";
    render();
    window.scrollTo(0, 0);
}

async function applySession(session) {
    const version = ++sessionVersion;
    const user = session?.user || null;
    const scope = accountScope(state.config, user);
    if (scope !== state.scope) {
        await flushDraft();
        if (version !== sessionVersion) return;
        state.user = user;
        state.scope = scope;
        state.syncError = "";
        state.sync = "idle";
        const draft = await getDraft(scope);
        if (version !== sessionVersion) return;
        state.draft = draft;
        await loadWorkouts(scope);
        state.view = "home";
        render();
    } else {
        state.user = user;
        refreshStatus();
    }
    if (user) void runSync();
}

async function connect() {
    authSubscription?.unsubscribe();
    if (state.client) await state.client.auth.stopAutoRefresh();
    state.client = state.config
        ? makeClient(validateConfig(state.config.url, state.config.key))
        : null;
    if (!state.client) return;
    const {data, error} = await state.client.auth.getSession();
    if (error)
        toast(
            "Could not restore your sign-in. Your local workouts are still saved.",
            true,
        );
    await applySession(data?.session || null);
    const {data: subscription} = state.client.auth.onAuthStateChange(
        (_event, session) => {
            setTimeout(() => {
                void applySession(session).catch((error) => toast(error.message, true));
            }, 0);
        },
    );
    authSubscription = subscription.subscription;
}

function readableSyncError(error) {
    if (error.code === "PGRST205" || error.code === "42P01")
        return "Create the workouts table by running supabase/schema.sql in your project’s SQL Editor, then sync again.";
    if (error.code === "42501")
        return "Supabase rejected access. Check the included database schema and sign in again.";
    if (!navigator.onLine)
        return "You’re offline. Your changes are saved on this device and will sync when you reconnect.";
    return `Sync paused: ${error.message || "Could not reach Supabase."} Your changes are saved on this device.`;
}

async function runSync() {
    if (!state.client || !state.user || !navigator.onLine) {
        refreshStatus();
        return;
    }
    if (activeSync) {
        await activeSync;
        if (state.rows.some((row) => row.dirty) && !state.syncError)
            return runSync();
        return;
    }
    const {client, scope, user} = state;
    state.sync = "syncing";
    state.syncError = "";
    refreshStatus();
    let failed = false;
    activeSync = (async () => {
        try {
            await synchronize(client, scope, user.id);
        } catch (error) {
            failed = true;
            if (state.scope === scope) state.syncError = readableSyncError(error);
        }
        if (state.scope === scope) {
            await loadWorkouts(scope);
            state.sync = failed ? "error" : "idle";
            refreshStatus();
            if (["home", "detail"].includes(state.view)) render();
            if (state.view === "history")
                document.querySelector("#history-results").innerHTML = historyResults();
        }
    })();
    try {
        await activeSync;
    } finally {
        activeSync = null;
    }
    if (
        !failed &&
        state.user &&
        (state.scope !== scope || state.rows.some((row) => row.dirty))
    )
        void runSync();
}

async function handleAction(button) {
    const action = button.dataset.action;
    if (action === "navigate" && button.dataset.view === state.view) return;
    if (action === "navigate") {
        await flushDraft();
        state.view = button.dataset.view;
        render();
        window.scrollTo(0, 0);
    }
    if (action === "phase") {
        state.phase = button.dataset.phase;
        render();
    }
    if (action === "start")
        await beginWorkout(
            newWorkout(button.dataset.template || null, state.phase),
        );
    if (action === "resume") {
        state.view = "editor";
        render();
        window.scrollTo(0, 0);
    }
    if (action === "filter") {
        state.filter = button.dataset.filter;
        render();
    }
    if (action === "detail") {
        state.detailId = button.dataset.id;
        state.view = "detail";
        render();
        window.scrollTo(0, 0);
    }
    if (action === "add-exercise") {
        state.draft.exercises.push(newExercise());
        await flushDraft();
        render();
        document
            .querySelector(
                `input[data-exercise="${state.draft.exercises.length - 1}"][data-field="name"]`,
            )
            .focus();
    }
    if (action === "remove-exercise") {
        const item = state.draft.exercises[Number(button.dataset.index)];
        if (
            !(await confirmAction(
                "Remove exercise?",
                `Remove ${item.name || "this exercise"} and its sets from the draft?`,
                "Remove",
            ))
        )
            return;
        state.draft.exercises.splice(Number(button.dataset.index), 1);
        await flushDraft();
        render();
    }
    if (action === "add-set") {
        const item = state.draft.exercises[Number(button.dataset.index)];
        item.sets.push({
            id: uid(),
            reps: "",
            rightReps: "",
            weight: item.sets.at(-1)?.weight ?? "",
        });
        await flushDraft();
        render();
    }
    if (action === "remove-set") {
        state.draft.exercises[Number(button.dataset.index)].sets.splice(
            Number(button.dataset.set),
            1,
        );
        await flushDraft();
        render();
    }
    if (action === "discard") {
        if (
            !(await confirmAction(
                "Discard draft?",
                "This removes the session you have not saved yet.",
                "Discard",
            ))
        )
            return;
        state.draft = null;
        await flushDraft();
        state.view = "home";
        render();
    }
    if (action === "edit" || action === "repeat") {
        const workout = structuredClone(
            state.workouts.find((item) => item.id === state.detailId),
        );
        if (action === "repeat") {
            workout.id = uid();
            workout.workout_date = localDate();
            workout.comment = "";
            delete workout.created_at;
            delete workout.updated_at;
            workout.exercises.forEach((item) => {
                item.id = uid();
                item.comment = "";
                item.rir = "";
                item.rest = "";
                item.sets.forEach((set) => {
                    set.id = uid();
                    set.reps = "";
                    set.rightReps = "";
                });
            });
        }
        await beginWorkout(workout);
    }
    if (action === "delete") {
        const item = state.workouts.find((item) => item.id === state.detailId);
        if (
            !(await confirmAction(
                "Delete workout?",
                `Delete
        ${item.name} from your history
        ${state.user ? " and your account" : ""}
        ?`,
                "Delete",
            ))
        )
            return;
        await saveWorkout(
            state.scope,
            {...item, updated_at: new Date().toISOString()},
            true,
        );
        await loadWorkouts();
        state.view = "history";
        render();
        toast("Workout deleted.");
        void runSync();
    }
    if (action === "auth-mode") {
        state.authMode = button.dataset.mode;
        render();
    }
    if (action === "sync") {
        if (!navigator.onLine)
            toast("You’re offline. Workouts will sync when you reconnect.");
        else {
            void runSync();
            toast("Sync requested.");
        }
    }
    if (action === "signout") {
        const {error} = await state.client.auth.signOut({scope: "local"});
        if (error) throw error;
        await applySession(null);
        toast("Signed out. Account workouts remain in their own cache.");
    }
    if (action === "copy-device") {
        const scope = state.scope;
        const device = (await records("device")).filter((row) => !row.deleted);
        const existing = new Set(state.workouts.map((item) => item.id));
        const additions = device.filter((row) => !existing.has(row.id));
        if (!additions.length) {
            toast("There are no new device workouts to copy.");
            return;
        }
        if (
            !(await confirmAction(
                "Copy device workouts?",
                `Add ${additions.length} workout${additions.length === 1 ? "" : "s"} to ${state.user.email}? Originals stay in device storage.`,
                "Copy workouts",
            ))
        )
            return;
        for (const row of additions)
            await saveWorkout(scope, {
                ...row.payload,
                updated_at: new Date().toISOString(),
            });
        await loadWorkouts(scope);
        if (state.scope === scope) {
            render();
            toast("Workouts copied.");
            void runSync();
        }
    }
    if (action === "export") {
        const backup = {
            format: "ember-workouts",
            version: 1,
            exported_at: new Date().toISOString(),
            workouts: sortedWorkouts(state.workouts),
        };
        const url = URL.createObjectURL(
            new Blob([JSON.stringify(backup, null, 2)], {type: "application/json"}),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = `ember-workouts-${localDate()}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        toast("Backup exported.");
    }
    if (action === "import") document.querySelector("#import-file").click();
    if (action === "install" && state.installPrompt) {
        await state.installPrompt.prompt();
        await state.installPrompt.userChoice;
        state.installPrompt = null;
        render();
    }
}

app.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button || busy) return;
    busy = true;
    try {
        await handleAction(button);
    } catch (error) {
        toast(error.message || "Something went wrong. Please try again.", true);
    } finally {
        busy = false;
    }
});
app.addEventListener("input", (event) => {
    const element = event.target;
    if (element.id === "history-search") {
        state.search = element.value;
        document.querySelector("#history-results").innerHTML = historyResults();
        return;
    }
    if (!state.draft || !element.dataset.field || element.type === "checkbox")
        return;
    const {exercise, set, field} = element.dataset;
    if (exercise !== undefined && set !== undefined)
        state.draft.exercises[Number(exercise)].sets[Number(set)][field] =
            element.value;
    else if (exercise !== undefined)
        state.draft.exercises[Number(exercise)][field] = element.value;
    else state.draft[field] = element.value;
    const count = document.querySelector("#draft-set-count");
    if (count) count.textContent = `${setCount(state.draft)} sets logged`;
    scheduleDraft();
});
app.addEventListener("change", async (event) => {
    const element = event.target;
    try {
        if (element.type === "checkbox" && element.dataset.field === "unilateral") {
            const item = state.draft.exercises[Number(element.dataset.exercise)];
            item.unilateral = element.checked;
            if (!item.unilateral)
                item.sets.forEach((set) => {
                    set.rightReps = "";
                });
            await flushDraft();
            render();
        }
        if (element.id === "import-file" && element.files[0]) {
            const file = element.files[0];
            const scope = state.scope;
            if (file.size > 15 * 1024 * 1024)
                throw new Error("Choose a backup smaller than 15 MB.");
            let data;
            try {
                data = JSON.parse(await file.text());
            } catch {
                throw new Error("The file is not valid JSON.");
            }
            const workouts = validateBackup(data);
            const existing = new Set(state.workouts.map((item) => item.id));
            const additions = workouts.filter((item) => !existing.has(item.id));
            if (!additions.length) {
                toast("All of these workouts are already in your journal.");
                element.value = "";
                return;
            }
            if (
                !(await confirmAction(
                    "Import workouts?",
                    `Add ${additions.length} workouts? Existing entries will be kept.`,
                    "Import",
                ))
            ) {
                element.value = "";
                return;
            }
            for (const workout of additions) await saveWorkout(scope, workout);
            await loadWorkouts(scope);
            if (state.scope === scope) {
                render();
                toast("Backup imported.");
                void runSync();
            }
        }
    } catch (error) {
        toast(error.message, true);
        if (element.type === "file") element.value = "";
    }
});
app.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const form = event.target,
        submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    try {
        if (form.id === "workout-form") {
            const workout = prepareWorkout(state.draft);
            await saveWorkout(state.scope, workout);
            state.draft = null;
            await flushDraft();
            await loadWorkouts();
            state.detailId = workout.id;
            state.view = "detail";
            render();
            window.scrollTo(0, 0);
            toast("Workout saved. Nice work.");
            void runSync();
        }
        if (form.id === "config-form") {
            const values = new FormData(form);
            const next = validateConfig(
                values.get("url").trim(),
                values.get("key").trim(),
            );
            localStorage.setItem("ember-cloud", JSON.stringify(next));
            state.config = next;
            await connect();
            render();
            toast("Connection saved. Sign in to sync your workouts.");
        }
        if (form.id === "auth-form") {
            const values = new FormData(form);
            const credentials = {
                email: values.get("email").trim(),
                password: values.get("password"),
            };
            const result =
                state.authMode === "signup"
                    ? await state.client.auth.signUp({
                        ...credentials,
                        options: {
                            emailRedirectTo: new URL(
                                import.meta.env.BASE_URL,
                                location.href,
                            ).href,
                        },
                    })
                    : await state.client.auth.signInWithPassword(credentials);
            if (result.error) throw result.error;
            if (result.data.session) {
                await applySession(result.data.session);
                toast("You’re signed in.");
            } else {
                const message = document.querySelector("#auth-message");
                if (message)
                    message.textContent =
                        "Check your email to confirm your account, then return here and sign in.";
            }
        }
    } catch (error) {
        const target = document.querySelector(
            form.id === "workout-form"
                ? "#form-error"
                : form.id === "config-form"
                    ? "#config-message"
                    : "#auth-message",
        );
        if (target) {
            target.textContent = error.message;
            target.classList.add("error-text");
            target.scrollIntoView({block: "nearest", behavior: "smooth"});
        } else toast(error.message, true);
    } finally {
        busy = false;
        if (submit?.isConnected) submit.disabled = false;
    }
});
window.addEventListener("online", () => {
    refreshStatus();
    void runSync();
});
window.addEventListener("offline", refreshStatus);
window.addEventListener("focus", () => {
    if (state.user) void runSync();
});
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && state.draft)
        void flushDraft().catch((error) => toast(error.message, true));
    if (document.visibilityState === "visible" && state.user) void runSync();
});
window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.installPrompt = event;
    if (state.view === "settings") render();
});
window.addEventListener("appinstalled", () => {
    state.installPrompt = null;
    toast("Ember added to your home screen.");
});

async function init() {
    app.innerHTML = '<div class="loading">Opening your journal…</div>';
    try {
        await loadWorkouts();
        state.draft = await getDraft(state.scope);
        render();
        if (state.config) {
            try {
                await connect();
            } catch (error) {
                state.client = null;
                toast(error.message, true);
            }
        }
        if ("serviceWorker" in navigator && import.meta.env.PROD) {
            navigator.serviceWorker
                .register(`${import.meta.env.BASE_URL}sw.js`, {
                    scope: import.meta.env.BASE_URL,
                })
                .catch(() =>
                    toast(
                        "Offline installation is unavailable. You can still save workouts on this device.",
                        true,
                    ),
                );
        }
    } catch (error) {
        app.innerHTML = `<main class="main"><h1>Storage unavailable</h1><p>${escape(error.message)}</p><p>Open Ember in a browser that allows website storage, then reload.</p></main>`;
    }
}

void init();
