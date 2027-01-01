import { parseIdempotencyKey, sha256Hex } from "@laundry-ph/river-bridge";
import { partnerError, apiOk, guard, isDocId, logApiError, requireJson } from "@/lib/server/api";
import { BookingError, publicBase, recordRiverPayment } from "@/lib/server/partner-store";
import { parseRiverPayment } from "@/lib/river-payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/v1/bookings/{bookingId}/payment — the River Bridge reports an online (PayMongo) payment
 * `{status:"paid", method, amountCentavos, reference, paidAt?}` or its refund
 * `{status:"refunded", refundedCentavos, refundStatus: pending|succeeded, refundId?, refundedAt?}`.
 * Same reference again → 200 `duplicate: true`; another reference on a paid booking → 409.
 */
export async function POST(req: Request, { params }: { params: Promise<{ bookingId: string }> }) {
  const ctx = await guard(req, "write", "orders:write");
  if (ctx instanceof Response) return ctx;
  const { bookingId } = await params;
  if (!isDocId(bookingId)) return partnerError("not_found", "Booking not found.");
  const key = parseIdempotencyKey(req.headers.get("idempotency-key"));
  if (!key) return partnerError("invalid_request", "Idempotency-Key is required (8–128 characters).");
  const body = requireJson(req, ctx.rawBody);
  if (!body.ok) return body.res;
  const parsed = parseRiverPayment(body.body);
  if (!parsed) return partnerError("invalid_request", "Not a valid payment update.");
  const { shopId: _hint, ...input } = parsed;
  try {
    const out = await recordRiverPayment(bookingId, input, publicBase(req), { key, bodySha256: sha256Hex(ctx.rawBody), method: "POST", path: new URL(req.url).pathname });
    return apiOk({ data: out.booking, duplicate: out.duplicate }, 200, { "X-Request-Id": ctx.requestId });
  } catch (err) {
    if (err instanceof BookingError) return partnerError(err.code, err.message, err.details);
    logApiError("POST /bookings/{id}/payment", err);
    return partnerError("internal", "Could not record the payment.");
  }
}
