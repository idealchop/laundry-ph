import { describe, expect, it } from "vitest";
import { computeSeededMachines, type OwnerMachine } from "@/lib/owner-machines";
import {
  isPlanUnavailable,
  LIFETIME_MULTI_CENTAVOS,
  LIFETIME_UNLOCK_CENTAVOS,
  PAID_MONTHLY_CENTAVOS,
  PLAN_OPTIONS,
} from "@/lib/plans";
import { amountToCentavos, computeAvailableCentavos, type WalletTransaction } from "@/lib/river-partner-model";
import { cleanStaffToken, isStaffNew, NEW_STAFF_WINDOW_MS, type StaffMember } from "@/lib/shop-locations";

describe("Machines auto-seeding", () => {
  const staff: StaffMember[] = [
    { id: "st-1", name: "Liza", linkToken: "abc123", addedAt: 1000 },
    { id: "st-2", name: "Carlo", linkToken: "def456", addedAt: 2000 },
  ];

  it("creates one available machine per staff member the first time a location opens", () => {
    const res = computeSeededMachines([], {}, "home", staff);
    expect(res.added).toBe(2);
    expect(res.machines).toHaveLength(2);
    expect(res.machines[0]?.staffId).toBe("st-1");
    expect(res.machines[0]?.active).toBe(false);
    expect(res.seededLocations["home"]).toBe(true);
  });

  it("does not re-seed a location that was already initialized (deleted machines stay deleted)", () => {
    const first = computeSeededMachines([], {}, "home", staff);
    const afterDelete: OwnerMachine[] = first.machines.slice(1);
    const second = computeSeededMachines(afterDelete, first.seededLocations, "home", staff);
    expect(second.added).toBe(0);
    expect(second.machines).toHaveLength(1);
  });

  it("keeps existing machines without duplicating them", () => {
    const existing: OwnerMachine[] = [
      { id: "mc-1", name: "Washer 1", locationId: "home", active: true },
    ];
    const res = computeSeededMachines(existing, {}, "home", staff);
    expect(res.added).toBe(0);
    expect(res.machines).toHaveLength(1);
    expect(res.seededLocations["home"]).toBe(true);
  });
});

describe("Plan pricing & unavailable Lifetime plans", () => {
  it("uses updated River Apps pricing and marks both Lifetime plans unavailable", () => {
    expect(PAID_MONTHLY_CENTAVOS).toBe(49_900);
    expect(LIFETIME_UNLOCK_CENTAVOS).toBe(1_800_000);
    expect(LIFETIME_MULTI_CENTAVOS).toBe(5_000_000);
    expect(isPlanUnavailable("partner")).toBe(false);
    expect(isPlanUnavailable("paid_monthly")).toBe(false);
    expect(isPlanUnavailable("lifetime")).toBe(true);
    expect(isPlanUnavailable("lifetime_multi")).toBe(true);
    expect(PLAN_OPTIONS).toHaveLength(4);
  });
});

describe("E-wallet helpers", () => {
  it("parses peso inputs to integer centavos and reserves pending withdrawals", () => {
    expect(amountToCentavos("1,250.50")).toBe(125_050);
    expect(amountToCentavos("-50")).toBe(5_000); // digits stripped; UI validates > 0
    expect(amountToCentavos("")).toBe(0);

    const txs: WalletTransaction[] = [
      { id: "1", kind: "withdraw", method: "gcash", amountCentavos: 30_000, status: "pending", createdAt: 1 },
      { id: "2", kind: "withdraw", method: "maya", amountCentavos: 20_000, status: "cancelled", createdAt: 2 },
      { id: "3", kind: "load", method: "bank", amountCentavos: 50_000, status: "pending", createdAt: 3 },
    ];
    expect(computeAvailableCentavos(100_000, txs)).toBe(70_000);
    expect(computeAvailableCentavos(10_000, txs)).toBe(0);
  });
});

describe("Staff New badge and share token cleaning", () => {
  it("shows New badge only for staff added within the last 24 hours", () => {
    const now = 1_700_000_000_000;
    expect(isStaffNew({ addedAt: now - 1000 }, now)).toBe(true);
    expect(isStaffNew({ addedAt: now - NEW_STAFF_WINDOW_MS + 1000 }, now)).toBe(true);
    expect(isStaffNew({ addedAt: now - NEW_STAFF_WINDOW_MS - 1000 }, now)).toBe(false);
  });

  it("strips trailing punctuation and extra pasted words from staff tokens", () => {
    expect(cleanStaffToken("abcd1234efgh5678ijkl9012.")).toBe("abcd1234efgh5678ijkl9012");
    expect(cleanStaffToken("abcd1234efgh5678ijkl9012, open this!")).toBe("abcd1234efgh5678ijkl9012");
  });
});
