import {
  createStaffCollection,
  deleteStaff,
  getMerchantProfile,
  type MerchantProfile,
} from "../../../api/merchant";
import {
  introShareContent,
  staffCollectionPath,
  staffShareContent,
} from "../../../utils/staff-share";
import { publicImageSrc } from "../../../api/profile-images";
import { uuid } from "../../../utils/uuid";

type StaffRow = MerchantProfile["staff"][number] & { avatarSrc: string; selected: boolean };

Page({
  data: {
    staff: [] as StaffRow[],
    shopName: "",
    loading: true,
    refreshing: false,
    error: "",
    shopStatus: "active",
    statusReason: "",
    deleting: false,
    selecting: false,
    selectedCount: 0,
    creatingCollection: false,
    collectionError: "",
  },
  collectionRequest: null as { selection: string; key: string; id?: string } | null,
  onShow() {
    wx.hideShareMenu();
    void this.loadStaff();
  },
  async loadStaff(refresh = false) {
    this.setData({ loading: true, error: "" });
    try {
      const { profile } = await getMerchantProfile(refresh);
      const active = profile?.status === "active";
      const selected = new Set(
        this.data.staff.filter((person) => person.selected).map(({ id }) => id),
      );
      const staff =
        profile?.staff.map((person) => ({
          ...person,
          avatarSrc: active ? publicImageSrc(person.images.avatar) : "",
          selected: Boolean(active && person.publicId && selected.has(person.id)),
        })) ?? [];
      this.setData({
        staff,
        selectedCount: staff.filter((person) => person.selected).length,
        shopName: profile?.shop.name ?? "",
        shopStatus: profile?.status ?? "active",
        statusReason: profile?.statusReason ?? "",
      });
      if (!active || !staff.some((person) => person.publicId)) this.cancelSelection();
    } catch (error) {
      this.setData({ error: error instanceof Error ? error.message : "人员资料加载失败，请重试" });
    } finally {
      this.setData({ loading: false });
    }
  },
  retry() {
    void this.loadStaff(true);
  },
  hideBrokenAvatar(event: WechatMiniprogram.BaseEvent) {
    const index = this.data.staff.findIndex(
      (person) => person.id === event.currentTarget.dataset.id,
    );
    if (index >= 0) this.setData({ [`staff[${index}].avatarSrc`]: "" });
  },
  async refreshStaff() {
    if (this.data.deleting || this.data.refreshing || this.data.creatingCollection) return;
    this.setData({ refreshing: true });
    try {
      await this.loadStaff(true);
    } finally {
      this.setData({ refreshing: false });
    }
  },
  add() {
    wx.navigateTo({ url: "/pages/onboarding/staff/index?mode=edit" });
  },
  edit(event: WechatMiniprogram.TouchEvent) {
    const id = String(event.currentTarget.dataset.id);
    wx.navigateTo({ url: `/pages/onboarding/staff/index?mode=edit&id=${encodeURIComponent(id)}` });
  },
  preview(event: WechatMiniprogram.TouchEvent) {
    const id = String(event.currentTarget.dataset.id);
    const person = this.data.staff.find((person) => person.id === id);
    if (this.data.shopStatus !== "active") {
      wx.showToast({ title: "店铺已停用，公开名片暂不可用", icon: "none" });
      return;
    }
    if (person)
      wx.navigateTo({
        url: `/pages/staff/detail/index?preview=1&id=${encodeURIComponent(person.publicId)}`,
      });
  },
  startSelection() {
    const { staff, shopStatus, loading, error, deleting } = this.data;
    if (
      shopStatus === "active" &&
      !loading &&
      !error &&
      !deleting &&
      staff.some((person) => person.publicId)
    )
      this.setData({ selecting: true, collectionError: "" });
  },
  cancelSelection() {
    if (!this.data.selecting || this.data.creatingCollection) return;
    this.collectionRequest = null;
    this.setData({
      selecting: false,
      staff: this.data.staff.map((person) => ({ ...person, selected: false })),
      selectedCount: 0,
      collectionError: "",
    });
  },
  changeSelection(event: WechatMiniprogram.CheckboxGroupChange) {
    if (!this.data.selecting || this.data.creatingCollection || this.data.loading) return;
    const selected = new Set(event.detail.value);
    const staff = this.data.staff.map((person) => ({
      ...person,
      selected: Boolean(person.publicId && selected.has(person.id)),
    }));
    this.setData({
      staff,
      selectedCount: staff.filter((person) => person.selected).length,
      collectionError: "",
    });
  },
  async previewCollection() {
    const { staff, selecting, shopStatus, loading, error, deleting, creatingCollection } =
      this.data;
    if (!selecting || shopStatus !== "active" || loading || error || deleting || creatingCollection)
      return;
    const staffIds = staff.filter((person) => person.selected).map(({ publicId }) => publicId);
    if (staffIds.length < 2) return;

    const selection = staffIds.join(",");
    const request =
      this.collectionRequest?.selection === selection
        ? this.collectionRequest
        : { selection, key: uuid() };
    this.collectionRequest = request;
    this.setData({ creatingCollection: true, collectionError: "" });
    try {
      request.id ??= (await createStaffCollection(staffIds, request.key)).id;
      const url = `${staffCollectionPath(request.id)}&preview=1`;
      await new Promise<void>((resolve, reject) => {
        wx.navigateTo({
          url,
          success: () => resolve(),
          fail: () => reject(new Error("无法打开合集，请重试")),
        });
      });
    } catch (error) {
      this.setData({
        collectionError: error instanceof Error ? error.message : "生成合集失败，请重试",
      });
    } finally {
      this.setData({ creatingCollection: false });
    }
  },
  onShareAppMessage(event: WechatMiniprogram.Page.IShareAppMessageOption) {
    const { staff, selecting, selectedCount, shopStatus, loading, error, deleting } = this.data;
    if (event.from !== "button" || shopStatus !== "active" || loading || error || deleting)
      return introShareContent();
    const target = event.target as { dataset?: { id?: string; selection?: string } } | undefined;
    const person = selecting
      ? target?.dataset?.selection === "single" &&
        selectedCount === 1 &&
        staff.find((row) => row.selected)
      : staff.find((row) => row.id === target?.dataset?.id);
    if (!person || !person.publicId) return introShareContent();
    return staffShareContent(person.publicId, this.data.shopName, person);
  },
  remove(event: WechatMiniprogram.TouchEvent) {
    if (this.data.deleting) return;
    const id = String(event.currentTarget.dataset.id);
    wx.showModal({
      title: "删除服务人员？",
      content: "删除后该人员的公开页面将立即失效，且无法恢复。",
      confirmText: "删除",
      confirmColor: "#a34e3c",
      success: (result) => {
        if (!result.confirm) return;
        void this.deletePerson(id);
      },
    });
  },
  async deletePerson(id: string) {
    if (this.data.deleting) return;
    this.setData({ deleting: true });
    try {
      await deleteStaff(id);
      this.setData({ staff: this.data.staff.filter((person) => person.id !== id) });
      wx.showToast({ title: "已删除", icon: "success" });
    } catch (error) {
      wx.showToast({
        title: error instanceof Error ? error.message : "删除失败，请重试",
        icon: "none",
      });
    } finally {
      this.setData({ deleting: false });
    }
  },
});
