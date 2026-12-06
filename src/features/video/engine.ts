/**
 * Real, in-browser video rendering: draws the timeline onto a 1080×1920 canvas
 * and records it with MediaRecorder (MP4 where the browser supports it, otherwise WebM).
 * Rendering happens in real time — a 30-second reel takes ~30 seconds to export.
 */
import type { EditProject, MediaAsset, TextLayer, TimelineClip } from '@/data/schema'
import { resolveUrl } from '@/data/storage/files'
import { t } from '@/i18n'

export const OUT_W = 1080
export const OUT_H = 1920

export function pickMimeType(): { mime: string; ext: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined') return null
  const candidates: Array<[string, 'mp4' | 'webm']> = [
    ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'mp4'],
    ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'mp4'],
    ['video/mp4;codecs=avc1,mp4a.40.2', 'mp4'],
    ['video/mp4;codecs=avc1,opus', 'mp4'],
    ['video/mp4;codecs=avc1', 'mp4'],
    ['video/mp4', 'mp4'],
    ['video/webm;codecs=vp9,opus', 'webm'],
    ['video/webm;codecs=vp8,opus', 'webm'],
    ['video/webm', 'webm'],
  ]
  for (const [m, ext] of candidates) if (MediaRecorder.isTypeSupported(m)) return { mime: m, ext }
  return null
}

export function clipLength(c: TimelineClip) {
  return Math.max(0.1, (c.outSec - c.inSec) / (c.speed || 1))
}
export function timelineLength(p: EditProject) {
  return p.clips.reduce((a, c) => a + clipLength(c), 0)
}

interface Source { clip: TimelineClip; asset: MediaAsset; el: HTMLVideoElement | HTMLImageElement }

async function loadSources(p: EditProject, assets: MediaAsset[]): Promise<Source[]> {
  const out: Source[] = []
  for (const clip of p.clips) {
    const asset = assets.find((a) => a.id === clip.assetId)
    if (!asset) throw new Error(t('A clip on the timeline was deleted from the Media Library.'))
    const url = await resolveUrl(asset.storage)
    if (!url) throw new Error(t('File for “{name}” is missing.', { name: asset.name }))
    if (asset.kind === 'image') {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src = url
      await img.decode()
      out.push({ clip, asset, el: img })
    } else {
      const v = document.createElement('video')
      v.src = url
      v.crossOrigin = 'anonymous'
      v.playsInline = true
      v.preload = 'auto'
      v.muted = false
      await new Promise<void>((res, rej) => {
        v.onloadeddata = () => res()
        v.onerror = () => rej(new Error(t('“{name}” cannot be decoded by this browser (try MP4/H.264).', { name: asset.name })))
      })
      out.push({ clip, asset, el: v })
    }
  }
  return out
}

function drawCover(ctx: CanvasRenderingContext2D, el: CanvasImageSource, sw: number, sh: number) {
  const s = Math.max(OUT_W / sw, OUT_H / sh)
  const w = sw * s
  const h = sh * s
  ctx.drawImage(el, (OUT_W - w) / 2, (OUT_H - h) / 2, w, h)
}

export function drawTexts(ctx: CanvasRenderingContext2D, texts: TextLayer[], tt: number) {
  for (const tl of texts) {
    if (tt < tl.startSec || tt > tl.endSec || !tl.text.trim()) continue
    const size = tl.size
    ctx.font = `600 ${size}px "Manrope Variable", "DM Sans Variable", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const lines = tl.text.split('\n')
    const y0 = tl.position === 'top' ? 360 : tl.position === 'center' ? OUT_H / 2 - ((lines.length - 1) * size * 1.2) / 2 : OUT_H - 420 - (lines.length - 1) * size * 1.2
    lines.forEach((line, i) => {
      const y = y0 + i * size * 1.2
      if (tl.background) {
        const w = ctx.measureText(line).width + size * 0.9
        ctx.fillStyle = 'rgba(255,255,255,0.92)'
        const h = size * 1.35
        ctx.beginPath()
        ctx.roundRect(OUT_W / 2 - w / 2, y - h / 2, w, h, h * 0.25)
        ctx.fill()
        ctx.fillStyle = tl.color === '#FFFFFF' ? '#282720' : tl.color
      } else {
        ctx.shadowColor = 'rgba(0,0,0,0.45)'
        ctx.shadowBlur = 16
        ctx.fillStyle = tl.color
      }
      ctx.fillText(line, OUT_W / 2, y)
      ctx.shadowBlur = 0
    })
  }
}

export interface PlayHandle { stop: () => void; done: Promise<void> }

/**
 * Plays the timeline onto a canvas in real time. Used both for preview and export.
 * onTime reports the global timeline position in seconds.
 */
export async function playTimeline(canvas: HTMLCanvasElement, p: EditProject, assets: MediaAsset[], opts: { audio?: AudioContext; audioDest?: AudioNode; onTime?: (tt: number) => void; startAt?: number } = {}): Promise<PlayHandle> {
  canvas.width = OUT_W
  canvas.height = OUT_H
  const ctx = canvas.getContext('2d')!
  const sources = await loadSources(p, assets)
  if (opts.audio && opts.audioDest) {
    for (const s of sources) {
      if (s.el instanceof HTMLVideoElement) {
        const node = opts.audio.createMediaElementSource(s.el)
        const g = opts.audio.createGain()
        g.gain.value = s.clip.muted ? 0 : 1
        node.connect(g).connect(opts.audioDest)
      }
    }
  } else {
    for (const s of sources) if (s.el instanceof HTMLVideoElement) s.el.muted = s.clip.muted
  }
  let stopped = false
  let raf = 0
  const done = (async () => {
    let offset = 0
    for (const s of sources) {
      const len = clipLength(s.clip)
      if (opts.startAt && offset + len <= opts.startAt) { offset += len; continue }
      if (stopped) break
      const startedAt = performance.now()
      const skip = opts.startAt && opts.startAt > offset ? opts.startAt - offset : 0
      if (s.el instanceof HTMLVideoElement) {
        const v = s.el
        v.playbackRate = s.clip.speed
        v.currentTime = s.clip.inSec + skip * s.clip.speed
        await new Promise<void>((r) => { v.onseeked = () => r(); setTimeout(r, 1500) })
        await v.play().catch(() => {})
      }
      await new Promise<void>((resolve) => {
        const frame = () => {
          if (stopped) return resolve()
          const local = skip + (performance.now() - startedAt) / 1000
          const el = s.el
          if (el instanceof HTMLVideoElement) {
            if (el.currentTime >= s.clip.outSec || el.ended || local >= len + 0.5) { el.pause(); return resolve() }
            drawCover(ctx, el, el.videoWidth, el.videoHeight)
          } else {
            if (local >= len) return resolve()
            // gentle Ken Burns on stills
            const z = 1 + 0.04 * (local / len)
            ctx.save()
            ctx.translate(OUT_W / 2, OUT_H / 2)
            ctx.scale(z, z)
            ctx.translate(-OUT_W / 2, -OUT_H / 2)
            drawCover(ctx, el, el.naturalWidth, el.naturalHeight)
            ctx.restore()
          }
          const gt = offset + Math.min(local, len)
          drawTexts(ctx, p.texts, gt)
          opts.onTime?.(gt)
          raf = requestAnimationFrame(frame)
        }
        frame()
      })
      offset += len
    }
    cancelAnimationFrame(raf)
  })()
  return {
    stop: () => {
      stopped = true
      cancelAnimationFrame(raf)
      for (const s of sources) if (s.el instanceof HTMLVideoElement) s.el.pause()
    },
    done,
  }
}

export async function exportVideo(p: EditProject, assets: MediaAsset[], onProgress: (pct: number) => void, signal: { cancelled: boolean }): Promise<{ blob: Blob; ext: string; mime: string }> {
  const fmt = pickMimeType()
  if (!fmt) throw new Error(t('This browser cannot record video (MediaRecorder is unavailable). Try a current version of Chrome, Edge or Safari.'))
  if (p.clips.length === 0) throw new Error(t('The timeline is empty.'))
  const canvas = document.createElement('canvas')
  canvas.width = OUT_W
  canvas.height = OUT_H
  const audio = new AudioContext()
  await audio.resume().catch(() => {})
  const dest = audio.createMediaStreamDestination()
  // A silent source keeps audio samples flowing; without it some encoders stall
  // the whole file when the timeline has only stills or muted clips.
  const silence = audio.createConstantSource()
  silence.offset.value = 0
  silence.connect(dest)
  silence.start()
  const stream = canvas.captureStream(p.fps)
  dest.stream.getAudioTracks().forEach((tt) => stream.addTrack(tt))
  const rec = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: p.fps === 60 ? 12_000_000 : 8_000_000, audioBitsPerSecond: 160_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const total = timelineLength(p)
  const handle = await playTimeline(canvas, p, assets, { audio, audioDest: dest, onTime: (tt) => onProgress(Math.min(0.99, tt / total)) })
  rec.start(250)
  const watcher = setInterval(() => signal.cancelled && handle.stop(), 200)
  await handle.done
  clearInterval(watcher)
  await new Promise<void>((r) => { rec.onstop = () => r(); rec.stop() })
  stream.getTracks().forEach((tt) => tt.stop())
  audio.close().catch(() => {})
  if (signal.cancelled) throw new Error(t('Export cancelled'))
  onProgress(1)
  return { blob: new Blob(chunks, { type: fmt.mime.split(';')[0] }), ext: fmt.ext, mime: fmt.mime.split(';')[0] }
}
