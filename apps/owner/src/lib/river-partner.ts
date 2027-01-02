"use client";

import { useEffect, useState } from "react";
import { getFirebaseAuth } from "@/lib/firebase/client";

async function getIdToken(): Promise<string | null> {
  try {
    return (await getFirebaseAuth()?.currentUser?.getIdToken()) ?? null;
  } catch {
    return null;
  }
}
import { useShop } from "@/lib/shop";
import {
  computeAvailableCentavos,
  type WalletMethod,
  type WalletState,
  type WalletTransaction,
  type WalletTxKind,
} from "./river-partner-model";

const RP_KEY = "laundryph.river-partner";
const RP_EVENT = "laundry-river-partner";
const WALLET_KEY = "laundryph.ewallet";
const WALLET_EVENT = "laundry-ewallet";

function readPartnerEnabled(defaultOn = true): boolean {
  if (typeof window === "undefined") return defaultOn;
  try {
    const raw = window.localStorage.getItem(RP_KEY);
    if (raw === null) return defaultOn;
    return raw === "1";
  } catch {
    return defaultOn;
  }
}

export function setRiverPartnerLocal(enabled: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RP_KEY, enabled ? "1" : "0");
    window.dispatchEvent(new Event(RP_EVENT));
  } catch {
    /* ignore */
  }
}

export function useRiverPartner() {
  const { shop, source, isGuest } = useShop();
  const [enabled, setEnabled] = useState<boolean>(() => readPartnerEnabled(true));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setEnabled(readPartnerEnabled(true));
    sync();
    window.addEventListener(RP_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(RP_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (source.mode !== "firebase" || isGuest) return;
    let alive = true;
    void (async () => {
      const tok = await getIdToken();
      if (!tok || !alive) return;
      const res = await fetch(`/api/shop/river-partner?shopId=${encodeURIComponent(shop.id)}`, {
        headers: { Authorization: `Bearer ${tok}` },
        cache: "no-store",
      }).catch(() => null);
      if (!res || !res.ok || !alive) return;
      const j = (await res.json().catch(() => null)) as { enabled?: boolean } | null;
      if (typeof j?.enabled === "boolean") {
        setRiverPartnerLocal(j.enabled);
        setEnabled(j.enabled);
      }
    })();
    return () => { alive = false; };
  }, [shop.id, source.mode, isGuest]);

  async function toggle(next: boolean) {
    setError(null);
    setRiverPartnerLocal(next);
    setEnabled(next);
    if (source.mode !== "firebase" || isGuest) return true;
    setSaving(true);
    try {
      const tok = await getIdToken();
      if (!tok) return true;
      const res = await fetch("/api/shop/river-partner", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ shopId: shop.id, enabled: next }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error || "Could not update River Partner status.");
      }
      return true;
    } catch (e) {
      setRiverPartnerLocal(!next);
      setEnabled(!next);
      setError((e as Error).message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { enabled, saving, error, toggle };
}

/* ---------- E-wallet ---------- */

interface StoredWallet {
  balanceCentavos: number;
  transactions: WalletTransaction[];
}

const EMPTY_WALLET: StoredWallet = { balanceCentavos: 0, transactions: [] };

function readWalletLocal(shopId: string): StoredWallet {
  if (typeof window === "undefined") return EMPTY_WALLET;
  try {
    const raw = window.localStorage.getItem(`${WALLET_KEY}.${shopId}`);
    if (!raw) return EMPTY_WALLET;
    const p = JSON.parse(raw) as Partial<StoredWallet>;
    return {
      balanceCentavos: typeof p.balanceCentavos === "number" && Number.isFinite(p.balanceCentavos) ? Math.round(p.balanceCentavos) : 0,
      transactions: Array.isArray(p.transactions) ? p.transactions : [],
    };
  } catch {
    return EMPTY_WALLET;
  }
}

function writeWalletLocal(shopId: string, w: StoredWallet) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${WALLET_KEY}.${shopId}`, JSON.stringify(w));
    window.dispatchEvent(new Event(WALLET_EVENT));
  } catch {
    /* ignore */
  }
}

export function useEWallet(): WalletState & {
  addRequest: (input: {
    kind: WalletTxKind;
    method: WalletMethod;
    amountCentavos: number;
    accountName?: string;
    accountNumber?: string;
    note?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  cancelRequest: (txId: string) => Promise<{ ok: boolean; error?: string }>;
} {
  const { shop, source, isGuest } = useShop();
  const [stored, setStored] = useState<StoredWallet>(() => readWalletLocal(shop.id));

  useEffect(() => {
    const sync = () => setStored(readWalletLocal(shop.id));
    sync();
    window.addEventListener(WALLET_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(WALLET_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [shop.id]);

  useEffect(() => {
    if (source.mode !== "firebase" || isGuest) return;
    let alive = true;
    void (async () => {
      const tok = await getIdToken();
      if (!tok || !alive) return;
      const res = await fetch(`/api/shop/wallet?shopId=${encodeURIComponent(shop.id)}`, {
        headers: { Authorization: `Bearer ${tok}` },
        cache: "no-store",
      }).catch(() => null);
      if (!res || !res.ok || !alive) return;
      const j = (await res.json().catch(() => null)) as StoredWallet | null;
      if (j && typeof j.balanceCentavos === "number" && Array.isArray(j.transactions)) {
        writeWalletLocal(shop.id, j);
        setStored(j);
      }
    })();
    return () => { alive = false; };
  }, [shop.id, source.mode, isGuest]);

  const availableCentavos = computeAvailableCentavos(stored.balanceCentavos, stored.transactions);

  async function addRequest(input: {
    kind: WalletTxKind;
    method: WalletMethod;
    amountCentavos: number;
    accountName?: string;
    accountNumber?: string;
    note?: string;
  }): Promise<{ ok: boolean; error?: string }> {
    if (!Number.isInteger(input.amountCentavos) || input.amountCentavos <= 0) {
      return { ok: false, error: "Enter an amount greater than ₱0." };
    }
    if (input.kind === "withdraw" && input.amountCentavos > availableCentavos) {
      return { ok: false, error: "Amount exceeds your available balance." };
    }

    if (source.mode === "firebase" && !isGuest) {
      const tok = await getIdToken();
      if (tok) {
        const res = await fetch("/api/shop/wallet", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
          body: JSON.stringify({ shopId: shop.id, action: "create", ...input }),
        }).catch(() => null);
        if (!res) return { ok: false, error: "Network error. Try again." };
        const j = (await res.json().catch(() => ({}))) as Partial<StoredWallet> & { error?: string };
        if (!res.ok) return { ok: false, error: j.error || "Could not submit request." };
        if (typeof j.balanceCentavos === "number" && Array.isArray(j.transactions)) {
          const next = { balanceCentavos: j.balanceCentavos, transactions: j.transactions };
          writeWalletLocal(shop.id, next);
          setStored(next);
        }
        return { ok: true };
      }
    }

    const tx: WalletTransaction = {
      id: `wt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      kind: input.kind,
      method: input.method,
      amountCentavos: input.amountCentavos,
      accountName: input.accountName?.trim() || undefined,
      accountNumber: input.accountNumber?.trim() || undefined,
      note: input.note?.trim() || undefined,
      status: "pending",
      createdAt: Date.now(),
    };
    const next: StoredWallet = {
      balanceCentavos: stored.balanceCentavos,
      transactions: [tx, ...stored.transactions],
    };
    writeWalletLocal(shop.id, next);
    setStored(next);
    return { ok: true };
  }

  async function cancelRequest(txId: string): Promise<{ ok: boolean; error?: string }> {
    if (source.mode === "firebase" && !isGuest) {
      const tok = await getIdToken();
      if (tok) {
        const res = await fetch("/api/shop/wallet", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
          body: JSON.stringify({ shopId: shop.id, action: "cancel", txId }),
        }).catch(() => null);
        if (!res) return { ok: false, error: "Network error. Try again." };
        const j = (await res.json().catch(() => ({}))) as Partial<StoredWallet> & { error?: string };
        if (!res.ok) return { ok: false, error: j.error || "Could not cancel request." };
        if (typeof j.balanceCentavos === "number" && Array.isArray(j.transactions)) {
          const next = { balanceCentavos: j.balanceCentavos, transactions: j.transactions };
          writeWalletLocal(shop.id, next);
          setStored(next);
        }
        return { ok: true };
      }
    }

    const next: StoredWallet = {
      balanceCentavos: stored.balanceCentavos,
      transactions: stored.transactions.map((t) =>
        t.id === txId && t.status === "pending" ? { ...t, status: "cancelled" as const } : t,
      ),
    };
    writeWalletLocal(shop.id, next);
    setStored(next);
    return { ok: true };
  }

  return {
    balanceCentavos: stored.balanceCentavos,
    availableCentavos,
    transactions: stored.transactions,
    addRequest,
    cancelRequest,
  };
}
