import {
  emptyProfileImages,
  type OnboardingDraft,
  type ProfileImages,
  type ShopDraft,
  type StaffDraft,
} from "../models/draft";
import { request } from "../utils/request";
import { authenticatedRequest } from "../utils/authenticated-request";
import { adminShopGroup, adminShopsGroup, merchantProfileGroup } from "./cache-groups";
import { uploadProfileImages } from "./profile-images";

export type MerchantProfile = {
  shop: ShopDraft;
  staff: (StaffDraft & { publicId: string })[];
  updatedAt: number;
  status: "active" | "disabled";
  statusReason: string;
};

// The same shop and staff also appear in the administrator's views.
const profileChanges = [merchantProfileGroup, adminShopsGroup, adminShopGroup];

type ProfileResponse<T> = Omit<T, "images"> & { images?: ProfileImages | null };

function readProfileImages<T>(
  value: ProfileResponse<T>,
): Omit<T, "images"> & { images: ProfileImages } {
  return { ...value, images: value.images ?? emptyProfileImages() };
}

export async function getMerchantProfile(
  refresh = false,
): Promise<{ profile: MerchantProfile | null }> {
  const { profile } = await authenticatedRequest<{
    profile:
      | (Omit<MerchantProfile, "shop" | "staff"> & {
          shop: ProfileResponse<ShopDraft>;
          staff: ProfileResponse<MerchantProfile["staff"][number]>[];
        })
      | null;
  }>("/api/v1/merchant/profile", {
    cache: { group: merchantProfileGroup, refresh },
  });
  if (!profile) return { profile: null };
  return {
    profile: {
      ...profile,
      shop: readProfileImages(profile.shop),
      staff: profile.staff.map(readProfileImages),
    },
  };
}

export async function publishProfile(draft: OnboardingDraft) {
  const shop = await uploadProfileImages(draft.shop);
  const staff: StaffDraft[] = [];
  for (const person of draft.staff) staff.push(await uploadProfileImages(person));
  return authenticatedRequest<{ updatedAt: number }>("/api/v1/merchant/profile", {
    method: "PUT",
    data: { shop, staff },
    invalidates: profileChanges,
  });
}

export async function updateShop(shop: ShopDraft) {
  return authenticatedRequest<{ updatedAt: number }>("/api/v1/merchant/shop", {
    method: "PUT",
    data: await uploadProfileImages(shop),
    invalidates: profileChanges,
  });
}

export async function saveStaff(person: StaffDraft) {
  return authenticatedRequest<{ updatedAt: number }>("/api/v1/merchant/staff", {
    method: "PUT",
    data: await uploadProfileImages(person),
    invalidates: profileChanges,
  });
}

export async function getPublicStaff(id: string) {
  // A deleted staff member or a stopped shop must not be served from a local cache.
  const { shop, staff } = await request<{
    shop: ProfileResponse<ShopDraft>;
    staff: ProfileResponse<StaffDraft>;
  }>(`/api/v1/public/staff/${encodeURIComponent(id)}`);
  return { shop: readProfileImages(shop), staff: readProfileImages(staff) };
}

export type PublicStaffCollection = {
  shopName: string;
  staff: (Pick<StaffDraft, "id" | "name" | "title" | "skills"> & { avatar: string })[];
};

export function createStaffCollection(staffIds: string[], requestKey: string) {
  return authenticatedRequest<{ id: string }>("/api/v1/merchant/staff-collections", {
    method: "POST",
    data: { staffIds, requestKey },
  });
}

export function getPublicStaffCollection(id: string) {
  return request<PublicStaffCollection>(
    `/api/v1/public/staff-collections/${encodeURIComponent(id)}`,
  );
}

export function deleteStaff(id: string) {
  return authenticatedRequest<{ updatedAt: number }>(
    `/api/v1/merchant/staff/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      invalidates: profileChanges,
    },
  );
}
