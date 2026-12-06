import type { BrandKit, Recipe, UserProfile } from '@/data/schema'
import { formatIngredientAmount } from '@/lib/units'
import { normalize, pick, seeded, uniq } from '@/lib/utils'
import type { CaptionOptions } from '../types'
import { keyIngredients } from './recipeKind'

const T = {
  en: {
    open: {
      warm: ['This {r} has been on repeat in my kitchen.', 'Made {r} today and the whole kitchen smells incredible.', 'Some recipes just feel like a hug — {r} is one of them.'],
      playful: ['Okay but have you tried {r} like this?', 'Plot twist: {r} is way easier than you think.', 'Warning: {r} disappears fast.'],
      elegant: ['{R}. Simple ingredients, careful technique.', 'A quiet little ritual: {r}.', '{R}, made slowly and properly.'],
      minimal: ['{R}.', '{R} — saved for later.', 'Today: {r}.'],
      educational: ['Here’s how to make {r} that turns out right every time.', '3 things that make {r} work — and the recipe.', 'The technique behind a great {r}:'],
    },
    body: ['{k1} and {k2} do all the work here.', 'Ready in about {t} minutes.', 'Serves {s}.', 'The texture is everything — don’t skip the {k2}.'],
    cta: { save: 'Save this for later', comment: 'Comment “{W}” and I’ll send you the recipe', share: 'Send this to someone who needs to make it for you', follow: 'Follow for more easy recipes', link: 'Full recipe at the link in bio' },
    ingredients: 'Ingredients ({s} servings):',
    method: 'Method:',
  },
  cs: {
    open: {
      warm: ['Tohle {r} teď dělám pořád dokola.', 'Dneska {r} a celá kuchyně krásně voní.', 'Některé recepty jsou jako objetí — {r} je jeden z nich.'],
      playful: ['Zkoušeli jste už {r} takhle?', 'Překvapení: {r} je mnohem jednodušší, než si myslíte.', 'Varování: {r} mizí neuvěřitelně rychle.'],
      elegant: ['{R}. Jednoduché suroviny, pečlivá technika.', 'Malý rituál: {r}.', '{R}, pomalu a pořádně.'],
      minimal: ['{R}.', '{R} — uložte si na později.', 'Dnes: {r}.'],
      educational: ['Takhle se dělá {r}, které se povede pokaždé.', '3 věci, díky kterým {r} funguje — a recept.', 'Technika za skvělým {r}:'],
    },
    body: ['{k1} a {k2} tu odvedou všechnu práci.', 'Hotovo zhruba za {t} minut.', 'Pro {s} osoby.', 'Textura je všechno — {k2} nevynechávejte.'],
    cta: { save: 'Uložte si recept na později', comment: 'Napište „{W}“ do komentářů a pošlu vám recept', share: 'Pošlete to někomu, kdo vám to má upéct', follow: 'Sledujte pro další jednoduché recepty', link: 'Celý recept najdete v odkazu v biu' },
    ingredients: 'Suroviny ({s} porce):',
    method: 'Postup:',
  },
}

const FOOD_EMOJI: Array<[RegExp, string]> = [
  [/chocolate|cocoa|čokol/, '🍫'], [/strawberr|jahod/, '🍓'], [/lemon|citron/, '🍋'], [/pistachio|pistác/, '💚'], [/coffee|espresso|káv/, '☕'],
  [/pasta|spaghetti|těstov/, '🍝'], [/cheese|sýr|mozzarell|parmesan/, '🧀'], [/cinnamon|skořic/, '🤎'], [/egg|vejce/, '🍳'], [/garlic|česnek/, '🧄'], [/bread|roll|chléb/, '🥐'], [/cake|dort|koláč|cheesecake/, '🍰'],
]
const GENERIC_EMOJI = ['✨', '🤍', '😍', '👩‍🍳', '🔥', '🍽️']

export function hashtagsFor(r: Recipe, brand: BrandKit, n: number, lang: 'en' | 'cs') {
  const base = r.tags.map((tt) => '#' + normalize(tt).replace(/[^a-z0-9]/g, ''))
  const cat = r.categories.map((c) => '#' + c)
  const ings = keyIngredients(r, 3).map((i) => '#' + normalize(i).replace(/[^a-z0-9]/g, ''))
  const title = '#' + normalize(r.title).replace(/[^a-z0-9]/g, '')
  const generic = lang === 'cs' ? ['#recepty', '#vareni', '#pečení', '#ceskejidlo', '#foodreels'] : ['#recipe', '#foodreels', '#easyrecipes', '#homemade', '#foodie']
  return uniq([...brand.defaultHashtags.map((h) => (h.startsWith('#') ? h : '#' + h)), title, ...base, ...ings, ...cat, ...generic]).filter((h) => h.length > 2).slice(0, n)
}

export function buildCaption(r: Recipe, o: CaptionOptions, profile: UserProfile, brand: BrandKit, fmtUnits: 'metric' | 'us' = 'metric') {
  const rnd = seeded(r.id + o.tone + o.language + o.length + o.cta)
  const tt = T[o.language]
  const [k1 = '', k2 = ''] = keyIngredients(r, 2)
  const fill = (s: string) =>
    s
      .replace('{r}', r.title.toLowerCase())
      .replace('{R}', r.title)
      .replace('{k1}', k1)
      .replace('{k2}', k2.toLowerCase())
      .replace('{t}', String((r.prepMin || 0) + (r.cookMin || 0)))
      .replace('{s}', String(r.servings))
      .replace('{W}', r.title.split(' ')[0].toUpperCase())
  const ws = o.useWritingStyle ? profile.writingStyle : undefined

  // emoji pool: from writing style, then food-related, then generic
  const pool = uniq([...(ws?.topEmojis ?? []), ...FOOD_EMOJI.filter(([re]) => re.test(normalize(r.title + ' ' + k1 + ' ' + k2))).map(([, e]) => e), ...GENERIC_EMOJI])
  const emojiCount = ws && o.useWritingStyle ? Math.round(ws.emojiPerCaption) : o.emojiCount
  const emoji = (i: number) => (i < emojiCount ? ' ' + pool[i % pool.length] : '')

  let opener = fill(pick(tt.open[o.tone], rnd))
  if (ws?.commonOpeners?.[0] && rnd() > 0.5) opener = `${ws.commonOpeners[0]} ${opener.charAt(0).toLowerCase()}${opener.slice(1)}`
  const parts: string[] = [opener + emoji(0)]
  const bodyCount = o.length === 'short' ? 0 : o.length === 'medium' ? 1 : 2
  const body = tt.body.slice().sort(() => rnd() - 0.5).slice(0, bodyCount).map(fill)
  if (body.length) parts.push(body.join(' ') + emoji(1))
  if (o.includeIngredients) {
    parts.push([fill(tt.ingredients), ...r.ingredients.map((i) => `• ${[formatIngredientAmount(i.quantity, i.unit, fmtUnits), i.name].filter(Boolean).join(' ')}`)].join('\n'))
  }
  if (o.includeMethod) {
    parts.push([tt.method, ...r.steps.map((s, i) => `${i + 1}. ${s.text}`)].join('\n'))
  }
  parts.push(fill(tt.cta[o.cta]) + emoji(2))
  const signOff = brand.signOff || ws?.commonClosers?.[0]
  if (signOff && o.length !== 'short') parts.push(signOff)
  const tags = hashtagsFor(r, brand, o.hashtagCount, o.language)
  const sep = ws ? (ws.usesLineBreaks ? '\n\n' : ' ') : '\n\n'
  const text = parts.join(sep) + (tags.length ? '\n\n' + tags.join(' ') : '')
  const short = `${opener}${emoji(0)} ${fill(tt.cta[o.cta])}`
  return { text, short, hashtags: tags, language: o.language, tone: o.tone }
}
