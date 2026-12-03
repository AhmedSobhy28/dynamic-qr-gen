# Dynamic QR Generator

Create styled QR codes for links, Wi-Fi, email and contact cards, and make a link **changeable**: the QR holds a short link you control, so you can change where it goes later without reprinting it.

**Live:** https://dynamic-qr-gen-zeta.vercel.app/

| Desktop | Phone |
| --- | --- |
| ![Desktop](docs/desktop.svg) | ![Phone](docs/phone.svg) |

## Features

- Link, Wi-Fi, Email and vCard QR codes
- Colors, dot styles, logo in the middle, light and dark theme
- WCAG contrast check so the code stays scannable
- PNG and SVG download, history kept in your browser
- **Changeable QR (dynamic link):** `/r/<code>` redirects to your destination
  - edit or delete the destination later from a private edit link
  - total scan count (a number only)

## What is stored

Normal QR codes are made in your browser and nothing is sent anywhere. Changeable QR codes store, in a free Upstash Redis database: the code, the destination link, an optional title, the creation time, a scan counter and a hash of your edit key. Nothing about who scans (no IP, device or location). A short-lived hashed counter (about one minute) is used for rate limiting.

Safety limits: only `http` and `https` destinations, no links back to this site, creation and management are rate limited. Anyone who has your private edit link can change or delete that QR, so keep it safe. If you lose it, the QR keeps working but cannot be edited.

## Run it yourself

```bash
npm install
npm run dev
```

Normal QR codes work with no setup. For changeable QR codes, create a free Upstash Redis database and set `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`). Without them the changeable-QR panel shows a clear error.

## Stack

Next.js (App Router), React, Tailwind CSS, qr-code-styling, lucide-react.

## License

MIT
