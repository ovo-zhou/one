import { getPrefs } from '../prefs'
import { requestDeepSeekTranslation, streamDeepSeekTranslation } from './deepseek'
import type { TranslationRequest, TranslationResult, TranslationStreamCallbacks } from './types'

function containsChinese(text: string): boolean {
  return /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/.test(text) && !/[\u3040-\u30FF]/.test(text)
}

export function detectTranslation(text: string): {
  detectedLang: TranslationResult['detectedLang']
  targetLang: 'zh' | 'en'
} {
  if (containsChinese(text)) return { detectedLang: 'zh', targetLang: 'en' }
  if (/\b[a-zA-Z]\b|[a-zA-Z]{2}/.test(text)) return { detectedLang: 'en', targetLang: 'zh' }
  return { detectedLang: 'other', targetLang: 'zh' }
}

export function resolveTarget(
  text: string,
  targetLang: TranslationRequest['targetLang']
): TranslationResult['targetLang'] {
  return targetLang && targetLang !== 'auto' ? targetLang : detectTranslation(text).targetLang
}

export async function translateText(request: TranslationRequest): Promise<TranslationResult> {
  const targetLang = resolveTarget(request.text, request.targetLang)
  const detectedLang = detectTranslation(request.text).detectedLang
  const text = await requestDeepSeekTranslation({
    text: request.text,
    targetLang,
    signal: request.signal,
    model: request.model ?? getPrefs().translate.model
  })
  return { text, detectedLang, targetLang }
}

export async function streamTranslation(
  request: TranslationRequest,
  callbacks: TranslationStreamCallbacks
): Promise<TranslationResult> {
  const targetLang = resolveTarget(request.text, request.targetLang)
  const detectedLang = detectTranslation(request.text).detectedLang
  const text = await streamDeepSeekTranslation(
    {
      text: request.text,
      targetLang,
      signal: request.signal,
      model: request.model ?? getPrefs().translate.model
    },
    callbacks
  )
  return { text, detectedLang, targetLang }
}
