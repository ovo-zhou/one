import { downloadOwnImage, isUploadedImage, publicImageSrc } from "../../api/profile-images";
import {
  maxProfileImageBytes,
  removeDraftImage,
  saveDraftImage,
} from "../../utils/profile-image-files";

type Thumbnail = { path: string; src: string };

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    label: { type: String, value: "" },
    paths: { type: Array, value: [] as string[] },
    max: { type: Number, value: 1 },
    disabled: { type: Boolean, value: false },
    locked: { type: Boolean, value: false },
    draft: { type: Boolean, value: false },
  },
  data: {
    thumbnails: [] as Thumbnail[],
    choosing: false,
    error: "",
  },
  observers: {
    paths(paths: string[]) {
      const existing = new Map(this.data.thumbnails.map(({ path, src }) => [path, src]));
      this.setData({
        thumbnails: paths.filter(Boolean).map((path) => ({
          path,
          src: existing.get(path) ?? publicImageSrc(path),
        })),
      });
    },
  },
  methods: {
    async choose() {
      if (this.data.disabled || this.data.locked || this.data.choosing) return;
      const { max, draft } = this.data;
      const current = this.data.thumbnails.map(({ path }) => path);
      const count = max === 1 ? 1 : max - current.length;
      if (count < 1) return;
      this.setData({ choosing: true, error: "" });
      this.triggerEvent("busy", { busy: true });
      const paths: string[] = [];
      try {
        const files = await new Promise<WechatMiniprogram.MediaFile[]>((resolve, reject) => {
          wx.chooseMedia({
            count,
            mediaType: ["image"],
            sizeType: ["compressed"],
            success: ({ tempFiles }) => resolve(tempFiles.slice(0, count)),
            fail: ({ errMsg }) => {
              if (/cancel/i.test(errMsg)) resolve([]);
              else reject(new Error("无法选择图片，请检查相册或相机权限后重试"));
            },
          });
        });
        if (!files.length || this.data.disabled) return;
        if (files.some((file) => file.size > maxProfileImageBytes))
          throw new Error("单张图片不能超过 3 MB，请重新选择");
        for (const file of files) {
          const type = await new Promise<string>((resolve, reject) => {
            wx.getImageInfo({
              src: file.tempFilePath,
              success: (info) => resolve(info.type.toLowerCase()),
              fail: () => reject(new Error("无法读取所选图片，请重新选择")),
            });
          });
          if (!/^(jpe?g|png|webp)$/.test(type)) throw new Error("请选择 JPG、PNG 或 WebP 图片");
          paths.push(draft ? await saveDraftImage(file.tempFilePath, type) : file.tempFilePath);
        }
        this.triggerEvent("change", { paths: max === 1 ? paths : [...current, ...paths] });
      } catch (error) {
        if (draft) paths.forEach(removeDraftImage);
        this.setData({ error: error instanceof Error ? error.message : "选择图片失败，请重试" });
      } finally {
        this.setData({ choosing: false });
        this.triggerEvent("busy", { busy: false });
      }
    },
    async loadPrivateThumbnail(event: WechatMiniprogram.BaseEvent) {
      const path = String(event.currentTarget.dataset.path);
      const thumbnail = this.data.thumbnails.find((item) => item.path === path);
      if (!thumbnail || thumbnail.src !== publicImageSrc(path)) return;
      const src = isUploadedImage(path) ? await downloadOwnImage(path).catch(() => "") : "";
      this.setData({
        thumbnails: this.data.thumbnails.map((item) => (item.path === path ? { path, src } : item)),
      });
    },
    preview(event: WechatMiniprogram.TouchEvent) {
      if (this.data.disabled || this.data.locked || this.data.choosing) return;
      const current = this.data.thumbnails.find(
        ({ path }) => path === event.currentTarget.dataset.path,
      )?.src;
      if (current)
        wx.previewImage({
          current,
          urls: this.data.thumbnails.map(({ src }) => src).filter(Boolean),
        });
    },
    remove(event: WechatMiniprogram.TouchEvent) {
      if (this.data.disabled || this.data.locked || this.data.choosing) return;
      this.setData({ error: "" });
      this.triggerEvent("change", {
        paths: this.data.thumbnails
          .map(({ path }) => path)
          .filter((path) => path !== event.currentTarget.dataset.path),
      });
    },
  },
});
