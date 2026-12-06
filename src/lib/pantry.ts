/**
 * Catalogue of everyday ingredients for the “What’s at home” picker.
 *
 * Emoji are plain Unicode characters, so every system draws them with its own
 * emoji font (Apple Color Emoji on iPhone and Mac, Segoe on Windows, Noto on Android).
 * No image files are bundled.
 */
import type { ShoppingCategory } from '@/data/schema'
import { lang } from '@/i18n'
import { normalize } from './utils'

export type PantryRole =
  | 'egg' | 'milk' | 'cream' | 'butter' | 'cheese' | 'hardcheese' | 'yogurt'
  | 'pasta' | 'rice' | 'potato' | 'flour' | 'oats' | 'bread' | 'tortilla' | 'sugar' | 'chocolate' | 'honey'
  | 'onion' | 'garlic' | 'tomato' | 'veg' | 'greens' | 'saladveg' | 'herb'
  | 'fruit' | 'banana' | 'berry' | 'citrus'
  | 'meat' | 'chicken' | 'cured' | 'fish' | 'legume' | 'nut' | 'stock' | 'oil' | 'spice'

export interface PantryEntry {
  id: string
  cs: string
  en: string
  emoji: string
  category: ShoppingCategory
  /** ASCII stems matched against a normalised name (diacritics removed). */
  stems: RegExp
  roles: PantryRole[]
  /** Offered as a quick-pick tile. */
  common?: boolean
}

const e = (id: string, cs: string, en: string, emoji: string, category: ShoppingCategory, stems: RegExp, roles: PantryRole[], common = true): PantryEntry => ({ id, cs, en, emoji, category, stems, roles, common })

/** Order matters: specific entries come before general ones (peanut butter before butter). */
export const PANTRY_CATALOG: PantryEntry[] = [
  // Dairy & eggs
  e('eggs', 'vejce', 'eggs', '🥚', 'dairy', /vejc|vajec|vajic|vajick|\beggs?\b/, ['egg']),
  e('peanut-butter', 'arašídové máslo', 'peanut butter', '🥜', 'dry-goods', /arasidov|peanut butter/, ['nut'], false),
  e('coconut-milk', 'kokosové mléko', 'coconut milk', '🥥', 'dry-goods', /kokosov\w* mlek|coconut milk/, ['cream'], false),
  e('mascarpone', 'mascarpone', 'mascarpone', '🫙', 'dairy', /mascarpone|ricott|cream cheese|krem\w* syr|lucin/, ['cream'], false),
  e('milk', 'mléko', 'milk', '🥛', 'dairy', /mlek|mleko|\bmilk\b/, ['milk']),
  e('cream', 'smetana', 'cream', '🥛', 'dairy', /smetan|\bcream\b|creme fraiche/, ['cream']),
  e('butter', 'máslo', 'butter', '🧈', 'dairy', /masl|butter/, ['butter']),
  e('yogurt', 'jogurt', 'yogurt', '🫙', 'dairy', /jogurt|yog(h)?urt|skyr/, ['yogurt']),
  e('quark', 'tvaroh', 'quark', '🫙', 'dairy', /tvaroh|quark|cottage/, ['yogurt'], false),
  e('parmesan', 'parmazán', 'parmesan', '🧀', 'dairy', /parmaz|parmes|grana|pecorin/, ['cheese', 'hardcheese']),
  e('mozzarella', 'mozzarella', 'mozzarella', '🧀', 'dairy', /mozzar|burrat/, ['cheese']),
  e('feta', 'feta', 'feta', '🧀', 'dairy', /\bfeta\b|balkan|halloumi/, ['cheese']),
  e('cheese', 'sýr', 'cheese', '🧀', 'dairy', /\bsyr(?!up)|cheese|eidam|gouda|emental|cheddar|hermelin/, ['cheese']),

  // Vegetables & herbs
  e('onion', 'cibule', 'onion', '🧅', 'vegetables', /cibul|onion|salotk|shallot/, ['onion']),
  e('garlic', 'česnek', 'garlic', '🧄', 'vegetables', /cesnek|cesnak|garlic/, ['garlic']),
  e('tomatoes', 'rajčata', 'tomatoes', '🍅', 'vegetables', /rajc|tomat|passat|protlak/, ['tomato', 'saladveg']),
  e('potatoes', 'brambory', 'potatoes', '🥔', 'vegetables', /brambor|potato/, ['potato']),
  e('carrot', 'mrkev', 'carrot', '🥕', 'vegetables', /mrkev|mrkv|carrot/, ['veg']),
  e('paprika-spice', 'mletá paprika', 'paprika', '🌶️', 'spices', /(mleta|uzena|sladka) paprik|paprika powder|smoked paprika/, ['spice'], false),
  e('bell-pepper', 'paprika', 'bell pepper', '🫑', 'vegetables', /paprik|bell pepper|capsicum/, ['veg', 'saladveg']),
  e('cucumber', 'okurka', 'cucumber', '🥒', 'vegetables', /okurk|cucumber/, ['saladveg']),
  e('zucchini', 'cuketa', 'zucchini', '🥒', 'vegetables', /cuket|zucchin|courgette/, ['veg']),
  e('broccoli', 'brokolice', 'broccoli', '🥦', 'vegetables', /brokol|broccol|kvetak|cauliflower/, ['veg']),
  e('mushrooms', 'žampiony', 'mushrooms', '🍄', 'vegetables', /zampion|houb|mushroom/, ['veg']),
  e('spinach', 'špenát', 'spinach', '🥬', 'vegetables', /spenat|spinach|kapust|kale/, ['greens', 'veg']),
  e('lettuce', 'listový salát', 'lettuce', '🥬', 'vegetables', /listov\w* salat|hlavkov|ledov\w* salat|rukol|lettuce|rocket|arugula/, ['greens', 'saladveg']),
  e('cabbage', 'zelí', 'cabbage', '🥬', 'vegetables', /\bzeli\b|cabbage/, ['veg'], false),
  e('leek', 'pórek', 'leek', '🥬', 'vegetables', /porek|leek/, ['veg', 'onion'], false),
  e('eggplant', 'lilek', 'eggplant', '🍆', 'vegetables', /lilek|eggplant|aubergine/, ['veg'], false),
  e('corn', 'kukuřice', 'sweetcorn', '🌽', 'vegetables', /kukuric|corn\b|sweetcorn/, ['veg', 'saladveg']),
  e('peas', 'hrášek', 'peas', '🫛', 'vegetables', /hrasek|hrase|\bpeas\b/, ['veg'], false),
  e('pumpkin', 'dýně', 'pumpkin', '🎃', 'vegetables', /dyn|pumpkin|squash/, ['veg'], false),
  e('avocado', 'avokádo', 'avocado', '🥑', 'vegetables', /avokad|avocado/, ['saladveg']),
  e('chilli', 'chilli', 'chilli', '🌶️', 'vegetables', /chil+i|jalapen/, ['spice'], false),
  e('ginger', 'zázvor', 'ginger', '🫚', 'vegetables', /zazvor|ginger/, ['spice'], false),
  e('herbs', 'čerstvé bylinky', 'fresh herbs', '🌿', 'vegetables', /bylin|bazalk|petrzel|pazitk|kopr|koriandr|mat[ay]\b|herb|basil|parsley|chive|dill|cilantro|mint/, ['herb']),

  // Fruit
  e('lemon', 'citron', 'lemon', '🍋', 'fruits', /citron|limet|lemon|lime/, ['citrus', 'fruit']),
  e('apples', 'jablka', 'apples', '🍎', 'fruits', /jablk|jablec|apple/, ['fruit']),
  e('pears', 'hrušky', 'pears', '🍐', 'fruits', /hrusk|pears?\b/, ['fruit'], false),
  e('bananas', 'banány', 'bananas', '🍌', 'fruits', /banan/, ['fruit', 'banana']),
  e('strawberries', 'jahody', 'strawberries', '🍓', 'fruits', /jahod|strawberr/, ['fruit', 'berry']),
  e('blueberries', 'borůvky', 'blueberries', '🫐', 'fruits', /boruvk|blueberr|lesni ovoce|berries|malin|raspberr|ostruzin/, ['fruit', 'berry']),
  e('orange', 'pomeranče', 'oranges', '🍊', 'fruits', /pomeranc|mandarink|orange|clementin/, ['fruit', 'citrus'], false),
  e('peaches', 'broskve', 'peaches', '🍑', 'fruits', /broskv|merunk|peach|apricot|nektarink/, ['fruit'], false),
  e('cherries', 'třešně', 'cherries', '🍒', 'fruits', /tresn|visn|cherr/, ['fruit', 'berry'], false),
  e('grapes', 'hroznové víno', 'grapes', '🍇', 'fruits', /hrozn|grape/, ['fruit'], false),
  e('mango', 'mango', 'mango', '🥭', 'fruits', /mango/, ['fruit'], false),
  e('pineapple', 'ananas', 'pineapple', '🍍', 'fruits', /ananas|pineapple/, ['fruit'], false),
  e('kiwi', 'kiwi', 'kiwi', '🥝', 'fruits', /kiwi/, ['fruit'], false),
  e('coconut', 'kokos', 'coconut', '🥥', 'dry-goods', /kokos|coconut/, ['nut'], false),

  // Meat & fish
  e('chicken', 'kuřecí maso', 'chicken', '🍗', 'meat', /kure|kurec|kurat|chicken|krut|turkey/, ['meat', 'chicken']),
  e('bacon', 'slanina', 'bacon', '🥓', 'meat', /slanin|bacon|pancett|guancial/, ['meat', 'cured']),
  e('ham', 'šunka', 'ham', '🍖', 'meat', /sunk|\bham\b|prosciut/, ['meat', 'cured']),
  e('sausage', 'klobása', 'sausage', '🌭', 'meat', /klobas|park[yu]|sausage|chorizo/, ['meat', 'cured']),
  e('minced', 'mleté maso', 'minced meat', '🥩', 'meat', /mlet\w* maso|minced|ground (beef|pork|meat)/, ['meat']),
  e('beef', 'hovězí maso', 'beef', '🥩', 'meat', /hovez|vepr|beef|pork|steak|jehnec|lamb/, ['meat']),
  e('salmon', 'losos', 'salmon', '🐟', 'meat', /losos|salmon|treska|\bcod\b|pstruh|trout|ryb|fish/, ['fish']),
  e('tuna', 'tuňák', 'tuna', '🐟', 'meat', /tunak|tuna/, ['fish']),
  e('shrimp', 'krevety', 'shrimp', '🦐', 'meat', /krevet|shrimp|prawn/, ['fish'], false),
  e('tofu', 'tofu', 'tofu', '🫘', 'other', /tofu|tempeh/, ['legume'], false),

  // Pantry
  e('pasta', 'těstoviny', 'pasta', '🍝', 'dry-goods', /testovin|spaget|penne|pasta|tagliatel|rigaton|fusil|farfal|nudl|noodle|linguin/, ['pasta']),
  e('rice', 'rýže', 'rice', '🍚', 'dry-goods', /ryz|\brice\b|risott|basmati|jasmin/, ['rice']),
  e('flour', 'mouka', 'flour', '🌾', 'dry-goods', /mouk|flour/, ['flour']),
  e('oats', 'ovesné vločky', 'oats', '🥣', 'dry-goods', /vlock|\boats?\b|granol|musli|muesli/, ['oats']),
  e('bread', 'chléb', 'bread', '🍞', 'bakery', /chleb|toast|bread|veka|rohlik|bageta|baguette|houska/, ['bread']),
  e('tortillas', 'tortilly', 'tortillas', '🫓', 'bakery', /tortil|wrap|pita|plack/, ['tortilla'], false),
  e('sugar', 'cukr', 'sugar', '🍬', 'dry-goods', /cukr|sugar/, ['sugar']),
  e('honey', 'med', 'honey', '🍯', 'dry-goods', /\bmed\b|medu\b|honey|javorov|maple|sirup|syrup/, ['honey']),
  e('chocolate', 'čokoláda', 'chocolate', '🍫', 'dry-goods', /cokol|chocolat|kakao|cocoa|nutell/, ['chocolate']),
  e('nuts', 'ořechy', 'nuts', '🥜', 'dry-goods', /orech|orisk|\bnuts?\b|walnut|hazelnut|mandl|almond|pistac|pistach|kesu|cashew|semin|seeds/, ['nut']),
  e('beans', 'fazole', 'beans', '🫘', 'dry-goods', /fazol|bean|cizrn|chickpea|cock[ay]\b|cocku|lentil/, ['legume']),
  e('stock', 'vývar', 'stock', '🍲', 'dry-goods', /vyvar|bujon|stock|broth/, ['stock'], false),
  e('olive-oil', 'olivový olej', 'olive oil', '🫒', 'dry-goods', /olivov|olive|oliv/, ['oil']),
  e('oil', 'olej', 'oil', '🫗', 'dry-goods', /olej|\boil\b/, ['oil'], false),
  e('coffee', 'káva', 'coffee', '☕', 'dry-goods', /kava|kavu|coffee|espresso/, [], false),
  e('cinnamon', 'skořice', 'cinnamon', '🪵', 'spices', /skoric|cinnamon/, ['spice'], false),
  e('salt', 'sůl', 'salt', '🧂', 'spices', /\bsul\b|\bsoli?\b|\bsalt\b/, ['spice'], false),
  e('pepper', 'pepř', 'black pepper', '🧂', 'spices', /\bpepr|black pepper|peppercorn/, ['spice'], false),
]

const BY_ID = new Map(PANTRY_CATALOG.map((x) => [x.id, x]))
export const pantryEntry = (id: string) => BY_ID.get(id)

const CATEGORY_EMOJI: Record<ShoppingCategory, string> = {
  vegetables: '🥬', fruits: '🍎', dairy: '🧀', meat: '🥩', bakery: '🍞', 'dry-goods': '🫙', spices: '🧂', other: '🍽️',
}

/** The catalogue entry a free-text ingredient name refers to, if any. */
export function findPantryEntry(name: string): PantryEntry | undefined {
  const n = normalize(name)
  if (!n) return undefined
  return PANTRY_CATALOG.find((x) => x.stems.test(n) || normalize(x.cs) === n || normalize(x.en) === n)
}

export function pantryName(entry: PantryEntry) {
  return lang === 'cs' ? entry.cs : entry.en
}

/** An emoji for any ingredient name, falling back to its shopping category. */
export function ingredientEmoji(name: string, category?: ShoppingCategory) {
  return findPantryEntry(name)?.emoji ?? CATEGORY_EMOJI[category ?? 'other']
}

/** Staples most kitchens have; the composer may assume them when the user says so. */
export const STAPLE_IDS = ['salt', 'pepper', 'oil']
