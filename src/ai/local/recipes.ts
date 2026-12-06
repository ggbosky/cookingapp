/**
 * Local recipe drafting from templates (no AI). Each template is a proven base
 * formula; the brief's main ingredient, servings and restrictions are applied.
 * Output is always flagged as a draft that needs verification.
 */

import type { Ingredient, RecipeCategory } from '@/data/schema'
import { categorizeIngredient, extractMinutes, extractTempC, suggestSubstitutions } from '@/lib/food'
import { normalize, round, titleCase, uid } from '@/lib/utils'
import type { RecipeBrief, RecipeDraft } from '../types'
import { t } from '@/i18n'

type MainType = 'nut' | 'fruit' | 'chocolate' | 'vegetable' | 'cheese' | 'protein' | 'spice' | 'tea' | 'other'

export function mainType(name: string): MainType {
  const n = normalize(name)
  if (/pistach|hazelnut|almond|walnut|pecan|peanut|cashew|macadamia|pistac|orech|orisk|mandl/.test(n)) return 'nut'
  if (/chocolate|cocoa|cokol|kakao/.test(n)) return 'chocolate'
  if (/berr|strawberr|raspberr|cherr|apple|pear|banana|lemon|lime|orange|mango|peach|plum|apricot|fig|rhubarb|jahod|malin|jablk|jablec|hrus|svest|merunk|citron|limet|pomeran|banan|tresn|visn|boruvk/.test(n)) return 'fruit'
  if (/matcha|tea|coffee|espresso|kava|kav|caj/.test(n)) return 'tea'
  if (/cinnamon|cardamom|ginger|vanilla|gingerbread|spice|skoric|pernik|vanil|kardam|zazvor/.test(n)) return 'spice'
  if (/chicken|beef|pork|salmon|tuna|shrimp|prawn|bacon|tofu|kure|kuret|losos|hovez|veprov|krevet/.test(n)) return 'protein'
  if (/cheese|feta|ricotta|mozzarella|parmesan|halloumi|burrata|syr|parmaz|ricott/.test(n)) return 'cheese'
  if (/tomato|spinach|pumpkin|squash|mushroom|zucchini|pepper|broccoli|carrot|potato|beet|asparagus|pea|rajc|dyn|houb|zampion|brokol|mrkev|mrkv|brambor|cuket|paprik|spenat|chrest|hrase/.test(n)) return 'vegetable'
  return 'other'
}

interface TplIng { name: string; q: number | null; unit: string; group?: string; note?: string }
interface Template {
  id: string
  categories: RecipeCategory[]
  fits: (tt: MainType, b: RecipeBrief) => number
  title: (main: string, b: RecipeBrief) => string
  description: (main: string) => string
  base: TplIng[] // for 4 servings
  main: (main: string, tt: MainType) => TplIng[]
  steps: (main: string, tt: MainType) => string[]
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
    fits: (tt, b) => (b.category === 'desserts' ? 3 : 0) + (['nut', 'fruit', 'chocolate', 'tea', 'spice'].includes(tt) ? 2 : 0) + (/no.?bake|quick|easy|bez pečení/.test(b.style + b.theme) ? 2 : 0),
    title: (m) => t('{m} Cream Cups', { m: titleCase(m) }),
    description: (m) => t('No-bake layered cups with a buttery crumb, silky mascarpone cream and {0}.', { '0': m.toLowerCase() }),
    base: [
      { name: t('butter biscuits'), q: 120, unit: 'g', group: t('Crumb') },
      { name: t('butter'), q: 50, unit: 'g', group: t('Crumb'), note: t('melted') },
      { name: t('mascarpone'), q: 250, unit: 'g', group: t('Cream') },
      { name: t('heavy cream'), q: 200, unit: 'ml', group: t('Cream'), note: t('cold, 33%+') },
      { name: t('powdered sugar'), q: 50, unit: 'g', group: t('Cream') },
      { name: t('vanilla extract'), q: 1, unit: 'tsp', group: t('Cream') },
    ],
    main: (m, tt) =>
      tt === 'nut' ? [{ name: t('{m} cream', { m: m }), q: 100, unit: 'g', group: t('Cream'), note: t('or paste') }, { name: t('chopped {m}', { m: m }), q: 30, unit: 'g', group: t('Topping') }]
      : tt === 'fruit' ? [{ name: m, q: 300, unit: 'g', group: t('Fruit layer') }, { name: t('sugar'), q: 30, unit: 'g', group: t('Fruit layer') }, { name: t('lemon juice'), q: 1, unit: 'tbsp', group: t('Fruit layer') }]
      : tt === 'chocolate' ? [{ name: t('dark {0}', { '0': m.replace(/dark /i, '') }), q: 100, unit: 'g', group: t('Cream'), note: t('melted, cooled') }, { name: t('cocoa powder'), q: 1, unit: 'tbsp', group: t('Topping') }]
      : tt === 'tea' ? [{ name: m, q: 2, unit: 'tsp', group: t('Cream'), note: t('sifted') }]
      : [{ name: m, q: 2, unit: 'tsp', group: t('Cream') }],
    steps: (m, tt) => [
      t('Crush the biscuits into fine crumbs and mix with the melted butter.'),
      t('Divide the crumb between 4 glasses and press down lightly.'),
      tt === 'fruit' ? t('Chop the {0}, toss with sugar and lemon juice and leave for 10 minutes to release juice.', { '0': m.toLowerCase() }) : tt === 'chocolate' ? t('Melt the chocolate gently and let it cool to room temperature.') : t('Prepare the {0} component.', { '0': m.toLowerCase() }),
      t('Whip the cold cream to soft peaks.'),
      tt === 'fruit' ? t('Beat mascarpone with powdered sugar and vanilla until smooth, then fold in the whipped cream.') : t('Beat mascarpone with powdered sugar, vanilla and the {0} until smooth, then fold in the whipped cream.', { '0': m.toLowerCase() }),
      tt === 'fruit' ? t('Layer cream and {0} over the crumb, finishing with cream.', { '0': m.toLowerCase() }) : t('Pipe or spoon the cream over the crumb.'),
      t('Chill for at least 2 hours.'),
      tt === 'nut' ? t('Top with chopped {0} just before serving.', { '0': m.toLowerCase() }) : tt === 'chocolate' ? t('Dust with cocoa powder just before serving.') : t('Garnish just before serving.'),
    ],
    prep: 20,
    cook: 0,
    rest: 120,
    difficulty: 'easy',
    tips: (m) => [t('Cold cream and a cold bowl whip faster and hold better.'), t('Make them the day before — the flavour of {0} gets stronger overnight.', { '0': m.toLowerCase() }), t('Use straight-sided glasses if you plan to film the layers.')],
  },
  {
    id: 'loaf-cake',
    categories: ['baking', 'desserts'],
    fits: (tt, b) => (b.category === 'baking' ? 3 : b.category === 'desserts' ? 1 : 0) + (['fruit', 'nut', 'chocolate', 'spice', 'tea'].includes(tt) ? 2 : 0) + (/cake|loaf|bake|bábovk|koláč|dort/.test(b.style + b.theme) ? 2 : 0),
    title: (m) => t('{m} Loaf Cake', { m: titleCase(m) }),
    description: (m) => t('A tender, buttery loaf cake with {0} — easy to slice, perfect with coffee.', { '0': m.toLowerCase() }),
    base: [
      { name: t('all-purpose flour'), q: 200, unit: 'g' },
      { name: t('sugar'), q: 150, unit: 'g' },
      { name: t('butter'), q: 150, unit: 'g', note: t('soft') },
      { name: t('eggs'), q: 3, unit: 'pc' },
      { name: t('baking powder'), q: 2, unit: 'tsp' },
      { name: t('milk'), q: 60, unit: 'ml' },
      { name: t('salt'), q: 1, unit: 'pinch' },
    ],
    main: (m, tt) =>
      tt === 'fruit' ? [{ name: m, q: 200, unit: 'g', note: t('chopped') }, { name: t('lemon zest'), q: 1, unit: 'tsp' }]
      : tt === 'nut' ? [{ name: t('ground {m}', { m: m }), q: 80, unit: 'g' }, { name: t('chopped {m}', { m: m }), q: 30, unit: 'g', note: t('for topping') }]
      : tt === 'chocolate' ? [{ name: t('chocolate chips'), q: 120, unit: 'g' }, { name: t('cocoa powder'), q: 20, unit: 'g' }]
      : [{ name: m, q: 2, unit: 'tsp' }],
    steps: (m, tt) => [
      t('Preheat the oven to 175 °C and line a 1 kg loaf tin with baking paper.'),
      t('Beat the soft butter with sugar for 3–4 minutes until pale and fluffy.'),
      t('Beat in the eggs one at a time.'),
      tt === 'nut' ? t('Mix flour, ground {0}, baking powder and salt, then fold into the batter alternately with the milk.', { '0': m.toLowerCase() }) : tt === 'chocolate' ? t('Mix flour, cocoa, baking powder and salt, then fold into the batter alternately with the milk.') : t('Mix flour, baking powder and salt, then fold into the batter alternately with the milk.'),
      tt === 'fruit' ? t('Fold in the {0} and lemon zest.', { '0': m.toLowerCase() }) : tt === 'chocolate' ? t('Fold in the chocolate chips.') : t('Fold in the {0}.', { '0': m.toLowerCase() }),
      tt === 'nut' ? t('Pour into the tin, sprinkle with chopped {0} and bake for 50–55 minutes until a skewer comes out clean.', { '0': m.toLowerCase() }) : t('Pour into the tin and bake for 50–55 minutes until a skewer comes out clean.'),
      t('Cool in the tin for 10 minutes, then on a rack before slicing.'),
    ],
    prep: 20,
    cook: 55,
    rest: 30,
    difficulty: 'easy',
    tips: () => [t('All ingredients at room temperature = smoother batter.'), t('If the top browns too fast, cover loosely with foil after 35 minutes.'), t('Oven temperatures vary — start checking at 45 minutes.')],
  },
  {
    id: 'creamy-pasta',
    categories: ['dinner', 'lunch'],
    fits: (tt, b) => (['dinner', 'lunch'].includes(b.category) ? 3 : 0) + (['vegetable', 'cheese', 'protein', 'nut', 'other'].includes(tt) ? 2 : 0) + (/pasta|quick|creamy|těstov/.test(b.style + b.theme) ? 2 : 0),
    title: (m) => t('Creamy {m} Pasta', { m: titleCase(m) }),
    description: (m) => t('Weeknight pasta in a glossy, creamy sauce with {0} and parmesan.', { '0': m.toLowerCase() }),
    base: [
      { name: t('pasta'), q: 400, unit: 'g', note: t('rigatoni or tagliatelle') },
      { name: t('olive oil'), q: 2, unit: 'tbsp' },
      { name: t('garlic'), q: 3, unit: 'clove' },
      { name: t('heavy cream'), q: 200, unit: 'ml' },
      { name: t('parmesan'), q: 60, unit: 'g', note: t('finely grated') },
      { name: t('salt'), q: null, unit: '', note: t('to taste') },
      { name: t('black pepper'), q: null, unit: '', note: t('to taste') },
    ],
    main: (m, tt) =>
      tt === 'protein' ? [{ name: m, q: 400, unit: 'g', note: t('bite-size pieces') }]
      : tt === 'vegetable' ? [{ name: m, q: 300, unit: 'g' }]
      : tt === 'nut' ? [{ name: m, q: 60, unit: 'g', note: t('toasted, roughly chopped') }, { name: t('basil'), q: 1, unit: 'bunch' }]
      : tt === 'cheese' ? [{ name: m, q: 125, unit: 'g' }]
      : [{ name: m, q: 150, unit: 'g' }],
    steps: (m, tt) => [
      t('Bring a large pot of well-salted water to the boil and cook the pasta 1 minute short of al dente. Save 200 ml of pasta water.'),
      tt === 'protein' ? t('Meanwhile, sear the {0} in olive oil over high heat for 5–6 minutes until cooked through; set aside.', { '0': m.toLowerCase() }) : tt === 'vegetable' ? t('Meanwhile, sauté the {0} in olive oil for 5–7 minutes until tender.', { '0': m.toLowerCase() }) : t('Meanwhile, warm the olive oil in a large pan.'),
      t('Add the sliced garlic and fry gently for 1 minute until fragrant — do not let it brown.'),
      t('Pour in the cream and simmer for 2–3 minutes.'),
      t('Add the drained pasta, parmesan{0} and toss, loosening with pasta water until glossy.', { '0': tt === 'protein' ? t(' and the {0}', { '0': m.toLowerCase() }) : tt === 'nut' || tt === 'cheese' || tt === 'other' ? t(' and the {0}', { '0': m.toLowerCase() }) : '' }),
      t('Season with salt and black pepper and serve immediately.'),
    ],
    prep: 10,
    cook: 15,
    difficulty: 'easy',
    tips: () => [t('Pasta water is the secret to a glossy, emulsified sauce.'), t('Take the pan off the heat before adding parmesan so it melts smoothly instead of clumping.')],
  },
  {
    id: 'oven-bake',
    categories: ['dinner'],
    fits: (tt, b) => (b.category === 'dinner' ? 2 : 0) + (['vegetable', 'cheese', 'protein'].includes(tt) ? 2 : 0) + (/bake|oven|tray|gnocchi|zapékan/.test(b.style + b.theme) ? 3 : 0),
    title: (m) => t('Baked Gnocchi with {m}', { m: titleCase(m) }),
    description: (m) => t('One-dish baked gnocchi in tomato sauce with {0} and bubbling mozzarella.', { '0': m.toLowerCase() }),
    base: [
      { name: t('potato gnocchi'), q: 800, unit: 'g' },
      { name: t('passata'), q: 500, unit: 'ml' },
      { name: t('garlic'), q: 2, unit: 'clove' },
      { name: t('olive oil'), q: 2, unit: 'tbsp' },
      { name: t('mozzarella'), q: 250, unit: 'g' },
      { name: t('parmesan'), q: 30, unit: 'g' },
      { name: t('dried oregano'), q: 1, unit: 'tsp' },
      { name: t('salt'), q: null, unit: '', note: t('to taste') },
    ],
    main: (m, tt) => (tt === 'protein' ? [{ name: m, q: 300, unit: 'g' }] : [{ name: m, q: 300, unit: 'g' }]),
    steps: (m) => [
      t('Preheat the oven to 200 °C.'),
      t('Fry the garlic in olive oil for 1 minute, add the {0} and cook for 5 minutes.', { '0': m.toLowerCase() }),
      t('Stir in passata and oregano, season and simmer for 10 minutes.'),
      t('Stir the raw gnocchi into the sauce and transfer to a baking dish.'),
      t('Top with torn mozzarella and parmesan.'),
      t('Bake for 20 minutes until bubbling and golden.'),
    ],
    prep: 10,
    cook: 35,
    difficulty: 'easy',
    tips: () => [t('No need to boil the gnocchi — they cook in the sauce.'), t('Grill for the last 2 minutes for extra colour (watch it closely).')],
  },
  {
    id: 'pancakes',
    categories: ['breakfast'],
    fits: (tt, b) => (b.category === 'breakfast' ? 3 : 0) + (['fruit', 'chocolate', 'nut', 'spice'].includes(tt) ? 2 : 0) + (/pancake|fluffy|lívan/.test(b.style + b.theme) ? 3 : 0),
    title: (m) => t('Fluffy {m} Pancakes', { m: titleCase(m) }),
    description: (m) => t('Thick, fluffy pancakes with {0} — weekend breakfast in 25 minutes.', { '0': m.toLowerCase() }),
    base: [
      { name: t('all-purpose flour'), q: 250, unit: 'g' },
      { name: t('milk'), q: 300, unit: 'ml' },
      { name: t('eggs'), q: 2, unit: 'pc' },
      { name: t('sugar'), q: 30, unit: 'g' },
      { name: t('baking powder'), q: 2, unit: 'tsp' },
      { name: t('butter'), q: 40, unit: 'g', note: t('melted, plus extra for the pan') },
      { name: t('salt'), q: 1, unit: 'pinch' },
      { name: t('maple syrup'), q: null, unit: '', note: t('to serve') },
    ],
    main: (m, tt) => (tt === 'fruit' ? [{ name: m, q: 150, unit: 'g' }] : tt === 'chocolate' ? [{ name: t('chocolate chips'), q: 80, unit: 'g' }] : tt === 'nut' ? [{ name: t('chopped {m}', { m: m }), q: 50, unit: 'g' }] : [{ name: m, q: 1, unit: 'tsp' }]),
    steps: (m, tt) => [
      t('Whisk flour, sugar, baking powder and salt in a bowl.'),
      t('Whisk milk, eggs and melted butter in a jug, then pour into the dry ingredients and stir until just combined — small lumps are fine.'),
      t('Rest the batter for 5 minutes.'),
      tt === 'fruit' || tt === 'chocolate' || tt === 'nut' ? t('Fry ladlefuls in a lightly buttered pan over medium heat, scattering {0} on top, for 2 minutes until bubbles appear, then flip and cook 1 minute more.', { '0': m.toLowerCase() }) : t('Fry ladlefuls in a lightly buttered pan over medium heat for 2 minutes until bubbles appear, then flip and cook 1 minute more.'),
      t('Stack and serve warm with maple syrup.'),
    ],
    prep: 10,
    cook: 15,
    difficulty: 'easy',
    tips: () => [t('Overmixing makes pancakes tough — stop as soon as there’s no dry flour.'), t('Wipe the pan between batches for even colour.')],
  },
  {
    id: 'latte',
    categories: ['drinks'],
    fits: (tt, b) => (b.category === 'drinks' ? 4 : 0) + (['tea', 'fruit', 'spice', 'nut'].includes(tt) ? 2 : 0),
    title: (m) => t('Iced {m} Latte', { m: titleCase(m) }),
    description: (m) => t('A layered iced latte with {0} — café-style at home.', { '0': m.toLowerCase() }),
    base: [
      { name: t('milk'), q: 800, unit: 'ml', note: t('cold, any kind') },
      { name: t('ice'), q: null, unit: '', note: t('plenty') },
      { name: t('maple syrup'), q: 4, unit: 'tbsp', note: t('or to taste') },
    ],
    main: (m, tt) => (tt === 'tea' ? [{ name: m, q: 4, unit: 'tsp' }, { name: t('hot water'), q: 200, unit: 'ml', note: '80 °C' }] : tt === 'fruit' ? [{ name: m, q: 200, unit: 'g' }] : tt === 'nut' ? [{ name: t('{m} cream', { m: m }), q: 4, unit: 'tbsp' }, { name: t('espresso'), q: 4, unit: 'pc', note: t('shots') }] : [{ name: m, q: 1, unit: 'tsp' }, { name: t('espresso'), q: 4, unit: 'pc', note: t('shots') }]),
    steps: (m, tt) => [
      tt === 'fruit' ? t('Mash the {0} with maple syrup into a chunky purée and divide between 4 glasses.', { '0': m.toLowerCase() }) : tt === 'tea' ? t('Whisk the {0} with the hot water until frothy.', { '0': m.toLowerCase() }) : t('Brew the espresso shots and stir in the flavour component.'),
      t('Fill the glasses with ice.'),
      t('Pour in the cold milk.'),
      tt === 'fruit' ? t('Top with a splash of espresso or cold brew and stir before drinking.') : t('Slowly pour the {0} over the milk to create layers.', { '0': tt === 'tea' ? m.toLowerCase() : 'espresso' }),
    ],
    prep: 10,
    cook: 0,
    difficulty: 'easy',
    tips: () => [t('Pour the top layer slowly over the back of a spoon for clean layers.'), t('Use clear glasses — the layers are the whole show.')],
  },
  {
    id: 'energy-bites',
    categories: ['snacks', 'healthy'],
    fits: (tt, b) => (['snacks', 'healthy'].includes(b.category) ? 3 : 0) + (['nut', 'chocolate', 'fruit', 'spice'].includes(tt) ? 2 : 0),
    title: (m) => t('{m} Energy Bites', { m: titleCase(m) }),
    description: (m) => t('No-bake oat bites with {0} — a snack you can make in 15 minutes.', { '0': m.toLowerCase() }),
    base: [
      { name: t('rolled oats'), q: 150, unit: 'g' },
      { name: t('dates'), q: 150, unit: 'g', note: t('pitted') },
      { name: t('peanut butter'), q: 80, unit: 'g' },
      { name: t('honey'), q: 2, unit: 'tbsp' },
      { name: t('salt'), q: 1, unit: 'pinch' },
    ],
    main: (m, tt) => (tt === 'nut' ? [{ name: t('chopped {m}', { m: m }), q: 60, unit: 'g' }] : tt === 'chocolate' ? [{ name: t('dark chocolate'), q: 50, unit: 'g', note: t('chopped') }] : tt === 'fruit' ? [{ name: t('dried {m}', { m: m }), q: 60, unit: 'g' }] : [{ name: m, q: 1, unit: 'tsp' }]),
    steps: (m) => [
      t('Blend the dates until they form a sticky paste.'),
      t('Add oats, peanut butter, honey, salt and the {0} and pulse until it holds together when pressed.', { '0': m.toLowerCase() }),
      t('Roll into 16 balls with damp hands.'),
      t('Chill for 30 minutes to firm up.'),
    ],
    prep: 15,
    cook: 0,
    rest: 30,
    difficulty: 'easy',
    tips: () => [t('If the mixture is dry, add a teaspoon of water at a time.'), t('Keeps 1 week in the fridge.')],
  },
]

function applyRestrictions(ings: TplIng[], restrictions: string[], notes: string[]) {
  const r = restrictions.map(normalize).join(' ')
  return ings.map((i) => {
    const n = normalize(i.name)
    if (/vegan|dairy|lactose|laktoz|mlecn|veg/.test(r) && /butter|cream|milk|mascarpone|parmesan|mozzarella|cheese|maslo|smetan|mlek|mleko|parmazan|syr/.test(n)) {
      const alt = suggestSubstitutions(i.name)[0]
      if (alt) {
        notes.push(t('Swapped {name} → {0} (restriction: {02}).', { name: i.name, '0': alt.split('(')[0].trim(), '02': restrictions.join(', ') }))
        return { ...i, name: alt.split('(')[0].replace(/\+.*/, '').trim(), note: t('substitute — test before filming') }
      }
    }
    if (/gluten|lepek|lepku/.test(r) && /flour|pasta|biscuit|oats|gnocchi|mouk|testovin|susenk|vlock|piskot/.test(n)) {
      notes.push(t('Use a certified gluten-free {name}.', { name: i.name }))
      return { ...i, name: t('gluten-free {name}', { name: i.name }) }
    }
    if (/nut|orech/.test(r) && /nut|pistach|pistaci|almond|mandl|hazelnut|liskov|peanut|arasid|walnut|orech/.test(n)) {
      notes.push(t('Removed {name} (nut-free).', { name: i.name }))
      return null
    }
    return i
  }).filter(Boolean) as TplIng[]
}

export function draftRecipe(b: RecipeBrief): RecipeDraft {
  const main = (b.mainIngredients[0] || b.theme || t('seasonal fruit')).trim()
  const tt = mainType(main)
  const scored = TEMPLATES.map((tpl) => ({ tpl, s: tpl.fits(tt, b) + (tpl.categories.includes(b.category) ? 1 : 0) - (b.maxMinutes && tpl.prep + tpl.cook > b.maxMinutes ? 3 : 0) })).sort((x, y) => y.s - x.s)
  const tpl = scored[0].tpl
  const factor = b.servings / 4
  const notes: string[] = []
  const rawIngs = applyRestrictions([...tpl.base, ...tpl.main(main, tt), ...b.mainIngredients.slice(1).map((x) => ({ name: x, q: 50, unit: 'g', note: t('adjust to taste') }))], b.restrictions, notes)
  const ingredients: Ingredient[] = rawIngs.map((i) => {
    let q = i.q
    if (q != null) {
      q = i.unit === 'pc' || i.unit === 'clove' ? Math.max(1, Math.round(q * factor)) : i.unit === 'tsp' || i.unit === 'tbsp' ? round(q * factor * 2) / 2 || 0.5 : round(q * factor / 5) * 5 || round(q * factor, 1)
    }
    return { id: uid('ing'), name: i.name, quantity: q, unit: i.unit, note: i.note, group: i.group, category: categorizeIngredient(i.name) }
  })
  const steps = tpl.steps(main, tt).map((text) => ({ id: uid('stp'), text, durationMin: extractMinutes(text), tempC: extractTempC(text) }))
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
      t('Draft built from the “{id}” base formula by the local recipe engine (not AI). Test-cook before filming and verify times, temperatures and food safety.', { id: tpl.id }),
      ...notes,
      b.budget ? t('Budget target: {budget}. Check the cost tab after saving.', { budget: b.budget }) : '',
    ].filter(Boolean).join('\n'),
  }
}
