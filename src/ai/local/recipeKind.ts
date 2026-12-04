/** Classifies a recipe into a visual "dish kind" that drives shot, hook and styling choices. */
import type { Recipe } from '@/data/schema'
import { normalize } from '@/lib/utils'

export type DishKind = 'layered-dessert' | 'molten-cake' | 'cheesecake' | 'cake' | 'pastry-rolls' | 'pasta' | 'gnocchi-bake' | 'eggs-pan' | 'tart' | 'drink' | 'pancakes' | 'salad-bowl' | 'generic'

export function dishKind(r: Pick<Recipe, 'title' | 'ingredients' | 'categories' | 'tags'>): DishKind {
  const t = normalize([r.title, ...r.tags].join(' '))
  const ings = normalize(r.ingredients.map((i) => i.name).join(' '))
  if (/tiramisu|trifle|parfait|layer|verrine|mousse cup/.test(t)) return 'layered-dessert'
  if (/lava|fondant|molten/.test(t)) return 'molten-cake'
  if (/cheesecake/.test(t)) return 'cheesecake'
  if (/tart|pie|quiche|galette/.test(t)) return 'tart'
  if (/roll|bun|brioche|babka|croissant/.test(t)) return 'pastry-rolls'
  if (/gnocchi|bake|gratin|lasagn/.test(t) && /cheese|mozzarella|parmesan/.test(ings)) return 'gnocchi-bake'
  if (/pasta|spaghetti|linguine|penne|tagliatelle|rigatoni|noodle/.test(t)) return 'pasta'
  if (/shakshuka|frittata|omelet|eggs/.test(t)) return 'eggs-pan'
  if (/latte|smoothie|cocktail|lemonade|drink|tea|coffee|matcha/.test(t) || r.categories.includes('drinks')) return 'drink'
  if (/pancake|waffle|crepe|french toast/.test(t)) return 'pancakes'
  if (/salad|bowl|poke/.test(t)) return 'salad-bowl'
  if (/cake|brownie|loaf|muffin|cookie/.test(t)) return 'cake'
  return 'generic'
}

export const SIGNATURE_MOMENT: Record<DishKind, { action: string; angle: 'side' | '45-degree' | 'top-down' | 'eye-level' | 'macro'; fps: number; why: string }> = {
  'layered-dessert': { action: 'A spoon sinks through every layer and lifts out a clean, creamy scoop', angle: 'side', fps: 60, why: 'Layers are only visible from the side — the cross-section is the payoff.' },
  'molten-cake': { action: 'A fork breaks the cake and the molten centre flows out', angle: '45-degree', fps: 60, why: 'The ooze is the whole reason people make this — show it in the first second.' },
  cheesecake: { action: 'A knife pulls out a clean slice, showing the creamy interior and the base', angle: 'side', fps: 60, why: 'A clean slice signals “perfect texture” and is highly saveable.' },
  cake: { action: 'A slice is lifted away from the cake, crumbs falling', angle: '45-degree', fps: 60, why: 'Crumb texture reads instantly and triggers cravings.' },
  'pastry-rolls': { action: 'Hands pull apart a warm roll, glaze stretching', angle: '45-degree', fps: 60, why: 'Pull-apart softness is an instant, sensory hook.' },
  pasta: { action: 'A fork twirls glossy pasta and lifts it, sauce clinging', angle: '45-degree', fps: 60, why: 'The twirl shows sauce consistency — the thing viewers want to copy.' },
  'gnocchi-bake': { action: 'A spoon lifts gnocchi out of the dish with a long cheese pull', angle: 'eye-level', fps: 60, why: 'Cheese pulls are one of the most reliable stop-the-scroll moments in food video.' },
  'eggs-pan': { action: 'A spoon breaks a yolk and it runs into the sauce', angle: '45-degree', fps: 60, why: 'Runny yolk = texture + colour contrast in one shot.' },
  tart: { action: 'A knife cuts the tart from above, revealing the filling', angle: 'top-down', fps: 60, why: 'Top-down shows the full pattern; the cut adds motion.' },
  drink: { action: 'Liquid is poured over ice, colours swirling and layering', angle: 'side', fps: 60, why: 'Pours and colour gradients are hypnotic in slow motion.' },
  pancakes: { action: 'Syrup pours over a tall stack and drips down the sides', angle: 'eye-level', fps: 60, why: 'Height + drip = the classic breakfast money shot.' },
  'salad-bowl': { action: 'Dressing is poured and the bowl is tossed', angle: 'top-down', fps: 60, why: 'Colour and movement from above make bowls feel fresh.' },
  generic: { action: 'The finished dish is revealed with a slow push-in, then the first bite', angle: '45-degree', fps: 60, why: 'Showing the result first tells viewers why they should keep watching.' },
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
