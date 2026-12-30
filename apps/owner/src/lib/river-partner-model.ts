export type WalletMethod = "gcash" | "maya" | "bank";
export type WalletTxKind = "withdraw" | "load";
export type WalletTxStatus = "pending" | "completed" | "cancelled";

export interface WalletTransaction {
  id: string;
  kind: WalletTxKind;
  method: WalletMethod;
  amountCentavos: number;
  accountName?: string;
  accountNumber?: string;
  note?: string;
  status: WalletTxStatus;
  createdAt: number;
}

export interface WalletState {
  balanceCentavos: number;
  availableCentavos: number;
  transactions: WalletTransaction[];
}

export const WALLET_METHODS: { id: WalletMethod; label: string; hint: string }[] = [
  { id: "gcash", label: "GCash", hint: "09XX XXX XXXX" },
  { id: "maya", label: "Maya", hint: "09XX XXX XXXX" },
  { id: "bank", label: "Bank transfer", hint: "Bank name & account no." },
];

export const LOAD_PRESETS_CENTAVOS = [50_000, 100_000, 200_000, 500_000] as const;

export function amountToCentavos(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  if (!cleaned) return 0;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 100);
}

export function computeAvailableCentavos(balanceCentavos: number, txs: WalletTransaction[]): number {
  const reserved = txs
    .filter((t) => t.kind === "withdraw" && t.status === "pending")
    .reduce((sum, t) => sum + t.amountCentavos, 0);
  return Math.max(0, balanceCentavos - reserved);
}
