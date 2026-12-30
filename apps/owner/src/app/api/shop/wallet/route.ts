import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/server/admin";
import { apiError, apiOk, isDocId, logApiError, rateLimit, readJson } from "@/lib/server/api";
import { computeAvailableCentavos, type WalletMethod, type WalletTransaction, type WalletTxKind } from "@/lib/river-partner-model";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const METHODS: WalletMethod[] = ["gcash", "maya", "bank"];
const KINDS: WalletTxKind[] = ["withdraw", "load"];
const MAX_REQUEST_CENTAVOS = 10_000_000; // ₱100,000

async function verifyOwner(req: Request, shopId: string) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token) return { err: apiError("unauthorized", "Sign in first.") };
  let uid: string;
  try { uid = (await adminAuth().verifyIdToken(token)).uid; } catch { return { err: apiError("unauthorized", "Your session expired. Sign in again.") }; }
  const retry = rateLimit(`wallet:${uid}`, 60);
  if (retry) return { err: apiError("rate_limited", `Slow down, try again in ${retry}s.`) };
  if (!isDocId(shopId)) return { err: apiError("invalid_request", "shopId is required.") };
  const db = adminDb();
  const shopRef = db.collection("shops").doc(shopId);
  const member = await shopRef.collection("members").doc(uid).get();
  if (!member.exists || member.data()?.status !== "active" || member.data()?.role !== "owner") {
    return { err: apiError("unauthorized", "Only the shop owner can access the E-wallet.") };
  }
  return { db, walletRef: shopRef.collection("wallet").doc("main"), uid };
}

function normalizeWallet(d: FirebaseFirestore.DocumentData | undefined) {
  const balanceCentavos = typeof d?.balanceCentavos === "number" && Number.isFinite(d.balanceCentavos)
    ? Math.max(0, Math.round(d.balanceCentavos))
    : 0;
  const transactions: WalletTransaction[] = Array.isArray(d?.transactions) ? d.transactions : [];
  return { balanceCentavos, transactions };
}

export async function GET(req: Request) {
  const shopId = new URL(req.url).searchParams.get("shopId") ?? "";
  try {
    const ctx = await verifyOwner(req, shopId);
    if ("err" in ctx) return ctx.err;
    const snap = await ctx.walletRef.get();
    return apiOk(normalizeWallet(snap.data()));
  } catch (e) {
    logApiError("wallet-get", e);
    return apiError("internal", "Could not load E-wallet.");
  }
}

export async function POST(req: Request) {
  const body = await readJson(req, 4096);
  if (!body.ok) return body.res;
  const b = body.body as Record<string, unknown>;
  const shopId = String(b.shopId ?? "");
  const action = String(b.action ?? "");
  try {
    const ctx = await verifyOwner(req, shopId);
    if ("err" in ctx) return ctx.err;

    if (action === "cancel") {
      const txId = String(b.txId ?? "");
      if (!txId) return apiError("invalid_request", "txId is required.");
      const result = await ctx.db.runTransaction(async (tx) => {
        const snap = await tx.get(ctx.walletRef);
        const cur = normalizeWallet(snap.data());
        const nextTxs = cur.transactions.map((t) =>
          t.id === txId && t.status === "pending" ? { ...t, status: "cancelled" as const } : t,
        );
        tx.set(ctx.walletRef, { balanceCentavos: cur.balanceCentavos, transactions: nextTxs, updatedAt: FieldValue.serverTimestamp(), updatedBy: ctx.uid }, { merge: true });
        return { balanceCentavos: cur.balanceCentavos, transactions: nextTxs };
      });
      return apiOk(result);
    }

    if (action === "create") {
      const kind = b.kind as WalletTxKind;
      const method = b.method as WalletMethod;
      const amountCentavos = Math.round(Number(b.amountCentavos ?? 0));
      if (!KINDS.includes(kind) || !METHODS.includes(method) || !Number.isInteger(amountCentavos) || amountCentavos <= 0 || amountCentavos > MAX_REQUEST_CENTAVOS) {
        return apiError("invalid_request", "Enter a valid amount and method.");
      }
      const accountName = typeof b.accountName === "string" ? b.accountName.trim().slice(0, 60) || undefined : undefined;
      const accountNumber = typeof b.accountNumber === "string" ? b.accountNumber.trim().slice(0, 40) || undefined : undefined;
      const note = typeof b.note === "string" ? b.note.trim().slice(0, 140) || undefined : undefined;

      const result = await ctx.db.runTransaction(async (tx) => {
        const snap = await tx.get(ctx.walletRef);
        const cur = normalizeWallet(snap.data());
        const avail = computeAvailableCentavos(cur.balanceCentavos, cur.transactions);
        if (kind === "withdraw" && amountCentavos > avail) {
          throw new Error("INSUFFICIENT_BALANCE");
        }
        const entry: WalletTransaction = {
          id: `wt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          kind,
          method,
          amountCentavos,
          ...(accountName ? { accountName } : {}),
          ...(accountNumber ? { accountNumber } : {}),
          ...(note ? { note } : {}),
          status: "pending",
          createdAt: Date.now(),
        };
        const nextTxs = [entry, ...cur.transactions].slice(0, 200);
        // Server never lets client mutate balanceCentavos; only pending requests are recorded.
        tx.set(ctx.walletRef, { balanceCentavos: cur.balanceCentavos, transactions: nextTxs, updatedAt: FieldValue.serverTimestamp(), updatedBy: ctx.uid }, { merge: true });
        return { balanceCentavos: cur.balanceCentavos, transactions: nextTxs };
      });
      return apiOk(result, 201);
    }

    return apiError("invalid_request", "Unknown wallet action.");
  } catch (e) {
    if (e instanceof Error && e.message === "INSUFFICIENT_BALANCE") {
      return apiError("invalid_request", "Amount exceeds your available balance.");
    }
    logApiError("wallet-post", e);
    return apiError("internal", "Could not update E-wallet.");
  }
}
