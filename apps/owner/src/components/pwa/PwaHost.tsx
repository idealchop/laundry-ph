"use client";
import { BUILD_ID } from "@/lib/app-version";
/**
 * Registers the service worker and shows the full-screen "Update Laundry PH" page (<UpdatePrompt />) when a newer deploy is live (Jimboy, 2026-10-20).
 * A new version is found by fetching "/" and comparing build ids: on launch, when the tab comes back and every 3 minutes. Nothing reloads by itself: the page only reloads after the person taps Update, so a
 * half-filled form is never lost.
 */
import { CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";
import { isStandalone, listenForInstall } from "@/lib/pwa";
import { UpdatePrompt } from "@/components/pwa/UpdatePrompt";

const BUILD = BUILD_ID;

const ownVersion = (w: ServiceWorker | null | undefined) => !!w && new URL(w.scriptURL).searchParams.get("v") === BUILD;

export function PwaHost() {
  useEffect(() => {
    listenForInstall();
    if (process.env.NODE_ENV !== "production") return;
    const watch = (w: ServiceWorker | null) => {
      if (!w) return;
      const settle = () => {
        if (w.state !== "installed") return;
        // The worker for the code already on screen just takes over quietly; a newer one waits for Update.
        if (ownVersion(w)) w.postMessage("SKIP_WAITING");
        /* a newer worker: <UpdatePrompt /> shows the page from its build-id check */
      };
      settle();
      w.addEventListener("statechange", settle);
    };
    // A new worker took over. Reload right at launch, before anything was typed;
    // later in a session <UpdatePrompt /> asks first. Guarded so it reloads at most once a minute.
    // First visit: the first worker claiming the page is not an update, so no reload then.
    const hadController = !!navigator.serviceWorker?.controller;
    const onController = () => {
      if (!hadController) return;
      const atLaunch = performance.now() < 15_000;
      if (!atLaunch) return; // <UpdatePrompt /> offers the update
      try { const k = "lp.swReload", last = Number(sessionStorage.getItem(k)) || 0; if (Date.now() - last < 60_000) return; sessionStorage.setItem(k, String(Date.now())); } catch { /* storage blocked */ }
      window.location.reload();
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", onController);
      navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(BUILD)}`, { scope: "/", updateViaCache: "none" }).then((r) => {
        watch(r.waiting);
        watch(r.installing);
        r.addEventListener("updatefound", () => watch(r.installing));
      }).catch(() => {});
    }
    return () => {
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("controllerchange", onController);
    };
  }, []);

  return (
    <>
      <UpdatePrompt />
      <InstalledWelcome />
    </>
  );
}

/** First launch from the home screen: "Installed! Welcome" once per device. */
export function InstalledWelcome() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        if (isStandalone() && !localStorage.getItem("laundry.pwa-welcomed")) { localStorage.setItem("laundry.pwa-welcomed", "1"); setShow(true); }
      } catch { /* private mode */ }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => { if (!show) return; const t = window.setTimeout(() => setShow(false), 4000); return () => window.clearTimeout(t); }, [show]);
  if (!show) return null;
  return (
    <button type="button" onClick={() => setShow(false)} role="status" className="fixed inset-x-0 bottom-[max(90px,calc(env(safe-area-inset-bottom)+80px))] z-[90] mx-auto flex w-fit items-center gap-2 rounded-pill bg-ink px-4 py-2.5 text-[14px] font-bold text-on-ink shadow-card">
      <CheckCircle2 size={17} aria-hidden /> Installed! Welcome
    </button>
  );
}
