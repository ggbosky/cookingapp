import type { KitchenItem, KitchenItemType, Recipe, UserProfile } from '@/data/schema'
import { ingredientColors } from '@/lib/food'
import type { StylingAdvice } from '../types'
import { LIGHTING } from './reels'
import { dishKind, keyIngredients, SIGNATURE_MOMENT, type DishKind } from './recipeKind'

const VESSEL: Record<DishKind, { types: KitchenItemType[]; ideal: string }> = {
  'layered-dessert': { types: ['glass', 'bowl'], ideal: 'Clear straight-sided glasses or a glass dish so the layers show from the side' },
  'molten-cake': { types: ['plate'], ideal: 'Small matte plate in a dark or neutral tone — the molten centre should be the brightest thing' },
  cheesecake: { types: ['plate', 'board'], ideal: 'Flat cake stand or matte side plate; a cake server in frame' },
  cake: { types: ['plate', 'board'], ideal: 'Cake stand or wooden board; a few crumbs left on purpose' },
  'pastry-rolls': { types: ['cookware', 'board'], ideal: 'Serve straight from the baking dish (ceramic or cast iron) — it looks generous' },
  pasta: { types: ['bowl', 'plate'], ideal: 'Wide shallow pasta bowl with a rim, neutral colour' },
  'gnocchi-bake': { types: ['cookware'], ideal: 'Cast-iron pan or ceramic baking dish, straight from the oven' },
  'eggs-pan': { types: ['cookware'], ideal: 'Cast-iron or enamel pan with bread on the side' },
  tart: { types: ['plate', 'board'], ideal: 'Large flat plate or board — shot top-down to show the full circle' },
  drink: { types: ['glass'], ideal: 'Tall clear glass with ice; a second glass slightly out of focus behind' },
  pancakes: { types: ['plate'], ideal: 'Small plate so the stack looks taller; syrup jug in frame' },
  'salad-bowl': { types: ['bowl'], ideal: 'Wide, low bowl in a matte neutral glaze' },
  generic: { types: ['plate', 'bowl'], ideal: 'Neutral matte plate or bowl that lets the colours lead' },
}

const ANGLE: Record<DishKind, string> = {
  'layered-dessert': 'Side / eye-level to show the layers, plus 45° for the spoon dive',
  'molten-cake': '45° for the cut, macro for the ooze',
  cheesecake: 'Side for the slice cross-section, 45° for the whole cake',
  cake: '45° for the whole cake, side for the slice',
  'pastry-rolls': '45° and top-down for the spiral pattern',
  pasta: '45° for the twirl, top-down for the plated nest',
  'gnocchi-bake': 'Eye-level for the cheese pull, top-down for the dish',
  'eggs-pan': 'Top-down for the pan, 45° for the yolk break',
  tart: 'Top-down for the pattern, 45° for the slice',
  drink: 'Eye-level / side for layers and the pour',
  pancakes: 'Eye-level to emphasise height',
  'salad-bowl': 'Top-down',
  generic: '45° as the main angle, top-down as the alternative',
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
  const has = (t: KitchenItemType[]) => kitchen.filter((k) => t.includes(k.type))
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
  else missing.push(dark ? 'A dark backdrop (painted board, slate or dark linen)' : 'A light backdrop (marble-look board, light linen or oak)')
  if (linenItem) used.push(linenItem.name)

  const sections: StylingAdvice['sections'] = [
    {
      title: 'Serving vessel',
      items: [
        vesselItem ? `Use your “${vesselItem.name}”${vesselItem.color ? ` (${vesselItem.color})` : ''} — ${vessel.ideal.toLowerCase()}.` : `${vessel.ideal}. Add one to “My Kitchen Setup” so recommendations can use it.`,
        kind === 'layered-dessert' ? 'Wipe the inside of the glass with a paper towel after each layer — smears show on camera.' : 'Fill to about 70% — overfilled plates look messy in close-ups.',
      ],
    },
    {
      title: 'Background & surface',
      items: [
        surfaceItem ? `Shoot on your “${surfaceItem.name}”.` : dark ? 'A dark, matte surface so highlights on the food glow.' : 'A light, matte surface; avoid glossy tiles that reflect the light source.',
        linenItem ? `Fold “${linenItem.name}” loosely under the edge of the plate for texture.` : 'A loosely folded linen napkin adds texture at the frame edge.',
      ],
    },
    {
      title: 'Colour story',
      items: [
        colors.length ? `The dish is ${colors.map((c) => c.name).join(', ')} — pick props in neutral or complementary tones, not in the same colour.` : 'Keep props neutral so the food carries the colour.',
        `Repeat one ingredient colour as a small accent elsewhere in the frame (e.g. a few ${keys[0]?.toLowerCase() ?? 'garnish'} pieces).`,
      ],
    },
    {
      title: 'Ingredient placement',
      items: [
        `Place a small bowl of ${keys[0]?.toLowerCase() ?? 'the hero ingredient'} at the top-left, partially cut off by the frame.`,
        keys[1] ? `Scatter a little ${keys[1].toLowerCase()} at 2 o’clock — irregular, not in a line.` : 'Scatter garnish loosely at 2 o’clock.',
        'Leave negative space at the top third for cover text.',
      ],
    },
    {
      title: 'Light',
      items: [light.hero, lights.length ? `Available light: ${lights.map((l) => l.name).join(', ')} — use it as fill, not as the main source, unless shooting after dark.` : 'Shoot near a window between 10:00 and 15:00; turn off overhead kitchen lights to avoid mixed colour temperature.'],
    },
    {
      title: 'Camera',
      items: [ANGLE[kind], `Signature moment: ${SIGNATURE_MOMENT[kind].action.toLowerCase()} — ${SIGNATURE_MOMENT[kind].fps} fps.`, tripods.length ? `Lock “${tripods[0].name}” for the hero; handheld only for movement shots.` : 'Use a tripod or stable stack of books for the hero shot.'],
    },
    {
      title: 'Final shot checklist',
      items: ['Wipe plate edges and drips', 'Add the garnish last, right before rolling', 'Check the background for clutter and labels', 'Spritz fresh herbs/fruit with water for freshness', props.length ? `Optional prop: ${props[0].name}` : 'Optional prop: a spoon or fork placed at an angle, handle out of frame'],
    },
  ]
  if (props[0]) used.push(props[0].name)
  const palette = [...colors.slice(0, 3), ...(colors[0] ? [{ name: 'complement', hex: complementary(colors[0].hex) }] : []), { name: dark ? 'charcoal' : 'linen', hex: dark ? '#2C2A26' : '#EDE7DC' }]
  return {
    summary: `${profile.visualStyle.replace('-', ' ')} styling for ${r.title}: ${vessel.ideal.toLowerCase()}, ${ANGLE[kind].split(',')[0].toLowerCase()}.`,
    sections,
    palette,
    equipmentUsed: used,
    missingEquipment: missing,
  }
}
