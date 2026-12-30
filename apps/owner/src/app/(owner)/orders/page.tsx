import { Suspense } from "react";
import { MachinesBoard } from "@/components/orders/MachinesBoard";
import { ListSkeleton } from "@/components/common/Skeleton";

export const metadata = { title: "Machines" };

export default function OrdersPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <MachinesBoard />
    </Suspense>
  );
}
