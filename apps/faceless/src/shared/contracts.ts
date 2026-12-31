/** Types and IPC channel names shared between main, preload and renderer. */

export type ModuleServicePhase = 'idle' | 'starting' | 'ready' | 'error' | 'stopped'

export interface ModuleServiceStatus {
  phase: ModuleServicePhase
  url: string | null
  error: string | null
}

export interface AppInfo {
  version: string
  platform: string
}

export type ScreenshotFormat = 'png' | 'jpeg' | 'webp'

export type TestImageFormat = 'png' | 'jpeg' | 'webp'
export const MAX_TEST_IMAGE_COUNT = 10

export interface ScreenshotPrefs {
  format: ScreenshotFormat
  /** null = ask for a location on every save. */
  saveDir: string | null
}

export type TranslateModel = 'deepseek-flash' | 'deepseek-v4-pro'

export interface TranslatePrefs {
  /** Master switch for the selection-translate feature. */
  enabled: boolean
  /** Pop the tooltip automatically on selection (needs accessibility). */
  autoPopup: boolean
  /** Shared DeepSeek API key for all translation features. Empty = unavailable. */
  apiKey: string
  model: TranslateModel
}

export interface Prefs {
  /** Whether the system proxy was enabled by this app (cleanup on quit). */
  systemProxyEnabledByApp: boolean
  /** API-client saved request snapshots, most recent first. */
  apiClientSnapshots: ApiClientSnapshot[]
  screenshot: ScreenshotPrefs
  translate: TranslatePrefs
}

export type PrefsPatch = Partial<Omit<Prefs, 'screenshot' | 'translate'>> & {
  screenshot?: Partial<ScreenshotPrefs>
  translate?: Partial<TranslatePrefs>
}
export const IPC = {
  appInfo: 'app:info',
  prefsGet: 'prefs:get',
  prefsSet: 'prefs:set',
  appGetActiveModule: 'app:getActiveModule',
  appSetActiveModule: 'app:setActiveModule',
  moduleActivate: 'module:activate',
  moduleStop: 'module:stop',
  moduleGetStatus: 'module:getStatus',
  /** Push channel used by preload fan-out, payload: ModuleStatusEventPayload */
  moduleStatusChange: 'module:statusChange',
  screenshotStart: 'screenshot:start',
  screenshotCancel: 'screenshot:cancel',
  /** Main → overlay: session push with the frozen frame + geometry. */
  screenshotInit: 'screenshot:init',
  /** Overlay → main: frame decoded and first paint done (show-time handshake). */
  screenshotReady: 'screenshot:ready',
  /** Overlay → main: a selection interaction started/ended (locks screen following). */
  screenshotSelectionChanged: 'screenshot:selectionChanged',
  /** Main → overlay: display-local rect of the window under the cursor, or null. */
  screenshotWindowHighlight: 'screenshot:windowHighlight',
  /** Main → overlay: every window intersecting the overlay display (for edge snapping). */
  screenshotWindows: 'screenshot:windows',
  screenshotFinish: 'screenshot:finish',
  screenshotGetImage: 'screenshot:getImage',
  screenshotChooseSaveDir: 'screenshot:chooseSaveDir',
  screenshotPermissionStatus: 'screenshot:permissionStatus',
  screenshotOpenPermissionSettings: 'screenshot:openPermissionSettings',
  screenshotResetPermission: 'screenshot:resetPermission',
  screenshotPinAction: 'screenshot:pinAction',
  screenshotPinResize: 'screenshot:pinResize',
  screenshotPinOpacity: 'screenshot:pinOpacity',
  testImageBeginBatch: 'testImage:beginBatch',
  testImageSave: 'testImage:save',
  /** Renderer → main: send an API-client request outside Chromium CORS restrictions. */
  apiRequest: 'api:request',
  /** Main → tooltip: a stable text selection was made; show the pill. */
  translateSelection: 'translate:selection',
  /** Tooltip → main: run a streaming translation for the given text. */
  translateRequest: 'translate:request',
  /** Main → tooltip: one streaming delta of the current translation. */
  translateChunk: 'translate:chunk',
  /** Main → tooltip: the current translation finished (or failed). */
  translateDone: 'translate:done',
  /** Tooltip → main: hide the tooltip window. */
  translateDismiss: 'translate:dismiss',
  /** Tooltip → main: resize the tooltip window to its measured content. */
  translateResize: 'translate:resize',
  /** Tooltip → main: write text to the clipboard (window may be unfocused). */
  translateCopy: 'translate:copy',
  /** Returns whether the macOS accessibility permission is granted. */
  translateAccessibilityStatus: 'translate:accessibilityStatus',
  translateOpenAccessibilitySettings: 'translate:openAccessibilitySettings',
  /** Clears a stale accessibility grant (tccutil reset) and opens Settings. */
  translateResetAccessibility: 'translate:resetAccessibility',
  translationRequest: 'translation:request',
  translationCancel: 'translation:cancel',
  twoStrangersOpen: 'twoStrangers:open',
  twoStrangersHide: 'twoStrangers:hide',
  twoStrangersClose: 'twoStrangers:close',
  /** Renderer → main: check GitHub Releases for a newer version. */
  updaterCheck: 'updater:check',
  /** Renderer → main: download + install the update in place, then relaunch. */
  updaterStart: 'updater:start',
  /** Main → renderer: update availability and install progress. */
  updaterProgress: 'updater:progress'
} as const

/** Result of a manual/silent update check. */
export interface UpdateCheckResult {
  /** In-app updates only work for packaged macOS builds. */
  supported: boolean
  hasUpdate: boolean
  currentVersion: string
  latestVersion: string | null
  /** Release notes (markdown body, truncated). */
  notes: string | null
  /** Non-null when the GitHub API call failed. */
  error: string | null
}

export type UpdaterPhase = 'available' | 'downloading' | 'installing' | 'restarting' | 'error'

export interface UpdaterProgressPayload {
  phase: UpdaterPhase
  /** 0-100 while downloading; null otherwise. */
  percent: number | null
  /** User-facing message when phase === 'error'. */
  error: string | null
  /** Present when phase === 'available'. */
  version?: string
  /** Release notes when phase === 'available'. */
  notes?: string | null
}

/** Payload for saving a generated test image from the renderer. */
export interface TestImageSavePayload {
  fileName: string
  format: TestImageFormat
  /** Directory returned by beginTestImageBatch; omit for the single-file save dialog. */
  batchDir?: string
  /** Encoded image bytes, e.g. ArrayBuffer from canvas.toBlob(). */
  data: ArrayBuffer
}

/** A user-authored HTTP request sent through the main process, outside renderer CORS. */
export interface ApiRequestPayload {
  url: string
  method: string
  headers: Array<[string, string]>
  body: ArrayBuffer | null
}

/** A serializable fetch response returned to the API-client renderer. */
export interface ApiRequestResponse {
  url: string
  status: number
  statusText: string
  headers: Array<[string, string]>
  body: ArrayBuffer
}

/**
 * A saved API-client request snapshot. `id` is a UUID generated at save time
 * and is the only stable identity — titles and URLs may repeat or change.
 */
export interface ApiClientSnapshot {
  id: string
  title: string
  method: string
  /** Protocol prefix, 'https://' or 'http://'. */
  protocol: string
  /** URL without the protocol prefix, as shown in the request bar. */
  url: string
  headers: Array<[string, string]>
  body: string
  createdAt: number
  updatedAt: number
}

export interface ModuleStatusEventPayload {
  moduleId: string
  status: ModuleServiceStatus
}

export type ScreenshotFinishMode = 'copy' | 'save' | 'pin'

export interface ScreenshotFinishPayload {
  mode: ScreenshotFinishMode
  /** PNG data URL of the annotated selection. */
  dataUrl: string
  /** Selection size in CSS px (used to size pin windows). */
  width: number
  height: number
}

export type ScreenshotPinAction = 'close' | 'copy' | 'save'

/** Display-local rectangle in CSS px. */
export interface ScreenshotRect {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Pushed to the overlay when a session starts (or switches display). Drives a
 * full renderer state reset; geometry comes via IPC instead of URL params so
 * the window can stay warm and be reused across displays.
 */
export interface ScreenshotInitPayload {
  /** Electron display id the overlay covers. */
  displayId: number
  /** Capture buffer id of the frozen frame; null for the blank early show. */
  imageId: string | null
  /** Overlay content size in CSS px (= display bounds size). */
  width: number
  height: number
  scaleFactor: number
}

/** Target language the DeepSeek translation should produce. */
export type TranslateTargetLang = 'en' | 'zh'

/** Pushed to the tooltip renderer when a selection becomes stable. */
export interface TranslateSelectionPayload {
  /** Selected text (already trimmed / truncated by the main process). */
  text: string
  /** Direction hint computed by the main process. */
  targetLang: TranslateTargetLang
  /** Anchor point in global screen coords (DIP); pill is placed near it. */
  x: number
  y: number
}

export interface TranslateRequestPayload {
  text: string
  targetLang: TranslateTargetLang
}

export interface TranslationRequestPayload {
  text: string
  targetLang?: 'auto' | 'zh' | 'en'
}

export interface TranslationResultPayload {
  text: string
  detectedLang: 'zh' | 'en' | 'other'
  targetLang: 'zh' | 'en'
}

/** One streaming delta of the active translation. */
export interface TranslateChunkPayload {
  /** Full translation text accumulated so far (not a per-chunk delta). */
  text: string
}

export interface TranslateDonePayload {
  ok: boolean
  /** Full translation on success; user-facing message on failure. */
  text: string
}

export interface ElectronApi {
  getAppInfo(): Promise<AppInfo>
  getPrefs(): Promise<Prefs>
  setPrefs(patch: PrefsPatch): Promise<Prefs>
  /** In-memory only: survives window close, resets when the app quits. */
  getActiveModule(): Promise<string | null>
  setActiveModule(moduleId: string | null): Promise<void>
  activateModule(moduleId: string): Promise<ModuleServiceStatus>
  stopModule(moduleId: string): Promise<void>
  getModuleStatus(moduleId: string): Promise<ModuleServiceStatus>
  /** Returns a subscription token; unsubscribe with {@link unsubscribeModuleStatus}. */
  subscribeModuleStatus(
    moduleId: string,
    listener: (status: ModuleServiceStatus) => void
  ): Promise<number>
  unsubscribeModuleStatus(token: number): Promise<void>
  /** Returns false when a session is already active or permission is missing. */
  startScreenshot(): Promise<boolean>
  cancelScreenshotSession(): Promise<void>
  /** Overlay: session push from main (frame + geometry); drives a full UI reset. */
  onScreenshotInit(listener: (payload: ScreenshotInitPayload) => void): () => void
  /** Overlay: tells main the frame is decoded and painted (show-time handshake). */
  notifyScreenshotReady(): Promise<void>
  /** Overlay: lock/unlock cursor-following (call true on pointerdown). */
  setScreenshotSelectionActive(active: boolean): Promise<void>
  /** Overlay: subscribe to window-highlight updates; returns unsubscribe. */
  onScreenshotWindowHighlight(listener: (rect: ScreenshotRect | null) => void): () => void
  /** Overlay: subscribe to window-edge lists for the overlay display. */
  onScreenshotWindows(
    listener: (data: { displayId: number; rects: ScreenshotRect[] }) => void
  ): () => void
  finishScreenshot(payload: ScreenshotFinishPayload): Promise<void>
  /** Returns the PNG bytes of a captured display / pin image (overlay windows). */
  getScreenshotImage(file: string): Promise<ArrayBuffer>
  chooseScreenshotSaveDir(): Promise<string | null>
  getScreenshotPermissionStatus(): Promise<{ supported: boolean; granted: boolean }>
  openScreenshotPermissionSettings(): Promise<void>
  resetScreenshotPermission(): Promise<void>
  screenshotPinAction(pinId: number, action: ScreenshotPinAction): Promise<void>
  screenshotPinResize(pinId: number, width: number, height: number): Promise<void>
  screenshotPinSetOpacity(pinId: number, opacity: number): Promise<void>
  /** Choose a folder once for the next `count` images. */
  beginTestImageBatch(count: number): Promise<string | null>
  /** Writes the image; returns the path or null on cancel. */
  saveTestImage(payload: TestImageSavePayload): Promise<string | null>
  /** Sends an http(s) request in main so API tools are not limited by renderer CORS. */
  sendApiRequest(payload: ApiRequestPayload): Promise<ApiRequestResponse>
  /** Tooltip: selection push from main (drives the pill). */
  onTranslateSelection(listener: (payload: TranslateSelectionPayload) => void): () => void
  /** Tooltip: starts a streaming translation; deltas arrive via onTranslateChunk. */
  requestTranslate(payload: TranslateRequestPayload): Promise<boolean>
  /** Tooltip: streaming deltas of the active translation. */
  onTranslateChunk(listener: (payload: TranslateChunkPayload) => void): () => void
  /** Tooltip: the active translation finished (ok=false → text is a message). */
  onTranslateDone(listener: (payload: TranslateDonePayload) => void): () => void
  /** Tooltip: hide the tooltip window (Esc / click-away / timeout). */
  dismissTranslate(): Promise<void>
  /** Tooltip: resize the window to the measured content box (CSS px). */
  resizeTranslateTooltip(width: number, height: number): Promise<void>
  /** Clipboard write that works while the tooltip window is unfocused. */
  copyTranslateText(text: string): Promise<void>
  /** { supported, trusted } for the macOS accessibility permission. */
  getTranslateAccessibilityStatus(): Promise<{ supported: boolean; trusted: boolean }>
  openTranslateAccessibilitySettings(): Promise<void>
  /** Clear a stale accessibility grant (tccutil reset) and open Settings. */
  resetTranslateAccessibility(): Promise<void>
  translateText(payload: TranslationRequestPayload): Promise<TranslationResultPayload>
  openTwoStrangers(): Promise<void>
  hideTwoStrangers(): Promise<void>
  closeTwoStrangers(): Promise<void>
  /** Check GitHub Releases for a newer version (in-app updates: macOS only). */
  checkForUpdates(): Promise<UpdateCheckResult>
  /** Download + install the latest release in place, then relaunch. */
  startUpdate(): Promise<boolean>
  /** Subscribe to download/install progress; returns unsubscribe. */
  onUpdateProgress(listener: (payload: UpdaterProgressPayload) => void): () => void
}
