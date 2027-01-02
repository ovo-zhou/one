import { join } from 'path'
import { WebContentsView } from 'electron'
import { getMainWindow } from '../window'
import { type TranslationResultPayload } from '../../shared/contracts'
import { translateText } from '../translation/service'

const TWO_STRANGERS_URL = 'https://twostrangers.social'
let view: WebContentsView | null = null
let attached = false

function bounds(): { x: number; y: number; width: number; height: number } {
  const win = getMainWindow()
  if (!win) return { x: 0, y: 0, width: 0, height: 0 }
  const [width, height] = win.getContentSize()
  const top = process.platform === 'darwin' ? 36 : 0
  return { x: 0, y: top, width, height: Math.max(0, height - top) }
}

function isCurrent(sender: Electron.WebContents): boolean {
  return Boolean(view && !view.webContents.isDestroyed() && sender === view.webContents)
}

async function handleTranslation(
  sender: Electron.WebContents,
  text: unknown,
  requestId: unknown,
  targetLang: unknown
): Promise<void> {
  if (
    !isCurrent(sender) ||
    typeof text !== 'string' ||
    typeof requestId !== 'string' ||
    (targetLang !== 'zh' && targetLang !== 'en')
  )
    return
  try {
    const result = await translateText({ text, targetLang })
    const payload: TranslationResultPayload & { requestId: string } = { ...result, requestId }
    sender.send('faceless:translation-result', payload)
  } catch (error) {
    sender.send('faceless:translation-result', {
      requestId,
      error: error instanceof Error ? error.message : String(error)
    })
  }
}

export function openTwoStrangers(): void {
  const win = getMainWindow()
  if (!win) return
  if (view && !view.webContents.isDestroyed()) {
    if (!attached) {
      win.contentView.addChildView(view)
      attached = true
    }
    view.setBounds(bounds())
    return
  }
  view = new WebContentsView({
    webPreferences: {
      preload: join(__dirname, '../preload/twostrangers.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: true
    }
  })
  view.setBackgroundColor('#ffffff')
  view.webContents.on('ipc-message', (_event, channel, ...args) => {
    if (channel === 'faceless:translate')
      void handleTranslation(view!.webContents, args[0], args[1], args[2])
  })
  win.contentView.addChildView(view)
  attached = true
  view.setBounds(bounds())
  view.webContents.on('destroyed', () => {
    view = null
    attached = false
  })
  void view.webContents.loadURL(TWO_STRANGERS_URL)
}

/** Removes the view from the window while keeping its page and chat session alive. */
export function hideTwoStrangers(): void {
  const win = getMainWindow()
  if (!view || !attached) return
  if (win && !win.isDestroyed() && !view.webContents.isDestroyed()) {
    try {
      win.contentView.removeChildView(view)
    } catch {
      // The parent window may have started destroying its content view.
    }
  }
  attached = false
}

/** Explicitly destroys the page and its WebContents. */
export function closeTwoStrangers(): void {
  const current = view
  if (!current) return
  hideTwoStrangers()
  if (!current.webContents.isDestroyed()) {
    try {
      current.webContents.close()
    } catch {
      // Electron can destroy the WebContents between the check and close().
    }
  }
  view = null
  attached = false
}

export function resizeTwoStrangers(): void {
  if (view && !view.webContents.isDestroyed()) view.setBounds(bounds())
}

export function destroyTwoStrangers(): void {
  closeTwoStrangers()
}
