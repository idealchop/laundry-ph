"use client";

import { Check, Copy, Loader2, QrCode, RotateCcw, Share2, Trash2, UserPlus } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Button } from "@/components/common/Button";
import { useShop } from "@/lib/shop";
import {
  addStaff,
  isStaffNew,
  readLocationStore,
  removeStaff,
  resetStaffToken,
  staffLinkPath,
  useShopLocations,
  type ShopBranch,
  type StaffMember,
} from "@/lib/shop-locations";
import { publishStaffMember, revokeStaffMember } from "@/lib/staff-links";
import { Sheet } from "./ShopsScreen";

/** Circular staff avatar: photo when uploaded, else initial in a soft circle. */
export function StaffAvatar({ name, photoUrl, size = 36 }: { name: string; photoUrl?: string; size?: number }) {
  if (photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoUrl}
        alt={name}
        width={size}
        height={size}
        className="shrink-0 rounded-full border border-[#E7E5E1] object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full border border-[#ECEBE8] bg-[#FAFAF9] font-bold text-ink"
      style={{ width: size, height: size, fontSize: Math.max(13, Math.round(size * 0.4)) }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Publish (signed-in owner, live data) then return the clean bare URL. Guests/sample stay local. */
function useStaffLink(branch: ShopBranch) {
  const { shop, source, isGuest } = useShop();
  return async (m: StaffMember, revoke?: string) => {
    if (source.mode === "firebase" && !isGuest) await publishStaffMember(shop, branch, m, revoke);
    return `${window.location.origin}${staffLinkPath(m.linkToken)}`;
  };
}

/** Share to staff: waits for server confirmation, copies bare URL or shares clean URL only. */
export function ShareStaffLink({ branch, member, compact = false }: { branch: ShopBranch; member: StaffMember; compact?: boolean }) {
  const publish = useStaffLink(branch);
  const [state, setState] = useState<"" | "busy" | "copied" | "err">("");
  const [errMsg, setErrMsg] = useState("");

  async function handleShare() {
    if (state === "busy") return;
    setState("busy");
    setErrMsg("");
    try {
      const url = await publish(member);
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ url }).catch(() => undefined);
        setState("");
      } else {
        await navigator.clipboard.writeText(url);
        setState("copied");
        window.setTimeout(() => setState(""), 1800);
      }
    } catch (e) {
      setErrMsg((e as Error).message || "Could not verify link. Try saving again.");
      setState("err");
    }
  }

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={state === "busy"}
        aria-busy={state === "busy"}
        className={
          compact
            ? "inline-flex h-7 flex-none cursor-pointer items-center gap-1 rounded-full border border-[#E7E5E1] bg-white px-3 text-[12px] font-bold text-ink shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-colors hover:bg-[#FAFAF9]"
            : "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-ink px-3.5 text-[13px] font-bold text-on-ink"
        }
        onClick={() => void handleShare()}
      >
        {state === "busy" ? (
          <Loader2 size={13} className="animate-spin" aria-hidden />
        ) : state === "copied" ? (
          <><Check size={13} strokeWidth={3} aria-hidden />Copied</>
        ) : (
          <>{compact ? null : <Share2 size={14} strokeWidth={2.2} aria-hidden />}Share{compact ? "" : " link"}</>
        )}
      </button>
      {state === "err" && errMsg ? <span className="mt-1 text-[11px] font-semibold text-[#B42318]">{errMsg}</span> : null}
    </div>
  );
}

/** Staff QR: the staff member scans it once on their phone and keeps the page. */
function StaffQr({ branch, member, onClose }: { branch: ShopBranch; member: StaffMember; onClose: () => void }) {
  const publish = useStaffLink(branch);
  const [src, setSrc] = useState("");
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    void publish(member)
      .then(async (u) => {
        const d = await QRCode.toDataURL(u, { margin: 1, width: 440, color: { dark: "#0A0A0A", light: "#FFFFFF" } });
        if (live) { setUrl(u); setSrc(d); }
      })
      .catch((e) => live && setErr((e as Error).message));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per member
  }, [member.id, member.linkToken]);

  return (
    <Sheet title={member.name} subtitle={`Staff link · ${branch.name}`} onClose={onClose}>
      {err ? (
        <p className="text-[13.5px] font-semibold text-[#B42318]" role="alert">{err}</p>
      ) : src ? (
        <div className="flex flex-col items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`QR for ${member.name}`} width={220} height={220} className="size-[220px] rounded-[16px] border border-[#E7E5E1] bg-white p-2" />
          <p className="w-full break-all rounded-[12px] bg-[#FAFAF9] px-3 py-2 text-center text-[12px] font-mono text-[#57534E] ring-1 ring-inset ring-[#F0EFEC]">{url}</p>
          <div className="grid w-full grid-cols-2 gap-2">
            <Button
              size="sm"
              variant="secondary"
              leadingIcon={copied ? <Check size={14} /> : <Copy size={14} />}
              onClick={async () => {
                await navigator.clipboard.writeText(url);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              }}
            >
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button
              size="sm"
              leadingIcon={<Share2 size={14} />}
              onClick={async () => {
                if (navigator.share) await navigator.share({ url }).catch(() => undefined);
                else {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                }
              }}
            >
              Share link
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center py-10 text-[13.5px] font-semibold text-muted">
          <Loader2 size={18} className="mr-2 animate-spin" aria-hidden />
          Preparing link…
        </div>
      )}
    </Sheet>
  );
}

/** Inline staff list + reliable server-confirmed Add staff sheet for one location. */
export function StaffSection({ branch, embedded = false }: { branch: ShopBranch; embedded?: boolean }) {
  const { shop, source, isGuest } = useShop();
  const { branches } = useShopLocations();
  const live = branches.find((b) => b.id === branch.id) ?? branch;
  const staff = live.staff ?? [];
  const publish = useStaffLink(live);

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState("");
  const [toast, setToast] = useState("");
  const [open, setOpen] = useState<StaffMember | null>(null);
  const [qr, setQr] = useState<StaffMember | null>(null);
  const [now] = useState(() => Date.now());

  async function onAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setAddError("");
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setAddError("Enter the staff member’s name.");
      return;
    }
    const existing = (readLocationStore().branches.find((b) => b.id === live.id)?.staff ?? []);
    if (existing.some((m) => m.name.toLowerCase() === trimmed.toLowerCase())) {
      setAddError(`${trimmed} is already here.`);
      return;
    }

    setSaving(true);
    const res = addStaff(live.id, trimmed);
    if (res.error || !res.member) {
      setSaving(false);
      setAddError(res.error || "Could not add staff.");
      return;
    }

    try {
      // Wait for server confirmation before closing when signed in on Firebase
      await publish(res.member);
      setName("");
      setAdding(false);
      setToast(`Added ${res.member.name}.`);
      window.setTimeout(() => setToast(""), 3500);
    } catch (err) {
      // Roll back local add if server confirmation failed so the user can retry cleanly
      removeStaff(live.id, res.member.id);
      setAddError((err as Error).message || "Could not save staff to server. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={embedded ? "mt-3 border-t border-[#F0EFEC] pt-3" : "mt-4 rounded-[22px] border border-[#E7E5E1] bg-white p-4 shadow-card"}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-muted">
          Staff ({staff.length})
        </span>
        <button
          type="button"
          onClick={() => { setAddError(""); setName(""); setAdding(true); }}
          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-[#FAFAF9] px-2.5 text-[12px] font-bold text-ink ring-1 ring-inset ring-[#E7E5E1] transition-colors hover:bg-[#F5F5F4]"
        >
          <UserPlus size={13} strokeWidth={2.2} aria-hidden />
          Add staff
        </button>
      </div>

      {toast ? (
        <p role="status" className="mt-2 rounded-[10px] bg-[#F0FBF5] px-3 py-1.5 text-[12.5px] font-semibold text-[#047857] ring-1 ring-inset ring-[#BFE8D2]">
          {toast}
        </p>
      ) : null}

      {staff.length > 0 ? (
        <ul className="mt-2.5 flex flex-col gap-2">
          {staff.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 rounded-[14px] bg-[#FAFAF9] px-2.5 py-2 ring-1 ring-inset ring-[#F0EFEC]">
              <button
                type="button"
                onClick={() => setOpen(m)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
              >
                <StaffAvatar name={m.name} photoUrl={m.photoUrl} size={34} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5">
                    <b className="truncate text-[14px] font-bold text-ink">{m.name}</b>
                    {isStaffNew(m, now) ? (
                      <span className="inline-flex flex-none items-center rounded-full bg-[#F0FBF5] px-2 py-0.5 text-[10.5px] font-bold text-[#047857] ring-1 ring-inset ring-[#BFE8D2]">
                        New
                      </span>
                    ) : null}
                  </span>
                  <small className="block truncate text-[11.5px] font-medium text-muted">Tap to manage or view QR</small>
                </span>
              </button>
              <ShareStaffLink branch={live} member={m} compact />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[12.5px] font-medium text-muted">No staff links yet. Add staff so they can run loads on their own phone.</p>
      )}

      {/* Add staff sheet with saving popover */}
      {adding ? (
        <Sheet title="Add staff" subtitle={live.name} onClose={() => { if (!saving) setAdding(false); }}>
          <form onSubmit={(e) => void onAddSubmit(e)} className="relative">
            {saving ? (
              <div
                role="status"
                aria-live="polite"
                className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-[16px] bg-white/90 backdrop-blur-[2px]"
              >
                <Loader2 size={24} className="animate-spin text-ink" aria-hidden />
                <p className="text-[14px] font-bold text-ink">Saving staff…</p>
              </div>
            ) : null}
            <label className="block">
              <span className="text-[13px] font-semibold text-muted">Staff name</span>
              <input
                value={name}
                maxLength={40}
                autoFocus
                disabled={saving}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Liza"
                className="mt-1.5 h-12 w-full rounded-[14px] border border-[#E7E5E1] bg-[#FAFAF9] px-3 text-[16px] font-semibold text-ink outline-none focus:border-ink"
              />
            </label>
            {addError ? <p className="mt-2 text-[13px] font-semibold text-[#B42318]" role="alert">{addError}</p> : null}
            <div className="mt-4 flex gap-2">
              <Button type="button" variant="secondary" className="flex-1" disabled={saving} onClick={() => setAdding(false)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={saving || name.trim().length < 2}>
                {saving ? "Saving…" : "Save staff"}
              </Button>
            </div>
          </form>
        </Sheet>
      ) : null}

      {qr ? <StaffQr branch={live} member={qr} onClose={() => setQr(null)} /> : null}

      {open ? (
        <Sheet title={open.name} subtitle={`Staff · ${live.name}`} onClose={() => setOpen(null)}>
          <div className="flex flex-col gap-2">
            <Button variant="secondary" fullWidth leadingIcon={<QrCode size={16} />} onClick={() => { setQr(open); setOpen(null); }}>
              Show QR &amp; link
            </Button>
            <Button
              variant="secondary"
              fullWidth
              leadingIcon={<RotateCcw size={16} />}
              onClick={async () => {
                const old = open.linkToken;
                const linkToken = resetStaffToken(live.id, open.id);
                try {
                  await publish({ ...open, linkToken }, old);
                  setToast(`New link created for ${open.name}.`);
                } catch (e) {
                  setToast((e as Error).message);
                }
                setOpen(null);
              }}
            >
              Reset link
            </Button>
            <Button
              variant="ghost"
              fullWidth
              className="!text-[#DC2626]"
              leadingIcon={<Trash2 size={16} />}
              onClick={() => {
                if (source.mode === "firebase" && !isGuest) void revokeStaffMember(shop, live.id, open);
                removeStaff(live.id, open.id);
                setToast(`${open.name} was removed. Past orders keep their name.`);
                setOpen(null);
              }}
            >
              Remove staff
            </Button>
          </div>
        </Sheet>
      ) : null}
    </section>
  );
}
