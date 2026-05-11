"use client";

import { useEffect } from "react";

/**
 * Registers the service worker so the app can be installed as a PWA
 * (Chrome / Edge / Android; iOS uses “Add to Home Screen” with the manifest link).
 */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      /* ignore — e.g. blocked devtools, unsupported origin */
    });
  }, []);

  return null;
}
