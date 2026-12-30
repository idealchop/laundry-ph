const RIVER_SOURCES = new Set(["river_mobile", "river", "river_mobile_api", "river-mobile"]);

export interface CustomerOriginLike {
  source?: string | null;
  channel?: string | null;
  apiKeyId?: string | null;
}

/**
 * Strict River App customer classification for Laundry.ph:
 * - Shop QR (/book) bookings also store source: "river-mobile" for delivery compatibility,
 *   but carry channel: "qr" or apiKeyId: "qr" — those are Owner customers, NOT River App customers.
 * - True River Mobile bookings/orders have an explicit River source and are NOT channel/apiKeyId "qr".
 */
export function isRiverCustomerOrigin(origin?: CustomerOriginLike | null): boolean {
  if (!origin) return false;
  if (origin.channel === "qr" || origin.apiKeyId === "qr") return false;
  return Boolean(origin.source && RIVER_SOURCES.has(origin.source));
}

/** Exact Smart Refill card highlight for River App customers. */
export const RIVER_CUSTOMER_CARD_CLASS =
  "border-slate-800 bg-slate-100 shadow-[0_8px_24px_rgba(15,23,42,0.08)]";
