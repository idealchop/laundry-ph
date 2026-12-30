"use client";

import { SectionHeader, StatCard } from "@river-apps/ui";
import { EmptyQueue } from "../common/EmptyQueue";
import { useLocationSwitching } from "../common/LocationMenu";
import { ShopHeader } from "../common/ShopHeader";
import { RowsSkeleton, Sk, StatsSkeleton } from "../common/Skeleton";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { RiverIcon } from "@/components/common/RiverIcon";
import type { Booking, DaySummary, Shop } from "@/data";
import { money } from "@/lib/format";
import { CompanionCard } from "../companion/CompanionCard";
import { OnlineBookingCard, ONLINE_BOOKING_GRID } from "../bookings/OnlineBookingCard";
import { useBookingActions } from "../bookings/BookingsList";
import { ErrorNote } from "../ui";
import { HomeHeroDesktop, HomeHeroMobile, type LiveWork } from "./HomeHero";

const linkCls = "text-[14px] font-bold underline decoration-grey-300 underline-offset-[3px]";

export interface HomeLayoutProps {
  shop: Shop;
  today: DaySummary;
  /** Shops record walk-ins at the counter (Walk-in button). Partner: 10 a day, Pro unlimited. */
  canWalkIn: boolean;
  /** Bookings shown under "Bookings to accept" (answerable right here). */
  bookings: Booking[];
  bookingsLoading: boolean;
  bookingsError: string | null;
  /** Paid turns accepted bookings into orders; Partner tracks them on the booking. */
  canConvert: boolean;
  /** Online Orders / all bookings: Paid /orders, Partner /partner/orders. */
  onlineHref: string;
  /** Extra subtitle bits after "date · shop" on desktop. */
  subtitleExtra?: ReactNode;
  /** Optional block at the very bottom. */
  footer?: ReactNode;
  /** Loads in progress: turns the hero live (glow, dot, timer). */
  live?: LiveWork;
}

/** Live bookings (new requests first). Desktop shows up to 6 in a 3-column grid. */
function Pickups({ bookings, loading, error, canConvert, moreHref, max = 6 }: {
  bookings: Booking[]; loading: boolean; error: string | null; canConvert: boolean; moreHref: string; max?: number;
}) {
  const actions = useBookingActions();
  const queue = canConvert ? bookings.filter((b) => b.status === "requested") : bookings;
  const shown = queue.slice(0, max);
  const more = queue.length - shown.length;
  if (loading) return <RowsSkeleton rows={2} className="mt-0" />;
  return (
    <div className="flex flex-col gap-3">
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {actions.error ? <ErrorNote onRetry={actions.clearError}>{actions.error}</ErrorNote> : null}
      {shown.length === 0 && !error ? (
        <EmptyQueue icon="basket" title="No bookings to accept" subtitle="River Mobile bookings show up here" />
      ) : null}
      {shown.length ? (
        <div className={ONLINE_BOOKING_GRID}>
          {shown.map((b) => (
            <OnlineBookingCard
              key={b.id}
              booking={b}
              canConvert={canConvert}
              onMove={actions.onMove}
              acceptAsOrder={actions.acceptAsOrder}
            />
          ))}
        </div>
      ) : null}
      {more > 0 ? <Link href={moreHref} className={`${linkCls} self-center py-2`}>See {more} more</Link> : null}
    </div>
  );
}

function Stats({ today, online, className }: { today: DaySummary; online: number; className?: string }) {
  return (
    <div className={`grid grid-cols-3 gap-2.5 lg:gap-5 ${className ?? ""}`}>
      <StatCard className="pb-3" label="Customers" value={String(today.orders)} />
      <StatCard className="pb-3" label="Online" value={String(online)} />
      <StatCard className="pb-3" label="To Claim" value={money(today.unpaidCentavos)} />
    </div>
  );
}

/** Two big tiles under the stats (Manage shops, Services). */
function HubTiles({ className }: { className?: string }) {
  const tiles = [
    { href: "/settings/shops", icon: "shop" as const, title: "Manage shops", sub: "Locations, staff, QR" },
    { href: "/profile/services", icon: "washer" as const, title: "Services", sub: "Prices and supplies" },
  ];
  return (
    <div className={`grid grid-cols-2 gap-3 ${className ?? ""}`}>
      {tiles.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className="relative rounded-[22px] border border-[#E7E5E1] bg-white p-4 shadow-[0_1px_2px_rgba(28,25,23,0.04),0_10px_22px_-14px_rgba(28,25,23,0.10)] transition-transform active:scale-[0.99]"
        >
          <ChevronRight size={16} className="absolute right-3 top-3 text-muted" aria-hidden />
          <RiverIcon name={t.icon} size={40} />
          <b className="mt-2 block text-[16px]">{t.title}</b>
          <small className="block truncate text-[12.5px] font-semibold text-muted">{t.sub}</small>
        </Link>
      ))}
    </div>
  );
}

/** Shared Home layout for Paid and Partner, phone and desktop (no Sales by hour or Today's machines cards). */
export function HomeLayout(p: HomeLayoutProps) {
  const { shop, today, canWalkIn } = p;
  const fresh = p.bookings.filter((b) => b.status === "requested").length;
  const pickupsAside = p.bookingsLoading ? "" : fresh ? `${fresh} new` : p.bookings.length ? `${p.bookings.length} open` : "Live";
  const switching = useLocationSwitching();
  const pickups = (max: number) =>
    switching ? <RowsSkeleton rows={2} className="mt-0" /> : (
      <Pickups bookings={p.bookings} loading={p.bookingsLoading} error={p.bookingsError} canConvert={p.canConvert} moreHref={p.onlineHref} max={max} />
    );

  return (
    <>
      {/* Phone and tablet (below lg). */}
      <div className="mx-auto w-full max-w-[560px] pb-4 lg:hidden">
        <ShopHeader shop={shop} className="px-4 pt-1" />
        {switching ? <Sk className="mx-4 mt-1 h-[150px] rounded-banner" /> : <HomeHeroMobile shop={shop} today={today} showWalkIn={canWalkIn} live={p.live} />}
        {switching ? <StatsSkeleton className="mx-4 mt-3" /> : <Stats today={today} online={fresh} className="mx-4 mt-3" />}
        <CompanionCard className="mx-4 mt-3" />
        <HubTiles className="mx-4 mt-3" />
        <SectionHeader className="px-4 pb-1 pt-4" title="Bookings to accept" aside={pickupsAside} />
        <div className="mx-4">{pickups(6)}</div>
        {p.footer ? <div className="mx-4 mt-3">{p.footer}</div> : null}
      </div>

      {/* Desktop (lg and up). */}
      <div className="mx-auto hidden w-full max-w-[1120px] px-4 pb-6 pt-4 lg:block lg:px-[30px] lg:pt-6">
        <ShopHeader shop={shop} className="px-1" />
        <div className="mt-4">
          {switching ? <Sk className="h-[248px] rounded-banner" /> : <HomeHeroDesktop shop={shop} today={today} showWalkIn={canWalkIn} live={p.live} />}
        </div>
        {switching ? <StatsSkeleton className="mt-5" /> : <Stats today={today} online={fresh} className="mt-5" />}
        <CompanionCard className="mt-5" />
        <HubTiles className="mt-5" />
        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[19px] font-bold tracking-[-0.02em] text-ink">Bookings to accept</h2>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[12px] font-semibold text-[#57534E] ring-1 ring-inset ring-[#ECEBE8]">{pickupsAside}</span>
            </div>
            <Link href={p.onlineHref} className={linkCls}>All bookings</Link>
          </div>
          {pickups(6)}
        </section>
        {p.footer ? <div className="mt-5">{p.footer}</div> : null}
      </div>
    </>
  );
}
