"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Pencil, Plus, UserRound } from "lucide-react";
import { AppLoader } from "@/components/common/AppLoader";
import { LocationSwitcher } from "@/components/common/LocationSwitcher";
import { PageBack } from "@/components/shell/PageBack";
import { OnlineBookingCard, ONLINE_BOOKING_GRID } from "@/components/bookings/OnlineBookingCard";
import { useBookingActions } from "@/components/bookings/BookingsList";
import { useBookings, useShop } from "@/lib/shop";
import { hasProFeatures } from "@/lib/plans";
import { HOME_LOCATION_ID, ensureHomeBranch, useShopLocations } from "@/lib/shop-locations";
import {
  addMachine,
  machineLocation,
  machineName,
  seedMachinesForLocation,
  setMachineActive,
  useOwnerMachines,
  type OwnerMachine,
} from "@/lib/owner-machines";
import { EditMachineSheet } from "./EditMachineSheet";

const timeOf = (ms?: number) =>
  ms ? new Date(ms).toLocaleTimeString("en-US", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" }) : "";

/**
 * Owner Machines: white 22px card grid (1 col mobile, 2 sm, 4 desktop).
 * Tap a card to mark it active/occupied (emerald glow + Done button); edit via top-right pencil.
 */
export function MachinesBoard() {
  const { shop, member } = useShop();
  const shops = useShopLocations();
  const { machines, ready } = useOwnerMachines();
  const liveBookings = useBookings("open");
  const bookingActions = useBookingActions();
  const [editingId, setEditingId] = useState<string | null>(null);
  const closeEdit = useCallback(() => setEditingId(null), []);
  const isOwner = member.role === "owner";

  // Ensure home branch exists so single-location shops can also hold staff & machines
  useEffect(() => {
    if (shops.ready && !shops.branches.some((b) => b.id === HOME_LOCATION_ID)) {
      ensureHomeBranch(shop);
    }
  }, [shops.ready, shops.branches, shop]);

  // Machines always scopes to one location at a time
  const scope = shops.scopeId ?? HOME_LOCATION_ID;
  const activeBranch = shops.branches.find((b) => b.id === scope);
  const staff = useMemo(() => activeBranch?.staff ?? [], [activeBranch]);

  // Auto-seed one available machine per existing active staff member the first time each location opens
  useEffect(() => {
    if (!ready || !shops.ready || !isOwner) return;
    seedMachinesForLocation(scope, staff);
  }, [ready, shops.ready, isOwner, scope, staff]);

  if (!ready || !shops.ready) return <AppLoader />;

  const shown = machines.filter((m) => machineLocation(m) === scope);
  const editing = editingId ? shown.find((m) => m.id === editingId) : undefined;
  const busyCount = shown.filter((m) => m.active).length;

  // Open online bookings for this location (hidden when empty)
  const scopedBookings = liveBookings.bookings.filter((b) => {
    const bid = b.branchId || HOME_LOCATION_ID;
    return bid === scope;
  });
  const canConvert = hasProFeatures(shop.tier);

  return (
    <div className="mx-auto w-full max-w-[402px] px-4 pb-10 pt-4 sm:max-w-[640px] lg:max-w-[1040px] lg:px-[30px] lg:pt-6">
      <header className="border-b border-line px-1 pb-4">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex min-w-0 items-center gap-1">
            <PageBack fallback="/home" className="-ml-2" />
            <div className="min-w-0">
              <h1 className="text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink">Machines</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] font-semibold text-muted">
                <span>
                  {shown.length === 0
                    ? "Tap Add machine to set up your shop"
                    : `${busyCount} of ${shown.length} running`}
                </span>
                <Link href="/history" className="text-ink underline decoration-grey-300 underline-offset-4 hover:opacity-80">
                  View past history
                </Link>
              </div>
            </div>
          </div>
          {shops.enabled && shops.branches.length > 1 ? (
            <LocationSwitcher
              label="Location"
              value={scope}
              options={shops.branches.map((b) => ({ id: b.id, name: b.name, detail: b.area || b.address || undefined }))}
              onChange={(id) => shops.setView(id)}
            />
          ) : null}
        </div>
      </header>

      <section className="mt-5" aria-label="Machines">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {shown.map((machine, idx) => {
            const assigned = machine.staffId ? staff.find((s) => s.id === machine.staffId) : undefined;
            return (
              <MachineCard
                key={machine.id}
                machine={machine}
                index={idx}
                photo={assigned?.photoUrl}
                canEdit={isOwner}
                onEdit={() => setEditingId(machine.id)}
              />
            );
          })}
          {isOwner ? (
            <li>
              <button
                type="button"
                onClick={() => addMachine(scope)}
                className={
                  "flex h-full w-full cursor-pointer items-center justify-center gap-3 rounded-[22px] border border-dashed border-[#D4D4D8] bg-white/60 px-4 py-4 text-[14px] font-medium text-[#71717A] transition-colors hover:border-[#A1A1AA] hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:flex-col " +
                  (shown.length === 0 ? "min-h-[160px] flex-col sm:min-h-[236px]" : "min-h-[88px] sm:min-h-[236px]")
                }
              >
                <span className="inline-flex size-10 items-center justify-center rounded-[14px] border border-[#EEEEF1] bg-white shadow-[0_1px_2px_rgba(16,16,24,0.04)]">
                  <Plus size={17} strokeWidth={1.6} aria-hidden />
                </span>
                <span>Add machine</span>
              </button>
            </li>
          ) : null}
        </ul>
      </section>

      {scopedBookings.length > 0 ? (
        <section aria-labelledby="machines-online-bookings" className="mt-7 border-t border-line pt-5">
          <div className="mb-3 flex items-center justify-between gap-3 px-1">
            <h2 id="machines-online-bookings" className="text-[18px] font-bold tracking-[-0.02em] text-ink">
              Online bookings
            </h2>
            <span className="rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-[#57534E] ring-1 ring-inset ring-[#ECEBE8]">
              {scopedBookings.length} open
            </span>
          </div>
          <div className={ONLINE_BOOKING_GRID}>
            {scopedBookings.map((b) => (
              <OnlineBookingCard
                key={b.id}
                booking={b}
                canConvert={canConvert}
                onMove={bookingActions.onMove}
                acceptAsOrder={bookingActions.acceptAsOrder}
              />
            ))}
          </div>
        </section>
      ) : null}

      <EditMachineSheet
        key={editing?.id ?? "closed"}
        machine={editing}
        allMachines={shown}
        staff={staff}
        locationId={scope}
        onClose={closeEdit}
      />
    </div>
  );
}

function MachineCard({
  machine,
  index,
  photo,
  canEdit,
  onEdit,
}: {
  machine: OwnerMachine;
  index: number;
  photo?: string;
  canEdit: boolean;
  onEdit: () => void;
}) {
  const active = machine.active;
  const label = machineName(machine, index);

  return (
    <li className="min-w-0">
      <div
        role="button"
        tabIndex={0}
        aria-pressed={active}
        onClick={() => setMachineActive(machine.id, !active)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setMachineActive(machine.id, !active);
          }
        }}
        className={
          "relative flex min-h-[220px] h-full cursor-pointer flex-col items-center justify-between rounded-[22px] border bg-white p-5 text-center transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:min-h-[236px] " +
          (active
            ? "border-[#059669] shadow-[0_1px_2px_rgba(6,78,59,0.08),0_0_0_4px_rgba(16,185,129,0.10),0_12px_28px_-12px_rgba(5,150,105,0.32),0_28px_48px_-28px_rgba(5,150,105,0.30)]"
            : "border-[#E7E5E1] shadow-[0_1px_1px_rgba(28,25,23,0.03),0_2px_4px_-1px_rgba(28,25,23,0.04),0_12px_24px_-12px_rgba(28,25,23,0.10)] hover:border-[#D6D3CE]")
        }
      >
        {canEdit ? (
          <button
            type="button"
            aria-label={`Edit ${label}`}
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="absolute right-3 top-3 inline-flex size-8 items-center justify-center rounded-full border border-[#ECEBE8] bg-white text-[#57534E] transition-colors hover:bg-[#FAFAF9] hover:text-ink"
          >
            <Pencil size={14} strokeWidth={2} aria-hidden />
          </button>
        ) : null}

        {/* 78px circular medallion */}
        <div className="mt-2 flex flex-col items-center">
          <div
            className={
              "flex size-[78px] items-center justify-center overflow-hidden rounded-full border transition-colors " +
              (active ? "border-[#BFE8D2] bg-[#F0FBF5]" : "border-[#ECEBE8] bg-[#FAFAF9]")
            }
          >
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt={machine.staffName || label} className="size-full object-cover" />
            ) : (
              <UserRound
                size={38}
                strokeWidth={1.5}
                className={active ? "text-[#059669]" : "text-[#787570]"}
                aria-hidden
              />
            )}
          </div>

          <b className="mt-3 block max-w-full truncate text-[16px] font-bold tracking-[-0.015em] text-ink">
            {label}
          </b>
          <p className="mt-0.5 max-w-full truncate text-[12.5px] font-semibold text-muted">
            {active
              ? `Active · ${timeOf(machine.activeSince) || "Now"}`
              : machine.staffName || "Tap to start"}
          </p>
        </div>
        {/* Full-width Done button when active */}
        <div className="mt-4 w-full">
          {active ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMachineActive(machine.id, false);
              }}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#059669] px-3 text-[13.5px] font-bold text-white shadow-sm transition-opacity hover:opacity-95 active:scale-[0.98]"
            >
              <Check size={15} strokeWidth={2.4} aria-hidden />
              Done
            </button>
          ) : (
            <div className="h-10" aria-hidden />
          )}
        </div>
      </div>
    </li>
  );
}
