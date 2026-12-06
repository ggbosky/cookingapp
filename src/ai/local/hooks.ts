import type { HookType, Recipe } from '@/data/schema'
import { pick, seeded } from '@/lib/utils'
import type { HookDraft } from '../types'
import { dishKind, keyIngredients, SIGNATURE_MOMENT } from './recipeKind'
import { t } from '@/i18n'

export function buildHooks(r: Recipe, types: HookType[], variant = 0): HookDraft[] {
  const rnd = seeded(r.id + types.join() + variant)
  const kind = dishKind(r)
  const sig = SIGNATURE_MOMENT[kind]
  const [k1 = 'it', k2 = 'cream'] = keyIngredients(r, 2).map((s) => s.toLowerCase())
  const name = r.title.toLowerCase()
  const total = (r.prepMin || 0) + (r.cookMin || 0)
  const out: HookDraft[] = []
  for (const type of types) {
    switch (type) {
      case 'visual':
        out.push({ type, text: '', visual: sig.action, durationSec: 1.5, shotType: t('{angle} · {fps} fps slow motion', { angle: sig.angle, fps: sig.fps }), why: sig.why })
        out.push({ type, text: '', visual: t('Fast 3-cut sequence: {k1} → the process at its messiest → the finished {name}', { k1: k1, name: name }), durationSec: 2, shotType: t('Three 0.6 s cuts, mixed angles'), why: t('Rapid before/after contrast creates instant curiosity about the middle.') })
        break
      case 'text':
        out.push({ type, text: pick([t('The {name} I make every single week', { name: name }), t('{length} ingredients, {0}', { length: r.ingredients.length, '0': total ? total + t(' minutes') : t('zero stress') }), t('POV: you finally nailed {name}', { name: name }), t('If you love {k1}, save this', { k1: k1 })], rnd), visual: t('Big serif text over the hero shot, top third'), durationSec: 2.5, shotType: t('Hero · static'), why: t('Readable in one glance; sets the promise before the first cut.') })
        out.push({ type, text: pick([t('Don’t make {name} until you see this', { name: name }), t('The secret is the {k2}', { k2: k2 }), t('Better than the bakery version')], rnd), visual: t('Text appears word by word over the process shot'), durationSec: 2, shotType: t('Process close-up'), why: t('Implies a payoff later in the video → higher watch time.') })
        break
      case 'curiosity':
        out.push({ type, text: pick([t('I added {k2} to {name} and…', { k2: k2, name: name }), t('Why is nobody making {name} like this?', { name: name }), t('This one step changes everything')], rnd), visual: t('Start mid-action on the unusual step, cut before the result'), durationSec: 2, shotType: t('45° close-up'), why: t('An open loop — the viewer stays to see the result.') })
        break
      case 'emotional':
        out.push({ type, text: pick([t('The {name} my family asks for every weekend', { name: name }), t('Made this after a long week. Worth it.'), t('Comfort food, but make it {name}', { name: name })], rnd), visual: t('Hands wrapped around the bowl/plate, steam rising, soft backlight'), durationSec: 2.5, shotType: t('Eye-level · medium'), why: t('Story and feeling build connection and comments.') })
        break
      case 'product':
        out.push({ type, text: t('The only {k1} I use for {name}', { k1: k1, name: name }), visual: t('{k1} close-up, label turned away (unless it is a paid collaboration)', { k1: k1 }), durationSec: 2, shotType: t('Product macro · push-in'), why: t('Works well for collaborations; clearly mark paid partnerships.') })
        break
      case 'close-up':
        out.push({ type, text: '', visual: t('Extreme macro of {name}: {0}', { name: name, '0': sig.action.toLowerCase() }), durationSec: 1.5, shotType: t('Macro · 60–120 fps'), why: t('Texture is the most universal food trigger — no words needed.') })
        break
    }
  }
  return out
}
