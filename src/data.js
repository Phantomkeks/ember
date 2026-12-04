export const PLATES = [
    [2.4, "No plates"],
    [4.9, "1.25"],
    [7.4, "2.5"],
    [9.9, "2.5 + 1.25"],
    [12.4, "5"],
    [14.9, "5 + 1.25"],
    [17.4, "5 + 2.5"],
    [19.9, "5 + 2.5 + 1.25"],
    [22.4, "5 + 5"],
    [24.9, "5 + 5 + 1.25"],
    [27.4, "5 + 5 + 2.5"],
    [29.9, "5 + 5 + 2.5 + 1.25"],
];
const exercise = (
    name,
    intro,
    target,
    range,
    weight,
    rest,
    note,
    unilateral = false,
) => ({
    name,
    intro,
    target,
    range,
    weight,
    rest,
    note,
    unilateral,
});
export const PLANS = {
    A: {
        name: "Workout A",
        subtitle: "Squat, row & shoulders",
        muscles: "Squat · Row · Push-up · Hamstrings · Shoulders",
        exercises: [
            exercise(
                "Goblet squat",
                3,
                3,
                "10–15",
                16,
                150,
                "16 kg kettlebell is an option at 15–20 reps. Trial 17.4 kg with a dumbbell only when ready. One weight, not a pair.",
            ),
            exercise(
                "Dumbbell bent-over row",
                3,
                3,
                "8–12",
                12.4,
                150,
                "Weight per dumbbell. Trial 14.9 kg when ready. Log a supported single-arm variation separately.",
            ),
            exercise(
                "Full push-up",
                3,
                3,
                "8–15",
                0,
                150,
                "Bodyweight. Keep full and assisted reps separate; note any variation.",
            ),
            exercise(
                "Hamstring bridge walkout",
                1,
                2,
                "4–8",
                0,
                105,
                "One walk out and back = one cycle. Keep hips and ribs controlled. Sliding curls are a separate variation.",
            ),
            exercise(
                "Lateral raise",
                2,
                3,
                "10–20",
                7.4,
                105,
                "Weight per dumbbell. Use 4.9 kg if needed for controlled reps.",
            ),
            exercise(
                "Rear-delt fly",
                2,
                2,
                "12–20",
                4.9,
                105,
                "Weight per dumbbell. Start at 4.9 kg; choose this load independently of lateral raises.",
            ),
            exercise(
                "Supported single-leg calf raise",
                1,
                3,
                "10–20 / leg",
                0,
                105,
                "Start with bodyweight. Rest after both legs. Start with the weaker side and match reps.",
                true,
            ),
            exercise(
                "Dead bug",
                2,
                2,
                "6–10 / side",
                0,
                75,
                "Bodyweight. Extend the opposite arm and leg without arching the lower back.",
                true,
            ),
        ],
        cardio: [
            "Side-step punches",
            "Skater hops or steps",
            "Butt kicks",
            "Jumping jacks",
            "Standing cross-body knee drives",
            "Rope jumps",
            "High knees",
            "Clap-under kicks",
        ],
    },
    B: {
        name: "Workout B",
        subtitle: "Hinge, press & arms",
        muscles: "RDL · Bench press · Row · Lunge · Arms",
        exercises: [
            exercise(
                "Dumbbell Romanian deadlift",
                3,
                3,
                "8–12",
                12.4,
                150,
                "Weight per dumbbell. Keep the weights close; hinge to a controlled hamstring stretch. Trial 14.9 kg when ready.",
            ),
            exercise(
                "Dumbbell bench press",
                3,
                3,
                "8–12",
                12.4,
                150,
                "Weight per dumbbell. Choose this load independently of the RDL. A floor press is a separate variation.",
            ),
            exercise(
                "Supported single-arm row",
                3,
                4,
                "10–15 / side",
                16,
                120,
                "16 kg kettlebell; next dumbbell option 17.4 kg. Match both sides. Rest after both sides.",
                true,
            ),
            exercise(
                "Dumbbell reverse lunge",
                3,
                3,
                "8–12 / leg",
                12.4,
                150,
                "Weight per dumbbell. Trial 14.9 kg when stable and ready. Rest after both legs.",
                true,
            ),
            exercise(
                "Lateral raise",
                1,
                2,
                "10–20",
                7.4,
                105,
                "Weight per dumbbell. Use 4.9 kg if needed for control after pressing and rowing.",
            ),
            exercise(
                "Standard dumbbell curl",
                2,
                3,
                "8–15",
                9.9,
                105,
                "Weight per dumbbell. Use 7.4 kg if needed. Log Zottman curls as a different variation.",
            ),
            exercise(
                "Single-arm overhead triceps extension",
                2,
                3,
                "8–15 / arm",
                7.4,
                105,
                "Start with the left arm and match the right. Use 4.9 kg if needed. Rest after both arms.",
                true,
            ),
            exercise(
                "Seated calf raise",
                1,
                2,
                "12–25",
                7.4,
                105,
                "7.4 kg per thigh to start. Pad the weights and adjust to the rep range.",
            ),
            exercise(
                "Reverse crunch",
                1,
                2,
                "10–20",
                0,
                75,
                "Bodyweight. Curl the pelvis with control and avoid swinging the legs.",
            ),
        ],
        cardio: [
            "Jumping jack + side punches",
            "Rope jumps",
            "Squat + punches",
            "Butt kicks",
            "Incline mountain climbers (or standing knee drives)",
            "Front/side jacks",
            "High knees",
            "Side-step punches",
        ],
    },
};

export function localDate(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
        return false;
    const date = new Date(`${value}T12:00:00`);
    return !Number.isNaN(date.getTime()) && localDate(date) === value;
}

export function uid() {
    return crypto.randomUUID();
}

export function newExercise(source) {
    return {
        id: uid(),
        name: source?.name || "",
        comment: "",
        unilateral: source?.unilateral || false,
        rir: "",
        rest: "",
        guidance: source?.note || "",
        range: source?.range || "",
        sets: [
            {
                id: uid(),
                reps: "",
                rightReps: "",
                weight: source ? source.weight : "",
            },
        ],
    };
}

export function newWorkout(template = null, phase = "intro") {
    const plan = PLANS[template];
    return {
        id: uid(),
        name: plan?.name || "",
        workout_date: localDate(),
        comment: "",
        template,
        phase: plan ? phase : "custom",
        exercises: plan
            ? plan.exercises.map((source) => {
                const item = newExercise(source);
                item.sets = Array.from({length: source[phase]}, () => ({
                    id: uid(),
                    reps: "",
                    rightReps: "",
                    weight: source.weight,
                }));
                return item;
            })
            : [newExercise()],
    };
}

const numeric = (value, min, max, integer = false) =>
    value !== "" &&
    value !== null &&
    value !== undefined &&
    Number.isFinite(Number(value)) &&
    Number(value) >= min &&
    Number(value) <= max &&
    (!integer || Number.isInteger(Number(value)));

export function prepareWorkout(draft) {
    if (!draft.name.trim()) throw new Error("Give your workout a name.");
    if (!validDate(draft.workout_date))
        throw new Error("Choose a valid workout date.");
    const exercises = [];
    for (const item of draft.exercises) {
        const active = item.sets.filter(
            (set) => set.reps !== "" || set.rightReps !== "",
        );
        if (!active.length) continue;
        if (!item.name.trim()) throw new Error("Give each logged exercise a name.");
        if (item.rir !== "" && !numeric(item.rir, 0, 10, true))
            throw new Error(`${item.name}: RIR must be a whole number from 0 to 10.`);
        if (item.rest !== "" && !numeric(item.rest, 0, 3600, true))
            throw new Error(`${item.name}: enter rest in whole seconds.`);
        const sets = active.map((set, i) => {
            if (!numeric(set.reps, 1, 1000, true))
                throw new Error(
                    `${item.name}, set ${i + 1}: enter whole reps greater than zero.`,
                );
            if (!numeric(set.weight, 0, 1000))
                throw new Error(
                    `${item.name}, set ${i + 1}: enter weight in kg, or 0 for bodyweight.`,
                );
            if (item.unilateral && !numeric(set.rightReps, 1, 1000, true))
                throw new Error(
                    `${item.name}, set ${i + 1}: enter reps for the right side too.`,
                );
            return {
                ...set,
                reps: Number(set.reps),
                weight: Number(set.weight),
                rightReps: item.unilateral ? Number(set.rightReps) : "",
            };
        });
        exercises.push({
            ...item,
            name: item.name.trim(),
            rir: item.rir === "" ? "" : Number(item.rir),
            rest: item.rest === "" ? "" : Number(item.rest),
            sets,
        });
    }
    if (!exercises.length)
        throw new Error("Log at least one set. Unfilled sets will be left out.");
    return {
        ...draft,
        name: draft.name.trim(),
        exercises,
        updated_at: new Date().toISOString(),
        created_at: draft.created_at || new Date().toISOString(),
    };
}

export function setCount(workout) {
    return workout.exercises.reduce(
        (sum, exercise) =>
            sum + exercise.sets.filter((set) => set.reps !== "").length,
        0,
    );
}

export function sortedWorkouts(workouts) {
    return [...workouts].sort(
        (a, b) =>
            b.workout_date.localeCompare(a.workout_date) ||
            b.created_at.localeCompare(a.created_at),
    );
}

export function previousExercise(workouts, name, excludeId) {
    for (const workout of sortedWorkouts(workouts)) {
        if (workout.id === excludeId) continue;
        const result = workout.exercises.find(
            (item) => item.name.trim().toLowerCase() === name.trim().toLowerCase(),
        );
        if (result) return result;
    }
    return null;
}

export function validateBackup(data) {
    if (
        !data ||
        data.format !== "ember-workouts" ||
        data.version !== 1 ||
        !Array.isArray(data.workouts) ||
        data.workouts.length > 10000
    )
        throw new Error(
            "Choose an Ember JSON backup (version 1, up to 10,000 workouts).",
        );
    const seen = new Set();
    return data.workouts.map((item) => {
        if (
            !item ||
            typeof item.id !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
                item.id,
            ) ||
            seen.has(item.id)
        )
            throw new Error(
                "The backup contains an invalid or duplicate workout ID.",
            );
        seen.add(item.id);
        if (
            typeof item.name !== "string" ||
            item.name.length > 160 ||
            typeof item.comment !== "string" ||
            item.comment.length > 10000 ||
            !Array.isArray(item.exercises) ||
            item.exercises.length > 100
        )
            throw new Error("The backup contains an invalid workout.");
        for (const exercise of item.exercises) {
            if (
                !exercise ||
                typeof exercise.name !== "string" ||
                exercise.name.length > 160 ||
                typeof exercise.comment !== "string" ||
                exercise.comment.length > 10000 ||
                !Array.isArray(exercise.sets) ||
                exercise.sets.length > 100 ||
                typeof exercise.unilateral !== "boolean"
            )
                throw new Error("The backup contains an invalid exercise.");
        }
        if (!validDate(item.workout_date))
            throw new Error("The backup contains an invalid date.");
        return prepareWorkout({
            ...item,
            created_at:
                typeof item.created_at === "string" &&
                !Number.isNaN(Date.parse(item.created_at))
                    ? item.created_at
                    : new Date().toISOString(),
            template: ["A", "B"].includes(item.template) ? item.template : null,
            phase: ["intro", "target", "custom"].includes(item.phase)
                ? item.phase
                : "custom",
        });
    });
}
