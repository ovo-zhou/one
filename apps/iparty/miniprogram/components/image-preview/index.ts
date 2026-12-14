import { downloadOwnImage, isUploadedImage, publicImageSrc } from "../../api/profile-images";

export type PreviewImage = { path: string; src?: string };
type PreviewSlide = { index: number; path: string; src: string; loading: boolean };

Component({
  properties: {
    images: { type: Array, value: [] as PreviewImage[] },
    initialIndex: { type: Number, value: 0 },
  },
  data: {
    slides: [] as PreviewSlide[],
    current: 0,
    menuTop: 0,
    contentTop: 0,
  },
  observers: {
    "images, initialIndex"(images: PreviewImage[], initialIndex: number) {
      this.setData({
        slides: images.map(({ path, src }, index) => ({
          index,
          path,
          src: src || publicImageSrc(path),
          loading: false,
        })),
        current: Math.max(0, Math.min(initialIndex, images.length - 1)),
      });
    },
  },
  lifetimes: {
    attached() {
      const { top, bottom } = wx.getMenuButtonBoundingClientRect();
      if (top > 0) this.setData({ menuTop: top, contentTop: Math.max(bottom, top + 44) + 8 });
    },
  },
  methods: {
    changeImage(event: WechatMiniprogram.SwiperChange) {
      this.setData({ current: event.detail.current });
    },
    async onImageError(event: WechatMiniprogram.BaseEvent) {
      const index = Number(event.currentTarget.dataset.index);
      const src = event.currentTarget.dataset.src;
      const slide = this.data.slides[index];
      if (!slide || slide.src !== src) return;
      const { path } = slide;
      if (!isUploadedImage(path) || src !== publicImageSrc(path)) {
        this.setData({ [`slides[${index}].src`]: "" });
        return;
      }

      this.setData({ [`slides[${index}]`]: { ...slide, src: "", loading: true } });
      const downloaded = await downloadOwnImage(path).catch(() => "");
      const currentSlide = this.data.slides[index];
      if (currentSlide?.path === path && currentSlide.loading)
        this.setData({ [`slides[${index}]`]: { ...slide, src: downloaded } });
    },
    retryImage(event: WechatMiniprogram.TouchEvent) {
      const index = Number(event.currentTarget.dataset.index);
      const slide = this.data.slides[index];
      if (slide && !slide.loading && !slide.src)
        this.setData({ [`slides[${index}].src`]: publicImageSrc(slide.path) });
    },
    close() {
      this.triggerEvent("close");
    },
  },
});
