import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button, Card, PageContainer, PageHeader } from '@/components/ui'
import { RecipePicker, RecipeCover } from '@/components/shared/pickers'
import { useRow } from '@/data/store'
import { HooksTab } from './workspace/Panels'
import { t } from '@/i18n'

export default function HookLab() {
  const [params, setParams] = useSearchParams()
  const recipe = useRow('recipes', params.get('recipe')) ?? undefined
  const [pick, setPick] = useState(false)
  return (
    <PageContainer>
      <PageHeader eyebrow={t('Reel Director')} title={t('Hook Lab')} description={t('The first 1–2 seconds decide everything. Generate visual, text, curiosity, emotional, product and close-up hooks for a specific recipe.')} />
      <Card className="mb-6 flex items-center gap-4">
        {recipe ? <RecipeCover recipe={recipe} className="size-14 shrink-0" /> : null}
        <div className="min-w-0 flex-1"><div className="eyebrow">{t('Recipe')}</div><div className="truncate font-display text-[24px]">{recipe?.title ?? t('Choose a recipe to write hooks for')}</div></div>
        <Button variant={recipe ? 'secondary' : 'primary'} onClick={() => setPick(true)}>{recipe ? t('Change') : t('Choose recipe')}</Button>
      </Card>
      <HooksTab recipe={recipe} key={recipe?.id} />
      <RecipePicker open={pick} onClose={() => setPick(false)} onPick={([r]) => r && setParams({ recipe: r.id })} />
    </PageContainer>
  )
}
