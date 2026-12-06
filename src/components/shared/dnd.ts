import type { Announcements, ScreenReaderInstructions } from '@dnd-kit/core'
import { t } from '@/i18n'

/** Localised screen-reader texts for every drag-and-drop list. */
const screenReaderInstructions: ScreenReaderInstructions = {
  draggable: t('To pick up an item, press Space or Enter. Use the arrow keys to move it, then press Space or Enter again to drop it, or Escape to cancel.'),
}

const announcements: Announcements = {
  onDragStart: ({ active }) => t('Picked up item {id}.', { id: String(active.id) }),
  onDragOver: ({ active, over }) => (over ? t('Item {id} is over {over}.', { id: String(active.id), over: String(over.id) }) : t('Item {id} is no longer over a drop area.', { id: String(active.id) })),
  onDragEnd: ({ active, over }) => (over ? t('Item {id} was dropped on {over}.', { id: String(active.id), over: String(over.id) }) : t('Item {id} was dropped.', { id: String(active.id) })),
  onDragCancel: ({ active }) => t('Dragging was cancelled. Item {id} was returned.', { id: String(active.id) }),
}

export const dndAccessibility = { screenReaderInstructions, announcements }
