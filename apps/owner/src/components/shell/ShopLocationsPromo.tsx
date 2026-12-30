import { Button } from "@/components/common/Button";
import { RiverIcon } from "@/components/common/RiverIcon";

/** Sidebar bottom card: Shop locations -> Manage locations. */
export function ShopLocationsPromo({ className = "" }: { className?: string }) {
  return (
    <div className={`relative rounded-[22px] border border-[#E7E5E1] bg-white px-4 pb-4 pt-4 shadow-[0_1px_2px_rgba(28,25,23,0.04),0_8px_20px_-14px_rgba(28,25,23,0.12)] ${className}`}>
      <div className="mb-2.5 flex items-center gap-2.5">
        <RiverIcon name="shop" size={36} />
        <div className="min-w-0">
          <b className="block truncate text-[14.5px] leading-tight text-ink">Shop locations</b>
          <small className="mt-0.5 block truncate text-[12px] font-medium text-muted">Branches, staff &amp; QR</small>
        </div>
      </div>
      <Button size="sm" fullWidth variant="secondary" href="/settings/shops">Manage locations</Button>
    </div>
  );
}
