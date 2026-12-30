"use client";

import { useState } from "react";
import { Bike, Check, MapPin, Store, X } from "lucide-react";
import Link from "next/link";
import type { Booking, BookingMove } from "@/data";
import { BOOKING_STATUS_LABEL, bookingCustomerLabel, bookingTitle } from "@/lib/bookings";
import { Button } from "@/components/common/Button";
import { RiverCustomerBadge } from "@/components/common/RiverCustomerBadge";
import { isRiverCustomerOrigin, RIVER_CUSTOMER_CARD_CLASS } from "@/lib/river-customer";

export const ONLINE_BOOKING_GRID = "grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-4";

export interface OnlineBookingCardProps {
  booking: Booking;
  canConvert: boolean;
  onMove: (booking: Booking, to: BookingMove, reason?: string | null) => Promise<boolean>;
  acceptAsOrder?: (booking: Booking) => Promise<boolean>;
}

export function OnlineBookingCard({ booking, canConvert, onMove, acceptAsOrder }: OnlineBookingCardProps) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const isRequested = booking.status === "requested";
  const isPaidOnline = Boolean((booking as { riverPayment?: { status?: string } }).riverPayment?.status === "paid");
  const isPickup = booking.type === "pickup";
  const river = isRiverCustomerOrigin(booking);

  async function handleAccept() {
    setBusy(true);
    setNote("");
    try {
      const ok = canConvert && acceptAsOrder
        ? await acceptAsOrder(booking)
        : await onMove(booking, "accepted");
      if (!ok) setNote("Could not accept right now. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDecline() {
    setBusy(true);
    setNote("");
    try {
      await onMove(booking, "declined", "Shop is at capacity");
    } finally {
      setBusy(false);
    }
  }

  async function handleDone() {
    setBusy(true);
    setNote("");
    try {
      await onMove(booking, "completed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      data-river-app={river ? "true" : undefined}
      className={"flex h-full min-w-0 flex-col justify-between rounded-[22px] border p-4 text-ink transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 " + (river
        ? RIVER_CUSTOMER_CARD_CLASS
        : "border-[#E7E5E1] bg-white shadow-[0_1px_1px_rgba(28,25,23,0.03),0_2px_4px_-1px_rgba(28,25,23,0.04),0_10px_22px_-12px_rgba(28,25,23,0.10)] hover:border-[#D6D3CE]")}
    >
      <div>
        {/* Tags row */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isPaidOnline ? (
            <span className="inline-flex items-center rounded-full bg-[#F0FBF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857] ring-1 ring-inset ring-[#BFE8D2]">
              Paid online
            </span>
          ) : null}
          <span
            className={
              "ml-auto inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold " +
              (isRequested
                ? "bg-ink text-on-ink"
                : booking.status === "completed" || booking.status === "converted"
                  ? "bg-[#F0FBF5] text-[#047857]"
                  : "bg-[#EFF6FF] text-[#1D4ED8]")
            }
          >
            {isRequested ? "New" : BOOKING_STATUS_LABEL[booking.status]}
          </span>
        </div>

        {/* Customer & service */}
        <Link href={`/bookings/view?id=${encodeURIComponent(booking.id)}`} className="mt-3 flex items-center gap-2.5 group">
          {river ? <RiverCustomerBadge size="sm" /> : null}
          <div className="min-w-0 flex-1">
            <b className="block truncate text-[16px] font-bold tracking-[-0.015em] text-ink group-hover:underline">
              {bookingCustomerLabel(booking.customer)}
            </b>
            <p className="mt-0.5 truncate text-[13.5px] font-semibold text-[#57534E]">
              {bookingTitle(booking)}
            </p>
          </div>
        </Link>

        {/* Slot & fulfillment */}
        <div className="mt-2.5 flex flex-col gap-1 text-[12.5px] font-medium text-muted">
          <span className="inline-flex items-center gap-1.5 truncate">
            {isPickup ? <Bike size={13} strokeWidth={2} aria-hidden /> : <Store size={13} strokeWidth={2} aria-hidden />}
            <span className="truncate">{isPickup ? "Pickup" : "Drop-off"} · {booking.slot ? `${booking.slot.date} · ${booking.slot.time}` : "Flexible slot"}</span>
          </span>
          {booking.address ? (
            <span className="inline-flex items-center gap-1.5 truncate">
              <MapPin size={13} strokeWidth={2} aria-hidden />
              <span className="truncate">{booking.address}</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-4 pt-3 border-t border-[#F2F1EE]">
        {isRequested ? (
          <div className="grid grid-cols-2 gap-2">
            <Button
              size="sm"
              variant="secondary"
              className="!h-10 !rounded-[11px]"
              disabled={busy}
              leadingIcon={<X size={14} strokeWidth={2.2} aria-hidden />}
              onClick={() => void handleDecline()}
            >
              Decline
            </Button>
            <Button
              size="sm"
              variant="primary"
              className="!h-10 !rounded-[11px]"
              disabled={busy}
              leadingIcon={<Check size={14} strokeWidth={2.2} aria-hidden />}
              onClick={() => void handleAccept()}
            >
              Accept
            </Button>
          </div>
        ) : (
          <Button
            size="sm"
            fullWidth
            className="!h-10 !rounded-[11px]"
            disabled={busy}
            leadingIcon={<Check size={15} strokeWidth={2.2} aria-hidden />}
            onClick={() => void handleDone()}
          >
            Done
          </Button>
        )}
        {note ? <p role="alert" className="mt-2 text-[12px] font-semibold text-[#B42318]">{note}</p> : null}
      </div>
    </article>
  );
}
