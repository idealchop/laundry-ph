"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BUILD_ID } from "@/lib/app-version";
import { CHECK_INTERVAL_MS, DISMISS_KEY, MIN_CHECK_GAP_MS, buildIdFromHtml, runningBuildId, shouldPromptUpdate } from "@/lib/app-update";

function readDismissed(): string | null {
  try {
    return window.sessionStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

/** Gradient card behind the people cut-out: peach top-left, lavender top-right, white glow, faint halo and arc. */
function HeroBackground() {
  return (
    <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" aria-hidden preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="updBase" x1="0.29" y1="0.05" x2="0.71" y2="0.95">
          <stop offset="0" stopColor="#EAF4FF" />
          <stop offset="0.52" stopColor="#E5EDFF" />
          <stop offset="1" stopColor="#D9F2EE" />
        </linearGradient>
        <radialGradient id="updPeach" cx="0.05" cy="0.08" rx="0.45" ry="0.6">
          <stop offset="0" stopColor="#FFE9CF" stopOpacity={1} />
          <stop offset="1" stopColor="#FFE9CF" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="updLavender" cx="0.95" cy="0.15" rx="0.45" ry="0.65">
          <stop offset="0" stopColor="#E5DDFF" stopOpacity={1} />
          <stop offset="1" stopColor="#E5DDFF" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="updGlow" cx="0.5" cy="0.53" rx="0.48" ry="0.65">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
          <stop offset="0.42" stopColor="#FFFFFF" stopOpacity={0.8} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </radialGradient>
        <clipPath id="updClip">
          <rect x="0" y="0" width="400" height="400" rx="24" ry="24" />
        </clipPath>
      </defs>
      <g clipPath="url(#updClip)">
        <rect width="400" height="400" fill="url(#updBase)" />
        <rect width="400" height="400" fill="url(#updPeach)" />
        <rect width="400" height="400" fill="url(#updLavender)" />
        <rect width="400" height="400" fill="url(#updGlow)" />
        <circle cx="200" cy="305" r="195" fill="#FFFFFF" fillOpacity={0.38} />
        <circle cx="200" cy="305" r="255" fill="none" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={1} />
      </g>
      <rect x="0.5" y="0.5" width="399" height="399" rx="24" ry="24" fill="none" stroke="#DCE5F3" strokeWidth={1} />
    </svg>
  );
}

/**
 * Full-screen "Update Laundry PH" page. Checks on launch, when the tab regains focus and every 3 minutes
 * by fetching "/" (no-store, cache-busted) and comparing its build id with the running one.
 * Never reloads by itself. Silent in dev, offline, or on any error.
 */
export function UpdatePrompt() {
  const [available, setAvailable] = useState<string | null>(null);
  const running = useRef<string | null>(null);
  const lastCheck = useRef(0);
  const inFlight = useRef(false);

  const check = useCallback(async (force = false) => {
    if (process.env.NODE_ENV !== "production" || typeof fetch !== "function") return;
    if (!running.current) running.current = runningBuildId(document, BUILD_ID);
    if (!running.current || inFlight.current) return;
    const now = Date.now();
    if (!force && now - lastCheck.current < MIN_CHECK_GAP_MS) return;
    if (navigator.onLine === false) return;
    inFlight.current = true;
    lastCheck.current = now;
    try {
      const res = await fetch(`/?_=${now}`, { cache: "no-store", credentials: "same-origin", headers: { Accept: "text/html" } });
      if (!res.ok) return;
      const deployed = buildIdFromHtml(await res.text());
      if (!deployed) return;
      if (deployed === running.current) {
        setAvailable(null);
        return;
      }
      setAvailable(shouldPromptUpdate(running.current, deployed, readDismissed()) ? deployed : null);
    } catch {
      // Offline or blocked: stay quiet and try again later.
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const launch = window.setTimeout(() => void check(true), 0);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    const onFocus = () => void check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void check(true);
    }, CHECK_INTERVAL_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
      window.clearTimeout(launch);
    };
  }, [check]);

  if (!available) return null;

  const skip = () => {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, available);
    } catch {
      // Storage blocked: still hide for this view.
    }
    setAvailable(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-page-title"
      data-testid="update-page"
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-white px-6 pt-[max(20px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))]"
    >
      <div className="flex w-full max-w-[420px] flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-2.5 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG brand asset */}
          <img src="/brand/river-mark-black.svg" alt="" aria-hidden width={64} height={34} className="mb-0.5 block h-auto w-16" style={{ filter: "brightness(0) invert(0.067)" }} />
          <h1 id="update-page-title" className="text-[32px] font-bold leading-[38px] tracking-[-0.02em] text-[#111111]">
            Update Laundry PH
          </h1>
          <p className="max-w-[340px] text-[16px] font-medium leading-[23px] text-[#8A8A8E]">
            A newer version is available. Update for the latest fixes, or keep going on this one.
          </p>
        </div>

        <div
          role="img"
          aria-label="Two people using a tablet and a phone"
          data-testid="update-hero"
          className="relative aspect-square overflow-hidden rounded-[24px] bg-[#EAF4FF]"
          style={{ width: "min(100%, 380px, calc(100dvh - 330px))", minWidth: 0 }}
        >
          <HeroBackground />
          {/* eslint-disable-next-line @next/next/no-img-element -- static hero image */}
          <img
            src="/river-partner-people.webp"
            alt=""
            aria-hidden
            className="absolute bottom-0 left-[5%] max-h-[88%] w-[90%] object-contain object-bottom"
          />
        </div>

        <div className="flex w-full items-center gap-3">
          <button
            type="button"
            onClick={skip}
            aria-label="Skip this update"
            data-testid="update-skip"
            className="h-14 flex-none rounded-pill bg-[#F7F7F8] px-[26px] text-[16px] font-bold text-[#111111] shadow-[0_2px_8px_rgba(15,23,42,0.06)] active:opacity-85"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            aria-label="Update now"
            data-testid="update-now"
            className="h-14 flex-1 rounded-pill bg-ink text-[17px] font-bold text-on-ink active:opacity-85"
          >
            Update
          </button>
        </div>
      </div>
    </div>
  );
}
