import { useState } from 'react'
import { Copy, Languages, LoaderCircle } from 'lucide-react'
import { Button } from '../../components/ui/button'
import type { TranslationResultPayload } from '../../../../shared/contracts'

const LANG_LABELS: Record<TranslationResultPayload['detectedLang'], string> = {
  zh: '中文',
  en: '英文',
  other: '其他语言'
}

export default function TranslatorPanel(): React.JSX.Element {
  const [source, setSource] = useState('')
  const [result, setResult] = useState<TranslationResultPayload | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const translate = async (): Promise<void> => {
    if (!source.trim() || loading) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      setResult(await window.api.translateText({ text: source, targetLang: 'auto' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }

  const copy = async (): Promise<void> => {
    if (!result?.text) return
    await navigator.clipboard.writeText(result.text)
  }

  return (
    <div className="flex flex-1 overflow-auto p-4">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-stretch gap-3 lg:grid-cols-2">
        <section className="flex min-h-[21rem] flex-col rounded-xl border bg-card p-3">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium">
            <Languages className="size-4 text-muted-foreground" /> 输入内容
          </div>
          <textarea
            value={source}
            onChange={(event) => setSource(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') void translate()
            }}
            placeholder="输入或粘贴文本…"
            className="min-h-0 flex-1 w-full resize-none bg-transparent p-3 text-sm leading-relaxed outline-none placeholder:text-muted-foreground/70"
          />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">⌘/Ctrl + Enter 翻译</span>
            <Button onClick={() => void translate()} disabled={!source.trim() || loading}>
              {loading && <LoaderCircle className="animate-spin" />}
              {loading ? '翻译中…' : '翻译'}
            </Button>
          </div>
        </section>
        <section className="flex min-h-[21rem] flex-col rounded-xl border bg-card p-3">
          <div className="mb-2 flex items-center justify-between text-sm font-medium">
            <span>翻译结果</span>
            {result && (
              <span className="text-xs font-normal text-muted-foreground">
                检测到：{LANG_LABELS[result.detectedLang]} · 译为：
                {result.targetLang === 'zh' ? '中文' : '英文'}
              </span>
            )}
          </div>
          <div className="min-h-0 flex-1 whitespace-pre-wrap p-3 text-sm leading-relaxed">
            {error ? (
              <span className="text-destructive">{error}</span>
            ) : (
              result?.text || <span className="text-muted-foreground">译文会显示在这里</span>
            )}
          </div>
          <div className="mt-2 flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void copy()}
              disabled={!result?.text}
            >
              <Copy /> 复制结果
            </Button>
          </div>
        </section>
      </div>
    </div>
  )
}
