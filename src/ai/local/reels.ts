/** Local (rule-based) reel concept, shotlist and storyboard generation from a specific recipe. */
import type { CameraAngle, CameraMove, Recipe, ReelConcept, ReelSettings, Scene, ShotPhase, ShotType, VisualStyle } from '@/data/schema'
import { OVEN_KEYWORDS, PASSIVE_KEYWORDS } from '@/lib/food'
import { normalize, pick, seeded, uid } from '@/lib/utils'
import type { ShotDraft } from '../types'
import { dishKind, keyIngredients, SIGNATURE_MOMENT } from './recipeKind'

export const LIGHTING: Record<VisualStyle, { main: string; hero: string }> = {
  'bright-airy': { main: 'Soft window light from the side, white bounce card opposite, slightly overexposed', hero: 'Diffused side light, white bounce, lift shadows — keep whites clean' },
  'dark-moody': { main: 'Single side light at 90°, black card opposite to deepen shadows', hero: 'Low-key side light from behind (8–10 o’clock), black flag, expose for highlights' },
  rustic: { main: 'Warm window light, slight backlight to show steam and texture', hero: 'Warm backlight at 10 o’clock, small reflector to open the front' },
  minimal: { main: 'Even, diffused top light, neutral white balance', hero: 'Large soft source from above-side, minimal shadows, clean negative space' },
  colorful: { main: 'Bright, even light, slightly higher saturation in camera', hero: 'Crisp side light with a reflector, punchy contrast' },
  editorial: { main: 'Directional daylight with defined shadows', hero: 'Hard-ish side light for graphic shadows, magazine-style framing' },
}

interface StepShotRule { re: RegExp; title: string; angle: CameraAngle; shotType: ShotType; movement: CameraMove; fps: number; phase: ShotPhase; setup: string; tip: string; weight: number }

const STEP_RULES: StepShotRule[] = [
  { re: /(pour|drizzle|nalij|zalij)/i, title: 'Pour', angle: 'side', shotType: 'close-up', movement: 'static', fps: 60, phase: 'prep', setup: 'counter · side', tip: 'Pour slowly from higher up; film at 60 fps and slow down to 50% in the edit.', weight: 3 },
  { re: /(whisk|beat|whip|cream together|šlehej|vyšlehej|ušlehej)/i, title: 'Whisk / whip', angle: '45-degree', shotType: 'close-up', movement: 'static', fps: 30, phase: 'prep', setup: 'counter · 45°', tip: 'Show the texture change: one take at the start, one at stiff peaks — lift the whisk to show the peak.', weight: 3 },
  { re: /(fold|stir|mix|combine|smíchej|vmíchej|promíchej)/i, title: 'Fold / mix', angle: 'top-down', shotType: 'close-up', movement: 'static', fps: 30, phase: 'prep', setup: 'counter · top-down', tip: 'Use a clean bowl edge; one or two slow folds are enough on camera.', weight: 2 },
  { re: /(chop|dice|slice|mince|grate|cut|nakrájej|nastrouhej|nasekej)/i, title: 'Knife work', angle: 'top-down', shotType: 'hands', movement: 'static', fps: 30, phase: 'prep', setup: 'board · top-down', tip: 'Keep fingertips tucked; film 3–4 confident cuts, not the whole pile.', weight: 2 },
  { re: /(dip|soak|namoč)/i, title: 'Dip', angle: '45-degree', shotType: 'close-up', movement: 'static', fps: 60, phase: 'assembly', setup: 'counter · 45°', tip: 'One quick dip per piece — show the colour change.', weight: 2 },
  { re: /(layer|spread|assemble|arrange|top with|vrstv|rozetři|poskládej)/i, title: 'Assemble', angle: 'top-down', shotType: 'medium', movement: 'static', fps: 30, phase: 'assembly', setup: 'counter · top-down', tip: 'Film each layer from the same locked-off position — perfect for a stop-motion style cut.', weight: 3 },
  { re: /(knead|roll out|shape|form|hněť|vyválej|tvaruj)/i, title: 'Shape the dough', angle: 'top-down', shotType: 'hands', movement: 'static', fps: 30, phase: 'prep', setup: 'board · top-down', tip: 'Dust flour from above in one take — it reads beautifully in backlight.', weight: 3 },
  { re: /(boil|simmer|bring to|vař)/i, title: 'Simmer', angle: '45-degree', shotType: 'close-up', movement: 'push-in', fps: 30, phase: 'cooking', setup: 'stove · 45°', tip: 'Backlight the pot to catch steam; slow push-in for 3 s.', weight: 2 },
  { re: /(fry|sear|sauté|saute|brown|toast|caramel|opeč|osmaž|zkaramelizuj)/i, title: 'Sizzle', angle: '45-degree', shotType: 'close-up', movement: 'static', fps: 30, phase: 'cooking', setup: 'stove · 45°', tip: 'Record the sound too — sizzle audio carries this shot.', weight: 3 },
  { re: /(melt|rozpusť)/i, title: 'Melt', angle: 'top-down', shotType: 'close-up', movement: 'static', fps: 30, phase: 'cooking', setup: 'stove · top-down', tip: 'Shoot a short time-lapse or two 2-second clips: solid → glossy.', weight: 2 },
  { re: /(sprinkle|dust|garnish|scatter|zest|posyp|ozdob)/i, title: 'Garnish', angle: 'macro', shotType: 'macro', movement: 'static', fps: 60, phase: 'serving', setup: 'table · hero', tip: 'Sprinkle from 30 cm above in slow motion; have a dark backdrop for contrast.', weight: 3 },
  { re: OVEN_KEYWORDS, title: 'Into the oven', angle: 'eye-level', shotType: 'medium', movement: 'static', fps: 30, phase: 'baking', setup: 'oven · eye-level', tip: 'Turn on the oven light; film through the door glass for the rise, then the door opening.', weight: 2 },
  { re: PASSIVE_KEYWORDS, title: 'Chill / rest transition', angle: 'eye-level', shotType: 'b-roll', movement: 'static', fps: 30, phase: 'b-roll', setup: 'fridge · eye-level', tip: 'Use a match cut: close the fridge, open it “hours later” in the next clip.', weight: 1 },
]

function ingredientsInStep(r: Recipe, text: string) {
  const t = normalize(text)
  return r.ingredients.filter((i) => t.includes(normalize(i.name).split(' ').slice(-1)[0])).map((i) => i.name)
}

function trimSentence(s: string, max = 90) {
  const first = s.split(/(?<=[.!?])\s/)[0]
  return first.length > max ? first.slice(0, max - 1).trimEnd() + '…' : first
}

export function buildShotlist(r: Recipe, settings: ReelSettings): ShotDraft[] {
  const kind = dishKind(r)
  const sig = SIGNATURE_MOMENT[kind]
  const light = LIGHTING[settings.visualStyle]
  const keys = keyIngredients(r, 6)
  const shots: ShotDraft[] = []

  // 1 — hook
  shots.push({
    title: 'Hook — ' + (settings.hookStyle === 'text' ? 'text over the money shot' : 'the money shot'),
    description: `${sig.action}. ${r.title} in its best moment.`,
    angle: sig.angle === 'macro' ? 'macro' : sig.angle,
    shotType: 'hero',
    movement: settings.pace === 'slow' ? 'push-in' : 'static',
    durationSec: 2,
    fps: sig.fps,
    lighting: light.hero,
    instructions: `Shoot this at the very end with the finished dish. ${sig.why} Do 3 takes; the first motion must happen within 0.5 s.`,
    note: settings.hookStyle === 'text' ? 'Leave negative space at the top for the hook text.' : '',
    phase: 'hook',
    setup: 'table · hero',
  })

  // 2 — ingredients flat-lay
  shots.push({
    title: 'Ingredient flat-lay',
    description: `All key ingredients arranged in small bowls: ${keys.join(', ')}.`,
    angle: 'top-down',
    shotType: 'wide',
    movement: settings.pace === 'fast' ? 'static' : 'slide',
    durationSec: 2,
    fps: 30,
    lighting: light.main,
    instructions: 'Use matching small bowls, leave gaps between them. Optional: hands place the last bowl into frame.',
    note: 'Shoot before anything is opened or measured.',
    phase: 'ingredients',
    setup: 'counter · top-down',
  })

  // 3 — process shots from steps
  const candidates: Array<ShotDraft & { weight: number; idx: number }> = []
  r.steps.forEach((step, idx) => {
    const rules = STEP_RULES.filter((rule) => rule.re.test(step.text))
    const rule = rules.sort((a, b) => b.weight - a.weight)[0]
    const ings = ingredientsInStep(r, step.text)
    if (!rule) {
      candidates.push({ title: `Step ${idx + 1}`, description: trimSentence(step.text), angle: '45-degree', shotType: 'medium', movement: 'static', durationSec: 2, fps: 30, lighting: light.main, instructions: 'Film the action that best shows progress in this step.', note: '', phase: 'prep', setup: 'counter · 45°', stepRef: step.id, weight: 1, idx })
      return
    }
    const subject = ings.length ? ings.slice(0, 3).join(' + ') : r.title.toLowerCase()
    candidates.push({
      title: `${rule.title} — ${subject}`,
      description: trimSentence(step.text),
      angle: rule.angle,
      shotType: rule.shotType,
      movement: rule.movement,
      durationSec: rule.fps >= 60 ? 2.5 : 2,
      fps: rule.fps,
      lighting: rule.phase === 'cooking' ? light.main + '; backlight to catch steam' : light.main,
      instructions: rule.tip,
      note: step.tempC ? `${step.tempC} °C` + (step.durationMin ? ` · ${step.durationMin} min` : '') : step.durationMin ? `${step.durationMin} min in the recipe — cut it to seconds on screen` : '',
      phase: rule.phase,
      setup: rule.setup,
      stepRef: step.id,
      weight: rule.weight,
      idx,
    })
    // Oven steps get a second "out of the oven" beat
    if (rule.re === OVEN_KEYWORDS) {
      candidates.push({ title: 'Out of the oven', description: `${r.title} comes out — show the colour and texture.`, angle: '45-degree', shotType: 'medium', movement: 'push-in', durationSec: 2, fps: 30, lighting: light.main, instructions: 'Oven gloves in neutral colour; place it down in one move, slow push-in.', note: '', phase: 'baking', setup: 'counter · 45°', stepRef: step.id, weight: 3, idx: idx + 0.5 })
    }
  })
  // Fit number of process shots to target length
  const fixedSec = 2 + 2 + 3 + 2.5 + (settings.targetLengthSec >= 30 ? 2 : 0)
  const perShot = settings.pace === 'fast' ? 1.5 : settings.pace === 'slow' ? 3 : 2.2
  const maxProcess = Math.max(3, Math.floor((settings.targetLengthSec - fixedSec) / perShot))
  let chosen = candidates
  if (candidates.length > maxProcess) {
    chosen = candidates.slice().sort((a, b) => b.weight - a.weight).slice(0, maxProcess).sort((a, b) => a.idx - b.idx)
  }
  for (const c of chosen) {
    const { weight: _w, idx: _i, ...shot } = c
    shots.push({ ...shot, durationSec: settings.pace === 'fast' ? Math.min(shot.durationSec, 1.5) : settings.pace === 'slow' ? shot.durationSec + 1 : shot.durationSec })
  }

  // 4 — serving & hero
  shots.push({
    title: 'Plating',
    description: `Final assembly / plating of ${r.title}${keys[0] ? ` with a finishing touch of ${keys[0].toLowerCase()}` : ''}.`,
    angle: '45-degree',
    shotType: 'medium',
    movement: 'static',
    durationSec: 2.5,
    fps: 30,
    lighting: light.hero,
    instructions: 'Wipe plate edges before rolling. Hands enter from the side, not from the camera.',
    note: '',
    phase: 'serving',
    setup: 'table · hero',
  })
  shots.push({
    title: 'Hero shot',
    description: `${r.title}, styled and finished — slow reveal.`,
    angle: kind === 'tart' || kind === 'salad-bowl' ? 'top-down' : kind === 'pancakes' || kind === 'drink' ? 'eye-level' : '45-degree',
    shotType: 'hero',
    movement: kind === 'tart' ? 'static' : 'push-in',
    durationSec: 3,
    fps: 30,
    lighting: light.hero,
    instructions: 'Lock the tripod, check the background for clutter, shoot 5 s so you can pick the best 3.',
    note: 'Also take 3–4 still photos here for the cover.',
    phase: 'final',
    setup: 'table · hero',
  })
  if (settings.targetLengthSec >= 30) {
    shots.push({
      title: 'Texture / first bite',
      description: `${sig.action} — close-up version for the ending.`,
      angle: 'macro',
      shotType: 'macro',
      movement: 'static',
      durationSec: 2,
      fps: 60,
      lighting: light.hero,
      instructions: 'Fill the frame with texture. This doubles as a loop back to the hook.',
      note: 'Loops well: end on the same motion as the hook.',
      phase: 'final',
      setup: 'table · hero',
    })
  }
  return shots
}

export function buildConcept(r: Recipe, s: ReelSettings, creatorName: string): ReelConcept {
  const rnd = seeded(r.id + s.videoType + s.hookStyle + s.pace)
  const kind = dishKind(r)
  const sig = SIGNATURE_MOMENT[kind]
  const keys = keyIngredients(r, 3)
  const total = (r.prepMin || 0) + (r.cookMin || 0)
  const timeClaim = total && total <= 30 ? `in ${total} minutes` : ''
  const titles = [
    `${r.title}${timeClaim ? ' ' + timeClaim : ''}`,
    `The ${r.title.toLowerCase()} I make on repeat`,
    `${r.title} — no fuss, all texture`,
    `You only need ${r.ingredients.length} ingredients for this ${r.title.toLowerCase()}`,
  ]
  const hooks: Record<string, string> = {
    visual: `Open on the money shot: ${sig.action.toLowerCase()}.`,
    text: `On-screen text over the hero shot: “${pick([`This ${r.title.toLowerCase()} is dangerously easy`, `Stop scrolling if you love ${keys[0]?.toLowerCase() ?? 'dessert'}`, `${r.ingredients.length} ingredients. Zero stress.`], rnd)}”`,
    curiosity: `Start with the unexpected ingredient or step: “I ${pick(['didn’t expect this to work', 'tried the internet’s trick', 'changed one thing'], rnd)}…” then cut to the result.`,
    emotional: `Open with the moment it’s shared or tasted — a reaction, a hand reaching in.`,
    product: `Start with the hero ingredient (${keys[0] ?? 'the key ingredient'}) close up, labels turned away.`,
    'close-up': `Extreme macro of the texture: ${sig.action.toLowerCase()}.`,
  }
  const structure = [
    `0–2 s · Hook: ${hooks[s.hookStyle]}`,
    `2–4 s · Ingredient flat-lay (${keys.join(', ')})`,
    `4–${Math.max(8, s.targetLengthSec - 7)} s · Process in ${s.pace === 'fast' ? 'quick 1–1.5 s cuts' : s.pace === 'slow' ? 'slow, satisfying 3 s shots with natural sound' : '2 s cuts'}, following the recipe`,
    `${Math.max(8, s.targetLengthSec - 7)}–${s.targetLengthSec - 2} s · Plating and hero shot`,
    `${s.targetLengthSec - 2}–${s.targetLengthSec} s · Texture close-up that loops back to the hook`,
  ]
  return {
    title: pick(titles, rnd),
    idea: `A ${s.targetLengthSec}-second ${s.videoType.replace('-', ' ')} for ${r.title}, built around one signature moment: ${sig.action.toLowerCase()}.`,
    concept: `${sig.why} The edit uses a ${s.editStyle.replace('-', ' ')} rhythm at ${s.pace} pace in ${s.orientation}, styled ${s.visualStyle.replace('-', ' ')}.${creatorName ? ` Keep ${creatorName}’s hands as the only “character”.` : ''}`,
    hook: hooks[s.hookStyle],
    openingScene: `${sig.action} — ${sig.angle.replace('-', ' ')} angle, ${sig.fps} fps.`,
    structure,
    closingScene: 'End on the texture close-up so the loop back to the hook feels seamless.',
    cta: pick([`Save this for your next ${r.categories[0] ?? 'cooking'} craving`, 'Full recipe in the caption — save it', `Comment “${r.title.split(' ')[0].toUpperCase()}” and I’ll send you the recipe`, 'Share it with the person who has to make this for you'], rnd),
    recommendedLengthSec: s.targetLengthSec,
  }
}

export function storyboardFromShots(shots: Array<{ id?: string; title: string; description: string; durationSec: number; phase: string }>, r?: Recipe): Scene[] {
  return shots.map((s) => ({
    id: uid('scn'),
    shotId: s.id,
    title: s.title,
    onScreenText: s.phase === 'hook' ? (r ? r.title : '') : s.phase === 'ingredients' && r ? `${r.ingredients.length} ingredients` : '',
    voiceover: '',
    durationSec: s.durationSec,
  }))
}
