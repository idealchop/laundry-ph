import { strict as assert } from "node:assert";
import { test } from "vitest";
import { nextRiverPayment, parseRiverPayment, RiverPaymentConflict } from "@/lib/river-payment";

const paid = { status: "paid" as const, method: "card" as const, amountCentavos: 12000, reference: "pay_unit_1", paidAt: "2026-12-02T03:00:00.000Z" };
const NOW = "2026-12-02T03:01:00.000Z";

test("River payment: paid once, repeats are duplicates, another reference conflicts", () => {
  const first = nextRiverPayment(null, paid, NOW);
  assert.equal(first.duplicate, false);
  assert.deepEqual([first.payment.status, first.payment.amountCentavos, first.payment.source], ["paid", 12000, "river_mobile"]);
  assert.equal(nextRiverPayment(first.payment, paid, NOW).duplicate, true);
  assert.throws(() => nextRiverPayment(first.payment, { ...paid, reference: "pay_unit_2" }, NOW), RiverPaymentConflict);
});

test("River payment: refund moves forward only (pending → succeeded), a late paid never undoes it", () => {
  const p = nextRiverPayment(null, paid, NOW).payment;
  const pending = nextRiverPayment(p, { ...paid, status: "refunded", refundedCentavos: 12000, refundStatus: "pending", refundId: "ref_1" }, NOW);
  assert.deepEqual([pending.payment.status, pending.payment.refundStatus, pending.payment.refundedCentavos], ["refunded", "pending", 12000]);
  const done = nextRiverPayment(pending.payment, { ...paid, status: "refunded", refundedCentavos: 12000, refundStatus: "succeeded" }, NOW);
  assert.equal(done.payment.refundStatus, "succeeded");
  assert.equal(nextRiverPayment(done.payment, { ...paid, status: "refunded", refundStatus: "pending" }, NOW).duplicate, true);
  assert.equal(nextRiverPayment(done.payment, paid, NOW).payment.status, "refunded");
  const capped = nextRiverPayment(null, { ...paid, status: "refunded", refundedCentavos: 99999 }, NOW);
  assert.equal(capped.payment.refundedCentavos, 12000, "a refund first (paid never reached us) still records both");
});

test("River payment body validation", () => {
  assert.ok(parseRiverPayment({ ...paid, shopId: "s1" }));
  assert.equal(parseRiverPayment({ ...paid, method: "cash" }), null);
  assert.equal(parseRiverPayment({ ...paid, amountCentavos: 0 }), null);
  assert.equal(parseRiverPayment({ ...paid, reference: "x" }), null);
  assert.equal(parseRiverPayment({ ...paid, status: "failed" }), null);
  assert.equal(parseRiverPayment({ ...paid, refundStatus: "weird" }), null);
});
