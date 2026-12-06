/**
 * Demo content. Every record is flagged `isDemo: true` and can be removed in
 * Settings → Data → Remove demo content. Demo analytics are clearly marked
 * and excluded from AI context.
 */

import { addDays, format, subDays } from 'date-fns'
import { buildConcept, buildShotlist, storyboardFromShots } from '@/ai/local/reels'
import { shotsFromDrafts } from '@/services/reels'
import { nowIso } from '@/lib/utils'
import type { MediaAsset, ReelProject, TableName, TableRow } from '../schema'
import { storage } from '../store'
import { TABLE_NAMES } from '../schema'
import { DEMO_PHOTOS } from './photos'
import { DEMO_RECIPES } from './recipes'
import { t } from '@/i18n'

const d = (offset: number) => format(addDays(new Date(), offset), 'yyyy-MM-dd')
const past = (offset: number) => format(subDays(new Date(), offset), 'yyyy-MM-dd')

export async function seedDemo() {
  const now = nowIso()
  const stamp = <T extends object>(o: T) => ({ ...o, createdAt: now, updatedAt: now, isDemo: true })

  const media: MediaAsset[] = DEMO_PHOTOS.map((p) =>
    stamp({ id: p.id, name: p.name, kind: 'image' as const, mime: 'image/jpeg', size: p.size, width: p.width, height: p.height, category: p.category, tags: p.tags, recipeId: p.recipeId, status: 'reviewed' as const, favorite: false, notes: '', markers: [], storage: { type: 'url' as const, ref: p.file }, attribution: p.attribution }),
  )

  const recipes = DEMO_RECIPES.map((r) => ({ ...r, createdAt: now, updatedAt: now }))
  const byId = Object.fromEntries(recipes.map((r) => [r.id, r]))

  const baseSettings = { platform: 'instagram' as const, videoType: 'tutorial' as const, editStyle: 'fast-cuts' as const, pace: 'medium' as const, orientation: '9:16' as const, visualStyle: 'bright-airy' as const }
  const reelDefs: Array<Partial<ReelProject> & { id: string; recipeId: string; status: ReelProject['status'] }> = [
    { id: 'demo_reel_tiramisu', recipeId: 'demo_rec_tiramisu', status: 'ready_to_film', filmingDate: d(1), publishDate: d(3), settings: { ...baseSettings, targetLengthSec: 30, hookStyle: 'visual' } },
    { id: 'demo_reel_lava', recipeId: 'demo_rec_lava', status: 'editing', filmingDate: past(2), publishDate: d(5), settings: { ...baseSettings, targetLengthSec: 20, hookStyle: 'close-up', pace: 'fast', visualStyle: 'dark-moody' } },
    { id: 'demo_reel_cheesecake', recipeId: 'demo_rec_cheesecake', status: 'published', filmingDate: past(14), publishDate: past(10), settings: { ...baseSettings, targetLengthSec: 30, hookStyle: 'text' } },
    { id: 'demo_reel_pasta', recipeId: 'demo_rec_pasta', status: 'shopping', filmingDate: d(6), publishDate: d(8), settings: { ...baseSettings, targetLengthSec: 25, hookStyle: 'visual', pace: 'fast' } },
    { id: 'demo_reel_cinnamon', recipeId: 'demo_rec_cinnamon', status: 'planned', publishDate: d(12), deadline: d(12), settings: { ...baseSettings, targetLengthSec: 35, hookStyle: 'emotional', pace: 'slow', visualStyle: 'rustic' }, collaborationId: 'demo_col_flour' },
    { id: 'demo_reel_gnocchi', recipeId: 'demo_rec_gnocchi', status: 'idea', settings: { ...baseSettings, targetLengthSec: 30, hookStyle: 'visual' } },
  ]
  const reels: ReelProject[] = []
  const shots: TableRow<'shots'>[] = []
  for (const def of reelDefs) {
    const recipe = byId[def.recipeId]
    const settings = { ...baseSettings, targetLengthSec: 30, hookStyle: 'visual' as const, ...def.settings }
    const concept = { ...buildConcept(recipe, settings, ''), meta: { provider: 'local', isAI: false, at: now } }
    const drafts = buildShotlist(recipe, settings)
    const sh = shotsFromDrafts(def.id, drafts, true)
    if (def.status === 'editing' || def.status === 'published') sh.forEach((x, idx) => { x.status = def.status === 'editing' && idx === 3 ? 'retake' : 'done'; if (x.status === 'retake') x.takeNote = t('Focus missed on the pour — reshoot at 60 fps.') })
    shots.push(...sh)
    reels.push(stamp({
      title: recipe.title,
      storyboard: storyboardFromShots(sh, recipe),
      notes: def.id === 'demo_reel_tiramisu' ? t('Use the straight-sided glass dish so layers show. Buy fresh pistachios.') : '',
      filmingNotes: '',
      concept,
      ...def,
      settings,
      caption: def.status === 'published' ? { text: t('This strawberry cheesecake has been on repeat in my kitchen. ✨\n\nSave this for later 🍓\n\n#strawberrycheesecake #cheesecake #baking #foodreels'), short: t('This strawberry cheesecake has been on repeat. Save this for later.'), hashtags: ['#strawberrycheesecake', '#cheesecake', '#baking', '#foodreels'], language: 'en', tone: 'warm', meta: { provider: 'local', isAI: false, at: now } } : undefined,
      publishedUrl: def.status === 'published' ? 'https://www.instagram.com/' : undefined,
    }) as ReelProject)
  }

  // Demo analytics — clearly marked, never shown as real results
  const perf: TableRow<'performance'>[] = [
    { t: t('Strawberry Cheesecake'), reel: 'demo_reel_cheesecake', rec: 'demo_rec_cheesecake', ago: 10, v: 48200, r: 39100, l: 3120, c: 96, s: 2240, sh: 610, f: 312, w: 14.2, len: 30, hook: t('text'), cat: 'desserts' },
    { t: t('Brown Butter Cookies'), ago: 18, v: 31500, r: 26800, l: 2210, c: 71, s: 1460, sh: 380, f: 190, w: 11.8, len: 24, hook: t('close-up'), cat: 'baking' },
    { t: t('15-Minute Tomato Soup'), ago: 25, v: 12400, r: 10900, l: 640, c: 22, s: 310, sh: 45, f: 38, w: 9.6, len: 38, hook: t('text'), cat: 'lunch' },
    { t: t('Lemon Ricotta Pancakes'), ago: 33, v: 22800, r: 19400, l: 1490, c: 44, s: 980, sh: 205, f: 121, w: 12.1, len: 28, hook: t('visual'), cat: 'breakfast' },
    { t: t('Chocolate Mousse Cups'), ago: 41, v: 56300, r: 46900, l: 4020, c: 138, s: 3105, sh: 890, f: 455, w: 13.4, len: 22, hook: t('close-up'), cat: 'desserts' },
    { t: t('Garlic Butter Mushrooms'), ago: 48, v: 9800, r: 8700, l: 520, c: 18, s: 260, sh: 30, f: 21, w: 8.9, len: 45, hook: t('emotional'), cat: 'dinner' },
    { t: t('Pumpkin Spice Latte'), ago: 57, v: 18700, r: 16100, l: 1180, c: 39, s: 640, sh: 170, f: 88, w: 10.4, len: 18, hook: t('visual'), cat: 'drinks' },
    { t: t('Apple Crumble Bars'), ago: 66, v: 27900, r: 23300, l: 1830, c: 61, s: 1720, sh: 330, f: 160, w: 12.7, len: 32, hook: t('visual'), cat: 'baking' },
    { t: t('Creamy Tuscan Chicken'), ago: 74, v: 15200, r: 13300, l: 880, c: 35, s: 590, sh: 95, f: 64, w: 11.0, len: 41, hook: t('curiosity'), cat: 'dinner' },
  ].map((x, idx) => stamp({ id: `demo_perf_${idx}`, title: x.t, reelId: x.reel, recipeId: x.rec, platform: 'instagram' as const, publishedAt: past(x.ago), views: x.v, reach: x.r, likes: x.l, comments: x.c, saves: x.s, shares: x.sh, followersGained: x.f, avgWatchTimeSec: x.w, videoLengthSec: x.len, hookType: x.hook as any, category: x.cat as any, notes: '' }))

  const growth = [90, 75, 60, 45, 30, 15, 0].map((ago, idx) => stamp({ id: `demo_grw_${idx}`, date: past(ago), followers: [6120, 6390, 6710, 7020, 7480, 7910, 8240][idx] }))
  const goals = [
    stamp({ id: 'demo_goal_1', title: t('Reach 10,000 followers'), metric: 'followers' as const, target: 10000, deadline: d(90) }),
    stamp({ id: 'demo_goal_2', title: t('Publish 8 reels a month'), metric: 'monthly_reels' as const, target: 8 }),
  ]

  const collaborations = [
    stamp({ id: 'demo_col_flour', brand: t('Demo: Mill & Grain Flour'), contactName: t('Example Contact'), email: 'partnerships@example.com', product: t('Organic all-purpose flour'), fee: 12000, deadline: d(12), videosRequired: 1, storiesRequired: 3, terms: t('Example terms: 1 Reel + 3 Stories, product visible in the first 3 seconds, usage rights 3 months, mark as paid partnership.'), status: 'confirmed' as const, invoices: [{ id: 'demo_inv_1', number: t('DEMO-2026-014'), amount: 12000, issuedAt: past(3), dueAt: d(11), paid: false }], results: '', reelIds: ['demo_reel_cinnamon'] }),
    stamp({ id: 'demo_col_coffee', brand: t('Demo: Small Batch Coffee'), contactName: t('Example Contact'), email: 'hello@example.com', product: t('Espresso blend'), fee: 8000, deadline: d(30), videosRequired: 1, storiesRequired: 2, terms: t('Negotiating usage rights.'), status: 'negotiating' as const, invoices: [], results: '', reelIds: [] }),
  ]

  const insp = [
    stamp({ id: 'demo_insp_matcha', title: t('Latte art from above'), kind: 'image' as const, assetId: 'demo_med_matcha_art', source: 'Wikimedia Commons (CC)', note: t('Love the wooden tray framing — try for the iced matcha reel.'), categories: ['drinks'], tags: ['matcha', 'top-down', 'wood'], status: 'exploring' as const }),
    stamp({ id: 'demo_insp_pistachio', title: t('Raw pistachio texture'), kind: 'image' as const, assetId: 'demo_med_pistachios', source: 'Wikimedia Commons (CC)', note: t('Macro of shells as an opening shot for the tiramisu.'), categories: ['desserts'], tags: ['pistachio', 'macro'], status: 'used' as const, linkedRecipeId: 'demo_rec_tiramisu' }),
    stamp({ id: 'demo_insp_idea1', title: t('Tiramisu in a jar, 4 flavours'), kind: 'text' as const, source: t('My idea'), note: t('Classic, pistachio, matcha, strawberry — one reel, four jars, split-screen ending.'), categories: ['desserts'], tags: ['series', 'jars'], status: 'new' as const }),
    stamp({ id: 'demo_insp_idea2', title: t('Sunday brunch board'), kind: 'text' as const, source: t('My idea'), note: t('Shakshuka in the middle, cinnamon rolls, fruit — overhead build-up in stop motion.'), categories: ['breakfast'], tags: ['brunch', 'stop motion'], status: 'new' as const }),
    stamp({ id: 'demo_insp_link', title: t('Example: Pinterest board link'), kind: 'link' as const, url: 'https://www.pinterest.com/', platform: 'pinterest' as const, source: 'Pinterest', note: t('Example of a saved link. Cookflow does not download content from social platforms — add a screenshot or your own description.'), categories: ['styling'], tags: ['moodboard'], status: 'new' as const }),
    stamp({ id: 'demo_insp_cheese', title: t('Cheese-pull lighting reference'), kind: 'image' as const, assetId: 'demo_med_gnocchi_alt', source: 'Wikimedia Commons (CC)', note: t('Backlit steam — copy this for the baked gnocchi.'), categories: ['dinner'], tags: ['backlight', 'steam'], status: 'new' as const }),
  ]

  const moodboards = [
    stamp({
      id: 'demo_mood_winter',
      name: t('Winter desserts'),
      description: t('Warm neutrals, deep chocolate, a touch of green.'),
      items: [
        { id: 'mi1', kind: 'image' as const, assetId: 'demo_med_lava_alt', wide: true },
        { id: 'mi2', kind: 'palette' as const, colors: ['#3B2A22', '#C58B4B', '#EDE7DC', '#7D9A5A', '#F7F5F0'] },
        { id: 'mi3', kind: 'note' as const, text: t('Dark linen + matte stoneware. Steam in backlight. No glossy plates.') },
        { id: 'mi4', kind: 'image' as const, assetId: 'demo_med_tiramisu' },
        { id: 'mi5', kind: 'text' as const, text: t('Cosy · slow · textured') },
        { id: 'mi6', kind: 'image' as const, assetId: 'demo_med_cheesecake_alt' },
      ],
    }),
  ]

  const inventory = [
    stamp({ id: 'demo_inv_1', name: t('mascarpone'), quantity: 250, unit: 'g', expiresAt: d(1), category: 'dairy' as const, note: '' }),
    stamp({ id: 'demo_inv_2', name: t('eggs'), quantity: 6, unit: 'pc', expiresAt: d(9), category: 'dairy' as const, note: '' }),
    stamp({ id: 'demo_inv_3', name: t('all-purpose flour'), quantity: 1, unit: 'kg', category: 'dry-goods' as const, note: '' }),
    stamp({ id: 'demo_inv_4', name: t('dark chocolate'), quantity: 200, unit: 'g', expiresAt: d(120), category: 'dry-goods' as const, note: '70%' }),
    stamp({ id: 'demo_inv_5', name: t('heavy cream'), quantity: 200, unit: 'ml', expiresAt: d(2), category: 'dairy' as const, note: '' }),
    stamp({ id: 'demo_inv_6', name: t('parmesan'), quantity: 100, unit: 'g', expiresAt: d(20), category: 'dairy' as const, note: '' }),
    stamp({ id: 'demo_inv_7', name: t('garlic'), quantity: 8, unit: 'clove', category: 'vegetables' as const, note: '' }),
  ]

  const kitchen = [
    stamp({ id: 'demo_kit_1', name: t('White matte dinner plates'), type: 'plate' as const, color: 'white', material: 'ceramic', notes: t('Set of 4') }),
    stamp({ id: 'demo_kit_2', name: t('Charcoal stoneware side plates'), type: 'plate' as const, color: 'charcoal', material: 'stoneware', notes: '' }),
    stamp({ id: 'demo_kit_3', name: t('Straight tumbler glasses'), type: 'glass' as const, color: 'clear', material: 'glass', notes: t('Great for layered desserts') }),
    stamp({ id: 'demo_kit_4', name: t('Oat linen napkins'), type: 'linen' as const, color: 'beige', material: 'linen', notes: '' }),
    stamp({ id: 'demo_kit_5', name: t('Marble-look backdrop board'), type: 'surface' as const, color: 'white grey', material: 'vinyl', notes: t('60 × 90 cm') }),
    stamp({ id: 'demo_kit_6', name: t('Cast-iron skillet'), type: 'cookware' as const, color: 'black', material: t('cast iron'), notes: '' }),
    stamp({ id: 'demo_kit_7', name: t('LED panel with softbox'), type: 'light' as const, color: '', material: '', notes: '5600K' }),
    stamp({ id: 'demo_kit_8', name: t('Overhead phone tripod'), type: 'tripod' as const, color: 'black', material: '', notes: t('Arm for top-down') }),
  ]

  const prices = [
    ['mascarpone', 'kg', 316], [t('heavy cream'), 'l', 190], [t('pistachio cream'), 'kg', 1325], ['pistachios', 'kg', 1100], ['savoiardi', 'kg', 245], ['espresso', 'l', 120],
    ['butter', 'kg', 300], [t('dark chocolate'), 'kg', 460], ['eggs', 'pc', 6], [t('egg yolks'), 'pc', 6], ['sugar', 'kg', 45], [t('powdered sugar'), 'kg', 100], [t('all-purpose flour'), 'kg', 24],
    [t('cream cheese'), 'kg', 240], ['strawberries', 'kg', 225], ['parmesan', 'kg', 800], ['tagliatelle', 'kg', 112], ['garlic', 'pc', 1.5], ['mozzarella', 'kg', 160], ['passata', 'l', 50],
    [t('potato gnocchi'), 'kg', 88], ['milk', 'l', 26], [t('oat milk'), 'l', 55], ['matcha', 'kg', 3200], ['cinnamon', 'kg', 600], [t('brown sugar'), 'kg', 80], ['lemon', 'pc', 8], ['onion', 'pc', 5],
  ].map(([name, unit, price], idx) => stamp({ id: `demo_price_${idx}`, name: t(name as string), unit: unit as 'kg' | 'l' | 'pc', price: price as number }))

  const events = [
    stamp({ id: 'demo_evt_shop', title: t('Shopping for pistachio tiramisu'), date: d(0), time: '17:30', type: 'shopping' as const, reelId: undefined, notes: t('Pistachios, mascarpone, savoiardi'), done: false }),
    stamp({ id: 'demo_evt_call', title: t('Call with Mill & Grain (demo)'), date: d(4), time: '10:00', type: 'collab' as const, collaborationId: 'demo_col_flour', notes: t('Confirm hook and posting date'), done: false }),
  ]

  const collections = [
    stamp({ id: 'demo_col_nobake', name: t('No-bake desserts'), description: t('Make-ahead, fridge-set, film-friendly.'), recipeIds: ['demo_rec_tiramisu'] }),
    stamp({ id: 'demo_col_weeknight', name: t('Weeknight dinners'), description: t('Under 40 minutes.'), recipeIds: ['demo_rec_pasta', 'demo_rec_gnocchi', 'demo_rec_shakshuka'] }),
  ]

  const experiments = [
    stamp({ id: 'demo_exp_hook', title: t('Text hook vs. close-up hook'), hypothesis: t('Close-up texture hooks get more saves than text hooks for desserts.'), variable: t('Hook type'), metric: 'saves' as const, status: 'running' as const, startDate: past(60), variants: [{ id: 'v1', name: t('Text hook'), description: t('Big serif text over the hero shot'), recordIds: ['demo_perf_0', 'demo_perf_2'] }, { id: 'v2', name: t('Close-up hook'), description: t('Macro texture shot, no text'), recordIds: ['demo_perf_1', 'demo_perf_4'] }], conclusion: '' }),
  ]

  const write = async <T extends TableName>(tt: T, rows: TableRow<T>[]) => storage.bulkPut(tt, rows)
  await storage.transaction(async () => {
    await write('media', media)
    await write('recipes', recipes as TableRow<'recipes'>[])
    await write('reels', reels)
    await write('shots', shots)
    await write('performance', perf)
    await write('growth', growth)
    await write('goals', goals)
    await write('collaborations', collaborations)
    await write('inspiration', insp as TableRow<'inspiration'>[])
    await write('moodboards', moodboards)
    await write('inventory', inventory)
    await write('kitchen', kitchen)
    await write('prices', prices)
    await write('events', events as TableRow<'events'>[])
    await write('collections', collections)
    await write('experiments', experiments)
  })
  await storage.setMeta('demoSeeded', true)
}

export async function removeDemo() {
  for (const tt of TABLE_NAMES) {
    if (tt === 'settings') continue
    const rows = (await storage.getAll(tt)) as Array<{ id: string; isDemo?: boolean }>
    const ids = rows.filter((r) => r.isDemo).map((r) => r.id)
    if (ids.length) await storage.bulkDelete(tt, ids)
  }
  // unlink references from user's own records to removed demo records
  const reels = await storage.getAll('reels')
  for (const r of reels) if (r.recipeId?.startsWith('demo_') || r.collaborationId?.startsWith('demo_')) await storage.put('reels', { ...r, recipeId: r.recipeId?.startsWith('demo_') ? undefined : r.recipeId, collaborationId: r.collaborationId?.startsWith('demo_') ? undefined : r.collaborationId })
  await storage.setMeta('demoSeeded', false)
}

export async function countDemo() {
  let n = 0
  for (const tt of TABLE_NAMES) {
    if (tt === 'settings') continue
    n += ((await storage.getAll(tt)) as Array<{ isDemo?: boolean }>).filter((r) => r.isDemo).length
  }
  return n
}
