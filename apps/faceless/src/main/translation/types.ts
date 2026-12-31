import type { TranslateModel } from '../../shared/contracts'

export interface TranslationRequest {
  text: string
  targetLang?: 'auto' | 'zh' | 'en'
  signal?: AbortSignal
  model?: TranslateModel
}

export interface TranslationResult {
  text: string
  detectedLang: 'zh' | 'en' | 'other'
  targetLang: 'zh' | 'en'
}

export interface TranslationStreamCallbacks {
  onDelta(text: string): void
}
