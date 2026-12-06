import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUp, BookOpen, ImagePlus, MessageSquarePlus, MoreHorizontal, Pin, PinOff, Sparkles, Trash2, X, ShieldCheck, Settings2, Lightbulb } from 'lucide-react'
import { Badge, Button, Card, IconButton, Menu, Spinner, Textarea, SearchInput } from '@/components/ui'
import { Markdown } from '@/components/shared/Markdown'
import { RecipePicker, MediaPicker } from '@/components/shared/pickers'
import { AssetImage } from '@/components/shared/media'
import { repo, useSettings, useTable } from '@/data/store'
import type { AIConversation, ChatMessage, IdeaCard, MediaAsset, Recipe } from '@/data/schema'
import { buildContext, useAI } from '@/ai'
import { getAssetBlob } from '@/services/media'
import { cn, matches, nowIso, uid } from '@/lib/utils'
import { ago } from '@/lib/dates'
import { attempt, confirmDialog, toast } from '@/stores/ui'
import { ideaToRecipe, runChatAction } from './actions'
import { t } from '@/i18n'

const QUICK = [
  t('What should I film tomorrow?'),
  t('I want to film something Christmassy, but not classic cookies'),
  t('Give me 5 quick desserts'),
  t('I want a recipe with pistachios'),
  t('Which recipes haven’t I filmed yet?'),
  t('Plan content for the whole next week'),
  t('Suggest a Reel for this recipe'),
  t('How can I make this video more visually interesting?'),
  t('Adjust the recipe for 4 people'),
]

export default function Assistant() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const conversations = useTable('conversations')
  const recipes = useTable('recipes')
  const aiSettings = useSettings('ai')
  const ai = useAI()
  const [activeId, setActiveId] = useState<string | null>(params.get('c'))
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [attachedRecipes, setAttachedRecipes] = useState<Recipe[]>([])
  const [attachedImages, setAttachedImages] = useState<MediaAsset[]>([])
  const [pickRecipe, setPickRecipe] = useState(false)
  const [pickImage, setPickImage] = useState(false)
  const [q, setQ] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const sorted = useMemo(() => [...conversations].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt.localeCompare(a.updatedAt)).filter((c) => matches(q, c.title, c.messages.map((m) => m.content).join(' '))), [conversations, q])
  const active = conversations.find((c) => c.id === activeId)

  useEffect(() => {
    const rid = params.get('recipe')
    if (rid) {
      const r = recipes.find((x) => x.id === rid)
      if (r && !attachedRecipes.some((x) => x.id === r.id)) setAttachedRecipes((a) => [...a, r])
    }
  }, [params, recipes])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [active?.messages.length, busy])

  const select = (id: string | null) => {
    setActiveId(id)
    const next = new URLSearchParams(params)
    if (id) next.set('c', id)
    else next.delete('c')
    next.delete('recipe')
    setParams(next, { replace: true })
  }

  const send = async (text: string) => {
    const content = text.trim()
    if (!content || busy) return
    setBusy(true)
    setDraft('')
    const userMsg: ChatMessage = {
      id: uid('msg'),
      role: 'user',
      content,
      createdAt: nowIso(),
      attachments: [...attachedRecipes.map((r) => ({ type: 'recipe' as const, id: r.id, label: r.title })), ...attachedImages.map((m) => ({ type: 'image' as const, id: m.id, label: m.name }))],
    }
    let conv: AIConversation
    try {
      if (active) {
        conv = await repo.update('conversations', active.id, (c) => ({ messages: [...c.messages, userMsg] }))
      } else {
        conv = await repo.create('conversations', { title: content.slice(0, 60), messages: [userMsg] })
        select(conv.id)
      }
    } catch (e) {
      setBusy(false)
      return toast.error(t('Could not save message'), String(e))
    }
    try {
      const ctx = await buildContext()
      const images: Blob[] = []
      if (ai.sendsDataExternally && aiSettings.allowImages) for (const a of attachedImages) { const b = await getAssetBlob(a); if (b) images.push(b) }
      const reply = await ai.chat({ conversation: conv, message: userMsg, attachedRecipes, attachedImages: images }, ctx)
      const msg: ChatMessage = { id: uid('msg'), role: 'assistant', content: reply.content, createdAt: nowIso(), provider: ai.label, isAI: ai.isAI, ideas: reply.ideas, actions: reply.actions }
      await repo.update('conversations', conv.id, (c) => ({ messages: [...c.messages, msg] }))
      setAttachedImages([])
    } catch (e) {
      const msg: ChatMessage = { id: uid('msg'), role: 'assistant', content: `**${t('{provider} could not answer.', { provider: ai.label })}** ${e instanceof Error ? e.message : String(e)}\n\n${t('Your message is saved. You can retry, or switch to the local engine in Settings → AI.')}`, createdAt: nowIso(), provider: ai.label, isAI: ai.isAI, error: true }
      await repo.update('conversations', conv.id, (c) => ({ messages: [...c.messages, msg] })).catch(() => {})
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  const remove = async (c: AIConversation) => {
    if (!(await confirmDialog({ title: t('Delete conversation?'), description: t('“{title}” will be permanently deleted.', { title: c.title }), confirmLabel: t('Delete'), tone: 'danger' }))) return
    await repo.remove('conversations', c.id)
    if (activeId === c.id) select(null)
  }

  return (
    <div className="flex h-[calc(100vh-0px)] min-h-0 max-lg:h-[calc(100vh-56px)]">
      {/* History */}
      <aside className="hidden w-[270px] shrink-0 flex-col border-r border-line bg-paper-2/40 md:flex">
        <div className="space-y-2.5 p-4">
          <Button variant="primary" className="w-full" icon={<MessageSquarePlus />} onClick={() => select(null)}>{t('New conversation')}</Button>
          <SearchInput value={q} onChange={setQ} placeholder={t('Search history…')} />
        </div>
        <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {sorted.length === 0 && <p className="px-3 py-6 text-center text-[12.5px] text-muted">{q ? t('No matches.') : t('No conversations yet.')}</p>}
          {sorted.map((c) => (
            <div key={c.id} className={cn('group flex items-center gap-1 rounded-[10px] px-2.5 py-2 transition-colors', c.id === activeId ? 'bg-white shadow-[var(--shadow-soft)]' : 'hover:bg-white/60')}>
              <button className="min-w-0 flex-1 text-left" onClick={() => select(c.id)}>
                <div className="flex items-center gap-1.5 truncate text-[13px] font-medium">{c.pinned && <Pin className="size-3 shrink-0 text-sage" />}<span className="truncate">{c.title}</span></div>
                <div className="font-meta text-[11px] text-muted">{ago(c.updatedAt)} · {t('{length} messages', { length: c.messages.length })}</div>
              </button>
              <Menu
                trigger={(p) => <button {...p} className="rounded p-1 text-faint opacity-0 group-hover:opacity-100 hover:text-ink focus:opacity-100" aria-label={t('Conversation options')}><MoreHorizontal className="size-4" /></button>}
                items={[
                  { label: c.pinned ? t('Unpin') : t('Pin'), icon: c.pinned ? <PinOff /> : <Pin />, onClick: () => repo.update('conversations', c.id, { pinned: !c.pinned }) },
                  { label: t('Delete'), icon: <Trash2 />, danger: true, onClick: () => remove(c) },
                ]}
              />
            </div>
          ))}
        </div>
      </aside>

      {/* Chat */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line px-6 py-3.5">
          <div className="min-w-0">
            <div className="eyebrow">{t('AI Creative Director')}</div>
            <div className="truncate font-meta text-[14px] font-semibold">{active?.title ?? t('New conversation')}</div>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={ai.isAI ? 'sage' : 'outline'} icon={ai.isAI ? <Sparkles /> : <Settings2 />} title={ai.isAI ? t('Real language model') : t('Rule-based engine running locally in your browser')}>
              {ai.isAI ? ai.label : t('Local engine · not AI')}
            </Badge>
            <Button size="sm" variant="ghost" onClick={() => nav('/settings?tab=ai')}>{t('AI settings')}</Button>
          </div>
        </header>

        <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[780px] px-6 py-8">
            {!active || active.messages.length === 0 ? (
              <Intro isAI={ai.isAI} external={ai.sendsDataExternally} onPick={send} />
            ) : (
              <div className="space-y-6">
                {active.messages.map((m) => (
                  <Message key={m.id} m={m} onAction={(a) => attempt(() => runChatAction(a, nav), t('Action failed'))} onIdea={(i) => attempt(() => ideaToRecipe(i, nav), t('Could not create recipe'))} />
                ))}
                {busy && (
                  <div className="flex items-center gap-2.5 text-[13px] text-muted"><Spinner className="size-4" /> {ai.isAI ? t('{provider} is thinking…', { provider: ai.label }) : t('Working it out…')}</div>
                )}
                <div ref={endRef} />
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-line bg-paper/90 px-6 py-4 backdrop-blur">
          <div className="mx-auto max-w-[780px]">
            {(attachedRecipes.length > 0 || attachedImages.length > 0) && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {attachedRecipes.map((r) => (
                  <span key={r.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pr-1.5 pl-2.5 text-[12px]"><BookOpen className="size-3 text-sage" />{r.title}<button onClick={() => setAttachedRecipes((a) => a.filter((x) => x.id !== r.id))} aria-label={t('Remove')}><X className="size-3 text-muted" /></button></span>
                ))}
                {attachedImages.map((m) => (
                  <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white py-0.5 pr-1.5 pl-0.5 text-[12px]"><AssetImage asset={m} preferThumb className="size-5 overflow-hidden rounded-full" />{m.name}<button onClick={() => setAttachedImages((a) => a.filter((x) => x.id !== m.id))} aria-label={t('Remove')}><X className="size-3 text-muted" /></button></span>
                ))}
              </div>
            )}
            {attachedImages.length > 0 && !(ai.sendsDataExternally && aiSettings.allowImages) && (
              <p className="mb-2 text-[11.5px] text-muted">{ai.isAI ? t('Image sending is off in Settings → AI, so only the image name is used.') : t('The local engine cannot see images — it will only use the image name. Connect an AI provider to analyse photos.')}</p>
            )}
            <div className="flex items-end gap-2 rounded-[18px] border border-line-strong bg-white p-2 shadow-[var(--shadow-soft)] focus-within:border-ink">
              <div className="flex gap-0.5 pb-0.5">
                <IconButton label={t('Attach recipe')} variant="ghost" size="sm" onClick={() => setPickRecipe(true)}><BookOpen /></IconButton>
                <IconButton label={t('Attach image')} variant="ghost" size="sm" onClick={() => setPickImage(true)}><ImagePlus /></IconButton>
              </div>
              <Textarea
                ref={inputRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    send(draft)
                  }
                }}
                placeholder={t('Ask for ideas, a week plan, a Reel for a recipe…')}
                className="max-h-40 min-h-[40px] flex-1 resize-none border-0 bg-transparent px-1 py-2 shadow-none focus:ring-0"
              />
              <IconButton label={t('Send')} variant="primary" disabled={!draft.trim() || busy} onClick={() => send(draft)}><ArrowUp /></IconButton>
            </div>
            <p className="mt-2 text-center font-meta text-[11px] text-faint">
              {ai.sendsDataExternally ? t('Messages and attached recipes are sent to {provider}. Verify recipes before filming.', { provider: ai.label }) : t('Answers come from a rule-based engine running on this device. Nothing is sent anywhere.')}
            </p>
          </div>
        </div>
      </div>

      <RecipePicker open={pickRecipe} onClose={() => setPickRecipe(false)} multiple initial={attachedRecipes.map((r) => r.id)} onPick={(rs) => setAttachedRecipes(rs)} title={t('Attach recipes')} />
      <MediaPicker open={pickImage} onClose={() => setPickImage(false)} kind="image" multiple onPick={(as) => setAttachedImages(as)} title={t('Attach images')} uploadCategory="reference" />
    </div>
  )
}

function Intro({ isAI, external, onPick }: { isAI: boolean; external: boolean; onPick: (tt: string) => void }) {
  return (
    <div>
      <h1 className="display text-[44px] leading-[1.02]">{t('What are we making next?')}</h1>
      <p className="mt-3 max-w-[560px] text-[14px] leading-relaxed text-muted">{t('Ask in English or Czech. Your creative director knows your recipes, reels, plans and kitchen — and turns answers into recipes, reels and planner entries.')}</p>
      {!isAI && (
        <Card className="mt-5 flex gap-3 bg-paper-2/50">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-sage" />
          <div className="text-[12.5px] leading-relaxed text-ink-2">
            <b>{t('You are using the local engine.')}</b>{' '}{t('It’s a rule-based planner that works offline and reads only your local data — it is not a language model, so answers are template-based. For free-form creative answers, add your own Anthropic API key in Settings → AI.')}</div>
        </Card>
      )}
      {external && <Card className="mt-5 text-[12.5px] text-ink-2"><Sparkles className="mr-1.5 inline size-3.5 text-sage" />{t('Connected to a real AI provider. Your messages and the recipes you attach are sent to it.')}</Card>}
      <div className="mt-7">
        <div className="eyebrow mb-3">{t('Try asking')}</div>
        <div className="flex flex-wrap gap-2">
          {QUICK.map((p) => (
            <button key={p} onClick={() => onPick(p)} className="rounded-full border border-line bg-white px-3.5 py-2 text-left text-[13px] text-ink-2 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:text-ink">
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function Message({ m, onAction, onIdea }: { m: ChatMessage; onAction: (a: NonNullable<ChatMessage['actions']>[number]) => void; onIdea: (i: IdeaCard) => void }) {
  const nav = useNavigate()
  if (m.role === 'user')
    return (
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
        <div className="max-w-[80%]">
          <div className="rounded-[18px] rounded-br-md bg-ink px-4 py-2.5 text-[14px] leading-relaxed text-paper">{m.content}</div>
          {m.attachments && m.attachments.length > 0 && <div className="mt-1 text-right font-meta text-[11px] text-muted">{t('Attached: {0}', { '0': m.attachments.map((a) => a.label).join(', ') })}</div>}
        </div>
      </motion.div>
    )
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
      <span className={cn('mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full', m.error ? 'bg-rose-light text-rose' : 'bg-sage-light text-sage-dark')}>
        {m.isAI ? <Sparkles className="size-3.5" /> : <Lightbulb className="size-3.5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-1 font-meta text-[11px] text-muted">{m.isAI ? m.provider : t('Local engine · not AI')}</div>
        <Markdown text={m.content} className="text-[14px] leading-relaxed text-ink-2" />
        {m.ideas && m.ideas.length > 0 && (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <AnimatePresence>
              {m.ideas.map((i) => (
                <Card key={i.id} className="flex flex-col">
                  <div className="font-display text-[20px] leading-tight">{i.title}</div>
                  <p className="mt-1 flex-1 text-[12.5px] leading-relaxed text-muted">{i.summary}</p>
                  {i.hook && <p className="mt-2 text-[12px] text-ink-2"><span className="eyebrow mr-1">{t('Hook')}</span>{i.hook}</p>}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {i.recipeId ? (
                      <Button size="xs" onClick={() => nav(`/recipes/${i.recipeId}`)}>{t('Open recipe')}</Button>
                    ) : (
                      <Button size="xs" variant="accent" onClick={() => onIdea(i)}>{t('Draft recipe')}</Button>
                    )}
                    <Button size="xs" variant="ghost" onClick={() => nav(`/inspiration?new=1&title=${encodeURIComponent(i.title)}&note=${encodeURIComponent(i.summary)}`)}>{t('Save to inspiration')}</Button>
                  </div>
                </Card>
              ))}
            </AnimatePresence>
          </div>
        )}
        {m.actions && m.actions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {m.actions.map((a) => (
              <Button key={a.id} size="sm" variant="secondary" onClick={() => onAction(a)}>{a.label}</Button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  )
}
