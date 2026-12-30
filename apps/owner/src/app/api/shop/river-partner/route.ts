import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/server/admin";
import { apiError, apiOk, isDocId, logApiError, rateLimit, readJson } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function verifyOwner(req: Request, shopId: string) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token) return { err: apiError("unauthorized", "Sign in first.") };
  let uid: string;
  try { uid = (await adminAuth().verifyIdToken(token)).uid; } catch { return { err: apiError("unauthorized", "Your session expired. Sign in again.") }; }
  const retry = rateLimit(`river-partner:${uid}`, 60);
  if (retry) return { err: apiError("rate_limited", `Slow down, try again in ${retry}s.`) };
  if (!isDocId(shopId)) return { err: apiError("invalid_request", "shopId is required.") };
  const db = adminDb();
  const shopRef = db.collection("shops").doc(shopId);
  const member = await shopRef.collection("members").doc(uid).get();
  if (!member.exists || member.data()?.status !== "active" || member.data()?.role !== "owner") {
    return { err: apiError("unauthorized", "Only the shop owner can change River Partner visibility.") };
  }
  return { db, shopRef, uid };
}

export async function GET(req: Request) {
  const shopId = new URL(req.url).searchParams.get("shopId") ?? "";
  try {
    const ctx = await verifyOwner(req, shopId);
    if ("err" in ctx) return ctx.err;
    const snap = await ctx.shopRef.get();
    const enabled = snap.data()?.listedOnRiver !== false;
    return apiOk({ enabled });
  } catch (e) {
    logApiError("river-partner-get", e);
    return apiError("internal", "Could not load River Partner status.");
  }
}

export async function POST(req: Request) {
  const body = await readJson(req, 1024);
  if (!body.ok) return body.res;
  const b = body.body as Record<string, unknown>;
  const shopId = String(b.shopId ?? "");
  const enabled = Boolean(b.enabled);
  try {
    const ctx = await verifyOwner(req, shopId);
    if ("err" in ctx) return ctx.err;
    // Sync across all shops owned by this owner so one master toggle controls River Mobile visibility.
    const owned = await ctx.db.collection("shops").where("ownerUid", "==", ctx.uid).get();
    const batch = ctx.db.batch();
    const refs = owned.docs.length ? owned.docs.map((d) => d.ref) : [ctx.shopRef];
    for (const ref of refs) {
      batch.set(ref, { listedOnRiver: enabled, updatedAt: FieldValue.serverTimestamp(), updatedBy: ctx.uid }, { merge: true });
    }
    await batch.commit();
    return apiOk({ enabled, updatedShops: refs.length });
  } catch (e) {
    logApiError("river-partner-post", e);
    return apiError("internal", "Could not update River Partner visibility.");
  }
}
