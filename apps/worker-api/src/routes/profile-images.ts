import { and, eq, lte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "../core/context";
import { sha256 } from "../core/crypto";
import {
  imageContentType,
  maxProfileImageBytes,
  profileImageId,
  profileImageKey,
  serveProfileImage,
} from "../core/profile-images";
import { createDb } from "../db";
import { authRateLimits, profileImages, shops, users } from "../db/schema";

export const merchantImageRoutes = new Hono<AppEnv>()
  .post("/", async (c) => {
    const form = await c.req.formData().catch(() => null);
    const file = form?.get("image");
    if (!(file instanceof File)) throw new HTTPException(400, { message: "请选择一张图片" });
    if (file.size > maxProfileImageBytes)
      throw new HTTPException(413, { message: "单张图片不能超过 3 MB" });
    const bytes = await file.arrayBuffer();
    const contentType = imageContentType(new Uint8Array(bytes));
    if (!contentType) throw new HTTPException(415, { message: "请选择 JPG、PNG 或 WebP 图片" });

    const db = createDb(c.env.DB);
    const ownerId = c.get("userId");
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
    const id = await sha256(`${ownerId}:${hex}`);
    const [uploaded] = await db
      .select({ id: profileImages.id })
      .from(profileImages)
      .where(eq(profileImages.id, id));
    if (uploaded) return c.json({ id });

    const now = Date.now();
    const hour = Math.floor(now / 3_600_000);
    const expiresAt = (hour + 1) * 3_600_000;
    const [, limits] = await db.batch([
      db.delete(authRateLimits).where(lte(authRateLimits.expiresAt, now)),
      db
        .insert(authRateLimits)
        .values({ key: `profile-images:${ownerId}:${hour}`, attempts: 1, expiresAt })
        .onConflictDoUpdate({
          target: authRateLimits.key,
          set: { attempts: sql`${authRateLimits.attempts} + 1` },
        })
        .returning({ attempts: authRateLimits.attempts }),
    ]);
    if (!limits[0] || limits[0].attempts > 400)
      throw new HTTPException(429, { message: "上传图片过于频繁，请稍后重试" });

    // Immutable keys let concurrent uploads and retried saves reuse the same object.
    await c.env.FILES.put(profileImageKey(id), bytes, {
      onlyIf: { etagDoesNotMatch: "*" },
      httpMetadata: { contentType },
    });
    await db.insert(profileImages).values({ id, ownerId }).onConflictDoNothing();
    return c.json({ id });
  })
  .get("/:id", async (c) => {
    const id = c.req.param("id");
    if (!profileImageId.test(id)) throw new HTTPException(404, { message: "图片不存在" });
    const [owned] = await createDb(c.env.DB)
      .select({ id: profileImages.id })
      .from(profileImages)
      .where(and(eq(profileImages.id, id), eq(profileImages.ownerId, c.get("userId"))));
    if (!owned) throw new HTTPException(404, { message: "图片不存在" });
    return serveProfileImage(c.env.FILES, id);
  });

export const publicImageRoutes = new Hono<AppEnv>().get("/:id", async (c) => {
  const id = c.req.param("id");
  if (!profileImageId.test(id)) throw new HTTPException(404, { message: "图片不存在或暂不可查看" });
  const [published] = await createDb(c.env.DB)
    .select({ id: profileImages.id })
    .from(profileImages)
    .innerJoin(users, eq(users.id, profileImages.ownerId))
    .innerJoin(shops, eq(shops.ownerId, users.id))
    .where(
      and(
        eq(profileImages.id, id),
        eq(users.status, "active"),
        eq(shops.status, "active"),
        sql`(
          json_extract(${shops.images}, '$.avatar') = ${id}
          or ${id} in (select value from json_each(${shops.images}, '$.gallery'))
          or exists (
            select 1 from staff where staff.shop_id = ${shops.id} and (
              json_extract(staff.images, '$.avatar') = ${id}
              or ${id} in (select value from json_each(staff.images, '$.gallery'))
            )
          )
        )`,
      ),
    );
  if (!published) throw new HTTPException(404, { message: "图片不存在或暂不可查看" });
  return serveProfileImage(c.env.FILES, id);
});
