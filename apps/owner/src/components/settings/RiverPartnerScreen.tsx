"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";
import { useShop } from "@/lib/shop";
import { useShopLocations } from "@/lib/shop-locations";
import { useRiverPartner } from "@/lib/river-partner";
import { ShellBack } from "../shell/PageBack";
import { RiverPartnerHero } from "./RiverPartnerHero";
import { ErrorNote } from "../ui";

export function RiverPartnerScreen() {
  const { shop } = useShop();
  const shops = useShopLocations();
  const partner = useRiverPartner();
  const locations = shops.enabled && shops.branches.length > 0
    ? shops.branches
    : [{ id: "home", name: shop.name, area: shop.area || shop.address?.city || "Main shop", address: shop.location?.formattedAddress || "" }];

  return (
    <div className="mx-auto w-full max-w-[402px] px-4 pb-10 pt-4 sm:max-w-[640px] lg:max-w-[960px] lg:px-[30px] lg:pt-6">
      <header className="border-b border-line px-1 pb-4">
        <div className="flex items-start gap-1">
          <ShellBack className="-ml-2 mt-0.5" />
          <div className="min-w-0">
            <h1 className="text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink">River Partner</h1>
            <p className="mt-1 text-[14px] font-medium text-muted">
              Let nearby customers find your laundry shop and book pickups on River Mobile.
            </p>
          </div>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        <RiverPartnerHero name={shop.name} count={locations.length} enabled={partner.enabled} />

        {/* Master toggle card */}
        <section className="flex flex-col justify-between rounded-[22px] border border-[#E7E5E1] bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04),0_12px_24px_-14px_rgba(28,25,23,0.12)]">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-bold tracking-[-0.02em] text-ink">Show on River Mobile</h2>
                <p className="mt-0.5 text-[13.5px] font-medium text-muted">
                  One switch controls all {locations.length} {locations.length === 1 ? "location" : "locations"} you own.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={partner.enabled}
                disabled={partner.saving}
                onClick={() => void partner.toggle(!partner.enabled)}
                className={
                  "relative inline-flex h-8 w-14 flex-none cursor-pointer items-center rounded-full p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink " +
                  (partner.enabled ? "bg-[#059669]" : "bg-[#D6D3CE]")
                }
              >
                <span
                  aria-hidden
                  className={
                    "size-6 rounded-full bg-white shadow transition-transform " +
                    (partner.enabled ? "translate-x-6" : "translate-x-0")
                  }
                />
              </button>
            </div>
            <p className="mt-4 rounded-[14px] bg-[#FAFAF9] px-3.5 py-3 text-[13px] font-medium text-[#57534E] ring-1 ring-inset ring-[#F0EFEC]">
              {partner.enabled
                ? "Your locations are visible on River Mobile. Customers can book pickups and pay online into your E-wallet."
                : "Your locations are hidden from River Mobile. Turn this on anytime to accept online bookings and unlock your E-wallet."}
            </p>
          </div>
          {partner.error ? <ErrorNote className="mt-3">{partner.error}</ErrorNote> : null}
        </section>

        {/* Connected locations list */}
        <section className="rounded-[22px] border border-[#E7E5E1] bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04),0_12px_24px_-14px_rgba(28,25,23,0.12)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-ink">Connected locations</h2>
            <Link href="/settings/shops" className="text-[13px] font-semibold text-ink underline decoration-grey-300 underline-offset-4">
              Manage
            </Link>
          </div>
          <ul className="mt-3 flex flex-col gap-2">
            {locations.map((loc) => (
              <li key={loc.id} className="flex items-center justify-between gap-3 rounded-[14px] bg-[#FAFAF9] px-3.5 py-2.5 ring-1 ring-inset ring-[#F0EFEC]">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex size-8 flex-none items-center justify-center rounded-full bg-white text-ink ring-1 ring-[#E7E5E1]">
                    <MapPin size={14} strokeWidth={2} aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <b className="block truncate text-[14px] font-semibold text-ink">{loc.name}</b>
                    <small className="block truncate text-[12px] font-medium text-muted">{loc.area || loc.address || "Laundry shop"}</small>
                  </span>
                </span>
                <span className={
                  "inline-flex flex-none items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold " +
                  (partner.enabled ? "bg-[#F0FBF5] text-[#047857] ring-1 ring-inset ring-[#BFE8D2]" : "bg-[#ECEAE6] text-[#57534E]")
                }>
                  <span className={"size-1.5 rounded-full " + (partner.enabled ? "bg-[#059669]" : "bg-[#94A3B8]")} aria-hidden />
                  {partner.enabled ? "Live" : "Hidden"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
