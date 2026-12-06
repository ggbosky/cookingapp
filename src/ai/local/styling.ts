import type { KitchenItem, KitchenItemType, Recipe, UserProfile } from '@/data/schema'
import { ingredientColors } from '@/lib/food'
import { labelize } from '@/lib/utils'
import type { StylingAdvice } from '../types'
import { LIGHTING } from './reels'
import { dishKind, keyIngredients, SIGNATURE_MOMENT, type DishKind } from './recipeKind'
import { t } from '@/i18n'

const VESSEL: Record<DishKind, { types: KitchenItemType[]; ideal: string }> = {
  'layered-dessert': { types: ['glass', 'bowl'], ideal: t('Clear straight-sided glasses or a glass dish so the layers show from the side') },
  'molten-cake': { types: ['plate'], ideal: t('Small matte plate in a dark or neutral tone — the molten centre should be the brightest thing') },
  cheesecake: { types: ['plate', 'board'], ideal: t('Flat cake stand or matte side plate; a cake server in frame') },
  cake: { types: ['plate', 'board'], ideal: t('Cake stand or wooden board; a few crumbs left on purpose') },
  'pastry-rolls': { types: ['cookware', 'board'], ideal: t('Serve straight from the baking dish (ceramic or cast iron) — it looks generous') },
  pasta: { types: ['bowl', 'plate'], ideal: t('Wide shallow pasta bowl with a rim, neutral colour') },
  'gnocchi-bake': { types: ['cookware'], ideal: t('Cast-iron pan or ceramic baking dish, straight from the oven') },
  'eggs-pan': { types: ['cookware'], ideal: t('Cast-iron or enamel pan with bread on the side') },
  tart: { types: ['plate', 'board'], ideal: t('Large flat plate or board — shot top-down to show the full circle') },
  drink: { types: ['glass'], ideal: t('Tall clear glass with ice; a second glass slightly out of focus behind') },
  pancakes: { types: ['plate'], ideal: t('Small plate so the stack looks taller; syrup jug in frame') },
  'salad-bowl': { types: ['bowl'], ideal: t('Wide, low bowl in a matte neutral glaze') },
  generic: { types: ['plate', 'bowl'], ideal: t('Neutral matte plate or bowl that lets the colours lead') },
}

const ANGLE: Record<DishKind, string> = {
  'layered-dessert': t('Side / eye-level to show the layers, plus 45° for the spoon dive'),
  'molten-cake': t('45° for the cut, macro for the ooze'),
  cheesecake: t('Side for the slice cross-section, 45° for the whole cake'),
  cake: t('45° for the whole cake, side for the slice'),
  'pastry-rolls': t('45° and top-down for the spiral pattern'),
  pasta: t('45° for the twirl, top-down for the plated nest'),
  'gnocchi-bake': t('Eye-level for the cheese pull, top-down for the dish'),
  'eggs-pan': t('Top-down for the pan, 45° for the yolk break'),
  tart: t('Top-down for the pattern, 45° for the slice'),
  drink: t('Eye-level / side for layers and the pour'),
  pancakes: t('Eye-level to emphasise height'),
  'salad-bowl': t('Top-down'),
  generic: t('45° as the main angle, top-down as the alternative'),
}

function complementary(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const r = 255 - ((n >> 16) & 255)
  const g = 255 - ((n >> 8) & 255)
  const b = 255 - (n & 255)
  // soften toward neutral
  const mix = (c: number) => Math.round(c * 0.45 + 200 * 0.55)
  return '#' + [mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('')
}

export function buildStyling(r: Recipe, profile: UserProfile, kitchen: KitchenItem[]): StylingAdvice {
  const kind = dishKind(r)
  const vessel = VESSEL[kind]
  const light = LIGHTING[profile.visualStyle]
  const colors = ingredientColors(r.ingredients.map((i) => i.name).concat(r.title))
  const keys = keyIngredients(r, 4)
  const has = (tt: KitchenItemType[]) => kitchen.filter((k) => tt.includes(k.type))
  const vessels = has(vessel.types)
  const surfaces = has(['surface', 'background', 'board'])
  const linens = has(['linen'])
  const props = has(['prop', 'cutlery'])
  const lights = has(['light'])
  const tripods = has(['tripod'])

  const dark = profile.visualStyle === 'dark-moody'
  const used: string[] = []
  const missing: string[] = []
  const pickItem = (items: KitchenItem[], prefer: RegExp) => items.find((k) => prefer.test((k.color + ' ' + k.material + ' ' + k.name).toLowerCase())) ?? items[0]

  const vesselItem = pickItem(vessels, dark ? /black|dark|charcoal|grey|stoneware/ : /white|cream|beige|glass|light|ceramic/)
  const surfaceItem = pickItem(surfaces, dark ? /dark|black|slate|walnut|concrete/ : /marble|linen|light|white|oak|beige/)
  const linenItem = pickItem(linens, /linen|cotton/)
  if (vesselItem) used.push(vesselItem.name)
  else missing.push(vessel.ideal)
  if (surfaceItem) used.push(surfaceItem.name)
  else missing.push(dark ? t('A dark backdrop (painted board, slate or dark linen)') : t('A light backdrop (marble-look board, light linen or oak)'))
  if (linenItem) used.push(linenItem.name)

  const sections: StylingAdvice['sections'] = [
    {
      title: t('Serving vessel'),
      items: [
        vesselItem ? t('Use your “{name}”{0} — {02}.', { name: vesselItem.name, '0': vesselItem.color ? ` (${vesselItem.color})` : '', '02': vessel.ideal.toLowerCase() }) : t('{ideal}. Add one to “My Kitchen Setup” so recommendations can use it.', { ideal: vessel.ideal }),
        kind === 'layered-dessert' ? t('Wipe the inside of the glass with a paper towel after each layer — smears show on camera.') : t('Fill to about 70% — overfilled plates look messy in close-ups.'),
      ],
    },
    {
      title: t('Background & surface'),
      items: [
        surfaceItem ? t('Shoot on your “{name}”.', { name: surfaceItem.name }) : dark ? t('A dark, matte surface so highlights on the food glow.') : t('A light, matte surface; avoid glossy tiles that reflect the light source.'),
        linenItem ? t('Fold “{name}” loosely under the edge of the plate for texture.', { name: linenItem.name }) : t('A loosely folded linen napkin adds texture at the frame edge.'),
      ],
    },
    {
      title: t('Colour story'),
      items: [
        colors.length ? t('The dish is {0} — pick props in neutral or complementary tones, not in the same colour.', { '0': colors.map((c) => c.name).join(', ') }) : t('Keep props neutral so the food carries the colour.'),
        t('Repeat one ingredient colour as a small accent elsewhere in the frame (e.g. a few {0} pieces).', { '0': keys[0]?.toLowerCase() ?? t('garnish') }),
      ],
    },
    {
      title: t('Ingredient placement'),
      items: [
        t('Place a small bowl of {0} at the top-left, partially cut off by the frame.', { '0': keys[0]?.toLowerCase() ?? t('the hero ingredient') }),
        keys[1] ? t('Scatter a little {0} at 2 o’clock — irregular, not in a line.', { '0': keys[1].toLowerCase() }) : t('Scatter garnish loosely at 2 o’clock.'),
        t('Leave negative space at the top third for cover text.'),
      ],
    },
    {
      title: t('Light'),
      items: [light.hero, lights.length ? t('Available light: {0} — use it as fill, not as the main source, unless shooting after dark.', { '0': lights.map((l) => l.name).join(', ') }) : t('Shoot near a window between 10:00 and 15:00; turn off overhead kitchen lights to avoid mixed colour temperature.')],
    },
    {
      title: t('Camera'),
      items: [ANGLE[kind], t('Signature moment: {0} — {fps} fps.', { '0': SIGNATURE_MOMENT[kind].action.toLowerCase(), fps: SIGNATURE_MOMENT[kind].fps }), tripods.length ? t('Lock “{name}” for the hero; handheld only for movement shots.', { name: tripods[0].name }) : t('Use a tripod or stable stack of books for the hero shot.')],
    },
    {
      title: t('Final shot checklist'),
      items: [t('Wipe plate edges and drips'), t('Add the garnish last, right before rolling'), t('Check the background for clutter and labels'), t('Spritz fresh herbs/fruit with water for freshness'), props.length ? t('Optional prop: {name}', { name: props[0].name }) : t('Optional prop: a spoon or fork placed at an angle, handle out of frame')],
    },
  ]
  if (props[0]) used.push(props[0].name)
  const palette = [...colors.slice(0, 3), ...(colors[0] ? [{ name: t('complement'), hex: complementary(colors[0].hex) }] : []), { name: dark ? t('charcoal') : t('linen'), hex: dark ? '#2C2A26' : '#EDE7DC' }]
  return {
    summary: t('{0} styling for {title}: {02}, {03}.', { '0': labelize(profile.visualStyle), title: r.title, '02': vessel.ideal.toLowerCase(), '03': ANGLE[kind].split(',')[0].toLowerCase() }),
    sections,
    palette,
    equipmentUsed: used,
    missingEquipment: missing,
  }
}
