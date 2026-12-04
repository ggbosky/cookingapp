/**
 * Local recipe drafting from templates (no AI). Each template is a proven base
 * formula; the brief's main ingredient, servings and restrictions are applied.
 * Output is always flagged as a draft that needs verification.
 */
import type { Ingredient, RecipeCategory } from '@/data/schema'
import { categorizeIngredient, extractMinutes, extractTempC, suggestSubstitutions } from '@/lib/food'
import { normalize, round, titleCase, uid } from '@/lib/utils'
import type { RecipeBrief, RecipeDraft } from '../types'

type MainType = 'nut' | 'fruit' | 'chocolate' | 'vegetable' | 'cheese' | 'protein' | 'spice' | 'tea' | 'other'

export function mainType(name: string): MainType {
  const n = normalize(name)
  if (/pistach|hazelnut|almond|walnut|pecan|peanut|cashew|macadamia|pistác|oříš|mandl/.test(n)) return 'nut'
  if (/chocolate|cocoa|čokol|kakao/.test(n)) return 'chocolate'
  if (/berr|strawberr|raspberr|cherr|apple|pear|banana|lemon|lime|orange|mango|peach|plum|apricot|fig|rhubarb|jahod|malin|jablk|hruš|švest|meruň/.test(n)) return 'fruit'
  if (/matcha|tea|coffee|espresso|káva|čaj/.test(n)) return 'tea'
  if (/cinnamon|cardamom|ginger|vanilla|gingerbread|spice|skořic|perník/.test(n)) return 'spice'
  if (/chicken|beef|pork|salmon|tuna|shrimp|prawn|bacon|tofu|kuře|losos|hovězí/.test(n)) return 'protein'
  if (/cheese|feta|ricotta|mozzarella|parmesan|halloumi|burrata|sýr/.test(n)) return 'cheese'
  if (/tomato|spinach|pumpkin|squash|mushroom|zucchini|pepper|broccoli|carrot|potato|beet|asparagus|pea|rajč|dýn|houb|brokol/.test(n)) return 'vegetable'
  return 'other'
}

interface TplIng { name: string; q: number | null; unit: string; group?: string; note?: string }
interface Template {
  id: string
  categories: RecipeCategory[]
  fits: (t: MainType, b: RecipeBrief) => number
  title: (main: string, b: RecipeBrief) => string
  description: (main: string) => string
  base: TplIng[] // for 4 servings
  main: (main: string, t: MainType) => TplIng[]
  steps: (main: string, t: MainType) => string[]
  prep: number
  cook: number
  rest?: number
  difficulty: 'easy' | 'medium' | 'hard'
  tips: (main: string) => string[]
}

const TEMPLATES: Template[] = [
  {
    id: 'no-bake-cups',
    categories: ['desserts'],
    fits: (t, b) => (b.category === 'desserts' ? 3 : 0) + (['nut', 'fruit', 'chocolate', 'tea', 'spice'].includes(t) ? 2 : 0) + (/no.?bake|quick|easy|bez pečení/.test(b.style + b.theme) ? 2 : 0),
    title: (m) => `${titleCase(m)} Cream Cups`,
    description: (m) => `No-bake layered cups with a buttery crumb, silky mascarpone cream and ${m.toLowerCase()}.`,
    base: [
      { name: 'butter biscuits', q: 120, unit: 'g', group: 'Crumb' },
      { name: 'butter', q: 50, unit: 'g', group: 'Crumb', note: 'melted' },
      { name: 'mascarpone', q: 250, unit: 'g', group: 'Cream' },
      { name: 'heavy cream', q: 200, unit: 'ml', group: 'Cream', note: 'cold, 33%+' },
      { name: 'powdered sugar', q: 50, unit: 'g', group: 'Cream' },
      { name: 'vanilla extract', q: 1, unit: 'tsp', group: 'Cream' },
    ],
    main: (m, t) =>
      t === 'nut' ? [{ name: `${m} cream`, q: 100, unit: 'g', group: 'Cream', note: 'or paste' }, { name: `chopped ${m}`, q: 30, unit: 'g', group: 'Topping' }]
      : t === 'fruit' ? [{ name: m, q: 300, unit: 'g', group: 'Fruit layer' }, { name: 'sugar', q: 30, unit: 'g', group: 'Fruit layer' }, { name: 'lemon juice', q: 1, unit: 'tbsp', group: 'Fruit layer' }]
      : t === 'chocolate' ? [{ name: `dark ${m.replace(/dark /i, '')}`, q: 100, unit: 'g', group: 'Cream', note: 'melted, cooled' }, { name: 'cocoa powder', q: 1, unit: 'tbsp', group: 'Topping' }]
      : t === 'tea' ? [{ name: m, q: 2, unit: 'tsp', group: 'Cream', note: 'sifted' }]
      : [{ name: m, q: 2, unit: 'tsp', group: 'Cream' }],
    steps: (m, t) => [
      'Crush the biscuits into fine crumbs and mix with the melted butter.',
      'Divide the crumb between 4 glasses and press down lightly.',
      t === 'fruit' ? `Chop the ${m.toLowerCase()}, toss with sugar and lemon juice and leave for 10 minutes to release juice.` : t === 'chocolate' ? 'Melt the chocolate gently and let it cool to room temperature.' : `Prepare the ${m.toLowerCase()} component.`,
      'Whip the cold cream to soft peaks.',
      t === 'fruit' ? 'Beat mascarpone with powdered sugar and vanilla until smooth, then fold in the whipped cream.' : `Beat mascarpone with powdered sugar, vanilla and the ${m.toLowerCase()} until smooth, then fold in the whipped cream.`,
      t === 'fruit' ? `Layer cream and ${m.toLowerCase()} over the crumb, finishing with cream.` : 'Pipe or spoon the cream over the crumb.',
      'Chill for at least 2 hours.',
      t === 'nut' ? `Top with chopped ${m.toLowerCase()} just before serving.` : t === 'chocolate' ? 'Dust with cocoa powder just before serving.' : 'Garnish just before serving.',
    ],
    prep: 20,
    cook: 0,
    rest: 120,
    difficulty: 'easy',
    tips: (m) => ['Cold cream and a cold bowl whip faster and hold better.', `Make them the day before — the flavour of ${m.toLowerCase()} gets stronger overnight.`, 'Use straight-sided glasses if you plan to film the layers.'],
  },
  {
    id: 'loaf-cake',
    categories: ['baking', 'desserts'],
    fits: (t, b) => (b.category === 'baking' ? 3 : b.category === 'desserts' ? 1 : 0) + (['fruit', 'nut', 'chocolate', 'spice', 'tea'].includes(t) ? 2 : 0) + (/cake|loaf|bake|bábovk|koláč|dort/.test(b.style + b.theme) ? 2 : 0),
    title: (m) => `${titleCase(m)} Loaf Cake`,
    description: (m) => `A tender, buttery loaf cake with ${m.toLowerCase()} — easy to slice, perfect with coffee.`,
    base: [
      { name: 'all-purpose flour', q: 200, unit: 'g' },
      { name: 'sugar', q: 150, unit: 'g' },
      { name: 'butter', q: 150, unit: 'g', note: 'soft' },
      { name: 'eggs', q: 3, unit: 'pc' },
      { name: 'baking powder', q: 2, unit: 'tsp' },
      { name: 'milk', q: 60, unit: 'ml' },
      { name: 'salt', q: 1, unit: 'pinch' },
    ],
    main: (m, t) =>
      t === 'fruit' ? [{ name: m, q: 200, unit: 'g', note: 'chopped' }, { name: 'lemon zest', q: 1, unit: 'tsp' }]
      : t === 'nut' ? [{ name: `ground ${m}`, q: 80, unit: 'g' }, { name: `chopped ${m}`, q: 30, unit: 'g', note: 'for topping' }]
      : t === 'chocolate' ? [{ name: 'chocolate chips', q: 120, unit: 'g' }, { name: 'cocoa powder', q: 20, unit: 'g' }]
      : [{ name: m, q: 2, unit: 'tsp' }],
    steps: (m, t) => [
      'Preheat the oven to 175 °C and line a 1 kg loaf tin with baking paper.',
      'Beat the soft butter with sugar for 3–4 minutes until pale and fluffy.',
      'Beat in the eggs one at a time.',
      t === 'nut' ? `Mix flour, ground ${m.toLowerCase()}, baking powder and salt, then fold into the batter alternately with the milk.` : t === 'chocolate' ? 'Mix flour, cocoa, baking powder and salt, then fold into the batter alternately with the milk.' : 'Mix flour, baking powder and salt, then fold into the batter alternately with the milk.',
      t === 'fruit' ? `Fold in the ${m.toLowerCase()} and lemon zest.` : t === 'chocolate' ? 'Fold in the chocolate chips.' : `Fold in the ${m.toLowerCase()}.`,
      t === 'nut' ? `Pour into the tin, sprinkle with chopped ${m.toLowerCase()} and bake for 50–55 minutes until a skewer comes out clean.` : 'Pour into the tin and bake for 50–55 minutes until a skewer comes out clean.',
      'Cool in the tin for 10 minutes, then on a rack before slicing.',
    ],
    prep: 20,
    cook: 55,
    rest: 30,
    difficulty: 'easy',
    tips: () => ['All ingredients at room temperature = smoother batter.', 'If the top browns too fast, cover loosely with foil after 35 minutes.', 'Oven temperatures vary — start checking at 45 minutes.'],
  },
  {
    id: 'creamy-pasta',
    categories: ['dinner', 'lunch'],
    fits: (t, b) => (['dinner', 'lunch'].includes(b.category) ? 3 : 0) + (['vegetable', 'cheese', 'protein', 'nut', 'other'].includes(t) ? 2 : 0) + (/pasta|quick|creamy|těstov/.test(b.style + b.theme) ? 2 : 0),
    title: (m) => `Creamy ${titleCase(m)} Pasta`,
    description: (m) => `Weeknight pasta in a glossy, creamy sauce with ${m.toLowerCase()} and parmesan.`,
    base: [
      { name: 'pasta', q: 400, unit: 'g', note: 'rigatoni or tagliatelle' },
      { name: 'olive oil', q: 2, unit: 'tbsp' },
      { name: 'garlic', q: 3, unit: 'clove' },
      { name: 'heavy cream', q: 200, unit: 'ml' },
      { name: 'parmesan', q: 60, unit: 'g', note: 'finely grated' },
      { name: 'salt', q: null, unit: '', note: 'to taste' },
      { name: 'black pepper', q: null, unit: '', note: 'to taste' },
    ],
    main: (m, t) =>
      t === 'protein' ? [{ name: m, q: 400, unit: 'g', note: 'bite-size pieces' }]
      : t === 'vegetable' ? [{ name: m, q: 300, unit: 'g' }]
      : t === 'nut' ? [{ name: m, q: 60, unit: 'g', note: 'toasted, roughly chopped' }, { name: 'basil', q: 1, unit: 'bunch' }]
      : t === 'cheese' ? [{ name: m, q: 125, unit: 'g' }]
      : [{ name: m, q: 150, unit: 'g' }],
    steps: (m, t) => [
      'Bring a large pot of well-salted water to the boil and cook the pasta 1 minute short of al dente. Save 200 ml of pasta water.',
      t === 'protein' ? `Meanwhile, sear the ${m.toLowerCase()} in olive oil over high heat for 5–6 minutes until cooked through; set aside.` : t === 'vegetable' ? `Meanwhile, sauté the ${m.toLowerCase()} in olive oil for 5–7 minutes until tender.` : 'Meanwhile, warm the olive oil in a large pan.',
      'Add the sliced garlic and fry gently for 1 minute until fragrant — do not let it brown.',
      'Pour in the cream and simmer for 2–3 minutes.',
      `Add the drained pasta, parmesan${t === 'protein' ? ` and the ${m.toLowerCase()}` : t === 'nut' || t === 'cheese' || t === 'other' ? ` and the ${m.toLowerCase()}` : ''} and toss, loosening with pasta water until glossy.`,
      'Season with salt and black pepper and serve immediately.',
    ],
    prep: 10,
    cook: 15,
    difficulty: 'easy',
    tips: () => ['Pasta water is the secret to a glossy, emulsified sauce.', 'Take the pan off the heat before adding parmesan so it melts smoothly instead of clumping.'],
  },
  {
    id: 'oven-bake',
    categories: ['dinner'],
    fits: (t, b) => (b.category === 'dinner' ? 2 : 0) + (['vegetable', 'cheese', 'protein'].includes(t) ? 2 : 0) + (/bake|oven|tray|gnocchi|zapékan/.test(b.style + b.theme) ? 3 : 0),
    title: (m) => `Baked Gnocchi with ${titleCase(m)}`,
    description: (m) => `One-dish baked gnocchi in tomato sauce with ${m.toLowerCase()} and bubbling mozzarella.`,
    base: [
      { name: 'potato gnocchi', q: 800, unit: 'g' },
      { name: 'passata', q: 500, unit: 'ml' },
      { name: 'garlic', q: 2, unit: 'clove' },
      { name: 'olive oil', q: 2, unit: 'tbsp' },
      { name: 'mozzarella', q: 250, unit: 'g' },
      { name: 'parmesan', q: 30, unit: 'g' },
      { name: 'dried oregano', q: 1, unit: 'tsp' },
      { name: 'salt', q: null, unit: '', note: 'to taste' },
    ],
    main: (m, t) => (t === 'protein' ? [{ name: m, q: 300, unit: 'g' }] : [{ name: m, q: 300, unit: 'g' }]),
    steps: (m) => [
      'Preheat the oven to 200 °C.',
      `Fry the garlic in olive oil for 1 minute, add the ${m.toLowerCase()} and cook for 5 minutes.`,
      'Stir in passata and oregano, season and simmer for 10 minutes.',
      'Stir the raw gnocchi into the sauce and transfer to a baking dish.',
      'Top with torn mozzarella and parmesan.',
      'Bake for 20 minutes until bubbling and golden.',
    ],
    prep: 10,
    cook: 35,
    difficulty: 'easy',
    tips: () => ['No need to boil the gnocchi — they cook in the sauce.', 'Grill for the last 2 minutes for extra colour (watch it closely).'],
  },
  {
    id: 'pancakes',
    categories: ['breakfast'],
    fits: (t, b) => (b.category === 'breakfast' ? 3 : 0) + (['fruit', 'chocolate', 'nut', 'spice'].includes(t) ? 2 : 0) + (/pancake|fluffy|lívan/.test(b.style + b.theme) ? 3 : 0),
    title: (m) => `Fluffy ${titleCase(m)} Pancakes`,
    description: (m) => `Thick, fluffy pancakes with ${m.toLowerCase()} — weekend breakfast in 25 minutes.`,
    base: [
      { name: 'all-purpose flour', q: 250, unit: 'g' },
      { name: 'milk', q: 300, unit: 'ml' },
      { name: 'eggs', q: 2, unit: 'pc' },
      { name: 'sugar', q: 30, unit: 'g' },
      { name: 'baking powder', q: 2, unit: 'tsp' },
      { name: 'butter', q: 40, unit: 'g', note: 'melted, plus extra for the pan' },
      { name: 'salt', q: 1, unit: 'pinch' },
      { name: 'maple syrup', q: null, unit: '', note: 'to serve' },
    ],
    main: (m, t) => (t === 'fruit' ? [{ name: m, q: 150, unit: 'g' }] : t === 'chocolate' ? [{ name: 'chocolate chips', q: 80, unit: 'g' }] : t === 'nut' ? [{ name: `chopped ${m}`, q: 50, unit: 'g' }] : [{ name: m, q: 1, unit: 'tsp' }]),
    steps: (m, t) => [
      'Whisk flour, sugar, baking powder and salt in a bowl.',
      'Whisk milk, eggs and melted butter in a jug, then pour into the dry ingredients and stir until just combined — small lumps are fine.',
      'Rest the batter for 5 minutes.',
      t === 'fruit' || t === 'chocolate' || t === 'nut' ? `Fry ladlefuls in a lightly buttered pan over medium heat, scattering ${m.toLowerCase()} on top, for 2 minutes until bubbles appear, then flip and cook 1 minute more.` : 'Fry ladlefuls in a lightly buttered pan over medium heat for 2 minutes until bubbles appear, then flip and cook 1 minute more.',
      'Stack and serve warm with maple syrup.',
    ],
    prep: 10,
    cook: 15,
    difficulty: 'easy',
    tips: () => ['Overmixing makes pancakes tough — stop as soon as there’s no dry flour.', 'Wipe the pan between batches for even colour.'],
  },
  {
    id: 'latte',
    categories: ['drinks'],
    fits: (t, b) => (b.category === 'drinks' ? 4 : 0) + (['tea', 'fruit', 'spice', 'nut'].includes(t) ? 2 : 0),
    title: (m) => `Iced ${titleCase(m)} Latte`,
    description: (m) => `A layered iced latte with ${m.toLowerCase()} — café-style at home.`,
    base: [
      { name: 'milk', q: 800, unit: 'ml', note: 'cold, any kind' },
      { name: 'ice', q: null, unit: '', note: 'plenty' },
      { name: 'maple syrup', q: 4, unit: 'tbsp', note: 'or to taste' },
    ],
    main: (m, t) => (t === 'tea' ? [{ name: m, q: 4, unit: 'tsp' }, { name: 'hot water', q: 200, unit: 'ml', note: '80 °C' }] : t === 'fruit' ? [{ name: m, q: 200, unit: 'g' }] : t === 'nut' ? [{ name: `${m} cream`, q: 4, unit: 'tbsp' }, { name: 'espresso', q: 4, unit: 'pc', note: 'shots' }] : [{ name: m, q: 1, unit: 'tsp' }, { name: 'espresso', q: 4, unit: 'pc', note: 'shots' }]),
    steps: (m, t) => [
      t === 'fruit' ? `Mash the ${m.toLowerCase()} with maple syrup into a chunky purée and divide between 4 glasses.` : t === 'tea' ? `Whisk the ${m.toLowerCase()} with the hot water until frothy.` : 'Brew the espresso shots and stir in the flavour component.',
      'Fill the glasses with ice.',
      'Pour in the cold milk.',
      t === 'fruit' ? 'Top with a splash of espresso or cold brew and stir before drinking.' : `Slowly pour the ${t === 'tea' ? m.toLowerCase() : 'espresso'} over the milk to create layers.`,
    ],
    prep: 10,
    cook: 0,
    difficulty: 'easy',
    tips: () => ['Pour the top layer slowly over the back of a spoon for clean layers.', 'Use clear glasses — the layers are the whole show.'],
  },
  {
    id: 'energy-bites',
    categories: ['snacks', 'healthy'],
    fits: (t, b) => (['snacks', 'healthy'].includes(b.category) ? 3 : 0) + (['nut', 'chocolate', 'fruit', 'spice'].includes(t) ? 2 : 0),
    title: (m) => `${titleCase(m)} Energy Bites`,
    description: (m) => `No-bake oat bites with ${m.toLowerCase()} — a snack you can make in 15 minutes.`,
    base: [
      { name: 'rolled oats', q: 150, unit: 'g' },
      { name: 'dates', q: 150, unit: 'g', note: 'pitted' },
      { name: 'peanut butter', q: 80, unit: 'g' },
      { name: 'honey', q: 2, unit: 'tbsp' },
      { name: 'salt', q: 1, unit: 'pinch' },
    ],
    main: (m, t) => (t === 'nut' ? [{ name: `chopped ${m}`, q: 60, unit: 'g' }] : t === 'chocolate' ? [{ name: 'dark chocolate', q: 50, unit: 'g', note: 'chopped' }] : t === 'fruit' ? [{ name: `dried ${m}`, q: 60, unit: 'g' }] : [{ name: m, q: 1, unit: 'tsp' }]),
    steps: (m) => [
      'Blend the dates until they form a sticky paste.',
      `Add oats, peanut butter, honey, salt and the ${m.toLowerCase()} and pulse until it holds together when pressed.`,
      'Roll into 16 balls with damp hands.',
      'Chill for 30 minutes to firm up.',
    ],
    prep: 15,
    cook: 0,
    rest: 30,
    difficulty: 'easy',
    tips: () => ['If the mixture is dry, add a teaspoon of water at a time.', 'Keeps 1 week in the fridge.'],
  },
]

function applyRestrictions(ings: TplIng[], restrictions: string[], notes: string[]) {
  const r = restrictions.map(normalize).join(' ')
  return ings.map((i) => {
    const n = normalize(i.name)
    if (/vegan|dairy|lactose|bez laktózy|veg/.test(r) && /butter|cream|milk|mascarpone|parmesan|mozzarella|cheese/.test(n)) {
      const alt = suggestSubstitutions(i.name)[0]
      if (alt) {
        notes.push(`Swapped ${i.name} → ${alt.split('(')[0].trim()} (restriction: ${restrictions.join(', ')}).`)
        return { ...i, name: alt.split('(')[0].replace(/\+.*/, '').trim(), note: 'substitute — test before filming' }
      }
    }
    if (/gluten/.test(r) && /flour|pasta|biscuit|oats|gnocchi/.test(n)) {
      notes.push(`Use a certified gluten-free ${i.name}.`)
      return { ...i, name: `gluten-free ${i.name}` }
    }
    if (/nut/.test(r) && /nut|pistach|almond|hazelnut|peanut|walnut/.test(n)) {
      notes.push(`Removed ${i.name} (nut-free).`)
      return null
    }
    return i
  }).filter(Boolean) as TplIng[]
}

export function draftRecipe(b: RecipeBrief): RecipeDraft {
  const main = (b.mainIngredients[0] || b.theme || 'seasonal fruit').trim()
  const t = mainType(main)
  const scored = TEMPLATES.map((tpl) => ({ tpl, s: tpl.fits(t, b) + (tpl.categories.includes(b.category) ? 1 : 0) - (b.maxMinutes && tpl.prep + tpl.cook > b.maxMinutes ? 3 : 0) })).sort((x, y) => y.s - x.s)
  const tpl = scored[0].tpl
  const factor = b.servings / 4
  const notes: string[] = []
  const rawIngs = applyRestrictions([...tpl.base, ...tpl.main(main, t), ...b.mainIngredients.slice(1).map((x) => ({ name: x, q: 50, unit: 'g', note: 'adjust to taste' }))], b.restrictions, notes)
  const ingredients: Ingredient[] = rawIngs.map((i) => {
    let q = i.q
    if (q != null) {
      q = i.unit === 'pc' || i.unit === 'clove' ? Math.max(1, Math.round(q * factor)) : i.unit === 'tsp' || i.unit === 'tbsp' ? round(q * factor * 2) / 2 || 0.5 : round(q * factor / 5) * 5 || round(q * factor, 1)
    }
    return { id: uid('ing'), name: i.name, quantity: q, unit: i.unit, note: i.note, group: i.group, category: categorizeIngredient(i.name) }
  })
  const steps = tpl.steps(main, t).map((text) => ({ id: uid('stp'), text, durationMin: extractMinutes(text), tempC: extractTempC(text) }))
  const subs = ingredients.map((i) => ({ ingredient: i.name, options: suggestSubstitutions(i.name) })).filter((s) => s.options.length).slice(0, 5)
  const title = b.theme && b.theme.length > 3 && !b.mainIngredients.length ? titleCase(b.theme) : tpl.title(main, b)
  return {
    title,
    description: tpl.description(main),
    categories: Array.from(new Set([b.category, ...tpl.categories])).slice(0, 2) as RecipeCategory[],
    servings: b.servings,
    prepMin: tpl.prep,
    cookMin: tpl.cook,
    restMin: tpl.rest,
    difficulty: tpl.difficulty,
    ingredients,
    steps,
    tips: tpl.tips(main),
    substitutions: subs,
    tags: [normalize(main), tpl.id.replace('-', ' '), b.style].filter(Boolean),
    notes: [
      `Draft built from the “${tpl.id}” base formula by the local recipe engine (not AI). Test-cook before filming and verify times, temperatures and food safety.`,
      ...notes,
      b.budget ? `Budget target: ${b.budget}. Check the cost tab after saving.` : '',
    ].filter(Boolean).join('\n'),
  }
}
