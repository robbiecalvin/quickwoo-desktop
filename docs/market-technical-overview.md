# QuickWoo Desktop: Market-Facing Technical Overview

## 1. Why this exists

WordPress and WooCommerce are powerful, but operations are fragmented across many admin screens, many plugins, and inconsistent UX patterns. Teams end up context-switching between:
- content operations
- store operations
- plugin management
- diagnostics and maintenance

QuickWoo Desktop reframes this as one operator surface with two clear modes:
- `Site Mode`: content and WordPress-side operations
- `Store Mode`: WooCommerce commerce operations

The product goal is simple: reduce operational friction without requiring users to live in wp-admin.

## 2. Product thesis

QuickWoo Desktop is not a hosted SaaS replacing WordPress. It is a desktop operations layer that:
- keeps WordPress/WooCommerce as system-of-record
- executes actions through authenticated APIs
- gives operators a faster, cleaner control center

This makes adoption practical for WordPress users who want better operations without migrating platforms.

## 3. What is different from standard wp-admin workflows

### Unified operations shell
- One top shell for search, mode switching, diagnostics, and connection management.
- One dashboard model for both content and store contexts.

### Mode-based clarity
- `Site Mode` isolates WordPress-side concerns.
- `Store Mode` isolates WooCommerce-side concerns.
- Users can switch modes instantly without new login/session context.

### Operator-first layout
- Three-column board (`40% / 30% / 30%`) with drag/drop ordering.
- Every block is collapsible.
- Show/hide controls let users keep only relevant blocks visible.
- Snapshot + notifications are pinned for consistent situational awareness.

### Extension model
- Quick modules are bundled in desktop UX.
- Users enable module surfaces from the app.
- Server-side execution is handled through the connector path.

## 4. How it works technically (in plain language)

1. User connects a site in desktop using Woo keys (and optional WP app password credentials).
2. Desktop validates credentials.
3. Desktop stores metadata locally and credentials in OS-encrypted storage.
4. User actions in desktop call a strict bridge, then main-process services.
5. Main process calls WooCommerce or Quick Connector endpoints.
6. Connector executes actions on WordPress and returns structured responses.

This keeps sensitive credentials out of renderer UI state while allowing a desktop-grade UX.

## 5. Security posture (current implemented state)

- Credentials stored with Electron `safeStorage` encryption.
- Credential handling is main-process only.
- Renderer uses typed preload bridge methods; no direct secret vault access.
- Runtime schema validation (`zod`) on IPC payloads/responses.
- Connector actions enforce capability checks server-side.
- Module action contract versioning (`schemaVersion`) protects desktop/connector mismatch.

## 6. Who this is for

- WooCommerce operators managing daily order/product/store tasks.
- WordPress teams managing both site content and commerce.
- Agency teams managing multiple client stores from one operator experience.
- Founders who want plugin power with lower operational overhead.

## 7. Business and product implications

### Lower cognitive load
Users spend less time navigating wp-admin menus and plugin pages.

### Faster operations
High-frequency actions move to purpose-built module surfaces.

### Better onboarding path
New users can start from a guided connect flow and mode-based UI rather than learning wp-admin information architecture.

### Platform leverage
Because WordPress remains the backend, users keep their content, products, and existing stack while gaining a stronger operations layer.

## 8. Packaging strategy

Current implementation is desktop-first:
- Electron app for local operator workflows.
- Quick Connector plugin on WordPress server as execution gateway.

This creates a clear split:
- Desktop owns UX, orchestration, and local state.
- Connector owns authenticated server execution and module response contracts.

## 9. Current state vs. strategic direction

### Current implemented state
- Full desktop shell and two-mode dashboard.
- Multi-site connection management (testing tier currently set to 5).
- Connector-backed module action pipeline.
- Plugin/workflow surfaces for the Quick module family.

### Strategic direction
- Continue expanding module depth to reach parity with original plugin intent.
- Increase “operator intelligence” surfaces (timeline, action center, diagnostics, quick-find).
- Keep reducing dependency on direct wp-admin usage for daily operations.

## 10. Document map

Use this overview with:
- Technical architecture + exhaustive implementation details:
  - `/Users/robertmitchell/Desktop/Projects/QuickWooDesktop/README.md`
- Build roadmap:
  - `/Users/robertmitchell/Desktop/Projects/QuickWooDesktop/docs/roadmap.md`
- Capability expansion plan:
  - `/Users/robertmitchell/Desktop/Projects/QuickWooDesktop/docs/full-capability-expansion-plan.md`
