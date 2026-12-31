import { contextBridge, ipcRenderer } from 'electron'

interface TranslationResult {
  requestId: string
  text?: string
  error?: string
}

const bridge = {
  translate(text: string, requestId: string): void {
    ipcRenderer.send('faceless:translate', text, requestId)
  }
}

contextBridge.exposeInMainWorld('facelessTranslation', bridge)

function install(): void {
  const inputSelector = '#messageInput'
  // TwoStrangers renders transcript entries as .msg.msg--them and our own
  // entries as .msg.msg--me. Using the site's transcript root avoids matching
  // unrelated message-like elements in the landing page and settings sheets.
  const messageSelector = '#messages > .msg.msg--them'

  function textOf(element: Element): string {
    const copy = element.cloneNode(true) as Element
    copy.querySelectorAll('.faceless-translation').forEach((node) => node.remove())
    return (copy.textContent ?? '').replace(/\s+/g, ' ').trim()
  }

  function findMessages(root: ParentNode = document): Element[] {
    return Array.from(root.querySelectorAll(messageSelector)).filter((element) => {
      const text = textOf(element)
      return text.length >= 2 && text.length <= 2000
    })
  }

  function requestResult(requestId: string, handler: (payload: TranslationResult) => void): void {
    const listener = (_event: unknown, payload: TranslationResult): void => {
      if (payload.requestId !== requestId) return
      ipcRenderer.removeListener('faceless:translation-result', listener)
      handler(payload)
    }
    ipcRenderer.on('faceless:translation-result', listener)
  }

  function translateMessage(element: Element): void {
    const state = element.getAttribute('data-faceless-translation-state')
    if (state === 'pending' || state === 'done') return
    const text = textOf(element)
    if (!text) return
    element.setAttribute('data-faceless-translation-state', 'pending')
    const requestId = `${Date.now()}-${Math.random()}`
    requestResult(requestId, (payload) => {
      if (!element.isConnected) return
      if (payload.error || !payload.text) {
        element.setAttribute('data-faceless-translation-state', 'error')
        return
      }
      const result = document.createElement('div')
      result.className = 'faceless-translation'
      result.dataset.facelessTranslation = 'true'
      result.textContent = `中文：${payload.text}`
      element.appendChild(result)
      element.setAttribute('data-faceless-translation-state', 'done')
    })
    bridge.translate(text, requestId)
  }

  function findChatInput(): HTMLElement | null {
    return document.querySelector(inputSelector) as HTMLElement | null
  }

  function fillInput(input: HTMLElement, text: string): void {
    if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set
      setter?.call(input, text)
    } else {
      input.textContent = text
    }
    input.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text })
    )
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }

  function injectInput(): void {
    if (document.getElementById('faceless-translation-composer')) return
    const input = findChatInput()
    const composer = document.getElementById('composer')
    const inner = composer?.querySelector('.composer__inner')
    const field = input?.closest('.composer__field')
    if (!input || !composer || !inner || !field) return

    const translationComposer = document.createElement('div')
    translationComposer.className = 'composer'
    translationComposer.id = 'faceless-translation-composer'

    const translationInner = inner.cloneNode(true) as HTMLElement
    const translationField = field.cloneNode(true) as HTMLElement
    const textarea = translationField.querySelector('#messageInput') as HTMLTextAreaElement | null
    const button = translationInner.querySelector('.composer__send') as HTMLButtonElement | null
    if (!textarea || !button) return
    translationInner.querySelector('.btn-next')?.remove()
    translationInner.querySelector('.composer__plus')?.remove()
    textarea.id = 'faceless-translation-input'
    textarea.name = ''
    textarea.disabled = false
    textarea.removeAttribute('data-i18n-attr')
    textarea.placeholder = '输入中文，点击翻译后填入聊天框'
    button.type = 'button'
    button.setAttribute('aria-label', '翻译')
    button.querySelector('.composer__send-text')!.textContent = '翻译'
    button.onclick = () => {
      const text = textarea.value.trim()
      if (!text) return
      button.disabled = true
      const requestId = `${Date.now()}-${Math.random()}`
      bridge.translate(text, requestId)
      requestResult(requestId, (payload) => {
        button.disabled = false
        if (!payload.error && payload.text) fillInput(input, payload.text)
      })
    }

    translationInner.querySelector('.composer__field')?.replaceWith(translationField)
    translationInner.querySelectorAll('[id]').forEach((element) => {
      if (element !== textarea) element.removeAttribute('id')
    })
    translationComposer.appendChild(translationInner)
    composer.insertBefore(translationComposer, inner)
  }

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const mutationMessage =
        mutation.target instanceof Element
          ? mutation.target.closest(messageSelector)
          : mutation.target.parentElement?.closest(messageSelector)
      if (mutationMessage) translateMessage(mutationMessage)
      if (mutation.type === 'characterData') {
        continue
      }
      for (const node of Array.from(mutation.addedNodes)) {
        if (node.nodeType !== Node.ELEMENT_NODE) {
          const parentMessage = node.parentElement?.closest(messageSelector)
          if (parentMessage) translateMessage(parentMessage)
          continue
        }
        const element = node as Element
        const message = element.closest(messageSelector)
        if (message) translateMessage(message)
        for (const item of findMessages(element)) translateMessage(item)
      }
    }
    injectInput()
  })
  observer.observe(document.documentElement, {
    childList: true,
    characterData: true,
    subtree: true
  })
  findMessages().forEach(translateMessage)
  injectInput()
}

if (document.readyState === 'loading')
  document.addEventListener('DOMContentLoaded', install, { once: true })
else install()
