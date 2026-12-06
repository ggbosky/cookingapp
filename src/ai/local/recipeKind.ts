/** Classifies a recipe into a visual "dish kind" that drives shot, hook and styling choices. */



import type { Recipe } from '@/data/schema'
import { normalize } from '@/lib/utils'
import { t } from '@/i18n'

export type DishKind = 'layered-dessert' | 'molten-cake' | 'cheesecake' | 'cake' | 'pastry-rolls' | 'pasta' | 'gnocchi-bake' | 'eggs-pan' | 'tart' | 'drink' | 'pancakes' | 'salad-bowl' | 'generic'

export function dishKind(r: Pick<Recipe, 'title' | 'ingredients' | 'categories' | 'tags'>): DishKind {
  const tt = normalize([r.title, ...r.tags].join(' '))
  const ings = normalize(r.ingredients.map((i) => i.name).join(' '))
  if (/tiramisu|trifle|parfait|layer|verrine|mousse cup/.test(tt)) return 'layered-dessert'
  if (/lava|fondant|molten/.test(tt)) return 'molten-cake'
  if (/cheesecake/.test(tt)) return 'cheesecake'
  if (/tart|pie|quiche|galette/.test(tt)) return 'tart'
  if (/roll|bun|brioche|babka|croissant/.test(tt)) return 'pastry-rolls'
  if (/gnocchi|bake|gratin|lasagn/.test(tt) && /cheese|mozzarella|parmesan/.test(ings)) return 'gnocchi-bake'
  if (/pasta|spaghetti|linguine|penne|tagliatelle|rigatoni|noodle/.test(tt)) return 'pasta'
  if (/shakshuka|frittata|omelet|eggs/.test(tt)) return 'eggs-pan'
  if (/latte|smoothie|cocktail|lemonade|drink|tea|coffee|matcha/.test(tt) || r.categories.includes('drinks')) return 'drink'
  if (/pancake|waffle|crepe|french toast/.test(tt)) return 'pancakes'
  if (/salad|bowl|poke/.test(tt)) return 'salad-bowl'
  if (/cake|brownie|loaf|muffin|cookie/.test(tt)) return 'cake'
  return 'generic'
}

export const SIGNATURE_MOMENT: Record<DishKind, { action: string; angle: 'side' | '45-degree' | 'top-down' | 'eye-level' | 'macro'; fps: number; why: string }> = {
  'layered-dessert': { action: t('A spoon sinks through every layer and lifts out a clean, creamy scoop'), angle: 'side', fps: 60, why: t('Layers are only visible from the side — the cross-section is the payoff.') },
  'molten-cake': { action: t('A fork breaks the cake and the molten centre flows out'), angle: '45-degree', fps: 60, why: t('The ooze is the whole reason people make this — show it in the first second.') },
  cheesecake: { action: t('A knife pulls out a clean slice, showing the creamy interior and the base'), angle: 'side', fps: 60, why: t('A clean slice signals “perfect texture” and is highly saveable.') },
  cake: { action: t('A slice is lifted away from the cake, crumbs falling'), angle: '45-degree', fps: 60, why: t('Crumb texture reads instantly and triggers cravings.') },
  'pastry-rolls': { action: t('Hands pull apart a warm roll, glaze stretching'), angle: '45-degree', fps: 60, why: t('Pull-apart softness is an instant, sensory hook.') },
  pasta: { action: t('A fork twirls glossy pasta and lifts it, sauce clinging'), angle: '45-degree', fps: 60, why: t('The twirl shows sauce consistency — the thing viewers want to copy.') },
  'gnocchi-bake': { action: t('A spoon lifts gnocchi out of the dish with a long cheese pull'), angle: 'eye-level', fps: 60, why: t('Cheese pulls are one of the most reliable stop-the-scroll moments in food video.') },
  'eggs-pan': { action: t('A spoon breaks a yolk and it runs into the sauce'), angle: '45-degree', fps: 60, why: t('Runny yolk = texture + colour contrast in one shot.') },
  tart: { action: t('A knife cuts the tart from above, revealing the filling'), angle: 'top-down', fps: 60, why: t('Top-down shows the full pattern; the cut adds motion.') },
  drink: { action: t('Liquid is poured over ice, colours swirling and layering'), angle: 'side', fps: 60, why: t('Pours and colour gradients are hypnotic in slow motion.') },
  pancakes: { action: t('Syrup pours over a tall stack and drips down the sides'), angle: 'eye-level', fps: 60, why: t('Height + drip = the classic breakfast money shot.') },
  'salad-bowl': { action: t('Dressing is poured and the bowl is tossed'), angle: 'top-down', fps: 60, why: t('Colour and movement from above make bowls feel fresh.') },
  generic: { action: t('The finished dish is revealed with a slow push-in, then the first bite'), angle: '45-degree', fps: 60, why: t('Showing the result first tells viewers why they should keep watching.') },
}

export function keyIngredients(r: Pick<Recipe, 'ingredients' | 'title'>, n = 5) {
  const skip = /^(salt|pepper|water|ice|oil|olive oil)$/i
  const title = normalize(r.title)
  return r.ingredients
    .filter((i) => !skip.test(i.name.trim()))
    .map((i) => ({ i, score: (title.includes(normalize(i.name).split(' ')[0]) ? 1000 : 0) + (i.unit === 'g' || i.unit === 'ml' ? i.quantity ?? 0 : (i.quantity ?? 1) * 50) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.i.name)
}
