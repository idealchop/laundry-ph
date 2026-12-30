"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Check, Copy, Plus, Printer, Share2, X } from "lucide-react";
import { AppLoader } from "@/components/common/AppLoader";
import { bookingUrl } from "@/lib/shop-qr";
import { Input } from "@river-apps/ui";
import { Button } from "@/components/common/Button";
import { reverseGeocodePin } from "@/lib/geocode";
import { HOME_LOCATION_ID, ensureHomeBranch, useShopLocations, type ShopBranch } from "@/lib/shop-locations";
import { StaffSection } from "./StaffSection";
import { useShop } from "@/lib/shop";
import type { ShopLocation } from "@/data";
import { PageBack } from "../shell/PageBack";
import { LocationPicker } from "./LocationPicker";

export function Sheet({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] rounded-[24px] border border-[#E7E5E1] bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-[18px] font-extrabold tracking-[-0.02em] text-ink">{title}</h2>
            {subtitle ? <p className="mt-0.5 truncate text-[13px] font-medium text-muted">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex size-8 flex-none cursor-pointer items-center justify-center rounded-full bg-[#FAFAF9] text-ink hover:bg-[#F0EFEC]"
          >
            <X size={16} strokeWidth={2.2} aria-hidden />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

function BranchQr({ shopId, branchId, name, onOpen }: { shopId: string; branchId: string; name: string; onOpen: () => void }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    const url = bookingUrl(typeof window !== "undefined" ? window.location.origin : "", shopId, branchId === HOME_LOCATION_ID ? undefined : branchId);
    void QRCode.toDataURL(url, { margin: 1, width: 160, color: { dark: "#0A0A0A", light: "#FFFFFF" } }).then((d) => {
      if (live) setSrc(d);
    });
    return () => { live = false; };
  }, [shopId, branchId]);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open booking QR for ${name}`}
      className="flex flex-none cursor-pointer flex-col items-center rounded-[14px] border border-[#ECEBE8] bg-[#FAFAF9] p-2 transition-colors hover:border-[#D6D3CE] hover:bg-white"
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`Booking QR for ${name}`} width={68} height={68} className="size-[68px] rounded-[8px] bg-white" />
      ) : (
        <span className="size-[68px] rounded-[8px] bg-grey-100" />
      )}
      <span className="mt-1 text-[10.5px] font-bold text-ink">Booking QR</span>
    </button>
  );
}

function BookingQrSheet({ shopId, shopName, branch, onClose }: { shopId: string; shopName: string; branch: ShopBranch; onClose: () => void }) {
  const url = bookingUrl(typeof window !== "undefined" ? window.location.origin : "", shopId, branch.id === HOME_LOCATION_ID ? undefined : branch.id);
  const [src, setSrc] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    void QRCode.toDataURL(url, { margin: 2, width: 512, color: { dark: "#0A0A0A", light: "#FFFFFF" } }).then((d) => {
      if (live) setSrc(d);
    });
    return () => { live = false; };
  }, [url]);

  return (
    <Sheet title={branch.name} subtitle={`Booking QR · ${shopName}`} onClose={onClose}>
      <div className="flex flex-col items-center gap-3.5">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`Booking QR for ${branch.name}`} width={240} height={240} className="size-[240px] rounded-[18px] border border-[#E7E5E1] bg-white p-2" />
        ) : (
          <div className="size-[240px] rounded-[18px] bg-grey-100" />
        )}
        <p className="text-center text-[13px] font-medium text-muted">
          Customers scan this QR at your counter or flyer to book a pickup or drop-off.
        </p>
        <div className="grid w-full grid-cols-3 gap-2">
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
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<Printer size={14} />}
            onClick={() => window.print()}
          >
            Print
          </Button>
          <Button
            size="sm"
            leadingIcon={<Share2 size={14} />}
            onClick={async () => {
              if (navigator.share) await navigator.share({ title: `${shopName} · ${branch.name}`, url }).catch(() => undefined);
              else {
                await navigator.clipboard.writeText(url);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              }
            }}
          >
            Share
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

/** Manage locations: white 22px location cards with Main tag, tappable Booking QR, inline staff list, and Add shop sheet. */
export function ShopsScreen() {
  const { shop } = useShop();
  const { enabled, ready, branches, enable, disable, addBranch } = useShopLocations();
  const [name, setName] = useState("");
  const [pin, setPin] = useState<ShopLocation | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [qrBranch, setQrBranch] = useState<ShopBranch | null>(null);
  const [confirmMulti, setConfirmMulti] = useState<"on" | "off" | null>(null);

  async function onAdd() {
    setError("");
    if (!pin) { setError("Drop a pin so this shop has an address."); return; }
    setBusy(true);
    try {
      const geo = await reverseGeocodePin(pin.lat, pin.lng);
      const address = geo?.formatted || pin.formattedAddress;
      const area = geo?.area || address;
      const result = addBranch(shop.name, { name, address, area, location: { ...pin, formattedAddress: address } });
      if (result.error || !result.branch) { setError(result.error || "Couldn’t add that shop."); return; }
      setName(""); setPin(null); setAdding(false);
      setNote(`${result.branch.name} is ready. Add staff or open its Booking QR below.`);
    } catch {
      setError("Couldn’t look up that pin. Try again.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (ready && !branches.some((b) => b.id === HOME_LOCATION_ID)) ensureHomeBranch(shop);
  }, [ready, branches, shop]);

  const shown = enabled ? branches : branches.filter((b) => b.id === HOME_LOCATION_ID);

  if (!ready) return <AppLoader />;

  return (
    <div className="mx-auto w-full max-w-[402px] px-4 pb-10 pt-4 sm:max-w-[640px] lg:max-w-[820px] lg:px-[30px] lg:pt-6">
      <header className="border-b border-line px-1 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-1">
            <PageBack fallback="/settings" className="-ml-2 mt-0.5" />
            <div>
              <h1 className="text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink">Manage locations</h1>
              <p className="mt-1 text-[14px] font-medium text-muted">
                {enabled ? "Each location has its own machines, staff and booking QR." : "Turn on multiple shops when you run more than one branch."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConfirmMulti(enabled ? "off" : "on")}
            className="mt-1 flex-none cursor-pointer rounded-full border border-[#E7E5E1] bg-white px-3 py-1.5 text-[12px] font-bold text-ink shadow-xs hover:bg-[#FAFAF9]"
          >
            {enabled ? "Multi-shop: On" : "Multi-shop: Off"}
          </button>
        </div>
      </header>

      {note ? (
        <p className="mt-4 rounded-[14px] bg-[#F0FBF5] px-4 py-3 text-[13.5px] font-semibold text-[#047857] ring-1 ring-inset ring-[#BFE8D2]" role="status">
          {note}
        </p>
      ) : null}
      {error && !adding ? <p className="mt-3 text-[13.5px] font-semibold text-[#B42318]">{error}</p> : null}

      <ul className="mt-5 flex flex-col gap-4">
        {shown.map((branch) => {
          const isMain = branch.id === HOME_LOCATION_ID;
          return (
            <li
              key={branch.id}
              className="rounded-[22px] border border-[#E7E5E1] bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.04),0_12px_24px_-14px_rgba(28,25,23,0.10)] sm:p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="truncate text-[18px] font-extrabold tracking-[-0.02em] text-ink">{branch.name}</b>
                    {isMain ? (
                      <span className="inline-flex items-center rounded-full bg-[#F0FBF5] px-2.5 py-0.5 text-[11px] font-bold text-[#047857] ring-1 ring-inset ring-[#BFE8D2]">
                        Main
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[13px] font-medium text-muted">
                    {branch.address || branch.area || shop.area || "Laundry shop"}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Link
                      href={isMain ? "/profile/edit" : `/settings/shops/edit?id=${encodeURIComponent(branch.id)}`}
                      className="inline-flex h-8 items-center rounded-full border border-[#E7E5E1] bg-white px-3 text-[12.5px] font-bold text-ink hover:bg-[#FAFAF9]"
                    >
                      Edit shop
                    </Link>
                  </div>
                </div>
                <BranchQr shopId={shop.id} branchId={branch.id} name={branch.name} onOpen={() => setQrBranch(branch)} />
              </div>

              <StaffSection branch={branch} embedded />
            </li>
          );
        })}
      </ul>

      {enabled ? (
        <button
          type="button"
          onClick={() => { setError(""); setAdding(true); }}
          className="mt-4 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[18px] border border-dashed border-[#D4D4D8] bg-white/70 text-[14px] font-bold text-ink transition-colors hover:border-ink hover:bg-white"
        >
          <Plus size={16} strokeWidth={2.2} aria-hidden />
          Add another shop
        </button>
      ) : null}

      {qrBranch ? (
        <BookingQrSheet shopId={shop.id} shopName={shop.name} branch={qrBranch} onClose={() => setQrBranch(null)} />
      ) : null}

      {adding ? (
        <Sheet title="Add another shop" subtitle="Drop a pin for your new branch" onClose={() => setAdding(false)}>
          <div className="flex flex-col gap-3">
            <Input label="Branch name" placeholder="e.g. Kapitolyo" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            <LocationPicker value={pin} onChange={setPin} />
            {error ? <p className="text-[13px] font-semibold text-[#B42318]" role="alert">{error}</p> : null}
            <Button fullWidth disabled={busy || !name.trim()} onClick={() => void onAdd()}>
              {busy ? "Adding…" : "Add shop"}
            </Button>
          </div>
        </Sheet>
      ) : null}
      {confirmMulti ? (
        <Sheet
          title={confirmMulti === "on" ? "Turn on multiple shops?" : "Turn off multiple shops?"}
          onClose={() => setConfirmMulti(null)}
        >
          <p className="text-[13.5px] font-medium text-muted">
            {confirmMulti === "on"
              ? "Each branch gets its own Machines board, staff links, and booking QR."
              : "You’ll view your main shop only. Extra branches stay saved if you turn it back on later."}
          </p>
          <div className="mt-4 flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setConfirmMulti(null)}>Cancel</Button>
            <Button
              className="flex-1"
              onClick={() => {
                if (confirmMulti === "on") enable(shop);
                else disable();
                setConfirmMulti(null);
              }}
            >
              {confirmMulti === "on" ? "Turn on" : "Turn off"}
            </Button>
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
