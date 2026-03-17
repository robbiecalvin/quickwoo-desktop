# QuickWoo Desktop

QuickWoo Desktop is an Electron + React desktop control center for WooCommerce and WordPress operations through one app shell, with a bundled Quick Connector WordPress plugin handling server-side execution.

This README is intentionally exhaustive and documents the current implementation state in this repository.

## Documentation Map

- Market-facing technical overview (product narrative):
  - `/Users/robertmitchell/Desktop/Projects/QuickWooDesktop/docs/market-technical-overview.md`
- Technical architecture + implementation spec (this file):
  - `/Users/robertmitchell/Desktop/Projects/QuickWooDesktop/README.md`
- Build roadmap:
  - `/Users/robertmitchell/Desktop/Projects/QuickWooDesktop/docs/roadmap.md`
- Capability expansion planning:
  - `/Users/robertmitchell/Desktop/Projects/QuickWooDesktop/docs/full-capability-expansion-plan.md`

## 1. Product Summary

QuickWoo Desktop provides:
- A desktop app users install and run locally.
- Multi-site connection support (testing tier currently allows up to 5 sites).
- Two primary modes:
  - `Store Mode` for WooCommerce operations.
  - `Site Mode` for WordPress content/system operations.
- A top toolbar with mode toggles, search, diagnostics, section visibility controls, plugin icon strip toggle, refresh connection, site selector, connect site, and disconnect site actions.
- Drag/drop, collapsible, show/hide dashboard sections in a 3-column board.
- Plugin workspaces for all Quick modules (site + store families).
- Connector-driven actions that execute on the WordPress server through `/wp-json/quick/v1/...`.

## 2. Tech Stack

- `Electron` (desktop shell + secure IPC boundary)
- `React` + `TypeScript` (renderer UI)
- `Vite` (renderer build/dev)
- `sql.js` (local SQLite-compatible cache)
- `zod` (runtime schema validation)
- `safeStorage` (OS-backed encryption for credentials)

## 3. Runtime Architecture

### Main process (`src/main`)
Responsible for:
- Window lifecycle.
- Local DB and secret vault access.
- All outbound WooCommerce/WordPress/Quick Connector HTTP calls.
- IPC handlers for renderer requests.

### Preload bridge (`src/preload/preload.ts`)
Exposes a strict `window.quickwoo` API to renderer with typed methods only.

### Renderer (`src/renderer`)
Responsible for:
- UI state and layout state.
- User interactions and workflows.
- Calling `window.quickwoo` bridge methods.
- Rendering module surfaces and dashboard blocks.

### Shared contracts (`src/shared/types.ts`)
- Zod schemas and inferred TS types for all key payloads and responses.

## 4. Project Structure

- `src/main/main.ts`: app bootstrap + window creation.
- `src/main/ipc.ts`: all IPC handlers.
- `src/main/database.ts`: store metadata persistence.
- `src/main/credential-store.ts`: encrypted credentials vault.
- `src/main/woo-client.ts`: WooCommerce REST client.
- `src/main/wordpress-client.ts`: WordPress + Quick Connector REST client.
- `src/preload/preload.ts`: secure bridge into renderer.
- `src/renderer/App.tsx`: primary UI and workflows.
- `src/renderer/styles/app.css`: all app styling and layout.
- `src/shared/types.ts`: schemas/types.
- `wordpress-plugin/quick-connector`: connector plugin source.
- `quickplugins`: plugin assets/source dropped into repo.
- `public/icons`: toolbar + bot/icon assets used by renderer.

## 5. App Startup and Window

In `src/main/main.ts`:
- Initializes app after `app.whenReady()`.
- Initializes DB service.
- Creates credential store + Woo/WP clients.
- Registers IPC handlers.
- Creates BrowserWindow:
  - width `1260`, height `840`
  - min width `980`, min height `640`
  - `contextIsolation: true`, `nodeIntegration: false`, preload enabled.
- Dev mode loads `http://127.0.0.1:5173` and opens detached devtools.
- Production loads `dist/index.html`.

## 6. Security Model

- Credentials are stored only in main process via `safeStorage` encryption.
- Renderer cannot read raw filesystem secrets directly.
- Renderer calls only typed preload methods.
- Woo/WP requests are made only from main process.
- WordPress module actions are capability-gated server-side by connector.

## 7. Persistence Model

### Local DB (`sql.js`)
Database file:
- `${app.getPath("userData")}/cache/quickwoo.sqlite`

Table:
- `stores`
  - `id`
  - `store_name`
  - `store_url` (unique)
  - `has_wordpress_access`
  - `created_at`
  - `updated_at`

Methods (`DatabaseService`):
- `init()`
- `upsertStore(...)`
- `listStores()`
- `removeStore(storeId)`

### Secret vault
Vault file:
- `${app.getPath("userData")}/secrets/store-vault.json`

Methods (`CredentialStore`):
- `upsertStoreCredentials(storeId, creds)`
- `getStoreCredentials(storeId)`
- `removeStoreCredentials(storeId)`

### Renderer localStorage state
Keys:
- `quickwoo.siteUiState.v1`
- `quickwoo.snapshot.v1`
- `quickwoo.savedViews.v1`
- `quickwoo.dismissedNotifications.v1`
- `quickwoo.dashboardLayout.v1`
- `quickwoo.extensionState.v1`

Persisted concepts:
- Per-site UI state (mode/search/filter/module choices).
- Snapshot baseline for deltas.
- Saved views.
- Dismissed notification IDs.
- Section order/collapse/hidden maps.
- Installed extension state per site.

## 8. Connection and Site Lifecycle

### Connect Site flow
Form fields:
- Name of Site
- Site URL
- Woo Consumer Key
- Woo Consumer Secret
- WP User Name (optional)
- WP App Password (optional)

Behavior:
1. Woo auth is validated first.
2. If WP credentials are supplied (both required together), WP auth is validated.
3. Connector health/auth is validated for WP-enabled connection.
4. Store metadata upserted in DB.
5. Credentials written to encrypted vault.
6. Renderer refreshes stores and activates new site.

Messages:
- Woo + WP success message if both valid.
- Woo-only message if WP not configured.

### Disconnect Site flow
From top-right controls:
- `Disconnect Site` button confirms intent.
- Calls `stores:disconnect`.
- Removes credentials from vault and store from DB.
- Refreshes store list, selects next available store or returns to connect form.

### Site limits
Plan limits implemented:
- `single = 1`
- `five = 5`
- `twenty = 20`

Current testing tier in app state:
- `planTier = "five"`

## 9. IPC Contract (Main ↔ Renderer)

Channels in `src/main/ipc.ts`:
- `stores:connect`
- `stores:list`
- `stores:disconnect`
- `dashboard:stats`
- `orders:recent`
- `site:content`
- `site:plugins`
- `site:plugins:set-status`
- `site:plugins:install`
- `site:plugins:update`
- `site:plugins:delete`
- `connector:module-catalog`
- `connector:audit-log`
- `connector:module-action`
- `files:save-csv-base64`
- `connector:health`
- `connector:modules`

Preload bridge methods (`window.quickwoo`):
- `connectStore`
- `listStores`
- `disconnectStore`
- `getDashboardStats`
- `getRecentOrders`
- `getSiteContent`
- `getSitePlugins`
- `setSitePluginStatus`
- `installSitePlugin`
- `updateSitePlugin`
- `deleteSitePlugin`
- `getConnectorHealth`
- `getConnectorModules`
- `getConnectorModuleCatalog`
- `getConnectorAuditLog`
- `invokeConnectorModuleAction`
- `saveCsvBase64`

## 10. External HTTP Endpoints Used

### WooCommerce (direct REST via keys)
From `WooClient`:
- `GET /wp-json/wc/v3/system_status` (connection validation)
- `GET /wp-json/wc/v3/orders?...` (recent + count by status)
- `GET /wp-json/wc/v3/products?...` (counts + low stock)

### WordPress core REST
From `WordPressClient`:
- `GET /wp-json/wp/v2/users/me` (WP auth validation)
- `GET /wp-json/wp/v2/posts`
- `GET /wp-json/wp/v2/pages`
- `GET /wp-json/wp/v2/media`

### Quick Connector REST (`/wp-json/quick/v1`)
Routes registered by connector:
- `GET /health`
- `GET /auth`
- `GET /modules`
- `GET /modules/catalog`
- `POST /modules/{module}/{action}`
- `GET /site/content`
- `GET /store/dashboard`
- `GET /store/orders`
- `GET /plugins`
- `POST /plugins/install`
- `POST /plugins/status`
- `POST /plugins/update`
- `POST /plugins/delete`
- `GET /audit/recent`

Connector module action schema version enforced in desktop:
- `2026-02-20`

If connector returns mismatched schema version, desktop rejects action and instructs update/reconnect.

## 11. UI Shell and Layout

### Overall layout
- Non-sticky top shell (stays at page top naturally, not fixed while scrolling).
- Main dashboard board in 3 columns:
  - Column 1: `40%`
  - Column 2: `30%`
  - Column 3: `30%`

### Top shell rows
Row 1:
- Brand (QW coin + Quick Woo Desktop logotype)
- Search bar (`Quick find (Cmd/Ctrl + K)`)

Row 2 left controls:
- Tool strip toggle (`◦`/`×`)
- Sections toggle
- Diagnostics toggle
- Site Mode button
- Store Mode button
- Focus On/Off button
- Refresh Connection button

Row 2 right controls:
- Connected site dropdown (`{ActiveSite} ▾`)
- Connect Site button
- Disconnect Site button

### Connect overlay behavior
- If no sites exist: full-screen connect form view.
- If sites exist and connect requested:
  - background dashboard blurs and interaction is blocked
  - connect modal appears centered

### Extension install behavior
- Clicking toolbar plugin icon checks installed extension state for current site.
- If not installed, modal appears:
  - explains extension is bundled
  - offers `Install & Open`
- Once installed, module opens directly on future clicks.

### Drag/drop and section controls
- Every dashboard block is draggable by handle.
- Every block is collapsible.
- Show/hide menu uses checkboxes.
- Locked sections cannot be hidden and are pinned:
  - Snapshot block at top of column 3
  - Notifications block directly under snapshot in column 3

### Responsive behavior
At narrow widths (`max-width: 1100px`):
- Grid collapses to single column.
- Fixed third-column constraints are removed.
- Top rows stack vertically.

## 12. Visual System (Current Theme)

### Base palette and tokens
From `:root`:
- Background: `#bcc9da`
- Ink: `#10192b`
- Accent blues/greens for mode context.
- Gold coin gradient for brand coin.

### Mode theming
- `theme-site` uses deeper blue panel surfaces.
- `theme-store` uses green-tinted panel surfaces.

### Card treatment
- Rounded panels, soft borders, drop shadows.
- Slight hover lift for major blocks (`translateY(-1px)`).
- Snapshot tiles in 2x2 inside snapshot blocks.

### Bot cards
- `Auxil` and `Opera` cards currently show:
  - dimmed bot image
  - coming-soon CTA text
  - semi-transparent white cover zone beneath CTA
- Auxil card keeps dark blue container background.
- Opera card keeps green-tinted container background.

### Icon strip
- Circular icon buttons (50% enlarged from earlier state).
- Site and Store mode have separate icon sets.

## 13. Dashboard Section Model

### Store mode complete section order
1. `customer-insights`
2. `orders-summary`
3. `store-snapshot`
4. `launch-opera`
5. `products`
6. `notifications`
7. `health-center`
8. `reviews`
9. `quick-find`
10. `change-feed`
11. `views-presets`
12. `operations`
13. `timeline`
14. `action-center`
15. `daily-brief`
16. `plugin-surface`
17. `diagnostics`
18. `recent-orders`

Default visible (store):
- `customer-insights`, `orders-summary`, `store-snapshot`, `launch-opera`, `products`, `notifications`, `health-center`, `reviews`, `quick-find`

### Site mode complete section order
1. `health-center`
2. `pages`
3. `site-snapshot`
4. `launch-auxil`
5. `posts`
6. `notifications`
7. `quick-find`
8. `courses`
9. `plugin-management`
10. `content-performance`
11. `change-feed`
12. `views-presets`
13. `operations`
14. `timeline`
15. `action-center`
16. `daily-brief`
17. `plugin-surface`
18. `diagnostics`

Default visible (site):
- `health-center`, `pages`, `site-snapshot`, `launch-auxil`, `posts`, `notifications`, `quick-find`, `courses`, `plugin-management`

### Section lock constraints
- Site mode:
  - `site-snapshot` fixed at col 3 row 1
  - `notifications` fixed at col 3 row 2
- Store mode:
  - `store-snapshot` fixed at col 3 row 1
  - `notifications` fixed at col 3 row 2

## 14. Toolbar Module Icons

### Site icons
- `quick-importer`
- `quick-mail`
- `quick-site`
- `quick-course-builder`
- `quick-audit`
- `quick-seo`
- `quick-code`
- `quick-traffic`

### Store icons
- `quick-add`
- `quick-edit`
- `quick-variations`
- `quick-accountant`
- `quick-forms`
- `quick-quotes`
- `quick-schedule`
- `quick-images`
- `quick-ship`
- `quick-points`

## 15. Plugin Surface Themes

Each module has title/subtitle/accent theme in renderer via `pluginSurfaceThemes`.
- quick-importer: `#17a9a4`
- quick-mail: `#30a1d9`
- quick-site: `#4d8cff`
- quick-course-builder: `#7a70ff`
- quick-audit: `#78d8d0`
- quick-seo: `#4ccf96`
- quick-code: `#5cc6f2`
- quick-traffic: `#59d390`
- quick-add: `#2fd072`
- quick-edit: `#3ec6aa`
- quick-variations: `#49c5d6`
- quick-accountant: `#2e99ff`
- quick-forms: `#42bf9f`
- quick-quotes: `#4bb6ff`
- quick-schedule: `#69c9de`
- quick-images: `#67d4c5`
- quick-ship: `#35c779`
- quick-points: `#2fb8b8`

## 16. Quick Connector Module Action Matrix (Current)

From `wordpress-plugin/quick-connector/includes/class-quick-connector.php`:

- `quick-importer`
  - `open`, `save-settings`, `save-template`, `delete-template`, `clear-logs`, `export-csv`, `import-csv`
- `quick-site`
  - `open`, `create-draft-page`, `save-settings`, `purge-all-cache`, `purge-cache-url`, `install-dropin`, `db-preview`, `db-cleanup`, `save-integrations`, `export-settings`, `import-settings`
- `quick-points`
  - `open`, `award`, `redeem`, `list-transactions`, `save-settings`, `save-tier`, `delete-tier`, `run-expiry`, `export-csv`
- `quick-seo`
  - `open`, `save-bulk`, `generate-meta-description`, `save-meta`, `run-link-scan`, `add-redirect`, `remove-redirect`, `save-robots`, `generate-sitemap`, `export-csv`, `load-schema-template`, `save-schema-template`, `save-canonical-mode`
- `quick-audit`
  - `open`, `run-scan`, `run-crawl`, `save-integrations`, `export-csv`
- `quick-course-builder`
  - `open`, `create-course`, `create-module`, `create-test`, `set-course-status`, `delete-course`, `export-csv`
- `quick-code`
  - `open`, `save-settings`, `save-snippet`, `update-snippet`, `set-snippet-enabled`, `delete-snippet`, `save-conditions`, `list-history`, `export-csv`
- `quick-add`
  - `open`, `create-product`
- `quick-edit`
  - `open`, `list-products`, `bulk-update-products`, `update-product`
- `quick-variations`
  - `open`, `list-variable-products`, `generate-combinations`, `create-variations`, `update-variation`
- `quick-accountant`
  - `open`, `save-category`, `save-budget`, `report-range`, `export-csv`, `record-entry`
- `quick-forms`
  - `open`, `save-form`, `update-form`, `set-form-status`, `duplicate-form`, `delete-form`, `record-submission`, `list-submissions`, `set-submission-status`, `delete-submission`, `export-submissions-csv`
- `quick-quotes`
  - `open`, `save-settings`, `create-quote`, `update-quote`, `set-status`, `delete-quote`, `export-csv`
- `quick-schedule`
  - `open`, `save-settings`, `save-job`, `set-job-status`, `delete-job`, `run-job`, `record-appointment`, `list-appointments`, `set-appointment-status`, `delete-appointment`, `export-csv`
- `quick-ship`
  - `open`, `save-settings`, `save-rule`, `delete-rule`, `apply-preset`, `create-shipment`, `set-shipment-status`, `delete-shipment`, `export-csv`
- `quick-images`
  - `open`, `set-brand-assets`, `process-batch`, `optimize-image`
- `quick-mail`
  - `open`, `save-settings`, `queue-email`, `run-queue`, `clear-queue`, `clear-logs`, `save-template`, `delete-template`, `duplicate-template`, `save-mappings`, `test-provider`, `export-logs-csv`, `send-test-email`
- `quick-traffic`
  - `open`, `generate-utm-url`, `report-range`, `save-settings`, `save-integrations`, `reset-data`, `export-csv`

## 17. Keyboard and Command UX

- `Cmd/Ctrl + K`: focus quick find input.
- `Cmd/Ctrl + 1`: switch to site mode.
- `Cmd/Ctrl + 2`: switch to store mode.

Quick Find surface includes:
- Command entries (open site/store/plugins/operations).
- Filtered orders/content/plugins/notifications entries.
- Jump actions routing through timeline action handler.

## 18. Diagnostics and Operations UX

- Operation queue tracks running/success/error/canceled statuses.
- Retry support exists for module-action and toolbar-open operations.
- Diagnostics panel surfaces:
  - active store identity
  - connector health
  - module lists
  - audit logs
  - export diagnostics bundle
- CSV save path:
  - native save dialog if available
  - fallback to `~/Downloads` if dialog fails

## 19. Function Inventory

### `src/main/main.ts`
- `createWindow`
- `bootstrap`

### `src/main/database.ts` (`DatabaseService`)
- `init`
- `upsertStore`
- `listStores`
- `removeStore`

### `src/main/credential-store.ts` (`CredentialStore`)
- `upsertStoreCredentials`
- `getStoreCredentials`
- `removeStoreCredentials`

### `src/main/woo-client.ts` (`WooClient`)
- `validateConnection`
- `getRecentOrders`
- `getDashboardStats`
- `countOrdersByStatus` (private)
- `countProducts` (private)
- `countLowStockProducts` (private)

### `src/main/wordpress-client.ts` (`WordPressClient`)
- `validateConnection`
- `getSiteContent`
- `getConnectorHealth`
- `getConnectorAuth`
- `getConnectorModules`
- `getConnectorAuditLog`
- `getConnectorModuleCatalog`
- `invokeConnectorModuleAction`
- `getConnectorSiteContent`
- `getConnectorDashboardStats`
- `getConnectorRecentOrders`
- `listPlugins`
- `setPluginStatus`
- `installPlugin`
- `updatePlugin`
- `deletePlugin`

### `src/renderer/App.tsx` helper/handler/render functions
Current named function inventory in file:
- `buildDefaultHiddenMap`
- `textToBase64`
- `parseVariationAttributeDefs`
- `formatCurrencyCompact`
- `safePathname`
- `App`
- `pushFeedback`
- `readPersistedUiStateMap`
- `writePersistedUiStateMap`
- `readSnapshotMap`
- `writeSnapshotMap`
- `readSavedViewsMap`
- `writeSavedViewsMap`
- `readDismissedNotificationsMap`
- `writeDismissedNotificationsMap`
- `readDashboardLayoutMap`
- `writeDashboardLayoutMap`
- `readExtensionStateMap`
- `writeExtensionStateMap`
- `normalizeSectionOrder`
- `dismissNotification`
- `clearDismissedNotifications`
- `copyExecutiveBrief`
- `beginOperation`
- `completeOperation`
- `cancelRunningOperation`
- `loadStores`
- `loadStoreModeData`
- `loadSiteModeData`
- `refreshPlugins`
- `loadActiveStoreData`
- `onKeyDown`
- `onConnectStore`
- `onDisconnectStore`
- `onInstallPlugin`
- `onSetPluginStatus`
- `onUpdatePlugin`
- `onDeletePlugin`
- `onTogglePluginSelection`
- `onToggleAllPlugins`
- `onBulkPluginStatus`
- `onBulkPluginUpdate`
- `onBulkPluginDelete`
- `onUndoPluginStatus`
- `runToolbarPluginOpen`
- `onToolbarPluginClick`
- `onInstallExtensionAndOpen`
- `onSelectImporterFile`
- `onSelectQuickSiteImportFile`
- `saveCsvFromModuleResult`
- `onExporterRun`
- `onRefreshConnection`
- `onImporterRun`
- `onToggleImporterColumn`
- `onRunActiveModuleAction`
- `actionButtonLabel`
- `onRetryOperation`
- `onExportDiagnosticsBundle`
- `renderPluginSurface`
- `renderDiagnosticsPanel`
- `renderEmptyState`
- `reorderSections`
- `onSectionDrop`
- `toggleSectionCollapsed`
- `isSectionHidden`
- `toggleSectionVisibility`
- `renderDashboardSection`
- `renderOperationQueue`
- `renderViewsAndPresets`
- `onTimelineAction`
- `buildCurrentView`
- `applySavedView`
- `applyRolePreset`
- `saveCurrentView`
- `deleteSavedView`
- `renderUnifiedTimeline`
- `renderActionCenter`
- `renderNotificationCenter`
- `renderQuickFindPanel`
- `renderDailyBriefPanel`
- `renderChangeFeed`
- `renderOperationalHealthCenter`
- `renderConnectedSitesPanel`
- `renderStoreSnapshotStrip`
- `renderSiteSnapshotStrip`
- `renderStoreMode`
- `renderSiteMode`

## 20. Shared Type/Schema Inventory (`src/shared/types.ts`)

Schemas and exported inferred types cover:
- Store connect/list/disconnect payloads.
- Dashboard stats and order structures.
- WordPress post/page/media structures.
- Site content summary structures.
- Plugin CRUD payloads/results.
- Connector health/auth/modules/catalog/action/audit log contracts.

All IPC return values are parsed through these schemas before crossing process boundaries.

## 21. Build, Validation, and Scripts

### Dev
```bash
npm install
npm run dev
```

### Typecheck
```bash
npm run typecheck
```

### Production build
```bash
npm run build
```

### Contract/workflow validation
```bash
npm run validate:actions
npm run validate:workflows
npm run validate:all
```

### Smoke checks
```bash
npm run test:smoke:bridge
npm run test:smoke:security
npm run test:smoke
```

### Connector zip packaging
```bash
npm run connector:zip
```

## 22. Current Boundaries and Known Constraints

- Connector plugin must be installed on each WP server for module actions and WP-side enriched data.
- Desktop testing plan is fixed to `five` sites in code.
- Some cards (Auxil/Opera) are intentionally coming-soon placeholders.
- Module action compatibility depends on connector schema version (`2026-02-20`).
- All plugin "extension install" in desktop is app-side enablement state; actual server execution still depends on connector endpoints/capabilities.

## 23. Sources of Truth for Future Changes

- UI behavior/state: `src/renderer/App.tsx`
- UI styling/layout/look: `src/renderer/styles/app.css`
- Process bridge contract: `src/preload/preload.ts` + `src/renderer/global.d.ts`
- Runtime schemas/contracts: `src/shared/types.ts`
- Main process orchestration: `src/main/ipc.ts`
- Connector server behavior: `wordpress-plugin/quick-connector/includes/class-quick-connector.php`

<!-- PLUGIN_CAPABILITY_APPENDIX_START -->
## 24. Plugin Capability Encyclopedia (Expanded)

This section is generated from local plugin folders in `quickplugins`, renderer wiring, and connector routing code.

For each plugin this captures:
- Package metadata from plugin header where available.
- Folder inventory (`includes`, `assets`, `templates`, `dropins`).
- Desktop module actions currently wired in `src/renderer/App.tsx`.
- Connector module actions currently supported in `wordpress-plugin/quick-connector`.
- Embedded local plugin markdown docs when present.

### 24.1 Quick Accountant (`quick-accountant`)

- **Plugin URI:** n/a
- **Description:** Accounting-lite tracker for income, expenses, budgets, and reports inside WordPress.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-accountant`
- **Toolbar wired:** yes (label: Accountant, icon: `/icons/quickaccountant.png`, toolbar action: `open`)
- **Desktop actions wired:** `export-csv`, `record-entry`, `report-range`, `save-budget`, `save-category`
- **Connector actions supported:** `export-csv`, `open`, `record-entry`, `report-range`, `save-budget`, `save-category`

**Folder inventory**
- `includes/`: 9 file(s)
  - `class-qa-activator.php`, `class-qa-admin.php`, `class-qa-budgets.php`, `class-qa-categories.php`, `class-qa-export.php`, `class-qa-reports.php`, `class-qa-settings.php`, `class-qa-transactions.php`, `helpers.php`
- `assets/`: 0 file(s)
- `templates/`: 5 file(s)
  - `categories.php`, `dashboard.php`, `reports.php`, `settings.php`, `transactions.php`
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-accountant/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-accountant/README.md`

```markdown
# quick accountant

Full edition of quick accountant

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.2 Quick Add (`quick-add`)

- **Plugin URI:** n/a
- **Description:** Bulk add WooCommerce products from a table or JSON input, with validation and templates.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-add`
- **Toolbar wired:** yes (label: Quick Add, icon: `/icons/quickadd.png`, toolbar action: `open`)
- **Desktop actions wired:** `create-product`
- **Connector actions supported:** `create-product`, `open`

**Folder inventory**
- `includes/`: 7 file(s)
  - `class-qa-activator.php`, `class-qa-admin.php`, `class-qa-bulk.php`, `class-qa-processor.php`, `class-qa-settings.php`, `class-qa-templates.php`, `helpers.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-add/quick_add.md`

```markdown
# Quick Add -- Visual To‑Do

## Admin Dashboard

-   Change background to branded sky blue
-   Add padding + margins between containers and form fields
-   Change ALL buttons to blue with white text

## Template Pages

-   No changes required

## Settings Page

-   Add left-side padding to labels
```

#### Source: `quickplugins/quick-add/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-add/README.md`

```markdown
# quick add

Full edition of quick add

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.3 Quick Audit (`quick-audit`)

- **Plugin URI:** n/a
- **Description:** Fast internal SEO audit for the current WordPress site only.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-audit`
- **Toolbar wired:** yes (label: Audit, icon: `/icons/quickaudit.png`, toolbar action: `open`)
- **Desktop actions wired:** `export-csv`, `run-scan`, `save-integrations`
- **Connector actions supported:** `export-csv`, `open`, `run-crawl`, `run-scan`, `save-integrations`

**Folder inventory**
- `includes/`: 0 file(s)
- `assets/`: 4 file(s)
  - `admin-ui.css`, `admin-ui.js`, `admin.css`, `admin.js`
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-audit/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-audit/README.md`

```markdown
# quick audit

Full edition of quick audit

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.4 Quick Code (`quick-code`)

- **Plugin URI:** https://example.com/quick-code
- **Description:** Admin-controlled HTML/CSS/JS injection with global and per-page targeting.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-code`
- **Toolbar wired:** yes (label: Code, icon: `/icons/quickcode.png`, toolbar action: `open`)
- **Desktop actions wired:** `delete-snippet`, `export-csv`, `list-history`, `save-conditions`, `save-settings`, `save-snippet`, `set-snippet-enabled`, `update-snippet`
- **Connector actions supported:** `delete-snippet`, `export-csv`, `list-history`, `open`, `save-conditions`, `save-settings`, `save-snippet`, `set-snippet-enabled`, `update-snippet`

**Folder inventory**
- `includes/`: 11 file(s)
  - `class-qc-activator.php`, `class-qc-admin.php`, `class-qc-conditions.php`, `class-qc-history.php`, `class-qc-import-export.php`, `class-qc-injector.php`, `class-qc-integrations.php`, `class-qc-metabox.php`, `class-qc-settings.php`, `helpers.php`, `license.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-code/quick_code.md`

```markdown
# Quick Code -- Visual To‑Do

## Global Snippets

-   Change background to branded sky blue

## Per-Page Snippets

-   Change Enable Test Mode Session to blue with white text

## Settings

-   Change Export JSON and Import JSON to blue with white text

## Integrations + History

-   No changes required
```

#### Source: `quickplugins/quick-code/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-code/README.md`

```markdown
# quick code

Full edition of quick code

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.5 Quick Course Builder (`quick-course-builder`)

- **Plugin URI:** n/a
- **Description:** Production-grade course creation and delivery system (Courses, Modules, Tests, Certificates).
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-course-builder`
- **Toolbar wired:** yes (label: Course Builder, icon: `/icons/quickcourses.png`, toolbar action: `open`)
- **Desktop actions wired:** `create-course`, `create-module`, `create-test`, `delete-course`, `export-csv`, `set-course-status`
- **Connector actions supported:** `create-course`, `create-module`, `create-test`, `delete-course`, `export-csv`, `open`, `set-course-status`

**Folder inventory**
- `includes/`: 2 file(s)
  - `class-qcb-constants.php`, `class-qcb-plugin.php`
- `assets/`: 0 file(s)
- `templates/`: 3 file(s)
  - `sidebar-course.php`, `single-qc_course.php`, `single-qc_module.php`
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-course-builder/quick_courses.md`

```markdown
# Quick Courses -- Visual To‑Do

-   Set background to branded sky blue on:
    -   Courses
    -   Tests
    -   Certificates
-   Change buttons to blue with white text
```

#### Source: `quickplugins/quick-course-builder/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-course-builder/README.md`

```markdown
# quick course builder

Full edition of quick course builder

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.6 Quick Edit (`quick-edit`)

- **Plugin URI:** n/a
- **Description:** High-performance bulk editing interface for WooCommerce products.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-edit`
- **Toolbar wired:** yes (label: Edit, icon: `/icons/quickedit.png`, toolbar action: `open`)
- **Desktop actions wired:** `bulk-update-products`, `list-products`, `update-product`
- **Connector actions supported:** `bulk-update-products`, `list-products`, `open`, `update-product`

**Folder inventory**
- `includes/`: 8 file(s)
  - `class-qe-activator.php`, `class-qe-admin.php`, `class-qe-ajax.php`, `class-qe-bulk.php`, `class-qe-editor.php`, `class-qe-logger.php`, `class-qe-settings.php`, `helpers.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-edit/quick_edit.md`

```markdown
# Quick Edit -- Visual To‑Do

## Dashboard

-   Change background to branded sky blue

## Spreadsheet View

-   Align inputs with headers
-   Add spacing between fields
-   Fix checkbox sizing
-   Fix overlapping inputs
-   Mirror Quick SEO spreadsheet structure
-   Add margin between filters and product container
-   Change Filter, Save Changes, Previous, Next to blue with white text

## Bulk Actions

-   Revisit or redesign

## General Settings

-   Add left-side padding to labels
```

#### Source: `quickplugins/quick-edit/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-edit/README.md`

```markdown
# quick edit

Full edition of quick edit

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.7 Quick Forms (`quick-forms`)

- **Plugin URI:** https://example.com
- **Description:** Self-hosted form builder with shortcode rendering, AJAX submissions, admin inbox, and notifications.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-forms`
- **Toolbar wired:** yes (label: Forms, icon: `/icons/quickform.png`, toolbar action: `open`)
- **Desktop actions wired:** `delete-form`, `delete-submission`, `duplicate-form`, `export-submissions-csv`, `list-submissions`, `record-submission`, `set-form-status`, `set-submission-status`
- **Connector actions supported:** `delete-form`, `delete-submission`, `duplicate-form`, `export-submissions-csv`, `list-submissions`, `open`, `record-submission`, `save-form`, `set-form-status`, `set-submission-status`, `update-form`

**Folder inventory**
- `includes/`: 10 file(s)
  - `class-qf-activator.php`, `class-qf-admin.php`, `class-qf-ajax.php`, `class-qf-builder.php`, `class-qf-cron.php`, `class-qf-notifications.php`, `class-qf-settings.php`, `class-qf-shortcode.php`, `class-qf-submissions.php`, `helpers.php`
- `assets/`: 0 file(s)
- `templates/`: 2 file(s)
  - `admin-form-editor.php`, `admin-submission-view.php`
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-forms/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-forms/README.md`

```markdown
# quick forms

Full edition of quick forms

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.8 Quick Images (`quick-images`)

- **Plugin URI:** https://quickwoo.pro
- **Description:** Bulk product image processor for logo and watermark overlays with WordPress media integration.
- **Version:** 1.1.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-images`
- **Toolbar wired:** yes (label: Images, icon: `/icons/quickimage.png`, toolbar action: `open`)
- **Desktop actions wired:** `optimize-image`, `process-batch`, `set-brand-assets`
- **Connector actions supported:** `open`, `optimize-image`, `process-batch`, `set-brand-assets`

**Folder inventory**
- `includes/`: 0 file(s)
- `assets/`: 3 file(s)
  - `.DS_Store`, `admin.css`, `admin.js`
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-images/quick_images.md`

```markdown
# Quick Images -- Visual To‑Do

-   Add margin between labels and:
    -   Select from Media Library
    -   Clear (watermark + logo)
-   Change those buttons to blue with white text
```

#### Source: `quickplugins/quick-images/README.md`

```markdown
# Strain Photo Batch Processor (WordPress Plugin)

## What it does
- Upload multiple raw photos in one batch.
- Apply a saved watermark image stretched over the entire photo.
- Apply a saved company logo at the bottom-right, scaled to 50% of photo width.
- Draw strain name text in the top-left in all-caps black using preset Montserrat ExtraBold.
- Save final processed images into the WordPress Media Library.
- Use strain names as output filenames (sanitized for safe file naming).

## Install
1. Zip the `strain-photo-batch-processor` folder.
2. In WordPress Admin, go to `Plugins -> Add New -> Upload Plugin`.
3. Upload and activate.

## Use
1. Open `WordPress Admin -> Strain Photos`.
2. In `Branding Assets`, select:
   - Watermark image
   - Company logo image
3. Click `Save Assets`.
4. In `Batch Processor`:
   - Upload your raw photos (multiple at once)
   - Enter one strain name per line in the same order as the uploaded files
5. Click `Process & Save to Media Library`.

## Notes
- Server must have GD + FreeType enabled for text rendering.
- Supports input/output image types: JPG, PNG, GIF, WEBP.
- Duplicate strain names will receive unique suffixes automatically when needed.
```

### 24.9 Quick Importer (`quick-importer`)

- **Plugin URI:** https://quickwoo.pro
- **Description:** High-performance CSV importer/exporter for posts, pages, WooCommerce products, taxonomies, and custom fields.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-importer`
- **Toolbar wired:** yes (label: Quick Importer, icon: `/icons/quickimporter.png`, toolbar action: `open`)
- **Desktop actions wired:** `clear-logs`, `delete-template`, `save-settings`, `save-template`
- **Connector actions supported:** `clear-logs`, `delete-template`, `export-csv`, `import-csv`, `open`, `save-settings`, `save-template`

**Folder inventory**
- `includes/`: 10 file(s)
  - `class-qi-activator.php`, `class-qi-admin.php`, `class-qi-export.php`, `class-qi-import.php`, `class-qi-logs.php`, `class-qi-products.php`, `class-qi-settings.php`, `class-qi-taxonomies.php`, `class-qi-templates.php`, `helpers.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**
- _No markdown docs found in this plugin folder._
- Fallback source: `quickplugins/quick-importer/quick-importer.php`

### 24.10 Quick License (`quick-license`)

- **Plugin URI:** https://quickwoo.com
- **Description:** Self-hosted license generation and activation authority for QuickWoo plugins.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-license`
- **Toolbar wired:** no
- **Desktop actions wired:** _none detected_
- **Connector actions supported:** _none detected_

**Folder inventory**
- `includes/`: 7 file(s)
  - `class-ql-activator.php`, `class-ql-admin.php`, `class-ql-license-generator.php`, `class-ql-product-hub.php`, `class-ql-rest.php`, `class-ql-settings.php`, `class-ql-woocommerce.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-license/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-license/README.md`

```markdown
# quick license

Full edition of quick license

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.11 Quick Mail (`quick-mail`)

- **Plugin URI:** https://quickwoo.pro
- **Description:** Self-hosted email template builder and delivery layer for WordPress using SMTP or provider APIs.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-mail`
- **Toolbar wired:** yes (label: Mail, icon: `/icons/quickmail.png`, toolbar action: `open`)
- **Desktop actions wired:** `clear-logs`, `clear-queue`, `delete-template`, `duplicate-template`, `export-logs-csv`, `queue-email`, `run-queue`, `save-mappings`, `save-settings`, `save-template`, `send-test-email`, `test-provider`
- **Connector actions supported:** `clear-logs`, `clear-queue`, `delete-template`, `duplicate-template`, `export-logs-csv`, `open`, `queue-email`, `run-queue`, `save-mappings`, `save-settings`, `save-template`, `send-test-email`, `test-provider`

**Folder inventory**
- `includes/`: 14 file(s)
  - `class-qm-activator.php`, `class-qm-admin.php`, `class-qm-cron.php`, `class-qm-delivery.php`, `class-qm-logger.php`, `class-qm-mappings.php`, `class-qm-providers.php`, `class-qm-queue.php`, `class-qm-renderer.php`, `class-qm-settings.php`, `class-qm-smtp.php`, `class-qm-templates.php`, `class-qm-tools.php`, `helpers.php`
- `assets/`: 0 file(s)
- `templates/`: 4 file(s)
  - `admin-delivery.php`, `admin-logs.php`, `admin-mappings.php`, `admin-template-editor.php`
- `dropins/`: 0 file(s)

**Embedded local docs**
- _No markdown docs found in this plugin folder._
- Fallback source: `quickplugins/quick-mail/quick-mail.php`

### 24.12 Quick Points (`quick-points`)

- **Plugin URI:** https://quickwoo.pro
- **Description:** Comprehensive WooCommerce points and rewards system with redemptions, tiers, expiry, analytics, and premium feature gating.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-points`
- **Toolbar wired:** yes (label: Points, icon: `/icons/quickpoint.png`, toolbar action: `open`)
- **Desktop actions wired:** `award`, `delete-tier`, `export-csv`, `list-transactions`, `redeem`, `run-expiry`, `save-settings`, `save-tier`
- **Connector actions supported:** `award`, `delete-tier`, `export-csv`, `list-transactions`, `open`, `redeem`, `run-expiry`, `save-settings`, `save-tier`

**Folder inventory**
- `includes/`: 10 file(s)
  - `class-qp-activator.php`, `class-qp-admin.php`, `class-qp-awards.php`, `class-qp-expiry.php`, `class-qp-redemption.php`, `class-qp-rest.php`, `class-qp-settings.php`, `class-qp-tiers.php`, `class-qp-transactions.php`, `helpers.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-points/quick_points.md`

```markdown
# Quick Points -- Visual To‑Do

## Dashboard

-   Remove nested containers
-   Add left-side padding to headings + inputs
-   Add margins between containers

## Transactions

-   Add left-side padding to labels + headings
-   Add container margins

## Rules Page

-   Add left-side padding
-   Improve visual hierarchy (padding, spacing)

## Settings

-   Add left-side padding to headings + subheadings
-   Add margins for hierarchy
```

### 24.13 Quick Quotes (`quick-quotes`)

- **Plugin URI:** n/a
- **Description:** Dynamic quote builder with admin management and frontend AJAX quote request form.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-quotes`
- **Toolbar wired:** yes (label: Quote, icon: `/icons/quickquote.png`, toolbar action: `open`)
- **Desktop actions wired:** `delete-quote`, `export-csv`, `save-settings`, `set-status`
- **Connector actions supported:** `create-quote`, `delete-quote`, `export-csv`, `open`, `save-settings`, `set-status`, `update-quote`

**Folder inventory**
- `includes/`: 4 file(s)
  - `class-qq-activator.php`, `class-qq-admin.php`, `class-qq-ajax.php`, `class-qq-shortcode.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-quotes/quick_quotes.md`

```markdown
# Quick Quotes -- Visual To‑Do

## Main Screen

-   Change Remove + Add Line Item buttons to blue with white text

## Settings

-   Move Activate/Deactivate buttons below license input
-   Stack vertically
-   Make blue with white text

## Invoice Customizer

-   No changes required

## Style Page

-   Add left-side padding to both labels per container
```

#### Source: `quickplugins/quick-quotes/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-quotes/README.md`

```markdown
# quick quotes

Full edition of quick quotes

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.14 Quick Schedule (`quick-schedule`)

- **Plugin URI:** n/a
- **Description:** Appointment scheduling and fee handling for consultation workflows.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-schedule`
- **Toolbar wired:** yes (label: Schedule, icon: `/icons/quickschedule.png`, toolbar action: `open`)
- **Desktop actions wired:** `delete-appointment`, `delete-job`, `export-csv`, `list-appointments`, `record-appointment`, `run-job`, `save-job`, `save-settings`, `set-appointment-status`, `set-job-status`
- **Connector actions supported:** `delete-appointment`, `delete-job`, `export-csv`, `list-appointments`, `open`, `record-appointment`, `run-job`, `save-job`, `save-settings`, `set-appointment-status`, `set-job-status`

**Folder inventory**
- `includes/`: 4 file(s)
  - `class-qs-activator.php`, `class-qs-admin.php`, `class-qs-ajax.php`, `class-qs-shortcode.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-schedule/quick_scheduling.md`

```markdown
# Quick Scheduling -- Visual To‑Do

## Appointments Page

-   No changes required

## Settings Page

-   Add left-side padding to all form labels

## Page Templates

-   Add left-side padding to labels
```

#### Source: `quickplugins/quick-schedule/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-schedule/README.md`

```markdown
# quick schedule

Full edition of quick schedule

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.15 Quick Seo (`quick-seo`)

- **Plugin URI:** n/a
- **Description:** n/a
- **Version:** n/a
- **Author:** n/a
- **Desktop module key:** `quick-seo`
- **Toolbar wired:** yes (label: SEO, icon: `/icons/quickseo.png`, toolbar action: `open`)
- **Desktop actions wired:** `add-redirect`, `export-csv`, `generate-meta-description`, `generate-sitemap`, `load-schema-template`, `remove-redirect`, `run-link-scan`, `save-bulk`, `save-canonical-mode`, `save-meta`, `save-robots`, `save-schema-template`
- **Connector actions supported:** `add-redirect`, `export-csv`, `generate-meta-description`, `generate-sitemap`, `load-schema-template`, `open`, `remove-redirect`, `run-link-scan`, `save-bulk`, `save-canonical-mode`, `save-meta`, `save-robots`, `save-schema-template`

**Folder inventory**
- `includes/`: 26 file(s)
  - `.DS_Store`, `ajax-handlers.php`, `broken-link-scanner.php`, `canonical-suggestion.php`, `integrations.php`, `robots-editor.php`, `schema-builder.php`, `seo-categories-loader.php`, `seo-categories-save.php`, `seo-meta-box.php`, `seo-overlay.php`, `seo-pages-loader.php`, `seo-pages-save.php`, `seo-post-categories-loader.php`, `seo-post-categories-save.php`, `seo-posts-loader.php`, `seo-posts-save.php`, `seo-product-tags-loader.php`, `seo-product-tags-save.php`, `seo-products-loader.php`, `seo-products-save.php`, `seo-tags-loader.php`, `seo-tags-save.php`, `sitemap-generator.php`, `sub-level-pages.php`, `top-level-page.php`
- `assets/`: 1 file(s)
  - `.DS_Store`
- `templates/`: 8 file(s)
  - `.DS_Store`, `seo-categories-table.php`, `seo-page-table.php`, `seo-post-categories-table.php`, `seo-posts-table.php`, `seo-product-table.php`, `seo-product-tag-table.php`, `seo-tag-table.php`
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-seo/quick_seo.md`

```markdown
# Quick SEO -- Visual To‑Do

## Dashboard

-   Align all card buttons evenly across rows

## Spreadsheet Editor

-   No changes required

## Schema Editor

-   No changes required
```

#### Source: `quickplugins/quick-seo/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-seo/README.md`

```markdown
#  Quick SEO

 A full-stack WordPress + WooCommerce SEO engine with spreadsheet-style bulk editing, schema injection, and total control over metadata.

## Version
-  3.0.0

## Author
-  QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.16 Quick Ship (`quick-ship`)

- **Plugin URI:** https://quickwoo.pro
- **Description:** WooCommerce shipping setup wizard for structured zone and method configuration.
- **Version:** 1.1.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-ship`
- **Toolbar wired:** yes (label: Ship, icon: `/icons/quickship.png`, toolbar action: `open`)
- **Desktop actions wired:** `apply-preset`, `create-shipment`, `delete-rule`, `delete-shipment`, `export-csv`, `save-rule`, `save-settings`, `set-shipment-status`
- **Connector actions supported:** `apply-preset`, `create-shipment`, `delete-rule`, `delete-shipment`, `export-csv`, `open`, `save-rule`, `save-settings`, `set-shipment-status`

**Folder inventory**
- `includes/`: 7 file(s)
  - `class-qs-activator.php`, `class-qs-admin.php`, `class-qs-presets.php`, `class-qs-rules.php`, `class-qs-shipping-method.php`, `class-qs-wizard.php`, `helpers.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-ship/quick_ship.md`

```markdown
# Quick Ship -- Visual To‑Do

## Overview

-   No changes required

## Shipping Wizard

-   Add left-side padding to:
    -   Step 1 header
    -   Description paragraph
    -   Continue button
```

### 24.17 Quick Site (`quick-site`)

- **Plugin URI:** n/a
- **Description:** Self-hosted caching and optimization for WordPress with safe defaults.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-site`
- **Toolbar wired:** yes (label: Site, icon: `/icons/quicksite.png`, toolbar action: `open`)
- **Desktop actions wired:** `create-draft-page`, `db-cleanup`, `db-preview`, `export-settings`, `import-settings`, `install-dropin`, `purge-all-cache`, `purge-cache-url`, `save-integrations`, `save-settings`
- **Connector actions supported:** `create-draft-page`, `db-cleanup`, `db-preview`, `export-settings`, `import-settings`, `install-dropin`, `open`, `purge-all-cache`, `purge-cache-url`, `save-integrations`, `save-settings`

**Folder inventory**
- `includes/`: 10 file(s)
  - `class-qs-activator.php`, `class-qs-admin.php`, `class-qs-cache.php`, `class-qs-cli.php`, `class-qs-dbtools.php`, `class-qs-dropin.php`, `class-qs-integrations.php`, `class-qs-optimizer.php`, `class-qs-settings.php`, `helpers.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 1 file(s)
  - `advanced-cache.php`

**Embedded local docs**

#### Source: `quickplugins/quick-site/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-site/README.md`

```markdown
# quick site

Full edition of quick site

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.18 Quick Traffic (`quick-traffic`)

- **Plugin URI:** n/a
- **Description:** Lightweight, self-hosted traffic monitoring with privacy-conscious exclusions and admin analytics.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-traffic`
- **Toolbar wired:** yes (label: Traffic, icon: `/icons/quicktraffic.png`, toolbar action: `open`)
- **Desktop actions wired:** `export-csv`, `generate-utm-url`, `report-range`, `reset-data`, `save-integrations`, `save-settings`
- **Connector actions supported:** `export-csv`, `generate-utm-url`, `open`, `report-range`, `reset-data`, `save-integrations`, `save-settings`

**Folder inventory**
- `includes/`: 10 file(s)
  - `class-qt-activator.php`, `class-qt-admin.php`, `class-qt-cron.php`, `class-qt-dashboard.php`, `class-qt-integrations.php`, `class-qt-pages.php`, `class-qt-referrers.php`, `class-qt-settings.php`, `class-qt-tracker.php`, `helpers.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-traffic/quick_traffic.md`

```markdown
# Quick Traffic -- Visual To‑Do

## Dashboard

-   Change Apply button to blue with white text

## Integrations

-   Add left-side padding to labels
```

#### Source: `quickplugins/quick-traffic/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-traffic/README.md`

```markdown
# quick traffic

Full edition of quick traffic

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

### 24.19 Quick Variations (`quick-variations`)

- **Plugin URI:** n/a
- **Description:** Generate WooCommerce variable product variations quickly from configured product attributes.
- **Version:** 1.0.0
- **Author:** QuickWoo by Robbie Calvin
- **Desktop module key:** `quick-variations`
- **Toolbar wired:** yes (label: Variations, icon: `/icons/quickvariation.png`, toolbar action: `open`)
- **Desktop actions wired:** `create-variations`, `generate-combinations`, `list-variable-products`, `update-variation`
- **Connector actions supported:** `create-variations`, `generate-combinations`, `list-variable-products`, `open`, `update-variation`

**Folder inventory**
- `includes/`: 2 file(s)
  - `class-qv-activator.php`, `class-qv-admin.php`
- `assets/`: 0 file(s)
- `templates/`: 0 file(s)
- `dropins/`: 0 file(s)

**Embedded local docs**

#### Source: `quickplugins/quick-variations/quick_variations.md`

```markdown
# Quick Variations -- Visual To‑Do

## Generator Screen

-   Change to blue buttons with white text:
    -   Add Product Bulk
    -   Remove
    -   Add Attribute
    -   Generate Combinations

## Settings Page

-   Move Activate / Deactivate License buttons below license input
-   Stack vertically
-   Make both blue with white text
```

#### Source: `quickplugins/quick-variations/read.md`
_Duplicate-equivalent docs omitted from inline body:_ `quickplugins/quick-variations/README.md`

```markdown
# quick variations

Full edition of quick variations

## Version
- 1.0.0

## Author
- QuickWoo by Robbie Calvin

## Full Edition Scope
- This is the full plugin build.
- Premium features and integration pathways are included.
- Intended for production deployments.

## Requirements
- WordPress 6.0+ (or plugin-declared minimum)
- PHP 7.4+ (or plugin-declared minimum)
- WooCommerce when required by this plugin

## Installation
1. In WordPress Admin, go to Plugins -> Add New -> Upload Plugin.
2. Upload this plugin folder as a zip.
3. Activate the plugin.
4. Open the plugin menu in wp-admin and configure settings.

## Support
- Website: https://quickwoo.pro

## License
- GPLv2 or later (per plugin header/license file if included).
```

<!-- PLUGIN_CAPABILITY_APPENDIX_END -->
