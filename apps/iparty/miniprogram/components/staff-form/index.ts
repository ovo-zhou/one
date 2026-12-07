import { emptyStaff, type StaffDraft } from "../../models/draft";
import type { StaffFieldErrors } from "../../utils/draft";
import { maxGalleryImages } from "../../utils/profile-image-files";

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    form: { type: Object, value: emptyStaff() },
    errors: { type: Object, value: {} as StaffFieldErrors },
    disabled: { type: Boolean, value: false },
    draft: { type: Boolean, value: false },
  },
  data: { choosingImages: false, maxGalleryImages },
  methods: {
    onImageBusy(event: WechatMiniprogram.CustomEvent<{ busy: boolean }>) {
      this.setData({ choosingImages: event.detail.busy });
      this.triggerEvent("busy", event.detail);
    },
    onImageChange(event: WechatMiniprogram.CustomEvent<{ paths: string[] }>) {
      const images = (this.data.form as StaffDraft).images;
      const { paths } = event.detail;
      const changes: Partial<StaffDraft> = {
        images:
          event.currentTarget.dataset.field === "avatar"
            ? { ...images, avatar: paths[0] ?? "" }
            : { ...images, gallery: paths },
      };
      this.triggerEvent("change", { changes });
    },
    onInput(event: WechatMiniprogram.Input) {
      if (this.data.disabled) return;
      const field = event.currentTarget.dataset.field;
      if (field !== "name" && field !== "title" && field !== "skills" && field !== "description")
        return;
      const changes: Partial<StaffDraft> = { [field]: event.detail.value };
      this.triggerEvent("change", { changes });
    },
  },
});
