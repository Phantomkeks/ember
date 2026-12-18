import { exerciseNameKey } from "./exercise-guidance.js";

// Original vector sketches. All coordinates are local to a 124 × 112 panel.
const line = (d, className = "") =>
  `<path d="${d}"${className ? ` class="${className}"` : ""}/>`;
const person = (head, torso, arms, legs) =>
  `<g class="movement-person"><circle cx="${head[0]}" cy="${head[1]}" r="7"/>${line(torso)}${arms.map((d, i) => line(d, i ? "far-limb" : "")).join("")}${legs.map((d, i) => line(d, i ? "far-limb" : "")).join("")}</g>`;
const dumbbell = (x, y, angle = 0) =>
  `<g class="movement-equipment" transform="translate(${x} ${y}) rotate(${angle})"><path d="M-7 0H7M-7-5V5M7-5V5"/></g>`;
const bell = (x, y) =>
  `<g class="movement-equipment"><path d="M${x - 4} ${y - 5}v-4h8v4"/><circle cx="${x}" cy="${y}" r="6"/></g>`;
const bench = (x, y, width) =>
  line(
    `M${x} ${y}h${width}M${x + 6} ${y}v${104 - y}M${x + width - 6} ${y}v${104 - y}`,
    "movement-support",
  );
const mirror = (drawing) =>
  `<g transform="translate(124 0) scale(-1 1)">${drawing}</g>`;
const relaxedArms = ["M62 34L46 49L43 68", "M62 34L78 49L81 68"];
const standingLegs = ["M62 68L52 86L49 104H40", "M62 68L72 86L75 104H84"];
const stand = (arms = relaxedArms, legs = standingLegs, props = "") =>
  person([62, 20], "M62 28V68", arms, legs) + props;
const squat = (weighted = false) =>
  person(
    [62, 36],
    "M62 44V76",
    weighted
      ? ["M62 49L46 64L58 54", "M62 49L78 64L66 54"]
      : ["M62 49L42 56L27 52", "M62 49L82 56L97 52"],
    ["M62 76L39 78L39 104H29", "M62 76L85 78L85 104H95"],
  ) + (weighted ? bell(62, 53) : "");
const gobletStart = stand(
  ["M62 34L46 49L58 43", "M62 34L78 49L66 43"],
  standingLegs,
  bell(62, 42),
);
const hinge = (arms, props = "") =>
  person([91, 48], "M84 54L52 76", arms, [
    "M52 76L64 89L61 104H72",
    "M52 76L57 89L54 104H64",
  ]) + props;
const hingeDown = hinge(
  ["M82 56L81 72L80 91", "M80 57L73 75L72 91"],
  dumbbell(80, 93) + dumbbell(72, 93),
);
const hingeRow = hinge(
  ["M82 56L68 76L53 64", "M80 57L62 74L46 65"],
  dumbbell(53, 64) + dumbbell(46, 65),
);
const weightStand = stand(
  relaxedArms,
  standingLegs,
  dumbbell(43, 70) + dumbbell(81, 70),
);
const curlTop = stand(
  ["M62 34L45 53L47 35", "M62 34L79 53L77 35"],
  standingLegs,
  dumbbell(47, 35) + dumbbell(77, 35),
);
const raiseArms = ["M62 34L36 40L15 35", "M62 34L88 40L109 35"];
const bridge = (raised, walkout = false) =>
  person(
    [17, 94],
    raised ? (walkout ? "M25 94L61 86" : "M25 94L61 79") : "M25 94H61",
    ["M29 94L40 102H54"],
    walkout
      ? ["M61 86L88 95L115 104H121", "M61 86L85 96L110 104"]
      : [
          raised ? "M61 79L85 68L100 104H111" : "M61 94L85 72L100 104H111",
          raised ? "M61 79L79 70L94 104" : "M61 94L79 73L94 104",
        ],
  );
const deadBug = person(
  [17, 94],
  "M25 94H65",
  ["M29 91L30 68V43", "M29 91L37 68V44"],
  ["M65 94L72 69H98", "M65 94L65 65H91"],
);
const jack = stand(
  ["M62 34L40 20L26 6", "M62 34L84 20L98 6"],
  ["M62 68L43 86L25 104H15", "M62 68L81 86L99 104H109"],
);
const punch = stand(
  ["M62 34L88 36H113", "M62 34L46 49L56 52"],
  ["M62 68L46 86L33 104H23", "M62 68L80 86L91 104H101"],
);
const runningArms = ["M62 34L44 51L30 41", "M62 34L80 47L88 31"];
const kneeLift = (arms = runningArms) =>
  stand(arms, ["M62 68L87 61L89 83", "M62 68L52 86L49 104H40"]);
const skater = person(
  [78, 26],
  "M74 33L64 70",
  ["M72 39L53 52L35 43", "M72 39L91 52L103 45"],
  ["M64 70L84 86L88 104H100", "M64 70L43 83L61 98"],
);
const buttKick = stand(runningArms, [
  "M62 68L51 86L49 104H40",
  "M62 68L78 87L85 65",
]);
const supportedRow = (pulled) =>
  bench(20, 75, 90) +
  person(
    [94, 40],
    "M87 46L50 62",
    [
      pulled ? "M82 49L66 75L59 63" : "M82 49L78 66L74 87",
      "M84 49L96 61L105 74",
    ],
    ["M50 62L42 74H24", "M50 62L65 83V104H76"],
  ) +
  dumbbell(pulled ? 59 : 74, pulled ? 64 : 89);
const press = (extended) =>
  bench(17, 79, 78) +
  person(
    [22, 70],
    "M30 73H77",
    [
      extended ? "M40 73L40 48V27" : "M40 73L51 61L44 47",
      extended ? "M44 73L48 48V27" : "M44 73L59 61L52 47",
    ],
    ["M77 73L88 89V104H101", "M77 73L82 89V104H94"],
  ) +
  dumbbell(extended ? 40 : 44, extended ? 25 : 45) +
  dumbbell(extended ? 48 : 52, extended ? 25 : 45);
const pullover = (overhead) =>
  bench(17, 79, 78) +
  person(
    [22, 70],
    "M30 73H77",
    overhead
      ? ["M40 73L23 58L6 52", "M44 73L26 57L9 50"]
      : ["M40 73L41 50L43 30", "M44 73L45 50L45 30"],
    ["M77 73L88 89V104H101", "M77 73L82 89V104H94"],
  ) +
  (overhead ? dumbbell(7, 50, 70) : dumbbell(44, 28));
const halfKneelPress = (pressed) =>
  person(
    [62, 40],
    "M62 48V84",
    [
      pressed ? "M62 54L73 38L73 21" : "M62 54L79 61L78 47",
      "M62 54L53 69L51 83",
    ],
    ["M62 84L84 84L84 104H95", "M62 84L48 104H30"],
  ) + dumbbell(pressed ? 73 : 78, pressed ? 18 : 44);
const pullBar = line("M30 24H94", "movement-equipment");
const chair = line("M82 86H102M84 86V104M100 86V104", "movement-support");
// Hanging below the bar; rise lifts the body without bending the elbows.
const hang = (
  rise = 0,
  legs = [
    `M62 ${80 - rise}L60 ${92 - rise}L60 ${102 - rise}`,
    `M62 ${80 - rise}L64 ${92 - rise}L64 ${102 - rise}`,
  ],
) =>
  pullBar +
  person(
    [62, 40 - rise],
    `M62 ${48 - rise}V${80 - rise}`,
    [`M62 ${50 - rise}L52 37L46 24`, `M62 ${50 - rise}L72 37L78 24`],
    legs,
  );
const pullTop = (legs = ["M62 56L60 68L60 78", "M62 56L64 68L64 78"]) =>
  pullBar +
  person(
    [62, 13],
    "M62 21V56",
    ["M62 26L44 34L46 24", "M62 26L80 34L78 24"],
    legs,
  );
const bandLoop = (bottom) =>
  line(`M70 24V${bottom}H78V24`, "movement-equipment");
const pushup = (low) =>
  person(
    low ? [106, 76] : [106, 49],
    low ? "M97 81L48 90" : "M97 55L48 79",
    [
      low ? "M97 81L78 94L97 104" : "M97 55V104",
      low ? "M94 81L73 94L92 104" : "M94 57L88 82L92 104",
    ],
    [low ? "M48 90L29 94L12 98V104" : "M48 79L29 89L12 98V104"],
  );
const calf = (up) =>
  line("M104 36V104M98 36H110", "movement-support") +
  person(
    [62, up ? 14 : 20],
    up ? "M62 22V62" : "M62 28V68",
    [
      up ? "M62 29L83 44L103 48" : "M62 34L82 49L103 48",
      up ? "M62 29L45 46L43 62" : relaxedArms[0],
    ],
    [
      up ? "M62 62L53 80V98L62 104" : "M62 68L53 86V104H64",
      up ? "M62 62L80 75L70 88" : "M62 68L80 81L70 94",
    ],
  );
const seatedCalf = (up) =>
  bench(21, 75, 42) +
  person(
    [45, 25],
    "M45 33V70",
    ["M45 40L59 57L76 63", "M45 40L52 58L69 64"],
    [
      up ? "M45 70L84 71L88 98L101 104" : "M45 70H84V104H101",
      up ? "M45 70L77 71L81 98L94 104" : "M45 70H77V104H94",
    ],
  ) +
  dumbbell(76, 64);
const climber = (kneeIn) =>
  bench(91, 75, 31) +
  person(
    [104, 39],
    "M97 45L48 76",
    ["M95 47L103 61L109 74", "M93 48L97 64L102 74"],
    [
      kneeIn ? "M48 76L73 73L62 97" : "M48 76L29 90L12 104H5",
      "M48 76L23 90L7 104",
    ],
  );
const childPose = person(
  [84, 96],
  "M76 92L38 87",
  ["M75 92L95 94L117 98", "M74 93L92 99L110 103"],
  ["M38 87L61 104H18", "M38 87L55 102H15"],
);
const butterfly = (relaxed) =>
  person(
    [62, relaxed ? 38 : 30],
    relaxed ? "M62 46V83" : "M62 38V80",
    ["M62 54L44 75L57 100", "M62 54L80 75L67 100"],
    [
      relaxed ? "M62 83L33 96L58 104H62" : "M62 80L42 93L58 104H62",
      relaxed ? "M62 83L91 96L66 104H62" : "M62 80L82 93L66 104H62",
    ],
  );
const needleEye = (drawIn) =>
  person(
    [17, 94],
    "M25 94H61",
    [
      drawIn ? "M29 91L45 77L65 67" : "M29 91L42 99H52",
      drawIn ? "M29 92L48 82L70 70" : "M29 92L39 101H49",
    ],
    drawIn
      ? ["M61 94L67 65L88 45", "M61 94L83 79L66 65"]
      : ["M61 94L80 72L106 64", "M61 94L93 82L73 75"],
  );
const hurdle = (lean) =>
  person(
    lean ? [76, 62] : [52, 48],
    lean ? "M69 68L52 94" : "M52 56V94",
    [
      lean ? "M68 73L84 87L99 97" : "M52 65L69 81L85 96",
      lean ? "M66 73L78 89L91 99" : "M52 65L42 80L31 99",
    ],
    ["M52 94L80 99L112 104H120", "M52 94L28 96L42 104"],
  );
const reversePlank = (lift) =>
  person(
    lift ? [28, 56] : [34, 53],
    lift ? "M34 63L66 81" : "M34 61L43 99",
    [
      lift ? "M35 66L23 86L13 104" : "M34 69L23 88L13 104",
      lift ? "M35 66L29 86L21 104" : "M34 69L30 88L21 104",
    ],
    [lift ? "M66 81L89 92L112 104H120" : "M43 99L77 102L112 104H120"],
  );

// Labels describe the illustrated phases; they also form the accessible description.
const sketches = {
  "Goblet squat": [
    [gobletStart, squat(true)],
    ["Stand tall", "Lower with control"],
  ],
  "Dumbbell bent-over row": [
    [hingeDown, hingeRow],
    ["Hinge · arms down", "Row toward hips"],
  ],
  "Half-kneeling single-arm overhead press": [
    [halfKneelPress(false), halfKneelPress(true)],
    ["Weight at shoulder", "Press · ribs down"],
  ],
  "Scapular pull-up": [
    [hang(), hang(5)],
    ["Straight-arm hang", "Shoulder blades down"],
  ],
  "Foot-assisted pull-up": [
    [
      hang(0, ["M62 80L78 78L84 86", "M62 80L80 82L88 86"]) + chair,
      pullTop(["M62 56L78 66L84 86", "M62 56L80 70L90 86"]) + chair,
    ],
    ["Feet on chair", "Pull · legs help"],
  ],
  "Band-assisted pull-up": [
    [
      hang(0, ["M62 80L62 92L74 96", "M62 80L64 92L64 102"]) + bandLoop(94),
      pullTop(["M62 56L62 66L74 70", "M62 56L64 68L64 78"]) + bandLoop(68),
    ],
    ["Knee in band", "Chin over bar"],
  ],
  "Pull-up negative": [
    [pullTop(), hang()],
    ["Start at the top", "Lower 3–5 s"],
  ],
  "Chin-up": [
    [hang(), pullTop()],
    ["Active hang · palms in", "Chin over bar"],
  ],
  "Pull-up": [
    [hang(), pullTop()],
    ["Active hang · palms out", "Chin over bar"],
  ],
  "Full push-up": [
    [pushup(false), pushup(true)],
    ["Brace", "Lower as one unit"],
  ],
  "Hamstring bridge walkout": [
    [bridge(true), bridge(true, true)],
    ["Lift hips", "Small heel steps"],
  ],
  "Sliding leg curl": [
    [bridge(true, true), bridge(true)],
    ["Hips up · legs long", "Curl heels in"],
  ],
  "Lateral raise": [
    [
      weightStand,
      stand(raiseArms, standingLegs, dumbbell(15, 35) + dumbbell(109, 35)),
    ],
    ["Arms at sides", "Lift to shoulder level"],
  ],
  "Rear-delt fly": [
    [
      hingeDown,
      hinge(
        ["M82 56L59 62L36 56", "M82 56L101 62L117 56"],
        dumbbell(36, 56) + dumbbell(117, 56),
      ),
    ],
    ["Hinge · arms down", "Open arms sideways"],
  ],
  "Supported single-leg calf raise": [
    [calf(false), calf(true)],
    ["Hold support", "Rise onto toes"],
  ],
  "Dead bug": [
    [
      deadBug,
      person(
        [17, 94],
        "M25 94H65",
        ["M29 90L14 83L2 78", "M29 91L37 68V44"],
        ["M65 94L90 97L118 104", "M65 94L65 65H91"],
      ),
    ],
    ["Brace · knees bent", "Opposite arm + leg"],
  ],
  "Band Pull-Aparts": [
    [
      stand(
        ["M62 34L46 40L40 45", "M62 34L78 40L84 45"],
        standingLegs,
        line("M40 45H84", "movement-equipment"),
      ),
      stand(raiseArms, standingLegs, line("M15 35H109", "movement-equipment")),
    ],
    ["Band in front", "Pull apart gently"],
  ],
  "Dumbbell Romanian deadlift": [
    [weightStand, hingeDown],
    ["Stand · soft knees", "Push hips back"],
  ],
  "Dumbbell bench press": [
    [press(false), press(true)],
    ["Lower beside chest", "Press up"],
  ],
  "Supported single-arm row": [
    [supportedRow(false), supportedRow(true)],
    ["Stable support", "Row toward hip"],
  ],
  "Dumbbell reverse lunge": [
    [
      weightStand,
      person(
        [52, 34],
        "M52 42V75",
        ["M52 48L40 64L40 79", "M52 48L64 64L64 79"],
        ["M52 75L80 76L81 104H96", "M52 75L30 97L10 95L12 104"],
      ) +
        dumbbell(40, 81) +
        dumbbell(64, 81),
    ],
    ["Stand balanced", "Step back · lower"],
  ],
  "Dumbbell pullover": [
    [pullover(false), pullover(true)],
    ["Weight over chest", "Arc behind head"],
  ],
  "Dumbbell curl": [
    [weightStand, curlTop],
    ["Arms long", "Curl · elbows still"],
  ],
  "Zottman Curls": [
    [
      curlTop,
      stand(
        ["M62 34L45 53L38 67", "M62 34L79 53L86 67"],
        standingLegs,
        dumbbell(38, 67, 25) + dumbbell(86, 67, -25),
      ),
    ],
    ["Curl · palms up", "Lower · palms down"],
  ],
  "Single-arm overhead triceps extension": [
    [
      person(
        [62, 30],
        "M62 38V68",
        ["M62 44L70 16L51 23", "M62 44L78 53L81 68"],
        standingLegs,
      ) + dumbbell(51, 23),
      person(
        [62, 30],
        "M62 38V68",
        ["M62 44L62 24V10", "M62 44L78 53L81 68"],
        standingLegs,
      ) + dumbbell(62, 9),
    ],
    ["Bend elbow", "Extend overhead"],
  ],
  "Seated calf raise": [
    [seatedCalf(false), seatedCalf(true)],
    ["Pad · secure weight", "Lift heels"],
  ],
  "Reverse crunch": [
    [
      person(
        [17, 94],
        "M25 94H65",
        ["M29 94L42 102H54"],
        ["M65 94L75 72H99", "M65 94L69 69H92"],
      ),
      person(
        [17, 94],
        "M25 94Q48 96 66 80",
        ["M29 94L42 102H54"],
        ["M66 80L57 61L36 57", "M66 80L64 65L43 61"],
      ),
    ],
    ["Knees bent", "Small pelvic curl"],
  ],
  "Arm Circles & Horizontal Swings": [
    [
      stand(
        raiseArms,
        standingLegs,
        line("M13 21A13 13 0 1 1 3 38M3 38L3 30M3 38L11 37", "movement-arrow"),
      ),
      stand(["M62 34L41 47L77 46", "M62 34L83 49L47 48"]),
    ],
    ["Gentle arm circles", "Open · cross arms"],
  ],
  "Jumping jacks": [
    [stand(relaxedArms, ["M62 68L58 86V104H51", "M62 68L66 86V104H73"]), jack],
    ["Feet together", "Land softly"],
  ],
  "Bodyweight Squats": [
    [stand(["M62 34L43 46L27 42", "M62 34L81 46L97 42"]), squat()],
    ["Brace", "Sit between hips"],
  ],
  "Glute Bridges": [
    [bridge(false), bridge(true)],
    ["Feet flat", "Lift with glutes"],
  ],
  "Knee Circles": [
    [
      person([62, 25], "M62 33V73", relaxedArms, [
        "M62 73L50 88L49 104H40",
        "M62 73L74 88L75 104H84",
      ]),
      person([62, 25], "M62 33V73", relaxedArms, [
        "M62 73L48 88L49 104H40",
        "M62 73L72 88L75 104H84",
      ]) +
        line(
          "M39 84C38 74 87 74 88 84M88 84L82 80M88 84L90 77",
          "movement-arrow",
        ),
    ],
    ["Soften knees", "Very small circles"],
  ],
  "Shoulder circles": [
    [
      stand(),
      stand(
        relaxedArms,
        standingLegs,
        line(
          "M49 26A15 10 0 1 1 47 40M47 40L47 33M47 40L54 39",
          "movement-arrow",
        ),
      ),
    ],
    ["Relax arms", "Roll shoulders slowly"],
  ],
  "First main lift · 2 light sets": [
    [weightStand, weightStand],
    ["Light set 1", "Light set 2"],
  ],
  "Kettlebell swings": [
    [
      hinge(["M82 56L69 75L61 89", "M80 57L67 76L60 89"], bell(61, 94)),
      stand(
        ["M62 34L85 41L108 38", "M62 34L83 39L107 38"],
        standingLegs,
        bell(110, 43),
      ),
    ],
    ["Hinge back", "Drive hips forward"],
  ],
  "Side-step punches": [
    [punch, mirror(punch)],
    ["Step · punch", "Alternate sides"],
  ],
  "Skater hops or steps": [
    [skater, mirror(skater)],
    ["Soft landing", "Step or hop across"],
  ],
  "Butt kicks": [
    [buttKick, mirror(buttKick)],
    ["Heel toward glutes", "Alternate gently"],
  ],
  "Standing cross-body knee drives": [
    [
      kneeLift(["M62 34L76 49L87 57", "M62 34L49 48L79 58"]),
      mirror(kneeLift(["M62 34L76 49L87 57", "M62 34L49 48L79 58"])),
    ],
    ["Opposite elbow + knee", "Alternate sides"],
  ],
  "Imaginary rope jumps": [
    [
      stand(["M62 34L42 51L27 69", "M62 34L82 51L97 69"]),
      `<g transform="translate(0 -5)">${stand(["M62 34L42 51L27 69", "M62 34L82 51L97 69"])}</g>`,
    ],
    ["Circle wrists", "Small soft jumps"],
  ],
  "High knees": [
    [kneeLift(), mirror(kneeLift())],
    ["Lift one knee", "March or jog"],
  ],
  "Clap-under kicks": [
    [
      stand(
        ["M62 34L77 62L87 84", "M62 34L52 60L85 84"],
        ["M62 68L88 76L107 78", "M62 68L52 86L49 104H40"],
      ),
      mirror(
        stand(
          ["M62 34L77 62L87 84", "M62 34L52 60L85 84"],
          ["M62 68L88 76L107 78", "M62 68L52 86L49 104H40"],
        ),
      ),
    ],
    ["Low kick · clap below", "Alternate sides"],
  ],
  "Jumping jack + side punches": [
    [jack, punch],
    ["Land softly", "Controlled punch"],
  ],
  "Squat + punches": [
    [squat(), punch],
    ["Shallow squat", "Stand · punch"],
  ],
  "Incline mountain climbers (or standing knee drives)": [
    [climber(false), climber(true)],
    ["Stable raised support", "Bring knee forward"],
  ],
  "Front/side jacks": [
    [
      jack,
      stand(
        ["M62 34L81 42L103 38", "M62 34L43 44L25 39"],
        ["M62 68L82 86L99 104H110", "M62 68L42 87L25 104H15"],
      ),
    ],
    ["Side jack", "Small front–back split"],
  ],
  "Child's Pose with Lat Reach": [
    [
      person(
        [56, 39],
        "M51 46L38 77",
        ["M50 52L68 75L75 97", "M50 52L61 75L66 99"],
        ["M38 77L57 104H17"],
      ),
      childPose,
    ],
    ["Kneel comfortably", "Sit back · reach"],
  ],
  "Butterfly Sit": [
    [butterfly(false), butterfly(true)],
    ["Sit tall", "Let knees relax"],
  ],
  "Lying Needle-Eye Stretch": [
    [needleEye(false), needleEye(true)],
    ["Ankle across thigh", "Draw thigh in gently"],
  ],
  "The Hurdle Seat": [
    [hurdle(false), hurdle(true)],
    ["Bent knee in front", "Hinge gently"],
  ],
  "Reverse Plank Hold": [
    [reversePlank(false), reversePlank(true)],
    ["Hands behind hips", "Lift · hold"],
  ],
};
// Holiday variants reuse the matching drawings.
Object.assign(sketches, {
  "Kettlebell goblet squat": sketches["Goblet squat"],
  "Push-up": sketches["Full push-up"],
  "Single-arm kettlebell row": sketches["Supported single-arm row"],
  "Two-handed kettlebell swing": sketches["Kettlebell swings"],
});
const illustrations = new Map(
  Object.entries(sketches).map(([name, sketch]) => [
    exerciseNameKey(name),
    sketch,
  ]),
);
const escape = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );

export function exerciseIllustration(name, template = null) {
  let sketch = illustrations.get(exerciseNameKey(name));
  if (!sketch) return "";
  if (
    exerciseNameKey(name) === exerciseNameKey("First main lift · 2 light sets")
  ) {
    if (template === "A")
      sketch = [
        [gobletStart, squat(true)],
        ["Light squat sets", "Rehearse the movement"],
      ];
    if (template === "B")
      sketch = [
        [weightStand, hingeDown],
        ["Light RDL sets", "Rehearse the movement"],
      ];
  }
  const [poses, labels] = sketch;
  const description = `${name}: ${labels[0]}, then ${labels[1]}.`;
  return `<svg class="exercise-illustration" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 142" width="300" height="142" role="img" aria-label="${escape(description)}"><title>${escape(description)}</title>${poses.map((drawing, index) => `<g transform="translate(${index ? 166 : 10} 5)">${line("M1 107H123", "movement-ground")}${drawing}<text x="62" y="130" text-anchor="middle">${escape(labels[index])}</text></g>`).join("")}${line("M141 58H157M152 53L157 58L152 63", "movement-arrow")}</svg>`;
}
