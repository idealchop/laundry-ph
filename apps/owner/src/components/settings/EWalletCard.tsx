"use client";

import { useId, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Landmark, ReceiptText, Smartphone } from "lucide-react";
import { Input } from "@river-apps/ui";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { RiverIcon } from "@/components/common/RiverIcon";
import { money } from "@/lib/format";
import { useEWallet, useRiverPartner } from "@/lib/river-partner";
import { LOAD_PRESETS_CENTAVOS, WALLET_METHODS, amountToCentavos, type WalletMethod, type WalletTxKind } from "@/lib/river-partner-model";

type Sheet = "withdraw" | "load" | "history";

const when = (ms: number) =>
  new Date(ms).toLocaleString("en-US", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export function EWalletCard() {
  const partner = useRiverPartner();
  const wallet = useEWallet();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [filter, setFilter] = useState<"all" | WalletTxKind>("all");
  const [method, setMethod] = useState<WalletMethod>("gcash");
  const [amount, setAmount] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const amountId = useId();

  if (!partner.enabled) return null;

  const close = () => {
    setSheet(null);
    setMsg(null);
    setAmount("");
  };
  const pending = wallet.transactions.filter((t) => t.status === "pending").length;
  const filteredTxs = filter === "all" ? wallet.transactions : wallet.transactions.filter((t) => t.kind === filter);

  async function submit(kind: WalletTxKind) {
    setMsg(null);
    const centavos = amountToCentavos(amount);
    if (centavos <= 0) {
      setMsg({ kind: "err", text: "Enter an amount greater than ₱0." });
      return;
    }
    if (kind === "withdraw" && !accountNumber.trim()) {
      setMsg({ kind: "err", text: "Enter the destination account or mobile number." });
      return;
    }
    setBusy(true);
    try {
      const res = await wallet.addRequest({
        kind,
        method,
        amountCentavos: centavos,
        accountName: kind === "withdraw" ? accountName : undefined,
        accountNumber: kind === "withdraw" ? accountNumber : undefined,
      });
      if (!res.ok) {
        setMsg({ kind: "err", text: res.error || "Could not submit request." });
        return;
      }
      setAmount("");
      setMsg({
        kind: "ok",
        text: kind === "withdraw"
          ? "Withdrawal request submitted as pending. Payouts are processed manually."
          : "Load request recorded as pending.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section
        aria-label="E-wallet"
        className="flex h-full min-w-0 flex-col rounded-[22px] border border-[#E7E5E1] bg-white px-4 py-4 text-ink shadow-[0_1px_2px_rgba(28,25,23,0.04),0_12px_24px_-14px_rgba(28,25,23,0.12)]"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <RiverIcon name="wallet" size={30} />
            <p className="text-[15px] font-bold tracking-[-0.01em] text-ink">E-wallet</p>
          </div>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => { setMsg(null); setSheet("history"); }}
            className="cursor-pointer border-0 bg-transparent p-1 text-[13px] font-semibold text-[#57534E] underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            History
          </button>
        </div>

        <div className="mt-3 flex flex-1 flex-col justify-center rounded-[16px] bg-[#FAFAF9] px-4 py-4 ring-1 ring-inset ring-[#F0EFEC]">
          <b className="block break-words text-[34px] font-extrabold leading-none tracking-[-0.04em] text-ink tabular-nums">
            {money(wallet.availableCentavos)}
          </b>
          <p className="mt-1.5 text-[12.5px] font-medium text-muted">Available balance</p>
          <div className="mt-3.5 border-t border-[#ECEBE8] pt-3 text-[12px] font-medium text-muted">
            {wallet.availableCentavos !== wallet.balanceCentavos
              ? `${money(wallet.balanceCentavos - wallet.availableCentavos)} reserved for pending withdrawals`
              : pending > 0
                ? `${pending} ${pending === 1 ? "pending request" : "pending requests"}`
                : "No pending requests"}
          </div>
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2.5 pt-4">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => { setMsg(null); setSheet("withdraw"); }}
            className="flex h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#E7E5E1] bg-white px-3 text-[14px] font-semibold text-ink shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-[background-color,transform] hover:bg-[#FAFAF9] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden />
            Withdraw
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => { setMsg(null); setSheet("load"); }}
            className="flex h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-ink px-3 text-[14px] font-semibold text-on-ink shadow-[0_1px_2px_rgba(28,25,23,0.08)] transition-[opacity,transform] hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <ArrowDownLeft size={16} strokeWidth={1.9} aria-hidden />
            Load
          </button>
        </div>
      </section>

      {/* Withdraw sheet */}
      {sheet === "withdraw" ? (
      <BottomSheet onClose={close} title="Withdraw funds">
        <div className="flex flex-col gap-3.5">
          <div className="rounded-[14px] bg-[#FAFAF9] px-3.5 py-3 ring-1 ring-inset ring-[#F0EFEC]">
            <span className="block text-[12px] font-semibold text-muted">Available to withdraw</span>
            <b className="mt-0.5 block text-[22px] font-extrabold tracking-[-0.03em] text-ink tabular-nums">{money(wallet.availableCentavos)}</b>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {WALLET_METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethod(m.id)}
                className={
                  "flex flex-col items-center gap-1 rounded-[12px] border px-2 py-2.5 text-[12.5px] font-semibold transition-colors " +
                  (method === m.id ? "border-ink bg-ink text-on-ink" : "border-[#E7E5E1] bg-white text-ink")
                }
              >
                {m.id === "bank" ? <Landmark size={16} aria-hidden /> : <Smartphone size={16} aria-hidden />}
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          <Input label="Account name" placeholder="Juan Dela Cruz" value={accountName} onChange={(e) => setAccountName(e.target.value)} />
          <Input
            label={method === "bank" ? "Bank & account number" : `${method === "gcash" ? "GCash" : "Maya"} mobile number`}
            placeholder={WALLET_METHODS.find((m) => m.id === method)?.hint}
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
          />
          <Input
            id={amountId}
            label="Amount (₱)"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />

          {msg ? (
            <p role="status" className={"rounded-[12px] px-3 py-2 text-[13px] font-semibold " + (msg.kind === "ok" ? "bg-[#F0FBF5] text-[#047857]" : "bg-[#FEF2F2] text-[#B42318]")}>
              {msg.text}
            </p>
          ) : null}

          <Button fullWidth disabled={busy} onClick={() => void submit("withdraw")}>
            {busy ? "Submitting…" : "Request withdrawal"}
          </Button>
        </div>
      </BottomSheet>
      ) : null}

      {/* Load sheet */}
      {sheet === "load" ? (
      <BottomSheet onClose={close} title="Load E-wallet">
        <div className="flex flex-col gap-3.5">
          <div className="grid grid-cols-4 gap-2">
            {LOAD_PRESETS_CENTAVOS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setAmount(String(c / 100))}
                className="h-10 rounded-[11px] border border-[#E7E5E1] bg-white text-[13px] font-bold text-ink hover:bg-[#FAFAF9]"
              >
                {money(c)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {WALLET_METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethod(m.id)}
                className={
                  "flex flex-col items-center gap-1 rounded-[12px] border px-2 py-2.5 text-[12.5px] font-semibold transition-colors " +
                  (method === m.id ? "border-ink bg-ink text-on-ink" : "border-[#E7E5E1] bg-white text-ink")
                }
              >
                {m.id === "bank" ? <Landmark size={16} aria-hidden /> : <Smartphone size={16} aria-hidden />}
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          <Input label="Amount (₱)" inputMode="decimal" placeholder="1000" value={amount} onChange={(e) => setAmount(e.target.value)} />

          {msg ? (
            <p role="status" className={"rounded-[12px] px-3 py-2 text-[13px] font-semibold " + (msg.kind === "ok" ? "bg-[#F0FBF5] text-[#047857]" : "bg-[#FEF2F2] text-[#B42318]")}>
              {msg.text}
            </p>
          ) : null}

          <Button fullWidth disabled={busy} onClick={() => void submit("load")}>
            {busy ? "Recording…" : "Submit load request"}
          </Button>
        </div>
      </BottomSheet>
      ) : null}

      {/* History sheet */}
      {sheet === "history" ? (
      <BottomSheet onClose={close} title="E-wallet history">
        <div className="flex flex-col gap-3">
          <div className="flex gap-1.5 rounded-[12px] bg-[#F5F5F4] p-1">
            {(["all", "withdraw", "load"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={
                  "flex-1 rounded-[9px] py-1.5 text-[12.5px] font-semibold capitalize transition-colors " +
                  (filter === k ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink")
                }
              >
                {k}
              </button>
            ))}
          </div>

          {filteredTxs.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <ReceiptText size={28} className="text-muted" aria-hidden />
              <p className="mt-2 text-[14px] font-semibold text-ink">No requests yet</p>
              <p className="mt-0.5 text-[12.5px] font-medium text-muted">Withdrawals and loads appear here.</p>
            </div>
          ) : (
            <ul className="flex max-h-[340px] flex-col gap-2 overflow-y-auto pr-0.5">
              {filteredTxs.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between gap-3 rounded-[14px] border border-[#ECEBE8] bg-white px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <b className="text-[14px] font-bold capitalize text-ink">{tx.kind} · {tx.method.toUpperCase()}</b>
                      <span className={
                        "rounded-full px-2 py-0.5 text-[10.5px] font-semibold capitalize " +
                        (tx.status === "pending"
                          ? "bg-[#FEF3C7] text-[#92400E]"
                          : tx.status === "completed"
                            ? "bg-[#F0FBF5] text-[#047857]"
                            : "bg-[#F3F4F6] text-[#6B7280]")
                      }>
                        {tx.status}
                      </span>
                    </div>
                    <small className="mt-0.5 block text-[11.5px] font-medium text-muted">{when(tx.createdAt)}</small>
                  </div>
                  <div className="flex flex-none items-center gap-2">
                    <b className="text-[14px] font-extrabold tabular-nums text-ink">{money(tx.amountCentavos)}</b>
                    {tx.status === "pending" ? (
                      <button
                        type="button"
                        onClick={() => void wallet.cancelRequest(tx.id)}
                        className="rounded-full border border-[#E7E5E1] px-2.5 py-1 text-[11.5px] font-semibold text-[#B42318] hover:bg-[#FEF2F2]"
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </BottomSheet>
      ) : null}
    </>
  );
}
