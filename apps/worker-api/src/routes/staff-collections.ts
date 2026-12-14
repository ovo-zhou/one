import { and, asc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { AppEnv } from "../core/context";
import { createToken, sha256 } from "../core/crypto";
import { createDb } from "../db";
import { shops, staff, staffCollectionMembers, staffCollections, users } from "../db/schema";
import { requireMerchant } from "../middleware/authenticate";

const collectionInput = z.object({
  staffIds: z
    .array(z.string().regex(/^[a-f0-9]{64}$/))
    .min(2)
    .max(50)
    .refine((ids) => new Set(ids).size === ids.length),
  requestKey: z.string().uuid(),
});
const unavailableMessage = "服务人员合集不存在或暂不可查看";

export const merchantStaffCollectionRoutes = new Hono<AppEnv>().post(
  "/staff-collections",
  requireMerchant,
  async (c) => {
    const parsed = collectionInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) throw new HTTPException(400, { message: "请选择 2–50 位不同的服务人员" });

    const { staffIds, requestKey } = parsed.data;
    const selection = JSON.stringify(staffIds);
    const selectionHash = await sha256(selection);
    const id = createToken().slice(0, 24);
    const ownerId = c.get("userId");
    const binding = c.env.DB;

    // D1 runs the batch in one transaction. Add memberships only if its first
    // statement inserted the collection, so a replay never changes its roster.
    const [created] = await binding.batch<{ id: string }>([
      binding
        .prepare(
          `
        insert into staff_collections (id, shop_id, request_key, selection_hash, created_at)
        select ?, s.id, ?, ?, ?
        from shops s join users u on u.id = s.owner_id
        where s.owner_id = ? and s.status = 'active' and u.status = 'active'
          and (select count(*) from json_each(?) selected
               join staff p on p.id = selected.value and p.shop_id = s.id) = ?
        on conflict (shop_id, request_key) do nothing
        returning id`,
        )
        .bind(id, requestKey, selectionHash, Date.now(), ownerId, selection, staffIds.length),
      binding
        .prepare(
          `
        insert into staff_collection_members (collection_id, staff_id, position)
        select ?, selected.value, selected.key
        from json_each(?) selected
        where changes() = 1`,
        )
        .bind(id, selection),
    ]);
    if (created?.results.length) return c.json({ id }, 201);

    const [existing] = await createDb(binding)
      .select({ id: staffCollections.id, selectionHash: staffCollections.selectionHash })
      .from(staffCollections)
      .innerJoin(shops, eq(shops.id, staffCollections.shopId))
      .innerJoin(users, eq(users.id, shops.ownerId))
      .where(
        and(
          eq(staffCollections.requestKey, requestKey),
          eq(shops.ownerId, ownerId),
          eq(shops.status, "active"),
          eq(users.status, "active"),
        ),
      )
      .limit(1);
    if (existing?.selectionHash === selectionHash) return c.json({ id: existing.id });
    if (existing) throw new HTTPException(409, { message: "所选人员已变化，请重新选择" });
    throw new HTTPException(409, { message: "店铺或所选人员暂不可分享，请刷新后重试" });
  },
);

export const publicStaffCollectionRoutes = new Hono<AppEnv>().get(
  "/staff-collections/:id",
  async (c) => {
    const id = c.req.param("id");
    if (!/^[a-f0-9]{24}$/.test(id)) throw new HTTPException(404, { message: unavailableMessage });

    const rows = await createDb(c.env.DB)
      .select({
        shopName: shops.name,
        person: {
          id: staff.id,
          name: staff.name,
          title: staff.title,
          skills: staff.skills,
          avatar: sql<string>`coalesce(json_extract(${staff.images}, '$.avatar'), '')`,
        },
      })
      .from(staffCollections)
      .innerJoin(shops, eq(shops.id, staffCollections.shopId))
      .innerJoin(users, eq(users.id, shops.ownerId))
      .innerJoin(
        staffCollectionMembers,
        eq(staffCollectionMembers.collectionId, staffCollections.id),
      )
      .innerJoin(
        staff,
        and(eq(staff.id, staffCollectionMembers.staffId), eq(staff.shopId, shops.id)),
      )
      .where(
        and(eq(staffCollections.id, id), eq(shops.status, "active"), eq(users.status, "active")),
      )
      .orderBy(asc(staffCollectionMembers.position));
    const first = rows[0];
    if (!first) throw new HTTPException(404, { message: unavailableMessage });

    c.header("Cache-Control", "no-store");
    return c.json({ shopName: first.shopName, staff: rows.map(({ person }) => person) });
  },
);
