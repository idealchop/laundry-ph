"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/common/Button";
import { PLAN_OPTIONS, isLifetimeOption, isPlanUnavailable, monthlyExpiryFrom, type PlanOptionId } from "@/lib/plans";
import { useAuthGatePrompt } from "@/components/auth/AuthGateProvider";
import { useAction, useShop } from "@/lib/shop";
import { SampleNote } from "../SampleNote";
import { ShellBack } from "../shell/PageBack";
import { ErrorNote } from "../ui";

/** Plan & billing: 2x2 white 22px cards with feature checklists and emerald current-plan highlight. */
export function BillingScreen() {
  useAuthGatePrompt({ promptOnMount: true, subtitle: "Sign in to choose a plan and unlock Pro features." });
  const { shop, member, source, reload } = useShop();
  const { busy, error, run, setError } = useAction();
  const [note, setNote] = useState<string | null>(null);
  const readOnlySample = shop.sample === true && source.mode === "firebase";
  const canManage = member.role === "owner" && !readOnlySample;

  async function choose(id: PlanOptionId) {
    setNote(null);
    setError(null);
    if (isPlanUnavailable(id)) return;
    const opt = PLAN_OPTIONS.find((p) => p.id === id);
    if (!opt) return;

    if (id === "partner") {
      const ok = await run(async (s) => {
        await s.setShopPlan({ tier: "partner", planSource: null, planExpiresAt: null });
        return true;
      }, "Sign in to change your plan.");
      if (ok) {
        setNote("Switched to Partner. Pro screens are locked until you upgrade again.");
        reload();
      }
      return;
    }

    const ok = await run(async (s) => {
      try {
        const res = await fetch("/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shopId: shop.id,
            planOptionId: id,
            amountCentavos: opt.priceCentavos,
            demo: true,
          }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({})) as { message?: string };
          throw new Error(j.message || "Could not change plan.");
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes("unavailable")) throw err;
      }
      await s.setShopPlan({
        tier: "paid",
        planSource: isLifetimeOption(id) ? "lifetime" : "demo",
        planExpiresAt: isLifetimeOption(id) ? null : monthlyExpiryFrom(),
      });
      return true;
    }, "Sign in to upgrade your plan.");
    if (ok) {
      setNote("Pro monthly is active for 30 days on this location.");
      reload();
    }
  }

  const currentId: PlanOptionId =
    shop.tier !== "paid" ? "partner" : shop.planSource === "lifetime" ? "lifetime" : "paid_monthly";

  return (
    <div className="mx-auto w-full max-w-[402px] px-4 pb-10 pt-4 sm:max-w-[640px] lg:max-w-[960px] lg:px-[30px] lg:pt-6">
      <header className="border-b border-line px-1 pb-4">
        <div className="flex items-start gap-1">
          <ShellBack className="-ml-2 mt-0.5" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink">Plan &amp; billing</h1>
              <SampleNote />
            </div>
            <p className="mt-1 text-[14px] font-medium text-muted">Partner is where every shop starts. Pro adds every feature per location.</p>
          </div>
        </div>
      </header>

      {readOnlySample ? <p className="mt-4 px-1 text-[13px] font-semibold text-muted">Demo shop · plans can’t change here.</p> : null}

      <ul aria-label="Plans" className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
        {PLAN_OPTIONS.map((opt) => {
          const active = opt.id === currentId;
          const unavailable = !active && isPlanUnavailable(opt.id);
          return (
            <li
              key={opt.id}
              aria-current={active ? "true" : undefined}
              className={
                "flex h-full min-w-0 flex-col rounded-[22px] border p-5 transition-[border-color,box-shadow] duration-200 sm:p-6 " +
                (active
                  ? "border-[#059669] bg-white text-ink shadow-[0_1px_2px_rgba(6,78,59,0.08),0_0_0_4px_rgba(16,185,129,0.10),0_12px_28px_-12px_rgba(5,150,105,0.32),0_28px_48px_-28px_rgba(5,150,105,0.30)]"
                  : unavailable
                    ? "border-[#E7E5E1] bg-[#F7F7F6] text-[#787570] shadow-none"
                    : "border-[#E7E5E1] bg-white text-ink shadow-[0_1px_1px_rgba(28,25,23,0.03),0_2px_4px_-1px_rgba(28,25,23,0.04),0_12px_24px_-12px_rgba(28,25,23,0.12),0_24px_40px_-24px_rgba(28,25,23,0.12)]")
              }
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 text-[18px] font-bold leading-7 tracking-[-0.025em]">{opt.title}</h2>
                {active ? (
                  <span className="inline-flex h-7 flex-none items-center gap-1.5 whitespace-nowrap rounded-full bg-[#F0FBF5] px-2.5 text-[11.5px] font-semibold text-[#047857] ring-1 ring-inset ring-[#BFE8D2]">
                    <span className="size-1.5 rounded-full bg-[#059669]" aria-hidden />
                    Current plan
                  </span>
                ) : unavailable ? (
                  <span className="inline-flex h-7 flex-none items-center whitespace-nowrap rounded-full bg-[#ECEAE6] px-2.5 text-[11.5px] font-semibold text-[#57534E]">
                    Unavailable
                  </span>
                ) : null}
              </div>

              <div className="mt-3 flex items-baseline gap-1.5">
                <b className={"text-[30px] font-extrabold leading-none tracking-[-0.035em] tabular-nums " + (unavailable ? "text-[#787570]" : "text-ink")}>
                  {opt.priceLabel}
                </b>
                <span className="text-[13px] font-semibold text-muted">{opt.period}</span>
              </div>
              <p className="mt-2 text-[13.5px] font-medium text-muted">{opt.blurb}</p>

              <ul className="mt-4 flex flex-1 flex-col gap-2 border-t border-[#F0EFEC] pt-4">
                {opt.features.map((feat) => (
                  <li key={feat} className={"flex items-start gap-2 text-[13.5px] font-medium " + (unavailable ? "opacity-75" : "text-ink")}>
                    <Check size={15} strokeWidth={2.4} className={"mt-0.5 flex-none " + (active ? "text-[#059669]" : "text-muted")} aria-hidden />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 pt-1">
                {active ? (
                  <div className="flex h-10 w-full items-center justify-center rounded-[12px] bg-[#F0FBF5] text-[13.5px] font-bold text-[#047857] ring-1 ring-inset ring-[#BFE8D2]">
                    Active on this shop
                  </div>
                ) : unavailable ? (
                  <button
                    type="button"
                    disabled
                    className="flex h-10 w-full cursor-not-allowed items-center justify-center rounded-[12px] border border-[#E2DFDA] bg-[#EFECE8] text-[13.5px] font-semibold text-[#787570]"
                  >
                    Currently unavailable
                  </button>
                ) : (
                  <Button
                    size="sm"
                    fullWidth
                    className="!h-10 !rounded-[12px]"
                    variant={opt.id === "partner" ? "secondary" : "primary"}
                    disabled={!canManage || busy}
                    onClick={() => void choose(opt.id)}
                  >
                    {opt.id === "partner" ? "Switch to Partner" : `Choose ${opt.title}`}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {error ? <ErrorNote className="mt-4">{error}</ErrorNote> : null}
      {note ? <p role="status" className="mt-4 rounded-[14px] bg-[#F0FBF5] px-4 py-3 text-[13.5px] font-semibold text-[#047857] ring-1 ring-inset ring-[#BFE8D2]">{note}</p> : null}
      <p className="mt-5 px-1 text-center text-[12.5px] font-medium text-muted">Online payment is coming soon. Choosing Pro applies a 30-day preview on this shop.</p>
    </div>
  );
}
