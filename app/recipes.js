// Linguini Cookbook — all recipe data (this file is the single source of truth).
// m = [kcal, protein g, carbs g, fat g, fiber g]
// Each recipe: fixed ingredients, swap slots (pick one), add-ons (toggle), and a
// steps() function that writes the final steps from what is selected.
(function () {
  'use strict';

  const add = (t) => ({ t, add: true });            // a step that exists because of a choice
  const chg = (c, t) => (c ? add(t) : t);           // a step whose wording changed because of a choice
  const join = (xs) => {
    xs = xs.filter(Boolean);
    return xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ', and ' + xs[xs.length - 1];
  };
  const FR = { 0: '', 0.25: '¼', 0.333: '⅓', 0.5: '½', 0.75: '¾' };
  const cups = (x) => {
    const w = Math.floor(x + 1e-6), f = +(x - w).toFixed(3);
    return (w || '') + (FR[f] ?? '') + (x > 1 ? ' cups' : ' cup');
  };

  // ---- shared safety text -------------------------------------------------
  const BEAN = '**Home-cooked beans or peas** must already be **boiled until soft** (Guides → Beans at home). This recipe only warms or crisps them. It does **not** cook soaked raw beans.';
  const KIDNEY = '**Kidney beans:** they must have had a **10-minute full rolling boil** before simmering. Even 4–5 undercooked kidney beans can make you very sick.';
  const BROC_RC = '**Frozen broccoli** is only blanched, not cooked. It goes in the **steamer basket at Start** so it cooks for the whole cycle. Stirring it in at the end does not cook it.';
  const BROC_AF = '**Frozen broccoli** is only blanched, not cooked. Air fry it from frozen until steaming hot with a fork-tender stem.';
  const FROZEN_AF = '**Frozen vegetables** are only blanched, not cooked. Air fry from frozen until steaming hot with a fork-tender stem.';
  const CUKE = '**Cucumber is eaten raw.** Wash it under running water before you cut it. Refrigerate cut cucumber and eat within 2–3 days.';
  const CHIA = '**Chia:** always stir it into something wet. Never eat it dry by the spoonful.';
  const LEFTOVER = '**Leftovers:** refrigerate within 2 hours, eat within 3–4 days, reheat until steaming hot.';
  const THYROID = '**Thyroid medicine:** soy can reduce how well levothyroxine is absorbed. Take it at least 4 hours apart from soy, and tell your doctor you eat soy regularly.';
  const SOY_ALLERGY = '**Soy allergy:** skip soy if you react to it.';
  const CHICKEN_165 = '**Chicken must reach 165°F** in the biggest cube. Color is not a reliable test.';
  const CHICKEN_THAW = '**Do not use frozen chicken.** Thaw it in the fridge first. Frozen chunks may stay raw in the middle.';

  // ---- shared ingredients -------------------------------------------------
  const HEMP = { id: 'hemp', label: 'Hemp seeds', word: 'hemp seeds', name: 'Hemp seeds', amt: '1 tbsp', m: [55, 3, 1, 5, 0.4] };
  const PUMPKIN1 = { id: 'pumpkin', label: 'Pumpkin seeds', word: 'pumpkin seeds', name: 'Pumpkin seeds', amt: '1 tbsp [~9 g]', m: [50, 2.7, 1, 4, 0.4], note: 'Crunchier.' };
  const BROCCOLI = { name: 'Frozen broccoli', amt: '1 cup [~90 g] frozen', m: [25, 2.5, 5, 0.3, 2.7] };
  const SPINACH = { name: 'Baby spinach', amt: '1 handful [~30 g]', m: [7, 1, 1, 0, 0.7] };
  const CHIA_I = { name: 'Chia seeds', amt: '1 tbsp', m: [58, 2, 5, 3.7, 4] };
  const OIL = { name: 'Oil', amt: '1 tsp', m: [40, 0, 0, 4.5, 0] };
  const BREAST = { id: 'breast', label: 'Breast', word: 'chicken breast', name: 'Chicken breast (raw)', amt: '5 oz [~140 g]', m: [165, 31, 0, 3.5, 0], warn: [CHICKEN_165, CHICKEN_THAW] };
  const THIGH = { id: 'thigh', label: 'Thighs', word: 'chicken thighs', name: 'Chicken thighs, boneless skinless (raw)', amt: '5 oz [~140 g]', m: [170, 28, 0, 5.5, 0], note: 'Same time. Juicier. Still check 165°F.', warn: [CHICKEN_165, CHICKEN_THAW] };
  const HALF = {
    chickpea: { id: 'chickpea', label: 'Chickpeas', word: 'chickpeas', name: 'Cooked chickpeas', amt: '½ cup [~82 g] cooked', m: [115, 6, 19, 2, 5], bean: true, warn: [BEAN] },
    black: { id: 'black', label: 'Black beans', word: 'black beans', name: 'Cooked black beans', amt: '½ cup [~86 g] cooked', m: [110, 7, 20, 0.5, 7.5], bean: true, warn: [BEAN], note: 'Good with cumin and lemon.' },
    kidney: { id: 'kidney', label: 'Kidney beans', word: 'kidney beans', name: 'Cooked kidney beans', amt: '½ cup [~88 g] cooked', m: [112, 7.7, 20, 0.4, 5.7], bean: true, kidney: true, warn: [BEAN, KIDNEY], note: 'Must have had the 10-minute rolling boil.' },
    white: { id: 'white', label: 'White beans', word: 'cannellini (white) beans', name: 'Cooked cannellini / white beans', amt: '½ cup [~90 g] cooked', m: [125, 8.7, 22.5, 0.3, 5.7], bean: true, warn: [BEAN], note: 'Mild. Good with lemon and pepper.' },
    peas: { id: 'peas', label: 'Dried peas', word: 'whole dried peas (matar)', name: 'Cooked whole dried peas (matar)', amt: '½ cup [~98 g] cooked', m: [116, 8, 21, 0.4, 8], bean: true, warn: [BEAN], note: 'Highest fiber. Classic with chaat masala.' },
  };

  // ======================================================================
  const RECIPES = [
    // ------------------------------------------------------------------ 1
    {
      id: 'quinoa', num: 1, emoji: '🍲', color: '#e8962a', ink: '#2e2118', tried: true,
      short: 'Quinoa Dal', title: 'Quinoa, Dal & Chicken Bowl', method: 'Rice cooker',
      time: () => '40 min',
      fixed: [
        { name: 'Quinoa (dry)', amt: '⅓ cup [~57 g]', m: [210, 8, 37, 3.5, 4] },
        { name: 'Greek yogurt (marinade)', amt: '2 tbsp', m: [25, 3.5, 1.5, 0.7, 0] },
        { name: 'Ghee', amt: '1 tsp', m: [45, 0, 0, 5, 0] },
        { name: 'Greek yogurt (topping)', amt: '2 tbsp', m: [25, 3.5, 1.5, 0.7, 0] },
      ],
      slots: [
        { key: 'dal', label: 'Dal', emoji: '🫘', options: [
          { id: 'masoor', label: 'Red lentils', word: 'split red lentils (masoor)', name: 'Split red lentils (masoor), dry', amt: '⅓ cup [~64 g]', m: [225, 16, 38, 1, 7], dry: true, note: 'Cooks into a soft, creamy dal.' },
          { id: 'moong', label: 'Moong dal', word: 'split yellow moong dal', name: 'Split yellow moong dal, dry', amt: '⅓ cup [~64 g]', m: [222, 15.5, 38, 0.8, 5.5], dry: true, note: 'Same cook time. Mild, easy to digest.' },
          { id: 'urad', label: 'White urad', word: 'split washed urad dal (dhuli)', name: 'Split washed urad dal (dhuli), dry', amt: '⅓ cup [~64 g]', m: [218, 16, 38, 1, 6.5], dry: true, note: 'Same cook time. Creamier.' },
          { id: 'black', label: 'Black beans', word: 'black beans', name: 'Cooked black beans', amt: '1 cup [~175 g] cooked', m: [227, 15, 41, 1, 15], bean: true, warn: [BEAN], note: 'Already cooked, so less water.' },
          { id: 'kidney', label: 'Kidney beans', word: 'kidney beans', name: 'Cooked kidney beans', amt: '1 cup [~175 g] cooked', m: [225, 15, 40, 1, 11], bean: true, kidney: true, warn: [BEAN, KIDNEY], note: 'Must have had the 10-minute rolling boil.' },
          { id: 'chickpea', label: 'Chickpeas', word: 'chickpeas', name: 'Cooked chickpeas', amt: '1 cup [~165 g] cooked', m: [269, 14.5, 45, 4, 12.5], bean: true, warn: [BEAN], note: 'Already cooked, so less water.' },
          { id: 'peas', label: 'Dried peas', word: 'whole dried peas (matar)', name: 'Cooked whole dried peas (matar)', amt: '1 cup [~195 g] cooked', m: [231, 16, 41, 1, 16], bean: true, warn: [BEAN], note: 'Highest-fiber swap.' },
        ] },
        { key: 'protein', label: 'Chicken', emoji: '🍗', options: [BREAST, THIGH] },
        { key: 'seeds', label: 'Seeds', emoji: '🌱', options: [HEMP, PUMPKIN1] },
      ],
      addons: [
        { id: 'spinach', label: 'Spinach', emoji: '🥬', on: true, ...SPINACH },
        { id: 'broccoli', label: 'Broccoli', emoji: '🥦', ...BROCCOLI, warn: [BROC_RC] },
        { id: 'peas', label: 'Frozen peas', emoji: '🟢', name: 'Frozen green peas', amt: '½ cup [~70 g] frozen', m: [55, 4, 10, 0.3, 3.5], warn: ['**Frozen peas** go in at Start so they cook for the whole cycle. Stirring them in at the end does not cook them.'] },
        { id: 'beans', label: 'Extra beans', emoji: '🫘', name: 'Cooked black beans or chickpeas', amt: '½ cup [~85 g] cooked', m: [110, 7, 20, 0.5, 7.5], bean: true, warn: [BEAN] },
        { id: 'flax', label: 'Flaxseed', emoji: '🌾', name: 'Ground flaxseed', amt: '1 tbsp', m: [37, 1, 2, 3, 2] },
      ],
      steps: ({ o, a }) => {
        const d = o.dal, dry = !!d.dry;
        return [
          `Cut the ${o.protein.word} into **1-inch cubes**. Mix with the marinade: 2 tbsp Greek yogurt, salt, ¼ tsp turmeric, ¼ tsp cumin. Leave it in the fridge for 15 minutes to overnight.`,
          chg(!dry || d.id !== 'masoor', dry ? `Rinse **⅓ cup quinoa** and **⅓ cup ${d.word}**. Pick out any small stones.` : 'Rinse **⅓ cup quinoa**.'),
          chg(!dry, `Put the quinoa${dry ? ' and dal' : ''}, **${dry ? '1⅓ cups [~315 ml]' : '1 cup [~240 ml]'} water or low-sodium broth**, and a pinch of salt in the rice cooker.${dry ? '' : ' Less liquid than usual, because the beans are already cooked.'}`),
          a.peas && add('Scatter **½ cup frozen peas** on top now, so they cook for the whole cycle.'),
          'Place the chicken right on top. Do not stir it to the bottom.',
          !dry && add(`Lay **1 cup cooked ${d.word}** on top with the chicken. They must already be boiled until soft.`),
          a.broccoli && add('Put **1 cup frozen broccoli** in the steamer basket (or on top next to the chicken), straight from frozen.'),
          'Close the lid, press **Start**, and walk away. Keep the lid closed. Opening it lets heat out and makes the cycle longer.',
          '**If it has not switched to Warm by 30 minutes, switch it to Warm yourself.** Waiting longer only burns the bottom.',
          `**Let it sit with the lid closed for 10 minutes.** The grains soak up the remaining liquid.${dry ? ' A little liquid left is normal, because the dal cooks soft and creamy.' : ''}`,
          'Check the biggest chicken cube with a thermometer. It must read **165°F**. If it reads lower, close the lid and run another cycle.',
          a.broccoli && add('Check the broccoli: steaming hot, and a fork slides easily into the thickest stem.'),
          a.beans && add('Microwave **½ cup cooked black beans or chickpeas** for about 1 minute until steaming.'),
          chg(!a.spinach || a.flax || a.beans || o.seeds.id !== 'hemp', `Stir in ${join([a.spinach && '1 big handful baby spinach (the heat wilts it)', a.beans && 'the hot beans', '1 tsp ghee', '2 tbsp Greek yogurt', `1 tbsp ${o.seeds.word}`, a.flax && '1 tbsp ground flaxseed'])}.`),
        ];
      },
      safety: [
        '**Rinse the quinoa.** Its natural coating (saponin) tastes bitter and can upset your stomach.',
        '**Rinse the lentils** and pick out any small stones.',
        '**Keep cubes 1 inch or smaller** so they cook through in one cycle.',
        LEFTOVER,
      ],
      avoid: [
        ['Chana dal', 'Too hard. Still crunchy when the cooker switches off.'],
        ['Toor / arhar dal', 'Needs longer than one cycle.'],
        ['Whole black urad (kali dal) or rajma-style whole dals', 'Need hours of soaking and long cooking.'],
        ['Whole green or brown lentils', 'Stay firm in one cycle.'],
        ['Soaked but unboiled kidney beans, chickpeas, peas, or soybeans', 'Will not cook through. **Undercooked kidney beans are toxic.**'],
        ['Brown rice instead of quinoa', 'Takes much longer than the dal and chicken.'],
        ['Frozen broccoli or peas stirred in at the end', 'The leftover heat does not cook them. Put them in at Start.'],
      ],
    },

    // ------------------------------------------------------------------ 2
    {
      id: 'buckwheat', num: 2, emoji: '🥣', color: '#a8673a', ink: '#ffffff', tried: true,
      short: 'Buckwheat', title: 'Buckwheat (Phapar) Power Porridge', method: 'Rice cooker',
      time: () => '40 min',
      fixed: [
        { name: 'Buckwheat groats (dry)', amt: '½ cup [~85 g]', m: [292, 11, 61, 3, 8.5] },
      ],
      slots: [
        { key: 'dal', label: 'Cook-in dal', emoji: '🫘', options: [
          { id: 'none', label: 'No dal', note: 'Just buckwheat. 1 cup water.' },
          { id: 'masoor25', label: '¼ cup red lentils', word: 'split red lentils', name: 'Split red lentils (masoor), dry', amt: '¼ cup [~48 g]', m: [172, 12, 30, 1, 5], cups: 0.25, note: 'Creamier. Needs ½ cup extra water.' },
          { id: 'masoor50', label: '½ cup red lentils', word: 'split red lentils', name: 'Split red lentils (masoor), dry', amt: '½ cup [~96 g]', m: [344, 24, 60, 2, 10], cups: 0.5, note: 'Big protein boost. Needs 1 cup extra water.' },
          { id: 'moong25', label: '¼ cup moong dal', word: 'split yellow moong dal', name: 'Split yellow moong dal, dry', amt: '¼ cup [~48 g]', m: [167, 11.5, 29, 0.6, 4], cups: 0.25, note: 'Mild. Needs ½ cup extra water.' },
          { id: 'moong50', label: '½ cup moong dal', word: 'split yellow moong dal', name: 'Split yellow moong dal, dry', amt: '½ cup [~96 g]', m: [334, 23, 58, 1.2, 8], cups: 0.5, note: 'Needs 1 cup extra water.' },
        ] },
        { key: 'spread', label: 'Creamy', emoji: '🥜', options: [
          { id: 'pb', label: 'Peanut butter', word: 'peanut butter', name: 'Peanut butter', amt: '1 tbsp', m: [95, 3.5, 3.5, 8, 1] },
          { id: 'tahini', label: 'Tahini', word: 'tahini', name: 'Tahini', amt: '1 tbsp [~15 g]', m: [89, 2.5, 3.5, 8, 1.4], note: 'Nuttier, a little bitter.' },
        ] },
        { key: 'protein', label: 'Protein', emoji: '🥚', options: [
          { id: 'eggs', label: '2 boiled eggs', word: '2 pre-boiled eggs, halved', name: 'Hard-boiled eggs', amt: '2 large', m: [143, 12.5, 0.7, 9.5, 0], warn: ['**Pre-boiled eggs:** keep them in the fridge in their shells and eat within 7 days. Peeled: within 2 days.'] },
          { id: 'chicken', label: 'Rotisserie chicken', word: '3 oz rotisserie chicken (skin off)', name: 'Rotisserie chicken, skinless', amt: '3 oz [~85 g]', m: [140, 26, 0, 3, 0], note: 'Much more protein.', warn: ['**Rotisserie chicken:** refrigerate within 2 hours of buying. Eat within 3–4 days.'] },
        ] },
        { key: 'seeds', label: 'Seeds', emoji: '🌱', options: [HEMP, PUMPKIN1] },
      ],
      addons: [
        { id: 'broccoli', label: 'Broccoli', emoji: '🥦', ...BROCCOLI, warn: [BROC_RC] },
        { id: 'chickpea', label: 'Chickpeas', emoji: '🫘', name: 'Cooked chickpeas, white beans, or dried peas', amt: '½ cup [~82–98 g] cooked', m: [115, 6, 19, 2, 5], bean: true, warn: [BEAN] },
        { id: 'black', label: 'Black/kidney beans', emoji: '🫘', name: 'Cooked black or kidney beans', amt: '½ cup [~86 g] cooked', m: [110, 7, 20, 0.5, 7.5], bean: true, kidney: true, warn: [BEAN, KIDNEY] },
        { id: 'leftdal', label: 'Leftover dal', emoji: '🍛', name: 'Leftover cooked dal (Recipe 1)', amt: '½ cup [~100 g]', m: [114, 9, 20, 0.4, 7.8], warn: ['**Leftover dal:** use it within 3–4 days and reheat until steaming hot.'] },
        { id: 'spinach', label: 'Spinach', emoji: '🥬', ...SPINACH },
        { id: 'chia', label: 'Chia', emoji: '⚫', ...CHIA_I, warn: [CHIA] },
      ],
      steps: ({ o, a }) => {
        const d = o.dal, dal = !!d.cups;
        const water = 1 + (d.cups || 0) * 2;
        const warm = [a.chickpea && '½ cup cooked chickpeas (or white beans / peas)', a.black && '½ cup cooked black or kidney beans', a.leftdal && '½ cup leftover dal'].filter(Boolean);
        return [
          chg(dal, dal ? `Rinse **½ cup buckwheat groats** and **${d.amt.split(' [')[0]} ${d.word}**. Pick out any small stones or hulls.` : 'Rinse **½ cup buckwheat groats**. Pick out any small stones or hulls.'),
          chg(dal, `Put the buckwheat${dal ? ' and dal' : ''}, **${cups(water)} water or low-sodium broth**, and ¼ tsp salt in the rice cooker.${dal ? ` That is 1 cup for the buckwheat plus ${cups(d.cups * 2)} for the dal (dry dal soaks up about twice its volume).` : ''}`),
          a.broccoli && add('Put **1 cup frozen broccoli** in the steamer basket, straight from frozen.'),
          'Close the lid and press **Start**. Keep the lid closed.',
          chg(dal, `**If it has not switched to Warm by 30 minutes, switch it to Warm yourself.**${dal ? ' Dal can catch on the bottom, so do not wait longer.' : ' Without dal it usually switches by itself in 15–20 minutes.'}`),
          chg(dal, `**Let it sit with the lid closed for 10 minutes.**${dal ? ' The dal should mash easily against the side of the pot. A little liquid left is fine.' : ''}`),
          a.broccoli && add('Check the broccoli: steaming hot, and a fork slides easily into the thickest stem.'),
          warm.length && add(`Microwave ${join(warm)} for about 1 minute until steaming, then stir in.`),
          chg(o.spread.id !== 'pb' || a.spinach || a.chia, `Stir in **1 tbsp ${o.spread.word}** until creamy.${a.spinach ? ' Stir in a handful of baby spinach so it wilts.' : ''}${a.chia ? ' Stir in 1 tbsp chia seeds and let it sit 2 minutes.' : ''}`),
          chg(o.protein.id !== 'eggs' || o.seeds.id !== 'hemp', `Top with 1 tbsp ${o.seeds.word}, black pepper, and ${o.protein.word}.`),
        ];
      },
      safety: [
        '**Rinse the buckwheat** and pick out any small stones or hulls.',
        '**Buckwheat allergy** is rare but can be serious. If your mouth itches or your throat feels tight, stop eating.',
        LEFTOVER,
      ],
      avoid: [
        ['Chana dal, toor dal, whole urad', 'Still hard when the buckwheat is done.'],
        ['Whole green or brown lentils', 'Stay firm.'],
        ['Soaked but unboiled beans or peas', 'Will not cook through. **Undercooked kidney beans are toxic.**'],
        ['Frozen broccoli stirred in at the end', 'The porridge heat does not cook it. Use the steamer basket.'],
        ['Buckwheat flour', 'Turns into glue, not porridge.'],
      ],
    },

    // ------------------------------------------------------------------ 3
    {
      id: 'yogurt', num: 3, emoji: '🥗', color: '#3e8754', ink: '#ffffff', tried: true,
      short: 'Yogurt Bowl', title: 'Zero-Cook Yogurt & Chickpea Bowl', method: 'No cooking',
      time: ({ o }) => (o.veg.id === 'broccoli' ? '5 min + chilled broccoli' : '5 min'),
      fixed: [
        { name: 'Greek yogurt, 2%', amt: '1 cup [~245 g]', m: [180, 24, 9, 5, 0] },
        { ...CHIA_I },
        { name: 'Lemon, chaat masala, salt', amt: 'to taste', m: [0, 0, 0, 0, 0] },
      ],
      slots: [
        { key: 'beans', label: 'Beans', emoji: '🫘', options: [
          HALF.chickpea, HALF.black, HALF.kidney, HALF.white, HALF.peas,
          { id: 'dal', label: 'Leftover dal', word: 'leftover cooked dal from Recipe 1', name: 'Leftover cooked dal (Recipe 1)', amt: '½ cup [~100 g]', m: [114, 9, 20, 0.4, 7.8], warn: ['**Leftover dal cold:** safe only if it went in the fridge within 2 hours of cooking. Eat within 3–4 days.'] },
          { id: 'soy', label: 'Crispy soybeans', word: 'crispy soybeans from Recipe 4', name: 'Crispy air-fried soybeans', amt: '¼ cup [~25 g] roasted', m: [112, 10, 8, 5.4, 2], note: 'Crunch and protein.', warn: ['**Soybeans:** only use ones that passed the bite test in Recipe 4 (crunchy all the way through).', THYROID, SOY_ALLERGY] },
        ] },
        { key: 'veg', label: 'Veg', emoji: '🥒', options: [
          { id: 'cucumber', label: 'Cucumber', word: 'diced cucumber', name: 'Cucumber', amt: '~100 g', m: [15, 0.7, 3.6, 0.1, 0.5], warn: [CUKE] },
          { id: 'broccoli', label: 'Broccoli (chilled)', word: 'the chilled broccoli', name: 'Frozen broccoli, cooked and chilled', amt: '1 cup [~90 g] frozen', m: [25, 2.5, 5, 0.3, 2.7], note: 'Microwave, then chill.', warn: ['**Broccoli:** cook it first (microwave), then chill. Never put frozen broccoli straight from the bag into this cold bowl.'] },
          { id: 'tomato', label: 'Tomato & onion', word: 'diced tomato and red onion', name: 'Tomato & red onion', amt: '½ tomato [~60 g] + [~20 g] onion', m: [19, 0.7, 4.3, 0.1, 1], warn: ['**Tomato and onion are eaten raw.** Wash them before you cut.'] },
        ] },
        { key: 'crunch', label: 'Crunch', emoji: '🥜', options: [
          { id: 'peanuts', label: 'Peanuts', word: 'roasted peanuts', name: 'Roasted peanuts', amt: '2 tbsp [~18 g]', m: [105, 4.3, 3, 9, 1.5] },
          { id: 'pumpkin', label: 'Pumpkin seeds', word: 'pumpkin seeds', name: 'Pumpkin seeds', amt: '2 tbsp [~18 g]', m: [100, 5.3, 2, 8.5, 1], note: 'Peanut-free.' },
        ] },
      ],
      addons: [
        { id: 'extra', label: 'Extra beans', emoji: '🫘', name: 'Extra cooked chickpeas or black beans', amt: '½ cup [~82 g] cooked', m: [115, 6, 19, 2, 5], bean: true, warn: [BEAN] },
      ],
      steps: ({ o, a }) => {
        const b = o.beans, v = o.veg;
        return [
          v.id === 'broccoli' && add('**Ahead of time:** microwave 1 cup frozen broccoli with 2 tbsp water, loosely covered, for 3–4 minutes. Stir halfway. Check it is steaming hot everywhere, then cool it and put it in the fridge within 2 hours.'),
          v.id === 'cucumber' && 'Wash the cucumber under running water, then dice about 100 g.',
          v.id === 'tomato' && add('Wash, then dice ½ tomato and a little red onion.'),
          'Scoop **1 cup Greek yogurt** into a bowl. Stir in **1 tbsp chia seeds** so they get wet.',
          chg(b.id !== 'chickpea', `Add **${b.amt.split(' [')[0]} ${b.word}** on top.${b.bean ? ' Use beans that were boiled until soft and refrigerated within 2 hours of cooking.' : ''}`),
          a.extra && add('Add another **½ cup cooked chickpeas or black beans**.'),
          chg(v.id !== 'cucumber' || o.crunch.id !== 'peanuts', `Top with ${v.word}, 2 tbsp ${o.crunch.word}, a pinch of chaat masala, salt, and a squeeze of lemon.`),
        ];
      },
      safety: [
        '**This bowl has no cooking step, so everything must be safe cold.** Home-cooked beans must be boiled until soft, in the fridge within 2 hours of cooking, and eaten within 3–4 days. Not sure how old they are? Throw them out.',
        '**Never use soaked-but-unboiled beans or peas here.**',
        '**Cans:** do not use cans that bulge, leak, spurt when opened, or are badly dented on the seam. Rinse canned beans (removes about a third of the salt).',
        '**Opened cans:** move leftovers to a covered container in the fridge. Eat within 3–4 days.',
        '**Yogurt:** keep it cold and check the date. Do not leave the bowl out more than 2 hours.',
        CHIA,
      ],
      avoid: [
        ['Soaked but uncooked dry beans or lentils', 'No cooking step. **Raw beans are not safe to eat.**'],
        ['Frozen broccoli, peas, or edamame straight from the bag', 'Blanched, not cooked. Cook them first, then chill.'],
        ['Raw sprouts (moong, alfalfa)', 'A known source of food poisoning. Steam them first.'],
      ],
    },

    // ------------------------------------------------------------------ 4
    {
      id: 'soy', num: 4, emoji: '🫘', color: '#e0533c', ink: '#ffffff', tried: false,
      short: 'Soy Chaat', title: 'Crispy Air-Fried Soybean Chaat Bowl', method: 'Air fryer',
      time: ({ o }) => (o.base.soy ? '35 min + overnight soak' : '20 min'),
      fixed: [
        OIL,
        { name: 'Greek yogurt, 2%', amt: '½ cup [~120 g]', m: [88, 12, 4.5, 2.4, 0] },
        { name: 'Red onion', amt: '~20 g', m: [8, 0.2, 1.9, 0, 0.3] },
        { name: 'Tomato', amt: '~50 g', m: [9, 0.4, 2, 0.1, 0.6] },
      ],
      slots: [
        { key: 'base', label: 'Crunchy base', emoji: '🫘', options: [
          { id: 'yellow', label: 'Soybeans', word: 'soybeans', name: 'Soybeans (dry weight)', amt: '⅓ cup [~60 g] dry', m: [268, 22, 18, 12, 5.6], soy: true, warn: [
            '**Never eat raw or undercooked soybeans.** Raw soybeans contain trypsin inhibitors and lectins that cause nausea and cramps. The bite test (crunchy all the way through) is what proves they are cooked.',
            '**Not sure they are done?** Safer two-step method: steam the soaked beans in the rice cooker basket for 20 minutes, then air fry at 390°F for 12–15 minutes.',
            '**Soaking:** in a warm kitchen (above about 75°F), soak in the fridge. If they smell sour or look foamy after soaking, throw them out.',
            '**Storing extras:** cool fully before sealing in a jar, keep up to 1 week. Throw out any that go soft, smell off, or show mold.',
            THYROID, SOY_ALLERGY] },
          { id: 'blacksoy', label: 'Black soybeans', word: 'black soybeans', name: 'Black soybeans (dry weight)', amt: '⅓ cup [~60 g] dry', m: [268, 22, 18, 12, 5.6], soy: true, note: 'Same method, same bite test.', warn: [
            '**Never eat raw or undercooked soybeans.** Do the bite test: crunchy all the way through.',
            '**Soaking:** in a warm kitchen (above about 75°F), soak in the fridge. Sour or foamy after soaking? Throw them out.',
            THYROID, SOY_ALLERGY] },
          { id: 'chickpea', label: 'Chickpeas', word: 'chickpeas', name: 'Cooked chickpeas', amt: '1 cup [~165 g] cooked', m: [269, 14.5, 45, 4, 12.6], bean: true, note: 'Less protein, more fiber.', warn: [BEAN] },
          { id: 'peas', label: 'Dried peas', word: 'whole dried peas (matar)', name: 'Cooked whole dried peas (matar)', amt: '1 cup [~195 g] cooked', m: [231, 16, 41, 1, 15.6], bean: true, warn: [BEAN] },
          { id: 'edamame', label: 'Edamame', word: 'frozen shelled edamame', name: 'Frozen shelled edamame', amt: '1 cup [~150 g] frozen', m: [188, 18.4, 14, 8, 8], note: 'Softer, not crunchy.', warn: ['**Frozen edamame** is only blanched. Air fry until steaming hot all the way through.', THYROID, SOY_ALLERGY] },
        ] },
        { key: 'veg', label: 'Veg', emoji: '🥒', options: [
          { id: 'cucumber', label: 'Cucumber', name: 'Cucumber', amt: '½ cucumber [~150 g]', m: [23, 1, 5.4, 0.2, 0.8], warn: [CUKE] },
          { id: 'broccoli', label: 'Broccoli', name: 'Frozen broccoli', amt: '1 cup [~90 g] frozen', m: [25, 2.5, 5, 0.3, 2.7], note: 'Goes in the same basket.', warn: [BROC_AF] },
        ] },
      ],
      addons: [
        { id: 'chickpea', label: 'Chickpeas', emoji: '🫘', name: 'Cooked chickpeas (air fried in the same basket)', amt: '½ cup [~82 g] cooked', m: [115, 6, 19, 2, 5], bean: true, warn: [BEAN] },
        { id: 'chia', label: 'Chia', emoji: '⚫', ...CHIA_I, warn: [CHIA] },
      ],
      steps: ({ o, a }) => {
        const b = o.base, broc = o.veg.id === 'broccoli';
        const spice = 'Toss with 1 tsp oil, ½ tsp chaat masala, ¼ tsp smoked paprika or chili powder, and salt.';
        let fry;
        if (b.soy) {
          fry = [
            chg(b.id !== 'yellow', `Soak **⅓ cup dry ${b.word}** in plenty of water for 8–12 hours (overnight). They double in size.`),
            'Drain and pat the beans **very dry** with a towel.',
            spice,
            'Air fry at **375°F for 25–35 minutes**. Shake the basket every 8 minutes.',
            a.chickpea && add('With **15–20 minutes left**, add ½ cup cooked chickpeas (patted very dry) and shake together.'),
            broc && add('With **12–15 minutes left**, toss in 1 cup frozen broccoli (straight from frozen) and shake together.'),
            '**Bite-test before you eat.** Break a few soybeans in half. They must be crunchy and dry all the way through. Soft or chewy center? Cook 5 more minutes and test again.',
          ];
        } else if (b.id === 'edamame') {
          fry = [
            add(`Take **1 cup ${b.word}** straight from the freezer. ${spice}`),
            broc && add('Add 1 cup frozen broccoli to the same basket now.'),
            a.chickpea && add('Add ½ cup cooked chickpeas, patted very dry.'),
            add('Air fry at **400°F for 12–15 minutes**, shaking halfway.'),
            add('Check: steaming hot all the way through. Edamame stays soft, not crunchy.'),
          ];
        } else {
          fry = [
            add(`Pat **1 cup cooked ${b.word}** very dry with a towel. They must already be boiled until soft.`),
            add(spice + (a.chickpea ? ' Add the extra ½ cup chickpeas too.' : '')),
            add('Air fry at **400°F for 15–20 minutes**, shaking halfway.'),
            broc && add('After 5 minutes, add 1 cup frozen broccoli and shake together. It needs the last 12–15 minutes.'),
          ];
        }
        return [
          ...fry,
          broc && add('Check the broccoli: steaming hot with a fork-tender stem.'),
          chg(a.chia, `Spoon **½ cup Greek yogurt** into a bowl.${a.chia ? ' Stir in 1 tbsp chia seeds.' : ''}`),
          chg(broc, broc ? 'Wash, then dice a little red onion and tomato. Add to the bowl with the broccoli.' : 'Wash, then dice ½ cucumber, a little red onion, and tomato. Add to the bowl.'),
          `Top with the crispy ${b.word}, more chaat masala, and a squeeze of lemon.`,
        ];
      },
      safety: [
        '**Gas:** beans and soybeans are high in fiber. Start with a small portion if you do not eat them often.',
        '**Oil:** brush it on or use a pump mister. Aerosol sprays can damage the basket coating.',
      ],
      avoid: [
        ['Soaked but unboiled kidney beans (rajma)', 'Air frying does not reliably destroy their toxin. **They can make you very sick.**'],
        ['Soaked but unboiled chickpeas, peas, chana dal, or other dry beans', 'The outside crisps while the inside stays raw. Boil fully first.'],
        ['Frozen broccoli for only the last few minutes', 'Still icy inside. Give it the full 12–15 minutes.'],
      ],
    },

    // ------------------------------------------------------------------ 5
    {
      id: 'basket', num: 5, emoji: '🍗', color: '#1f8a8a', ink: '#ffffff', tried: false,
      short: 'Chicken Basket', title: 'Air-Fryer Chicken, Chickpea & Broccoli Basket', method: 'Air fryer',
      time: () => '25 min',
      fixed: [
        OIL,
        { name: 'Greek yogurt dip, 2%', amt: '½ cup [~120 g]', m: [88, 12, 4.5, 2.4, 0] },
      ],
      slots: [
        { key: 'protein', label: 'Protein', emoji: '🍗', options: [
          BREAST, THIGH,
          { id: 'tofu', label: 'Tofu', word: 'tofu', name: 'Extra-firm tofu, pressed', amt: '½ block [~200 g]', m: [240, 26, 4, 14, 2], note: 'No thermometer needed.', warn: [THYROID, SOY_ALLERGY] },
        ] },
        { key: 'veg', label: 'Veg', emoji: '🥦', options: [
          { id: 'broccoli', label: 'Broccoli', word: 'broccoli', ...BROCCOLI, warn: [BROC_AF] },
          { id: 'cauli', label: 'Cauliflower', word: 'cauliflower', name: 'Frozen cauliflower', amt: '1 cup [~90 g] frozen', m: [23, 1.8, 4.3, 0.3, 2], warn: [FROZEN_AF] },
          { id: 'gbeans', label: 'Green beans', word: 'green beans', name: 'Frozen green beans', amt: '1 cup [~90 g] frozen', m: [28, 1.6, 6, 0.2, 2.6], warn: [FROZEN_AF] },
          { id: 'sprouts', label: 'Brussels sprouts', word: 'Brussels sprouts', name: 'Frozen Brussels sprouts', amt: '1 cup [~90 g] frozen', m: [37, 3, 7, 0.4, 3.5], warn: [FROZEN_AF] },
        ] },
        { key: 'beans', label: 'Beans', emoji: '🫘', options: [HALF.chickpea, HALF.black, HALF.kidney, HALF.peas] },
      ],
      addons: [
        { id: 'moreveg', label: 'Extra broccoli', emoji: '🥦', name: 'Extra frozen broccoli', amt: '1 cup [~90 g] frozen', m: [25, 2.5, 5, 0.3, 2.7], warn: [BROC_AF] },
        { id: 'edamame', label: 'Edamame', emoji: '🫛', name: 'Frozen shelled edamame', amt: '½ cup [~75 g] frozen', m: [90, 8, 7, 4, 4], warn: ['**Frozen edamame** is only blanched. Cook until steaming hot.', THYROID, SOY_ALLERGY] },
      ],
      steps: ({ o, a }) => {
        const p = o.protein, tofu = p.id === 'tofu', v = o.veg, b = o.beans;
        const extra = a.moreveg || a.edamame;
        const what = join([tofu ? 'tofu' : 'chicken', `1 cup frozen ${v.word}`, a.moreveg && '1 more cup frozen broccoli', a.edamame && '½ cup frozen edamame', `the ${b.word}`]);
        return [
          tofu ? add('Press the tofu: wrap ½ block in a towel, put something heavy on it for 10 minutes, then cut into 1-inch cubes.')
            : chg(p.id !== 'breast', `Cut 5 oz ${p.word} into **1-inch cubes**, no bigger.`),
          chg(b.id !== 'chickpea', `Pat **½ cup cooked ${b.word}** very dry. They must already be boiled until soft.`),
          chg(tofu || v.id !== 'broccoli' || extra, `In a bowl, toss the ${what} with 1 tsp oil, ½ tsp cumin, ¼ tsp turmeric, ¼ tsp smoked paprika, and salt. Put the vegetables in straight from frozen.`),
          chg(extra, `Spread everything in the air fryer basket in **one layer**. Don't pile it up.${extra ? ' If it does not fit in one layer, cook in two batches.' : ''}`),
          chg(tofu, tofu ? 'Air fry at **400°F for 15 minutes**. Shake once halfway.' : 'Air fry at **400°F for 15–18 minutes**. Shake once halfway.'),
          !tofu && 'Check the biggest chicken cube with a thermometer. It must read **165°F**. Lower? Cook 3 more minutes and check again.',
          chg(v.id !== 'broccoli', `Check the ${v.word}: steaming hot with a fork-tender stem.`),
          chg(tofu, `In a **clean bowl**${tofu ? '' : ' (not the one that held raw chicken)'}, mix ½ cup Greek yogurt, lemon juice, and salt for the dip.`),
        ];
      },
      safety: [
        '**One layer and 1-inch pieces** help everything cook evenly.',
        '**Use two bowls.** Toss raw chicken in one bowl. Mix the dip in a clean bowl.',
        '**Oil:** brush it on or use a pump mister. Aerosol sprays can damage the basket coating, and flakes can come off into your food.',
      ],
      avoid: [
        ['Chicken pieces bigger than 1 inch, or whole breasts', 'The outside burns before the inside reaches 165°F.'],
        ['Soaked but unboiled beans or peas (any kind)', 'Will not cook through in 18 minutes. **Undercooked kidney beans are toxic.**'],
      ],
    },
  ];

  // ======================================================================
  // Guides: each has tabs; each tab is a small HTML string.
  const GUIDES = [
    {
      id: 'safety', emoji: '🛡️', title: 'General safety', tabs: [
        { title: 'Basics', html: `
<ul>
<li><strong>Get a food thermometer.</strong> Chicken is safe only at <strong>165°F (74°C)</strong> in the thickest piece. Color is not a reliable test.</li>
<li><strong>Raw chicken:</strong> do not rinse it (it sprays bacteria around the sink). Marinate in the fridge, never on the counter. Wash hands, board, and knife with hot soapy water after.</li>
<li><strong>Leftovers:</strong> into the fridge within <strong>2 hours</strong>, eaten within <strong>3–4 days</strong>. Do not leave grains or dal on the rice cooker's Warm setting for hours.</li>
<li><strong>Dry beans, peas, lentils:</strong> pick out stones, then rinse. <strong>Never eat raw or undercooked dry beans</strong>, kidney beans and soybeans especially.</li>
<li><strong>Frozen vegetables</strong> are not ready to eat from the bag. Always cook them until steaming hot.</li>
</ul>` },
        { title: 'Fiber & salt', html: `
<ul>
<li><strong>Add fiber slowly.</strong> A big jump at once can cause gas, bloating, or cramps. Add one fiber add-on at a time over 1–2 weeks.</li>
<li><strong>Drink more water</strong> as you add fiber: about 8–10 cups a day.</li>
<li><strong>Chia seeds:</strong> always mixed into something wet. Never dry by the spoonful, because they swell.</li>
<li><strong>Salt:</strong> chaat masala, broth, and canned beans all contain salt. Use low-sodium broth, rinse canned beans, and taste before adding more.</li>
</ul>` },
        { title: 'Health', html: `
<ul>
<li><strong>Allergies:</strong> these recipes use peanuts, sesame (tahini), soy, eggs, dairy, and buckwheat. Skip anything you react to.</li>
<li><strong>Kidney disease:</strong> check with a doctor before eating high-protein meals every day.</li>
<li><strong>Thyroid medicine:</strong> soy (soybeans, edamame, tofu) can reduce how well levothyroxine is absorbed. Take it at least 4 hours apart from soy.</li>
</ul>` },
      ],
    },
    {
      id: 'beans', emoji: '🫘', title: 'Beans at home', tabs: [
        { title: 'Step by step', html: `
<p class="lead">These recipes <strong>do not cook beans from dry</strong>. The rice cooker, air fryer, and cold bowl only warm or crisp beans that are <strong>already boiled and soft</strong>. Do this first.</p>
<ol>
<li><strong>Sort and rinse.</strong> Pick out stones, shriveled beans, and dirt.</li>
<li><strong>Soak 8–12 hours</strong> in 3× as much water. In a warm kitchen (above about 75°F), soak in the fridge.</li>
<li><strong>Throw away the soak water</strong> and rinse. This also helps reduce gas.</li>
<li><strong>Boil in fresh water,</strong> 2 inches above the beans. Bring to a <strong>full rolling boil</strong> (big bubbles across the whole surface).</li>
<li><strong>Kidney-type beans: keep the rolling boil at least 10 minutes</strong> before turning the heat down.</li>
<li><strong>Simmer until soft.</strong> Skim off foam (harmless).</li>
<li><strong>Squash test:</strong> soft all the way through, no chalky or hard center. Any firm? Keep cooking.</li>
</ol>` },
        { title: 'Cook times', html: `
<table><thead><tr><th>Bean / pea</th><th>Rolling boil 10 min first?</th><th>Simmer after soaking</th></tr></thead><tbody>
<tr><td>Kidney beans (rajma)</td><td><strong>Yes, required</strong></td><td>60–90 min</td></tr>
<tr><td>Black, pinto, navy, cannellini</td><td><strong>Yes, required</strong></td><td>45–75 min</td></tr>
<tr><td>Chickpeas (kabuli / kala chana)</td><td>Recommended</td><td>60–90 min</td></tr>
<tr><td>Whole dried peas (matar / vatana)</td><td>Recommended</td><td>45–60 min</td></tr>
<tr><td>Black-eyed peas</td><td>Recommended</td><td>30–45 min</td></tr>
<tr><td>Split peas, split lentils</td><td>No soak needed</td><td>20–30 min</td></tr>
</tbody></table>
<p class="muted">Bean age and water hardness change the times. Trust the squash test, not the clock.</p>` },
        { title: 'Kidney warning', html: `
<div class="banner danger"><strong>Raw or undercooked kidney beans are toxic.</strong> As few as 4–5 can cause severe vomiting and diarrhea within 1–3 hours.</div>
<ul>
<li>Black, pinto, navy, and cannellini beans contain less of the toxin, but treat them the same way.</li>
<li><strong>Only a full rolling boil destroys it.</strong> Lower heat (slow cooker, Warm setting, gentle simmer from the start) can make it <strong>stronger</strong>.</li>
<li><strong>Never</strong> put soaked-but-uncooked kidney beans into the rice cooker, air fryer, or a cold bowl.</li>
</ul>` },
        { title: 'Storing', html: `
<ul>
<li><strong>Cool within 2 hours.</strong> Spread in a shallow container. Never leave the pot out overnight.</li>
<li><strong>Fridge:</strong> covered, eat within <strong>3–4 days</strong>.</li>
<li><strong>Freezer:</strong> ½-cup portions with a little cooking liquid, up to 6 months. Thaw in the fridge.</li>
<li>Throw out beans that smell sour, look slimy, or have bubbles in the liquid.</li>
<li><strong>Batch tip:</strong> boil 1–2 cups of dry beans once a week, then portion. Every recipe stays quick.</li>
<li><strong>Amounts:</strong> ¼ cup dry ≈ ½ cup cooked. Home-cooked beans have about the same macros as canned, with much less salt.</li>
</ul>` },
      ],
    },
    {
      id: 'broccoli', emoji: '🥦', title: 'Frozen broccoli', tabs: [
        { title: 'Why cook it', html: `
<p class="lead">Bagged frozen broccoli is only <strong>blanched</strong>, not cooked. Frozen vegetables have been linked to <em>Listeria</em> outbreaks, so <strong>always cook it until steaming hot (165°F)</strong>, even if you eat it cold later.</p>
<ul>
<li>Do not eat it straight from the bag, and do not just thaw it. Thawing is not cooking.</li>
<li><strong>8 minutes in an oven is not enough.</strong> It needs about 20–25 minutes at 400°F, which is why these recipes use faster methods.</li>
<li>Cook it <strong>straight from frozen</strong>.</li>
<li><strong>1 cup frozen ≈ 90 g</strong> = 25 kcal, 2.5 g protein, 5 g carbs, 2.7 g fiber.</li>
</ul>` },
        { title: 'Rice cooker', html: `
<p class="muted">Recipes 1 and 2: the cooker is already running.</p>
<ol>
<li>Put up to 1 cup frozen florets in the <strong>steamer basket</strong> (or on top of the grains).</li>
<li>Press Start with the rest of the recipe. It cooks for the whole cycle.</li>
<li>Comes out soft. Steaming alone: 1 cup water in the pot, broccoli in the basket, Steam 8–10 minutes.</li>
</ol>` },
        { title: 'Air fryer', html: `
<p class="muted">Recipes 4 and 5: browned edges, firm stems.</p>
<ol>
<li>Toss up to 2 cups frozen florets with ½ tsp oil and a pinch of salt.</li>
<li>Spread in <strong>one layer</strong>. Do not thaw first.</li>
<li>Air fry at <strong>400°F for 10–14 minutes</strong>, shaking halfway. A crowded basket steams instead of crisping.</li>
</ol>` },
        { title: 'Microwave', html: `
<p class="muted">Recipe 3: fastest.</p>
<ol>
<li>Microwave-safe bowl with <strong>2 tbsp water</strong>.</li>
<li>Cover loosely (plate or vented lid, not plastic touching the food).</li>
<li>High: <strong>1 cup → 3–4 min, 2 cups → 5–6 min.</strong> Stir halfway.</li>
<li>Stand 1 minute, then drain.</li>
</ol>` },
        { title: 'Done test', html: `
<ul>
<li><strong>Done when</strong> steaming hot everywhere, no icy spots, and a fork slides into the thickest stem. A thermometer in a stem reads 165°F.</li>
<li><strong>Microwaves heat unevenly.</strong> Stir and check pieces from the middle.</li>
<li><strong>Eating it cold:</strong> cook fully, cool, refrigerate within 2 hours, eat within 3–4 days.</li>
<li><strong>The bag:</strong> keep it frozen and sealed. If it thaws by accident, cook all of it right away. Do not refreeze it raw.</li>
</ul>` },
      ],
    },
    {
      id: 'grocery', emoji: '🛒', title: 'Grocery list', grocery: [
        ['Tools', ['Instant-read food thermometer']],
        ['Fridge & produce', ['Chicken breast or thighs (boneless, skinless)', 'Large eggs (12)', 'Plain Greek yogurt (2% or whole)', 'Baby spinach', 'English cucumber (1–2)', 'Lemons (2–3)', 'Red onion & tomatoes', 'Extra-firm tofu']],
        ['Grains, lentils & beans', ['Quinoa (pre-rinsed)', 'Buckwheat groats (phapar)', 'Split red lentils (masoor) / moong dal', 'Dry soybeans', 'Dry beans & peas to soak and boil', 'Canned chickpeas or beans (backup, no-salt-added)', 'Low-sodium broth']],
        ['Nuts, seeds & oils', ['Peanut butter or tahini', 'Hemp, chia, and pumpkin seeds', 'Ground flaxseed', 'Roasted peanuts', 'Ghee or olive oil (pump mister or brush)']],
        ['Spices & frozen', ['Turmeric, cumin, chaat masala, smoked paprika', 'Frozen green peas', 'Frozen shelled edamame', 'Frozen broccoli florets']],
      ],
    },
  ];

  window.RECIPES = RECIPES;
  window.GUIDES = GUIDES;
})();
