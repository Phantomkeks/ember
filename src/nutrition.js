// "Nutrition, sleep & review" card on the Plan page: short rules that are easy to
// remember, for building muscle while trimming a little belly fat. Static content, so
// it is plain markup with no user data in it.

const list = (items) =>
  '<ul class="nutrition-list">' +
  items.map((item) => "<li>" + item + "</li>").join("") +
  "</ul>";

const topic = (title, body) =>
  '<details class="nutrition-topic"><summary>' +
  title +
  "</summary><div>" +
  body +
  "</div></details>";

// [food, kcal, protein g, fat g] per 100 g
const FOODS = [
  [
    "Fridge & dairy",
    [
      ["Low-fat quark (Magerquark)", "67", "12", "0.3"],
      ["Skyr, plain", "65", "11", "0.2"],
      ["Cottage cheese, light", "65–75", "12–13", "1–2"],
      ["Harzer / Handkäse", "125", "30", "0.5"],
      ["Greek yoghurt 0–0.2 %", "57", "10", "0.2"],
      ["Egg whites", "48", "11", "0.1"],
    ],
  ],
  [
    "Meat & fish",
    [
      ["Chicken breast", "110", "23", "1.5"],
      ["Turkey breast", "105", "24", "1"],
      ["Beef tartare, max. 5 % fat", "120", "21", "4"],
      ["Tuna in its own juice", "110", "25", "1"],
      ["Prawns", "85", "18", "1"],
      ["Cod, pollock (frozen or fresh)", "75–85", "17–19", "0.5–1"],
    ],
  ],
  [
    "Plant-based",
    [
      ["Seitan", "120–140", "24–28", "1–2"],
      ["Soy mince, dry", "330", "50", "1.5"],
      ["Firm or smoked tofu*", "120–150", "12–16", "6–8"],
      ["Edamame, shelled*", "120", "11", "5"],
    ],
  ],
  [
    "On the go",
    [
      ["Chicken or turkey slices", "100", "21", "1–2"],
      ["Bresaola, lean ham", "110–130", "20–24", "2–3"],
      ["Beef jerky / biltong, low sugar", "250–300", "45–50", "3–5"],
    ],
  ],
];

const foodTable = () =>
  FOODS.map(
    ([group, foods]) =>
      '<p class="micro-label nutrition-group">' +
      group +
      '</p><div class="nutrition-table"><div><strong>Per 100 g</strong><strong>kcal</strong><strong>Protein</strong><strong>Fat</strong></div>' +
      foods
        .map(
          ([food, kcal, protein, fat]) =>
            `<div><span>${food}</span><span>${kcal}</span><span>${protein} g</span><span>${fat} g</span></div>`,
        )
        .join("") +
      "</div>",
  ).join("");

export function nutritionSection() {
  return (
    '<details class="panel reference-card nutrition-card"><summary>Nutrition, sleep & review</summary><div>' +
    "<h3>Daily basics</h3>" +
    list([
      "<strong>Protein:</strong> 1.6–2.2 g per kg body weight a day, spread over 3–4 meals with about 0.4 g/kg each.",
      "<strong>Calories:</strong> eat enough to train well. For muscle with a little less belly fat, stay around maintenance to +200 kcal a day; a modest surplus helps more if you are already lean.",
      "<strong>Check monthly:</strong> weight, waist and the same photos. Weight slowly up with a steady waist is muscle; a growing waist means trim a little.",
      "<strong>Plate rule:</strong> a palm of protein, a fist of vegetables, a cupped hand of carbs, a thumb of fat.",
      "<strong>Creatine:</strong> 3–5 g every day, any time.",
      "<strong>Sleep & water:</strong> 7–9 hours of sleep; drink enough that your urine stays pale.",
    ]) +
    topic(
      "The 10:1 protein rule & shopping list",
      "<p><strong>Calories ÷ 10 ≤ protein.</strong> Divide the kcal per 100 g by 10. If the product has at least that many grams of protein, it is a very good protein source: 10 g protein per 100 kcal.</p>" +
        list([
          "<strong>Good compromise:</strong> 7–8 g protein per 100 kcal, e.g. some cottage cheese.",
          "<strong>Fat check:</strong> under 3 g fat per 100 g is low fat; up to 5 g is fine for every day.",
          "<strong>Protein trap:</strong> bars and puddings with 200 kcal and 15 g protein are sweets with extra protein.",
          "<strong>Exceptions:</strong> tofu, lentils, nuts and salmon miss the rule because of healthy fats or carbs, and that is fine. The rule is for comparing dairy, meat and processed foods.",
        ]) +
        foodTable() +
        '<p class="helper">* Just under the rule, but good plant sources. Frozen fish, quark, skyr and chicken breast also give the most protein for your money.</p>',
    ) +
    topic(
      "Protein bowl",
      list([
        "<strong>Base:</strong> low-fat quark + high-protein milk + 30 g protein powder (about 55–65 g protein).",
        "<strong>Crunch:</strong> 40 g rolled oats. To switch from muesli, start with 20 g muesli + 20 g oats.",
        "<strong>Nuts:</strong> 1 tablespoon (10–15 g). Skip them on muesli days; muesli already has nuts and dried fruit.",
        "<strong>Fruit:</strong> 5–8 g freeze-dried strawberries or raspberries, added just before eating so they stay crunchy. Buy “freeze-dried” with 100 % fruit and no added sugar.",
        "<strong>In a hurry:</strong> quark + protein powder + a spoon of muesli on top.",
      ]),
    ) +
    topic(
      "Saving calories when cooking",
      list([
        "<strong>Measure oil:</strong> 1 tablespoon is about 90 kcal. Use a teaspoon, a spray or a non-stick pan.",
        "<strong>Creamy without cream:</strong> stir skyr, quark or light cream cheese into sauces off the heat.",
        "<strong>More volume:</strong> bulk up pasta, rice and curries with vegetables and keep the carbs to a weighed portion (e.g. 70–80 g dry).",
        "<strong>Lean mince:</strong> 5 % fat beef or turkey, and drain the fat after browning.",
        "<strong>Flavour, not fat:</strong> spices, herbs, garlic, stock, lemon and mustard instead of butter.",
        "<strong>Strong cheese, less of it:</strong> a little parmesan instead of a lot of mild cheese.",
        "<strong>Oven or air fryer</strong> instead of deep or pan frying.",
      ]),
    ) +
    topic(
      "Saving calories across the week",
      list([
        "<strong>Weekdays:</strong> keep the basics lean (protein bowl, then lean protein + vegetables + a measured carb portion).",
        "<strong>Drinks:</strong> water, coffee, tea and zero drinks. Juice, lattes and soft drinks add up fastest.",
        "<strong>Snacks:</strong> skyr, quark or jerky instead of bars and handfuls of nuts (a handful is about 180 kcal).",
        "<strong>Plan 1–2 treats:</strong> e.g. dinner out on Friday and a dessert on Sunday. One free meal, not a free weekend.",
        "<strong>Alcohol:</strong> keep it to one evening a week; it also hurts sleep and recovery.",
      ]),
    ) +
    topic(
      "Review your progress",
      list([
        "<strong>Track:</strong> strength reps, load, rest and RIR; for cardio, timing, pace and effort.",
        "<strong>After 4–6 weeks</strong> at a stable workload: keep the plan if progress and recovery are good.",
        "<strong>If one area stalls:</strong> check technique, effort, rest, nutrition and the available weight steps before adding sets.",
        "<strong>A fourth strength day</strong> can come later if a different schedule suits you. Spread the weekly work over it first; there is no need for another full A/B session.",
      ]),
    ) +
    "</div></details>"
  );
}
