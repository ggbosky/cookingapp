/** Food knowledge used by the local engine: categories, substitutions, flavour hints. */
import type { ShoppingCategory } from '@/data/schema'
import { normalize } from './utils'

const CATEGORY_WORDS: Record<ShoppingCategory, string[]> = {
  vegetables: ['onion', 'garlic', 'shallot', 'tomato', 'pepper', 'spinach', 'kale', 'carrot', 'potato', 'zucchini', 'courgette', 'cucumber', 'lettuce', 'leek', 'celery', 'broccoli', 'cauliflower', 'mushroom', 'eggplant', 'aubergine', 'pumpkin', 'squash', 'beet', 'cabbage', 'herb', 'basil', 'parsley', 'cilantro', 'coriander leaves', 'chive', 'dill', 'mint', 'rosemary', 'thyme', 'sage', 'avocado', 'corn', 'pea', 'chili', 'ginger', 'scallion', 'spring onion', 'cibule', 'česnek', 'rajče', 'paprika čerstvá', 'brambor', 'špenát', 'mrkev', 'bazalka', 'petržel'],
  fruits: ['strawberr', 'raspberr', 'blueberr', 'berry', 'berries', 'apple', 'pear', 'banana', 'lemon', 'lime', 'orange', 'mango', 'peach', 'cherry', 'cherries', 'grape', 'fig', 'plum', 'apricot', 'pineapple', 'passion fruit', 'pomegranate', 'kiwi', 'jahod', 'malin', 'borůvk', 'jablk', 'citron'],
  dairy: ['milk', 'cream', 'butter', 'cheese', 'mascarpone', 'ricotta', 'mozzarella', 'parmesan', 'parmigiano', 'yogurt', 'yoghurt', 'egg', 'creme fraiche', 'crème fraîche', 'feta', 'burrata', 'mléko', 'smetana', 'máslo', 'sýr', 'vejce', 'tvaroh', 'jogurt'],
  meat: ['chicken', 'beef', 'pork', 'bacon', 'pancetta', 'guanciale', 'ham', 'sausage', 'lamb', 'turkey', 'salmon', 'tuna', 'shrimp', 'prawn', 'fish', 'kuřecí', 'hovězí', 'vepřové', 'slanina', 'losos'],
  bakery: ['bread', 'baguette', 'brioche', 'ladyfinger', 'savoiardi', 'sponge', 'biscuit', 'cookie', 'cracker', 'tortilla', 'pita', 'bun', 'croissant', 'puff pastry', 'phyllo', 'piškot', 'chléb', 'rohlík'],
  'dry-goods': ['flour', 'sugar', 'rice', 'pasta', 'spaghetti', 'penne', 'gnocchi', 'oat', 'cocoa', 'chocolate', 'yeast', 'baking powder', 'baking soda', 'gelatin', 'cornstarch', 'starch', 'honey', 'syrup', 'maple', 'oil', 'olive oil', 'vinegar', 'stock', 'broth', 'nut', 'pistachio', 'almond', 'hazelnut', 'walnut', 'pecan', 'seed', 'coffee', 'espresso', 'matcha', 'tea', 'can', 'beans', 'chickpea', 'lentil', 'coconut', 'vanilla', 'jam', 'mouka', 'cukr', 'rýže', 'těstoviny', 'kakao', 'čokoláda', 'droždí', 'olej', 'káva', 'pistáci', 'mandl', 'oříšk'],
  spices: ['salt', 'pepper', 'cinnamon', 'nutmeg', 'paprika', 'cumin', 'turmeric', 'chili flakes', 'cardamom', 'clove', 'oregano', 'curry', 'saffron', 'star anise', 'allspice', 'sůl', 'pepř', 'skořice', 'kmín', 'muškátový'],
  other: [],
}

export function categorizeIngredient(name: string): ShoppingCategory {
  const n = normalize(name)
  // Specific overrides first
  if (/black pepper|white pepper|ground pepper|peppercorn/.test(n)) return 'spices'
  if (/bell pepper/.test(n)) return 'vegetables'
  if (/garlic clove|cloves? of garlic/.test(n)) return 'vegetables'
  if (/coconut milk|almond milk|oat milk/.test(n)) return 'dry-goods'
  if (/pistachio cream|pistachio paste|nutella|spread/.test(n)) return 'dry-goods'
  const order: ShoppingCategory[] = ['spices', 'dairy', 'meat', 'bakery', 'fruits', 'vegetables', 'dry-goods']
  for (const cat of order) {
    if (CATEGORY_WORDS[cat].some((w) => n.includes(normalize(w)))) return cat
  }
  return 'other'
}

const SUBSTITUTIONS: Array<[RegExp, string[]]> = [
  [/mascarpone/, ['Cream cheese + a splash of heavy cream (3:1)', 'Ricotta blended until smooth + 1 tbsp butter', 'Greek yogurt (lighter, tangier)']],
  [/heavy cream|whipping cream|double cream|smetana ke šlehání/, ['Coconut cream (dairy-free)', 'Milk + melted butter (3:1) — not for whipping', 'Evaporated milk']],
  [/butter/, ['Coconut oil (1:1, solid)', 'Plant-based butter block', 'Neutral oil (use 80% of the amount)']],
  [/\begg/, ['Flax egg: 1 tbsp ground flax + 3 tbsp water per egg', '50 g unsweetened apple sauce per egg (baking)', '60 g aquafaba per egg']],
  [/all-purpose flour|plain flour|wheat flour|hladká mouka/, ['Cake flour (lighter crumb)', '1:1 gluten-free flour blend', 'Spelt flour (nuttier)']],
  [/sugar/, ['Coconut sugar (1:1, darker)', 'Maple syrup (75%, reduce liquid)', 'Honey (75%, reduce liquid)']],
  [/milk/, ['Oat milk', 'Almond milk', 'Soy milk']],
  [/parmesan|parmigiano/, ['Pecorino Romano (saltier)', 'Grana Padano', 'Nutritional yeast (vegan)']],
  [/pistachio/, ['Hazelnuts', 'Almonds + a drop of almond extract', 'Pumpkin seeds (nut-free, green colour)']],
  [/ladyfinger|savoiardi|piškot/, ['Sponge cake strips', 'Butter biscuits', 'Pandoro slices']],
  [/espresso|coffee/, ['Strong instant coffee', 'Decaf espresso', 'Cold brew concentrate']],
  [/chocolate/, ['Cocoa powder + butter (3 tbsp + 1 tbsp per 30 g)', 'Carob (caffeine-free)', 'Different cocoa % chocolate']],
  [/cream cheese/, ['Mascarpone', 'Strained Greek yogurt (labneh)', 'Ricotta blended smooth']],
  [/garlic/, ['Garlic powder (⅛ tsp per clove)', 'Shallot', 'Roasted garlic paste']],
  [/gnocchi/, ['Short pasta (orecchiette, cavatelli)', 'Cauliflower gnocchi', 'Homemade ricotta gnudi']],
  [/yeast/, ['Instant yeast (use 75% of fresh yeast weight × 0.33)', 'Sourdough starter (adjust time)']],
  [/lemon/, ['Lime', 'White wine vinegar (for acidity only)', 'Citric acid pinch']],
  [/strawberr/, ['Raspberries', 'Cherries', 'Frozen berries (thawed, drained)']],
  [/pasta|spaghetti|penne|linguine|tagliatelle/, ['Gluten-free pasta', 'Whole wheat pasta', 'Zucchini noodles (lighter)']],
  [/honey/, ['Maple syrup', 'Agave syrup', 'Golden syrup']],
]

export function suggestSubstitutions(ingredient: string): string[] {
  const n = normalize(ingredient)
  for (const [re, opts] of SUBSTITUTIONS) if (re.test(n)) return opts
  return []
}

/** Colour hints of ingredients — used by the styling assistant and covers. */
const COLORS: Array<[RegExp, string, string]> = [
  [/pistachio|matcha|basil|spinach|herb|mint|avocado|pesto/, 'green', '#7D9A5A'],
  [/strawberr|raspberr|cherr|tomato|beet|pomegranate|chili/, 'red', '#B5443B'],
  [/chocolate|cocoa|coffee|espresso|caramel/, 'brown', '#5A3A2A'],
  [/lemon|egg yolk|saffron|turmeric|mango|corn|cheese/, 'yellow', '#E1B84B'],
  [/blueberr|plum|fig|ube|purple/, 'purple', '#5C4A72'],
  [/cream|mascarpone|ricotta|yogurt|milk|rice|white/, 'cream', '#F1EBDD'],
  [/cinnamon|bread|dough|crust|gnocchi|potato|pastry/, 'golden', '#C58B4B'],
  [/orange|carrot|pumpkin|squash|apricot|peach/, 'orange', '#D9823F'],
]

export function ingredientColors(names: string[]): Array<{ name: string; hex: string }> {
  const seen = new Map<string, string>()
  for (const n of names.map(normalize)) {
    for (const [re, name, hex] of COLORS) {
      if (re.test(n) && !seen.has(name)) seen.set(name, hex)
    }
  }
  return Array.from(seen, ([name, hex]) => ({ name, hex }))
}

export const PASSIVE_KEYWORDS = /(chill|refrigerat|fridge|freeze|set|rest|rise|proof|marinat|cool|soak|vychlad|lednic|odpočin|kynout)/i
export const OVEN_KEYWORDS = /(bake|roast|oven|broil|péct|trouba|upéct)/i
export const STOVE_KEYWORDS = /(boil|simmer|fry|sauté|saute|sear|cook|melt|whisk over|caramel|vařit|smažit|restovat|rozpustit)/i

/** Extracts a duration in minutes mentioned in a step, e.g. "bake for 25–30 minutes" → 28 */
export function extractMinutes(text: string): number | undefined {
  const t = text.toLowerCase()
  let m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:[-–]|to)\s*(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|h|hod(?:in|iny)?|minutes?|mins?|min|minut)/)
  if (m) {
    const a = Number(m[1].replace(',', '.'))
    const b = Number(m[2].replace(',', '.'))
    const v = (a + b) / 2
    return /^h|hod/.test(m[3]) ? Math.round(v * 60) : Math.round(v)
  }
  m = t.match(/(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|h\b|hod(?:in|iny|inu)?|minutes?|mins?|min\b|minut)/)
  if (m) {
    const v = Number(m[1].replace(',', '.'))
    return /^h|hod/.test(m[2]) ? Math.round(v * 60) : Math.round(v)
  }
  if (/overnight|přes noc/.test(t)) return 8 * 60
  return undefined
}

export function extractTempC(text: string): number | undefined {
  const m = text.match(/(\d{2,3})\s*°?\s*(C|F)\b/i) || text.match(/(\d{2,3})\s*°/)
  if (!m) return undefined
  const v = Number(m[1])
  if (m[2] && m[2].toUpperCase() === 'F') return Math.round((v - 32) / 1.8)
  return v
}
