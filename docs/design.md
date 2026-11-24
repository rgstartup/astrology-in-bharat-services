# Backend Design & Engineering Patterns — Astrology in Bharat

> **Document Version:** 2.1.0  
> **Last Updated:** 2026-10-01  
> **Scope:** Pragmatic Feature/Use-Case Architecture, Domain Facades, Double-Entry Financial Invariants, Hybrid JWT/Argon2 Auth, and Error Pipelines.

---

## 1. Modular Use-Case Architecture & Canonical Module Anatomy

Rather than forcing rigid 4-layer DDD (`api/`, `application/`, `domain/`, `infrastructure/`), the backend employs a **pragmatic, feature-centric use-case architecture**.

### 1.1 Canonical Module Anatomy (e.g. `client/auth`, `client/account`)

```
src/internal/actors/client/account/
├── controllers/          # HTTP request handlers (e.g. account.controller.ts)
├── dto/                  # class-validator DTOs (e.g. update-account.dto.ts)
├── use-cases/            # Granular business operations (1 class per action)
├── mappers/              # Drizzle DB row <-> response mappers (e.g. account.mapper.ts)
├── services/             # Specialized helpers, crypto, or event handlers
├── strategies/           # Passport strategies (e.g. jwt.strategy.ts, refresh-jwt.strategy.ts)
├── guards/               # Route guards (e.g. client-auth.guard.ts)
├── [feature].facade.ts   # Public domain facade
└── [feature].module.ts   # NestJS DI wiring module
```

### 1.2 Core Architectural Principles
1. **Granular Use-Case Pattern:** Every business operation is an isolated, testable use-case class with an `execute(...)` method (`ClientLoginWithEmailUseCase`, `TopUpWalletUseCase`). Prevents monolithic "god services".
2. **The Facade Boundary:** Modules communicate with other domains strictly via **Facades** (`WalletFacade`, `CommissionsFacade`, `AstrologyFacade`, `ChatFacade`). Direct cross-module repository access is forbidden.
3. **Co-located DTOs & Validation:** DTOs live inside their feature directory and validate incoming requests using `class-validator` before use case execution.
4. **Drizzle-First Persistence:** All new persistence code uses Drizzle `pgTable` schema in `src/core/drizzledb/schema/`. Table names, column names, and query identifiers must be strict `snake_case`. Legacy TypeORM entities are frozen and removed module by module.
5. **Absolute Imports:** All internal imports use `@/` alias root (e.g. `@/core/drizzledb/schema`, `@/internal/actors/...`).

---

## 2. Cross-Domain Orchestration & Domain Facades

Facades serve as stable anti-corruption layers between business domains:

```mermaid
flowchart LR
    subgraph Callers["External Callers"]
        CTRL["Feature Controllers"]
        GATEWAY["WebSocket Gateways"]
        WORKER["BullMQ Workers"]
    end

    subgraph Facades["Domain Facades"]
        WF["WalletFacade\n(finance/wallet)"]
        CF["CommissionsFacade\n(finance/commissions)"]
        AF["AstrologyFacade\n(astrology)"]
        CHF["ChatFacade\n(consultation/chat)"]
    end

    subgraph UseCases["Granular Use Cases"]
        UC_TOPUP["TopUpWalletUseCase"]
        UC_HOLD["ReserveConsultationBalanceUseCase"]
        UC_SETTLE["SettleLedgerEntryUseCase"]
        UC_CALC["CalculateCommissionUseCase"]
        UC_KUNDLI["GenerateKundliReportUseCase"]
    end

    CTRL -->|Invoke| WF & CF & AF & CHF
    GATEWAY -->|Check Balance & Reserve| WF
    GATEWAY -->|Calculate Billing Split| CF
    WORKER -->|Async Settlement| WF

    WF --> UC_TOPUP & UC_HOLD & UC_SETTLE
    CF --> UC_CALC
    AF --> UC_KUNDLI
```

### 2.1 Domain Facade Responsibilities
- **`WalletFacade` (`finance/wallet`):** Manages balances, verification, and atomic holds during live sessions inside Drizzle transactions (`db.transaction(...)`).
- **`CommissionsFacade` (`finance/commissions`):** Resolves active commission rules, volume tiers, platform fees, GST deductions, and affiliate agent cuts.
- **`ChatFacade` / `CallFacade` (`consultation`):** Manages session lifecycle (`INITIATED` $\rightarrow$ `ACTIVE` $\rightarrow$ `COMPLETED`), free trial minutes bypass, and duration tracking.
- **`AstrologyFacade` (`astrology`):** Single entry point for Kundli generation, Guna Milan matching, Panchang calculations, and planetary positions.

---

## 3. Financial Invariant & Double-Entry Ledger Design

### 3.1 Platform Settlement Invariant

Whenever a financial transaction is settled, the gross amount charged must exactly equal the sum of all distributed shares:

$$\mathbf{gross\_amount} = \mathbf{provider\_net} + \mathbf{platform\_fee} + \mathbf{gst} + \mathbf{seller\_agent} + \mathbf{buyer\_agent}$$

- **`gross_amount`**: Total charged to client wallet or payment gateway.
- **`provider_net`**: Earnings credited to expert (astrologer) or merchant.
- **`platform_fee`**: Platform revenue before tax.
- **`gst`**: GST levied on platform fee.
- **`seller_agent`**: Commission credited to agent who onboarded provider.
- **`buyer_agent`**: Commission credited to agent who referred client.

### 3.2 Immutability & Session Rate Snapshotting
- **Dynamic Pricing Immutability:** Updating an astrologer's pricing never retroactively alters past or active sessions.
- Sessions record a snapshot of `rate_per_minute` and foreign key `pricing_id` locked at initiation.
- **Audit Journal (`finance.ledger_entries`):** Every settlement writes an immutable journal entry. Platform revenue:
  $$\mathbf{platform\_net} = \mathbf{platform\_fee} + \mathbf{gst}$$

---

## 4. Authentication, Authorization & Session Management

### 4.1 Hybrid JWT + Persistent Session Architecture

```mermaid
sequenceDiagram
    autonumber
    actor User as Client / Expert / Admin
    participant Auth as AuthController
    participant UseCase as ClientLoginWithEmailUseCase
    participant DB as auth.sessions
    participant Guard as AuthGuard

    User->>Auth: POST /api/v1/client/auth/login (email, password)
    Auth->>UseCase: execute(dto)
    UseCase->>UseCase: Verify password with Argon2
    UseCase->>DB: Generate 64-byte random hex token, hash with Argon2, save in auth.sessions
    UseCase-->>Auth: Tokens generated
    Auth-->>User: Access Token (JWT Bearer) + Refresh Cookie (${sessionId}.${rawToken})

    Note over User,Guard: Normal Request Authorization
    User->>Guard: GET /api/v1/client/profile (Bearer JWT)
    Guard->>Guard: Verify JWT signature & expiration
    Guard-->>User: Return Profile Data

    Note over User,Auth: Token Refresh & Rotation
    User->>Auth: POST /api/v1/client/auth/refresh (Cookie: RefreshToken)
    Auth->>DB: Fetch session by sessionId
    Auth->>Auth: Verify rawToken against stored Argon2 hash
    Auth->>DB: Revoke old session (is_revoked = true), issue new session ID
    Auth-->>User: New Access Token + Rotated RefreshToken Cookie
```

### 4.2 Security Mechanics
- **Refresh Token Format:** `${sessionId}.${rawToken}`. Indexed lookup by `sessionId`, constant-time Argon2 hash comparison.
- **Session Rotation:** Each refresh revokes the old session (`is_revoked = true`) and creates a new session.
- **Role Hierarchy:** Handled via role arrays:
  $$\text{admin} > \text{agent} > \text{expert} > \text{merchant} > \text{client}$$
- **Global `BlockStatusGuard`:** `APP_GUARD` intercepts requests to verify account has not been suspended or blocked.

---

## 5. Global Exception Handling & Error Pipeline

```mermaid
flowchart TD
    ERR[Exception Occurs] --> C1{Instance of DomainError?}
    C1 -- Yes --> F1[DomainExceptionFilter\nReturns 400/422 with Domain Code & Message]
    C1 -- No --> C2{Instance of HttpException?}
    C2 -- Yes --> F2[HttpExceptionFilter\nReturns Standard 4xx Status & Validation Errors]
    C2 -- No --> F3[UnknownExceptionFilter\nLogs Stack Trace to unhandled-errors.log\nReturns Generic 500 Error]
```

1. **`DomainExceptionFilter`:** Catches domain business rule failures (e.g. `InsufficientBalanceException`). Returns structured JSON with machine-readable domain code.
2. **`HttpExceptionFilter`:** Catches NestJS HTTP exceptions, including `ValidationPipe` payload rejections.
3. **`UnknownExceptionFilter`:** Catches unhandled runtime crashes, writes stack traces to `unhandled-errors.log`, and hides internal traces from clients.

### 5.1 Validation Error Shape (2026-10-01)
- `main.ts` sets `ValidationPipe.exceptionFactory` → `ValidationDomainError` (`code: 'VALIDATION_ERROR'`, `fieldErrors: Record<string, string[]>`, default message `'Please correct the highlighted fields.'`).
- `formatValidationErrors()` (`src/shared/utils/validation-error-formatter.util.ts`) flattens `ValidationError[]` into dotted paths (`address.city`, `items.0.price`) by recursing `error.children`; merge duplicate keys by pushing.
- Frontend form binding: key off `fieldErrors` directly (no string parsing of `message`).
