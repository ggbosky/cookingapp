/** Local (rule-based) reel concept, shotlist and storyboard generation from a specific recipe. */

import type { CameraAngle, CameraMove, Recipe, ReelConcept, ReelSettings, Scene, ShotPhase, ShotType, VisualStyle } from '@/data/schema'
import { OVEN_KEYWORDS, PASSIVE_KEYWORDS } from '@/lib/food'
import { labelize, normalize, pick, seeded, uid } from '@/lib/utils'
import type { ShotDraft } from '../types'
import { dishKind, keyIngredients, SIGNATURE_MOMENT } from './recipeKind'
import { t } from '@/i18n'

export const LIGHTING: Record<VisualStyle, { main: string; hero: string }> = {
  'bright-airy': { main: t('Soft window light from the side, white bounce card opposite, slightly overexposed'), hero: t('Diffused side light, white bounce, lift shadows — keep whites clean') },
  'dark-moody': { main: t('Single side light at 90°, black card opposite to deepen shadows'), hero: t('Low-key side light from behind (8–10 o’clock), black flag, expose for highlights') },
  rustic: { main: t('Warm window light, slight backlight to show steam and texture'), hero: t('Warm backlight at 10 o’clock, small reflector to open the front') },
  minimal: { main: t('Even, diffused top light, neutral white balance'), hero: t('Large soft source from above-side, minimal shadows, clean negative space') },
  colorful: { main: t('Bright, even light, slightly higher saturation in camera'), hero: t('Crisp side light with a reflector, punchy contrast') },
  editorial: { main: t('Directional daylight with defined shadows'), hero: t('Hard-ish side light for graphic shadows, magazine-style framing') },
}

interface StepShotRule { re: RegExp; title: string; angle: CameraAngle; shotType: ShotType; movement: CameraMove; fps: number; phase: ShotPhase; setup: string; tip: string; weight: number }

const STEP_RULES: StepShotRule[] = [
  { re: /(pour|drizzle|nalij|zalij)/i, title: t('Pour'), angle: 'side', shotType: 'close-up', movement: 'static', fps: 60, phase: 'prep', setup: t('counter · side'), tip: t('Pour slowly from higher up; film at 60 fps and slow down to 50% in the edit.'), weight: 3 },
  { re: /(whisk|beat|whip|cream together|šlehej|vyšlehej|ušlehej)/i, title: t('Whisk / whip'), angle: '45-degree', shotType: 'close-up', movement: 'static', fps: 30, phase: 'prep', setup: t('counter · 45°'), tip: t('Show the texture change: one take at the start, one at stiff peaks — lift the whisk to show the peak.'), weight: 3 },
  { re: /(fold|stir|mix|combine|smíchej|vmíchej|promíchej)/i, title: t('Fold / mix'), angle: 'top-down', shotType: 'close-up', movement: 'static', fps: 30, phase: 'prep', setup: t('counter · top-down'), tip: t('Use a clean bowl edge; one or two slow folds are enough on camera.'), weight: 2 },
  { re: /(chop|dice|slice|mince|grate|cut|nakrájej|nastrouhej|nasekej)/i, title: t('Knife work'), angle: 'top-down', shotType: 'hands', movement: 'static', fps: 30, phase: 'prep', setup: t('board · top-down'), tip: t('Keep fingertips tucked; film 3–4 confident cuts, not the whole pile.'), weight: 2 },
  { re: /(dip|soak|namoč)/i, title: t('Dip'), angle: '45-degree', shotType: 'close-up', movement: 'static', fps: 60, phase: 'assembly', setup: t('counter · 45°'), tip: t('One quick dip per piece — show the colour change.'), weight: 2 },
  { re: /(layer|spread|assemble|arrange|top with|vrstv|rozetři|poskládej)/i, title: t('Assemble'), angle: 'top-down', shotType: 'medium', movement: 'static', fps: 30, phase: 'assembly', setup: t('counter · top-down'), tip: t('Film each layer from the same locked-off position — perfect for a stop-motion style cut.'), weight: 3 },
  { re: /(knead|roll out|shape|form|hněť|vyválej|tvaruj)/i, title: t('Shape the dough'), angle: 'top-down', shotType: 'hands', movement: 'static', fps: 30, phase: 'prep', setup: t('board · top-down'), tip: t('Dust flour from above in one take — it reads beautifully in backlight.'), weight: 3 },
  { re: /(boil|simmer|bring to|vař)/i, title: t('Simmer'), angle: '45-degree', shotType: 'close-up', movement: 'push-in', fps: 30, phase: 'cooking', setup: t('stove · 45°'), tip: t('Backlight the pot to catch steam; slow push-in for 3 s.'), weight: 2 },
  { re: /(fry|sear|sauté|saute|brown|toast|caramel|opeč|osmaž|zkaramelizuj)/i, title: t('Sizzle'), angle: '45-degree', shotType: 'close-up', movement: 'static', fps: 30, phase: 'cooking', setup: t('stove · 45°'), tip: t('Record the sound too — sizzle audio carries this shot.'), weight: 3 },
  { re: /(melt|rozpusť)/i, title: t('Melt'), angle: 'top-down', shotType: 'close-up', movement: 'static', fps: 30, phase: 'cooking', setup: t('stove · top-down'), tip: t('Shoot a short time-lapse or two 2-second clips: solid → glossy.'), weight: 2 },
  { re: /(sprinkle|dust|garnish|scatter|zest|posyp|ozdob)/i, title: t('Garnish'), angle: 'macro', shotType: 'macro', movement: 'static', fps: 60, phase: 'serving', setup: t('table · hero'), tip: t('Sprinkle from 30 cm above in slow motion; have a dark backdrop for contrast.'), weight: 3 },
  { re: OVEN_KEYWORDS, title: t('Into the oven'), angle: 'eye-level', shotType: 'medium', movement: 'static', fps: 30, phase: 'baking', setup: t('oven · eye-level'), tip: t('Turn on the oven light; film through the door glass for the rise, then the door opening.'), weight: 2 },
  { re: PASSIVE_KEYWORDS, title: t('Chill / rest transition'), angle: 'eye-level', shotType: 'b-roll', movement: 'static', fps: 30, phase: 'b-roll', setup: t('fridge · eye-level'), tip: t('Use a match cut: close the fridge, open it “hours later” in the next clip.'), weight: 1 },
]

function ingredientsInStep(r: Recipe, text: string) {
  const tt = normalize(text)
  return r.ingredients.filter((i) => tt.includes(normalize(i.name).split(' ').slice(-1)[0])).map((i) => i.name)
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
    title: t('Hook — ') + (settings.hookStyle === 'text' ? t('text over the money shot') : t('the money shot')),
    description: t('{action}. {title} in its best moment.', { action: sig.action, title: r.title }),
    angle: sig.angle === 'macro' ? 'macro' : sig.angle,
    shotType: 'hero',
    movement: settings.pace === 'slow' ? 'push-in' : 'static',
    durationSec: 2,
    fps: sig.fps,
    lighting: light.hero,
    instructions: t('Shoot this at the very end with the finished dish. {why} Do 3 takes; the first motion must happen within 0.5 s.', { why: sig.why }),
    note: settings.hookStyle === 'text' ? t('Leave negative space at the top for the hook text.') : '',
    phase: 'hook',
    setup: t('table · hero'),
  })

  // 2 — ingredients flat-lay
  shots.push({
    title: t('Ingredient flat-lay'),
    description: t('All key ingredients arranged in small bowls: {0}.', { '0': keys.join(', ') }),
    angle: 'top-down',
    shotType: 'wide',
    movement: settings.pace === 'fast' ? 'static' : 'slide',
    durationSec: 2,
    fps: 30,
    lighting: light.main,
    instructions: t('Use matching small bowls, leave gaps between them. Optional: hands place the last bowl into frame.'),
    note: t('Shoot before anything is opened or measured.'),
    phase: 'ingredients',
    setup: t('counter · top-down'),
  })

  // 3 — process shots from steps
  const candidates: Array<ShotDraft & { weight: number; idx: number }> = []
  r.steps.forEach((step, idx) => {
    const rules = STEP_RULES.filter((rule) => rule.re.test(step.text))
    const rule = rules.sort((a, b) => b.weight - a.weight)[0]
    const ings = ingredientsInStep(r, step.text)
    if (!rule) {
      candidates.push({ title: t('Step {0}', { '0': idx + 1 }), description: trimSentence(step.text), angle: '45-degree', shotType: 'medium', movement: 'static', durationSec: 2, fps: 30, lighting: light.main, instructions: t('Film the action that best shows progress in this step.'), note: '', phase: 'prep', setup: t('counter · 45°'), stepRef: step.id, weight: 1, idx })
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
      lighting: rule.phase === 'cooking' ? light.main + t('; backlight to catch steam') : light.main,
      instructions: rule.tip,
      note: step.tempC ? `${step.tempC} °C` + (step.durationMin ? t(' · {durationMin} min', { durationMin: step.durationMin }) : '') : step.durationMin ? t('{durationMin} min in the recipe — cut it to seconds on screen', { durationMin: step.durationMin }) : '',
      phase: rule.phase,
      setup: rule.setup,
      stepRef: step.id,
      weight: rule.weight,
      idx,
    })
    // Oven steps get a second "out of the oven" beat
    if (rule.re === OVEN_KEYWORDS) {
      candidates.push({ title: t('Out of the oven'), description: t('{title} comes out — show the colour and texture.', { title: r.title }), angle: '45-degree', shotType: 'medium', movement: 'push-in', durationSec: 2, fps: 30, lighting: light.main, instructions: t('Oven gloves in neutral colour; place it down in one move, slow push-in.'), note: '', phase: 'baking', setup: t('counter · 45°'), stepRef: step.id, weight: 3, idx: idx + 0.5 })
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
    title: t('Plating'),
    description: t('Final assembly / plating of {title}{0}.', { title: r.title, '0': keys[0] ? t(' with a finishing touch of {0}', { '0': keys[0].toLowerCase() }) : '' }),
    angle: '45-degree',
    shotType: 'medium',
    movement: 'static',
    durationSec: 2.5,
    fps: 30,
    lighting: light.hero,
    instructions: t('Wipe plate edges before rolling. Hands enter from the side, not from the camera.'),
    note: '',
    phase: 'serving',
    setup: t('table · hero'),
  })
  shots.push({
    title: t('Hero shot'),
    description: t('{title}, styled and finished — slow reveal.', { title: r.title }),
    angle: kind === 'tart' || kind === 'salad-bowl' ? 'top-down' : kind === 'pancakes' || kind === 'drink' ? 'eye-level' : '45-degree',
    shotType: 'hero',
    movement: kind === 'tart' ? 'static' : 'push-in',
    durationSec: 3,
    fps: 30,
    lighting: light.hero,
    instructions: t('Lock the tripod, check the background for clutter, shoot 5 s so you can pick the best 3.'),
    note: t('Also take 3–4 still photos here for the cover.'),
    phase: 'final',
    setup: t('table · hero'),
  })
  if (settings.targetLengthSec >= 30) {
    shots.push({
      title: t('Texture / first bite'),
      description: t('{action} — close-up version for the ending.', { action: sig.action }),
      angle: 'macro',
      shotType: 'macro',
      movement: 'static',
      durationSec: 2,
      fps: 60,
      lighting: light.hero,
      instructions: t('Fill the frame with texture. This doubles as a loop back to the hook.'),
      note: t('Loops well: end on the same motion as the hook.'),
      phase: 'final',
      setup: t('table · hero'),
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
  const timeClaim = total && total <= 30 ? t('in {total} minutes', { total: total }) : ''
  const titles = [
    `${r.title}${timeClaim ? ' ' + timeClaim : ''}`,
    t('The {0} I make on repeat', { '0': r.title.toLowerCase() }),
    t('{title} — no fuss, all texture', { title: r.title }),
    t('You only need {length} ingredients for this {0}', { length: r.ingredients.length, '0': r.title.toLowerCase() }),
  ]
  const hooks: Record<string, string> = {
    visual: t('Open on the money shot: {0}.', { '0': sig.action.toLowerCase() }),
    text: t('On-screen text over the hero shot: “{0}”', { '0': pick([t('This {0} is dangerously easy', { '0': r.title.toLowerCase() }), t('Stop scrolling if you love {0}', { '0': keys[0]?.toLowerCase() ?? t('dessert') }), t('{length} ingredients. Zero stress.', { length: r.ingredients.length })], rnd) }),
    curiosity: t('Start with the unexpected ingredient or step: “I {0}…” then cut to the result.', { '0': pick([t('didn’t expect this to work'), t('tried the internet’s trick'), t('changed one thing')], rnd) }),
    emotional: t('Open with the moment it’s shared or tasted — a reaction, a hand reaching in.'),
    product: t('Start with the hero ingredient ({0}) close up, labels turned away.', { '0': keys[0] ?? t('the key ingredient') }),
    'close-up': t('Extreme macro of the texture: {0}.', { '0': sig.action.toLowerCase() }),
  }
  const structure = [
    t('0–2 s · Hook: {0}', { '0': hooks[s.hookStyle] }),
    t('2–4 s · Ingredient flat-lay ({0})', { '0': keys.join(', ') }),
    t('4–{0} s · Process in {02}, following the recipe', { '0': Math.max(8, s.targetLengthSec - 7), '02': s.pace === 'fast' ? t('quick 1–1.5 s cuts') : s.pace === 'slow' ? t('slow, satisfying 3 s shots with natural sound') : t('2 s cuts') }),
    t('{0}–{02} s · Plating and hero shot', { '0': Math.max(8, s.targetLengthSec - 7), '02': s.targetLengthSec - 2 }),
    t('{0}–{targetLengthSec} s · Texture close-up that loops back to the hook', { '0': s.targetLengthSec - 2, targetLengthSec: s.targetLengthSec }),
  ]
  return {
    title: pick(titles, rnd),
    idea: t('A {targetLengthSec}-second {0} for {title}, built around one signature moment: {02}.', { targetLengthSec: s.targetLengthSec, '0': labelize(s.videoType).toLowerCase(), title: r.title, '02': sig.action.toLowerCase() }),
    concept: t('{why} The edit uses a {0} rhythm at {pace} pace in {orientation}, styled {02}.{03}', { why: sig.why, '0': labelize(s.editStyle).toLowerCase(), pace: labelize(s.pace).toLowerCase(), orientation: labelize(s.orientation).toLowerCase(), '02': labelize(s.visualStyle).toLowerCase(), '03': creatorName ? t(' Keep {creatorName}’s hands as the only “character”.', { creatorName: creatorName }) : '' }),
    hook: hooks[s.hookStyle],
    openingScene: t('{action} — {0} angle, {fps} fps.', { action: sig.action, '0': labelize(sig.angle).toLowerCase(), fps: sig.fps }),
    structure,
    closingScene: t('End on the texture close-up so the loop back to the hook feels seamless.'),
    cta: pick([t('Save this for your next {0} craving', { '0': r.categories[0] ? labelize(r.categories[0]).toLowerCase() : t('cooking') }), t('Full recipe in the caption — save it'), t('Comment “{0}” and I’ll send you the recipe', { '0': r.title.split(' ')[0].toUpperCase() }), t('Share it with the person who has to make this for you')], rnd),
    recommendedLengthSec: s.targetLengthSec,
  }
}

export function storyboardFromShots(shots: Array<{ id?: string; title: string; description: string; durationSec: number; phase: string }>, r?: Recipe): Scene[] {
  return shots.map((s) => ({
    id: uid('scn'),
    shotId: s.id,
    title: s.title,
    onScreenText: s.phase === 'hook' ? (r ? r.title : '') : s.phase === 'ingredients' && r ? t('{length} ingredients', { length: r.ingredients.length }) : '',
    voiceover: '',
    durationSec: s.durationSec,
  }))
}
