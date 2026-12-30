"use client";
import { RiverCustomerBadge } from "@/components/common/RiverCustomerBadge";
import { isRiverCustomerOrigin } from "@/lib/river-customer";

import { useMemo, useRef, useState } from "react";
import { Camera, Trash2, UserRound } from "lucide-react";
import { Input } from "@river-apps/ui";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { fileToDataUrl } from "@/lib/image-upload";
import { money, startOfShopDay } from "@/lib/format";
import { useBoardOrders } from "@/lib/shop";
import { updateStaff, type StaffMember } from "@/lib/shop-locations";
import { deleteMachine, updateMachine, type OwnerMachine } from "@/lib/owner-machines";

type Tab = "settings" | "sales";
type Range = "today" | "7d" | "30d" | "month";

export function EditMachineSheet({
  machine,
  allMachines,
  staff,
  locationId,
  onClose,
}: {
  machine: OwnerMachine | undefined;
  allMachines: OwnerMachine[];
  staff: StaffMember[];
  locationId: string;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("settings");
  const [range, setRange] = useState<Range>("today");
  const [name, setName] = useState(machine?.name ?? "");
  const [staffId, setStaffId] = useState(machine?.staffId ?? "");
  const [notes, setNotes] = useState(machine?.notes ?? "");
  const [active, setActive] = useState(Boolean(machine?.active));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const [now] = useState(() => Date.now());
  const since30 = useMemo(() => startOfShopDay(now, -30), [now]);
  const { orders } = useBoardOrders(since30);

  if (!machine) return null;

  const assignedStaff = staff.find((s) => s.id === staffId) ?? null;
  const conflictMachine = staffId
    ? allMachines.find((m) => m.id !== machine.id && m.staffId === staffId)
    : undefined;

  async function onPickPhoto(file: File | undefined) {
    if (!file || !assignedStaff) return;
    setPhotoErr("");
    setPhotoBusy(true);
    try {
      const dataUrl = await fileToDataUrl(file, 360, 0.82);
      updateStaff(locationId, assignedStaff.id, { photoUrl: dataUrl });
    } catch (e) {
      setPhotoErr((e as Error).message || "Could not load photo.");
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handleSave() {
    const picked = staff.find((s) => s.id === staffId);
    updateMachine(
      machine!.id,
      {
        name: name.trim() || machine!.name,
        staffId: picked?.id,
        staffName: picked?.name,
        notes: notes.trim() || undefined,
        active,
      },
      { unassignStaffFromOthers: true },
    );
    onClose();
  }

  // Sales history filtered to the assigned staff member
  const rangeStart = (() => {
    if (range === "today") return startOfShopDay(now, 0);
    if (range === "7d") return startOfShopDay(now, -6);
    if (range === "30d") return startOfShopDay(now, -29);
    const d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  })();

  const staffSales = assignedStaff
    ? orders.filter((o) => {
        if (o.createdAt < rangeStart) return false;
        const byName = (o.staffName ?? "").trim().toLowerCase();
        return byName === assignedStaff.name.trim().toLowerCase();
      })
    : [];
  const totalSalesCentavos = staffSales.reduce((s, o) => s + o.totalCentavos, 0);

  return (
    <BottomSheet onClose={onClose} title={machine.name || "Edit machine"}>
      <div className="flex flex-col gap-4">
        {/* Tabs: Settings | Sales */}
        <div className="grid grid-cols-2 gap-1.5 rounded-[12px] bg-[#F5F5F4] p-1">
          {(["settings", "sales"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={
                "rounded-[9px] py-1.5 text-[13px] font-bold capitalize transition-colors " +
                (tab === t ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink")
              }
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "settings" ? (
          <div className="flex flex-col gap-3.5">
            {/* Staff avatar + upload */}
            <div className="flex items-center gap-3.5 rounded-[16px] bg-[#FAFAF9] p-3 ring-1 ring-inset ring-[#F0EFEC]">
              <div className="flex size-16 flex-none items-center justify-center overflow-hidden rounded-full border border-[#E7E5E1] bg-white">
                {assignedStaff?.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={assignedStaff.photoUrl} alt={assignedStaff.name} className="size-full object-cover" />
                ) : (
                  <UserRound size={28} strokeWidth={1.6} className="text-[#787570]" aria-hidden />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[14px] font-bold text-ink">
                  {assignedStaff ? assignedStaff.name : "No staff assigned"}
                </b>
                <p className="mt-0.5 text-[12px] font-medium text-muted">
                  {assignedStaff ? "Shown on this machine card" : "Assign a staff member below to add a photo"}
                </p>
                {assignedStaff ? (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void onPickPhoto(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      disabled={photoBusy}
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-[#E7E5E1] bg-white px-2.5 text-[11.5px] font-semibold text-ink hover:bg-[#F5F5F4]"
                    >
                      <Camera size={12} aria-hidden />
                      {assignedStaff.photoUrl ? "Change photo" : "Upload photo"}
                    </button>
                    {assignedStaff.photoUrl ? (
                      <button
                        type="button"
                        onClick={() => updateStaff(locationId, assignedStaff.id, { photoUrl: undefined })}
                        className="text-[11.5px] font-semibold text-[#B42318] hover:underline"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {photoErr ? <p className="mt-1 text-[11.5px] font-semibold text-[#B42318]">{photoErr}</p> : null}
              </div>
            </div>

            <Input label="Machine name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="e.g. Washer 1" />

            <label className="block">
              <span className="text-[13px] font-semibold text-muted">Assigned staff</span>
              <select
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E7E5E1] bg-white px-3 text-[14.5px] font-semibold text-ink outline-none focus:border-ink"
              >
                <option value="">Unassigned</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              {conflictMachine ? (
                <p className="mt-1.5 text-[12px] font-semibold text-[#B45309]">
                  {assignedStaff?.name} is currently on {conflictMachine.name}. Saving will move them here.
                </p>
              ) : null}
            </label>

            <Input label="Notes (optional)" value={notes} maxLength={100} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. 10kg front load" />

            <label className="flex cursor-pointer items-center justify-between rounded-[14px] border border-[#ECEBE8] bg-[#FAFAF9] px-3.5 py-2.5">
              <span>
                <b className="block text-[14px] font-semibold text-ink">Active right now</b>
                <small className="block text-[12px] font-medium text-muted">Marks this machine in use</small>
              </span>
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="size-5 accent-[#059669]"
              />
            </label>

            <Button fullWidth onClick={handleSave}>Save changes</Button>

            <div className="border-t border-[#F0EFEC] pt-3">
              {confirmDelete ? (
                <div className="flex items-center justify-between gap-2 rounded-[14px] bg-[#FEF2F2] px-3.5 py-2.5">
                  <span className="text-[13px] font-semibold text-[#B42318]">Delete {machine.name}?</span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-ink ring-1 ring-[#E7E5E1]">
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => { deleteMachine(machine.id); onClose(); }}
                      className="rounded-full bg-[#DC2626] px-3 py-1 text-[12px] font-bold text-white"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex w-full items-center justify-center gap-1.5 py-1.5 text-[13.5px] font-semibold text-[#DC2626] hover:underline"
                >
                  <Trash2 size={15} aria-hidden />
                  Delete machine
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            <div className="grid grid-cols-4 gap-1 rounded-[12px] bg-[#F5F5F4] p-1">
              {([["today", "Today"], ["7d", "7 days"], ["30d", "30 days"], ["month", "Month"]] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setRange(k)}
                  className={
                    "rounded-[8px] py-1.5 text-[12px] font-semibold transition-colors " +
                    (range === k ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink")
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            {!assignedStaff ? (
              <p className="rounded-[14px] bg-[#FAFAF9] px-4 py-6 text-center text-[13.5px] font-medium text-muted ring-1 ring-inset ring-[#F0EFEC]">
                Assign a staff member in Settings to track per-machine sales.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-[14px] bg-[#FAFAF9] p-3.5 ring-1 ring-inset ring-[#F0EFEC]">
                    <span className="block text-[12px] font-semibold text-muted">Total sales</span>
                    <b className="mt-0.5 block text-[22px] font-extrabold tracking-[-0.03em] text-ink tabular-nums">{money(totalSalesCentavos)}</b>
                  </div>
                  <div className="rounded-[14px] bg-[#FAFAF9] p-3.5 ring-1 ring-inset ring-[#F0EFEC]">
                    <span className="block text-[12px] font-semibold text-muted">Loads completed</span>
                    <b className="mt-0.5 block text-[22px] font-extrabold tracking-[-0.03em] text-ink tabular-nums">{staffSales.length}</b>
                  </div>
                </div>

                {staffSales.length === 0 ? (
                  <p className="py-6 text-center text-[13px] font-medium text-muted">
                    No recorded loads for {assignedStaff.name} in this period yet.
                  </p>
                ) : (
                  <ul className="flex max-h-[240px] flex-col gap-2 overflow-y-auto pr-0.5">
                    {staffSales.map((o) => {
                      const river = isRiverCustomerOrigin(o);
                      return (
                      <li key={o.id} data-river-app={river ? "true" : undefined} className={"flex items-center justify-between gap-3 rounded-[12px] border px-3 py-2 " + (river ? "border-slate-800 bg-slate-100" : "border-[#ECEBE8] bg-white")}>
                        <div className="flex min-w-0 items-center gap-2">
                          {river ? <RiverCustomerBadge size="xs" /> : null}
                          <div className="min-w-0">
                            <b className="block truncate text-[13.5px] font-bold text-ink">{o.customer?.name || o.ref}</b>
                            <small className="block truncate text-[12px] font-medium text-muted">{o.serviceName}</small>
                          </div>
                        </div>
                        <b className="flex-none text-[13.5px] font-extrabold tabular-nums text-ink">{money(o.totalCentavos)}</b>
                      </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
