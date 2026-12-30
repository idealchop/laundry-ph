"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { isPaidOnlyPath, hasProFeatures } from "@/lib/plans";
import { useShop } from "@/lib/shop";
import { UpgradeWall } from "./UpgradeWall";

/**
 * Partner shops stay on Partner routes. Visiting a Paid-only path shows the upgrade wall
 * (and soft-redirects /home -> /partner so sign-in lands correctly).
 */
export function PlanGate({ children }: { children: ReactNode }) {
  const { shop } = useShop();
  const pathname = usePathname() || "/";
  const router = useRouter();
  const partner = !hasProFeatures(shop.tier);
  const blocked = partner && isPaidOnlyPath(pathname);

  useEffect(() => {
    if (partner && (pathname === "/home" || pathname === "/")) {
      router.replace("/partner");
    }
  }, [partner, pathname, router]);

  if (blocked) {
    if (pathname === "/home" || pathname === "/") return null;
    const feature =
      pathname.startsWith("/orders")
        ? "Machines & POS"
        : pathname.startsWith("/sales")
          ? "Sales"
          : pathname.startsWith("/history")
            ? "History"
            : pathname.startsWith("/profile")
              ? "Settings"
              : pathname.startsWith("/more")
                ? "More menu"
                : undefined;
    return <UpgradeWall feature={feature} />;
  }
  return <>{children}</>;
}
