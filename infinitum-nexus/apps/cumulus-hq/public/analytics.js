/*
 * Amplitude analytics for Cumulus://Cloud Drive.
 *
 * Infinitum standing rule (every new commercial app): official SDK only, vendored or
 * bundled (Browser SDK 2.49.2), US region, page views and sessions only. Form/text
 * autocapture, session replay, remote config, diagnostics and IP tracking are OFF.
 * Only the PUBLIC API key is ever used in the client; the secret stays server-side and
 * is never committed. This file no-ops until a public key and the vendored SDK are both
 * present, so it is safe to ship as-is.
 *
 * To turn it on:
 *   1. Vendor the official SDK to /vendor/amplitude-browser.js (pinned 2.49.2 ESM build).
 *   2. Expose the PUBLIC key as <meta name="amplitude-key" content="..."> or
 *      window.__CUMULUS_AMPLITUDE_KEY__ (injected at deploy, never hard-coded here).
 */
(() => {
  const meta = document.querySelector('meta[name="amplitude-key"]');
  const key = (window.__CUMULUS_AMPLITUDE_KEY__ || (meta && meta.getAttribute("content")) || "").trim();
  if (!key) return; // Analytics stays off until a public key is provided.

  const CONFIG = {
    serverZone: "US",
    // Page views and sessions only. Everything else off, per rule.
    autocapture: { pageViews: true, sessions: true, formInteractions: false, fileDownloads: false, elementInteractions: false },
    defaultTracking: { pageViews: true, sessions: true, formInteractions: false, fileDownloads: false },
    trackingOptions: { ipAddress: false, language: true, platform: true },
    minIdLength: 1,
    // No session replay, no remote config, no diagnostics.
  };

  const start = (amplitude) => {
    try {
      amplitude.init(key, undefined, CONFIG);
    } catch {
      /* analytics must never break the app */
    }
  };

  // Prefer the vendored ESM build; fall back to a global the vendored script may set.
  import("/vendor/amplitude-browser.js")
    .then((mod) => start(mod.default ?? mod))
    .catch(() => {
      if (window.amplitude && typeof window.amplitude.init === "function") start(window.amplitude);
      // else: SDK not vendored yet — stay silent and off.
    });
})();
