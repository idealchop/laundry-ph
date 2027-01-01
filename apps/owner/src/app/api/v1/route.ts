import { DEV_API_AUDIENCE, PROD_API_AUDIENCE, bridgeStage } from "@laundry-ph/river-bridge";
import { apiOk } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Laundry.ph Partner API index (no key needed). Docs: docs/partner-api.md in the repo. */
export function GET() {
  return apiOk({
    service: "laundry-ph-partner-api",
    version: "v1",
    auth: "Google OIDC Bearer (River Bridge) + HMAC v1 (X-River-Key-Id, X-River-Timestamp, X-River-Nonce, X-River-Signature)",
    audience: bridgeStage(process.env) === "prod" ? PROD_API_AUDIENCE : DEV_API_AUDIENCE,
    endpoints: [
      "GET /api/v1/health",
      "GET /api/v1/shops?lat&lng&radiusKm&limit&cursor",
      "GET /api/v1/shops/{shopId}",
      "POST /api/v1/shops/{shopId}/bookings",
      "GET /api/v1/bookings/{bookingId}",
      "POST /api/v1/bookings/{bookingId}/cancel",
    ],
  });
}
