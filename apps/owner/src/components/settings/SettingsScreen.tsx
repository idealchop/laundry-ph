"use client";

import { RiverIcon, type RiverIconName } from "@/components/common/RiverIcon";
import { ChevronRight, LogOut, Pencil, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar, ListItem, Topbar, cn } from "@river-apps/ui";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { AppVersion } from "@/components/common/AppVersion";
import type { Shop } from "@/data";
import { useAuthGate } from "@/components/auth/AuthGateProvider";
import { locationCount, locationCountLabel } from "@/lib/format";
import { useShopMark } from "@/lib/shop-mark";
import { ALL_LOCATIONS, useShopLocations } from "@/lib/shop-locations";
import { signOut } from "@/lib/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { useShop } from "@/lib/shop";
import { PAID_PER_MO } from "@/lib/plans";
import { useInstallHidden } from "@/lib/pwa";
import { useRiverPartner } from "@/lib/river-partner";
import { SampleNote } from "../SampleNote";
import { ShellBack } from "../shell/PageBack";
import { EWalletCard } from "./EWalletCard";

function locationLine(shop: Shop): string | null {
  return (
    shop.location?.formattedAddress?.split(",")[0]?.trim() ||
    shop.address?.line1?.trim() ||
    shop.area?.trim() ||
    null
  );
}

function shopBio(shop: Shop): string {
  const area = shop.area?.trim() || "your neighbourhood";
  if (shop.tier === "paid") {
    return `Walk-in laundry in ${area}. Counter POS, machines and River Mobile pickups.`;
  }
  return `Laundry shop in ${area}. River Mobile bookings and shop listing.`;
}

export function SettingsScreen({ title = "Settings" }: { title?: string } = {}) {
  const { shop, isGuest } = useShop();
  const { openAuthCta, isAuthenticated } = useAuthGate();
  const partner = useRiverPartner();
  const installed = useInstallHidden();
  const photo = shop.photoUrls?.[0];
  const shops = useShopLocations();
  const mark = useShopMark(shop.id, Math.max(1, locationCount(shop.area, Boolean(shop.location))));
  const place = shops.viewingAll
    ? "All locations"
    : shops.enabled && shops.branch
      ? (shops.branch.area || shops.branch.name)
      : locationLine(shop);
  const locations = shops.enabled ? Math.max(1, shops.branches.length) : mark.locations;
  const bio = shop.about?.trim() || shopBio(shop);
  const signedIn = isAuthenticated && !isGuest;

  // Review & Feedback sheet state (shown when installed)
  const [fbOpen, setFbOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [fbBusy, setFbBusy] = useState(false);
  const [fbMsg, setFbMsg] = useState<string | null>(null);

  async function sendFeedback() {
    setFbBusy(true);
    setFbMsg(null);
    try {
      const tok = (await getFirebaseAuth()?.currentUser?.getIdToken().catch(() => null)) ?? null;
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
        },
        body: JSON.stringify({ rating, comment: comment.trim() }),
      }).catch(() => null);
      if (res?.ok) {
        setFbMsg("Thanks for your feedback!");
        setComment("");
      } else {
        const j = res ? (await res.json().catch(() => ({}))) as { error?: string } : {};
        setFbMsg(j.error || "Saved locally. Sign in to send feedback.");
      }
    } finally {
      setFbBusy(false);
    }
  }

  const setupLinks: { href: string; river: RiverIconName; title: string; subtitle: string; badge?: string }[] = [
    { href: "/profile/services", river: "washer", title: "Services", subtitle: "Prices, supplies and add-ons" },
    { href: "/settings/billing", river: "wallet", title: "Plan & billing", subtitle: `Partner · Pro ${PAID_PER_MO} per location` },
    {
      href: "/settings/river-partner",
      river: "booking",
      title: "River Partner",
      subtitle: partner.enabled ? "Connected to River Mobile" : "Get online bookings from River Mobile",
      badge: partner.enabled ? "On" : "Off",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[560px] px-4 pb-8 pt-4 lg:max-w-[920px] lg:px-[30px] lg:pt-6">
      <Topbar
        className="px-1"
        leading={<ShellBack />}
        title={title}
        subtitle={<>Your shop on Laundry.ph <SampleNote className="ml-1 align-middle" /></>}
      />

      {/* Shop summary card */}
      <section className="mt-4 rounded-[22px] border border-[#E7E5E1] bg-white px-4 py-4 shadow-[0_1px_2px_rgba(28,25,23,0.04),0_12px_24px_-14px_rgba(28,25,23,0.12)]">
        <div className="flex items-center gap-3.5">
          {mark.logoUrl || photo ? (
            <Avatar name={shop.name} src={mark.logoUrl || photo} size={60} decorative={false} />
          ) : (
            <span className="flex size-[60px] flex-none items-center justify-center rounded-[18px] bg-[#FAFAF9] ring-1 ring-inset ring-[#ECEBE8]">
              <RiverIcon name="shop" size={44} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <b className="truncate text-[18px] font-extrabold tracking-[-0.02em] text-ink">{shop.name}</b>
              <Link
                href="/profile/edit"
                aria-label="Edit shop"
                className="inline-flex size-9 flex-none items-center justify-center rounded-full border border-[#E7E5E1] bg-white text-ink hover:bg-[#FAFAF9]"
              >
                <Pencil size={15} strokeWidth={2} aria-hidden />
              </Link>
            </div>
            <p className="mt-0.5 truncate text-[13px] font-semibold text-muted">
              {locationCountLabel(locations)}{place ? ` · ${place}` : ""}
            </p>
          </div>
        </div>
        <p className="mt-3 text-[13.5px] font-medium leading-relaxed text-[#57534E]">{bio}</p>
      </section>

      {/* Location + E-wallet side by side on desktop (E-wallet only when River Partner is ON) */}
      <div className={cn("mt-4 grid grid-cols-1 gap-4", partner.enabled ? "lg:grid-cols-2 lg:gap-5" : "")}>
        <LocationCard shops={shops} />
        {partner.enabled ? <EWalletCard /> : null}
      </div>

      {/* Setup: exact 4 rows matching Mybarberph */}
      <section className="mt-4 rounded-[22px] border border-[#E7E5E1] bg-white px-2 py-2 shadow-[0_1px_2px_rgba(28,25,23,0.04),0_12px_24px_-14px_rgba(28,25,23,0.12)]">
        <b className="block px-3 pt-2.5 pb-1 text-[16px] font-bold tracking-[-0.015em] text-ink">Setup</b>
        <ul className="divide-y divide-[#F2F1EE]">
          {setupLinks.map((it) => (
            <li key={it.href}>
              <Link href={it.href} className="block rounded-[14px] transition-colors hover:bg-[#FAFAF9] focus-visible:outline-2 focus-visible:outline-ink">
                <ListItem
                  leading={<RiverIcon name={it.river} size={36} />}
                  title={it.title}
                  subtitle={it.subtitle}
                  trailing={
                    <span className="flex items-center gap-2">
                      {it.badge ? (
                        <span
                          className={
                            "rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold " +
                            (it.badge === "On"
                              ? "bg-[#F0FBF5] text-[#047857] ring-1 ring-inset ring-[#BFE8D2]"
                              : "bg-[#F3F4F6] text-[#57534E]")
                          }
                        >
                          {it.badge}
                        </span>
                      ) : null}
                      <ChevronRight size={20} strokeWidth={1.75} className="text-subtle" />
                    </span>
                  }
                />
              </Link>
            </li>
          ))}
          <li>
            {installed ? (
              <button
                type="button"
                onClick={() => { setFbMsg(null); setFbOpen(true); }}
                className="block w-full rounded-[14px] text-left transition-colors hover:bg-[#FAFAF9] focus-visible:outline-2 focus-visible:outline-ink"
              >
                <ListItem
                  leading={<RiverIcon name="install" size={36} />}
                  title="Review & Feedback"
                  subtitle="Rate Laundry.ph or share a suggestion"
                  trailing={<ChevronRight size={20} strokeWidth={1.75} className="text-subtle" />}
                />
              </button>
            ) : (
              <Link href="/settings/install" className="block rounded-[14px] transition-colors hover:bg-[#FAFAF9] focus-visible:outline-2 focus-visible:outline-ink">
                <ListItem
                  leading={<RiverIcon name="install" size={36} />}
                  title="Install app"
                  subtitle="Open Laundry.ph from your home screen"
                  trailing={<ChevronRight size={20} strokeWidth={1.75} className="text-subtle" />}
                />
              </Link>
            )}
          </li>
        </ul>
      </section>

      {/* Sign out / Log in */}
      <div className="mt-4">
        {signedIn ? (
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex min-h-14 w-full items-center gap-3 rounded-[22px] border border-[#E7E5E1] bg-white px-4 py-3 text-left shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-colors hover:bg-[#FAFAF9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <span className="inline-flex size-10 items-center justify-center rounded-[12px] bg-[#FEF2F2] text-[#DC2626]">
              <LogOut size={18} strokeWidth={1.9} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-[15px] font-bold text-ink">Sign out</b>
              <small className="block text-[12.5px] font-medium text-muted">Switch account or sign back in anytime</small>
            </span>
          </button>
        ) : (
          <Button fullWidth onClick={() => openAuthCta("Sign in to sync your laundry shop across devices.")}>
            Sign in or create account
          </Button>
        )}
      </div>

      <AppVersion className="mt-4" />

      {/* Review & Feedback bottom sheet */}
      {fbOpen ? (
      <BottomSheet onClose={() => setFbOpen(false)} title="Review & Feedback">
        <div className="flex flex-col gap-3.5">
          <div className="flex items-center justify-center gap-2 py-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`Rate ${n} star${n > 1 ? "s" : ""}`}
                onClick={() => setRating(n)}
                className="p-1 text-ink transition-transform active:scale-90"
              >
                <Star size={30} strokeWidth={1.75} className={n <= rating ? "fill-[#059669] text-[#059669]" : "text-[#D6D3CE]"} />
              </button>
            ))}
          </div>
          <label className="block">
            <span className="text-[13px] font-semibold text-muted">Tell us what’s working or what to improve</span>
            <textarea
              rows={3}
              maxLength={400}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share a quick note…"
              className="mt-1.5 w-full rounded-[14px] border border-[#E7E5E1] bg-[#FAFAF9] px-3 py-2.5 text-[14.5px] font-medium text-ink outline-none focus:border-ink"
            />
          </label>
          {fbMsg ? <p role="status" className="text-[13px] font-semibold text-[#047857]">{fbMsg}</p> : null}
          <Button fullWidth disabled={fbBusy} onClick={() => void sendFeedback()}>
            {fbBusy ? "Sending…" : "Send feedback"}
          </Button>
        </div>
      </BottomSheet>
      ) : null}
    </div>
  );
}

function LocationCard({ shops }: { shops: ReturnType<typeof useShopLocations> }) {
  const choices = [
    ...shops.branches.map((branch) => ({ id: branch.id, name: branch.name, detail: branch.area || branch.address || "This shop" })),
    { id: ALL_LOCATIONS, name: "All locations", detail: "Every shop on one screen" },
  ];
  return (
    <section className="flex h-full min-w-0 flex-col rounded-[22px] border border-[#E7E5E1] bg-white px-4 py-4 shadow-[0_1px_2px_rgba(28,25,23,0.04),0_12px_24px_-14px_rgba(28,25,23,0.12)]">
      <p className="text-[13px] font-semibold text-muted">Location</p>
      {shops.enabled ? (
        <ul className="mt-3 flex flex-1 flex-col gap-2">
          {choices.map((item) => {
            const open = item.id === ALL_LOCATIONS ? shops.viewingAll : !shops.viewingAll && shops.viewId === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => shops.setView(item.id)}
                  aria-pressed={open}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2 text-left transition-colors",
                    open ? "bg-ink text-white" : "bg-[#FAFAF9] hover:bg-[#F5F5F4]",
                  )}
                >
                  <span className="min-w-0">
                    <b className="block truncate text-[14.5px]">{item.name}</b>
                    <small className={cn("block truncate text-[12px] font-semibold", open ? "text-white/70" : "text-muted")}>{item.detail}</small>
                  </span>
                  <span className={cn("flex-none text-[12px] font-bold", open ? "text-white" : "text-muted")}>{open ? "Open" : "Use"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 flex-1 text-[14.5px] font-semibold text-ink">One shop. Turn on multiple shops in Manage locations.</p>
      )}
      <Button className="mt-4" href="/settings/shops" size="md" fullWidth variant="secondary">Manage locations</Button>
    </section>
  );
}
