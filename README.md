# RealCheckout — what you actually pay at the door (2026 EU & US)

**Live simulator: https://chlduddnr609-star.github.io/realcheckout/**

A single-file web page that estimates the **real total** of a cross-border order: goods + shipping + duty + handling fee + VAT + courier advance fee. No CDN, no fonts, no tracking, no ads, no build step — `index.html` is the whole product and it works offline.

## What it models

- **EU, from 2026-07-01** — the €150 duty exemption is gone. Consignments up to €150 pay a flat **€3 per different item type** (tariff classification, not quantity).
- **EU, from 2026-11-01** — a **€2 Union handling fee per item type** on top (Delegated Reg. (EU) 2026/2152).
- **EU above €150** — normal tariff duty on the CIF value (goods + international shipping) at a TARIC rate you select.
- **VAT** — prepaid at checkout (IOSS/DDP) means no VAT line and no courier advance fee; otherwise VAT at the destination's standard rate on (CIF + duty) plus a courier advance fee (€5–15).
- **UK** — £135 rule: no duty below it, 20% VAT, tariff above.
- **US** — the **$800 de minimis ended 2025-08-29**, so every parcel is dutiable: duty on goods value at an origin-based rate, plus a carrier customs entry fee when shipped DDU (DDP included at checkout).

Presets cover the usual suspects (Temu, AliExpress, Shein, a US order, a UK order), and the current scenario is encoded in the URL so a result can be shared as a link.

Sources used for the rules: European Commission Taxation & Customs guidance and FAQ (2026-06-08), Latvian State Revenue Service "Changes from 1 July and 1 November 2026", EY Netherlands tax update (2026-11-16) on Reg. (EU) 2026/2152.

## 💬 Feedback — real courier fees wanted

**👉 https://github.com/chlduddnr609-star/realcheckout/issues/1** (pinned)

Spotted a different courier fee, want another country added, or think a number is wrong? Please leave a comment in the pinned feedback thread. Post a country, a shop, the order value, what checkout showed, and what the carrier charged at the door — that is all that is needed. **Do not post order numbers, addresses or other personal details.**

The page's feedback button links straight to that thread.

## Honest limits

- Figures are **estimates for planning**, not a customs decision. Duty is legally declared by the seller or the importer, so the real amount depends on how the shop ships (IOSS / DDP) and on the product's tariff classification.
- VAT uses EU **standard** rates; reduced rates exist for some goods and are not applied (the page flags this).
- The US duty rate is a user-selectable estimate (30% China default); per-product HS rates and the postal flat-fee options are not modelled.
- Courier advance fees are modelled as a flat 5–15 € (or the carrier's own fee you type in).

## Run it locally

```bash
# just open the file — nothing to install
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

No server, no dependencies.

## License

Personal project, shared for reference. The rule summaries are factual notes on published 2026 EU/US guidance; the code is free to read and reuse.
