import { describe, expect, it, vi } from "vitest";
import { validateBookingInput } from "@/lib/bookings";

const db = vi.hoisted(() => {
  const state = { queries: [] as unknown[][], saved: new Map<string, any>() };
  function ref(path = ""): any {
    return {
      id: path.split("/").pop() || "generated",
      path,
      collection: (name: string) => collection(path ? path + "/" + name : name),
      get: async () => snapshot(path),
    };
  }
  function collection(path: string): any {
    const c: any = {
      doc: (id = "generated") => ref(path + "/" + id),
      where: (...args: unknown[]) => {
        state.queries.push(args);
        return c;
      },
      limit: () => c,
      size: 0,
      query: true,
    };
    return c;
  }
  function snapshot(path: string) {
    let data = state.saved.get(path);
    if (path === "shops/shop1") data = { name: "Laundry", listedOnRiver: true };
    if (path === "shops/shop1/meta/catalog") data = { services: [{ id: "wash", name: "Wash" }] };
    return { id: path.split("/").pop(), exists: data !== undefined, data: () => data };
  }
  return { state, collection, ref, snapshot };
});

vi.mock("@/lib/server/admin", () => ({
  isDevEnv: () => false,
  adminDb: () => ({
    collection: db.collection,
    runTransaction: async (fn: (tx: any) => Promise<unknown>) => fn({
      getAll: async (...refs: any[]) => refs.map((r) => db.snapshot(r.path)),
      get: async (r: any) => r.query ? { size: 0 } : db.snapshot(r.path),
      create: (r: any, data: unknown) => db.state.saved.set(r.path, data),
      set: (r: any, data: unknown) => db.state.saved.set(r.path, data),
    }),
  }),
}));
vi.mock("@/lib/server/audit", () => ({ auditInTx: vi.fn() }));

import { createBooking } from "@/lib/server/partner-store";

const now = Date.parse("2027-01-02T00:00:00Z");
const body = (customer: Record<string, unknown>) => ({
  customer, serviceId: "wash", type: "dropoff", fulfillment: "pickup",
  slot: { date: "2027-01-03", time: "10:00" },
});

describe("River laundry optional customer phone", () => {
  it.each([
    ["missing", { name: "Ana" }],
    ["null", { name: "Ana", phone: null }],
    ["empty", { name: "Ana", phone: "" }],
  ])("accepts a %s phone without looking up customers by phone", async (_label, customer) => {
    const parsed = validateBookingInput(body(customer as Record<string, unknown>), now);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.customer).toEqual({ name: "Ana", phone: "" });
    db.state.queries.length = 0;
    db.state.saved.clear();
    db.state.saved.clear();
    const saved = await createBooking("shop1", parsed.value, { keyId: "bridge" }, "https://laundry.test");
    expect(saved.created).toBe(true);
    expect(saved.booking.customer.phone).toBe("");
    expect(db.state.queries).toEqual([]);
  });

  it("keeps and normalizes a supplied phone", async () => {
    const parsed = validateBookingInput(body({ name: "Ana", phone: "09171234567" }), now);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.customer.phone).toBe("+639171234567");
    db.state.queries.length = 0;
    db.state.saved.clear();
    await createBooking("shop1", parsed.value, { keyId: "bridge" }, "https://laundry.test");
    expect(db.state.queries).toContainEqual(["customer.phone", "==", "+639171234567"]);
  });

  it.each(["123", "not a phone", 9171234567, false, {}, []])("rejects malformed phone %j", (phone) => {
    const parsed = validateBookingInput(body({ name: "Ana", phone }), now);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.errors["customer.phone"]).toBeTruthy();
  });
});
