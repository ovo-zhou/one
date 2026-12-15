import { dialog, ipcMain, type WebContents } from 'electron'
import { writeFile } from 'fs/promises'
import { join } from 'path'
import { IPC, MAX_TEST_IMAGE_COUNT, type TestImageSavePayload } from '../shared/contracts'

async function saveBatchImage(
  dir: string,
  name: string,
  ext: string,
  data: ArrayBuffer
): Promise<string> {
  if (!/^[\p{L}\d _-]+$/u.test(name)) throw new Error('无效的文件名')
  for (let copy = 0; ; copy++) {
    const path = join(dir, `${name}${copy ? ` (${copy})` : ''}.${ext}`)
    try {
      await writeFile(path, new Uint8Array(data), { flag: 'wx' })
      return path
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err
    }
  }
}

export function registerTestImageIpc(): void {
  // Only accept batch writes to the folder chosen by this renderer's native dialog.
  const batches = new WeakMap<WebContents, { dir: string; remaining: number }>()
  ipcMain.handle(IPC.testImageBeginBatch, async ({ sender }, count: number) => {
    if (!Number.isInteger(count) || count < 2 || count > MAX_TEST_IMAGE_COUNT) {
      throw new Error('无效的导出数量')
    }
    batches.delete(sender)
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: '选择测试图保存文件夹',
      properties: ['openDirectory', 'createDirectory']
    })
    if (canceled || !filePaths[0]) return null
    batches.set(sender, { dir: filePaths[0], remaining: count })
    return filePaths[0]
  })

  ipcMain.handle(IPC.testImageSave, async ({ sender }, payload: TestImageSavePayload) => {
    const { format, fileName, batchDir, data } = payload
    if (!['png', 'jpeg', 'webp'].includes(format)) throw new Error('无效的图片格式')
    const ext = format === 'jpeg' ? 'jpg' : format
    if (batchDir !== undefined) {
      const batch = batches.get(sender)
      if (!batch || batch.dir !== batchDir) throw new Error('请重新选择保存文件夹')
      if (--batch.remaining === 0) batches.delete(sender)
      return saveBatchImage(batch.dir, fileName, ext, data)
    }

    const filterName = format === 'png' ? 'PNG 图片' : format === 'jpeg' ? 'JPEG 图片' : 'WebP 图片'
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: '保存测试图',
      defaultPath: fileName.endsWith(`.${ext}`) ? fileName : `${fileName}.${ext}`,
      filters: [{ name: filterName, extensions: [ext] }]
    })
    if (canceled || !filePath) return null
    await writeFile(filePath, new Uint8Array(data))
    return filePath
  })
}
