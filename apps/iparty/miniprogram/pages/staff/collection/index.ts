import { getPublicStaffCollection, type PublicStaffCollection } from "../../../api/merchant";
import { publicImageSrc } from "../../../api/profile-images";
import { RequestError } from "../../../utils/request";
import { introShareContent, staffCollectionShareContent } from "../../../utils/staff-share";

type StaffRow = PublicStaffCollection["staff"][number] & { avatarSrc: string; detailPath: string };

Page({
  data: {
    shopName: "",
    staff: [] as StaffRow[],
    preview: false,
    loading: false,
    unavailable: false,
    error: "",
  },
  collectionId: "",
  onLoad(query: Record<string, string | undefined>) {
    this.collectionId = query.id ?? "";
    this.setData({ preview: query.preview === "1" });
  },
  onShow() {
    void this.loadCollection();
  },
  async loadCollection() {
    if (this.data.loading) return;
    wx.hideShareMenu();
    if (!/^[a-f0-9]{24}$/.test(this.collectionId)) {
      this.setData({ loading: false, unavailable: true });
      return;
    }
    this.setData({ loading: true, unavailable: false, error: "" });
    try {
      const { shopName, staff } = await getPublicStaffCollection(this.collectionId);
      const previewFlag = this.data.preview ? "&preview=1" : "";
      this.setData({
        shopName,
        staff: staff.map((person) => ({
          ...person,
          avatarSrc: publicImageSrc(person.avatar),
          detailPath: `/pages/staff/detail/index?id=${encodeURIComponent(person.id)}${previewFlag}`,
        })),
      });
      wx.showShareMenu({ menus: ["shareAppMessage"] });
    } catch (error) {
      this.setData({
        staff: [],
        unavailable: error instanceof RequestError && error.statusCode === 404,
        error: error instanceof Error ? error.message : "合集加载失败，请重试",
      });
    } finally {
      this.setData({ loading: false });
    }
  },
  retry() {
    void this.loadCollection();
  },
  async onPullDownRefresh() {
    try {
      await this.loadCollection();
    } finally {
      wx.stopPullDownRefresh();
    }
  },
  hideBrokenAvatar(event: WechatMiniprogram.BaseEvent) {
    const index = this.data.staff.findIndex(({ id }) => id === event.currentTarget.dataset.id);
    if (index >= 0) this.setData({ [`staff[${index}].avatarSrc`]: "" });
  },
  onShareAppMessage() {
    const { loading, shopName, staff } = this.data;
    return !loading && staff.length
      ? staffCollectionShareContent(this.collectionId, shopName, staff.length)
      : introShareContent();
  },
});
