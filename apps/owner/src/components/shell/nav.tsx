import { RiverIcon } from "@/components/common/RiverIcon";
import type { IconName } from "@river-apps/icons";
import type { NavItem } from "@river-apps/ui";

/** Paid desktop sidebar: Home, Machines, Settings. */
export const PAID_NAV: NavItem[] = [
  { key: "home", label: "Home", href: "/home", icon: <RiverIcon name="home" size={24} /> },
  { key: "orders", label: "Machines", href: "/orders", icon: <RiverIcon name="washer" size={24} /> },
  { key: "settings", label: "Settings", href: "/settings", icon: <RiverIcon name="settings" size={24} /> },
];

/** Paid mobile tabs (3): Home, Machines, Settings. */
export const PAID_TABS: NavItem[] = [
  { key: "home", label: "Home", href: "/home", icon: <RiverIcon name="home" size={30} /> },
  { key: "orders", label: "Machines", href: "/orders", icon: <RiverIcon name="washer" size={30} /> },
  { key: "settings", label: "Settings", href: "/settings", icon: <RiverIcon name="settings" size={30} /> },
];

/** 3D icon names for the custom OwnerTabBar (empty so every tab uses its Laundry 3D RiverIcon). */
export const PAID_TAB_ICONS: Partial<Record<string, IconName>> = {};

/** Partner tier mirrors Paid: Home, Orders, Settings. */
export const PARTNER_NAV: NavItem[] = [
  { key: "home", label: "Home", href: "/partner", icon: <RiverIcon name="home" size={24} /> },
  { key: "orders", label: "Orders", href: "/partner/orders", icon: <RiverIcon name="washer" size={24} /> },
  { key: "settings", label: "Settings", href: "/settings", icon: <RiverIcon name="settings" size={24} /> },
];

export const PARTNER_TABS: NavItem[] = [
  { key: "home", label: "Home", href: "/partner", icon: <RiverIcon name="home" size={30} /> },
  { key: "orders", label: "Orders", href: "/partner/orders", icon: <RiverIcon name="washer" size={30} /> },
  { key: "settings", label: "Settings", href: "/settings", icon: <RiverIcon name="settings" size={30} /> },
];

/** Pick the nav item whose href is the longest prefix of the path ("/" only matches exactly). */
export function activeKeyFor(items: NavItem[], pathname: string): string | undefined {
  let best: NavItem | undefined;
  for (const it of items) {
    const href = it.href ?? "";
    const hit =
      href === "/" || href === "/home"
        ? pathname === href || (href === "/home" && pathname === "/")
        : pathname === href || pathname.startsWith(`${href}/`);
    if (hit && (!best || href.length > (best.href ?? "").length)) best = it;
  }
  return best?.key;
}
