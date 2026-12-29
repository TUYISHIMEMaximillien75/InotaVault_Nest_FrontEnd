import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { trackSiteVisit } from "../api/analytics.api";

function getOrCreateStorageId(storage: Storage, key: string): string {
  try {
    const existing = storage.getItem(key);
    if (existing) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "")
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    storage.setItem(key, generated);
    return generated;
  } catch {
    return "";
  }
}

export default function VisitorTracker() {
  const location = useLocation();
  const lastTrackedRef = useRef<{ path: string; at: number } | null>(null);

  useEffect(() => {
    const path = `${location.pathname}${location.search}`;
    const now = Date.now();
    const last = lastTrackedRef.current;

    // Deduplicate identical consecutive route hits within 10s (handles React StrictMode)
    if (last && last.path === path && now - last.at < 10_000) {
      return;
    }
    lastTrackedRef.current = { path, at: now };

    const visitorId = getOrCreateStorageId(window.localStorage, "iv_vid");
    const sessionId = getOrCreateStorageId(window.sessionStorage, "iv_sid");

    trackSiteVisit({
      path,
      referrer: document.referrer || undefined,
      visitorId: visitorId || undefined,
      sessionId: sessionId || undefined,
    });
  }, [location.pathname, location.search]);

  return null;
}
