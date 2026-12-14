import type { PreviewImage } from "../../components/image-preview/index";

Page({
  data: {
    images: [] as PreviewImage[],
    index: 0,
  },
  onLoad() {
    wx.hideShareMenu();
    this.getOpenerEventChannel()?.once?.(
      "previewImages",
      ({ images, index }: { images: PreviewImage[]; index: number }) => {
        this.setData({ images, index });
      },
    );
  },
  close() {
    if (getCurrentPages().length > 1) wx.navigateBack();
    else wx.reLaunch({ url: "/pages/index/index" });
  },
});
