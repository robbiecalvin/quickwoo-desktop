# Full Capability Expansion Plan

## Purpose

This plan replaces feature-by-feature expansion as the immediate priority with **platform stabilization and risk reduction** across three critical fronts:

1. `App.tsx` complexity and maintainability risk.
2. Quick Connector security/authority risk.
3. Client-side-only plan enforcement risk.

The objective is to preserve delivery velocity while reducing the probability of high-impact regressions and security incidents as capability depth increases.

## Executive Summary

You are at a structural pivot point:
- Refactoring now is tractable.
- Refactoring later compounds cost and risk.

This plan therefore sequences work as:
1. **Codebase decomposition** (renderer architecture).
2. **Connector hardening** (authz, integrity, abuse protection, forensic logging).
3. **Server-side licensing and plan enforcement** (desktop becomes a policy consumer, not policy authority).

## Scope and Non-Goals

### In scope
- Breaking up `src/renderer/App.tsx` into composable modules.
- Security controls for connector module actions.
- Centralized licensing/entitlement checks for connection limits and privileged operations.
- Test and verification scaffolding for all three workstreams.

### Out of scope (for this plan window)
- New plugin feature expansion beyond stabilization needs.
- Net-new visual redesign initiatives.
- Replacing connector architecture entirely.

## Workstream A: Renderer Architecture Refactor (`App.tsx`)

## A.1 Current Risk

`App.tsx` currently combines:
- shell layout
- dashboard composition
- module UI surfaces
- persistence handlers
- data loading orchestration
- action dispatch
- diagnostics and timeline logic

This single-file concentration increases:
- regression probability
- merge conflict frequency
- review complexity
- onboarding time for contributors

## A.2 Target Architecture

Refactor to a layered renderer structure:

### Presentation Layer
- `src/renderer/components/shell/*`
  - top shell, site selector, mode controls, connect/disconnect controls
- `src/renderer/components/dashboard/*`
  - board grid, section wrapper, drag/collapse/hide controls
- `src/renderer/components/panels/*`
  - notifications, operations, timeline, action center, snapshots
- `src/renderer/components/modules/*`
  - one module surface component per plugin family

### State + Domain Layer
- `src/renderer/state/useAppState.ts`
  - global app state composition
- `src/renderer/state/useDashboardLayout.ts`
  - order/collapse/hidden persistence
- `src/renderer/state/useStores.ts`
  - connect/list/disconnect + active store transitions
- `src/renderer/state/useOperations.ts`
  - operation queue lifecycle and retries
- `src/renderer/state/useModuleSurface.ts`
  - active module + action dispatch lifecycle

### Service Layer
- `src/renderer/services/quickwooApi.ts`
  - bridge wrapper + typed error mapping
- `src/renderer/services/storage/*.ts`
  - localStorage adapters for UI/snapshot/views/layout/extensions
- `src/renderer/services/transformers/*.ts`
  - derived view models for timeline/notifications/briefs

### Type Layer
- `src/renderer/types/*.ts`
  - app-local types not shared with main process

## A.3 Refactor Phases

### Phase A1: Safe Extraction Baseline
- Introduce folders and move pure utilities first.
- Move storage read/write helpers into service files.
- Keep behavior identical.

Deliverables:
- `quickwooApi` adapter
- storage helper modules
- unchanged runtime behavior

### Phase A2: Shell and Dashboard Decomposition
- Extract top shell and board wrappers.
- Extract section rendering primitives.
- Keep module surfaces in place initially.

Deliverables:
- `App.tsx` reduced to orchestration + composition
- UI parity with pre-refactor screenshots

### Phase A3: Module Surface Split
- Move each module panel to own component file.
- Centralize `onRunActiveModuleAction` payload builders by module.

Deliverables:
- module file-per-surface model
- reduced coupling between unrelated module states

### Phase A4: State Hooks and Action Orchestrators
- Introduce focused hooks for stores/layout/ops/modules.
- Minimize prop-drilling with well-defined interfaces.

Deliverables:
- improved testability for state transitions
- lower change blast radius

## A.4 Acceptance Criteria

- `App.tsx` reduced by at least 60% lines from current baseline.
- No behavior regressions across:
  - connect/disconnect
  - site/store mode switching
  - drag/drop/collapse/hide
  - plugin surface open/install flows
- `npm run typecheck`, `npm run build`, `npm run validate:all`, `npm run test:smoke` all passing.
- New PRs touching one module should not require editing `App.tsx` for local UI changes.

## A.5 Risks and Mitigations

- Risk: hidden side effects during extraction.
  - Mitigation: extract pure utilities first; add snapshot-driven smoke scripts.
- Risk: temporary duplication.
  - Mitigation: short-lived compatibility wrappers with strict cleanup milestone.

## Workstream B: Connector Security Hardening

## B.1 Current Risk

Connector exposes high-authority operations (examples):
- cache purges
- DB cleanup
- drop-in installation
- plugin deletion
- bulk mutations

If connector trust boundary is compromised, blast radius includes full site control.

## B.2 Security Objectives

1. Enforce least privilege by module+action.
2. Verify caller identity and role explicitly.
3. Resist abuse (rate and burst controls).
4. Guarantee request integrity (HMAC signing).
5. Provide complete forensic trail for sensitive actions.

## B.3 Control Plan

### Control B1: Strict Capability Mapping
- Implement explicit policy table:
  - key: `{module}:{action}`
  - value: required WP capability (or deny by default)
- Remove implicit prefix-based fallbacks for privileged actions.
- Deny unknown module/actions by default.

Deliverable:
- canonical action policy map in connector codebase

### Control B2: Role and Identity Verification
- Require authenticated WP user context for all non-public endpoints.
- Log actor identity fields for each mutating action:
  - user ID
  - username/login
  - role snapshot

Deliverable:
- standardized auth context extraction and validation function

### Control B3: Rate Limiting
- Add per-site + per-user limits for mutating routes.
- Different limit classes:
  - read/list endpoints
  - medium-impact writes
  - high-impact actions (`plugin delete`, `db-cleanup`, `install-dropin`, etc.)

Deliverable:
- limiter middleware + configurable thresholds + lockout response schema

### Control B4: Action-Level Logging
- Extend audit records to include:
  - actor identity
  - action payload hash
  - endpoint latency
  - decision status (`allowed`, `denied`, `throttled`, `failed`)
  - reason codes
- Keep retention policy and export route.

Deliverable:
- structured security audit log format versioned and documented

### Control B5: HMAC Request Signing
- Introduce shared secret per connected site between desktop and connector.
- Required signature headers:
  - timestamp
  - nonce
  - body hash
  - HMAC signature
- Connector verifies:
  - freshness window
  - nonce replay prevention
  - signature correctness

Deliverable:
- signed request protocol for connector module action endpoints

## B.4 Hardening Sequence

1. Policy map and explicit authorization checks.
2. Structured logging and reason codes.
3. Rate limiting.
4. HMAC signing rollout with backward-compatible transition flag.
5. Enforce signed-only mode after migration.

## B.5 Acceptance Criteria

- Every mutating action has an explicit policy entry.
- Unauthorized/insufficient-capability requests are denied with deterministic error codes.
- Throttling events are observable and logged.
- Replay attempts fail.
- Tampered payload signatures fail.
- Audit export includes actor + decision metadata for all sensitive actions.

## B.6 Residual Risk Notes

- This reduces but does not eliminate server compromise risk.
- Secrets management quality and host hardening remain external dependencies.

## Workstream C: Server-Side Plan and License Enforcement

## C.1 Current Risk

`planTier = "five"` in desktop is acceptable for dev but bypassable by a modified client.

Business-critical controls (site limits, premium module rights) must be validated server-side.

## C.2 Target Entitlement Model

Desktop should act as UX layer, while entitlement authority lives server-side.

### Core model
- License record bound to account/site footprint.
- Plan entitlements returned by server/connector endpoint.
- Desktop reads entitlements and gates UI accordingly.
- Connector enforces critical entitlement checks on privileged actions.

## C.3 Enforcement Plan

### Control C1: Entitlements Endpoint
- Add connector/license endpoint response fields:
  - plan tier
  - max site connections
  - enabled module families
  - feature flags
  - expiry/status

### Control C2: Desktop Entitlement Hydration
- On connect and refresh:
  - fetch entitlement payload
  - cache short-lived copy
  - render UI gates from server-provided limits

### Control C3: Server-Side Hard Enforcement
- For protected action categories, connector validates entitlement before execution.
- Return deterministic `entitlement_denied` errors.

### Control C4: Connection Limit Enforcement
- Enforce max sites from entitlement contract.
- Desktop still performs UX pre-check, but server is source of truth.

### Control C5: Audit + Billing Hooks
- Log entitlement denials and over-limit attempts.
- Emit events for upgrade prompts and product telemetry.

## C.4 Acceptance Criteria

- Connection limits cannot be bypassed by client-side edits alone.
- Protected module actions are blocked server-side when entitlement disallows them.
- Desktop UI and server policy remain consistent after refresh.
- Entitlement denials include user-readable and machine-readable fields.

## Cross-Workstream Program Plan

## Phase 0: Baseline (Preparation)
- Freeze non-critical feature expansion for one stabilization cycle.
- Capture baseline metrics:
  - `App.tsx` line count and function count
  - connector denied/failed action rates
  - current connect/disconnect and module action success rates

## Phase 1: Refactor Foundation + Security Policy Map
- Execute A1 + A2
- Execute B1 + B2

## Phase 2: Module Split + Logging + Rate Limits
- Execute A3 + A4
- Execute B3 + B4

## Phase 3: Request Integrity + Entitlements
- Execute B5
- Execute C1 + C2 + C3 + C4 + C5

## Phase 4: Hardening Verification + Release
- Security test pass
- Regression pass
- Documentation updates
- migration notes for existing connected sites

## QA and Validation Strategy

### Test categories
- Unit tests for policy and signature verification logic.
- Integration tests for module-action authz matrix.
- Smoke tests for desktop critical flows.
- Negative tests:
  - replay signatures
  - stale timestamps
  - missing signatures
  - capability mismatch
  - over-plan connection attempts

### Required CI checks
- `npm run typecheck`
- `npm run build`
- `npm run validate:all`
- `npm run test:smoke`
- connector security contract tests (expanded)

## Documentation Deliverables

Update docs as part of execution:
- `README.md` security section with policy/signing/enforcement details.
- `docs/market-technical-overview.md` with trust boundary narrative.
- Connector protocol spec (`docs/connector-security-protocol.md`) with:
  - signature header format
  - nonce rules
  - timestamp window
  - error code catalog

## Ownership and Accountability

### Desktop ownership
- renderer decomposition
- entitlement UI gating
- signed request generation

### Connector ownership
- action policy table
- capability + role checks
- rate limiting
- signature verification
- server-side entitlement enforcement

### Joint ownership
- audit schema
- rollout/migration choreography
- regression and security verification

## Rollout and Migration Notes

- Introduce security controls behind short-lived feature flags where necessary.
- Support transitional compatibility window for unsigned clients, then enforce signed-only mode.
- Provide operator-facing error messages for:
  - out-of-date connector
  - signature mismatch
  - entitlement denied
  - throttled action

## Exit Criteria (Program Complete)

Program is complete when all are true:
- Renderer architecture no longer depends on monolithic `App.tsx` for module implementation velocity.
- Connector mutating routes are policy-driven, signed, rate-limited, and forensically logged.
- Plan/license enforcement is server-authoritative for connection limits and protected capabilities.
- Full regression and security test suite passes for release candidates.

## Priority Order (Enforced)

1. Connector security hardening for high-authority actions.
2. Renderer decomposition to prevent implementation paralysis.
3. Server-side entitlement enforcement for business control integrity.

This order is intentional: protect platform integrity first, then recover maintainability velocity, then lock monetization controls.
