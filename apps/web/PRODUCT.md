# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally (confirmed):

- Individual professionals and freelancers (consultants, agents, photographers, creatives) who hand out business cards often and want one link or QR code that carries their contact details.
- Small local businesses (salons, cafés, trades) that need a business card with services, opening hours, a gallery, links and a contact form.

A third audience reads the marketing site right now: buyers evaluating Cardova as an acquisition on Flippa. They judge whether it looks like a serious, finished product.

## Product Purpose

Cardova lets anyone build a digital business card in minutes, share it by link, QR code, NFC tag or email signature, and see who viewed it and who got in touch. Current goal of the marketing site (confirmed): present Cardova as a premium, finished product for the sale on Flippa.

## Positioning

One card that is both a contact (vCard download, QR, NFC) and a small business page (services, hours, gallery, lead form), with view and lead analytics behind it, with a free plan and one low monthly price.

## Operating Context

- A card is shared face to face (QR scan, NFC tap), in email signatures, and as a link (cardova.net/username).
- Visitors land on the public card on a phone, usually after a scan.
- Owners edit the card in a dashboard: profile, theme, links, services, hours, gallery, lead form, analytics, leads inbox, team.

## Capabilities and Constraints

- Plans: Free (1 card), Plus ($9.99/month, 10 cards), Turbo ($29.99/month, 30 cards) and Business ($49.99/month, unlimited cards), also sold yearly. They are edited in the admin panel and read from the API, so design work must not hard-code them.
- Features: personal and business card modes, themes, avatar and gallery uploads, QR PNG download, vCard download, NFC write, email signature, AI bio and business setup (Anthropic / OpenAI when configured), lead capture form, leads inbox, analytics (sources, link clicks), public directory, teams, custom domain, admin panel.
- Stack: React 18 + Vite + Tailwind front end, Express + Prisma API, single Railway service.
- The login page shows the three demo accounts (sarah@, bella@, luminous@demo.cardova.app, password Demo123!) and must keep doing so; the admin account is not shown.
- Site language: English.

## Brand Commitments

- Name: Cardova. Domain: cardova.net.

## Evidence on Hand

- Real demo cards: Sarah (Free), Bella and Luminous (Plus), created at startup.
- No paying customers yet: no testimonials, customer logos, user counts or revenue may be invented.

## Product Principles

- Show the card itself; the product is the artifact a visitor holds on their phone.
- Speed to a shareable card beats feature lists.
- Honest claims only: real features, real prices, no invented social proof.
