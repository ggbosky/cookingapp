import type { HookType, Recipe } from '@/data/schema'
import { pick, seeded } from '@/lib/utils'
import type { HookDraft } from '../types'
import { dishKind, keyIngredients, SIGNATURE_MOMENT } from './recipeKind'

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
        out.push({ type, text: '', visual: sig.action, durationSec: 1.5, shotType: `${sig.angle} · ${sig.fps} fps slow motion`, why: sig.why })
        out.push({ type, text: '', visual: `Fast 3-cut sequence: ${k1} → the process at its messiest → the finished ${name}`, durationSec: 2, shotType: 'Three 0.6 s cuts, mixed angles', why: 'Rapid before/after contrast creates instant curiosity about the middle.' })
        break
      case 'text':
        out.push({ type, text: pick([`The ${name} I make every single week`, `${r.ingredients.length} ingredients, ${total ? total + ' minutes' : 'zero stress'}`, `POV: you finally nailed ${name}`, `If you love ${k1}, save this`], rnd), visual: 'Big serif text over the hero shot, top third', durationSec: 2.5, shotType: 'Hero · static', why: 'Readable in one glance; sets the promise before the first cut.' })
        out.push({ type, text: pick([`Don’t make ${name} until you see this`, `The secret is the ${k2}`, `Better than the bakery version`], rnd), visual: 'Text appears word by word over the process shot', durationSec: 2, shotType: 'Process close-up', why: 'Implies a payoff later in the video → higher watch time.' })
        break
      case 'curiosity':
        out.push({ type, text: pick([`I added ${k2} to ${name} and…`, `Why is nobody making ${name} like this?`, `This one step changes everything`], rnd), visual: 'Start mid-action on the unusual step, cut before the result', durationSec: 2, shotType: '45° close-up', why: 'An open loop — the viewer stays to see the result.' })
        break
      case 'emotional':
        out.push({ type, text: pick([`The ${name} my family asks for every weekend`, 'Made this after a long week. Worth it.', `Comfort food, but make it ${name}`], rnd), visual: 'Hands wrapped around the bowl/plate, steam rising, soft backlight', durationSec: 2.5, shotType: 'Eye-level · medium', why: 'Story and feeling build connection and comments.' })
        break
      case 'product':
        out.push({ type, text: `The only ${k1} I use for ${name}`, visual: `${k1} close-up, label turned away (unless it is a paid collaboration)`, durationSec: 2, shotType: 'Product macro · push-in', why: 'Works well for collaborations; clearly mark paid partnerships.' })
        break
      case 'close-up':
        out.push({ type, text: '', visual: `Extreme macro of ${name}: ${sig.action.toLowerCase()}`, durationSec: 1.5, shotType: 'Macro · 60–120 fps', why: 'Texture is the most universal food trigger — no words needed.' })
        break
    }
  }
  return out
}
