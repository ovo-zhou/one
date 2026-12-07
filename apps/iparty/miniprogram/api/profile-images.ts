import { getApiBaseUrl } from "../config/api";
import type { ProfileImages } from "../models/draft";
import { withAccountRecovery } from "../utils/authenticated-request";
import { RequestError } from "../utils/request";
import { clearSession, getToken } from "../utils/session";

const merchantImagesPath = "/api/v1/merchant/images";
const imageId = /^[a-f0-9]{64}$/;

export function isUploadedImage(value: string): boolean {
  return imageId.test(value);
}

export function publicImageSrc(value: string): string {
  return isUploadedImage(value) ? `${getApiBaseUrl()}/api/v1/public/images/${value}` : value;
}

function imageRequest<T>(
  send: (context: {
    baseUrl: string;
    header: { Authorization: string };
    failStatus: (statusCode: number, message: string) => void;
    resolve: (value: T) => void;
    reject: (error: Error) => void;
  }) => void,
): Promise<T> {
  return withAccountRecovery(
    () =>
      new Promise<T>((resolve, reject) => {
        const baseUrl = getApiBaseUrl();
        const token = getToken();
        send({
          baseUrl,
          header: { Authorization: `Bearer ${token}` },
          failStatus(statusCode, message) {
            if (statusCode === 401 && getApiBaseUrl() === baseUrl && getToken() === token)
              clearSession();
            reject(new RequestError(message, statusCode));
          },
          resolve,
          reject,
        });
      }),
  );
}

function uploadImage(filePath: string): Promise<string> {
  return imageRequest(({ baseUrl, header, failStatus, resolve, reject }) => {
    wx.uploadFile({
      url: `${baseUrl}${merchantImagesPath}`,
      filePath,
      name: "image",
      header,
      timeout: 30_000,
      success({ statusCode, data }) {
        let result: { id?: string; error?: string } | null = null;
        try {
          result = JSON.parse(data);
        } catch {
          // A gateway error may return a non-JSON response.
        }
        if (
          statusCode >= 200 &&
          statusCode < 300 &&
          typeof result?.id === "string" &&
          isUploadedImage(result.id)
        ) {
          resolve(result.id);
        } else {
          failStatus(
            statusCode,
            typeof result?.error === "string" ? result.error : "图片上传失败，请重试",
          );
        }
      },
      fail: ({ errMsg }) =>
        reject(
          new Error(
            /file|path/.test(errMsg.replace(/^uploadFile:fail\s*/i, ""))
              ? "无法读取所选图片，请移除后重新选择"
              : "图片上传失败，请检查网络后重试",
          ),
        ),
    });
  });
}

export function downloadOwnImage(value: string): Promise<string> {
  return imageRequest(({ baseUrl, header, failStatus, resolve, reject }) => {
    wx.downloadFile({
      url: `${baseUrl}${merchantImagesPath}/${value}`,
      header,
      timeout: 15_000,
      success: ({ statusCode, tempFilePath }) => {
        if (statusCode === 200 && tempFilePath) resolve(tempFilePath);
        else failStatus(statusCode, "图片加载失败");
      },
      fail: () => reject(new Error("图片加载失败")),
    });
  });
}

export async function uploadProfileImages<T extends { images: ProfileImages }>(
  profile: T,
): Promise<T> {
  const upload = (path: string) => (!path || isUploadedImage(path) ? path : uploadImage(path));
  const avatar = await upload(profile.images.avatar);
  const gallery: string[] = [];
  for (const path of profile.images.gallery) gallery.push(await upload(path));
  return { ...profile, images: { avatar, gallery: [...new Set(gallery)] } };
}
