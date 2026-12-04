import type { ContentStatus } from '@/data/schema'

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
  idea: 'Idea',
  planned: 'Planned',
  shopping: 'Shopping',
  ready_to_film: 'Ready to film',
  filming: 'Filming',
  editing: 'Editing',
  review: 'Review',
  ready_to_publish: 'Ready to publish',
  published: 'Published',
}
