"use client";
import { RiverCustomerBadge } from "@/components/common/RiverCustomerBadge";
import { isRiverCustomerOrigin, RIVER_CUSTOMER_CARD_CLASS } from "@/lib/river-customer";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Check, Home, Minus, Play, Plus, ScanLine, UserRound, X } from "lucide-react";
import type { IconName } from "@river-apps/icons";
import { AppLoader } from "@/components/common/AppLoader";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { RiverIcon } from "@/components/common/RiverIcon";
import { InstallPanel } from "@/components/pwa/InstallPanel";
import { STAFF_FEATURES } from "@/components/pwa/InstallScreen";
import { QrScanner } from "@/components/scan/QrScanner";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/data/types";
import { money, startOfShopDay } from "@/lib/format";
import { useVisiblePoll } from "@/lib/visible-poll";
import { cleanStaffToken, readLocationStore } from "@/lib/shop-locations";

interface StaffService {
  id: string;
  name: string;
  icon?: IconName;
  unit: "kg" | "pc" | "load";
  priceCentavos: number;
}

interface StaffSaleRow {
  id: string;
  ref: string;
  customer: string;
  service: string;
  totalCentavos: number;
  createdAt: number;
  isRiverCustomer?: boolean;
}

interface StaffQueueRow {
  id: string;
  ref: string;
  status: OrderStatus;
  source?: "river-mobile" | "walk-in";
  isRiverCustomer?: boolean;
  customer: string;
  detail: string;
  next: OrderStatus | null;
}

interface View {
  shopName: string;
  branchName: string;
  expiresAt: number;
  staffName: string | null;
  mineToday: number;
  services: StaffService[];
  minKg?: number;
  defaults: { serviceId: string; kg: number; pieces: number };
  walkIns: { used: number; limit: number; left: number } | null;
  queue: StaffQueueRow[];
  sales?: StaffSaleRow[];
}

type StaffTab = "home" | "sales" | "profile";
type SalesRange = "today" | "7d" | "30d";

function elapsedTimer(from: number, now: number): string {
  const s = Math.max(0, Math.floor((now - from) / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function buildDemoView(token: string): View | null {
  const now = Date.now();
  if (token === "demo") {
    return {
      shopName: "Marites Laundry",
      branchName: "Kapitolyo",
      expiresAt: 0,
      staffName: "Liza",
      mineToday: 4,
      services: [
        { id: "wash-dry-fold", name: "Wash · Dry · Fold", unit: "kg", priceCentavos: 3500 },
        { id: "wash-dry-press", name: "Wash · Dry · Press", unit: "kg", priceCentavos: 5500 },
        { id: "comforter", name: "Comforter / Duvet", unit: "pc", priceCentavos: 22000 },
      ],
      minKg: 5,
      defaults: { serviceId: "wash-dry-fold", kg: 6, pieces: 1 },
      walkIns: null,
      queue: [
        { id: "q1", ref: "L-104", status: "received", source: "river-mobile", customer: "Marco Reyes", detail: "Wash · Dry · Fold · 7 kg", next: "washing" },
        { id: "q2", ref: "L-105", status: "washing", source: "walk-in", customer: "Ana Cruz", detail: "Wash · Dry · Press · 5 kg", next: "drying" },
      ],
      sales: [
        { id: "s1", ref: "L-101", customer: "Carlo Mendoza", service: "Wash · Dry · Fold · 8 kg", totalCentavos: 28000, createdAt: now - 3600_000 },
        { id: "s2", ref: "L-102", customer: "Bea Santos", service: "Comforter / Duvet · 1 pc", totalCentavos: 22000, createdAt: now - 7200_000 },
        { id: "s3", ref: "L-103", customer: "Rico Tan", service: "Wash · Dry · Press · 6 kg", totalCentavos: 33000, createdAt: now - 10800_000 },
        { id: "s4", ref: "L-098", customer: "Mina Lim", service: "Wash · Dry · Fold · 6 kg", totalCentavos: 21000, createdAt: now - 86_400_000 * 2 },
      ],
    };
  }
  if (typeof window === "undefined") return null;
  const store = readLocationStore();
  for (const branch of store.branches) {
    const member = (branch.staff ?? []).find((m) => m.linkToken === token);
    if (member) {
      return {
        shopName: store.shopName || "Laundry.ph Shop",
        branchName: branch.name,
        expiresAt: 0,
        staffName: member.name,
        mineToday: 0,
        services: [
          { id: "wash-dry-fold", name: "Wash · Dry · Fold", unit: "kg", priceCentavos: 3500 },
          { id: "wash-dry-press", name: "Wash · Dry · Press", unit: "kg", priceCentavos: 5500 },
          { id: "comforter", name: "Comforter / Duvet", unit: "pc", priceCentavos: 22000 },
        ],
        minKg: 5,
        defaults: { serviceId: "wash-dry-fold", kg: 6, pieces: 1 },
        walkIns: null,
        queue: [],
        sales: [],
      };
    }
  }
  return null;
}

/**
 * Dedicated Staff View (/l/[token]): dark hero tap-to-start wash timer, add-service sheet,
 * Scan QR ticket verifier, waiting online bookings, staff-only Sales, and Profile + Install app.
 */
export function LocationLinkScreen({ token: rawToken }: { token: string }) {
  const token = cleanStaffToken(rawToken) || rawToken;
  const [view, setView] = useState<View | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<StaffTab>("home");
  const [salesRange, setSalesRange] = useState<SalesRange>("today");

  // Active load timer state
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [serviceId, setServiceId] = useState("");
  const [qty, setQty] = useState(6);
  const [customerName, setCustomerName] = useState("");
  const [serviceSheet, setServiceSheet] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!startedAt) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [startedAt]);

  const load = useCallback(async () => {
    if (token === "demo") {
      const d = buildDemoView("demo");
      if (d) {
        setView((prev) => prev ?? d);
        setIsDemo(true);
        setError(null);
        setServiceId((s) => s || d.defaults.serviceId);
      }
      return;
    }
    const r = await fetch(`/api/staff/${encodeURIComponent(token)}`, { cache: "no-store" }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r || !r.ok) {
      const local = buildDemoView(token);
      if (local) {
        setView((prev) => prev ?? local);
        setIsDemo(true);
        setError(null);
        setServiceId((s) => s || local.defaults.serviceId);
        return;
      }
      setError((j as { error?: string }).error ?? "This staff link is not active.");
      return;
    }
    setView(j as View);
    setIsDemo(false);
    setError(null);
    setServiceId((s) => s || (j as View).defaults?.serviceId || (j as View).services?.[0]?.id || "");
  }, [token]);

  useVisiblePoll(load, 15_000);

  if (error) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-[420px] flex-col items-center justify-center px-6 text-center">
        <RiverIcon name="washer" size={56} />
        <h1 className="mt-4 text-[22px] font-extrabold tracking-[-0.02em] text-ink">Link not active</h1>
        <p className="mt-1.5 text-[14px] font-medium text-muted">{error}</p>
        <p className="mt-4 text-[12.5px] font-medium text-muted">Ask your shop owner to share a fresh staff link from Manage locations.</p>
      </div>
    );
  }

  if (!view) return <AppLoader />;

  const activeService = view.services.find((s) => s.id === serviceId) ?? view.services[0];
  const unitPrice = activeService?.priceCentavos ?? 0;
  const estTotal = Math.round(unitPrice * qty);

  async function completeLoad() {
    if (!activeService || busy) return;
    setBusy(true);
    setNote(null);
    try {
      if (isDemo) {
        const created: StaffSaleRow = {
          id: `demo-${Date.now()}`,
          ref: `L-${106 + (view?.sales?.length ?? 0)}`,
          customer: customerName.trim() || "Walk-in customer",
          service: `${activeService.name} · ${qty} ${activeService.unit}`,
          totalCentavos: estTotal,
          createdAt: Date.now(),
        };
        setView((prev) =>
          prev
            ? { ...prev, mineToday: prev.mineToday + 1, sales: [created, ...(prev.sales ?? [])] }
            : prev,
        );
        setStartedAt(null);
        setCustomerName("");
        setNote(`Recorded ${created.service} (${money(estTotal)}).`);
        return;
      }
      const res = await fetch(`/api/staff/${encodeURIComponent(token)}/walk-ins`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: customerName.trim() || undefined,
          serviceId: activeService.id,
          quantity: qty,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string; ref?: string };
      if (!res.ok) {
        setNote(j.error || "Could not record load. Try again.");
        return;
      }
      setStartedAt(null);
      setCustomerName("");
      setNote(`Recorded load ${j.ref ? `(${j.ref})` : ""}.`);
      void load();
    } finally {
      setBusy(false);
    }
  }

  async function advanceOrder(row: StaffQueueRow) {
    if (!row.next || busy) return;
    if (isDemo) {
      setView((prev) =>
        prev
          ? {
              ...prev,
              queue: prev.queue.map((q) => (q.id === row.id ? { ...q, status: row.next!, next: row.next === "ready" ? "claimed" : "ready" } : q)),
            }
          : prev,
      );
      return;
    }
    setBusy(true);
    try {
      await fetch(`/api/staff/${encodeURIComponent(token)}/orders/${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: row.next }),
      });
      void load();
    } finally {
      setBusy(false);
    }
  }

  // Sales range filter
  const salesStart = (() => {
    if (salesRange === "today") return startOfShopDay(now, 0);
    if (salesRange === "7d") return startOfShopDay(now, -6);
    return startOfShopDay(now, -29);
  })();
  const scopedSales = (view.sales ?? []).filter((s) => s.createdAt >= salesStart);
  const totalSalesCentavos = scopedSales.reduce((sum, s) => sum + s.totalCentavos, 0);

  return (
    <div className="min-h-dvh bg-[#F6F5F2] pb-24 text-ink">
      <div className="mx-auto w-full max-w-[460px] px-4 pt-4">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-3 pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-10 flex-none items-center justify-center rounded-full bg-ink text-[15px] font-extrabold text-white">
              {(view.staffName || "S").slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <b className="block truncate text-[16px] font-extrabold leading-tight text-ink">
                {view.staffName || "Staff"}
              </b>
              <small className="block truncate text-[12px] font-semibold text-muted">
                {view.shopName}{view.branchName ? ` · ${view.branchName}` : ""}
              </small>
            </div>
          </div>
          <span className="rounded-full bg-white px-3 py-1 text-[12px] font-bold text-ink ring-1 ring-inset ring-[#E7E5E1]">
            {view.mineToday} {view.mineToday === 1 ? "load" : "loads"} today
          </span>
        </header>

        {note ? (
          <p role="status" className="mb-3 rounded-[14px] bg-[#F0FBF5] px-3.5 py-2.5 text-[13px] font-semibold text-[#047857] ring-1 ring-inset ring-[#BFE8D2]">
            {note}
          </p>
        ) : null}

        {tab === "home" ? (
          <div className="flex flex-col gap-4">
            {/* Dark Hero: The machine is open / Active timer */}
            <section
              className={
                "rounded-[24px] p-5 text-white shadow-[0_14px_34px_-16px_rgba(16,16,24,0.45)] transition-all " +
                (startedAt ? "bg-[#0D1F18] ring-2 ring-[#059669]" : "bg-[#111113]")
              }
            >
              {!startedAt ? (
                <button
                  type="button"
                  onClick={() => {
                    setStartedAt(Date.now());
                    setNow(Date.now());
                    setNote(null);
                  }}
                  className="flex w-full cursor-pointer flex-col items-center py-6 text-center"
                >
                  <span className="flex size-16 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15">
                    <Play size={28} className="ml-1 fill-white text-white" aria-hidden />
                  </span>
                  <h1 className="mt-4 text-[24px] font-extrabold tracking-[-0.03em] text-white">
                    The machine is open
                  </h1>
                  <p className="mt-1 text-[13.5px] font-medium text-white/70">
                    Tap to start a wash load
                  </p>
                </button>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#059669]/20 px-2.5 py-1 text-[11.5px] font-bold text-[#6EE7B7]">
                      <span className="size-2 animate-pulse rounded-full bg-[#10B981]" aria-hidden />
                      Load running
                    </span>
                    <button
                      type="button"
                      onClick={() => setStartedAt(null)}
                      className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold text-white/80 hover:bg-white/15"
                    >
                      <X size={13} aria-hidden />
                      Cancel
                    </button>
                  </div>

                  <div className="py-1 text-center">
                    <b className="block text-[46px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-white">
                      {elapsedTimer(startedAt, now)}
                    </b>
                    <p className="mt-2 text-[13.5px] font-semibold text-white/80">
                      {activeService?.name ?? "Wash"} · {qty} {activeService?.unit ?? "kg"} · {money(estTotal)}
                    </p>
                    {customerName ? (
                      <p className="mt-0.5 text-[12px] font-medium text-white/60">Customer: {customerName}</p>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setServiceSheet(true)}
                      className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] bg-white/12 px-3 text-[13.5px] font-bold text-white hover:bg-white/18"
                    >
                      <Plus size={15} strokeWidth={2.4} aria-hidden />
                      Add service
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void completeLoad()}
                      className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] bg-[#059669] px-3 text-[13.5px] font-bold text-white shadow-sm hover:bg-[#047857]"
                    >
                      <Check size={16} strokeWidth={2.5} aria-hidden />
                      {busy ? "Saving…" : "Done"}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Quick Scan QR */}
            <button
              type="button"
              onClick={() => { setScanNote(null); setScanOpen(true); }}
              className="flex items-center justify-between gap-3 rounded-[22px] border border-[#E7E5E1] bg-white px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-colors hover:bg-[#FAFAF9]"
            >
              <span className="flex items-center gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-[12px] bg-[#FAFAF9] text-ink ring-1 ring-inset ring-[#ECEBE8]">
                  <ScanLine size={20} strokeWidth={2} aria-hidden />
                </span>
                <span>
                  <b className="block text-[15px] font-bold text-ink">Scan customer ticket</b>
                  <small className="block text-[12.5px] font-medium text-muted">Verify River Mobile pickup or claim QR</small>
                </span>
              </span>
              <span className="rounded-full bg-ink px-3 py-1 text-[12px] font-bold text-white">Scan QR</span>
            </button>

            {/* Waiting online bookings & branch queue */}
            <section>
              <div className="mb-2.5 flex items-center justify-between px-1">
                <h2 className="text-[16px] font-bold tracking-[-0.015em] text-ink">Waiting &amp; in progress</h2>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11.5px] font-semibold text-muted ring-1 ring-inset ring-[#ECEBE8]">
                  {view.queue.length} open
                </span>
              </div>

              {view.queue.length === 0 ? (
                <div className="rounded-[22px] border border-[#E7E5E1] bg-white px-4 py-7 text-center">
                  <p className="text-[14px] font-semibold text-ink">No waiting orders</p>
                  <p className="mt-0.5 text-[12.5px] font-medium text-muted">Online bookings and walk-in loads appear here.</p>
                </div>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {view.queue.map((row) => {
                    const river = row.isRiverCustomer ?? isRiverCustomerOrigin({ source: row.source });
                    return (
                    <li key={row.id} data-river-app={river ? "true" : undefined} className={"rounded-[22px] border p-4 " + (river ? RIVER_CUSTOMER_CARD_CLASS : "border-[#E7E5E1] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04)]")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-bold text-muted">{row.ref}</span>
                        <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                          {ORDER_STATUS_LABEL[row.status]}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-2.5">
                        {river ? <RiverCustomerBadge size="sm" /> : null}
                        <b className="block truncate text-[15.5px] font-bold text-ink">{row.customer}</b>
                      </div>
                      <p className="mt-0.5 text-[13px] font-medium text-muted">{row.detail}</p>
                      {row.next ? (
                        <Button
                          size="sm"
                          fullWidth
                          className="mt-3 !h-9 !rounded-[10px]"
                          disabled={busy}
                          onClick={() => void advanceOrder(row)}
                        >
                          Mark {ORDER_STATUS_LABEL[row.next]}
                        </Button>
                      ) : null}
                    </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        ) : tab === "sales" ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-1 rounded-[14px] bg-white p-1 ring-1 ring-inset ring-[#E7E5E1]">
              {([["today", "Today"], ["7d", "7 days"], ["30d", "30 days"]] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSalesRange(k)}
                  className={
                    "rounded-[10px] py-2 text-[13px] font-bold transition-colors " +
                    (salesRange === k ? "bg-ink text-white" : "text-muted hover:text-ink")
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[22px] border border-[#E7E5E1] bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
                <span className="block text-[12px] font-semibold text-muted">My sales</span>
                <b className="mt-1 block text-[26px] font-extrabold tracking-[-0.03em] tabular-nums text-ink">
                  {money(totalSalesCentavos)}
                </b>
              </div>
              <div className="rounded-[22px] border border-[#E7E5E1] bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
                <span className="block text-[12px] font-semibold text-muted">Loads completed</span>
                <b className="mt-1 block text-[26px] font-extrabold tracking-[-0.03em] tabular-nums text-ink">
                  {scopedSales.length}
                </b>
              </div>
            </div>

            <section className="rounded-[22px] border border-[#E7E5E1] bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
              <h2 className="text-[15px] font-bold text-ink">Completed loads</h2>
              {scopedSales.length === 0 ? (
                <p className="py-8 text-center text-[13.5px] font-medium text-muted">No loads recorded in this period yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#F2F1EE]">
                  {scopedSales.map((s) => (
                    <li key={s.id} data-river-app={s.isRiverCustomer ? "true" : undefined} className={"flex items-center justify-between gap-3 rounded-[12px] px-2 py-2.5 " + (s.isRiverCustomer ? "bg-slate-100" : "")}>
                      <div className="flex min-w-0 items-center gap-2.5">
                        {s.isRiverCustomer ? <RiverCustomerBadge size="xs" /> : null}
                        <div className="min-w-0">
                          <b className="block truncate text-[14px] font-bold text-ink">{s.customer}</b>
                          <small className="block truncate text-[12px] font-medium text-muted">{s.ref} · {s.service}</small>
                        </div>
                      </div>
                      <b className="flex-none text-[14px] font-extrabold tabular-nums text-ink">{money(s.totalCentavos)}</b>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <section className="flex items-center gap-3.5 rounded-[22px] border border-[#E7E5E1] bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
              <span className="flex size-14 flex-none items-center justify-center rounded-full bg-ink text-[22px] font-extrabold text-white">
                {(view.staffName || "S").slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <b className="block truncate text-[18px] font-extrabold text-ink">{view.staffName || "Staff member"}</b>
                <p className="mt-0.5 truncate text-[13px] font-semibold text-muted">
                  {view.shopName}{view.branchName ? ` · ${view.branchName}` : ""}
                </p>
              </div>
            </section>

            <InstallPanel features={STAFF_FEATURES} token={token} />
          </div>
        )}
      </div>

      {/* Bottom tab bar: Home | Sales | Profile */}
      <nav aria-label="Staff navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E7E5E1] bg-white/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-[460px] grid-cols-3 px-4 pt-2" style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}>
          {([
            ["home", "Home", Home],
            ["sales", "Sales", BarChart3],
            ["profile", "Profile", UserRound],
          ] as const).map(([k, label, Icon]) => {
            const on = tab === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={"flex flex-col items-center gap-1 py-1 text-[11.5px] font-bold " + (on ? "text-ink" : "text-muted")}
              >
                <Icon size={20} strokeWidth={on ? 2.4 : 1.8} aria-hidden />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Add service / weight sheet */}
      {serviceSheet ? (
      <BottomSheet onClose={() => setServiceSheet(false)} title="Load details">
        <div className="flex flex-col gap-3.5">
          <div>
            <span className="text-[12.5px] font-semibold text-muted">Service</span>
            <div className="mt-1.5 flex flex-col gap-2">
              {view.services.map((s) => {
                const picked = s.id === activeService?.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setServiceId(s.id)}
                    className={
                      "flex items-center justify-between rounded-[14px] border px-3.5 py-2.5 text-left transition-colors " +
                      (picked ? "border-ink bg-ink text-white" : "border-[#E7E5E1] bg-white text-ink")
                    }
                  >
                    <b className="text-[14px] font-bold">{s.name}</b>
                    <span className="text-[13px] font-semibold">{money(s.priceCentavos)}/{s.unit}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-[14px] bg-[#FAFAF9] px-3.5 py-2.5 ring-1 ring-inset ring-[#F0EFEC]">
            <span className="text-[13.5px] font-bold text-ink">Quantity ({activeService?.unit ?? "kg"})</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="inline-flex size-9 items-center justify-center rounded-full border border-[#E7E5E1] bg-white text-ink"
              >
                <Minus size={16} />
              </button>
              <b className="min-w-[32px] text-center text-[18px] font-extrabold tabular-nums">{qty}</b>
              <button
                type="button"
                aria-label="Increase"
                onClick={() => setQty((q) => Math.min(50, q + 1))}
                className="inline-flex size-9 items-center justify-center rounded-full border border-[#E7E5E1] bg-white text-ink"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          <label className="block">
            <span className="text-[12.5px] font-semibold text-muted">Customer name (optional)</span>
            <input
              value={customerName}
              maxLength={40}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Walk-in customer"
              className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E7E5E1] bg-[#FAFAF9] px-3 text-[15px] font-semibold text-ink outline-none focus:border-ink"
            />
          </label>

          <Button fullWidth onClick={() => setServiceSheet(false)}>
            Save · {money(estTotal)}
          </Button>
        </div>
      </BottomSheet>
      ) : null}

      {/* Scan QR sheet */}
      {scanOpen ? (
      <BottomSheet onClose={() => setScanOpen(false)} title="Scan customer ticket">
        <div className="flex flex-col gap-3">
          <QrScanner
            onResult={(code) => {
              setScanNote(`Scanned ticket: ${code}`);
            }}
          />
          {scanNote ? (
            <p role="status" className="rounded-[12px] bg-[#F0FBF5] px-3 py-2 text-[13px] font-semibold text-[#047857]">
              {scanNote}
            </p>
          ) : null}
        </div>
      </BottomSheet>
      ) : null}
    </div>
  );
}
