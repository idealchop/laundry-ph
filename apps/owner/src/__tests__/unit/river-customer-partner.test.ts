import { describe, expect, it } from "vitest";
import { isRiverCustomerOrigin } from "@/lib/river-customer";
import { PLAN_OPTIONS, WALKIN_LIMIT_MESSAGE } from "@/lib/plans";

describe("Laundry River vs Owner customer classification & Partner plan", () => {
  it("classifies true River Mobile bookings as River customers and shop QR (/book) bookings as Owner customers", () => {
    expect(isRiverCustomerOrigin({ source: "river-mobile" })).toBe(true);
    expect(isRiverCustomerOrigin({ source: "river_mobile" })).toBe(true);
    expect(isRiverCustomerOrigin({ source: "river" })).toBe(true);
    expect(isRiverCustomerOrigin({ source: "river_mobile_api" })).toBe(true);

    // Shop's own /book QR page stores source: "river-mobile" with channel: "qr" or apiKeyId: "qr"
    expect(isRiverCustomerOrigin({ source: "river-mobile", channel: "qr" })).toBe(false);
    expect(isRiverCustomerOrigin({ source: "river-mobile", apiKeyId: "qr" })).toBe(false);

    // Walk-ins & legacy records
    expect(isRiverCustomerOrigin({ source: "walk-in" })).toBe(false);
    expect(isRiverCustomerOrigin({ source: undefined })).toBe(false);
    expect(isRiverCustomerOrigin(null)).toBe(false);
  });

  it("leads Partner plan features with Unlimited River customers and clarifies own-customer limit", () => {
    const partner = PLAN_OPTIONS.find((p) => p.id === "partner")!;
    expect(partner.features[0]).toBe("Unlimited River customers");
    expect(partner.features.some((f) => f.toLowerCase().includes("your own"))).toBe(true);
    expect(WALKIN_LIMIT_MESSAGE.toLowerCase()).toContain("river customers are unlimited");
  });
});
