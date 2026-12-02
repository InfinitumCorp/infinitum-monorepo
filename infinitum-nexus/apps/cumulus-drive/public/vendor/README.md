# Vendored third-party scripts

Per the Infinitum rule, client analytics uses the **official Amplitude Browser SDK only,
vendored here — never a third-party `script-src`.**

To enable analytics:

1. Add the official Amplitude Browser SDK **2.49.2** ESM build as
   `amplitude-browser.js` in this directory. (This file is git-ignored; vendor it in the
   deploy pipeline or commit the pinned, unmodified official build.)
2. Provide the **public** API key at runtime via `window.__CUMULUS_AMPLITUDE_KEY__` or
   `<meta name="amplitude-key" content="...">`. Never the secret key, which stays
   server-side and is never committed.

`/analytics.js` loads this module and initializes it with page views and sessions only,
US region, and every other capture (form/text autocapture, session replay, remote config,
diagnostics, IP tracking) OFF. Until both the SDK and a public key are present, analytics
is a no-op.

The Content-Security-Policy only ever adds `https://api2.amplitude.com` and
`https://api.amplitude.com` to `connect-src`; it is never loosened further.
