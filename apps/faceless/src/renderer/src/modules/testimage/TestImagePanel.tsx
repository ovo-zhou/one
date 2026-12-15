import { useCallback, useEffect, useRef, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Check, Download, Minus, Plus, X } from 'lucide-react'
import { MAX_TEST_IMAGE_COUNT, type TestImageFormat } from '../../../../shared/contracts'
import { Button } from '../../components/ui/button'
import { cn } from '../../lib/utils'

const BACKGROUNDS = [
  ['gradient', '渐变'],
  ['solid', '纯色'],
  ['transparent', '透明']
] as const

const GRADIENTS = [
  { name: '青山远黛', start: '#48c6a7', end: '#247ba0' },
  { name: '桃花春水', start: '#f6bec8', end: '#d86c83' },
  { name: '紫气东来', start: '#b8a1d9', end: '#68569b' },
  { name: '敦煌暮色', start: '#e9b56b', end: '#b7533c' },
  { name: '雨过天青', start: '#81c7d4', end: '#416c94' },
  { name: '翠竹清风', start: '#a8ca89', end: '#277864' }
]

const SOLID_COLORS = [
  ['天青', '#77c1c8'],
  ['竹青', '#789262'],
  ['松花绿', '#4c8d7b'],
  ['孔雀蓝', '#0e7c86'],
  ['靛青', '#2e4e7e'],
  ['紫藤', '#9b8ab8'],
  ['桃红', '#eea2a4'],
  ['胭脂', '#b54153'],
  ['朱砂', '#c04851'],
  ['柿橙', '#e17b45'],
  ['秋香', '#d4b46a'],
  ['墨色', '#303a3a']
] as const

interface Config {
  width: number
  height: number
  bgMode: (typeof BACKGROUNDS)[number][0]
  solidColor: string
  gradStart: string
  gradEnd: string
  gradAngle: number
  textColor: string
  text: string
  fontSize: number
  autoFontSize: boolean
  borderWidth: number
  borderColor: string
  format: TestImageFormat
  scale: 1 | 2 | 3
}

const DEFAULT_CONFIG: Config = {
  width: 1280,
  height: 720,
  bgMode: 'gradient',
  solidColor: SOLID_COLORS[0][1],
  gradStart: GRADIENTS[0].start,
  gradEnd: GRADIENTS[0].end,
  gradAngle: 135,
  textColor: '#ffffff',
  text: '',
  fontSize: 48,
  autoFontSize: true,
  borderWidth: 0,
  borderColor: '#ffffff',
  format: 'png',
  scale: 1
}

const MIN_SIZE = 1
const MAX_SIZE = 8000

const RATIOS: { label: string; w: number; h: number }[] = [
  { label: '自由', w: 0, h: 0 },
  { label: '1:1', w: 1, h: 1 },
  { label: '16:9', w: 16, h: 9 },
  { label: '9:16', w: 9, h: 16 },
  { label: '4:3', w: 4, h: 3 },
  { label: '3:4', w: 3, h: 4 }
]

const PRESETS: { label: string; w: number; h: number }[] = [
  { label: '1080p', w: 1920, h: 1080 },
  { label: '720p', w: 1280, h: 720 },
  { label: '480p', w: 854, h: 480 },
  { label: '方形 1080', w: 1080, h: 1080 },
  { label: 'OG 图', w: 1200, h: 630 },
  { label: '头像', w: 400, h: 400 },
  { label: '横幅广告', w: 728, h: 90 },
  { label: '中矩形广告', w: 300, h: 250 },
  { label: '竖幅广告', w: 160, h: 600 }
]

const FORMATS: { value: TestImageFormat; label: string }[] = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'webp', label: 'WebP' }
]

const clampSize = (n: number): number => Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(n)))

/** Draws the test image at (w*scale, h*scale). */
function drawImage(
  ctx: CanvasRenderingContext2D,
  cfg: Config,
  w: number,
  h: number,
  suffix = ''
): void {
  const s = w / cfg.width
  if (cfg.bgMode === 'transparent') {
    ctx.clearRect(0, 0, w, h)
  } else if (cfg.bgMode === 'gradient') {
    const rad = ((cfg.gradAngle - 90) * Math.PI) / 180
    const cx = w / 2
    const cy = h / 2
    const len = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))
    const grad = ctx.createLinearGradient(
      cx - (Math.cos(rad) * len) / 2,
      cy - (Math.sin(rad) * len) / 2,
      cx + (Math.cos(rad) * len) / 2,
      cy + (Math.sin(rad) * len) / 2
    )
    grad.addColorStop(0, cfg.gradStart)
    grad.addColorStop(1, cfg.gradEnd)
    ctx.fillStyle = grad
  } else {
    ctx.fillStyle = cfg.solidColor
  }
  if (cfg.bgMode !== 'transparent') ctx.fillRect(0, 0, w, h)

  const text = cfg.text.trim() ? cfg.text : `${cfg.width}×${cfg.height}`
  const lines = (text + suffix).split('\n')
  const auto =
    cfg.autoFontSize || !cfg.fontSize
      ? Math.max(12, Math.min((cfg.height / (lines.length * 1.6)) | 0, (cfg.width / 8) | 0))
      : cfg.fontSize
  const size = auto * s
  ctx.font = `${size}px ui-sans-serif, -apple-system, "PingFang SC", "Segoe UI", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = cfg.textColor
  const lineHeight = size * 1.4
  const startY = h / 2 - ((lines.length - 1) * lineHeight) / 2
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], w / 2, startY + i * lineHeight, w * 0.92)
  }

  if (cfg.borderWidth > 0) {
    ctx.strokeStyle = cfg.borderColor
    ctx.lineWidth = cfg.borderWidth * s
    const half = (cfg.borderWidth * s) / 2
    ctx.strokeRect(half, half, w - cfg.borderWidth * s, h - cfg.borderWidth * s)
  }
}

function toBlob(canvas: HTMLCanvasElement, format: TestImageFormat): Promise<Blob | null> {
  const mime = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png'
  return new Promise((resolve) => canvas.toBlob(resolve, mime, 0.92))
}

function Field({
  label,
  detail,
  children
}: {
  label: string
  detail?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <fieldset className="min-w-0 text-sm">
      <legend className="mb-1.5 w-full text-xs font-medium text-muted-foreground">
        {label}
        {detail && <span className="float-right text-foreground">{detail}</span>}
      </legend>
      {children}
    </fieldset>
  )
}

function ColorSwatch({
  name,
  background,
  selected,
  onClick
}: {
  name: string
  background: string
  selected: boolean
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      title={name}
      aria-label={name}
      aria-pressed={selected}
      onClick={onClick}
      style={{ background }}
      className="grid h-8 cursor-pointer place-items-center rounded-lg border border-black/10 ring-offset-card transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:ring-2 aria-pressed:ring-foreground aria-pressed:ring-offset-2 dark:border-white/15"
    >
      {selected && (
        <Check className="size-4 rounded-full bg-black/55 p-0.5 text-white" strokeWidth={3} />
      )}
    </button>
  )
}

const inputClass =
  'h-8 w-full rounded-lg border border-border bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30'

function ColorInput({
  label,
  value,
  onChange
}: {
  label: string
  value: string
  onChange: (v: string) => void
}): React.JSX.Element {
  // Keep incomplete hex edits out of CanvasGradient.addColorStop().
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <span className="flex h-8 items-center gap-2 rounded-lg border border-border bg-background px-2">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="size-5 cursor-pointer rounded border-none bg-transparent p-0"
        aria-label={`选择${label}`}
      />
      <input
        type="text"
        aria-label={label}
        value={draft ?? value}
        onChange={(e) => {
          const next = e.target.value
          setDraft(next)
          const hex = next.replace(/^#/, '').toLowerCase()
          if (/^[0-9a-f]{6}$/.test(hex)) onChange(`#${hex}`)
          if (/^[0-9a-f]{3}$/.test(hex)) onChange(`#${hex.replace(/./g, '$&$&')}`)
        }}
        onBlur={() => setDraft(null)}
        className="w-full bg-transparent font-mono text-xs uppercase outline-none"
        spellCheck={false}
      />
    </span>
  )
}

export default function TestImagePanel(): React.JSX.Element {
  const [cfg, setCfg] = useState<Config>(DEFAULT_CONFIG)
  const [ratio, setRatio] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [count, setCount] = useState<number | ''>(1)
  const [progress, setProgress] = useState<number | null>(null)
  const [exportError, setExportError] = useState('')
  const [savedMessage, setSavedMessage] = useState('')
  const previewRef = useRef<HTMLCanvasElement>(null)
  const [previewSize, setPreviewSize] = useState({ w: 0, h: 0 })

  const patch = useCallback((p: Partial<Config>): void => {
    setCfg((c) => ({ ...c, ...p }))
  }, [])

  const setWidth = (w: number): void => {
    const width = clampSize(w)
    const r = RATIOS[ratio]
    setCfg((c) => ({
      ...c,
      width,
      height: r.w > 0 ? clampSize((width * r.h) / r.w) : c.height
    }))
  }
  const setHeight = (h: number): void => {
    const height = clampSize(h)
    const r = RATIOS[ratio]
    setCfg((c) => ({
      ...c,
      height,
      width: r.w > 0 ? clampSize((height * r.w) / r.h) : c.width
    }))
  }

  /** Applies a ratio in one step: keeps width, recomputes height from the NEW ratio. */
  const applyRatio = (i: number): void => {
    setRatio(i)
    const r = RATIOS[i]
    if (r.w <= 0) return
    setCfg((c) => ({ ...c, height: clampSize((c.width * r.h) / r.w) }))
  }

  const applyPreset = (w: number, h: number): void => {
    setCfg((c) => ({ ...c, width: w, height: h }))
    const match = RATIOS.findIndex((r) => r.w > 0 && Math.abs(w / h - r.w / r.h) < 0.001)
    setRatio(match >= 0 ? match : 0)
  }

  // Render preview: draw at a display resolution capped for the panel.
  useEffect(() => {
    const canvas = previewRef.current
    if (!canvas) return
    const maxW = 640
    const maxH = 420
    const scale = Math.min(1, maxW / cfg.width, maxH / cfg.height)
    const w = Math.max(1, Math.round(cfg.width * scale))
    const h = Math.max(1, Math.round(cfg.height * scale))
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    drawImage(ctx, cfg, w, h)
    setPreviewSize({ w, h })
  }, [cfg])

  const transparent = cfg.bgMode === 'transparent'
  const jpegWarn = transparent && cfg.format === 'jpeg'
  const solidName = SOLID_COLORS.find(([, color]) => color === cfg.solidColor)?.[0]
  const gradientName = GRADIENTS.find(
    ({ start, end }) => start === cfg.gradStart && end === cfg.gradEnd
  )?.name

  const saving = progress !== null
  const quantity = count || 1
  const batch = quantity > 1
  const exportLabel = batch
    ? `导出 ${quantity} 张图片`
    : `导出 ${cfg.width * cfg.scale}×${cfg.height * cfg.scale}`

  const exportImage = async (): Promise<void> => {
    if (saving || jpegWarn || !count) return
    setProgress(0)
    setExportError('')
    setSavedMessage('')
    let completed = 0
    try {
      const batchDir = batch ? await window.api.beginTestImageBatch(quantity) : undefined
      if (batchDir === null) return
      const canvas = document.createElement('canvas')
      canvas.width = cfg.width * cfg.scale
      canvas.height = cfg.height * cfg.scale
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('无法创建画布')
      for (let i = 1; i <= quantity; i++) {
        setProgress(i)
        const suffix = batch ? `_${String(i).padStart(2, '0')}` : ''
        drawImage(ctx, cfg, canvas.width, canvas.height, suffix)
        const blob = await toBlob(canvas, cfg.format)
        if (!blob) throw new Error('导出失败')
        const path = await window.api.saveTestImage({
          fileName: `测试图 ${cfg.width}x${cfg.height}${suffix}`,
          format: cfg.format,
          data: await blob.arrayBuffer(),
          batchDir
        })
        if (!path) return
        completed++
        if (!batch) setSavedMessage(`已保存：${path}`)
      }
      if (batch) setSavedMessage(`已保存 ${quantity} 张图片至：${batchDir}`)
      setExportOpen(false)
    } catch (err) {
      console.error('[testimage] export failed:', err)
      setExportError(completed ? `导出失败，已保存 ${completed} 张图片。` : '导出失败，请重试。')
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="flex h-full flex-1 overflow-hidden p-2">
      <div className="flex h-full w-full flex-col gap-2 lg:flex-row">
        {/* Config panel */}
        <section className="flex w-full flex-col gap-2 lg:w-80 lg:shrink-0 lg:overflow-y-auto">
          <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
            <Field label="尺寸（px，1–8000）">
              <span className="flex items-center gap-2">
                <input
                  type="number"
                  min={MIN_SIZE}
                  max={MAX_SIZE}
                  value={cfg.width}
                  onChange={(e) => setWidth(Number(e.target.value) || MIN_SIZE)}
                  className={cn(inputClass, 'font-mono')}
                  aria-label="宽度"
                />
                <span className="text-muted-foreground">×</span>
                <input
                  type="number"
                  min={MIN_SIZE}
                  max={MAX_SIZE}
                  value={cfg.height}
                  onChange={(e) => setHeight(Number(e.target.value) || MIN_SIZE)}
                  className={cn(inputClass, 'font-mono')}
                  aria-label="高度"
                />
              </span>
            </Field>

            <Field label="比例锁定">
              <span className="flex flex-wrap gap-1.5">
                {RATIOS.map((r, i) => (
                  <Button
                    key={r.label}
                    size="xs"
                    variant={ratio === i ? 'default' : 'outline'}
                    onClick={() => applyRatio(i)}
                  >
                    {r.label}
                  </Button>
                ))}
              </span>
            </Field>

            <Field label="常用尺寸">
              <span className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <Button
                    key={p.label}
                    size="xs"
                    variant={cfg.width === p.w && cfg.height === p.h ? 'default' : 'outline'}
                    onClick={() => applyPreset(p.w, p.h)}
                  >
                    {p.label}
                  </Button>
                ))}
              </span>
            </Field>
          </div>

          <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
            <Field label="背景">
              <span className="flex gap-1.5">
                {BACKGROUNDS.map(([mode, label]) => (
                  <Button
                    key={mode}
                    size="xs"
                    aria-pressed={cfg.bgMode === mode}
                    variant={cfg.bgMode === mode ? 'default' : 'outline'}
                    onClick={() => patch({ bgMode: mode })}
                  >
                    {label}
                  </Button>
                ))}
              </span>
            </Field>

            {cfg.bgMode === 'solid' && (
              <>
                <Field label="快捷颜色" detail={solidName ?? '自定义'}>
                  <div className="grid grid-cols-6 gap-2">
                    {SOLID_COLORS.map(([name, color]) => (
                      <ColorSwatch
                        key={name}
                        name={name}
                        background={color}
                        selected={solidName === name}
                        onClick={() => patch({ solidColor: color })}
                      />
                    ))}
                  </div>
                </Field>
                <Field label="背景颜色">
                  <ColorInput
                    label="背景颜色"
                    value={cfg.solidColor}
                    onChange={(solidColor) => patch({ solidColor })}
                  />
                </Field>
              </>
            )}
            {cfg.bgMode === 'gradient' && (
              <>
                <Field label="快捷渐变" detail={gradientName ?? '自定义'}>
                  <div className="grid grid-cols-6 gap-2">
                    {GRADIENTS.map(({ name, start, end }) => (
                      <ColorSwatch
                        key={name}
                        name={name}
                        background={`linear-gradient(${cfg.gradAngle}deg, ${start}, ${end})`}
                        selected={gradientName === name}
                        onClick={() => patch({ gradStart: start, gradEnd: end })}
                      />
                    ))}
                  </div>
                </Field>
                <Field label="渐变起始色">
                  <ColorInput
                    label="渐变起始色"
                    value={cfg.gradStart}
                    onChange={(gradStart) => patch({ gradStart })}
                  />
                </Field>
                <Field label="渐变结束色">
                  <ColorInput
                    label="渐变结束色"
                    value={cfg.gradEnd}
                    onChange={(gradEnd) => patch({ gradEnd })}
                  />
                </Field>
                <Field label={`渐变角度（${cfg.gradAngle}°）`}>
                  <input
                    type="range"
                    aria-label="渐变角度"
                    min={0}
                    max={360}
                    value={cfg.gradAngle}
                    onChange={(e) => patch({ gradAngle: Number(e.target.value) })}
                    className="w-full"
                  />
                </Field>
              </>
            )}
          </div>

          <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
            <Field label="文字（留空显示尺寸，支持多行）">
              <textarea
                aria-label="图片文字"
                value={cfg.text}
                onChange={(e) => patch({ text: e.target.value })}
                rows={3}
                spellCheck={false}
                className="w-full resize-none rounded-lg border border-border bg-background p-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                placeholder={`${cfg.width}×${cfg.height}（默认）`}
              />
            </Field>
            <Field label="文字颜色">
              <ColorInput
                label="文字颜色"
                value={cfg.textColor}
                onChange={(textColor) => patch({ textColor })}
              />
            </Field>
            <Field label="字号">
              <span className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={cfg.autoFontSize}
                    onChange={(e) => patch({ autoFontSize: e.target.checked })}
                    className="size-3.5"
                  />
                  自动
                </label>
                <input
                  type="number"
                  aria-label="字号"
                  min={8}
                  max={999}
                  value={cfg.fontSize}
                  disabled={cfg.autoFontSize}
                  onChange={(e) => patch({ fontSize: Number(e.target.value) || 8 })}
                  className={cn(inputClass, 'font-mono disabled:opacity-50')}
                />
              </span>
            </Field>
            <Field label={`边框宽度（${cfg.borderWidth}px）`}>
              <span className="flex items-center gap-2">
                <input
                  type="range"
                  aria-label="边框宽度"
                  min={0}
                  max={100}
                  value={cfg.borderWidth}
                  onChange={(e) => patch({ borderWidth: Number(e.target.value) })}
                  className="w-full"
                />
                <ColorInput
                  label="边框颜色"
                  value={cfg.borderColor}
                  onChange={(borderColor) => patch({ borderColor })}
                />
              </span>
            </Field>
          </div>
        </section>

        {/* Preview */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col rounded-xl border bg-card">
          <div className="flex items-center gap-2 border-b px-3 py-2">
            <span className="shrink-0 text-xs font-medium text-muted-foreground">实时预览</span>
            <span className="font-mono text-xs text-muted-foreground">
              {cfg.width}×{cfg.height}
            </span>
            {savedMessage && (
              <span
                role="status"
                className="truncate text-xs text-muted-foreground"
                title={savedMessage}
              >
                {savedMessage}
              </span>
            )}
            <Dialog.Root
              open={exportOpen}
              onOpenChange={(open) => {
                if (saving) return
                if (open) {
                  setCount(1)
                  setExportError('')
                }
                setExportOpen(open)
              }}
            >
              <Dialog.Trigger
                render={
                  <Button size="sm" variant="outline" className="ml-auto">
                    <Download />
                    导出
                  </Button>
                }
              />
              <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
                <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-88 -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-card p-5 shadow-2xl">
                  <div className="mb-4 flex items-center justify-between">
                    <Dialog.Title className="text-sm font-semibold">导出图片</Dialog.Title>
                    <Dialog.Close
                      render={<Button variant="ghost" size="icon-sm" />}
                      aria-label="关闭"
                      disabled={saving}
                    >
                      <X />
                    </Dialog.Close>
                  </div>
                  <fieldset disabled={saving} className="flex flex-col gap-4 text-sm">
                    <Field label="导出格式">
                      <span className="flex gap-1.5">
                        {FORMATS.map((f) => (
                          <Button
                            key={f.value}
                            size="xs"
                            variant={cfg.format === f.value ? 'default' : 'outline'}
                            onClick={() => patch({ format: f.value })}
                          >
                            {f.label}
                          </Button>
                        ))}
                      </span>
                    </Field>
                    <Field label="倍率（Retina）">
                      <span className="flex items-center gap-1.5">
                        {([1, 2, 3] as const).map((s) => (
                          <Button
                            key={s}
                            size="xs"
                            variant={cfg.scale === s ? 'default' : 'outline'}
                            onClick={() => patch({ scale: s })}
                          >
                            @{s}x
                          </Button>
                        ))}
                        <span className="ml-auto font-mono text-xs text-muted-foreground">
                          {cfg.width * cfg.scale}×{cfg.height * cfg.scale}
                        </span>
                      </span>
                    </Field>
                    <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                      <label htmlFor="export-count" className="font-medium">
                        导出数量
                      </label>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="icon-sm"
                          variant="outline"
                          aria-label="减少数量"
                          disabled={quantity <= 1}
                          onClick={() => setCount(quantity - 1)}
                        >
                          <Minus />
                        </Button>
                        <input
                          id="export-count"
                          type="number"
                          min={1}
                          max={MAX_TEST_IMAGE_COUNT}
                          value={count}
                          onChange={(e) => {
                            const value = e.target.valueAsNumber
                            setCount(
                              Number.isNaN(value)
                                ? ''
                                : Math.min(MAX_TEST_IMAGE_COUNT, Math.max(1, Math.round(value)))
                            )
                          }}
                          onBlur={() => setCount(quantity)}
                          className={cn(
                            inputClass,
                            'h-7 w-14 text-center text-foreground tabular-nums [&::-webkit-inner-spin-button]:appearance-none'
                          )}
                        />
                        <Button
                          size="icon-sm"
                          variant="outline"
                          aria-label="增加数量"
                          disabled={quantity >= MAX_TEST_IMAGE_COUNT}
                          onClick={() => setCount(quantity + 1)}
                        >
                          <Plus />
                        </Button>
                        <span className="ml-auto">最多 {MAX_TEST_IMAGE_COUNT} 张</span>
                      </div>
                      {batch && (
                        <p>
                          文件名和图片文字将自动添加编号（_01 至 _
                          {String(quantity).padStart(2, '0')}）。
                        </p>
                      )}
                    </div>
                    <Button
                      onClick={() => void exportImage()}
                      disabled={saving || jpegWarn || !count}
                    >
                      <Download />
                      {!saving
                        ? exportLabel
                        : batch && progress
                          ? `导出中（${progress}/${quantity}）`
                          : '导出中…'}
                    </Button>
                    {jpegWarn && (
                      <p className="text-xs text-destructive">
                        JPEG 不支持透明背景，请换 PNG / WebP。
                      </p>
                    )}
                    {exportError && (
                      <p role="alert" className="text-xs text-destructive">
                        {exportError}
                      </p>
                    )}
                  </fieldset>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-auto p-2">
            <canvas
              ref={previewRef}
              className={cn(
                'rounded-md shadow-lg',
                transparent &&
                  '[background-image:repeating-conic-gradient(var(--border)_0%_25%,transparent_0%_50%)] [background-size:16px_16px]'
              )}
              style={{ width: previewSize.w, height: previewSize.h }}
            />
          </div>
        </section>
      </div>
    </div>
  )
}
