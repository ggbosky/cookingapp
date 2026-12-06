import type { ContentStatus } from '@/data/schema'
import { t } from '@/i18n'

export const STATUS_TONE: Record<ContentStatus, 'neutral' | 'sage' | 'clay' | 'honey' | 'rose' | 'sky' | 'ink' | 'outline'> = {
  idea: 'outline',
  planned: 'neutral',
  shopping: 'honey',
  ready_to_film: 'clay',
  filming: 'clay',
  editing: 'sky',
  review: 'sky',
  ready_to_publish: 'sage',
  published: 'ink',
}

export const STATUS_LABEL: Record<ContentStatus, string> = {
  idea: t('Idea'),
  planned: t('Planned'),
  shopping: t('Shopping'),
  ready_to_film: t('Ready to film'),
  filming: t('Filming'),
  editing: t('Editing'),
  review: t('Review'),
  ready_to_publish: t('Ready to publish'),
  published: t('Published'),
}
