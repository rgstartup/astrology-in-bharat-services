# Backend Architecture — Astrology in Bharat

> **Document Version:** 2.1.0  
> **Last Updated:** 2026-10-01  
> **Scope:** NestJS Backend Services (`backend`), Drizzle ORM, PostgreSQL Multi-Schema Database, Redis Queues, WebSockets, and External Integrations.

---

## 1. High-Level Backend Overview

The backend is a high-throughput, modular enterprise service built with **NestJS 12** on Node.js and TypeScript. It powers real-time Vedic astrology consultations (chat, audio, video), spiritual e-commerce, automated Kundli calculations, online pujas, double-entry financial ledgers, and multi-actor RBAC.

```mermaid
flowchart TD
    subgraph Gateways["Ingress & Gateways"]
        REST["HTTP REST API (/api/v1)\nExpress Adapter + SWC"]
        WS["WebSocket Gateways (:6543)\nChatGateway, CallGateway, NotificationGateway"]
    end

    subgraph CoreEngine["Internal Architecture (src/internal/)"]
        subgraph Actors["Actor Gateways (src/internal/actors/)"]
            ACT_CLIENT["client/ (auth, account, payments, etc.)"]
            ACT_EXPERT["expert/ (profile, pricing, appointments)"]
            ACT_ADMIN["admin/ (finance, users, moderation)"]
            ACT_MERCHANT["merchant/ (products, orders)"]
            ACT_AGENT["agent/ (affiliates, payouts)"]
        end

        subgraph Domains["Domain Capabilities"]
            DOM_FINANCE["finance/ (wallet, commissions, payments)"]
            DOM_ASTRO["astrology/ (kundli, panchang, match)"]
            DOM_COMMERCE["commerce/ (catalog, orders, carts)"]
            DOM_CONSULT["consultation/ (chat, call, review)"]
            DOM_AUTH["auth/ (sessions, tokens, guards)"]
        end
    end

    subgraph Storage["Persistence & Caching"]
        DRIZZLE["Drizzle ORM (snake_case)"]
        PG[("PostgreSQL 16\n(12 Bounded Schemas)")]
        REDIS[("Redis 7\n(BullMQ, PubSub, Cache)")]
    end

    subgraph AsyncWorkers["Background Jobs (BullMQ)"]
        W_EMAIL["email-worker (OTPs, notifications)"]
        W_LEDGER["ledger-worker (financial reconciliation)"]
    end

    subgraph ThirdParty["External Services"]
        PROKERALA["Prokerala API (Astrology calculations)"]
        RAZORPAY["Razorpay (Payments & Payouts)"]
        CLOUDINARY["Cloudinary (Media & KYC upload)"]
        TWILIO["Twilio Voice SDK (VoIP signaling)"]
        SERPER["Serper API (Sacred places data)"]
    end

    REST & WS --> Actors & Domains
    Actors --> Domains
    Domains --> DRIZZLE --> PG
    Domains --> REDIS
    REDIS --> AsyncWorkers
    AsyncWorkers --> PG
    Domains --> ThirdParty
```

---

## 2. Runtime, Framework & Tooling

- **Runtime:** Node.js (>= 18 / Node LTS), UTC timezone globally enforced (`process.env.TZ = 'UTC'`).
- **Framework:** **NestJS 12** (`@nestjs/core ^12.1.1`) with Express adapter.
- **Transpiler & Build:** SWC (`@swc/cli`, `@swc/core`) for sub-second compilation.
- **Linter & Type Checking:** `oxlint` (fast type-aware linting) + `tsc --noEmit`.
- **Default Port:** `6543` (configurable via `PORT` env var).
- **API Prefix:** Global route prefix at `/api/v1` with URI versioning.
- **Path Aliasing:** Absolute path imports enforced via `@/` root alias (`@/core/...`, `@/internal/...`, `@/shared/...`).

---

## 3. Modular Internal Architecture (`src/internal/`)

Backend business logic is partitioned into two clear categories:

### 3.1 Actor Gateways (`src/internal/actors/`)
Provides role-specific controllers, guards, DTOs, and tailored use cases for each user persona:
- **`client/`**: Customer account, authentication, payment orders, consultation booking, favorite astrologers, shopping cart, puja appointments.
- **`expert/`**: Astrologer profile, KYC submission, rate configuration, availability toggle, consultation desk, earnings ledger. Public marketplace reads live in `expert/discovery/` (`ExpertDiscoveryModule`, Drizzle `query-experts.usecase.ts` with presence injection); `expert/account/` is self-only (update, `PATCH avatar`/`intro-video` media attach, `PATCH availability`).
- **`admin/`**: Platform control center, KYC review, manual settlements, commission rules, catalog approval, dispute resolution.
- **`merchant/`**: Vendor dashboard, product catalogue management, inventory allocation, order dispatch.
- **`agent/`**: Regional affiliate tracking, onboarded astrologers/merchants, referral commission earnings, payout claims.

### 3.2 Domain Capability Modules
Houses shared core business domains accessible across multiple actor gateways:
- **`finance/`**: Wallet balance mutations, double-entry ledger entries, commission rule evaluations, Razorpay payment intent dispatching.
- **`astrology/`**: Kundli chart generation, Panchang calendar, Guna Milan matching, Dosha analysis.
- **`commerce/`**: Product schemas, variants, pricing, warehouse stock, cart lifecycle, order state machine.
- **`consultation/`**: Chat/call session state machines (`INITIATED` $\rightarrow$ `ACTIVE` $\rightarrow$ `COMPLETED`), timer sync, free trial bypass, and pause/resume session splitting (`ended_reason='paused'` closes the ACTIVE row; resume inserts a new ACTIVE row for the same mode). Session transitions drive `presenceService.setBusy()/setIdle()`.
- **`auth/`**: Core session entities, Argon2 hashing, Passport JWT/Refresh strategies, global security guards. Expert auth additionally supports Google OAuth (`GoogleAuthStrategy` + `GoogleAuthGuard` + `ExpertLoginWithGoogleUseCase`).
- **`presence/`**: Authoritative `online|busy|offline` derivation (`PresenceModule`, `PresenceService`, `PresenceGateway` on `expert.presence.changed`); ephemeral presence in Redis (global `RedisModule`), persistent `availability_mode` in PG `expert.account`, busy state from consultation domain. Replaces legacy `ExpertGateway` (deleted).

---

## 4. Database Architecture (PostgreSQL 16 Multi-Schema + Drizzle ORM)

### 4.1 12 Bounded Schemas

The PostgreSQL database is organized into 12 distinct schemas to guarantee bounded context isolation:

| Schema | Ownership & Contained Entities |
|---|---|
| `public` | Shared identity core (`users`, `roles`, `user_roles`, `addresses`). |
| `auth` | Session and authentication state (`sessions`, `oauth_accounts`, `used_tokens`). |
| `client` | Client customer profile aggregate (`profile`, `favorites`). |
| `expert` | Astrologer profile, KYC, bank accounts, tasks, pujas, versioned rates (`profile`, `bank_accounts`, `todos`, `pujas`, `expert_pricing`). `account` carries `availability_mode` (`available|unavailable`, `is_available` deprecated) + `avatar_id`/`intro_video_id` media FKs (`avatar`/`video` deprecated). |
| `merchant` | Merchant profile and vendor operations (`profile`). |
| `agent` | Regional affiliate profile and affiliate listings (`profile`, `listings`). |
| `consultations` | Real-time chat & call sessions, ratings, quotes, appointments (`chat_sessions`, `chat_messages`, `call_sessions`, `reviews`, `quotes`, `puja_appointments`). |
| `commerce` | E-commerce catalog, variants, fulfillment rules, stock, carts, orders (`products`, `product_variants`, `product_variant_fulfillment`, `product_variant_inventory`, `product_variant_pricing`, `carts`, `cart_items`, `wishlists`, `coupons`, `product_orders`, `order_items`). |
| `finance` | Monetary ledgers, balances, commission rules, payouts, payments (`wallets`, `transactions`, `commission_rules`, `commission_tiers`, `ledger_entries`, `payment_orders`, `withdrawals`, `idempotency_keys`). |
| `support` | Customer service disputes, dispute messages, alerts (`support_disputes`, `support_dispute_messages`, `notifications`). |
| `content` | Editorial and cached geographical data (`festivals`, `calendar_cache`, `places_cache`, `place_images_cache`). |
| `admin` | Backoffice audit trails and system configuration (`admin_audit_logs`, `system_settings`). |

### 4.2 Drizzle ORM Standards
- **Schema Location:** `src/core/drizzledb/schema/<domain>/<entity>.schema.ts`.
- **Snake Case Enforcement:** All table names, column names, and SQL identifiers must be strict `snake_case`.
- **Barrel Exports:** 1 file per entity with explicit named and type-only exports (`export type { ... }`) for complete tree-shakability.
- **Transactions:** Financial and multi-table mutations run inside `db.transaction(...)` with atomic rollbacks.

---

## 5. Real-Time & Asynchronous Infrastructure

### 5.1 Real-Time WebSocket Infrastructure
- **Technology:** `@nestjs/platform-socket.io` with Socket.io v4.
- **Gateways:**
  - `ChatGateway`: Real-time messaging, typing indicators, read receipts, session disconnect handlers.
  - `CallGateway`: VoIP audio/video signaling, session state synchronization (ringing, connected, completed).
  - `NotificationGateway`: Live push alerts for incoming consultation requests and system notifications.
  - `PresenceGateway`: Authoritative `expert.presence.changed` broadcasts (`online|busy|offline`); heartbeat/TTL + Lua-script connection sets in Redis (`presence:expert:{id}:connections`, `presence:connection:{connId}`, `presence:events` Pub/Sub). Legacy `ExpertGateway` removed.
- **Session Timers:** Server-side countdown timers enforce balance limits and free trial durations.

### 5.2 Background Worker Infrastructure
- **Queue System:** **BullMQ** running on **Redis 7**.
- **Workers:**
  - `email-worker`: Non-blocking asynchronous dispatch of verification OTPs, transactional receipts, welcome emails.
  - `ledger-worker`: Async settlement and financial reconciliation for high-volume ledger transactions.
- **Event Emitter:** In-process event handling via `@nestjs/event-emitter` decouples side effects from use cases.

---

## 6. External Third-Party Integrations

1. **Prokerala API:** Kundli chart rendering (Lagna, Navamsha), Panchang calculations, Ashtakoota matchmaking, planetary positions, Dosha detection.
2. **Razorpay:** Payment capture (UPI, Cards, Netbanking) for wallet recharge and e-commerce orders; automated webhook validation and payout disbursements.
3. **Cloudinary:** Multimedia asset management, profile avatars, verification KYC docs (Aadhar/PAN), astrologer portfolio video reels.
4. **Twilio Voice SDK:** Real-time VoIP WebRTC audio call tokens and signaling bridging clients and astrologers.
5. **Serper API:** Automated fetching of sacred site information, Mandir imagery, and cultural metadata.
