import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { AppBindings } from "./context";
import { createDb } from "../db";
import { profileImages, type ProfileImages } from "../db/schema";

export const maxProfileImageBytes = 3 * 1024 * 1024;
export const profileImageId = /^[a-f0-9]{64}$/;
const imageIdSchema = z.string().regex(profileImageId);

export const profileImagesSchema = z
  .object({
    avatar: z.union([z.literal(""), imageIdSchema]),
    gallery: z.array(imageIdSchema).max(6),
  })
  .refine(({ gallery }) => new Set(gallery).size === gallery.length)
  .optional();

export async function verifyProfileImages(
  db: ReturnType<typeof createDb>,
  ownerId: string,
  selections: (ProfileImages | undefined)[],
) {
  const ids = new Set(
    selections.flatMap((images) => (images ? [images.avatar, ...images.gallery] : [])),
  );
  ids.delete("");
  if (!ids.size) return;

  const [result] = await db
    .select({ count: sql<number>`count(*)` })
    .from(profileImages)
    .where(
      and(
        eq(profileImages.ownerId, ownerId),
        sql`${profileImages.id} in (select value from json_each(${JSON.stringify([...ids])}))`,
      ),
    );
  if (result?.count !== ids.size)
    throw new HTTPException(400, { message: "图片不存在或无权使用，请重新选择图片" });
}

export function profileImageKey(id: string): string {
  return `iparty/profile-images/${id}`;
}

export function imageContentType(bytes: Uint8Array): string | undefined {
  if (bytes.length < 12) return;
  const prefix = (start: number, ...signature: number[]) =>
    signature.every((byte, index) => bytes[start + index] === byte);

  if (prefix(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (prefix(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (prefix(0, 0x52, 0x49, 0x46, 0x46) && prefix(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
}

export async function serveProfileImage(bucket: AppBindings["FILES"], id: string) {
  const image = await bucket.get(profileImageKey(id));
  if (!image) throw new HTTPException(404, { message: "图片不存在或暂不可查看" });
  const headers = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  image.writeHttpMetadata(headers);
  return new Response(image.body, { headers });
}
