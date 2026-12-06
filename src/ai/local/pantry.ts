/**
 * “What’s at home” → recipe. Rule-based and offline: it matches recipes already in the
 * library and composes new drafts from flexible base formulas (frittata, pasta, soup…)
 * filled with the ingredients the user has. It never claims to be AI.
 */
import type { Ingredient, Recipe, RecipeCategory } from '@/data/schema'
import { categorizeIngredient, extractMinutes, extractTempC } from '@/lib/food'
import { findPantryEntry, pantryEntry, pantryName, STAPLE_IDS, type PantryEntry, type PantryRole } from '@/lib/pantry'
import { normalize, round, uid } from '@/lib/utils'
import { t } from '@/i18n'
import type { RecipeDraft } from '../types'

export interface HaveItem {
  name: string
  entry?: PantryEntry
  /** Days until it expires, if known. */
  expiresInDays?: number
}

export interface PantryIdea {
  id: string
  formula: string
  draft: RecipeDraft
  /** Names of the user's ingredients the recipe uses. */
  used: string[]
  /** Ingredients that would have to be bought. */
  missing: string[]
  /** Used ingredients that expire within 3 days. */
  rescues: string[]
  score: number
}

export interface LibraryMatch {
  recipe: Recipe
  have: string[]
  missing: string[]
  coverage: number
}

export type PantryKind = 'any' | 'savory' | 'sweet'

const ALWAYS_THERE = /\b(voda|vody|water|ice|led|sul|soli|salt|pepr|pepper)\b/

/** Recipes in the library ranked by how much of their ingredient list is already at home. */
export function matchLibrary(have: HaveItem[], recipes: Recipe[], staples: boolean): LibraryMatch[] {
  const ids = new Set(have.map((h) => h.entry?.id).filter(Boolean) as string[])
  if (staples) STAPLE_IDS.forEach((s) => ids.add(s))
  const names = have.map((h) => normalize(h.name))
  const covered = (name: string) => {
    const n = normalize(name)
    if (ALWAYS_THERE.test(n)) return true
    const e = findPantryEntry(name)
    if (e && ids.has(e.id)) return true
    return names.some((h) => h.length > 2 && (n.includes(h) || h.includes(n)))
  }
  return recipes
    .filter((r) => r.status !== 'archived' && r.ingredients.length)
    .map((recipe) => {
      const req = recipe.ingredients.filter((i) => !i.optional)
      const haveList = req.filter((i) => covered(i.name)).map((i) => i.name)
      const missing = req.filter((i) => !covered(i.name)).map((i) => i.name)
      return { recipe, have: haveList, missing, coverage: req.length ? haveList.length / req.length : 0 }
    })
    .filter((m) => m.coverage >= 0.5 && m.have.length >= 2)
    .sort((a, b) => b.coverage - a.coverage || a.missing.length - b.missing.length)
}

/* ───────────────────────── Composer ───────────────────────── */

interface Ing { name: string; q: number | null; unit: string; note?: string; missing?: boolean }

function listJoin(items: string[]) {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} ${t('and')} ${items[items.length - 1]}`
}

/** Tracks which of the user's items a formula uses and what it would have to buy. */
class Kit {
  used = new Set<HaveItem>()
  missing: string[] = []
  ings: Ing[] = []
  /** Items that define the dish (eggs in a frittata) — left out of the title. */
  cores: string[] = []
  constructor(private have: HaveItem[], private staples: boolean) {}

  private free(role: PantryRole, exclude: string[] = []) {
    return this.have
      .filter((h) => !this.used.has(h) && h.entry?.roles.includes(role) && !exclude.includes(h.entry.id))
      .sort((a, b) => (a.expiresInDays ?? 99) - (b.expiresInDays ?? 99))
  }

  has(...roles: PantryRole[]) {
    return roles.some((r) => this.have.some((h) => h.entry?.roles.includes(r)))
  }

  /** One available item for any of `roles`, or the fallback marked as missing. */
  need(roles: PantryRole[], fallbackId: string, q: number | null, unit: string, note?: string): string {
    for (const r of roles) {
      const h = this.free(r)[0]
      if (h) {
        this.used.add(h)
        this.ings.push({ name: h.name, q, unit, note })
        this.cores.push(h.name)
        return h.name
      }
    }
    const f = pantryEntry(fallbackId)
    const name = f ? pantryName(f) : fallbackId
    this.missing.push(name)
    this.ings.push({ name, q, unit, note, missing: true })
    return name
  }

  /** Up to `max` available items for `roles` (not yet used). */
  opt(roles: PantryRole[], max: number, q: number | null, unit: string, opts: { exclude?: string[]; note?: string } = {}): string[] {
    const out: string[] = []
    for (const r of roles) {
      for (const h of this.free(r, opts.exclude)) {
        if (out.length >= max) break
        this.used.add(h)
        this.ings.push({ name: h.name, q: h.entry?.id === 'onion' ? 1 : q, unit: h.entry?.id === 'onion' ? 'pc' : unit, note: opts.note })
        out.push(h.name)
      }
    }
    return out
  }

  /** A pantry basic (oil, salt…) — free when the user has staples, otherwise taken from the list or marked missing. */
  staple(id: string, q: number | null, unit: string) {
    const e = pantryEntry(id)!
    const own = this.have.find((h) => h.entry?.id === id)
    if (own) this.used.add(own)
    this.ings.push({ name: own?.name ?? pantryName(e), q, unit, missing: !own && !this.staples })
    if (!own && !this.staples) this.missing.push(pantryName(e))
    return own?.name ?? pantryName(e)
  }

  add(name: string, q: number | null, unit: string, note?: string) {
    this.ings.push({ name, q, unit, note })
  }
}

interface Built {
  dish: string
  description: string
  steps: string[]
  prep: number
  cook: number
  rest?: number
  tips: string[]
}

interface Formula {
  id: string
  kind: 'savory' | 'sweet'
  categories: RecipeCategory[]
  /** Only tried when this returns true (cheap pre-check on what is at home). */
  when: (k: Kit) => boolean
  build: (k: Kit) => Built
}

const FORMULAS: Formula[] = [
  {
    id: 'frittata',
    kind: 'savory',
    categories: ['breakfast', 'dinner'],
    when: (k) => k.has('egg'),
    build: (k) => {
      const eggs = k.need(['egg'], 'eggs', 8, 'pc')
      const veg = k.opt(['onion', 'veg', 'greens', 'tomato', 'potato'], 3, 150, 'g')
      const meat = k.opt(['cured', 'chicken'], 1, 120, 'g')
      const milk = k.opt(['milk', 'cream'], 1, 50, 'ml')
      const cheese = k.opt(['cheese'], 1, 80, 'g', { note: t('grated or crumbled') })
      const herb = k.opt(['herb'], 1, 2, 'tbsp', { note: t('chopped') })
      k.staple('oil', 1, 'tbsp')
      k.staple('salt', null, 'pinch')
      const steps = [t('Preheat the oven to 200 °C.')]
      if (veg.length) steps.push(t('Cut {items} into small pieces and fry them in an ovenproof pan with the oil over medium heat for 6–8 minutes until soft.', { items: listJoin(veg) }))
      if (meat.length) steps.push(t('Add {items} and fry for 2 more minutes.', { items: listJoin(meat) }))
      steps.push(t('Whisk {eggs} with {extras}salt and pepper.', { eggs, extras: [...milk, ...cheese].map((x) => x + ', ').join('') }))
      steps.push(t('Pour the eggs into the pan and cook without stirring for 3 minutes until the edges set.'))
      steps.push(t('Bake for 10–12 minutes until the centre is just set.'))
      if (herb.length) steps.push(t('Finish with {items} and serve warm or at room temperature.', { items: listJoin(herb) }))
      return { dish: t('Frittata'), description: t('A one-pan oven omelette that turns whatever is in the fridge into a proper meal.'), steps, prep: 10, cook: 20, tips: [t('Cut the vegetables the same size so they cook evenly.'), t('Take it out while the centre still wobbles slightly — it keeps cooking.')] }
    },
  },
  {
    id: 'pasta',
    kind: 'savory',
    categories: ['dinner'],
    when: (k) => k.has('pasta'),
    build: (k) => {
      const pasta = k.need(['pasta'], 'pasta', 400, 'g')
      const aromatics = [...k.opt(['onion'], 1, 1, 'pc'), ...k.opt(['garlic'], 1, 2, 'clove', { note: t('sliced') })]
      const meat = k.opt(['cured', 'chicken', 'meat', 'fish'], 1, 200, 'g')
      const veg = k.opt(['veg', 'greens'], 2, 150, 'g')
      const tomato = k.opt(['tomato'], 1, 400, 'g')
      const cream = tomato.length ? [] : k.opt(['cream'], 1, 200, 'ml')
      const cheese = k.opt(['hardcheese', 'cheese'], 1, 60, 'g', { note: t('grated') })
      const herb = k.opt(['herb'], 1, 2, 'tbsp', { note: t('chopped') })
      k.staple('olive-oil', 3, 'tbsp')
      k.staple('salt', null, 'pinch')
      const steps = [t('Cook {pasta} in well-salted boiling water until al dente. Save a cup of the cooking water.', { pasta })]
      if (aromatics.length) steps.push(t('Meanwhile, gently fry {items} in the oil for 3 minutes.', { items: listJoin(aromatics) }))
      if (meat.length) steps.push(t('Add {items} and cook for 5–6 minutes until cooked through.', { items: listJoin(meat) }))
      if (veg.length) steps.push(t('Add {items} and cook for 4–5 minutes.', { items: listJoin(veg) }))
      if (tomato.length) steps.push(t('Add {items}, season and simmer for 10 minutes.', { items: listJoin(tomato) }))
      if (cream.length) steps.push(t('Pour in {items} and simmer for 2 minutes.', { items: listJoin(cream) }))
      steps.push(t('Toss the drained pasta with the sauce and loosen with pasta water until glossy.'))
      steps.push(cheese.length || herb.length ? t('Serve with {items}.', { items: listJoin([...cheese, ...herb]) }) : t('Season with black pepper and serve immediately.'))
      const dish = tomato.length ? t('Tomato pasta') : cream.length ? t('Creamy pasta') : t('Garlic & olive oil pasta')
      return { dish, description: t('Weeknight pasta built from what is already in the kitchen.'), steps, prep: 10, cook: 20, tips: [t('Pasta water is the secret to a glossy, emulsified sauce.')] }
    },
  },
  {
    id: 'fried-rice',
    kind: 'savory',
    categories: ['dinner', 'lunch'],
    when: (k) => k.has('rice'),
    build: (k) => {
      const rice = k.need(['rice'], 'rice', 300, 'g')
      const aromatics = [...k.opt(['onion'], 1, 1, 'pc'), ...k.opt(['garlic'], 1, 2, 'clove'), ...k.opt(['spice'], 1, 1, 'tsp', { exclude: ['salt', 'pepper', 'cinnamon'] })]
      const protein = k.opt(['chicken', 'meat', 'fish', 'cured', 'legume'], 1, 250, 'g')
      const veg = k.opt(['veg', 'greens'], 3, 120, 'g')
      const egg = k.opt(['egg'], 1, 3, 'pc')
      const herb = k.opt(['herb'], 1, 2, 'tbsp')
      k.staple('oil', 2, 'tbsp')
      const steps = [t('Cook {rice} according to the packet and let it cool (leftover rice works even better).', { rice })]
      if (aromatics.length) steps.push(t('Fry {items} in the oil for 2 minutes.', { items: listJoin(aromatics) }))
      if (protein.length) steps.push(t('Add {items} and cook for 5–6 minutes until cooked through.', { items: listJoin(protein) }))
      if (veg.length) steps.push(t('Add {items} and stir-fry over high heat for 4 minutes.', { items: listJoin(veg) }))
      if (egg.length) steps.push(t('Push everything to one side, scramble the eggs in the gap and mix them in.'))
      steps.push(t('Add the rice, fry for 3 minutes until hot, season with salt and pepper (or soy sauce).'))
      if (herb.length) steps.push(t('Serve with {items}.', { items: listJoin(herb) }))
      return { dish: egg.length ? t('Fried rice') : t('Rice pan'), description: t('A fast pan of rice and vegetables — perfect for using up leftovers.'), steps, prep: 10, cook: 25, tips: [t('Cold rice fries best; spread it out so it does not steam.')] }
    },
  },
  {
    id: 'sheet-pan',
    kind: 'savory',
    categories: ['dinner'],
    when: (k) => k.has('potato'),
    build: (k) => {
      const potato = k.need(['potato'], 'potatoes', 800, 'g')
      const veg = k.opt(['veg', 'onion'], 2, 250, 'g')
      const garlic = k.opt(['garlic'], 1, 4, 'clove', { note: t('whole, unpeeled') })
      const meat = k.opt(['chicken', 'cured', 'meat', 'fish'], 1, 400, 'g')
      const cheese = k.opt(['cheese'], 1, 100, 'g')
      const herb = k.opt(['herb'], 1, 2, 'tbsp')
      k.staple('olive-oil', 4, 'tbsp')
      k.staple('salt', null, 'pinch')
      const steps = [t('Preheat the oven to 220 °C.'), t('Cut {potato} into wedges{veg}.', { potato, veg: veg.length ? ' ' + t('and {items} into large pieces', { items: listJoin(veg) }) : '' }), t('Toss with the oil, salt and pepper{garlic} on a large baking tray.', { garlic: garlic.length ? ', ' + listJoin(garlic) : '' })]
      if (meat.length) steps.push(t('Lay {items} on top, season and drizzle with a little oil.', { items: listJoin(meat) }))
      steps.push(t('Roast for 35–40 minutes, turning once, until golden and crisp.'))
      if (cheese.length) steps.push(t('Scatter {items} over for the last 5 minutes.', { items: listJoin(cheese) }))
      if (herb.length) steps.push(t('Finish with {items}.', { items: listJoin(herb) }))
      return { dish: t('Sheet-pan potatoes'), description: t('Everything roasted on one tray — minimal washing up, maximum crisp edges.'), steps, prep: 15, cook: 40, tips: [t('Do not crowd the tray, or the potatoes steam instead of crisping.')] }
    },
  },
  {
    id: 'soup',
    kind: 'savory',
    categories: ['lunch', 'dinner'],
    when: (k) => k.has('veg', 'potato', 'tomato', 'greens'),
    build: (k) => {
      const aromatics = [...k.opt(['onion'], 1, 1, 'pc'), ...k.opt(['garlic'], 1, 2, 'clove')]
      const main = k.need(['veg', 'potato', 'tomato', 'greens'], 'carrot', 400, 'g')
      const more = k.opt(['potato', 'veg', 'tomato', 'greens', 'legume'], 2, 200, 'g')
      const stock = k.opt(['stock'], 1, 1, 'l')
      const cream = k.opt(['cream'], 1, 150, 'ml')
      const herb = k.opt(['herb'], 1, 2, 'tbsp')
      k.staple('oil', 2, 'tbsp')
      k.staple('salt', null, 'pinch')
      if (!stock.length) k.add(t('water'), 1, 'l')
      const veg = [main, ...more]
      const steps: string[] = []
      if (aromatics.length) steps.push(t('Gently fry {items} in a large pot with the oil for 5 minutes.', { items: listJoin(aromatics) }))
      steps.push(t('Add {items}, cut into equal pieces, and fry for 2 minutes.', { items: listJoin(veg) }))
      steps.push(t('Pour in {liquid} and simmer for 20 minutes until everything is soft.', { liquid: stock[0] ?? t('1 l of water') }))
      steps.push(cream.length ? t('Blend until smooth, stir in {items} and season with salt and pepper.', { items: listJoin(cream) }) : t('Blend until smooth (or leave it chunky) and season with salt and pepper.'))
      if (herb.length) steps.push(t('Serve with {items}.', { items: listJoin(herb) }))
      return { dish: cream.length ? t('Cream soup') : t('Vegetable soup'), description: t('A pot of soup that uses up vegetables before they go off.'), steps, prep: 15, cook: 30, tips: [t('Toasted bread or a spoon of yogurt on top makes it look finished on camera.')] }
    },
  },
  {
    id: 'toast',
    kind: 'savory',
    categories: ['breakfast', 'lunch'],
    when: (k) => k.has('bread') && k.has('cheese', 'cured', 'tomato', 'egg', 'saladveg'),
    build: (k) => {
      const bread = k.need(['bread'], 'bread', 8, 'pc', t('slices'))
      const toppings = [...k.opt(['cured'], 1, 120, 'g'), ...k.opt(['tomato', 'saladveg', 'greens'], 2, 150, 'g'), ...k.opt(['cheese'], 1, 150, 'g')]
      const egg = k.opt(['egg'], 1, 4, 'pc')
      const herb = k.opt(['herb'], 1, 2, 'tbsp')
      k.staple('olive-oil', 2, 'tbsp')
      const steps = [t('Preheat the oven (or grill) to 200 °C.'), t('Brush the slices of {bread} with a little oil.', { bread }), t('Top with {items}.', { items: listJoin(toppings) }), t('Bake for 8–10 minutes until the edges are crisp and any cheese has melted.')]
      if (egg.length) steps.push(t('Fry the eggs and put one on each toast.'))
      steps.push(herb.length ? t('Finish with {items}, salt and pepper.', { items: listJoin(herb) }) : t('Season with salt and pepper and serve.'))
      return { dish: t('Baked open toasts'), description: t('Crisp oven toasts with toppings from the fridge — ready in 15 minutes.'), steps, prep: 5, cook: 10, tips: [t('Day-old bread crisps better than fresh.')] }
    },
  },
  {
    id: 'salad',
    kind: 'savory',
    categories: ['lunch'],
    when: (k) => k.has('saladveg', 'greens'),
    build: (k) => {
      const base = k.need(['greens', 'saladveg'], 'lettuce', 150, 'g')
      const veg = k.opt(['saladveg', 'tomato', 'greens'], 3, 120, 'g')
      const egg = k.opt(['egg'], 1, 4, 'pc')
      const protein = k.opt(['chicken', 'fish', 'legume', 'cured'], 1, 200, 'g')
      const cheese = k.opt(['cheese'], 1, 100, 'g')
      const nuts = k.opt(['nut'], 1, 30, 'g')
      const citrus = k.opt(['citrus'], 1, 1, 'pc', { note: t('juice') })
      k.staple('olive-oil', 3, 'tbsp')
      k.staple('salt', null, 'pinch')
      const steps = [t('Wash and dry {items}.', { items: base })]
      if (veg.length) steps.push(t('Cut {items} into bite-size pieces.', { items: listJoin(veg) }))
      if (egg.length) steps.push(t('Boil the eggs for 9 minutes, cool them in cold water and quarter them.'))
      if (protein.length) steps.push(t('Prepare {items}: fry or warm it through and slice it.', { items: listJoin(protein) }))
      steps.push(t('Whisk the oil with {acid}, salt and pepper.', { acid: citrus[0] ?? t('1 tbsp vinegar') }))
      steps.push(t('Toss everything with the dressing{top}.', { top: [...cheese, ...nuts].length ? ' ' + t('and top with {items}', { items: listJoin([...cheese, ...nuts]) }) : '' }))
      return { dish: t('Fridge salad'), description: t('A fresh, crunchy salad from whatever vegetables are at home.'), steps, prep: 15, cook: egg.length ? 10 : 0, tips: [t('Dress the salad just before serving so it stays crisp.')] }
    },
  },
  {
    id: 'quesadilla',
    kind: 'savory',
    categories: ['lunch', 'snacks'],
    when: (k) => k.has('tortilla'),
    build: (k) => {
      const tortilla = k.need(['tortilla'], 'tortillas', 4, 'pc')
      const cheese = k.need(['cheese'], 'cheese', 200, 'g', t('grated'))
      const filling = [...k.opt(['chicken', 'meat', 'legume', 'cured'], 1, 200, 'g'), ...k.opt(['veg', 'saladveg', 'tomato'], 2, 100, 'g')]
      const steps = [t('Spread {filling} over half of each {tortilla} and cover with {cheese}.', { filling: filling.length ? listJoin(filling) : t('the filling'), tortilla, cheese }), t('Fold over and fry in a dry pan for 2–3 minutes per side until crisp and the cheese has melted.'), t('Cut into wedges and serve straight away.')]
      return { dish: t('Quesadillas'), description: t('Crisp folded tortillas with melted cheese — the fastest fridge rescue.'), steps, prep: 10, cook: 10, tips: [t('Press with a spatula for an even, golden crust.')] }
    },
  },
  {
    id: 'pancakes',
    kind: 'sweet',
    categories: ['breakfast', 'desserts'],
    when: (k) => k.has('flour') || (k.has('egg') && k.has('milk')),
    build: (k) => {
      const flour = k.need(['flour'], 'flour', 250, 'g')
      const egg = k.need(['egg'], 'eggs', 2, 'pc')
      const milk = k.need(['milk'], 'milk', 300, 'ml')
      k.add(t('baking powder'), 2, 'tsp')
      const sugar = k.opt(['sugar'], 1, 2, 'tbsp')
      const butter = k.opt(['butter'], 1, 30, 'g', { note: t('melted') })
      const fruit = k.opt(['berry', 'banana', 'fruit'], 1, 150, 'g', { exclude: ['lemon'] })
      const topping = [...k.opt(['honey', 'chocolate'], 1, null, '', { note: t('to serve') }), ...k.opt(['yogurt'], 1, 150, 'g', { note: t('to serve') })]
      const steps = [
        t('Whisk {flour}, the baking powder{sugar} and a pinch of salt in a bowl.', { flour, sugar: sugar.length ? ', ' + listJoin(sugar) : '' }),
        t('Whisk {milk} with {egg}{butter}, pour into the dry ingredients and stir until just combined — small lumps are fine.', { milk, egg, butter: butter.length ? ' ' + t('and the melted butter') : '' }),
        fruit.length ? t('Fry small ladlefuls in a lightly greased pan over medium heat, scatter {items} on top, and flip after 2 minutes when bubbles appear.', { items: listJoin(fruit) }) : t('Fry small ladlefuls in a lightly greased pan over medium heat and flip after 2 minutes when bubbles appear.'),
        topping.length ? t('Serve warm with {items}.', { items: listJoin(topping) }) : t('Serve warm.'),
      ]
      return { dish: t('Fluffy pancakes'), description: t('Thick, soft pancakes from basic ingredients — weekend breakfast in 25 minutes.'), steps, prep: 10, cook: 15, tips: [t('Overmixing makes pancakes tough — stop as soon as there’s no dry flour.')] }
    },
  },
  {
    id: 'banana-pancakes',
    kind: 'sweet',
    categories: ['breakfast'],
    when: (k) => k.has('banana') && k.has('egg'),
    build: (k) => {
      const banana = k.need(['banana'], 'bananas', 2, 'pc', t('very ripe'))
      const egg = k.need(['egg'], 'eggs', 3, 'pc')
      const dry = k.opt(['oats', 'flour'], 1, 4, 'tbsp')
      const extra = [...k.opt(['berry'], 1, 100, 'g'), ...k.opt(['chocolate', 'honey', 'nut'], 1, null, '', { note: t('to serve') })]
      const butter = k.opt(['butter', 'oil'], 1, 1, 'tbsp')
      const steps = [t('Mash {banana} with a fork and whisk in {egg}{dry}.', { banana, egg, dry: dry.length ? ' ' + t('and {items}', { items: listJoin(dry) }) : '' }), t('Fry small pancakes in a pan with {fat} over medium-low heat, 2 minutes per side.', { fat: butter[0] ?? t('a little oil') })]
      steps.push(extra.length ? t('Serve with {items}.', { items: listJoin(extra) }) : t('Serve warm.'))
      return { dish: t('Banana pancakes'), description: t('Naturally sweet pancakes that rescue overripe bananas.'), steps, prep: 5, cook: 10, tips: [t('Keep them small — they are softer than classic pancakes and easier to flip.')] }
    },
  },
  {
    id: 'crumble',
    kind: 'sweet',
    categories: ['desserts', 'baking'],
    when: (k) => k.has('fruit') && k.has('butter', 'flour', 'oats'),
    build: (k) => {
      const fruit = [k.need(['fruit'], 'apples', 700, 'g'), ...k.opt(['berry', 'fruit'], 1, 150, 'g', { exclude: ['lemon', 'orange'] })]
      const crumb = [k.need(['flour', 'oats'], 'flour', 120, 'g'), ...k.opt(['oats', 'nut'], 1, 50, 'g')]
      const butter = k.need(['butter'], 'butter', 100, 'g', t('cold'))
      const sugar = k.need(['sugar', 'honey'], 'sugar', 100, 'g')
      const serve = k.opt(['yogurt', 'cream'], 1, 200, 'g', { note: t('to serve') })
      const steps = [
        t('Preheat the oven to 190 °C.'),
        t('Cut {items} into pieces, toss with 2 tbsp of the {sugar} and spread in a baking dish.', { items: listJoin(fruit), sugar }),
        t('Rub {crumb}, {butter} and the rest of the {sugar} together into rough crumbs.', { crumb: listJoin(crumb), butter, sugar }),
        t('Scatter the crumbs over the fruit and bake for 30–35 minutes until golden and bubbling.'),
        serve.length ? t('Let it rest for 10 minutes and serve with {items}.', { items: listJoin(serve) }) : t('Let it rest for 10 minutes before serving.'),
      ]
      return { dish: t('Fruit crumble'), description: t('Warm fruit under a buttery crumble — forgiving and made for slow-motion spoon shots.'), steps, prep: 15, cook: 35, rest: 10, tips: [t('Keep the butter cold for a crunchier crumble.')] }
    },
  },
  {
    id: 'porridge',
    kind: 'sweet',
    categories: ['breakfast'],
    when: (k) => k.has('oats'),
    build: (k) => {
      const oats = k.need(['oats'], 'oats', 160, 'g')
      const liquid = k.need(['milk', 'yogurt'], 'milk', 600, 'ml')
      const fruit = k.opt(['berry', 'banana', 'fruit'], 2, 100, 'g', { exclude: ['lemon'] })
      const crunch = k.opt(['nut'], 1, 30, 'g')
      const sweet = k.opt(['honey', 'chocolate'], 1, 2, 'tbsp')
      const steps = [
        t('Bring {liquid} to a simmer with a pinch of salt.', { liquid }),
        t('Stir in {oats} and cook for 4–5 minutes, stirring, until creamy.', { oats }),
        sweet.length ? t('Sweeten with {items}.', { items: listJoin(sweet) }) : t('Sweeten to taste.'),
        fruit.length || crunch.length ? t('Top with {items} and serve.', { items: listJoin([...fruit, ...crunch]) }) : t('Serve warm.'),
      ]
      return { dish: t('Oat porridge'), description: t('Creamy porridge with toppings from the kitchen — breakfast in 10 minutes.'), steps, prep: 2, cook: 8, tips: [t('A pinch of salt makes porridge taste sweeter.')] }
    },
  },
  {
    id: 'smoothie',
    kind: 'sweet',
    categories: ['drinks', 'breakfast'],
    when: (k) => k.has('fruit') && k.has('milk', 'yogurt'),
    build: (k) => {
      const fruit = [k.need(['banana', 'berry', 'fruit'], 'bananas', 2, 'pc'), ...k.opt(['berry', 'fruit'], 1, 150, 'g', { exclude: ['lemon', 'orange'] })]
      const base = k.need(['yogurt', 'milk'], 'yogurt', 300, 'ml')
      const extra = [...k.opt(['oats'], 1, 3, 'tbsp'), ...k.opt(['greens'], 1, 30, 'g'), ...k.opt(['honey'], 1, 1, 'tbsp')]
      const steps = [t('Put {items} into a blender with a few ice cubes.', { items: listJoin([...fruit, base, ...extra]) }), t('Blend for about 1 minute until smooth; add a splash of water if it is too thick.'), t('Taste, adjust the sweetness and serve straight away.')]
      return { dish: t('Smoothie'), description: t('A thick, cold smoothie from fruit that needs using up.'), steps, prep: 5, cook: 0, tips: [t('Frozen fruit makes it thicker and colder without ice.')] }
    },
  },
]

function scaleQ(q: number | null, unit: string, factor: number) {
  if (q == null) return null
  if (unit === 'pc' || unit === 'clove') return Math.max(1, Math.round(q * factor))
  if (unit === 'tsp' || unit === 'tbsp') return round(q * factor * 2) / 2 || 0.5
  if (unit === 'l') return round(q * factor, 1)
  return round((q * factor) / 5) * 5 || round(q * factor, 1)
}

/** Composes recipe drafts from what is at home. Returns the best few, one per formula. */
export function composeFromPantry(have: HaveItem[], opts: { servings: number; kind: PantryKind; staples: boolean; limit?: number }): PantryIdea[] {
  const factor = opts.servings / 4
  const ideas: PantryIdea[] = []
  for (const f of FORMULAS) {
    if (opts.kind !== 'any' && f.kind !== opts.kind) continue
    const probe = new Kit(have, opts.staples)
    if (!f.when(probe)) continue
    const k = new Kit(have, opts.staples)
    const b = f.build(k)
    const used = [...k.used].filter((h) => !STAPLE_IDS.includes(h.entry?.id ?? '')).map((h) => h.name)
    if (used.length < 2 || k.missing.length > 2) continue
    const rescues = [...k.used].filter((h) => h.expiresInDays != null && h.expiresInDays <= 3).map((h) => h.name)
    const score = used.length * 2 - k.missing.length * 4 + rescues.length * 3
    const extras = used.filter((n) => !k.cores.includes(n))
    const mainNames = (extras.length ? extras : k.cores.slice(0, 1)).slice(0, 3)
    const ingredients: Ingredient[] = k.ings.map((i) => ({ id: uid('ing'), name: i.name, quantity: scaleQ(i.q, i.unit, factor), unit: i.unit, note: i.note, category: findPantryEntry(i.name)?.category ?? categorizeIngredient(i.name) }))
    const draft: RecipeDraft = {
      title: mainNames.length ? t('{dish} with {items}', { dish: b.dish, items: listJoin(mainNames) }) : b.dish,
      description: b.description,
      categories: f.categories,
      servings: opts.servings,
      prepMin: b.prep,
      cookMin: b.cook,
      restMin: b.rest ?? 0,
      difficulty: 'easy',
      ingredients,
      steps: b.steps.map((text) => ({ id: uid('stp'), text, durationMin: extractMinutes(text), tempC: extractTempC(text) })),
      tips: b.tips,
      substitutions: [],
      tags: [t('from the pantry'), f.id.replace('-', ' ')],
      notes: [
        t('Composed by the local engine from what you have at home (not AI). Quantities are a starting point — taste, adjust and test-cook before filming.'),
        k.missing.length ? t('To buy: {items}.', { items: k.missing.join(', ') }) : '',
      ].filter(Boolean).join('\n'),
    }
    ideas.push({ id: uid('pi'), formula: f.id, draft, used, missing: k.missing, rescues, score })
  }
  return ideas.sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 4)
}

/** Turns free-text names (from the pantry or typed) into composer input. */
export function toHaveItems(items: Array<{ name: string; expiresInDays?: number }>): HaveItem[] {
  return items.map((i) => ({ ...i, entry: findPantryEntry(i.name) }))
}
