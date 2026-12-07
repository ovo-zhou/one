export const maxProfileImageBytes = 3 * 1024 * 1024;
export const maxGalleryImages = 6;

function draftImagePrefix() {
  return `${wx.env.USER_DATA_PATH}/iparty-draft-image-`;
}

export function saveDraftImage(tempFilePath: string, type: string): Promise<string> {
  const filePath = `${draftImagePrefix()}${Date.now()}-${Math.random().toString(36).slice(2)}.${type}`;
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().saveFile({
      tempFilePath,
      filePath,
      success: ({ savedFilePath }) => resolve(savedFilePath),
      fail: () => reject(new Error("无法在本机保存图片，请检查设备存储空间")),
    });
  });
}

export function removeDraftImage(path: string) {
  if (!path.startsWith(draftImagePrefix())) return;
  wx.getFileSystemManager().unlink({ filePath: path, fail: () => undefined });
}
