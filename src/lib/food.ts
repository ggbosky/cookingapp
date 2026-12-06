/** Food knowledge used by the local engine: categories, substitutions, flavour hints. */
import type { ShoppingCategory } from '@/data/schema'
import { normalize } from './utils'
import { findPantryEntry } from './pantry'
import { t } from '@/i18n'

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
  const known = findPantryEntry(name)
  if (known && known.category !== 'other') return known.category
  const order: ShoppingCategory[] = ['spices', 'dairy', 'meat', 'bakery', 'fruits', 'vegetables', 'dry-goods']
  for (const cat of order) {
    if (CATEGORY_WORDS[cat].some((w) => n.includes(normalize(w)))) return cat
  }
  return 'other'
}

const SUBSTITUTIONS: Array<[RegExp, string[]]> = [
  [/mascarpone/, [t('Cream cheese + a splash of heavy cream (3:1)'), t('Ricotta blended until smooth + 1 tbsp butter'), t('Greek yogurt (lighter, tangier)')]],
  [/heavy cream|whipping cream|double cream|smetana|slehack/, [t('Coconut cream (dairy-free)'), t('Milk + melted butter (3:1) — not for whipping'), t('Evaporated milk')]],
  [/butter|maslo/, [t('Coconut oil (1:1, solid)'), t('Plant-based butter block'), t('Neutral oil (use 80% of the amount)')]],
  [/\begg|vejc|vajic|vajec/, [t('Flax egg: 1 tbsp ground flax + 3 tbsp water per egg'), t('50 g unsweetened apple sauce per egg (baking)'), t('60 g aquafaba per egg')]],
  [/all-purpose flour|plain flour|wheat flour|mouka|mouky/, [t('Cake flour (lighter crumb)'), t('1:1 gluten-free flour blend'), t('Spelt flour (nuttier)')]],
  [/sugar|cukr/, [t('Coconut sugar (1:1, darker)'), t('Maple syrup (75%, reduce liquid)'), t('Honey (75%, reduce liquid)')]],
  [/milk|mlek|mleko/, [t('Oat milk'), t('Almond milk'), t('Soy milk')]],
  [/parmesan|parmigiano|parmazan/, [t('Pecorino Romano (saltier)'), t('Grana Padano'), t('Nutritional yeast (vegan)')]],
  [/pistachio|pistaci|pistacie/, [t('Hazelnuts'), t('Almonds + a drop of almond extract'), t('Pumpkin seeds (nut-free, green colour)')]],
  [/ladyfinger|savoiardi|piskot/, [t('Sponge cake strips'), t('Butter biscuits'), t('Pandoro slices')]],
  [/espresso|coffee|kava|kavy/, [t('Strong instant coffee'), t('Decaf espresso'), t('Cold brew concentrate')]],
  [/chocolate|cokolad/, [t('Cocoa powder + butter (3 tbsp + 1 tbsp per 30 g)'), t('Carob (caffeine-free)'), t('Different cocoa % chocolate')]],
  [/cream cheese|lucin|smetanovy syr/, [t('Mascarpone'), t('Strained Greek yogurt (labneh)'), t('Ricotta blended smooth')]],
  [/garlic|cesnek/, [t('Garlic powder (⅛ tsp per clove)'), t('Shallot'), t('Roasted garlic paste')]],
  [/gnocchi|noky/, [t('Short pasta (orecchiette, cavatelli)'), t('Cauliflower gnocchi'), t('Homemade ricotta gnudi')]],
  [/yeast|drozdi|kvasnic/, [t('Instant yeast (use 75% of fresh yeast weight × 0.33)'), t('Sourdough starter (adjust time)')]],
  [/lemon|citron/, [t('Lime'), t('White wine vinegar (for acidity only)'), t('Citric acid pinch')]],
  [/strawberr|jahod/, [t('Raspberries'), t('Cherries'), t('Frozen berries (thawed, drained)')]],
  [/pasta|spaghetti|penne|linguine|tagliatelle|testovin|spaget/, [t('Gluten-free pasta'), t('Whole wheat pasta'), t('Zucchini noodles (lighter)')]],
  [/honey|\bmed\b/, [t('Maple syrup'), t('Agave syrup'), t('Golden syrup')]],
]

export function suggestSubstitutions(ingredient: string): string[] {
  const n = normalize(ingredient)
  for (const [re, opts] of SUBSTITUTIONS) if (re.test(n)) return opts
  return []
}

/** Colour hints of ingredients — used by the styling assistant and covers. */
const COLORS: Array<[RegExp, string, string]> = [
  [/pistachio|pistaci|matcha|bazalk|spenat|basil|spinach|herb|mint|avocado|pesto/, t('green'), '#7D9A5A'],
  [/strawberr|raspberr|jahod|malin|rajc|repa|granat|cherr|tomato|beet|pomegranate|chili/, t('red'), '#B5443B'],
  [/chocolate|cocoa|cokolad|kakao|kav|karamel|coffee|espresso|caramel/, t('brown'), '#5A3A2A'],
  [/lemon|citron|zloutk|egg yolk|saffron|turmeric|mango|corn|cheese/, t('yellow'), '#E1B84B'],
  [/blueberr|boruvk|svestk|plum|fig|ube|purple/, t('purple'), '#5C4A72'],
  [/cream|smetan|tvaroh|jogurt|mlek|ryze|mascarpone|ricotta|yogurt|milk|rice|white/, t('cream'), '#F1EBDD'],
  [/cinnamon|skoric|chleb|testo|brambor|bread|dough|crust|gnocchi|potato|pastry/, t('golden'), '#C58B4B'],
  [/orange|pomeranc|mrkev|dyne|merunk|carrot|pumpkin|squash|apricot|peach/, t('orange'), '#D9823F'],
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

export const PASSIVE_KEYWORDS = /(chill|refrigerat|fridge|freeze|set|rest|rise|proof|marinat|cool|soak|vychlad|chlad|lednic|odpočin|kyn|ztuhn|tuhn|mraz|přes noc)/i
export const OVEN_KEYWORDS = /(bake|roast|oven|broil|péct|peč|trou|zapéc|zapeč|gril)/i
export const STOVE_KEYWORDS = /(boil|simmer|fry|sauté|saute|sear|cook|melt|whisk over|caramel|vař|smaž|osmah|restuj|opeč|rozpus|karamel|probubl)/i

/** Extracts a duration in minutes mentioned in a step, e.g. "bake for 25–30 minutes" → 28 */
export function extractMinutes(text: string): number | undefined {
  const tt = text.toLowerCase()
  let m = tt.match(/(\d+(?:[.,]\d+)?)\s*(?:[-–]|to)\s*(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|h|hod(?:in|iny)?|minutes?|mins?|min|minut)/)
  if (m) {
    const a = Number(m[1].replace(',', '.'))
    const b = Number(m[2].replace(',', '.'))
    const v = (a + b) / 2
    return /^h|hod/.test(m[3]) ? Math.round(v * 60) : Math.round(v)
  }
  m = tt.match(/(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|h\b|hod(?:in|iny|inu)?|minutes?|mins?|min\b|minut)/)
  if (m) {
    const v = Number(m[1].replace(',', '.'))
    return /^h|hod/.test(m[2]) ? Math.round(v * 60) : Math.round(v)
  }
  if (/overnight|přes noc/.test(tt)) return 8 * 60
  return undefined
}

export function extractTempC(text: string): number | undefined {
  const m = text.match(/(\d{2,3})\s*°?\s*(C|F)\b/i) || text.match(/(\d{2,3})\s*°/)
  if (!m) return undefined
  const v = Number(m[1])
  if (m[2] && m[2].toUpperCase() === 'F') return Math.round((v - 32) / 1.8)
  return v
}
