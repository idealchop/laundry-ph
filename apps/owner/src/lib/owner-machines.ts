"use client";

import { useEffect, useState } from "react";
import { HOME_LOCATION_ID, type StaffMember } from "./shop-locations";

export interface OwnerMachine {
  id: string;
  name: string;
  locationId: string;
  staffId?: string;
  staffName?: string;
  notes?: string;
  active: boolean;
  activeSince?: number;
}

const KEY = "laundryph.owner-machines.v1";
const SEEDED_KEY = "laundryph.owner-machines-seeded.v1";
const EVENT = "laundry-owner-machines";

export function machineLocation(m: Pick<OwnerMachine, "locationId">): string {
  return m.locationId || HOME_LOCATION_ID;
}

export function machineName(m: Pick<OwnerMachine, "name" | "staffName">, index = 0): string {
  return m.name?.trim() || m.staffName?.trim() || `Machine ${index + 1}`;
}

export function readMachines(): OwnerMachine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((m) => m && typeof m.id === "string") : [];
  } catch {
    return [];
  }
}

function writeMachines(list: OwnerMachine[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* ignore */
  }
}

function readSeeded(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(SEEDED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function writeSeeded(map: Record<string, boolean>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SEEDED_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

/**
 * Pure helper: compute seeded machines for a location the first time it opens.
 * Existing cards are kept and already-seeded locations are never re-seeded (so deleted cards stay deleted).
 */
export function computeSeededMachines(
  existing: OwnerMachine[],
  seededLocations: Record<string, boolean>,
  locationId: string,
  staff: StaffMember[],
): { machines: OwnerMachine[]; seededLocations: Record<string, boolean>; added: number } {
  const loc = locationId || HOME_LOCATION_ID;
  if (seededLocations[loc]) {
    return { machines: existing, seededLocations, added: 0 };
  }
  const nextSeeded = { ...seededLocations, [loc]: true };
  const inLoc = existing.filter((m) => machineLocation(m) === loc);
  if (inLoc.length > 0 || staff.length === 0) {
    return { machines: existing, seededLocations: nextSeeded, added: 0 };
  }
  const created: OwnerMachine[] = staff.map((s, idx) => ({
    id: `mc-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    name: `Machine ${idx + 1}`,
    locationId: loc,
    staffId: s.id,
    staffName: s.name,
    active: false,
  }));
  return {
    machines: [...existing, ...created],
    seededLocations: nextSeeded,
    added: created.length,
  };
}

export function seedMachinesForLocation(locationId: string, staff: StaffMember[]): number {
  const loc = locationId || HOME_LOCATION_ID;
  const current = readMachines();
  const seeded = readSeeded();
  const result = computeSeededMachines(current, seeded, loc, staff);
  if (result.seededLocations !== seeded) writeSeeded(result.seededLocations);
  if (result.added > 0) writeMachines(result.machines);
  return result.added;
}

export function addMachine(locationId: string): OwnerMachine {
  const loc = locationId || HOME_LOCATION_ID;
  const list = readMachines();
  const count = list.filter((m) => machineLocation(m) === loc).length;
  const created: OwnerMachine = {
    id: `mc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    name: `Machine ${count + 1}`,
    locationId: loc,
    active: false,
  };
  writeMachines([...list, created]);
  return created;
}

export function updateMachine(
  id: string,
  patch: Partial<Omit<OwnerMachine, "id" | "locationId">>,
  options?: { unassignStaffFromOthers?: boolean },
) {
  const list = readMachines();
  const target = list.find((m) => m.id === id);
  if (!target) return;
  const next = list.map((m) => {
    if (m.id === id) {
      const active = patch.active ?? m.active;
      const activeSince =
        patch.active === true
          ? (m.activeSince ?? Date.now())
          : patch.active === false
            ? undefined
            : m.activeSince;
      return { ...m, ...patch, active, activeSince };
    }
    if (options?.unassignStaffFromOthers && patch.staffId && m.staffId === patch.staffId && machineLocation(m) === machineLocation(target)) {
      return { ...m, staffId: undefined, staffName: undefined };
    }
    return m;
  });
  writeMachines(next);
}

export function setMachineActive(id: string, active: boolean) {
  updateMachine(id, { active, activeSince: active ? Date.now() : undefined });
}

export function deleteMachine(id: string) {
  writeMachines(readMachines().filter((m) => m.id !== id));
}

export function useOwnerMachines() {
  const [machines, setMachines] = useState<OwnerMachine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setMachines(readMachines());
    queueMicrotask(() => {
      sync();
      setReady(true);
    });
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return { machines, ready };
}
