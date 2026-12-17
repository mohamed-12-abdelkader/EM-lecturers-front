/**
 * usePWAInstall — reusable hook for Progressive Web App install flows.
 *
 * Shows the install CTA only when the app is NOT already installed / running standalone.
 * Native prompt is used when available; otherwise a guide modal is shown (iOS A2HS).
 */

import { useCallback, useEffect, useState } from "react";
import { getTenantSubdomain } from "../../utils/tenantHost";
import { isTenantPwaInstallPromptDisabled } from "../../utils/tenantPwaManifest";

const INSTALLED_KEY = "pwa_app_installed";

function readInstalledFlag() {
  try {
    return localStorage.getItem(INSTALLED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeInstalledFlag() {
  try {
    localStorage.setItem(INSTALLED_KEY, "1");
  } catch {
    // ignore
  }
}

/** True when the app is already running as an installed PWA */
export function isRunningStandalone() {
  if (typeof window === "undefined") return false;
  const displayStandalone = window.matchMedia?.(
    "(display-mode: standalone)",
  )?.matches;
  const displayMinimal = window.matchMedia?.(
    "(display-mode: minimal-ui)",
  )?.matches;
  const iosStandalone = window.navigator?.standalone === true;
  const twa = document.referrer?.startsWith("android-app://");
  return Boolean(displayStandalone || displayMinimal || iosStandalone || twa);
}

/** Chromium: هل التطبيق مثبت فعلياً حتى لو الصفحة مفتوحة من المتصفح؟ */
export async function hasInstalledRelatedPwa() {
  if (typeof navigator === "undefined") return false;
  if (typeof navigator.getInstalledRelatedApps !== "function") return false;
  try {
    const apps = await navigator.getInstalledRelatedApps();
    return Array.isArray(apps) && apps.length > 0;
  } catch {
    return false;
  }
}

/** iPhone / iPad (including iPadOS desktop UA) */
export function isIosDevice() {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  const iOS = /iPhone|iPad|iPod/i.test(ua);
  const iPadOs =
    navigator.platform === "MacIntel" && Number(navigator.maxTouchPoints) > 1;
  return iOS || iPadOs;
}

/** Safari on iOS (Add to Home Screen works reliably here) */
export function isIosSafari() {
  if (!isIosDevice()) return false;
  const ua = navigator.userAgent || "";
  const isWebkit = /WebKit/i.test(ua);
  const isOtherBrowser = /CriOS|FxiOS|OPiOS|EdgiOS/i.test(ua);
  return isWebkit && !isOtherBrowser;
}

/**
 * Ensure the site service worker is registered (required for installability).
 */
export async function ensurePwaServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  // في التطوير لا يوجد SW حقيقي — /sw.js يقدّم منظّف الكاش فقط
  if (import.meta.env.DEV) return null;
  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });
    await navigator.serviceWorker.ready;
    return registration;
  } catch {
    return null;
  }
}

export default function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === "undefined") return false;
    return isRunningStandalone() || readInstalledFlag();
  });
  const [isIos, setIsIos] = useState(false);
  const [isSafari, setIsSafari] = useState(false);
  const [canInstallNative, setCanInstallNative] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const markInstalled = () => {
      if (cancelled) return;
      setIsInstalled(true);
      setDeferredPrompt(null);
      setCanInstallNative(false);
      writeInstalledFlag();
    };

    const ios = isIosDevice();
    setIsIos(ios);
    setIsSafari(isIosSafari());

    if (isRunningStandalone()) {
      markInstalled();
      setIsReady(true);
      return () => {
        cancelled = true;
      };
    }

    // لو سبق التثبيت (appinstalled) — متظهرش الموديل تاني حتى لو فتح من التاب
    if (readInstalledFlag()) {
      setIsInstalled(true);
    }

    ensurePwaServiceWorker();

    hasInstalledRelatedPwa().then((related) => {
      if (!cancelled && related) markInstalled();
    });

    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      if (cancelled) return;
      // لو متثبت فعلاً، متخزنش البرومبت
      if (isRunningStandalone() || readInstalledFlag()) return;
      setDeferredPrompt(event);
      setCanInstallNative(true);
    };

    const onAppInstalled = () => {
      markInstalled();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    const mediaStandalone = window.matchMedia?.("(display-mode: standalone)");
    const mediaMinimal = window.matchMedia?.("(display-mode: minimal-ui)");
    const onDisplayModeChange = (e) => {
      if (e.matches) markInstalled();
    };
    mediaStandalone?.addEventListener?.("change", onDisplayModeChange);
    mediaMinimal?.addEventListener?.("change", onDisplayModeChange);

    setIsReady(true);

    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      mediaStandalone?.removeEventListener?.("change", onDisplayModeChange);
      mediaMinimal?.removeEventListener?.("change", onDisplayModeChange);
    };
  }, []);

  /**
   * @returns {"accepted"|"dismissed"|"unavailable"|"error"}
   */
  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return "unavailable";

    try {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      setCanInstallNative(false);

      if (choice?.outcome === "accepted") {
        setIsInstalled(true);
        writeInstalledFlag();
        return "accepted";
      }
      return "dismissed";
    } catch {
      setDeferredPrompt(null);
      setCanInstallNative(false);
      return "error";
    }
  }, [deferredPrompt]);

  const installDisabledForTenant = isTenantPwaInstallPromptDisabled(
    getTenantSubdomain(),
  );

  const canShowInstallButton =
    isReady &&
    !isInstalled &&
    !isRunningStandalone() &&
    !installDisabledForTenant;

  return {
    canShowInstallButton,
    canInstallNative,
    isIos,
    isSafari,
    isInstalled,
    isReady,
    promptInstall,
    markInstalledManually: () => {
      setIsInstalled(true);
      writeInstalledFlag();
    },
  };
}
