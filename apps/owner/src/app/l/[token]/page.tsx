import type { Metadata } from "next";
import { LocationLinkScreen } from "@/components/locations/LocationLinkScreen";

export const metadata: Metadata = { title: "Staff view · Laundry.ph", robots: { index: false, follow: false } };

function sanitizeToken(raw: string): string {
  const firstWord = decodeURIComponent(raw || "").trim().split(/\s+/)[0] ?? "";
  return firstWord.replace(/[^A-Za-z0-9_-]+$/g, "").replace(/^[^A-Za-z0-9_-]+/g, "") || raw;
}

/** Private dedicated staff screen opened from /l/[token]. No owner account required. */
export default async function LocationLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <LocationLinkScreen token={sanitizeToken(token)} />;
}
