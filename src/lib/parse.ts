/**
 * Local recipe text parser (no AI). Handles common English and Czech layouts:
 * headings like "Ingredients"/"Ingredience"/"Suroviny" and
 * "Method"/"Instructions"/"Postup", bullet/numbered lines and quantities.
 */
import type { Ingredient, RecipeStep } from '@/data/schema'
import { categorizeIngredient, extractMinutes, extractTempC } from './food'
import { parseQuantity, unitInfo } from './units'
import { uid } from './utils'
import { t } from '@/i18n'

const ING_HEAD = /^(ingredients?|ingredience|suroviny|you(?:'ll)? need|potřebujete|na\s+\w+)\s*:?$/i
const STEP_HEAD = /^(method|instructions?|directions?|steps?|preparation|postup|příprava|návod)\s*:?$/i
const OTHER_HEAD = /^(notes?|tips?|poznámky?|tipy?)\s*:?$/i

export interface ParsedRecipe {
  title: string
  servings?: number
  prepMin?: number
  cookMin?: number
  ingredients: Ingredient[]
  steps: RecipeStep[]
  notes: string[]
  warnings: string[]
}

const QTY = String.raw`(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?\s*[-–]\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?|\d*\s*[¼½¾⅓⅔⅛])`

export function parseIngredientLine(raw: string): Ingredient | null {
  let line = raw.replace(/^[\s•*\-–·▢□✓]+/, '').trim()
  if (!line) return null
  let group: string | undefined
  line = line.replace(/\s+/g, ' ')
  // "200g flour", "200 g flour", "2 tbsp sugar", "3 eggs", "flour 200 g"
  let m = line.match(new RegExp(`^${QTY}\\s*([a-zA-Zčšžřýáíéůú.]+)?\\s+(.*)$`))
  let quantity: number | null = null
  let unit = ''
  let name = line
  if (m) {
    quantity = parseQuantity(m[1])
    const maybeUnit = (m[2] || '').replace(/\.$/, '')
    const info = unitInfo(maybeUnit)
    if (maybeUnit && (info.dim !== 'other' || info.canonical === 'pinch') && maybeUnit.toLowerCase() !== info.canonical + 'x') {
      unit = info.canonical
      name = m[3]
    } else {
      unit = 'pc'
      name = [maybeUnit, m[3]].filter(Boolean).join(' ')
    }
  } else {
    m = line.match(new RegExp(`^(.*?)[,:\\s]+${QTY}\\s*([a-zA-Zčšžřýáíéůú.]+)?$`))
    if (m) {
      name = m[1]
      quantity = parseQuantity(m[2])
      const info = unitInfo((m[3] || '').replace(/\.$/, ''))
      unit = m[3] ? info.canonical : 'pc'
    }
  }
  name = name.replace(/^of\s+/i, '').trim()
  let note: string | undefined
  const paren = name.match(/^(.*?)\s*\((.*)\)\s*$/)
  if (paren) {
    name = paren[1]
    note = paren[2]
  } else {
    const comma = name.match(/^(.*?),\s*(.+)$/)
    if (comma && comma[1].length > 2) {
      name = comma[1]
      note = comma[2]
    }
  }
  if (!name) return null
  return { id: uid('ing'), name, quantity, unit, note, group, category: categorizeIngredient(name) }
}

export function parseRecipeText(text: string): ParsedRecipe {
  const lines = text.split(/\r?\n/).map((l) => l.trim())
  const warnings: string[] = []
  let title = ''
  let mode: 'head' | 'ing' | 'step' | 'note' = 'head'
  const ingredients: Ingredient[] = []
  const steps: RecipeStep[] = []
  const notes: string[] = []
  let servings: number | undefined
  let prepMin: number | undefined
  let cookMin: number | undefined
  let group: string | undefined

  for (const line of lines) {
    if (!line) continue
    const plain = line.replace(/[#*_]/g, '').trim()
    const sv = plain.match(/(?:serves|servings|porce|porcí|pro)\s*:?\s*(\d+)/i)
    if (sv && plain.length < 40) {
      servings = Number(sv[1])
      continue
    }
    const pm = plain.match(/^(?:prep(?:aration)?(?: time)?|příprava)\s*:?\s*(.+)$/i)
    if (pm && plain.length < 40 && extractMinutes(pm[1]) != null) {
      prepMin = extractMinutes(pm[1])
      continue
    }
    const cm = plain.match(/^(?:cook(?:ing)?(?: time)?|bake|baking|pečení|vaření)\s*:?\s*(.+)$/i)
    if (cm && plain.length < 40 && extractMinutes(cm[1]) != null) {
      cookMin = extractMinutes(cm[1])
      continue
    }
    if (ING_HEAD.test(plain)) {
      mode = 'ing'
      group = undefined
      continue
    }
    if (STEP_HEAD.test(plain)) {
      mode = 'step'
      continue
    }
    if (OTHER_HEAD.test(plain)) {
      mode = 'note'
      continue
    }
    if (mode === 'head') {
      if (!title) title = plain
      else notes.push(plain)
      continue
    }
    if (mode === 'ing') {
      // sub-heading like "For the cream:"
      if (/:$/.test(plain) && !/\d/.test(plain)) {
        group = plain.replace(/:$/, '')
        continue
      }
      const ing = parseIngredientLine(plain)
      if (ing) ingredients.push({ ...ing, group })
      continue
    }
    if (mode === 'step') {
      const tt = plain.replace(/^(\d+[.)]|step\s*\d+:?|krok\s*\d+:?)\s*/i, '').trim()
      if (tt) steps.push({ id: uid('stp'), text: tt, durationMin: extractMinutes(tt), tempC: extractTempC(tt) })
      continue
    }
    notes.push(plain)
  }

  // Fallback when there were no headings: guess per line
  if (!ingredients.length && !steps.length) {
    for (const n of notes.splice(0)) {
      if (/^\d+[.)]\s/.test(n) || n.split(' ').length > 9) steps.push({ id: uid('stp'), text: n.replace(/^\d+[.)]\s*/, ''), durationMin: extractMinutes(n), tempC: extractTempC(n) })
      else {
        const ing = parseIngredientLine(n)
        if (ing && ing.quantity != null) ingredients.push(ing)
        else notes.push(n)
      }
    }
    warnings.push(t('No "Ingredients" / "Method" headings found — lines were classified automatically. Please review.'))
  }
  if (!title) warnings.push(t('No title detected.'))
  if (!ingredients.length) warnings.push(t('No ingredients detected.'))
  if (!steps.length) warnings.push(t('No method steps detected.'))
  if (!cookMin) {
    const sumMins = steps.reduce((a, s) => a + (s.durationMin && s.durationMin < 240 ? s.durationMin : 0), 0)
    if (sumMins) cookMin = sumMins
  }
  return { title, servings, prepMin, cookMin, ingredients, steps, notes, warnings }
}
