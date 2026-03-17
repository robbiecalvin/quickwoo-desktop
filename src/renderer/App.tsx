import { ChangeEvent, FormEvent, ReactElement, useEffect, useMemo, useRef, useState } from "react";
import type {
  ConnectorAuditLog,
  ConnectorHealth,
  ConnectorModuleActionResult,
  ConnectorModules,
  DashboardStats,
  PluginListResult,
  SiteContent,
  StoreRecord,
  WooApiOrder
} from "../shared/types";

type ConnectionFormState = {
  storeName: string;
  storeUrl: string;
  consumerKey: string;
  consumerSecret: string;
  wpUsername: string;
  wpApplicationPassword: string;
};

type AppMode = "store" | "site";
type FeedbackLevel = "info" | "success" | "error";
type ToolbarPluginIcon = { key: string; label: string; src: string; action: string };
type PluginSurfaceTheme = { title: string; subtitle: string; accent: string };
type ImporterEntity = "posts" | "pages" | "products";
type QuickVariationAttributeDef = { name: string; values: string[] };
type QuickVariationGeneratedRow = {
  combo: Record<string, string>;
  regularPrice: string;
  sku: string;
  stockQuantity: number | string;
};
type FeedbackItem = {
  id: number;
  scope: string;
  level: FeedbackLevel;
  message: string;
  createdAt: string;
};
type OperationQueueStatus = "running" | "success" | "error" | "canceled";
type OperationRetryPayload =
  | {
      type: "module-action";
      storeId: string;
      moduleKey: string;
      action: string;
      payload?: Record<string, unknown>;
    }
  | {
      type: "toolbar-open";
      storeId: string;
      moduleKey: string;
      action: string;
    };
type OperationQueueItem = {
  id: number;
  operationKey?: string;
  scope: string;
  label: string;
  status: OperationQueueStatus;
  startedAt: string;
  endedAt?: string;
  message?: string;
  retry?: OperationRetryPayload;
};
type PluginStatusUndoState = {
  plugin: string;
  previousStatus: "active" | "inactive";
  expiresAt: number;
};
type TimelineSeverity = "info" | "warning" | "error";
type TimelineScope = "site" | "store" | "system";
type TimelineAction = "open-site" | "open-store" | "open-plugins" | "open-operations";
type TimelineEvent = {
  id: string;
  timestamp: string;
  source: string;
  scope: TimelineScope;
  severity: TimelineSeverity;
  title: string;
  detail: string;
  jumpTo?: TimelineAction;
};
type ActionableCard = {
  id: string;
  severity: TimelineSeverity;
  title: string;
  changed: string;
  impact: string;
  ctaLabel: string;
  ctaAction: TimelineAction;
};
type HealthIssue = {
  id: string;
  severity: TimelineSeverity;
  title: string;
  detail: string;
  actionLabel: string;
  jumpTo: TimelineAction;
};
type RolePreset = "owner" | "content-manager" | "store-manager";
type SavedView = {
  name: string;
  mode: AppMode;
  timelineScopeFilter: "all" | TimelineScope;
  timelineSeverityFilter: "all" | TimelineSeverity;
  timelineSearchTerm: string;
  ordersSearchTerm: string;
  pluginsSearchTerm: string;
  sitePagesSearchTerm: string;
  sitePostsSearchTerm: string;
};
type NotificationItem = {
  id: string;
  severity: TimelineSeverity;
  title: string;
  detail: string;
  actionLabel: string;
  jumpTo: TimelineAction;
  source: string;
};
type QuickFindResult = {
  id: string;
  title: string;
  detail: string;
  scope: TimelineScope | "command";
  jumpTo: TimelineAction;
};
type PersistedUiState = {
  mode: AppMode;
  activeModuleKey: string | null;
  importerEntity: ImporterEntity;
  importerSelectedColumns: Record<ImporterEntity, string[]>;
  quickTrafficRange: string;
  quickTrafficStartDate: string;
  quickTrafficEndDate: string;
  quickTrafficExportEntity: string;
  quickTrafficPagePostType: string;
  quickTrafficPageSortBy: string;
  quickTrafficPageSortOrder: string;
  quickAuditExportEntity: string;
  quickSeoExportEntity: string;
  quickCodeExportEntity: string;
  quickCourseExportEntity: string;
  quickPointsExportEntity: string;
  quickScheduleExportEntity: string;
  quickShipExportEntity: string;
  quickAccountantExportEntity: string;
  quickQuotesExportStatusFilter: string;
};
type PersistedSnapshot = {
  capturedAt: string;
  store?: {
    revenue7d: number;
    orders7d: number;
    lowStockProducts: number;
  };
  site?: {
    publishedPosts: number;
    publishedPages: number;
    draftContent: number;
    pluginRiskCount: number;
    brokenLinks: number;
  };
};
type DashboardLayoutState = {
  version?: number;
  storeOrder: string[];
  siteOrder: string[];
  collapsed: Record<string, boolean>;
  hidden: Record<string, boolean>;
};
type PlanTier = "single" | "five" | "twenty";
type PendingExtensionInstall = {
  key: string;
  label: string;
  subtitle: string;
};

const initialFormState: ConnectionFormState = {
  storeName: "",
  storeUrl: "",
  consumerKey: "",
  consumerSecret: "",
  wpUsername: "",
  wpApplicationPassword: ""
};

const siteIcons: ToolbarPluginIcon[] = [
  { key: "quick-importer", label: "Quick Importer", src: "/icons/quickimporter.png", action: "open" },
  { key: "quick-mail", label: "Mail", src: "/icons/quickmail.png", action: "open" },
  { key: "quick-site", label: "Site", src: "/icons/quicksite.png", action: "open" },
  { key: "quick-course-builder", label: "Course Builder", src: "/icons/quickcourses.png", action: "open" },
  { key: "quick-audit", label: "Audit", src: "/icons/quickaudit.png", action: "open" },
  { key: "quick-seo", label: "SEO", src: "/icons/quickseo.png", action: "open" },
  { key: "quick-code", label: "Code", src: "/icons/quickcode.png", action: "open" },
  { key: "quick-traffic", label: "Traffic", src: "/icons/quicktraffic.png", action: "open" }
];

const storeIcons: ToolbarPluginIcon[] = [
  { key: "quick-add", label: "Quick Add", src: "/icons/quickadd.png", action: "open" },
  { key: "quick-edit", label: "Edit", src: "/icons/quickedit.png", action: "open" },
  { key: "quick-variations", label: "Variations", src: "/icons/quickvariation.png", action: "open" },
  { key: "quick-accountant", label: "Accountant", src: "/icons/quickaccountant.png", action: "open" },
  { key: "quick-forms", label: "Forms", src: "/icons/quickform.png", action: "open" },
  { key: "quick-quotes", label: "Quote", src: "/icons/quickquote.png", action: "open" },
  { key: "quick-schedule", label: "Schedule", src: "/icons/quickschedule.png", action: "open" },
  { key: "quick-images", label: "Images", src: "/icons/quickimage.png", action: "open" },
  { key: "quick-ship", label: "Ship", src: "/icons/quickship.png", action: "open" },
  { key: "quick-points", label: "Points", src: "/icons/quickpoint.png", action: "open" }
];

const pluginSurfaceThemes: Record<string, PluginSurfaceTheme> = {
  "quick-importer": { title: "Quick Importer", subtitle: "Import and mapping operations", accent: "#17a9a4" },
  "quick-mail": { title: "Mail", subtitle: "Email flow controls", accent: "#30a1d9" },
  "quick-site": { title: "Site", subtitle: "Content and site operations", accent: "#4d8cff" },
  "quick-course-builder": { title: "Course Builder", subtitle: "Curriculum management", accent: "#7a70ff" },
  "quick-audit": { title: "Audit", subtitle: "Scans and remediation actions", accent: "#78d8d0" },
  "quick-seo": { title: "SEO", subtitle: "Optimization controls", accent: "#4ccf96" },
  "quick-code": { title: "Code", subtitle: "Snippets and rules", accent: "#5cc6f2" },
  "quick-traffic": { title: "Traffic", subtitle: "Campaign and attribution", accent: "#59d390" },
  "quick-add": { title: "Quick Add", subtitle: "Fast product creation", accent: "#2fd072" },
  "quick-edit": { title: "Edit", subtitle: "Bulk editing controls", accent: "#3ec6aa" },
  "quick-variations": { title: "Variations", subtitle: "Variant management", accent: "#49c5d6" },
  "quick-accountant": { title: "Accountant", subtitle: "Financial operations", accent: "#2e99ff" },
  "quick-forms": { title: "Forms", subtitle: "Checkout form controls", accent: "#42bf9f" },
  "quick-quotes": { title: "Quote", subtitle: "Pricing and quote workflows", accent: "#4bb6ff" },
  "quick-schedule": { title: "Schedule", subtitle: "Timed automations", accent: "#69c9de" },
  "quick-images": { title: "Images", subtitle: "Media and optimization", accent: "#67d4c5" },
  "quick-ship": { title: "Ship", subtitle: "Shipping logic controls", accent: "#35c779" },
  "quick-points": { title: "Points", subtitle: "Loyalty and rewards", accent: "#2fb8b8" }
};

const importerColumnOptions: Record<ImporterEntity, string[]> = {
  posts: ["id", "title", "content", "status", "slug"],
  pages: ["id", "title", "content", "status", "slug"],
  products: ["id", "name", "description", "status", "regular_price", "stock_quantity", "sku"]
};

const UI_STATE_STORAGE_KEY = "quickwoo.siteUiState.v1";
const SNAPSHOT_STORAGE_KEY = "quickwoo.snapshot.v1";
const SAVED_VIEWS_STORAGE_KEY = "quickwoo.savedViews.v1";
const DISMISSED_NOTIFICATIONS_STORAGE_KEY = "quickwoo.dismissedNotifications.v1";
const DASHBOARD_LAYOUT_STORAGE_KEY = "quickwoo.dashboardLayout.v1";
const EXTENSION_STATE_STORAGE_KEY = "quickwoo.extensionState.v1";
const FEEDBACK_LIMIT = 60;
const OPERATION_QUEUE_LIMIT = 40;
const PLAN_LIMITS: Record<PlanTier, number> = { single: 1, five: 5, twenty: 20 };
const DASHBOARD_LAYOUT_VERSION = 2;

const DEFAULT_STORE_VISIBLE_SECTIONS = new Set<string>([
  "customer-insights",
  "orders-summary",
  "store-snapshot",
  "launch-opera",
  "products",
  "notifications",
  "health-center",
  "reviews",
  "quick-find"
]);

const DEFAULT_SITE_VISIBLE_SECTIONS = new Set<string>([
  "health-center",
  "pages",
  "site-snapshot",
  "launch-auxil",
  "posts",
  "notifications",
  "quick-find",
  "courses",
  "plugin-management"
]);
const DEFAULT_STORE_SECTION_ORDER = [
  "customer-insights",
  "orders-summary",
  "store-snapshot",
  "launch-opera",
  "products",
  "notifications",
  "health-center",
  "reviews",
  "quick-find",
  "change-feed",
  "views-presets",
  "operations",
  "timeline",
  "action-center",
  "daily-brief",
  "plugin-surface",
  "diagnostics",
  "recent-orders"
] as const;
const DEFAULT_SITE_SECTION_ORDER = [
  "health-center",
  "pages",
  "site-snapshot",
  "launch-auxil",
  "posts",
  "notifications",
  "quick-find",
  "courses",
  "plugin-management",
  "content-performance",
  "change-feed",
  "views-presets",
  "operations",
  "timeline",
  "action-center",
  "daily-brief",
  "plugin-surface",
  "diagnostics"
] as const;

const buildDefaultHiddenMap = (modeKey: AppMode): Record<string, boolean> => {
  const order = modeKey === "store" ? DEFAULT_STORE_SECTION_ORDER : DEFAULT_SITE_SECTION_ORDER;
  const visibleSet = modeKey === "store" ? DEFAULT_STORE_VISIBLE_SECTIONS : DEFAULT_SITE_VISIBLE_SECTIONS;
  return order.reduce<Record<string, boolean>>((acc, id) => {
    acc[`${modeKey}:${id}`] = !visibleSet.has(id);
    return acc;
  }, {});
};

const textToBase64 = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
};

const parseVariationAttributeDefs = (input: string): QuickVariationAttributeDef[] => {
  const lines = input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const defs: QuickVariationAttributeDef[] = [];
  for (const line of lines) {
    const [namePart, valuesPart] = line.split(":");
    const name = (namePart ?? "").trim();
    const values = (valuesPart ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    if (!name || values.length === 0) {
      continue;
    }

    defs.push({ name, values });
  }

  return defs;
};

const formatCurrencyCompact = (value: number, currency = "USD"): string => {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0
  }).format(value);
};

const safePathname = (urlValue: string): string => {
  try {
    return new URL(urlValue).pathname || "/";
  } catch {
    return urlValue.startsWith("/") ? urlValue : `/${urlValue}`;
  }
};

const useDebouncedValue = <T,>(value: T, delayMs: number): T => {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(value);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
};

export const App = (): ReactElement => {
  const [mode, setMode] = useState<AppMode>("store");
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [activeStoreId, setActiveStoreId] = useState<string>("");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [orders, setOrders] = useState<WooApiOrder[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContent | null>(null);
  const [plugins, setPlugins] = useState<PluginListResult | null>(null);
  const [connectorHealth, setConnectorHealth] = useState<ConnectorHealth | null>(null);
  const [connectorModules, setConnectorModules] = useState<ConnectorModules | null>(null);
  const [connectorAuditLog, setConnectorAuditLog] = useState<ConnectorAuditLog | null>(null);
  const [siteTrafficTopPages, setSiteTrafficTopPages] = useState<Array<Record<string, unknown>>>([]);
  const [siteTrafficRangeLabel, setSiteTrafficRangeLabel] = useState<string>("7d");
  const [currentBrokenLinksCount, setCurrentBrokenLinksCount] = useState<number>(0);
  const [previousSnapshot, setPreviousSnapshot] = useState<PersistedSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isDisconnecting, setIsDisconnecting] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false);
  const [showToolStrip, setShowToolStrip] = useState<boolean>(false);
  const [showAdvancedPluginControls, setShowAdvancedPluginControls] = useState<boolean>(false);
  const [focusLayoutEnabled, setFocusLayoutEnabled] = useState<boolean>(false);
  const [storeSectionOrder, setStoreSectionOrder] = useState<string[]>([...DEFAULT_STORE_SECTION_ORDER]);
  const [siteSectionOrder, setSiteSectionOrder] = useState<string[]>([...DEFAULT_SITE_SECTION_ORDER]);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [draggingSection, setDraggingSection] = useState<{ mode: AppMode; id: string } | null>(null);
  const [dragOverSectionKey, setDragOverSectionKey] = useState<string>("");
  const [dragInsertPosition, setDragInsertPosition] = useState<"before" | "after">("before");
  const [hiddenSections, setHiddenSections] = useState<Record<string, boolean>>({});
  const [showConnectedSitesMenu, setShowConnectedSitesMenu] = useState<boolean>(false);
  const [showSectionVisibilityMenu, setShowSectionVisibilityMenu] = useState<boolean>(false);
  const [planTier] = useState<PlanTier>("five");
  const [installedExtensions, setInstalledExtensions] = useState<Record<string, boolean>>({});
  const [pendingExtensionInstall, setPendingExtensionInstall] = useState<PendingExtensionInstall | null>(null);
  const [feedbackLog, setFeedbackLog] = useState<FeedbackItem[]>([]);
  const [operationQueue, setOperationQueue] = useState<OperationQueueItem[]>([]);
  const [activeActionIndicator, setActiveActionIndicator] = useState<{ moduleKey: string; label: string } | null>(null);
  const [operationsSearchTerm, setOperationsSearchTerm] = useState<string>("");
  const [ordersSearchTerm, setOrdersSearchTerm] = useState<string>("");
  const [pluginsSearchTerm, setPluginsSearchTerm] = useState<string>("");
  const [sitePagesSearchTerm, setSitePagesSearchTerm] = useState<string>("");
  const [sitePostsSearchTerm, setSitePostsSearchTerm] = useState<string>("");
  const [timelineSearchTerm, setTimelineSearchTerm] = useState<string>("");
  const [timelineScopeFilter, setTimelineScopeFilter] = useState<"all" | TimelineScope>("all");
  const [timelineSeverityFilter, setTimelineSeverityFilter] = useState<"all" | TimelineSeverity>("all");
  const [quickFindQuery, setQuickFindQuery] = useState<string>("");
  const [selectedRolePreset, setSelectedRolePreset] = useState<RolePreset>("owner");
  const [savedViews, setSavedViews] = useState<SavedView[]>([]);
  const [savedViewName, setSavedViewName] = useState<string>("");
  const [dismissedNotifications, setDismissedNotifications] = useState<string[]>([]);
  const [briefCopyStatus, setBriefCopyStatus] = useState<string>("");
  const [visibleOrderCount, setVisibleOrderCount] = useState<number>(50);
  const [visiblePluginCount, setVisiblePluginCount] = useState<number>(80);
  const [visibleOperationCount, setVisibleOperationCount] = useState<number>(40);
  const [visibleTimelineCount, setVisibleTimelineCount] = useState<number>(40);
  const [visibleNotificationCount, setVisibleNotificationCount] = useState<number>(8);
  const [visibleQuickFindCount, setVisibleQuickFindCount] = useState<number>(10);
  const [form, setForm] = useState<ConnectionFormState>(initialFormState);
  const [pluginSlug, setPluginSlug] = useState<string>("");
  const [selectedPluginKeys, setSelectedPluginKeys] = useState<string[]>([]);
  const [pluginStatusUndo, setPluginStatusUndo] = useState<PluginStatusUndoState[]>([]);
  const [showConnectForm, setShowConnectForm] = useState<boolean>(true);
  const [activeModuleKey, setActiveModuleKey] = useState<string | null>(null);
  const [activeModuleResult, setActiveModuleResult] = useState<ConnectorModuleActionResult | null>(null);
  const [importerEntity, setImporterEntity] = useState<ImporterEntity>("posts");
  const [importerExportStep, setImporterExportStep] = useState<"select" | "columns">("select");
  const [importerSelectedColumns, setImporterSelectedColumns] = useState<Record<ImporterEntity, string[]>>({
    posts: [...importerColumnOptions.posts],
    pages: [...importerColumnOptions.pages],
    products: [...importerColumnOptions.products]
  });
  const [importerUploadBase64, setImporterUploadBase64] = useState<string>("");
  const [importerUploadName, setImporterUploadName] = useState<string>("");
  const [importerMaxUploadMb, setImporterMaxUploadMb] = useState<string>("10");
  const [importerBatchSize, setImporterBatchSize] = useState<string>("50");
  const [importerAutoCreateTerms, setImporterAutoCreateTerms] = useState<boolean>(true);
  const [importerDefaultImportMode, setImporterDefaultImportMode] = useState<string>("update_create");
  const [importerDefaultMatchingKey, setImporterDefaultMatchingKey] = useState<string>("id");
  const [importerDefaultDelimiter, setImporterDefaultDelimiter] = useState<string>(",");
  const [importerUtf8Bom, setImporterUtf8Bom] = useState<boolean>(false);
  const [importerDebugMode, setImporterDebugMode] = useState<boolean>(false);
  const [importerScheduledExportsEnabled, setImporterScheduledExportsEnabled] = useState<boolean>(false);
  const [importerTemplateGroup, setImporterTemplateGroup] = useState<string>("export");
  const [importerTemplateName, setImporterTemplateName] = useState<string>("");
  const [quickSiteDraftTitle, setQuickSiteDraftTitle] = useState<string>("");
  const [quickSiteDraftContent, setQuickSiteDraftContent] = useState<string>("");
  const [quickSitePurgeUrl, setQuickSitePurgeUrl] = useState<string>("");
  const [quickSiteImportName, setQuickSiteImportName] = useState<string>("");
  const [quickSiteImportBase64, setQuickSiteImportBase64] = useState<string>("");
  const [quickSitePageCacheEnabled, setQuickSitePageCacheEnabled] = useState<boolean>(true);
  const [quickSiteSafeMode, setQuickSiteSafeMode] = useState<boolean>(false);
  const [quickSiteCacheSearch, setQuickSiteCacheSearch] = useState<boolean>(false);
  const [quickSiteSplitDevice, setQuickSiteSplitDevice] = useState<boolean>(false);
  const [quickSiteSplitLanguage, setQuickSiteSplitLanguage] = useState<boolean>(false);
  const [quickSiteAddCacheHeaders, setQuickSiteAddCacheHeaders] = useState<boolean>(false);
  const [quickSiteDisableEtagHeader, setQuickSiteDisableEtagHeader] = useState<boolean>(false);
  const [quickSitePurgeOnCommentChange, setQuickSitePurgeOnCommentChange] = useState<boolean>(false);
  const [quickSiteDebugLog, setQuickSiteDebugLog] = useState<boolean>(false);
  const [quickSiteDropinEnabled, setQuickSiteDropinEnabled] = useState<boolean>(true);
  const [quickSiteCacheTtl, setQuickSiteCacheTtl] = useState<string>("600");
  const [quickSiteHeartbeatAdmin, setQuickSiteHeartbeatAdmin] = useState<string>("60");
  const [quickSiteHeartbeatEditor, setQuickSiteHeartbeatEditor] = useState<string>("60");
  const [quickSiteHeartbeatFront, setQuickSiteHeartbeatFront] = useState<string>("120");
  const [quickSiteDisableEmojis, setQuickSiteDisableEmojis] = useState<boolean>(true);
  const [quickSiteDisableEmbeds, setQuickSiteDisableEmbeds] = useState<boolean>(true);
  const [quickSiteRemoveAssetQueryStrings, setQuickSiteRemoveAssetQueryStrings] = useState<boolean>(false);
  const [quickSiteLazyloadImages, setQuickSiteLazyloadImages] = useState<boolean>(false);
  const [quickSiteDeferJs, setQuickSiteDeferJs] = useState<boolean>(false);
  const [quickSiteMinifyAssets, setQuickSiteMinifyAssets] = useState<boolean>(false);
  const [quickSiteDbCleanupEnabled, setQuickSiteDbCleanupEnabled] = useState<boolean>(false);
  const [quickSiteDbOptimizeTables, setQuickSiteDbOptimizeTables] = useState<boolean>(false);
  const [quickSiteDbDeleteRevisionsDays, setQuickSiteDbDeleteRevisionsDays] = useState<string>("30");
  const [quickSiteDbDeleteAutodraftDays, setQuickSiteDbDeleteAutodraftDays] = useState<string>("14");
  const [quickSiteDbDeleteTrashDays, setQuickSiteDbDeleteTrashDays] = useState<string>("14");
  const [quickSiteQueryWhitelist, setQuickSiteQueryWhitelist] = useState<string>("gclid\nfbclid");
  const [quickSiteIgnoreQueryPrefixes, setQuickSiteIgnoreQueryPrefixes] = useState<string>("utm_");
  const [quickSiteExcludeUrls, setQuickSiteExcludeUrls] = useState<string>("/cart\n/checkout\n/my-account\n/wp-json/");
  const [quickSiteExcludeCookies, setQuickSiteExcludeCookies] = useState<string>(
    "woocommerce_items_in_cart\nwoocommerce_cart_hash\nwp_woocommerce_session_\nwordpress_logged_in_\ncomment_author_"
  );
  const [quickSiteExcludeUserAgents, setQuickSiteExcludeUserAgents] = useState<string>("");
  const [quickSitePreloadAssets, setQuickSitePreloadAssets] = useState<string>("");
  const [quickSiteDeferExcludes, setQuickSiteDeferExcludes] = useState<string>("jquery\njquery-core\njquery-migrate");
  const [quickSiteMinifyExcludes, setQuickSiteMinifyExcludes] = useState<string>("");
  const [quickSiteIntegrationSeo, setQuickSiteIntegrationSeo] = useState<boolean>(false);
  const [quickSiteIntegrationAudit, setQuickSiteIntegrationAudit] = useState<boolean>(false);
  const [quickSiteIntegrationCode, setQuickSiteIntegrationCode] = useState<boolean>(false);
  const [quickSiteIntegrationTraffic, setQuickSiteIntegrationTraffic] = useState<boolean>(false);
  const [quickPointsUserId, setQuickPointsUserId] = useState<string>("");
  const [quickPointsAmount, setQuickPointsAmount] = useState<string>("10");
  const [quickPointsReason, setQuickPointsReason] = useState<string>("");
  const [quickPointsTxUserId, setQuickPointsTxUserId] = useState<string>("");
  const [quickPointsTxType, setQuickPointsTxType] = useState<string>("");
  const [quickPointsTxDateFrom, setQuickPointsTxDateFrom] = useState<string>("");
  const [quickPointsTxDateTo, setQuickPointsTxDateTo] = useState<string>("");
  const [quickPointsTxPage, setQuickPointsTxPage] = useState<string>("1");
  const [quickPointsTxPerPage, setQuickPointsTxPerPage] = useState<string>("20");
  const [quickPointsTierId, setQuickPointsTierId] = useState<string>("");
  const [quickPointsTierName, setQuickPointsTierName] = useState<string>("");
  const [quickPointsTierThreshold, setQuickPointsTierThreshold] = useState<string>("0");
  const [quickPointsTierMultiplier, setQuickPointsTierMultiplier] = useState<string>("1");
  const [quickPointsTierExclusiveDiscount, setQuickPointsTierExclusiveDiscount] = useState<string>("0");
  const [quickPointsTierRedemptionBonus, setQuickPointsTierRedemptionBonus] = useState<string>("0");
  const [quickPointsTierFreeShipping, setQuickPointsTierFreeShipping] = useState<boolean>(false);
  const [quickPointsTierEarlySale, setQuickPointsTierEarlySale] = useState<boolean>(false);
  const [quickPointsExportEntity, setQuickPointsExportEntity] = useState<string>("transactions");
  const [quickPointsPointsPerCurrency, setQuickPointsPointsPerCurrency] = useState<string>("1");
  const [quickPointsRedemptionEnabled, setQuickPointsRedemptionEnabled] = useState<boolean>(true);
  const [quickPointsRedemptionPoints, setQuickPointsRedemptionPoints] = useState<string>("100");
  const [quickPointsRedemptionValue, setQuickPointsRedemptionValue] = useState<string>("1");
  const [quickPointsExpiryEnabled, setQuickPointsExpiryEnabled] = useState<boolean>(false);
  const [quickPointsExpiryDays, setQuickPointsExpiryDays] = useState<string>("365");
  const [quickPointsMaxRedeemPerOrder, setQuickPointsMaxRedeemPerOrder] = useState<string>("0");
  const [quickPointsMinCartTotalForRedeem, setQuickPointsMinCartTotalForRedeem] = useState<string>("0");
  const [quickPointsOrderStatusTrigger, setQuickPointsOrderStatusTrigger] = useState<string>("completed");
  const [quickPointsEnableTiers, setQuickPointsEnableTiers] = useState<boolean>(false);
  const [quickPointsEnableReferrals, setQuickPointsEnableReferrals] = useState<boolean>(false);
  const [quickPointsEnableActivityRewards, setQuickPointsEnableActivityRewards] = useState<boolean>(false);
  const [quickCourseTitle, setQuickCourseTitle] = useState<string>("");
  const [quickCourseDescription, setQuickCourseDescription] = useState<string>("");
  const [quickCourseModuleTitle, setQuickCourseModuleTitle] = useState<string>("");
  const [quickCourseModuleContent, setQuickCourseModuleContent] = useState<string>("");
  const [quickCourseModuleCourseId, setQuickCourseModuleCourseId] = useState<string>("");
  const [quickCourseTestTitle, setQuickCourseTestTitle] = useState<string>("");
  const [quickCourseTestQuestionsJson, setQuickCourseTestQuestionsJson] = useState<string>(
    '[{"question":"Question 1","answers":["A","B"],"correctIndex":0}]'
  );
  const [quickCourseStatusCourseId, setQuickCourseStatusCourseId] = useState<string>("");
  const [quickCourseStatusValue, setQuickCourseStatusValue] = useState<string>("draft");
  const [quickCourseExportEntity, setQuickCourseExportEntity] = useState<string>("courses");
  const [quickAddName, setQuickAddName] = useState<string>("");
  const [quickAddPrice, setQuickAddPrice] = useState<string>("");
  const [quickAddSku, setQuickAddSku] = useState<string>("");
  const [quickAddStock, setQuickAddStock] = useState<string>("");
  const [quickVariationId, setQuickVariationId] = useState<string>("");
  const [quickVariationPrice, setQuickVariationPrice] = useState<string>("");
  const [quickVariationSku, setQuickVariationSku] = useState<string>("");
  const [quickVariationStock, setQuickVariationStock] = useState<string>("");
  const [quickVariationStatus, setQuickVariationStatus] = useState<string>("publish");
  const [quickVariationGeneratorProductId, setQuickVariationGeneratorProductId] = useState<string>("");
  const [quickVariationAttributeLines, setQuickVariationAttributeLines] = useState<string>("Color: Red, Blue\nSize: S, M");
  const [quickVariationDefaultPrice, setQuickVariationDefaultPrice] = useState<string>("");
  const [quickVariationDefaultStock, setQuickVariationDefaultStock] = useState<string>("");
  const [quickVariationSkuPrefix, setQuickVariationSkuPrefix] = useState<string>("");
  const [quickVariationRowsJson, setQuickVariationRowsJson] = useState<string>("");
  const [quickFormsName, setQuickFormsName] = useState<string>("");
  const [quickFormsFormId, setQuickFormsFormId] = useState<string>("");
  const [quickFormsSlug, setQuickFormsSlug] = useState<string>("");
  const [quickFormsStatus, setQuickFormsStatus] = useState<string>("draft");
  const [quickFormsFieldDefs, setQuickFormsFieldDefs] = useState<string>("email:Email:text:true");
  const [quickFormsQuoteType, setQuickFormsQuoteType] = useState<string>("");
  const [quickFormsSuccessMessage, setQuickFormsSuccessMessage] = useState<string>("Thank you! Your submission has been received.");
  const [quickFormsRecipients, setQuickFormsRecipients] = useState<string>("");
  const [quickFormsSubmissionMode, setQuickFormsSubmissionMode] = useState<string>("capture_only");
  const [quickFormsSubmissionFormId, setQuickFormsSubmissionFormId] = useState<string>("");
  const [quickFormsSubmissionStatus, setQuickFormsSubmissionStatus] = useState<string>("");
  const [quickFormsSubmissionPage, setQuickFormsSubmissionPage] = useState<string>("1");
  const [quickFormsSubmissionPerPage, setQuickFormsSubmissionPerPage] = useState<string>("20");
  const [quickFormsSubmissionDataJson, setQuickFormsSubmissionDataJson] = useState<string>('{"email":"customer@example.com"}');
  const [quickQuotesCustomerName, setQuickQuotesCustomerName] = useState<string>("");
  const [quickQuotesCustomerEmail, setQuickQuotesCustomerEmail] = useState<string>("");
  const [quickQuotesQuoteId, setQuickQuotesQuoteId] = useState<string>("");
  const [quickQuotesProjectType, setQuickQuotesProjectType] = useState<string>("General");
  const [quickQuotesProductId, setQuickQuotesProductId] = useState<string>("");
  const [quickQuotesQuantity, setQuickQuotesQuantity] = useState<string>("1");
  const [quickQuotesTaxPercent, setQuickQuotesTaxPercent] = useState<string>("0");
  const [quickQuotesDiscountPercent, setQuickQuotesDiscountPercent] = useState<string>("0");
  const [quickQuotesPaymentMode, setQuickQuotesPaymentMode] = useState<string>("full");
  const [quickQuotesPaymentPercent, setQuickQuotesPaymentPercent] = useState<string>("100");
  const [quickQuotesLineItemsJson, setQuickQuotesLineItemsJson] = useState<string>("");
  const [quickQuotesStatusAction, setQuickQuotesStatusAction] = useState<string>("pending");
  const [quickQuotesExportStatusFilter, setQuickQuotesExportStatusFilter] = useState<string>("");
  const [quickQuotesDefaultTaxPercent, setQuickQuotesDefaultTaxPercent] = useState<string>("0");
  const [quickQuotesDefaultDiscountPercent, setQuickQuotesDefaultDiscountPercent] = useState<string>("0");
  const [quickQuotesNotificationsEnabled, setQuickQuotesNotificationsEnabled] = useState<boolean>(false);
  const [quickQuotesNotificationEmail, setQuickQuotesNotificationEmail] = useState<string>("");
  const [quickQuotesNote, setQuickQuotesNote] = useState<string>("");
  const [quickScheduleName, setQuickScheduleName] = useState<string>("");
  const [quickScheduleJobIdInput, setQuickScheduleJobIdInput] = useState<string>("");
  const [quickScheduleFrequency, setQuickScheduleFrequency] = useState<string>("daily");
  const [quickScheduleRunAtUtc, setQuickScheduleRunAtUtc] = useState<string>("");
  const [quickScheduleStatus, setQuickScheduleStatus] = useState<string>("active");
  const [quickScheduleTarget, setQuickScheduleTarget] = useState<string>("site");
  const [quickScheduleExportEntity, setQuickScheduleExportEntity] = useState<string>("jobs");
  const [quickScheduleAdminEmail, setQuickScheduleAdminEmail] = useState<string>("");
  const [quickScheduleConsultationFee, setQuickScheduleConsultationFee] = useState<string>("99");
  const [quickScheduleStripeFeePercent, setQuickScheduleStripeFeePercent] = useState<string>("2.9");
  const [quickScheduleStripeFeeFixed, setQuickScheduleStripeFeeFixed] = useState<string>("0.3");
  const [quickScheduleQuoteIntegration, setQuickScheduleQuoteIntegration] = useState<boolean>(true);
  const [quickScheduleFormsIntegration, setQuickScheduleFormsIntegration] = useState<boolean>(true);
  const [quickScheduleAppointmentId, setQuickScheduleAppointmentId] = useState<string>("");
  const [quickScheduleAppointmentQuoteId, setQuickScheduleAppointmentQuoteId] = useState<string>("");
  const [quickScheduleAppointmentClientName, setQuickScheduleAppointmentClientName] = useState<string>("");
  const [quickScheduleAppointmentClientEmail, setQuickScheduleAppointmentClientEmail] = useState<string>("");
  const [quickScheduleAppointmentClientPhone, setQuickScheduleAppointmentClientPhone] = useState<string>("");
  const [quickScheduleAppointmentAtUtc, setQuickScheduleAppointmentAtUtc] = useState<string>("");
  const [quickScheduleAppointmentQuoteDueToday, setQuickScheduleAppointmentQuoteDueToday] = useState<string>("0");
  const [quickScheduleAppointmentStatus, setQuickScheduleAppointmentStatus] = useState<string>("pending");
  const [quickScheduleAppointmentNotes, setQuickScheduleAppointmentNotes] = useState<string>("");
  const [quickScheduleAppointmentFilterStatus, setQuickScheduleAppointmentFilterStatus] = useState<string>("");
  const [quickScheduleAppointmentPage, setQuickScheduleAppointmentPage] = useState<string>("1");
  const [quickScheduleAppointmentPerPage, setQuickScheduleAppointmentPerPage] = useState<string>("20");
  const [quickImagesAttachmentId, setQuickImagesAttachmentId] = useState<string>("");
  const [quickImagesAltText, setQuickImagesAltText] = useState<string>("");
  const [quickImagesWatermarkId, setQuickImagesWatermarkId] = useState<string>("");
  const [quickImagesLogoId, setQuickImagesLogoId] = useState<string>("");
  const [quickImagesBatchRows, setQuickImagesBatchRows] = useState<string>("");
  const [quickShipOrderId, setQuickShipOrderId] = useState<string>("");
  const [quickShipShipmentIdInput, setQuickShipShipmentIdInput] = useState<string>("");
  const [quickShipCarrier, setQuickShipCarrier] = useState<string>("");
  const [quickShipTrackingNumber, setQuickShipTrackingNumber] = useState<string>("");
  const [quickShipStatus, setQuickShipStatus] = useState<string>("label_created");
  const [quickShipRuleId, setQuickShipRuleId] = useState<string>("");
  const [quickShipRuleName, setQuickShipRuleName] = useState<string>("");
  const [quickShipRuleMethodType, setQuickShipRuleMethodType] = useState<string>("flat_rate");
  const [quickShipRuleAmount, setQuickShipRuleAmount] = useState<string>("0");
  const [quickShipRulePriority, setQuickShipRulePriority] = useState<string>("100");
  const [quickShipRuleEnabled, setQuickShipRuleEnabled] = useState<boolean>(true);
  const [quickShipRuleTaxable, setQuickShipRuleTaxable] = useState<boolean>(false);
  const [quickShipRuleConditionsJson, setQuickShipRuleConditionsJson] = useState<string>("{}");
  const [quickShipPresetId, setQuickShipPresetId] = useState<string>("simple_flat_free");
  const [quickShipExportEntity, setQuickShipExportEntity] = useState<string>("shipments");
  const [quickShipMatchingMode, setQuickShipMatchingMode] = useState<string>("first_match");
  const [quickShipFallbackRate, setQuickShipFallbackRate] = useState<string>("0");
  const [quickShipTaxableSetting, setQuickShipTaxableSetting] = useState<boolean>(false);
  const [quickShipHideOtherMethods, setQuickShipHideOtherMethods] = useState<boolean>(false);
  const [quickAccountantType, setQuickAccountantType] = useState<string>("expense");
  const [quickAccountantAmount, setQuickAccountantAmount] = useState<string>("");
  const [quickAccountantNote, setQuickAccountantNote] = useState<string>("");
  const [quickAccountantCategoryName, setQuickAccountantCategoryName] = useState<string>("");
  const [quickAccountantCategoryType, setQuickAccountantCategoryType] = useState<string>("expense");
  const [quickAccountantBudgetName, setQuickAccountantBudgetName] = useState<string>("");
  const [quickAccountantBudgetAmount, setQuickAccountantBudgetAmount] = useState<string>("");
  const [quickAccountantBudgetCategory, setQuickAccountantBudgetCategory] = useState<string>("");
  const [quickAccountantReportFromUtc, setQuickAccountantReportFromUtc] = useState<string>("");
  const [quickAccountantReportToUtc, setQuickAccountantReportToUtc] = useState<string>("");
  const [quickAccountantExportEntity, setQuickAccountantExportEntity] = useState<string>("entries");
  const [quickEditProductId, setQuickEditProductId] = useState<string>("");
  const [quickEditName, setQuickEditName] = useState<string>("");
  const [quickEditPrice, setQuickEditPrice] = useState<string>("");
  const [quickEditSku, setQuickEditSku] = useState<string>("");
  const [quickEditStock, setQuickEditStock] = useState<string>("");
  const [quickEditStatus, setQuickEditStatus] = useState<string>("draft");
  const [quickEditSearch, setQuickEditSearch] = useState<string>("");
  const [quickEditFilterStatus, setQuickEditFilterStatus] = useState<string>("all");
  const [quickEditPage, setQuickEditPage] = useState<string>("1");
  const [quickEditPerPage, setQuickEditPerPage] = useState<string>("20");
  const [quickEditBulkPrice, setQuickEditBulkPrice] = useState<string>("");
  const [quickEditBulkSku, setQuickEditBulkSku] = useState<string>("");
  const [quickEditBulkStock, setQuickEditBulkStock] = useState<string>("");
  const [quickEditBulkStatus, setQuickEditBulkStatus] = useState<string>("publish");
  const [quickEditSelectedIds, setQuickEditSelectedIds] = useState<number[]>([]);
  const [quickCodeTitle, setQuickCodeTitle] = useState<string>("");
  const [quickCodeSnippetId, setQuickCodeSnippetId] = useState<string>("");
  const [quickCodeStatus, setQuickCodeStatus] = useState<string>("draft");
  const [quickCodeLanguage, setQuickCodeLanguage] = useState<string>("php");
  const [quickCodeEnabled, setQuickCodeEnabled] = useState<boolean>(true);
  const [quickCodeSnippet, setQuickCodeSnippet] = useState<string>("");
  const [quickCodeConditionsJson, setQuickCodeConditionsJson] = useState<string>("{}");
  const [quickCodeExportEntity, setQuickCodeExportEntity] = useState<string>("snippets");
  const [quickCodeEnableGlobal, setQuickCodeEnableGlobal] = useState<boolean>(true);
  const [quickCodeEnablePerPage, setQuickCodeEnablePerPage] = useState<boolean>(true);
  const [quickCodeDefaultCssLocation, setQuickCodeDefaultCssLocation] = useState<string>("head");
  const [quickCodeDefaultJsLocation, setQuickCodeDefaultJsLocation] = useState<string>("body_close");
  const [quickCodeBodyOpenFallback, setQuickCodeBodyOpenFallback] = useState<boolean>(false);
  const [quickCodeDisableAll, setQuickCodeDisableAll] = useState<boolean>(false);
  const [quickCodeExcludeAdmins, setQuickCodeExcludeAdmins] = useState<boolean>(false);
  const [quickCodeRespectDnt, setQuickCodeRespectDnt] = useState<boolean>(false);
  const [quickCodeDisableOnPreview, setQuickCodeDisableOnPreview] = useState<boolean>(true);
  const [quickMailTo, setQuickMailTo] = useState<string>("");
  const [quickMailSubject, setQuickMailSubject] = useState<string>("Quick Mail Test");
  const [quickMailMessage, setQuickMailMessage] = useState<string>("This is a Quick Mail test from QuickWoo Desktop.");
  const [quickMailProvider, setQuickMailProvider] = useState<string>("wp_mail");
  const [quickMailFromName, setQuickMailFromName] = useState<string>("");
  const [quickMailFromEmail, setQuickMailFromEmail] = useState<string>("");
  const [quickMailSmtpHost, setQuickMailSmtpHost] = useState<string>("");
  const [quickMailSmtpPort, setQuickMailSmtpPort] = useState<string>("");
  const [quickMailSmtpUser, setQuickMailSmtpUser] = useState<string>("");
  const [quickMailSmtpPass, setQuickMailSmtpPass] = useState<string>("");
  const [quickMailApiKey, setQuickMailApiKey] = useState<string>("");
  const [quickMailReplyTo, setQuickMailReplyTo] = useState<string>("");
  const [quickMailDeliveryMode, setQuickMailDeliveryMode] = useState<string>("default");
  const [quickMailQueueEnabled, setQuickMailQueueEnabled] = useState<boolean>(false);
  const [quickMailQueueBatchSize, setQuickMailQueueBatchSize] = useState<string>("20");
  const [quickMailLogBodies, setQuickMailLogBodies] = useState<boolean>(false);
  const [quickMailLogRetentionDays, setQuickMailLogRetentionDays] = useState<string>("14");
  const [quickMailFallbackToWpMail, setQuickMailFallbackToWpMail] = useState<boolean>(true);
  const [quickMailSmtpEncryption, setQuickMailSmtpEncryption] = useState<string>("tls");
  const [quickMailTemplateId, setQuickMailTemplateId] = useState<string>("");
  const [quickMailTemplateName, setQuickMailTemplateName] = useState<string>("");
  const [quickMailTemplateSlug, setQuickMailTemplateSlug] = useState<string>("");
  const [quickMailTemplateStatus, setQuickMailTemplateStatus] = useState<string>("draft");
  const [quickMailTemplateSubject, setQuickMailTemplateSubject] = useState<string>("");
  const [quickMailTemplateHtml, setQuickMailTemplateHtml] = useState<string>("<p>Hello {{user_display_name}}</p>");
  const [quickMailTemplateText, setQuickMailTemplateText] = useState<string>("");
  const [quickMailTemplateCategory, setQuickMailTemplateCategory] = useState<string>("transactional");
  const [quickMailTemplateTriggerEvent, setQuickMailTemplateTriggerEvent] = useState<string>("custom_hook");
  const [quickMailTemplateDescription, setQuickMailTemplateDescription] = useState<string>("");
  const [quickMailMappingEvent, setQuickMailMappingEvent] = useState<string>("custom_hook");
  const [quickMailMappingEnabled, setQuickMailMappingEnabled] = useState<boolean>(true);
  const [quickMailMappingTemplateId, setQuickMailMappingTemplateId] = useState<string>("");
  const [quickMailMappingRole, setQuickMailMappingRole] = useState<string>("");
  const [quickMailMappingOrderStatus, setQuickMailMappingOrderStatus] = useState<string>("");
  const [quickMailMappingUserMeta, setQuickMailMappingUserMeta] = useState<string>("");
  const [quickMailLogStatusFilter, setQuickMailLogStatusFilter] = useState<string>("");
  const [quickMailLogProviderFilter, setQuickMailLogProviderFilter] = useState<string>("");
  const [quickSeoPostId, setQuickSeoPostId] = useState<string>("");
  const [quickSeoMaxLength, setQuickSeoMaxLength] = useState<string>("155");
  const [quickSeoMetaDescriptionInput, setQuickSeoMetaDescriptionInput] = useState<string>("");
  const [quickSeoCanonicalInput, setQuickSeoCanonicalInput] = useState<string>("");
  const [quickSeoFocusKeywordInput, setQuickSeoFocusKeywordInput] = useState<string>("");
  const [quickSeoSecondaryKeywordInput, setQuickSeoSecondaryKeywordInput] = useState<string>("");
  const [quickSeoTitleInput, setQuickSeoTitleInput] = useState<string>("");
  const [quickSeoOgTitleInput, setQuickSeoOgTitleInput] = useState<string>("");
  const [quickSeoOgDescriptionInput, setQuickSeoOgDescriptionInput] = useState<string>("");
  const [quickSeoOgTypeInput, setQuickSeoOgTypeInput] = useState<string>("");
  const [quickSeoOgImageInput, setQuickSeoOgImageInput] = useState<string>("");
  const [quickSeoTwitterTitleInput, setQuickSeoTwitterTitleInput] = useState<string>("");
  const [quickSeoTwitterDescriptionInput, setQuickSeoTwitterDescriptionInput] = useState<string>("");
  const [quickSeoTwitterImageInput, setQuickSeoTwitterImageInput] = useState<string>("");
  const [quickSeoSchemaTypeInput, setQuickSeoSchemaTypeInput] = useState<string>("WebPage");
  const [quickSeoLongtailKeywordInput, setQuickSeoLongtailKeywordInput] = useState<string>("");
  const [quickSeoRobotsRuleInput, setQuickSeoRobotsRuleInput] = useState<string>("index, follow");
  const [quickSeoSitemapInput, setQuickSeoSitemapInput] = useState<string>("yes");
  const [quickSeoNoindexInput, setQuickSeoNoindexInput] = useState<boolean>(false);
  const [quickSeoRedirectFrom, setQuickSeoRedirectFrom] = useState<string>("");
  const [quickSeoRedirectTo, setQuickSeoRedirectTo] = useState<string>("");
  const [quickSeoRobotsContent, setQuickSeoRobotsContent] = useState<string>("");
  const [quickSeoExportEntity, setQuickSeoExportEntity] = useState<string>("content");
  const [quickSeoFilterType, setQuickSeoFilterType] = useState<string>("all");
  const [quickSeoSchemaEditorType, setQuickSeoSchemaEditorType] = useState<string>("WebPage");
  const [quickSeoSchemaEditorJson, setQuickSeoSchemaEditorJson] = useState<string>("");
  const [quickSeoCanonicalMode, setQuickSeoCanonicalMode] = useState<string>("default");
  const [quickTrafficBaseUrl, setQuickTrafficBaseUrl] = useState<string>("");
  const [quickTrafficSource, setQuickTrafficSource] = useState<string>("newsletter");
  const [quickTrafficMedium, setQuickTrafficMedium] = useState<string>("email");
  const [quickTrafficCampaign, setQuickTrafficCampaign] = useState<string>("");
  const [quickTrafficContent, setQuickTrafficContent] = useState<string>("");
  const [quickTrafficTerm, setQuickTrafficTerm] = useState<string>("");
  const [quickTrafficRange, setQuickTrafficRange] = useState<string>("7d");
  const [quickTrafficStartDate, setQuickTrafficStartDate] = useState<string>("");
  const [quickTrafficEndDate, setQuickTrafficEndDate] = useState<string>("");
  const [quickTrafficExportEntity, setQuickTrafficExportEntity] = useState<string>("campaigns");
  const [quickTrafficRespectDnt, setQuickTrafficRespectDnt] = useState<boolean>(true);
  const [quickTrafficBotFiltering, setQuickTrafficBotFiltering] = useState<boolean>(true);
  const [quickTrafficEventsRetentionDays, setQuickTrafficEventsRetentionDays] = useState<string>("30");
  const [quickTrafficDailyRetentionDays, setQuickTrafficDailyRetentionDays] = useState<string>("365");
  const [quickTrafficExcludedIps, setQuickTrafficExcludedIps] = useState<string>("");
  const [quickTrafficExcludedRoles, setQuickTrafficExcludedRoles] = useState<string[]>(["administrator"]);
  const [quickTrafficPagePostType, setQuickTrafficPagePostType] = useState<string>("");
  const [quickTrafficPageSortBy, setQuickTrafficPageSortBy] = useState<string>("views");
  const [quickTrafficPageSortOrder, setQuickTrafficPageSortOrder] = useState<string>("desc");
  const [quickTrafficIntegrationSeo, setQuickTrafficIntegrationSeo] = useState<boolean>(false);
  const [quickTrafficIntegrationAudit, setQuickTrafficIntegrationAudit] = useState<boolean>(false);
  const [quickTrafficIntegrationCode, setQuickTrafficIntegrationCode] = useState<boolean>(false);
  const [quickTrafficIntegrationSite, setQuickTrafficIntegrationSite] = useState<boolean>(false);
  const [quickTrafficResetConfirm, setQuickTrafficResetConfirm] = useState<string>("");
  const [quickAuditMaxPages, setQuickAuditMaxPages] = useState<string>("40");
  const [quickAuditMaxDepth, setQuickAuditMaxDepth] = useState<string>("3");
  const [quickAuditScanMode, setQuickAuditScanMode] = useState<string>("crawl");
  const [quickAuditIntegrationSeo, setQuickAuditIntegrationSeo] = useState<boolean>(false);
  const [quickAuditIntegrationCode, setQuickAuditIntegrationCode] = useState<boolean>(false);
  const [quickAuditIntegrationTraffic, setQuickAuditIntegrationTraffic] = useState<boolean>(false);
  const [quickAuditIntegrationSite, setQuickAuditIntegrationSite] = useState<boolean>(false);
  const [quickAuditExportEntity, setQuickAuditExportEntity] = useState<string>("findings");
  const feedbackIdRef = useRef<number>(0);
  const operationIdRef = useRef<number>(0);
  const pendingOperationKeysRef = useRef<Set<string>>(new Set());
  const isRestoringSiteUiStateRef = useRef<boolean>(false);
  const moduleActionRequestRef = useRef<number>(0);
  const quickFindInputRef = useRef<HTMLInputElement | null>(null);

  const getQuickwooApi = () => {
    if (!window.quickwoo) {
      throw new Error(
        "Desktop bridge is unavailable. Start the app with `npm run dev` and use the Electron window, not a browser tab."
      );
    }

    return window.quickwoo;
  };

  const activeStore = useMemo(
    () => stores.find((store) => store.id === activeStoreId) ?? null,
    [stores, activeStoreId]
  );

  const pushFeedback = (level: FeedbackLevel, message: string, scope: string): void => {
    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      return;
    }

    const createdAt = new Date().toISOString();
    feedbackIdRef.current += 1;
    const nextItem: FeedbackItem = {
      id: feedbackIdRef.current,
      scope,
      level,
      message: trimmedMessage,
      createdAt
    };

    setFeedbackLog((prev) => {
      if (prev.length > 0) {
        const last = prev[0];
        if (last.level === nextItem.level && last.scope === nextItem.scope && last.message === nextItem.message) {
          return prev;
        }
      }
      return [nextItem, ...prev].slice(0, FEEDBACK_LIMIT);
    });
  };

  const readPersistedUiStateMap = (): Record<string, PersistedUiState> => {
    try {
      const raw = window.localStorage.getItem(UI_STATE_STORAGE_KEY);
      if (!raw) {
        return {};
      }

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }

      return parsed as Record<string, PersistedUiState>;
    } catch {
      return {};
    }
  };

  const writePersistedUiStateMap = (nextState: Record<string, PersistedUiState>): void => {
    try {
      window.localStorage.setItem(UI_STATE_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Local storage may be unavailable; ignore and keep app functional.
    }
  };

  const readSnapshotMap = (): Record<string, PersistedSnapshot> => {
    try {
      const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }
      return parsed as Record<string, PersistedSnapshot>;
    } catch {
      return {};
    }
  };

  const writeSnapshotMap = (nextState: Record<string, PersistedSnapshot>): void => {
    try {
      window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage errors.
    }
  };

  const readSavedViewsMap = (): Record<string, SavedView[]> => {
    try {
      const raw = window.localStorage.getItem(SAVED_VIEWS_STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }
      return parsed as Record<string, SavedView[]>;
    } catch {
      return {};
    }
  };

  const writeSavedViewsMap = (nextState: Record<string, SavedView[]>): void => {
    try {
      window.localStorage.setItem(SAVED_VIEWS_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage errors.
    }
  };

  const readDismissedNotificationsMap = (): Record<string, string[]> => {
    try {
      const raw = window.localStorage.getItem(DISMISSED_NOTIFICATIONS_STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }
      return parsed as Record<string, string[]>;
    } catch {
      return {};
    }
  };

  const writeDismissedNotificationsMap = (nextState: Record<string, string[]>): void => {
    try {
      window.localStorage.setItem(DISMISSED_NOTIFICATIONS_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage errors.
    }
  };

  const readDashboardLayoutMap = (): Record<string, DashboardLayoutState> => {
    try {
      const raw = window.localStorage.getItem(DASHBOARD_LAYOUT_STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }
      return parsed as Record<string, DashboardLayoutState>;
    } catch {
      return {};
    }
  };

  const writeDashboardLayoutMap = (nextState: Record<string, DashboardLayoutState>): void => {
    try {
      window.localStorage.setItem(DASHBOARD_LAYOUT_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage errors.
    }
  };

  const readExtensionStateMap = (): Record<string, Record<string, boolean>> => {
    try {
      const raw = window.localStorage.getItem(EXTENSION_STATE_STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }
      return parsed as Record<string, Record<string, boolean>>;
    } catch {
      return {};
    }
  };

  const writeExtensionStateMap = (nextState: Record<string, Record<string, boolean>>): void => {
    try {
      window.localStorage.setItem(EXTENSION_STATE_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage errors.
    }
  };

  const normalizeSectionOrder = (order: unknown, defaults: readonly string[]): string[] => {
    const incoming = Array.isArray(order) ? order.map((item) => String(item)) : [];
    const deduped = incoming.filter((item, index) => defaults.includes(item) && incoming.indexOf(item) === index);
    const missing = defaults.filter((item) => !deduped.includes(item));
    return [...deduped, ...missing];
  };

  const currentSiteUiState = useMemo<PersistedUiState>(
    () => ({
      mode,
      activeModuleKey,
      importerEntity,
      importerSelectedColumns,
      quickTrafficRange,
      quickTrafficStartDate,
      quickTrafficEndDate,
      quickTrafficExportEntity,
      quickTrafficPagePostType,
      quickTrafficPageSortBy,
      quickTrafficPageSortOrder,
      quickAuditExportEntity,
      quickSeoExportEntity,
      quickCodeExportEntity,
      quickCourseExportEntity,
      quickPointsExportEntity,
      quickScheduleExportEntity,
      quickShipExportEntity,
      quickAccountantExportEntity,
      quickQuotesExportStatusFilter
    }),
    [
      mode,
      activeModuleKey,
      importerEntity,
      importerSelectedColumns,
      quickTrafficRange,
      quickTrafficStartDate,
      quickTrafficEndDate,
      quickTrafficExportEntity,
      quickTrafficPagePostType,
      quickTrafficPageSortBy,
      quickTrafficPageSortOrder,
      quickAuditExportEntity,
      quickSeoExportEntity,
      quickCodeExportEntity,
      quickCourseExportEntity,
      quickPointsExportEntity,
      quickScheduleExportEntity,
      quickShipExportEntity,
      quickAccountantExportEntity,
      quickQuotesExportStatusFilter
    ]
  );

  const debouncedOperationsSearchTerm = useDebouncedValue(operationsSearchTerm.trim().toLowerCase(), 180);
  const debouncedOrdersSearchTerm = useDebouncedValue(ordersSearchTerm.trim().toLowerCase(), 180);
  const debouncedPluginsSearchTerm = useDebouncedValue(pluginsSearchTerm.trim().toLowerCase(), 180);
  const debouncedSitePagesSearchTerm = useDebouncedValue(sitePagesSearchTerm.trim().toLowerCase(), 180);
  const debouncedSitePostsSearchTerm = useDebouncedValue(sitePostsSearchTerm.trim().toLowerCase(), 180);
  const debouncedTimelineSearchTerm = useDebouncedValue(timelineSearchTerm.trim().toLowerCase(), 180);
  const debouncedQuickFindQuery = useDebouncedValue(quickFindQuery.trim().toLowerCase(), 180);

  const filteredOperationQueue = useMemo(() => {
    if (!debouncedOperationsSearchTerm) {
      return operationQueue;
    }

    return operationQueue.filter((item) => {
      const haystack = `${item.label} ${item.scope} ${item.status} ${item.message ?? ""}`.toLowerCase();
      return haystack.includes(debouncedOperationsSearchTerm);
    });
  }, [operationQueue, debouncedOperationsSearchTerm]);

  const filteredOrders = useMemo(() => {
    if (!debouncedOrdersSearchTerm) {
      return orders;
    }

    return orders.filter((order) => {
      const haystack = `#${order.id} ${order.status} ${order.billing.first_name} ${order.billing.last_name} ${order.total} ${order.currency}`.toLowerCase();
      return haystack.includes(debouncedOrdersSearchTerm);
    });
  }, [orders, debouncedOrdersSearchTerm]);

  const filteredPlugins = useMemo(() => {
    if (!plugins) {
      return [];
    }
    if (!debouncedPluginsSearchTerm) {
      return plugins.plugins;
    }

    return plugins.plugins.filter((plugin) => {
      const haystack = `${plugin.name} ${plugin.plugin} ${plugin.version ?? ""} ${plugin.status}`.toLowerCase();
      return haystack.includes(debouncedPluginsSearchTerm);
    });
  }, [plugins, debouncedPluginsSearchTerm]);

  const filteredSitePages = useMemo(() => {
    const pages = siteContent?.recentPages ?? [];
    if (!debouncedSitePagesSearchTerm) {
      return pages;
    }

    return pages.filter((page) => {
      const title = page.title?.rendered ?? "";
      const haystack = `${title} ${page.status} ${page.id}`.toLowerCase();
      return haystack.includes(debouncedSitePagesSearchTerm);
    });
  }, [siteContent?.recentPages, debouncedSitePagesSearchTerm]);

  const filteredSitePosts = useMemo(() => {
    const posts = siteContent?.recentPosts ?? [];
    if (!debouncedSitePostsSearchTerm) {
      return posts;
    }

    return posts.filter((post) => {
      const title = post.title?.rendered ?? "";
      const haystack = `${title} ${post.status} ${post.id}`.toLowerCase();
      return haystack.includes(debouncedSitePostsSearchTerm);
    });
  }, [siteContent?.recentPosts, debouncedSitePostsSearchTerm]);

  const currentStoreSnapshot = useMemo(
    () => ({
      revenue7d: Number(stats?.revenue7d ?? 0),
      orders7d: Number(stats?.orders7d ?? 0),
      lowStockProducts: Number(stats?.lowStockProducts ?? 0)
    }),
    [stats?.revenue7d, stats?.orders7d, stats?.lowStockProducts]
  );

  const currentSiteSnapshot = useMemo(
    () => ({
      publishedPosts: Number(siteContent?.summary?.publishedPosts ?? 0),
      publishedPages: Number(siteContent?.summary?.publishedPages ?? 0),
      draftContent: Number(siteContent?.summary?.draftPosts ?? 0) + Number(siteContent?.summary?.draftPages ?? 0),
      pluginRiskCount: plugins ? plugins.plugins.filter((item) => item.status !== "active").length : 0,
      brokenLinks: Number(currentBrokenLinksCount)
    }),
    [
      siteContent?.summary?.publishedPosts,
      siteContent?.summary?.publishedPages,
      siteContent?.summary?.draftPosts,
      siteContent?.summary?.draftPages,
      plugins,
      currentBrokenLinksCount
    ]
  );

  const snapshotDelta = useMemo(() => {
    if (!previousSnapshot) {
      return null;
    }

    const prevStore = previousSnapshot.store;
    const prevSite = previousSnapshot.site;
    return {
      storeRevenue7d: prevStore ? currentStoreSnapshot.revenue7d - prevStore.revenue7d : 0,
      storeOrders7d: prevStore ? currentStoreSnapshot.orders7d - prevStore.orders7d : 0,
      sitePublishedPosts: prevSite ? currentSiteSnapshot.publishedPosts - prevSite.publishedPosts : 0,
      sitePublishedPages: prevSite ? currentSiteSnapshot.publishedPages - prevSite.publishedPages : 0,
      siteBrokenLinks: prevSite ? currentSiteSnapshot.brokenLinks - prevSite.brokenLinks : 0
    };
  }, [previousSnapshot, currentStoreSnapshot, currentSiteSnapshot]);

  const timelineEvents = useMemo<TimelineEvent[]>(() => {
    const events: TimelineEvent[] = [];

    for (const order of orders.slice(0, 40)) {
      const warning = order.status === "cancelled" || order.status === "refunded" || order.status === "failed";
      events.push({
        id: `order-${order.id}`,
        timestamp: order.date_created,
        source: "orders",
        scope: "store",
        severity: warning ? "warning" : "info",
        title: `Order #${order.id} ${order.status}`,
        detail: `${order.billing.first_name} ${order.billing.last_name} · ${order.total} ${order.currency}`,
        jumpTo: "open-store"
      });
    }

    for (const post of siteContent?.recentPosts ?? []) {
      events.push({
        id: `post-${post.id}`,
        timestamp: post.date,
        source: "content",
        scope: "site",
        severity: post.status === "draft" ? "warning" : "info",
        title: `Post updated: ${post.title.rendered || "(Untitled)"}`,
        detail: `#${post.id} · ${post.status}`,
        jumpTo: "open-site"
      });
    }

    for (const page of siteContent?.recentPages ?? []) {
      events.push({
        id: `page-${page.id}`,
        timestamp: page.date,
        source: "content",
        scope: "site",
        severity: page.status === "draft" ? "warning" : "info",
        title: `Page updated: ${page.title.rendered || "(Untitled)"}`,
        detail: `#${page.id} · ${page.status}`,
        jumpTo: "open-site"
      });
    }

    for (const item of connectorAuditLog?.events ?? []) {
      const severity: TimelineSeverity =
        item.outcome === "success" ? "info" : item.outcome === "denied" ? "warning" : "error";
      events.push({
        id: `audit-${item.timestamp}-${item.scope}-${item.userId}`,
        timestamp: item.timestamp,
        source: "connector-audit",
        scope: item.scope.includes("plugin") ? "site" : "system",
        severity,
        title: `${item.scope} · ${item.outcome}`,
        detail: `${item.userLogin || "unknown user"} · ${JSON.stringify(item.context)}`,
        jumpTo: item.scope.includes("plugin") ? "open-plugins" : "open-operations"
      });
    }

    for (const log of feedbackLog.slice(0, 30)) {
      const severity: TimelineSeverity =
        log.level === "error" ? "error" : log.level === "info" ? "info" : "info";
      events.push({
        id: `feedback-${log.id}`,
        timestamp: log.createdAt,
        source: "desktop",
        scope: "system",
        severity,
        title: `${log.scope} · ${log.level}`,
        detail: log.message,
        jumpTo: "open-operations"
      });
    }

    return events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [orders, siteContent?.recentPosts, siteContent?.recentPages, connectorAuditLog?.events, feedbackLog]);

  const filteredTimelineEvents = useMemo(() => {
    return timelineEvents.filter((event) => {
      if (timelineScopeFilter !== "all" && event.scope !== timelineScopeFilter) {
        return false;
      }
      if (timelineSeverityFilter !== "all" && event.severity !== timelineSeverityFilter) {
        return false;
      }
      if (!debouncedTimelineSearchTerm) {
        return true;
      }
      const haystack = `${event.title} ${event.detail} ${event.source} ${event.scope} ${event.severity}`.toLowerCase();
      return haystack.includes(debouncedTimelineSearchTerm);
    });
  }, [timelineEvents, timelineScopeFilter, timelineSeverityFilter, debouncedTimelineSearchTerm]);

  const actionableCards = useMemo<ActionableCard[]>(() => {
    const cards: ActionableCard[] = [];

    const lowStock = Number(stats?.lowStockProducts ?? 0);
    if (lowStock > 0) {
      cards.push({
        id: "low-stock",
        severity: "warning",
        title: "Low Stock Risk",
        changed: `${lowStock} products are at or below low-stock threshold.`,
        impact: "Potential lost sales if stockouts happen before restock.",
        ctaLabel: "Open Store Mode",
        ctaAction: "open-store"
      });
    }

    const processing = Number(stats?.processingOrders ?? 0);
    if (processing > 20) {
      cards.push({
        id: "processing-backlog",
        severity: "warning",
        title: "Order Processing Backlog",
        changed: `${processing} orders are still processing.`,
        impact: "Long fulfillment windows can increase support load and cancellations.",
        ctaLabel: "Open Store Mode",
        ctaAction: "open-store"
      });
    }

    if (currentBrokenLinksCount > 0) {
      cards.push({
        id: "broken-links",
        severity: "error",
        title: "Broken Link Findings",
        changed: `${currentBrokenLinksCount} broken links are currently detected.`,
        impact: "This can hurt search ranking and reduce conversion trust.",
        ctaLabel: "Open Site Mode",
        ctaAction: "open-site"
      });
    }

    const draftPosts = Number(siteContent?.summary?.draftPosts ?? 0);
    const draftPages = Number(siteContent?.summary?.draftPages ?? 0);
    const draftCount = draftPosts + draftPages;
    if (draftCount > 0) {
      cards.push({
        id: "draft-queue",
        severity: "info",
        title: "Draft Queue",
        changed: `${draftCount} drafts are waiting in site content.`,
        impact: "Publishing high-priority drafts can improve freshness and campaign readiness.",
        ctaLabel: "Open Site Mode",
        ctaAction: "open-site"
      });
    }

    const riskyPlugins = plugins ? plugins.plugins.filter((item) => item.status !== "active").length : 0;
    if (riskyPlugins > 0) {
      cards.push({
        id: "plugin-attention",
        severity: "warning",
        title: "Plugin Attention Needed",
        changed: `${riskyPlugins} plugin(s) are inactive or need review.`,
        impact: "Missing plugin capabilities can silently break workflows.",
        ctaLabel: "Open Plugin Manager",
        ctaAction: "open-plugins"
      });
    }

    const latestError = filteredTimelineEvents.find((event) => event.severity === "error");
    if (latestError) {
      cards.push({
        id: "recent-error",
        severity: "error",
        title: "Recent Error Event",
        changed: latestError.title,
        impact: "Unresolved errors can cascade into missed automations or data sync failures.",
        ctaLabel: "Open Operations",
        ctaAction: "open-operations"
      });
    }

    return cards.slice(0, 6);
  }, [stats, currentBrokenLinksCount, siteContent?.summary?.draftPosts, siteContent?.summary?.draftPages, plugins, filteredTimelineEvents]);

  const operationalHealth = useMemo(() => {
    const runningOps = operationQueue.filter((item) => item.status === "running").length;
    const failedOps = operationQueue.filter((item) => item.status === "error").length;
    const canceledOps = operationQueue.filter((item) => item.status === "canceled").length;
    const recentErrors = feedbackLog.filter((item) => item.level === "error").slice(0, 10).length;
    const deniedAudit = (connectorAuditLog?.events ?? []).filter((event) => event.outcome === "denied").length;
    const connectorUp = Boolean(connectorHealth && connectorHealth.ok);
    const wpAccess = Boolean(activeStore?.hasWordPressAccess);

    const issues: HealthIssue[] = [];
    if (!wpAccess) {
      issues.push({
        id: "wp-disabled",
        severity: "warning",
        title: "WordPress Access Disabled",
        detail: "Site mode and connector-backed automations are unavailable for this store.",
        actionLabel: "Open Site Mode",
        jumpTo: "open-site"
      });
    }
    if (!connectorUp && wpAccess) {
      issues.push({
        id: "connector-offline",
        severity: "error",
        title: "Connector Health Unavailable",
        detail: "Connector did not report healthy status; module actions may fail.",
        actionLabel: "Open Operations",
        jumpTo: "open-operations"
      });
    }
    if (failedOps > 0) {
      issues.push({
        id: "failed-ops",
        severity: "error",
        title: "Failed Operations Present",
        detail: `${failedOps} operation(s) failed and may require retry.`,
        actionLabel: "Open Operations",
        jumpTo: "open-operations"
      });
    }
    if (deniedAudit > 0) {
      issues.push({
        id: "access-denied",
        severity: "warning",
        title: "Permission Denials Logged",
        detail: `${deniedAudit} denied connector action(s) were recorded.`,
        actionLabel: "Open Site Mode",
        jumpTo: "open-site"
      });
    }
    if (recentErrors > 0 && issues.length === 0) {
      issues.push({
        id: "recent-errors",
        severity: "warning",
        title: "Recent Desktop Errors",
        detail: `${recentErrors} recent error event(s) detected in desktop logs.`,
        actionLabel: "Open Operations",
        jumpTo: "open-operations"
      });
    }

    return {
      connectorUp,
      wpAccess,
      runningOps,
      failedOps,
      canceledOps,
      recentErrors,
      deniedAudit,
      issues: issues.slice(0, 6)
    };
  }, [operationQueue, feedbackLog, connectorAuditLog?.events, connectorHealth, activeStore?.hasWordPressAccess]);

  const smartNotifications = useMemo<NotificationItem[]>(() => {
    const candidates: NotificationItem[] = [];

    const lowStock = Number(stats?.lowStockProducts ?? 0);
    if (lowStock >= 5) {
      candidates.push({
        id: "notif-low-stock",
        severity: "warning",
        title: "Low stock threshold reached",
        detail: `${lowStock} products are low stock.`,
        actionLabel: "Open Store Mode",
        jumpTo: "open-store",
        source: "inventory"
      });
    }

    if (operationalHealth.failedOps > 0) {
      candidates.push({
        id: "notif-failed-ops",
        severity: "error",
        title: "Failed operations need retry",
        detail: `${operationalHealth.failedOps} operations failed recently.`,
        actionLabel: "Open Operations",
        jumpTo: "open-operations",
        source: "operations"
      });
    }

    if (operationalHealth.deniedAudit > 0) {
      candidates.push({
        id: "notif-denied-actions",
        severity: "warning",
        title: "Permission denials detected",
        detail: `${operationalHealth.deniedAudit} connector actions were denied.`,
        actionLabel: "Open Site Mode",
        jumpTo: "open-site",
        source: "security"
      });
    }

    if (currentBrokenLinksCount > 0) {
      candidates.push({
        id: "notif-broken-links",
        severity: "error",
        title: "Broken links detected",
        detail: `${currentBrokenLinksCount} broken links found in latest SEO scan.`,
        actionLabel: "Open Site Mode",
        jumpTo: "open-site",
        source: "seo"
      });
    }

    for (const anomaly of stats?.customerInsights?.anomalies7d ?? []) {
      candidates.push({
        id: `notif-anomaly-${anomaly.type}`,
        severity: anomaly.severity === "high" ? "error" : "warning",
        title: `Anomaly: ${anomaly.type.replace(/_/g, " ")}`,
        detail: `${anomaly.count} orders · ${anomaly.ratePercent}% rate.`,
        actionLabel: "Open Store Mode",
        jumpTo: "open-store",
        source: "customer-insights"
      });
    }

    const recentTimelineErrors = filteredTimelineEvents
      .filter((event) => event.severity === "error")
      .slice(0, 6);
    if (recentTimelineErrors.length > 0) {
      candidates.push({
        id: "notif-timeline-errors",
        severity: "error",
        title: "Recent errors in timeline",
        detail: `${recentTimelineErrors.length} recent timeline error event(s) detected.`,
        actionLabel: "Open Operations",
        jumpTo: "open-operations",
        source: "timeline"
      });
    }

    const recentTimelineWarnings = filteredTimelineEvents
      .filter((event) => event.severity === "warning")
      .slice(0, 8);
    if (recentTimelineWarnings.length >= 3) {
      candidates.push({
        id: "notif-timeline-warnings",
        severity: "warning",
        title: "Warning trend in timeline",
        detail: `${recentTimelineWarnings.length} warning events need review.`,
        actionLabel: "Open Timeline",
        jumpTo: "open-operations",
        source: "timeline"
      });
    }

    const deduped = new Map<string, NotificationItem>();
    for (const item of candidates) {
      if (!deduped.has(item.id)) {
        deduped.set(item.id, item);
      }
    }

    const severityRank: Record<TimelineSeverity, number> = { error: 3, warning: 2, info: 1 };
    return [...deduped.values()].sort((a, b) => severityRank[b.severity] - severityRank[a.severity]);
  }, [
    stats?.lowStockProducts,
    stats?.customerInsights?.anomalies7d,
    operationalHealth.failedOps,
    operationalHealth.deniedAudit,
    currentBrokenLinksCount,
    filteredTimelineEvents
  ]);

  const visibleNotifications = useMemo(
    () => smartNotifications.filter((item) => !dismissedNotifications.includes(item.id)),
    [smartNotifications, dismissedNotifications]
  );

  const quickFindResults = useMemo<QuickFindResult[]>(() => {
    const items: QuickFindResult[] = [];

    items.push(
      {
        id: "quick-find-open-store",
        title: "Open Store Mode",
        detail: "Jump to store operations panels.",
        scope: "command",
        jumpTo: "open-store"
      },
      {
        id: "quick-find-open-site",
        title: "Open Site Mode",
        detail: "Jump to site operations panels.",
        scope: "command",
        jumpTo: "open-site"
      },
      {
        id: "quick-find-open-plugins",
        title: "Open Plugin Manager",
        detail: "Jump to plugin management controls.",
        scope: "command",
        jumpTo: "open-plugins"
      },
      {
        id: "quick-find-open-operations",
        title: "Open Operations Queue",
        detail: "Review running, failed, and canceled operations.",
        scope: "command",
        jumpTo: "open-operations"
      }
    );

    for (const order of filteredOrders.slice(0, 20)) {
      items.push({
        id: `quick-find-order-${order.id}`,
        title: `Order #${order.id}`,
        detail: `${order.status} · ${order.billing.first_name} ${order.billing.last_name} · ${order.total} ${order.currency}`,
        scope: "store",
        jumpTo: "open-store"
      });
    }

    for (const page of filteredSitePages.slice(0, 16)) {
      items.push({
        id: `quick-find-page-${page.id}`,
        title: `Page: ${page.title.rendered || "(Untitled)"}`,
        detail: `${page.status} · #${page.id}`,
        scope: "site",
        jumpTo: "open-site"
      });
    }

    for (const post of filteredSitePosts.slice(0, 16)) {
      items.push({
        id: `quick-find-post-${post.id}`,
        title: `Post: ${post.title.rendered || "(Untitled)"}`,
        detail: `${post.status} · #${post.id}`,
        scope: "site",
        jumpTo: "open-site"
      });
    }

    for (const plugin of filteredPlugins.slice(0, 16)) {
      items.push({
        id: `quick-find-plugin-${plugin.plugin}`,
        title: `Plugin: ${plugin.name}`,
        detail: `${plugin.status} · ${plugin.plugin}`,
        scope: "site",
        jumpTo: "open-plugins"
      });
    }

    for (const notification of visibleNotifications.slice(0, 16)) {
      items.push({
        id: `quick-find-notification-${notification.id}`,
        title: `Alert: ${notification.title}`,
        detail: notification.detail,
        scope: "system",
        jumpTo: notification.jumpTo
      });
    }

    if (!debouncedQuickFindQuery) {
      return items.slice(0, 24);
    }

    return items
      .filter((item) => `${item.title} ${item.detail} ${item.scope}`.toLowerCase().includes(debouncedQuickFindQuery))
      .slice(0, 80);
  }, [
    debouncedQuickFindQuery,
    filteredOrders,
    filteredPlugins,
    filteredSitePages,
    filteredSitePosts,
    visibleNotifications
  ]);

  const executiveBrief = useMemo(() => {
    const currency = stats?.currency ?? "USD";
    const revenueToday = formatCurrencyCompact(Number(stats?.revenueToday ?? 0), currency);
    const revenue7d = formatCurrencyCompact(Number(stats?.revenue7d ?? 0), currency);
    const orders7d = Number(stats?.orders7d ?? 0);
    const lowStock = Number(stats?.lowStockProducts ?? 0);
    const published = Number(siteContent?.summary?.publishedPosts ?? 0) + Number(siteContent?.summary?.publishedPages ?? 0);
    const drafts = Number(siteContent?.summary?.draftPosts ?? 0) + Number(siteContent?.summary?.draftPages ?? 0);

    const headline =
      visibleNotifications.length > 0
        ? `${visibleNotifications.length} active alert(s) require attention.`
        : "No active alerts. Platform is stable.";
    const actions: string[] = [];

    if (lowStock > 0) {
      actions.push(`Review ${lowStock} low-stock product(s).`);
    }
    if (operationalHealth.failedOps > 0) {
      actions.push(`Retry ${operationalHealth.failedOps} failed operation(s).`);
    }
    if (currentBrokenLinksCount > 0) {
      actions.push(`Fix ${currentBrokenLinksCount} broken link(s) found by SEO checks.`);
    }
    if (actions.length === 0) {
      actions.push("No urgent remediation tasks.");
    }

    const lines = [
      `Daily Brief - ${new Date().toLocaleString()}`,
      `Store: ${activeStore?.storeName ?? "n/a"}`,
      `Headline: ${headline}`,
      `Revenue today: ${revenueToday}`,
      `Revenue 7d: ${revenue7d}`,
      `Orders 7d: ${orders7d}`,
      `Low stock products: ${lowStock}`,
      `Published content: ${published}`,
      `Draft content: ${drafts}`,
      `Operational issues: ${operationalHealth.issues.length}`,
      "Next actions:",
      ...actions.map((item, index) => `${index + 1}. ${item}`)
    ];

    return {
      headline,
      lines,
      text: lines.join("\n")
    };
  }, [
    activeStore?.storeName,
    stats?.currency,
    stats?.revenueToday,
    stats?.revenue7d,
    stats?.orders7d,
    stats?.lowStockProducts,
    siteContent?.summary?.publishedPosts,
    siteContent?.summary?.publishedPages,
    siteContent?.summary?.draftPosts,
    siteContent?.summary?.draftPages,
    visibleNotifications.length,
    operationalHealth.failedOps,
    operationalHealth.issues.length,
    currentBrokenLinksCount
  ]);

  const changeFeed = useMemo(() => {
    const items: string[] = [];
    if (status.trim()) {
      items.push(status.trim());
    }
    if (error.trim()) {
      items.push(`Error: ${error.trim()}`);
    }
    for (const entry of feedbackLog.slice(0, 4)) {
      items.push(`${entry.scope}: ${entry.message}`);
    }
    return items.slice(0, 6);
  }, [status, error, feedbackLog]);

  const dismissNotification = (id: string): void => {
    if (!activeStoreId) {
      return;
    }
    setDismissedNotifications((prev) => {
      if (prev.includes(id)) {
        return prev;
      }
      const next = [...prev, id];
      const map = readDismissedNotificationsMap();
      map[activeStoreId] = next;
      writeDismissedNotificationsMap(map);
      return next;
    });
  };

  const clearDismissedNotifications = (): void => {
    if (!activeStoreId) {
      return;
    }
    setDismissedNotifications([]);
    const map = readDismissedNotificationsMap();
    delete map[activeStoreId];
    writeDismissedNotificationsMap(map);
    setStatus("Notification dismissals reset.");
  };

  const copyExecutiveBrief = async (): Promise<void> => {
    setBriefCopyStatus("");
    try {
      await navigator.clipboard.writeText(executiveBrief.text);
      setBriefCopyStatus("Brief copied.");
    } catch {
      setBriefCopyStatus("Copy failed. Clipboard permission unavailable.");
    }
  };

  const mergedContentPerformanceRows = useMemo(() => {
    const contentRows = [
      ...(siteContent?.recentPages ?? []).map((item) => ({
        id: `page-${item.id}`,
        type: "page",
        title: item.title.rendered || "(Untitled)",
        status: item.status,
        path: safePathname(item.link)
      })),
      ...(siteContent?.recentPosts ?? []).map((item) => ({
        id: `post-${item.id}`,
        type: "post",
        title: item.title.rendered || "(Untitled)",
        status: item.status,
        path: safePathname(item.link)
      }))
    ];

    const totalTopPageViews = siteTrafficTopPages.reduce((sum, page) => sum + Number(page.views ?? 0), 0);
    const revenue7d = Number(stats?.revenue7d ?? 0);
    const orders7d = Number(stats?.orders7d ?? 0);

    return contentRows.map((row) => {
      const traffic = siteTrafficTopPages.find((entry) => {
        const entryPath = String(entry.urlPath ?? "");
        return entryPath && (entryPath === row.path || row.path.endsWith(entryPath) || entryPath.endsWith(row.path));
      });
      const views = Number(traffic?.views ?? 0);
      const uniques = Number(traffic?.uniques ?? 0);
      const viewShare = totalTopPageViews > 0 ? views / totalTopPageViews : 0;
      const revenueProxy = revenue7d * viewShare;
      const orderProxy = orders7d * viewShare;
      const likelyProductLinked = row.path.includes("/product") || row.path.includes("/shop");
      const tag =
        views >= 50 && orderProxy < 1
          ? "High traffic, low conversion"
          : views > 0
            ? "Tracking normally"
            : "Needs traffic";

      return {
        ...row,
        views,
        uniques,
        linkedProducts: likelyProductLinked ? 1 : 0,
        attributedRevenueProxy: revenueProxy,
        attributedOrdersProxy: orderProxy,
        tag
      };
    });
  }, [siteContent?.recentPages, siteContent?.recentPosts, siteTrafficTopPages, stats?.revenue7d, stats?.orders7d]);

  const beginOperation = (
    operationKey: string,
    scope: string,
    label: string,
    retry?: OperationRetryPayload
  ): { id: number; operationKey: string } | null => {
    if (pendingOperationKeysRef.current.has(operationKey)) {
      setError(`Action already running: ${label}`);
      return null;
    }

    pendingOperationKeysRef.current.add(operationKey);
    operationIdRef.current += 1;
    const id = operationIdRef.current;
    const startedAt = new Date().toISOString();
    const item: OperationQueueItem = {
      id,
      operationKey,
      scope,
      label,
      status: "running",
      startedAt,
      retry
    };
    setOperationQueue((prev) => [item, ...prev].slice(0, OPERATION_QUEUE_LIMIT));
    return { id, operationKey };
  };

  const completeOperation = (
    operation: { id: number; operationKey: string },
    statusValue: OperationQueueStatus,
    message?: string
  ): void => {
    pendingOperationKeysRef.current.delete(operation.operationKey);
    const endedAt = new Date().toISOString();
    setOperationQueue((prev) =>
      prev.map((item) =>
        item.id === operation.id
          ? {
              ...item,
              status: statusValue,
              endedAt,
              message
            }
          : item
      )
    );
  };

  const cancelRunningOperation = (item: OperationQueueItem): void => {
    if (item.status !== "running") {
      return;
    }
    if (item.operationKey) {
      pendingOperationKeysRef.current.delete(item.operationKey);
    }
    moduleActionRequestRef.current += 1;
    setIsLoading(false);
    setActiveActionIndicator(null);
    const endedAt = new Date().toISOString();
    setOperationQueue((prev) =>
      prev.map((entry) =>
        entry.id === item.id
          ? {
              ...entry,
              status: "canceled",
              endedAt,
              message: "Canceled by user."
            }
          : entry
      )
    );
    setStatus("Operation canceled.");
  };

  const loadStores = async (): Promise<StoreRecord[]> => {
    const nextStores = await getQuickwooApi().listStores();
    setStores(nextStores);

    if (nextStores.length === 0) {
      setActiveStoreId("");
      setShowConnectForm(true);
      return nextStores;
    }

    const activeStillExists = nextStores.some((store) => store.id === activeStoreId);
    if (!activeStoreId || !activeStillExists) {
      setActiveStoreId(nextStores[0].id);
    }

    setShowConnectForm(false);
    return nextStores;
  };

  const loadStoreModeData = async (storeId: string): Promise<void> => {
    const [nextStats, nextOrders] = await Promise.all([
      getQuickwooApi().getDashboardStats(storeId),
      getQuickwooApi().getRecentOrders(storeId)
    ]);

    setStats(nextStats);
    setOrders(nextOrders);
  };

  const loadSiteModeData = async (storeId: string, hasWordPressAccess: boolean): Promise<void> => {
    if (!hasWordPressAccess) {
      setSiteContent(null);
      setPlugins(null);
      setConnectorHealth(null);
      setConnectorModules(null);
      setConnectorAuditLog(null);
      setSiteTrafficTopPages([]);
      setCurrentBrokenLinksCount(0);
      return;
    }

    const [nextContent, nextPlugins, nextConnectorHealth, nextConnectorModules, nextAuditLog, nextSeoOpen, nextTrafficReport] = await Promise.all([
      getQuickwooApi().getSiteContent(storeId),
      getQuickwooApi().getSitePlugins(storeId),
      getQuickwooApi().getConnectorHealth(storeId),
      getQuickwooApi().getConnectorModules(storeId),
      getQuickwooApi().getConnectorAuditLog(storeId),
      getQuickwooApi()
        .invokeConnectorModuleAction(storeId, "quick-seo", "open")
        .catch(() => null),
      getQuickwooApi()
        .invokeConnectorModuleAction(storeId, "quick-traffic", "report-range", { range: "7d" })
        .catch(() => null)
    ]);

    setSiteContent(nextContent);
    setPlugins(nextPlugins);
    setConnectorHealth(nextConnectorHealth);
    setConnectorModules(nextConnectorModules);
    setConnectorAuditLog(nextAuditLog);
    const seoPayload =
      nextSeoOpen && nextSeoOpen.payload && typeof nextSeoOpen.payload === "object"
        ? (nextSeoOpen.payload as Record<string, unknown>)
        : null;
    const seoSummary = seoPayload && typeof seoPayload.summary === "object" ? (seoPayload.summary as Record<string, unknown>) : null;
    setCurrentBrokenLinksCount(typeof seoSummary?.brokenLinkCount === "number" ? seoSummary.brokenLinkCount : 0);

    const trafficPayload =
      nextTrafficReport && nextTrafficReport.payload && typeof nextTrafficReport.payload === "object"
        ? (nextTrafficReport.payload as Record<string, unknown>)
        : null;
    const topPages =
      trafficPayload && Array.isArray(trafficPayload.topPages)
        ? (trafficPayload.topPages as Array<Record<string, unknown>>)
        : [];
    const rangePayload =
      trafficPayload && typeof trafficPayload.range === "object" ? (trafficPayload.range as Record<string, unknown>) : null;
    setSiteTrafficTopPages(topPages);
    if (rangePayload && typeof rangePayload.range === "string") {
      setSiteTrafficRangeLabel(rangePayload.range);
    }
  };

  const refreshPlugins = async (): Promise<void> => {
    if (!activeStore || !activeStore.hasWordPressAccess) {
      return;
    }

    const nextPlugins = await getQuickwooApi().getSitePlugins(activeStore.id);
    setPlugins(nextPlugins);
  };

  const loadActiveStoreData = async (store: StoreRecord): Promise<void> => {
    setIsLoading(true);
    setError("");

    try {
      await Promise.all([loadStoreModeData(store.id), loadSiteModeData(store.id, store.hasWordPressAccess)]);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setStats(null);
      setOrders([]);
      setSiteContent(null);
      setPlugins(null);
      setConnectorHealth(null);
      setConnectorModules(null);
      setConnectorAuditLog(null);
      setSiteTrafficTopPages([]);
      setCurrentBrokenLinksCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadStores().catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    });

  }, []);

  useEffect(() => {
    if (!activeStore) {
      return;
    }

    void loadActiveStoreData(activeStore);
  }, [activeStoreId, activeStore?.hasWordPressAccess]);

  useEffect(() => {
    const now = Date.now();
    setPluginStatusUndo((prev) => prev.filter((entry) => entry.expiresAt > now));
  }, [plugins?.plugins.length]);

  useEffect(() => {
    if (!plugins) {
      setSelectedPluginKeys([]);
      return;
    }
    const pluginSet = new Set(plugins.plugins.map((item) => item.plugin));
    setSelectedPluginKeys((prev) => prev.filter((key) => pluginSet.has(key)));
  }, [plugins]);

  useEffect(() => {
    if (!status) {
      return;
    }
    pushFeedback("success", status, activeModuleKey ?? "app");
  }, [status, activeModuleKey]);

  useEffect(() => {
    if (!error) {
      return;
    }
    pushFeedback("error", error, activeModuleKey ?? "app");
  }, [error, activeModuleKey]);

  useEffect(() => {
    if (!activeStoreId) {
      setPreviousSnapshot(null);
      setSavedViews([]);
      setDismissedNotifications([]);
      setStoreSectionOrder([...DEFAULT_STORE_SECTION_ORDER]);
      setSiteSectionOrder([...DEFAULT_SITE_SECTION_ORDER]);
      setCollapsedSections({});
      setHiddenSections({});
      setInstalledExtensions({});
      return;
    }

    const snapshotMap = readSnapshotMap();
    setPreviousSnapshot(snapshotMap[activeStoreId] ?? null);
    const viewsMap = readSavedViewsMap();
    setSavedViews(Array.isArray(viewsMap[activeStoreId]) ? viewsMap[activeStoreId] : []);
    const dismissedMap = readDismissedNotificationsMap();
    setDismissedNotifications(Array.isArray(dismissedMap[activeStoreId]) ? dismissedMap[activeStoreId] : []);
    const layoutMap = readDashboardLayoutMap();
    const layout = layoutMap[activeStoreId];
    if (layout && layout.version === DASHBOARD_LAYOUT_VERSION) {
      setStoreSectionOrder(normalizeSectionOrder(layout.storeOrder, DEFAULT_STORE_SECTION_ORDER));
      setSiteSectionOrder(normalizeSectionOrder(layout.siteOrder, DEFAULT_SITE_SECTION_ORDER));
      setCollapsedSections(layout.collapsed && typeof layout.collapsed === "object" ? layout.collapsed : {});
      setHiddenSections(layout.hidden && typeof layout.hidden === "object" ? layout.hidden : {});
    } else {
      setStoreSectionOrder([...DEFAULT_STORE_SECTION_ORDER]);
      setSiteSectionOrder([...DEFAULT_SITE_SECTION_ORDER]);
      setCollapsedSections({});
      setHiddenSections({
        ...buildDefaultHiddenMap("store"),
        ...buildDefaultHiddenMap("site")
      });
    }
    const extensionMap = readExtensionStateMap();
    setInstalledExtensions(
      extensionMap[activeStoreId] && typeof extensionMap[activeStoreId] === "object" ? extensionMap[activeStoreId] : {}
    );
    setShowConnectedSitesMenu(false);
    setShowSectionVisibilityMenu(false);
  }, [activeStoreId]);

  useEffect(() => {
    setVisibleOrderCount(50);
  }, [debouncedOrdersSearchTerm, activeStoreId]);

  useEffect(() => {
    setVisiblePluginCount(80);
  }, [debouncedPluginsSearchTerm, plugins?.plugins.length, activeStoreId]);

  useEffect(() => {
    setVisibleOperationCount(40);
  }, [debouncedOperationsSearchTerm]);

  useEffect(() => {
    setVisibleTimelineCount(40);
  }, [debouncedTimelineSearchTerm, timelineScopeFilter, timelineSeverityFilter, activeStoreId]);

  useEffect(() => {
    setVisibleNotificationCount(8);
  }, [activeStoreId]);

  useEffect(() => {
    setVisibleQuickFindCount(10);
  }, [debouncedQuickFindQuery, activeStoreId]);

  useEffect(() => {
    if (!activeStoreId) {
      return;
    }

    const persisted = readPersistedUiStateMap()[activeStoreId];
    if (!persisted) {
      return;
    }

    isRestoringSiteUiStateRef.current = true;
    setMode(persisted.mode === "site" ? "site" : "store");
    setActiveModuleKey(typeof persisted.activeModuleKey === "string" ? persisted.activeModuleKey : null);
    setImporterEntity(
      persisted.importerEntity === "posts" || persisted.importerEntity === "pages" || persisted.importerEntity === "products"
        ? persisted.importerEntity
        : "posts"
    );
    if (persisted.importerSelectedColumns) {
      setImporterSelectedColumns({
        posts: Array.isArray(persisted.importerSelectedColumns.posts)
          ? persisted.importerSelectedColumns.posts.map((item) => String(item))
          : [...importerColumnOptions.posts],
        pages: Array.isArray(persisted.importerSelectedColumns.pages)
          ? persisted.importerSelectedColumns.pages.map((item) => String(item))
          : [...importerColumnOptions.pages],
        products: Array.isArray(persisted.importerSelectedColumns.products)
          ? persisted.importerSelectedColumns.products.map((item) => String(item))
          : [...importerColumnOptions.products]
      });
    }
    setQuickTrafficRange(typeof persisted.quickTrafficRange === "string" ? persisted.quickTrafficRange : "7d");
    setQuickTrafficStartDate(typeof persisted.quickTrafficStartDate === "string" ? persisted.quickTrafficStartDate : "");
    setQuickTrafficEndDate(typeof persisted.quickTrafficEndDate === "string" ? persisted.quickTrafficEndDate : "");
    setQuickTrafficExportEntity(typeof persisted.quickTrafficExportEntity === "string" ? persisted.quickTrafficExportEntity : "campaigns");
    setQuickTrafficPagePostType(typeof persisted.quickTrafficPagePostType === "string" ? persisted.quickTrafficPagePostType : "");
    setQuickTrafficPageSortBy(typeof persisted.quickTrafficPageSortBy === "string" ? persisted.quickTrafficPageSortBy : "views");
    setQuickTrafficPageSortOrder(typeof persisted.quickTrafficPageSortOrder === "string" ? persisted.quickTrafficPageSortOrder : "desc");
    setQuickAuditExportEntity(typeof persisted.quickAuditExportEntity === "string" ? persisted.quickAuditExportEntity : "findings");
    setQuickSeoExportEntity(typeof persisted.quickSeoExportEntity === "string" ? persisted.quickSeoExportEntity : "content");
    setQuickCodeExportEntity(typeof persisted.quickCodeExportEntity === "string" ? persisted.quickCodeExportEntity : "snippets");
    setQuickCourseExportEntity(typeof persisted.quickCourseExportEntity === "string" ? persisted.quickCourseExportEntity : "courses");
    setQuickPointsExportEntity(typeof persisted.quickPointsExportEntity === "string" ? persisted.quickPointsExportEntity : "transactions");
    setQuickScheduleExportEntity(typeof persisted.quickScheduleExportEntity === "string" ? persisted.quickScheduleExportEntity : "jobs");
    setQuickShipExportEntity(typeof persisted.quickShipExportEntity === "string" ? persisted.quickShipExportEntity : "shipments");
    setQuickAccountantExportEntity(typeof persisted.quickAccountantExportEntity === "string" ? persisted.quickAccountantExportEntity : "entries");
    setQuickQuotesExportStatusFilter(
      typeof persisted.quickQuotesExportStatusFilter === "string" ? persisted.quickQuotesExportStatusFilter : ""
    );
    setTimeout(() => {
      isRestoringSiteUiStateRef.current = false;
    }, 0);
  }, [activeStoreId]);

  useEffect(() => {
    if (!activeStoreId || isRestoringSiteUiStateRef.current) {
      return;
    }

    const existing = readPersistedUiStateMap();
    existing[activeStoreId] = currentSiteUiState;
    writePersistedUiStateMap(existing);
  }, [activeStoreId, currentSiteUiState]);

  useEffect(() => {
    if (!activeStoreId) {
      return;
    }
    const existing = readDashboardLayoutMap();
    existing[activeStoreId] = {
      version: DASHBOARD_LAYOUT_VERSION,
      storeOrder: normalizeSectionOrder(storeSectionOrder, DEFAULT_STORE_SECTION_ORDER),
      siteOrder: normalizeSectionOrder(siteSectionOrder, DEFAULT_SITE_SECTION_ORDER),
      collapsed: collapsedSections,
      hidden: hiddenSections
    };
    writeDashboardLayoutMap(existing);
  }, [activeStoreId, storeSectionOrder, siteSectionOrder, collapsedSections, hiddenSections]);

  useEffect(() => {
    if (!activeStoreId || isLoading) {
      return;
    }

    const hasStoreSnapshotData = stats !== null;
    const hasSiteSnapshotData = siteContent !== null || plugins !== null;
    if (!hasStoreSnapshotData && !hasSiteSnapshotData) {
      return;
    }

    const nextSnapshot: PersistedSnapshot = {
      capturedAt: new Date().toISOString(),
      store: currentStoreSnapshot,
      site: currentSiteSnapshot
    };
    const snapshotMap = readSnapshotMap();
    snapshotMap[activeStoreId] = nextSnapshot;
    writeSnapshotMap(snapshotMap);
  }, [activeStoreId, isLoading, stats, siteContent, plugins, currentStoreSnapshot, currentSiteSnapshot]);

  useEffect(() => {
    if (!activeStore) {
      return;
    }

    if (!quickTrafficBaseUrl) {
      setQuickTrafficBaseUrl(activeStore.storeUrl);
    }
  }, [activeStore?.id, activeStore?.storeUrl, quickTrafficBaseUrl]);

  useEffect(() => {
    if (!activeStore) {
      return;
    }
    if (!quickSitePurgeUrl) {
      setQuickSitePurgeUrl(activeStore.storeUrl);
    }
  }, [activeStore?.id, activeStore?.storeUrl, quickSitePurgeUrl]);

  useEffect(() => {
    if (activeModuleKey !== "quick-importer") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const settings = payload && typeof payload.settings === "object" ? (payload.settings as Record<string, unknown>) : null;
    if (!settings) {
      return;
    }

    if (typeof settings.max_upload_mb === "number") {
      setImporterMaxUploadMb(String(settings.max_upload_mb));
    }
    if (typeof settings.batch_size === "number") {
      setImporterBatchSize(String(settings.batch_size));
    }
    setImporterAutoCreateTerms(Number(settings.auto_create_terms ?? 0) > 0);
    if (typeof settings.default_import_mode === "string") {
      setImporterDefaultImportMode(settings.default_import_mode);
    }
    if (typeof settings.default_matching_key === "string") {
      setImporterDefaultMatchingKey(settings.default_matching_key);
    }
    if (typeof settings.default_delimiter === "string" && settings.default_delimiter.length > 0) {
      setImporterDefaultDelimiter(settings.default_delimiter[0]);
    }
    setImporterUtf8Bom(Number(settings.utf8_bom ?? 0) > 0);
    setImporterDebugMode(Number(settings.debug_mode ?? 0) > 0);
    setImporterScheduledExportsEnabled(Number(settings.scheduled_exports_enabled ?? 0) > 0);
  }, [activeModuleKey, activeModuleResult, quickSeoSchemaEditorType]);

  useEffect(() => {
    if (activeModuleKey !== "quick-images") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const assets = payload && typeof payload.assets === "object" ? (payload.assets as Record<string, unknown>) : null;
    if (!assets) {
      return;
    }

    if (!quickImagesWatermarkId && typeof assets.watermarkAttachmentId === "number") {
      setQuickImagesWatermarkId(String(assets.watermarkAttachmentId));
    }
    if (!quickImagesLogoId && typeof assets.logoAttachmentId === "number") {
      setQuickImagesLogoId(String(assets.logoAttachmentId));
    }
  }, [activeModuleKey, activeModuleResult, quickImagesLogoId, quickImagesWatermarkId]);

  useEffect(() => {
    if (activeModuleKey !== "quick-mail") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const settings = payload && typeof payload.settings === "object" ? (payload.settings as Record<string, unknown>) : null;
    const supportedEvents =
      payload && typeof payload.supportedEvents === "object" ? (payload.supportedEvents as Record<string, unknown>) : null;
    const mappings = payload && typeof payload.mappings === "object" ? (payload.mappings as Record<string, unknown>) : null;
    if (settings) {
      if (typeof settings.deliveryMode === "string") {
        setQuickMailDeliveryMode(settings.deliveryMode);
      }
      if (typeof settings.provider === "string") {
        setQuickMailProvider(settings.provider);
      }
      if (typeof settings.fromName === "string") {
        setQuickMailFromName(settings.fromName);
      }
      if (typeof settings.fromEmail === "string") {
        setQuickMailFromEmail(settings.fromEmail);
      }
      if (typeof settings.replyTo === "string") {
        setQuickMailReplyTo(settings.replyTo);
      }
      if (typeof settings.smtpHost === "string") {
        setQuickMailSmtpHost(settings.smtpHost);
      }
      if (typeof settings.smtpPort === "string") {
        setQuickMailSmtpPort(settings.smtpPort);
      }
      if (typeof settings.smtpUser === "string") {
        setQuickMailSmtpUser(settings.smtpUser);
      }
      if (typeof settings.smtpEncryption === "string") {
        setQuickMailSmtpEncryption(settings.smtpEncryption);
      }
      if (typeof settings.queueBatchSize === "number") {
        setQuickMailQueueBatchSize(String(settings.queueBatchSize));
      }
      if (typeof settings.logRetentionDays === "number") {
        setQuickMailLogRetentionDays(String(settings.logRetentionDays));
      }
      setQuickMailFallbackToWpMail(Boolean(settings.fallbackToWpMail));
      setQuickMailQueueEnabled(Boolean(settings.queueEnabled));
      setQuickMailLogBodies(Boolean(settings.logBodies));
    }

    if (!quickMailMappingEvent && supportedEvents) {
      const keys = Object.keys(supportedEvents);
      if (keys.length > 0) {
        setQuickMailMappingEvent(keys[0]);
      }
    }
    if (mappings && quickMailMappingEvent && mappings[quickMailMappingEvent] && typeof mappings[quickMailMappingEvent] === "object") {
      const current = mappings[quickMailMappingEvent] as Record<string, unknown>;
      setQuickMailMappingEnabled(Number(current.enabled ?? 0) > 0);
      if (typeof current.templateId === "number") {
        setQuickMailMappingTemplateId(String(current.templateId));
      }
      if (typeof current.role === "string") {
        setQuickMailMappingRole(current.role);
      }
      if (typeof current.orderStatus === "string") {
        setQuickMailMappingOrderStatus(current.orderStatus);
      }
      if (typeof current.userMeta === "string") {
        setQuickMailMappingUserMeta(current.userMeta);
      }
    }
  }, [activeModuleKey, activeModuleResult, quickMailMappingEvent]);

  useEffect(() => {
    if (activeModuleKey !== "quick-quotes") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const settings = payload && typeof payload.settings === "object" ? (payload.settings as Record<string, unknown>) : null;
    if (!settings) {
      return;
    }

    if (typeof settings.default_tax_percent === "number") {
      setQuickQuotesDefaultTaxPercent(String(settings.default_tax_percent));
    }
    if (typeof settings.default_discount_percent === "number") {
      setQuickQuotesDefaultDiscountPercent(String(settings.default_discount_percent));
    }
    if (typeof settings.email_notifications === "string") {
      setQuickQuotesNotificationsEnabled(settings.email_notifications === "1");
    }
    if (typeof settings.notification_email === "string") {
      setQuickQuotesNotificationEmail(settings.notification_email);
    }
  }, [activeModuleKey, activeModuleResult]);

  useEffect(() => {
    if (activeModuleKey !== "quick-schedule") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const settings = payload && typeof payload.settings === "object" ? (payload.settings as Record<string, unknown>) : null;
    if (!settings) {
      return;
    }

    if (typeof settings.admin_email === "string") {
      setQuickScheduleAdminEmail(settings.admin_email);
    }
    if (typeof settings.consultation_fee === "number") {
      setQuickScheduleConsultationFee(String(settings.consultation_fee));
    }
    if (typeof settings.stripe_fee_percent === "number") {
      setQuickScheduleStripeFeePercent(String(settings.stripe_fee_percent));
    }
    if (typeof settings.stripe_fee_fixed === "number") {
      setQuickScheduleStripeFeeFixed(String(settings.stripe_fee_fixed));
    }
    if (typeof settings.quick_quotes_integration_enabled === "string") {
      setQuickScheduleQuoteIntegration(settings.quick_quotes_integration_enabled === "1");
    }
    if (typeof settings.quick_forms_integration_enabled === "string") {
      setQuickScheduleFormsIntegration(settings.quick_forms_integration_enabled === "1");
    }
  }, [activeModuleKey, activeModuleResult]);

  useEffect(() => {
    if (activeModuleKey !== "quick-points") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const settings = payload && typeof payload.settings === "object" ? (payload.settings as Record<string, unknown>) : null;
    const filters = payload && typeof payload.filters === "object" ? (payload.filters as Record<string, unknown>) : null;
    if (settings) {
      if (typeof settings.points_per_currency === "number") {
        setQuickPointsPointsPerCurrency(String(settings.points_per_currency));
      }
      if (typeof settings.redemption_enabled === "number") {
        setQuickPointsRedemptionEnabled(settings.redemption_enabled > 0);
      }
      if (typeof settings.redemption_points === "number") {
        setQuickPointsRedemptionPoints(String(settings.redemption_points));
      }
      if (typeof settings.redemption_value === "number") {
        setQuickPointsRedemptionValue(String(settings.redemption_value));
      }
      if (typeof settings.expiry_enabled === "number") {
        setQuickPointsExpiryEnabled(settings.expiry_enabled > 0);
      }
      if (typeof settings.expiry_days === "number") {
        setQuickPointsExpiryDays(String(settings.expiry_days));
      }
      if (typeof settings.max_redeem_per_order === "number") {
        setQuickPointsMaxRedeemPerOrder(String(settings.max_redeem_per_order));
      }
      if (typeof settings.min_cart_total_for_redeem === "number") {
        setQuickPointsMinCartTotalForRedeem(String(settings.min_cart_total_for_redeem));
      }
      if (typeof settings.order_status_trigger === "string") {
        setQuickPointsOrderStatusTrigger(settings.order_status_trigger);
      }
      if (typeof settings.enable_tiers === "number") {
        setQuickPointsEnableTiers(settings.enable_tiers > 0);
      }
      if (typeof settings.enable_referrals === "number") {
        setQuickPointsEnableReferrals(settings.enable_referrals > 0);
      }
      if (typeof settings.enable_activity_rewards === "number") {
        setQuickPointsEnableActivityRewards(settings.enable_activity_rewards > 0);
      }
    }
    if (filters) {
      if (typeof filters.userId === "number" && !quickPointsTxUserId) {
        setQuickPointsTxUserId(filters.userId > 0 ? String(filters.userId) : "");
      }
      if (typeof filters.type === "string" && !quickPointsTxType) {
        setQuickPointsTxType(filters.type);
      }
      if (typeof filters.dateFrom === "string" && !quickPointsTxDateFrom) {
        setQuickPointsTxDateFrom(filters.dateFrom);
      }
      if (typeof filters.dateTo === "string" && !quickPointsTxDateTo) {
        setQuickPointsTxDateTo(filters.dateTo);
      }
    }
    if (typeof payload?.page === "number") {
      setQuickPointsTxPage(String(payload.page));
    }
    if (typeof payload?.perPage === "number") {
      setQuickPointsTxPerPage(String(payload.perPage));
    }
  }, [
    activeModuleKey,
    activeModuleResult,
    quickPointsTxDateFrom,
    quickPointsTxDateTo,
    quickPointsTxType,
    quickPointsTxUserId
  ]);

  useEffect(() => {
    if (activeModuleKey !== "quick-site") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const settings = payload && typeof payload.settings === "object" ? (payload.settings as Record<string, unknown>) : null;
    const integrations = payload && typeof payload.integrations === "object" ? (payload.integrations as Record<string, unknown>) : null;

    if (settings) {
      setQuickSitePageCacheEnabled(Number(settings.page_cache_enabled ?? 0) > 0);
      setQuickSiteSafeMode(Number(settings.safe_mode ?? 0) > 0);
      setQuickSiteCacheSearch(Number(settings.cache_search ?? 0) > 0);
      setQuickSiteSplitDevice(Number(settings.split_device ?? 0) > 0);
      setQuickSiteSplitLanguage(Number(settings.split_language ?? 0) > 0);
      setQuickSiteAddCacheHeaders(Number(settings.add_cache_headers ?? 0) > 0);
      setQuickSiteDisableEtagHeader(Number(settings.disable_etag_header ?? 0) > 0);
      setQuickSitePurgeOnCommentChange(Number(settings.purge_on_comment_change ?? 0) > 0);
      setQuickSiteDebugLog(Number(settings.debug_log ?? 0) > 0);
      setQuickSiteDropinEnabled(Number(settings.dropin_enabled ?? 0) > 0);
      setQuickSiteDisableEmojis(Number(settings.disable_emojis ?? 0) > 0);
      setQuickSiteDisableEmbeds(Number(settings.disable_embeds ?? 0) > 0);
      setQuickSiteRemoveAssetQueryStrings(Number(settings.remove_asset_query_strings ?? 0) > 0);
      setQuickSiteLazyloadImages(Number(settings.lazyload_images ?? 0) > 0);
      setQuickSiteDeferJs(Number(settings.defer_js ?? 0) > 0);
      setQuickSiteMinifyAssets(Number(settings.minify_assets ?? 0) > 0);
      setQuickSiteDbCleanupEnabled(Number(settings.db_cleanup_enabled ?? 0) > 0);
      setQuickSiteDbOptimizeTables(Number(settings.db_optimize_tables ?? 0) > 0);

      if (typeof settings.cache_ttl === "number") {
        setQuickSiteCacheTtl(String(settings.cache_ttl));
      }
      if (typeof settings.heartbeat_admin === "number") {
        setQuickSiteHeartbeatAdmin(String(settings.heartbeat_admin));
      }
      if (typeof settings.heartbeat_editor === "number") {
        setQuickSiteHeartbeatEditor(String(settings.heartbeat_editor));
      }
      if (typeof settings.heartbeat_front === "number") {
        setQuickSiteHeartbeatFront(String(settings.heartbeat_front));
      }
      if (typeof settings.db_delete_revisions_days === "number") {
        setQuickSiteDbDeleteRevisionsDays(String(settings.db_delete_revisions_days));
      }
      if (typeof settings.db_delete_autodraft_days === "number") {
        setQuickSiteDbDeleteAutodraftDays(String(settings.db_delete_autodraft_days));
      }
      if (typeof settings.db_delete_trash_days === "number") {
        setQuickSiteDbDeleteTrashDays(String(settings.db_delete_trash_days));
      }

      if (typeof settings.query_whitelist === "string") {
        setQuickSiteQueryWhitelist(settings.query_whitelist);
      }
      if (typeof settings.ignore_query_prefixes === "string") {
        setQuickSiteIgnoreQueryPrefixes(settings.ignore_query_prefixes);
      }
      if (typeof settings.exclude_urls === "string") {
        setQuickSiteExcludeUrls(settings.exclude_urls);
      }
      if (typeof settings.exclude_cookies === "string") {
        setQuickSiteExcludeCookies(settings.exclude_cookies);
      }
      if (typeof settings.exclude_user_agents === "string") {
        setQuickSiteExcludeUserAgents(settings.exclude_user_agents);
      }
      if (typeof settings.preload_assets === "string") {
        setQuickSitePreloadAssets(settings.preload_assets);
      }
      if (typeof settings.defer_excludes === "string") {
        setQuickSiteDeferExcludes(settings.defer_excludes);
      }
      if (typeof settings.minify_excludes === "string") {
        setQuickSiteMinifyExcludes(settings.minify_excludes);
      }
    }

    if (integrations) {
      setQuickSiteIntegrationSeo(Number(integrations.quick_seo ?? 0) > 0);
      setQuickSiteIntegrationAudit(Number(integrations.quick_audit ?? 0) > 0);
      setQuickSiteIntegrationCode(Number(integrations.quick_code ?? 0) > 0);
      setQuickSiteIntegrationTraffic(Number(integrations.quick_traffic ?? 0) > 0);
    }
  }, [activeModuleKey, activeModuleResult]);

  useEffect(() => {
    if (activeModuleKey !== "quick-traffic") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const settings = payload && typeof payload.settings === "object" ? (payload.settings as Record<string, unknown>) : null;
    const range = payload && typeof payload.range === "object" ? (payload.range as Record<string, unknown>) : null;
    const pageFilters =
      payload && typeof payload.pageFilters === "object" ? (payload.pageFilters as Record<string, unknown>) : null;
    const integrations =
      payload && typeof payload.integrations === "object" ? (payload.integrations as Record<string, unknown>) : null;
    if (settings) {
      if (typeof settings.respect_dnt === "number") {
        setQuickTrafficRespectDnt(settings.respect_dnt > 0);
      }
      if (typeof settings.bot_filtering === "number") {
        setQuickTrafficBotFiltering(settings.bot_filtering > 0);
      }
      if (typeof settings.events_retention_days === "number") {
        setQuickTrafficEventsRetentionDays(String(settings.events_retention_days));
      }
      if (typeof settings.daily_retention_days === "number") {
        setQuickTrafficDailyRetentionDays(String(settings.daily_retention_days));
      }
      if (Array.isArray(settings.excluded_ips)) {
        const text = settings.excluded_ips
          .map((item) => (typeof item === "string" ? item : ""))
          .filter(Boolean)
          .join("\n");
        setQuickTrafficExcludedIps(text);
      }
      if (Array.isArray(settings.excluded_roles)) {
        setQuickTrafficExcludedRoles(
          settings.excluded_roles
            .map((item) => (typeof item === "string" ? item : ""))
            .filter(Boolean)
        );
      }
    }
    if (range) {
      if (typeof range.range === "string") {
        setQuickTrafficRange(range.range);
      }
      if (typeof range.start === "string") {
        setQuickTrafficStartDate(range.start);
      }
      if (typeof range.end === "string") {
        setQuickTrafficEndDate(range.end);
      }
    }
    if (pageFilters) {
      if (typeof pageFilters.postType === "string") {
        setQuickTrafficPagePostType(pageFilters.postType);
      }
      if (typeof pageFilters.sortBy === "string") {
        setQuickTrafficPageSortBy(pageFilters.sortBy);
      }
      if (typeof pageFilters.sortOrder === "string") {
        setQuickTrafficPageSortOrder(pageFilters.sortOrder);
      }
    }
    if (integrations) {
      setQuickTrafficIntegrationSeo(Number(integrations.quick_seo ?? 0) > 0);
      setQuickTrafficIntegrationAudit(Number(integrations.quick_audit ?? 0) > 0);
      setQuickTrafficIntegrationCode(Number(integrations.quick_code ?? 0) > 0);
      setQuickTrafficIntegrationSite(Number(integrations.quick_site ?? 0) > 0);
    }
  }, [activeModuleKey, activeModuleResult]);

  useEffect(() => {
    if (activeModuleKey !== "quick-seo") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const robots = payload && typeof payload.robots === "object" ? (payload.robots as Record<string, unknown>) : null;
    const canonical = payload && typeof payload.canonical === "object" ? (payload.canonical as Record<string, unknown>) : null;
    const schema = payload && typeof payload.schema === "object" ? (payload.schema as Record<string, unknown>) : null;
    if (payload && typeof payload.schemaType === "string") {
      setQuickSeoSchemaEditorType(payload.schemaType);
    }
    if (payload && typeof payload.schemaTemplate === "string") {
      setQuickSeoSchemaEditorJson(payload.schemaTemplate);
    }
    if (robots && typeof robots.content === "string") {
      setQuickSeoRobotsContent(robots.content);
    }
    if (canonical && typeof canonical.mode === "string") {
      setQuickSeoCanonicalMode(canonical.mode);
    }
    if (schema && typeof schema.templates === "object" && schema.templates) {
      const templates = schema.templates as Record<string, unknown>;
      const template = templates[quickSeoSchemaEditorType];
      if (typeof template === "string") {
        setQuickSeoSchemaEditorJson(template);
      }
    }
  }, [activeModuleKey, activeModuleResult]);

  useEffect(() => {
    if (activeModuleKey !== "quick-audit") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const scanSettings =
      payload && typeof payload.scanSettings === "object" ? (payload.scanSettings as Record<string, unknown>) : null;
    const integrations =
      payload && typeof payload.integrations === "object" ? (payload.integrations as Record<string, unknown>) : null;

    if (scanSettings) {
      if (typeof scanSettings.maxPages === "number") {
        setQuickAuditMaxPages(String(scanSettings.maxPages));
      }
      if (typeof scanSettings.maxDepth === "number") {
        setQuickAuditMaxDepth(String(scanSettings.maxDepth));
      }
      if (typeof scanSettings.scanMode === "string") {
        setQuickAuditScanMode(scanSettings.scanMode);
      }
    }
    if (integrations) {
      setQuickAuditIntegrationSeo(Number(integrations.quick_seo ?? 0) > 0);
      setQuickAuditIntegrationCode(Number(integrations.quick_code ?? 0) > 0);
      setQuickAuditIntegrationTraffic(Number(integrations.quick_traffic ?? 0) > 0);
      setQuickAuditIntegrationSite(Number(integrations.quick_site ?? 0) > 0);
    }
  }, [activeModuleKey, activeModuleResult]);

  useEffect(() => {
    if (activeModuleKey !== "quick-code") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const settings = payload && typeof payload.settings === "object" ? (payload.settings as Record<string, unknown>) : null;
    if (!settings) {
      return;
    }

    if (typeof settings.enable_global === "number") {
      setQuickCodeEnableGlobal(settings.enable_global > 0);
    }
    if (typeof settings.enable_per_page === "number") {
      setQuickCodeEnablePerPage(settings.enable_per_page > 0);
    }
    if (typeof settings.default_css_location === "string") {
      setQuickCodeDefaultCssLocation(settings.default_css_location);
    }
    if (typeof settings.default_js_location === "string") {
      setQuickCodeDefaultJsLocation(settings.default_js_location);
    }
    if (typeof settings.body_open_fallback === "number") {
      setQuickCodeBodyOpenFallback(settings.body_open_fallback > 0);
    }
    if (typeof settings.disable_all === "number") {
      setQuickCodeDisableAll(settings.disable_all > 0);
    }
    if (typeof settings.exclude_admins === "number") {
      setQuickCodeExcludeAdmins(settings.exclude_admins > 0);
    }
    if (typeof settings.respect_dnt === "number") {
      setQuickCodeRespectDnt(settings.respect_dnt > 0);
    }
    if (typeof settings.disable_on_preview === "number") {
      setQuickCodeDisableOnPreview(settings.disable_on_preview > 0);
    }
  }, [activeModuleKey, activeModuleResult]);

  useEffect(() => {
    if (activeModuleKey !== "quick-ship") {
      return;
    }

    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const settings = payload && typeof payload.settings === "object" ? (payload.settings as Record<string, unknown>) : null;
    const presets = payload && Array.isArray(payload.presets) ? (payload.presets as Array<Record<string, unknown>>) : [];
    if (settings) {
      if (typeof settings.matching_mode === "string") {
        setQuickShipMatchingMode(settings.matching_mode);
      }
      if (typeof settings.fallback_rate === "string") {
        setQuickShipFallbackRate(settings.fallback_rate);
      }
      if (typeof settings.taxable === "number") {
        setQuickShipTaxableSetting(settings.taxable > 0);
      }
      if (typeof settings.hide_other_methods === "number") {
        setQuickShipHideOtherMethods(settings.hide_other_methods > 0);
      }
    }
    if (!quickShipPresetId && presets.length > 0 && typeof presets[0].id === "string") {
      setQuickShipPresetId(presets[0].id);
    }
  }, [activeModuleKey, activeModuleResult, quickShipPresetId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const usesPlatformModifier = event.metaKey || event.ctrlKey;
      if (!usesPlatformModifier) {
        return;
      }

      if (event.key.toLowerCase() === "k") {
        event.preventDefault();
        quickFindInputRef.current?.focus();
        return;
      }

      if (event.key === "1") {
        setMode("site");
      } else if (event.key === "2") {
        setMode("store");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const onConnectStore = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setStatus("");
    setError("");
    const maxSitesAllowed = PLAN_LIMITS[planTier];
    if (stores.length >= maxSitesAllowed) {
      setError(
        `Site limit reached (${maxSitesAllowed}). Upgrade to add more sites (plans: 1, 5, or 20 sites).`
      );
      return;
    }
    setIsLoading(true);

    try {
      const result = await getQuickwooApi().connectStore({
        storeName: form.storeName,
        storeUrl: form.storeUrl,
        consumerKey: form.consumerKey,
        consumerSecret: form.consumerSecret,
        wpUsername: form.wpUsername,
        wpApplicationPassword: form.wpApplicationPassword
      });

      if (!result.ok || !result.store) {
        throw new Error(result.message);
      }

      setStatus(result.message);
      setForm(initialFormState);
      setShowConnectForm(false);
      await loadStores();
      setActiveStoreId(result.store.id);
      await loadActiveStoreData(result.store);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const onDisconnectStore = async (): Promise<void> => {
    if (!activeStore) {
      setError("Select a connected site first.");
      return;
    }

    const shouldDisconnect = window.confirm(
      `Disconnect ${activeStore.storeName}? This removes its saved credentials from this desktop app.`
    );

    if (!shouldDisconnect) {
      return;
    }

    setStatus("");
    setError("");
    setIsDisconnecting(true);

    try {
      const result = await getQuickwooApi().disconnectStore(activeStore.id);
      if (!result.ok) {
        throw new Error(result.message);
      }

      setShowConnectedSitesMenu(false);
      const nextStores = await loadStores();
      const nextActive = nextStores[0] ?? null;
      if (nextActive) {
        setActiveStoreId(nextActive.id);
        await loadActiveStoreData(nextActive);
      }
      setStatus(result.message);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsDisconnecting(false);
    }
  };

  const onInstallPlugin = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setStatus("");
    setError("");

    if (!activeStore) {
      setError("Select a connected site before installing plugins.");
      return;
    }

    setIsLoading(true);
    try {
      const installed = await getQuickwooApi().installSitePlugin(activeStore.id, {
        slug: pluginSlug.trim(),
        status: "inactive"
      });
      setStatus(`Installed plugin ${installed.name}.`);
      setPluginSlug("");
      await refreshPlugins();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const onSetPluginStatus = async (plugin: string, status: "active" | "inactive"): Promise<void> => {
    if (!activeStore) {
      return;
    }

    setStatus("");
    setError("");
    setIsLoading(true);

    try {
      const updated = await getQuickwooApi().setSitePluginStatus(activeStore.id, { plugin, status });
      setStatus(`${updated.name} is now ${updated.status}.`);
      await refreshPlugins();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const onUpdatePlugin = async (plugin: string): Promise<void> => {
    if (!activeStore) {
      return;
    }

    setStatus("");
    setError("");
    setIsLoading(true);

    try {
      const updated = await getQuickwooApi().updateSitePlugin(activeStore.id, { plugin });
      setStatus(`Updated ${updated.name} to version ${updated.version ?? "latest"}.`);
      await refreshPlugins();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const onDeletePlugin = async (plugin: string): Promise<void> => {
    if (!activeStore) {
      return;
    }
    const confirmed = window.confirm(`Delete plugin "${plugin}" from the WordPress server?`);
    if (!confirmed) {
      return;
    }

    setStatus("");
    setError("");
    setIsLoading(true);

    try {
      const result = await getQuickwooApi().deleteSitePlugin(activeStore.id, { plugin });
      setStatus(result.message);
      await refreshPlugins();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const onTogglePluginSelection = (plugin: string): void => {
    setSelectedPluginKeys((prev) => (prev.includes(plugin) ? prev.filter((item) => item !== plugin) : [...prev, plugin]));
  };

  const onToggleAllPlugins = (): void => {
    if (!plugins || plugins.plugins.length === 0) {
      setSelectedPluginKeys([]);
      return;
    }

    const all = plugins.plugins.map((item) => item.plugin);
    setSelectedPluginKeys((prev) => (prev.length === all.length ? [] : all));
  };

  const onBulkPluginStatus = async (statusValue: "active" | "inactive"): Promise<void> => {
    if (!activeStore || selectedPluginKeys.length === 0) {
      return;
    }
    if (statusValue === "inactive") {
      const confirmed = window.confirm(`Deactivate ${selectedPluginKeys.length} selected plugin(s)?`);
      if (!confirmed) {
        return;
      }
    }

    const previousStatuses = new Map<string, "active" | "inactive">();
    if (plugins) {
      for (const plugin of plugins.plugins) {
        if (selectedPluginKeys.includes(plugin.plugin)) {
          previousStatuses.set(plugin.plugin, plugin.status);
        }
      }
    }

    setStatus("");
    setError("");
    setIsLoading(true);
    let updatedCount = 0;
    try {
      for (const plugin of selectedPluginKeys) {
        await getQuickwooApi().setSitePluginStatus(activeStore.id, { plugin, status: statusValue });
        updatedCount += 1;
      }
      await refreshPlugins();
      const undoExpiresAt = Date.now() + 30_000;
      const undoEntries: PluginStatusUndoState[] = [];
      for (const plugin of selectedPluginKeys) {
        const previousStatus = previousStatuses.get(plugin);
        if (previousStatus && previousStatus !== statusValue) {
          undoEntries.push({ plugin, previousStatus, expiresAt: undoExpiresAt });
        }
      }
      if (undoEntries.length > 0) {
        setPluginStatusUndo((prev) => [...undoEntries, ...prev].slice(0, 80));
      }
      setStatus(`Updated ${updatedCount} plugin(s) to ${statusValue}. Undo available for 30 seconds.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const onBulkPluginUpdate = async (): Promise<void> => {
    if (!activeStore || selectedPluginKeys.length === 0) {
      return;
    }
    setStatus("");
    setError("");
    setIsLoading(true);
    let updatedCount = 0;
    try {
      for (const plugin of selectedPluginKeys) {
        await getQuickwooApi().updateSitePlugin(activeStore.id, { plugin });
        updatedCount += 1;
      }
      await refreshPlugins();
      setStatus(`Updated ${updatedCount} plugin(s).`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const onBulkPluginDelete = async (): Promise<void> => {
    if (!activeStore || selectedPluginKeys.length === 0) {
      return;
    }

    const confirmed = window.confirm(
      `Delete ${selectedPluginKeys.length} selected plugin(s)? This removes plugin files from the server.`
    );
    if (!confirmed) {
      return;
    }

    setStatus("");
    setError("");
    setIsLoading(true);
    let deletedCount = 0;
    try {
      for (const plugin of selectedPluginKeys) {
        await getQuickwooApi().deleteSitePlugin(activeStore.id, { plugin });
        deletedCount += 1;
      }
      setSelectedPluginKeys([]);
      await refreshPlugins();
      setStatus(`Deleted ${deletedCount} plugin(s).`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const onUndoPluginStatus = async (entry: PluginStatusUndoState): Promise<void> => {
    if (!activeStore) {
      return;
    }
    if (Date.now() > entry.expiresAt) {
      setPluginStatusUndo((prev) => prev.filter((item) => item.plugin !== entry.plugin));
      setError(`Undo expired for ${entry.plugin}.`);
      return;
    }
    setStatus("");
    setError("");
    setIsLoading(true);
    try {
      await getQuickwooApi().setSitePluginStatus(activeStore.id, {
        plugin: entry.plugin,
        status: entry.previousStatus
      });
      setPluginStatusUndo((prev) => prev.filter((item) => item.plugin !== entry.plugin));
      await refreshPlugins();
      setStatus(`Restored ${entry.plugin} to ${entry.previousStatus}.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const runToolbarPluginOpen = async (icon: ToolbarPluginIcon): Promise<void> => {
    if (!activeStore) {
      setError("Select a connected site first.");
      return;
    }
    const operation = beginOperation(
      `toolbar:${activeStore.id}:${icon.key}:${icon.action}`,
      icon.key,
      `${icon.label} · open`,
      {
        type: "toolbar-open",
        storeId: activeStore.id,
        moduleKey: icon.key,
        action: icon.action
      }
    );
    if (!operation) {
      return;
    }

    setStatus("");
    setError("");
    setIsLoading(true);
    setActiveActionIndicator({ moduleKey: icon.key, label: icon.action });
    setActiveModuleKey(icon.key);
    const requestId = moduleActionRequestRef.current + 1;
    moduleActionRequestRef.current = requestId;
    const storeIdAtCall = activeStore.id;
    const moduleKeyAtCall = icon.key;

    try {
      const result = await getQuickwooApi().invokeConnectorModuleAction(storeIdAtCall, moduleKeyAtCall, icon.action);
      if (moduleActionRequestRef.current === requestId) {
        setActiveModuleResult(result);
        setStatus(result.message);
        completeOperation(operation, "success", result.message);
      } else {
        completeOperation(operation, "canceled", "Canceled by newer request.");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (moduleActionRequestRef.current === requestId) {
        setError(message);
        completeOperation(operation, "error", message);
      } else {
        completeOperation(operation, "canceled", "Canceled by newer request.");
      }
    } finally {
      if (moduleActionRequestRef.current === requestId) {
        setIsLoading(false);
        setActiveActionIndicator(null);
      }
    }
  };

  const onToolbarPluginClick = async (icon: ToolbarPluginIcon): Promise<void> => {
    const isInstalled = Boolean(installedExtensions[icon.key]);
    if (!isInstalled) {
      const theme = pluginSurfaceThemes[icon.key];
      setPendingExtensionInstall({
        key: icon.key,
        label: icon.label,
        subtitle: theme?.subtitle ?? "Extension module"
      });
      return;
    }
    await runToolbarPluginOpen(icon);
  };

  const onInstallExtensionAndOpen = async (): Promise<void> => {
    if (!activeStoreId || !pendingExtensionInstall) {
      return;
    }
    const nextState = { ...installedExtensions, [pendingExtensionInstall.key]: true };
    setInstalledExtensions(nextState);
    const map = readExtensionStateMap();
    map[activeStoreId] = nextState;
    writeExtensionStateMap(map);
    const icon = [...siteIcons, ...storeIcons].find((item) => item.key === pendingExtensionInstall.key);
    setPendingExtensionInstall(null);
    setStatus(`Installed extension: ${icon?.label ?? "Extension"}.`);
    if (icon) {
      await runToolbarPluginOpen(icon);
    }
  };

  const onSelectImporterFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) {
      setImporterUploadBase64("");
      setImporterUploadName("");
      return;
    }

    const text = await file.text();
    setImporterUploadBase64(textToBase64(text));
    setImporterUploadName(file.name);
  };

  const onSelectQuickSiteImportFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) {
      setQuickSiteImportName("");
      setQuickSiteImportBase64("");
      return;
    }

    const text = await file.text();
    setQuickSiteImportName(file.name);
    setQuickSiteImportBase64(textToBase64(text));
  };

  const saveCsvFromModuleResult = async (
    result: ConnectorModuleActionResult,
    fallbackFileName: string,
    missingPayloadMessage = "Connector returned no CSV payload."
  ): Promise<boolean> => {
    const payload = (result.payload ?? {}) as Record<string, unknown>;
    const csvBase64 = typeof payload.csvBase64 === "string" ? payload.csvBase64 : "";
    const fileName = typeof payload.filename === "string" && payload.filename.trim() ? payload.filename : fallbackFileName;

    if (!csvBase64) {
      setError(missingPayloadMessage);
      return false;
    }

    try {
      const api = getQuickwooApi();
      if (typeof api.saveCsvBase64 === "function") {
        const saveResult = await api.saveCsvBase64(fileName, csvBase64);
        if (!saveResult.saved) {
          setStatus("Export canceled.");
          return false;
        }
        setStatus(`${result.message} Saved to ${saveResult.filePath ?? fileName}.`);
        return true;
      }
      throw new Error("CSV save API unavailable");
    } catch {
      const binary = atob(csvBase64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }
      const blob = new Blob([bytes], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setStatus(`${result.message} Download triggered via fallback.`);
      return true;
    }
  };

  const onExporterRun = async (): Promise<void> => {
    if (!activeStore || activeModuleKey !== "quick-importer") {
      return;
    }

    try {
      const result = await onRunActiveModuleAction("export-csv", {
        entity: importerEntity,
        columns: importerSelectedColumns[importerEntity]
      });
      if (!result) {
        return;
      }
      const saved = await saveCsvFromModuleResult(
        result,
        `quick-${importerEntity}.csv`,
        `Exporter did not return CSV content. Connector message: ${result.message}. Upload the latest quick-connector.zip and reconnect.`
      );
      if (!saved) {
        return;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    }
  };

  const onRefreshConnection = async (): Promise<void> => {
    if (!activeStore) {
      return;
    }
    setStatus("");
    setError("");
    setIsLoading(true);
    try {
      await loadActiveStoreData(activeStore);
      setStatus("Connection refreshed.");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const onImporterRun = async (): Promise<void> => {
    if (!activeStore || activeModuleKey !== "quick-importer") {
      return;
    }

    if (!importerUploadBase64) {
      setError("Select a CSV file before importing.");
      return;
    }

    try {
      await onRunActiveModuleAction("import-csv", {
        entity: importerEntity,
        csvBase64: importerUploadBase64
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    }
  };

  const onToggleImporterColumn = (column: string): void => {
    setImporterSelectedColumns((prev) => {
      const current = prev[importerEntity];
      const exists = current.includes(column);
      const next = exists ? current.filter((item) => item !== column) : [...current, column];
      return { ...prev, [importerEntity]: next };
    });
  };

  const onRunActiveModuleAction = async (
    action: string,
    payload?: Record<string, unknown>
  ): Promise<ConnectorModuleActionResult | null> => {
    if (!activeStore || !activeModuleKey) {
      setError("Select a connected site and active module first.");
      return null;
    }
    const operation = beginOperation(
      `module:${activeStore.id}:${activeModuleKey}:${action}`,
      activeModuleKey,
      `${activeModuleKey} · ${action}`,
      {
        type: "module-action",
        storeId: activeStore.id,
        moduleKey: activeModuleKey,
        action,
        payload
      }
    );
    if (!operation) {
      return null;
    }

    setStatus("");
    setError("");
    setIsLoading(true);
    setActiveActionIndicator({ moduleKey: activeModuleKey, label: action });
    const requestId = moduleActionRequestRef.current + 1;
    moduleActionRequestRef.current = requestId;
    const moduleKeyAtCall = activeModuleKey;
    const storeIdAtCall = activeStore.id;

    try {
      const result = await getQuickwooApi().invokeConnectorModuleAction(storeIdAtCall, moduleKeyAtCall, action, payload);
      if (moduleActionRequestRef.current === requestId) {
        setActiveModuleResult(result);
        setStatus(result.message);
        completeOperation(operation, "success", result.message);
      } else {
        completeOperation(operation, "canceled", "Canceled by newer request.");
      }
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (moduleActionRequestRef.current === requestId) {
        setError(message);
        completeOperation(operation, "error", message);
      } else {
        completeOperation(operation, "canceled", "Canceled by newer request.");
      }
      return null;
    } finally {
      if (moduleActionRequestRef.current === requestId) {
        setIsLoading(false);
        setActiveActionIndicator(null);
      }
    }
  };

  const actionButtonLabel = (
    moduleKey: string,
    action: string,
    idleLabel: string,
    busyLabel: string
  ): string => {
    if (isLoading && activeActionIndicator?.moduleKey === moduleKey && activeActionIndicator.label === action) {
      return busyLabel;
    }

    return idleLabel;
  };

  const onRetryOperation = async (item: OperationQueueItem): Promise<void> => {
    if (!item.retry) {
      return;
    }

    if (item.retry.type === "module-action") {
      const retryOp = beginOperation(
        `module:${item.retry.storeId}:${item.retry.moduleKey}:${item.retry.action}`,
        item.retry.moduleKey,
        `${item.retry.moduleKey} · ${item.retry.action}`,
        item.retry
      );
      if (!retryOp) {
        return;
      }
      setIsLoading(true);
      setStatus("");
      setError("");
      setActiveActionIndicator({ moduleKey: item.retry.moduleKey, label: item.retry.action });
      try {
        const result = await getQuickwooApi().invokeConnectorModuleAction(
          item.retry.storeId,
          item.retry.moduleKey,
          item.retry.action,
          item.retry.payload
        );
        setActiveModuleKey(item.retry.moduleKey);
        setActiveModuleResult(result);
        setStatus(result.message);
        completeOperation(retryOp, "success", result.message);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setError(message);
        completeOperation(retryOp, "error", message);
      } finally {
        setIsLoading(false);
        setActiveActionIndicator(null);
      }
      return;
    }

    if (item.retry.type === "toolbar-open") {
      const retryOp = beginOperation(
        `toolbar:${item.retry.storeId}:${item.retry.moduleKey}:${item.retry.action}`,
        item.retry.moduleKey,
        `${item.retry.moduleKey} · open`,
        item.retry
      );
      if (!retryOp) {
        return;
      }
      setIsLoading(true);
      setStatus("");
      setError("");
      setActiveActionIndicator({ moduleKey: item.retry.moduleKey, label: item.retry.action });
      const requestId = moduleActionRequestRef.current + 1;
      moduleActionRequestRef.current = requestId;
      try {
        const result = await getQuickwooApi().invokeConnectorModuleAction(
          item.retry.storeId,
          item.retry.moduleKey,
          item.retry.action
        );
        if (moduleActionRequestRef.current === requestId) {
          setActiveModuleKey(item.retry.moduleKey);
          setActiveModuleResult(result);
          setStatus(result.message);
          completeOperation(retryOp, "success", result.message);
        } else {
          completeOperation(retryOp, "canceled", "Canceled by newer request.");
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (moduleActionRequestRef.current === requestId) {
          setError(message);
          completeOperation(retryOp, "error", message);
        } else {
          completeOperation(retryOp, "canceled", "Canceled by newer request.");
        }
      } finally {
        if (moduleActionRequestRef.current === requestId) {
          setIsLoading(false);
          setActiveActionIndicator(null);
        }
      }
    }
  };

  const onExportDiagnosticsBundle = (): void => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      app: {
        mode,
        activeStoreId,
        activeStoreName: activeStore?.storeName ?? null,
        activeStoreUrl: activeStore?.storeUrl ?? null,
        activeModuleKey,
        isLoading
      },
      connector: {
        health: connectorHealth,
        modulesCount: connectorModules?.count ?? 0,
        auditCount: connectorAuditLog?.count ?? 0,
        recentAuditEvents: connectorAuditLog?.events.slice(0, 25) ?? []
      },
      uiState: activeStoreId ? currentSiteUiState : null,
      latestStatus: status,
      latestError: error,
      recentFeedback: feedbackLog.slice(0, 50),
      operationQueue: operationQueue.slice(0, 50)
    };

    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const siteTag = (activeStore?.storeName ?? "site").replace(/[^a-z0-9-]+/gi, "-").toLowerCase();
    anchor.href = url;
    anchor.download = `quickwoo-diagnostics-${siteTag}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setStatus("Diagnostics bundle exported.");
  };

  const renderPluginSurface = (): ReactElement | null => {
    if (!activeModuleKey) {
      return null;
    }

    const theme = pluginSurfaceThemes[activeModuleKey] ?? {
      title: activeModuleKey,
      subtitle: "Module workspace",
      accent: "#4db3ff"
    };
    const payload = activeModuleResult?.payload as Record<string, unknown> | undefined;
    const summary =
      activeModuleKey === "quick-importer" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const importerSettings =
      activeModuleKey === "quick-importer" && payload && typeof payload.settings === "object" && payload.settings
        ? (payload.settings as Record<string, unknown>)
        : null;
    const importerLogs =
      activeModuleKey === "quick-importer" && payload && Array.isArray(payload.logs)
        ? (payload.logs as Array<Record<string, unknown>>)
        : [];
    const importerTemplates =
      activeModuleKey === "quick-importer" && payload && typeof payload.templates === "object" && payload.templates
        ? (payload.templates as Record<string, unknown>)
        : null;
    const importerTemplateNames =
      importerTemplates &&
      importerTemplateGroup in importerTemplates &&
      importerTemplates[importerTemplateGroup] &&
      typeof importerTemplates[importerTemplateGroup] === "object"
        ? Object.keys(importerTemplates[importerTemplateGroup] as Record<string, unknown>)
        : [];
    const quickSiteSummary =
      activeModuleKey === "quick-site" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickSiteLatestPages =
      activeModuleKey === "quick-site" && payload && Array.isArray(payload.latestPages)
        ? (payload.latestPages as Array<Record<string, unknown>>)
        : [];
    const quickSiteLatestPosts =
      activeModuleKey === "quick-site" && payload && Array.isArray(payload.latestPosts)
        ? (payload.latestPosts as Array<Record<string, unknown>>)
        : [];
    const quickSiteSettings =
      activeModuleKey === "quick-site" && payload && typeof payload.settings === "object" && payload.settings
        ? (payload.settings as Record<string, unknown>)
        : null;
    const quickSiteIntegrations =
      activeModuleKey === "quick-site" && payload && typeof payload.integrations === "object" && payload.integrations
        ? (payload.integrations as Record<string, unknown>)
        : null;
    const quickSiteCache =
      activeModuleKey === "quick-site" && payload && typeof payload.cache === "object" && payload.cache
        ? (payload.cache as Record<string, unknown>)
        : null;
    const quickSiteDatabase =
      activeModuleKey === "quick-site" && payload && typeof payload.database === "object" && payload.database
        ? (payload.database as Record<string, unknown>)
        : null;
    const quickSiteDiagnostics =
      activeModuleKey === "quick-site" && payload && typeof payload.diagnostics === "object" && payload.diagnostics
        ? (payload.diagnostics as Record<string, unknown>)
        : null;
    const quickSiteDbPreview =
      activeModuleKey === "quick-site" && payload && typeof payload.preview === "object" && payload.preview
        ? (payload.preview as Record<string, unknown>)
        : null;
    const quickSiteDbReport =
      activeModuleKey === "quick-site" && payload && typeof payload.report === "object" && payload.report
        ? (payload.report as Record<string, unknown>)
        : null;
    const quickSitePageId =
      activeModuleKey === "quick-site" && payload && typeof payload.pageId === "number" ? payload.pageId : null;
    const quickPointsSummary =
      activeModuleKey === "quick-points" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickPointsTopUsers =
      activeModuleKey === "quick-points" && payload && Array.isArray(payload.topUsers)
        ? (payload.topUsers as Array<Record<string, unknown>>)
        : [];
    const quickPointsBalances =
      activeModuleKey === "quick-points" && payload && Array.isArray(payload.balances)
        ? (payload.balances as Array<Record<string, unknown>>)
        : [];
    const quickPointsTiers =
      activeModuleKey === "quick-points" && payload && Array.isArray(payload.tiers)
        ? (payload.tiers as Array<Record<string, unknown>>)
        : [];
    const quickPointsTransactions =
      activeModuleKey === "quick-points" && payload && Array.isArray(payload.transactions)
        ? (payload.transactions as Array<Record<string, unknown>>)
        : [];
    const quickPointsSettings =
      activeModuleKey === "quick-points" && payload && typeof payload.settings === "object" && payload.settings
        ? (payload.settings as Record<string, unknown>)
        : null;
    const quickPointsLastExpiryRun =
      activeModuleKey === "quick-points" && payload && typeof payload.lastExpiryRun === "object" && payload.lastExpiryRun
        ? (payload.lastExpiryRun as Record<string, unknown>)
        : null;
    const quickPointsTransactionsPage =
      activeModuleKey === "quick-points" && payload && typeof payload.page === "number" ? payload.page : null;
    const quickPointsTransactionsTotal =
      activeModuleKey === "quick-points" && payload && typeof payload.total === "number" ? payload.total : null;
    const quickPointsTierSavedId =
      activeModuleKey === "quick-points" && payload && typeof payload.tierId === "number" ? payload.tierId : null;
    const quickPointsNewBalance =
      activeModuleKey === "quick-points" && payload && typeof payload.newBalance === "number" ? payload.newBalance : null;
    const quickAddSummary =
      activeModuleKey === "quick-add" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickAddRecentProducts =
      activeModuleKey === "quick-add" && payload && Array.isArray(payload.recentProducts)
        ? (payload.recentProducts as Array<Record<string, unknown>>)
        : [];
    const quickAddProductId =
      activeModuleKey === "quick-add" && payload && typeof payload.productId === "number" ? payload.productId : null;
    const quickVariationsSummary =
      activeModuleKey === "quick-variations" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickVariationsItems =
      activeModuleKey === "quick-variations" && payload && Array.isArray(payload.recentVariations)
        ? (payload.recentVariations as Array<Record<string, unknown>>)
        : [];
    const quickVariationsVariableProducts =
      activeModuleKey === "quick-variations" && payload && Array.isArray(payload.variableProducts)
        ? (payload.variableProducts as Array<Record<string, unknown>>)
        : [];
    const quickVariationsGeneratedRows =
      activeModuleKey === "quick-variations" && payload && Array.isArray(payload.generatedRows)
        ? (payload.generatedRows as Array<Record<string, unknown>>)
        : [];
    const quickVariationUpdatedId =
      activeModuleKey === "quick-variations" && payload && typeof payload.variationId === "number" ? payload.variationId : null;
    const quickVariationCreatedCount =
      activeModuleKey === "quick-variations" && payload && typeof payload.created === "number" ? payload.created : null;
    const quickFormsSummary =
      activeModuleKey === "quick-forms" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickFormsItems =
      activeModuleKey === "quick-forms" && payload && Array.isArray(payload.forms)
        ? (payload.forms as Array<Record<string, unknown>>)
        : [];
    const quickFormsSubmissions =
      activeModuleKey === "quick-forms" && payload && Array.isArray(payload.submissions)
        ? (payload.submissions as Array<Record<string, unknown>>)
        : [];
    const quickFormsSubmissionsPage =
      activeModuleKey === "quick-forms" && payload && typeof payload.page === "number" ? payload.page : null;
    const quickFormsSubmissionsTotal =
      activeModuleKey === "quick-forms" && payload && typeof payload.total === "number" ? payload.total : null;
    const quickFormsSavedId =
      activeModuleKey === "quick-forms" && payload && typeof payload.formId === "number" ? payload.formId : null;
    const quickFormsSubmissionId =
      activeModuleKey === "quick-forms" && payload && typeof payload.submissionId === "number" ? payload.submissionId : null;
    const quickQuotesSummary =
      activeModuleKey === "quick-quotes" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickQuotesItems =
      activeModuleKey === "quick-quotes" && payload && Array.isArray(payload.quotes)
        ? (payload.quotes as Array<Record<string, unknown>>)
        : [];
    const quickQuotesSettings =
      activeModuleKey === "quick-quotes" && payload && typeof payload.settings === "object" && payload.settings
        ? (payload.settings as Record<string, unknown>)
        : null;
    const quickQuotesCreatedId =
      activeModuleKey === "quick-quotes" && payload && typeof payload.quoteId === "number" ? payload.quoteId : null;
    const quickScheduleSummary =
      activeModuleKey === "quick-schedule" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickScheduleJobs =
      activeModuleKey === "quick-schedule" && payload && Array.isArray(payload.jobs)
        ? (payload.jobs as Array<Record<string, unknown>>)
        : [];
    const quickScheduleRuns =
      activeModuleKey === "quick-schedule" && payload && Array.isArray(payload.runs)
        ? (payload.runs as Array<Record<string, unknown>>)
        : [];
    const quickScheduleAppointments =
      activeModuleKey === "quick-schedule" && payload && Array.isArray(payload.appointments)
        ? (payload.appointments as Array<Record<string, unknown>>)
        : [];
    const quickScheduleSettings =
      activeModuleKey === "quick-schedule" && payload && typeof payload.settings === "object" && payload.settings
        ? (payload.settings as Record<string, unknown>)
        : null;
    const quickScheduleAppointmentsPage =
      activeModuleKey === "quick-schedule" && payload && typeof payload.page === "number" ? payload.page : null;
    const quickScheduleAppointmentsTotal =
      activeModuleKey === "quick-schedule" && payload && typeof payload.total === "number" ? payload.total : null;
    const quickScheduleJobId =
      activeModuleKey === "quick-schedule" && payload && typeof payload.jobId === "number" ? payload.jobId : null;
    const quickScheduleRunId =
      activeModuleKey === "quick-schedule" && payload && typeof payload.runId === "number" ? payload.runId : null;
    const quickScheduleAppointmentIdResult =
      activeModuleKey === "quick-schedule" && payload && typeof payload.appointmentId === "number" ? payload.appointmentId : null;
    const quickImagesSummary =
      activeModuleKey === "quick-images" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickImagesItems =
      activeModuleKey === "quick-images" && payload && Array.isArray(payload.images)
        ? (payload.images as Array<Record<string, unknown>>)
        : [];
    const quickImagesUpdatedId =
      activeModuleKey === "quick-images" && payload && typeof payload.attachmentId === "number" ? payload.attachmentId : null;
    const quickImagesAssets =
      activeModuleKey === "quick-images" && payload && typeof payload.assets === "object" && payload.assets
        ? (payload.assets as Record<string, unknown>)
        : null;
    const quickImagesProcessed =
      activeModuleKey === "quick-images" && payload && Array.isArray(payload.processed)
        ? (payload.processed as Array<Record<string, unknown>>)
        : [];
    const quickImagesErrors =
      activeModuleKey === "quick-images" && payload && Array.isArray(payload.errors)
        ? (payload.errors as Array<unknown>)
        : [];
    const quickShipSummary =
      activeModuleKey === "quick-ship" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickShipPendingOrders =
      activeModuleKey === "quick-ship" && payload && Array.isArray(payload.pendingOrders)
        ? (payload.pendingOrders as Array<Record<string, unknown>>)
        : [];
    const quickShipShipments =
      activeModuleKey === "quick-ship" && payload && Array.isArray(payload.shipments)
        ? (payload.shipments as Array<Record<string, unknown>>)
        : [];
    const quickShipRules =
      activeModuleKey === "quick-ship" && payload && Array.isArray(payload.rules)
        ? (payload.rules as Array<Record<string, unknown>>)
        : [];
    const quickShipPresets =
      activeModuleKey === "quick-ship" && payload && Array.isArray(payload.presets)
        ? (payload.presets as Array<Record<string, unknown>>)
        : [];
    const quickShipSettings =
      activeModuleKey === "quick-ship" && payload && typeof payload.settings === "object" && payload.settings
        ? (payload.settings as Record<string, unknown>)
        : null;
    const quickShipShipmentId =
      activeModuleKey === "quick-ship" && payload && typeof payload.shipmentId === "number" ? payload.shipmentId : null;
    const quickAccountantSummary =
      activeModuleKey === "quick-accountant" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickAccountantEntries =
      activeModuleKey === "quick-accountant" && payload && Array.isArray(payload.entries)
        ? (payload.entries as Array<Record<string, unknown>>)
        : [];
    const quickAccountantCategories =
      activeModuleKey === "quick-accountant" && payload && Array.isArray(payload.categories)
        ? (payload.categories as Array<Record<string, unknown>>)
        : [];
    const quickAccountantBudgets =
      activeModuleKey === "quick-accountant" && payload && Array.isArray(payload.budgets)
        ? (payload.budgets as Array<Record<string, unknown>>)
        : [];
    const quickAccountantReport =
      activeModuleKey === "quick-accountant" && payload && typeof payload.report === "object" && payload.report
        ? (payload.report as Record<string, unknown>)
        : null;
    const quickAccountantEntryId =
      activeModuleKey === "quick-accountant" && payload && typeof payload.entryId === "number" ? payload.entryId : null;
    const quickEditSummary =
      activeModuleKey === "quick-edit" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickEditRecentProducts =
      activeModuleKey === "quick-edit" && payload && Array.isArray(payload.recentProducts)
        ? (payload.recentProducts as Array<Record<string, unknown>>)
        : [];
    const quickEditUpdatedProductId =
      activeModuleKey === "quick-edit" && payload && typeof payload.productId === "number" ? payload.productId : null;
    const quickCourseSummary =
      activeModuleKey === "quick-course-builder" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickCourseItems =
      activeModuleKey === "quick-course-builder" && payload && Array.isArray(payload.courses)
        ? (payload.courses as Array<Record<string, unknown>>)
        : [];
    const quickCourseModules =
      activeModuleKey === "quick-course-builder" && payload && Array.isArray(payload.modules)
        ? (payload.modules as Array<Record<string, unknown>>)
        : [];
    const quickCourseTests =
      activeModuleKey === "quick-course-builder" && payload && Array.isArray(payload.tests)
        ? (payload.tests as Array<Record<string, unknown>>)
        : [];
    const quickCourseCreatedId =
      activeModuleKey === "quick-course-builder" && payload && typeof payload.courseId === "number" ? payload.courseId : null;
    const quickCourseCreatedModuleId =
      activeModuleKey === "quick-course-builder" && payload && typeof payload.moduleId === "number" ? payload.moduleId : null;
    const quickCourseCreatedTestId =
      activeModuleKey === "quick-course-builder" && payload && typeof payload.testId === "number" ? payload.testId : null;
    const quickCodeSummary =
      activeModuleKey === "quick-code" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickCodeItems =
      activeModuleKey === "quick-code" && payload && Array.isArray(payload.snippets)
        ? (payload.snippets as Array<Record<string, unknown>>)
        : [];
    const quickCodeSettings =
      activeModuleKey === "quick-code" && payload && typeof payload.settings === "object" && payload.settings
        ? (payload.settings as Record<string, unknown>)
        : null;
    const quickCodeHistory =
      activeModuleKey === "quick-code" && payload && Array.isArray(payload.history)
        ? (payload.history as Array<Record<string, unknown>>)
        : [];
    const quickCodeSavedId =
      activeModuleKey === "quick-code" && payload && typeof payload.snippetId === "number" ? payload.snippetId : null;
    const quickSeoSummary =
      activeModuleKey === "quick-seo" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickSeoRecommendations =
      activeModuleKey === "quick-seo" && payload && Array.isArray(payload.recommendations)
        ? (payload.recommendations as Array<Record<string, unknown>>)
        : [];
    const quickSeoContentItems =
      activeModuleKey === "quick-seo" && payload && Array.isArray(payload.content)
        ? (payload.content as Array<Record<string, unknown>>)
        : [];
    const quickSeoContentRows =
      activeModuleKey === "quick-seo" && payload && Array.isArray(payload.contentRows)
        ? (payload.contentRows as Array<Record<string, unknown>>)
        : [];
    const quickSeoTermRows =
      activeModuleKey === "quick-seo" && payload && Array.isArray(payload.termRows)
        ? (payload.termRows as Array<Record<string, unknown>>)
        : [];
    const quickSeoRedirects =
      activeModuleKey === "quick-seo" && payload && Array.isArray(payload.redirects)
        ? (payload.redirects as Array<Record<string, unknown>>)
        : [];
    const quickSeoRobots =
      activeModuleKey === "quick-seo" && payload && typeof payload.robots === "object" && payload.robots
        ? (payload.robots as Record<string, unknown>)
        : null;
    const quickSeoSitemap =
      activeModuleKey === "quick-seo" && payload && typeof payload.sitemap === "object" && payload.sitemap
        ? (payload.sitemap as Record<string, unknown>)
        : null;
    const quickSeoBrokenLinks =
      activeModuleKey === "quick-seo" && payload && Array.isArray(payload.brokenLinks)
        ? (payload.brokenLinks as Array<Record<string, unknown>>)
        : [];
    const quickSeoGeneratedDescription =
      activeModuleKey === "quick-seo" && payload && typeof payload.metaDescription === "string" ? payload.metaDescription : "";
    const quickSeoSchema =
      activeModuleKey === "quick-seo" && payload && typeof payload.schema === "object" && payload.schema
        ? (payload.schema as Record<string, unknown>)
        : null;
    const quickSeoCanonical =
      activeModuleKey === "quick-seo" && payload && typeof payload.canonical === "object" && payload.canonical
        ? (payload.canonical as Record<string, unknown>)
        : null;
    const quickSeoSchemaTypes =
      quickSeoSchema && Array.isArray(quickSeoSchema.types)
        ? (quickSeoSchema.types as Array<unknown>).map((item) => String(item))
        : [
            "WebPage",
            "Article",
            "BlogPosting",
            "NewsArticle",
            "Product",
            "Offer",
            "Person",
            "Organization",
            "Event",
            "LocalBusiness",
            "Service",
            "FAQPage",
            "HowTo"
          ];
    const quickAuditSummary =
      activeModuleKey === "quick-audit" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickAuditFindings =
      activeModuleKey === "quick-audit" && payload && Array.isArray(payload.findings)
        ? (payload.findings as Array<Record<string, unknown>>)
        : [];
    const quickAuditScanSettings =
      activeModuleKey === "quick-audit" && payload && typeof payload.scanSettings === "object" && payload.scanSettings
        ? (payload.scanSettings as Record<string, unknown>)
        : null;
    const quickAuditScanSummary =
      activeModuleKey === "quick-audit" && payload && typeof payload.scanSummary === "object" && payload.scanSummary
        ? (payload.scanSummary as Record<string, unknown>)
        : null;
    const quickAuditTopIssues =
      activeModuleKey === "quick-audit" && payload && Array.isArray(payload.topIssues)
        ? (payload.topIssues as Array<Record<string, unknown>>)
        : [];
    const quickAuditPages =
      activeModuleKey === "quick-audit" && payload && Array.isArray(payload.pages)
        ? (payload.pages as Array<Record<string, unknown>>)
        : [];
    const quickAuditIntegrations =
      activeModuleKey === "quick-audit" && payload && typeof payload.integrations === "object" && payload.integrations
        ? (payload.integrations as Record<string, unknown>)
        : null;
    const quickAuditCrawl =
      activeModuleKey === "quick-audit" && payload && typeof payload.crawl === "object" && payload.crawl
        ? (payload.crawl as Record<string, unknown>)
        : null;
    const quickMailSummary =
      activeModuleKey === "quick-mail" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickMailLastTest =
      activeModuleKey === "quick-mail" && payload && typeof payload.lastTest === "object" && payload.lastTest
        ? (payload.lastTest as Record<string, unknown>)
        : null;
    const quickMailSettings =
      activeModuleKey === "quick-mail" && payload && typeof payload.settings === "object" && payload.settings
        ? (payload.settings as Record<string, unknown>)
        : null;
    const quickMailQueue =
      activeModuleKey === "quick-mail" && payload && Array.isArray(payload.queue)
        ? (payload.queue as Array<Record<string, unknown>>)
        : [];
    const quickMailLogs =
      activeModuleKey === "quick-mail" && payload && Array.isArray(payload.logs)
        ? (payload.logs as Array<Record<string, unknown>>)
        : [];
    const quickMailTemplates =
      activeModuleKey === "quick-mail" && payload && Array.isArray(payload.templates)
        ? (payload.templates as Array<Record<string, unknown>>)
        : [];
    const quickMailMappings =
      activeModuleKey === "quick-mail" && payload && typeof payload.mappings === "object" && payload.mappings
        ? (payload.mappings as Record<string, unknown>)
        : null;
    const quickMailSupportedEvents =
      activeModuleKey === "quick-mail" && payload && typeof payload.supportedEvents === "object" && payload.supportedEvents
        ? (payload.supportedEvents as Record<string, unknown>)
        : null;
    const quickTrafficSummary =
      activeModuleKey === "quick-traffic" && payload && typeof payload.summary === "object" && payload.summary
        ? (payload.summary as Record<string, unknown>)
        : null;
    const quickTrafficDashboardSummary =
      activeModuleKey === "quick-traffic" && payload && typeof payload.dashboardSummary === "object" && payload.dashboardSummary
        ? (payload.dashboardSummary as Record<string, unknown>)
        : null;
    const quickTrafficSettings =
      activeModuleKey === "quick-traffic" && payload && typeof payload.settings === "object" && payload.settings
        ? (payload.settings as Record<string, unknown>)
        : null;
    const quickTrafficRangePayload =
      activeModuleKey === "quick-traffic" && payload && typeof payload.range === "object" && payload.range
        ? (payload.range as Record<string, unknown>)
        : null;
    const quickTrafficPageFilters =
      activeModuleKey === "quick-traffic" && payload && typeof payload.pageFilters === "object" && payload.pageFilters
        ? (payload.pageFilters as Record<string, unknown>)
        : null;
    const quickTrafficReport =
      activeModuleKey === "quick-traffic" && payload && typeof payload.report === "object" && payload.report
        ? (payload.report as Record<string, unknown>)
        : null;
    const quickTrafficSeries =
      quickTrafficReport && Array.isArray(quickTrafficReport.series)
        ? (quickTrafficReport.series as Array<Record<string, unknown>>)
        : [];
    const quickTrafficTopPages =
      activeModuleKey === "quick-traffic" && payload && Array.isArray(payload.topPages)
        ? (payload.topPages as Array<Record<string, unknown>>)
        : [];
    const quickTrafficTopReferrers =
      activeModuleKey === "quick-traffic" && payload && Array.isArray(payload.topReferrers)
        ? (payload.topReferrers as Array<Record<string, unknown>>)
        : [];
    const quickTrafficRecentCampaigns =
      activeModuleKey === "quick-traffic" && payload && Array.isArray(payload.recentCampaigns)
        ? (payload.recentCampaigns as Array<Record<string, unknown>>)
        : [];
    const quickTrafficIntegrations =
      activeModuleKey === "quick-traffic" && payload && typeof payload.integrations === "object" && payload.integrations
        ? (payload.integrations as Record<string, unknown>)
        : null;
    const quickTrafficAvailableRoles =
      activeModuleKey === "quick-traffic" && payload && Array.isArray(payload.availableRoles)
        ? (payload.availableRoles as Array<Record<string, unknown>>)
        : [];
    const quickTrafficOwnerExcludeUrl =
      activeModuleKey === "quick-traffic" && payload && typeof payload.ownerExcludeUrl === "string" ? payload.ownerExcludeUrl : "";
    const quickTrafficLastAuditEvent =
      activeModuleKey === "quick-traffic" && payload && typeof payload.lastAuditEvent === "object" && payload.lastAuditEvent
        ? (payload.lastAuditEvent as Record<string, unknown>)
        : null;
    const quickTrafficGeneratedUrl =
      activeModuleKey === "quick-traffic" && payload && typeof payload.utmUrl === "string" ? payload.utmUrl : "";

    return (
      <article
        className={`plugin-surface ${showAdvancedPluginControls ? "advanced-expanded" : "advanced-collapsed"}`}
        style={{ ["--plugin-accent" as string]: theme.accent }}
      >
        <header className="plugin-surface-header">
          <div>
            <h3>{theme.title}</h3>
            <p>{theme.subtitle}</p>
            {isLoading && activeActionIndicator && activeActionIndicator.moduleKey === activeModuleKey ? (
              <span className="action-indicator-chip">Running: {activeActionIndicator.label}</span>
            ) : null}
          </div>
          <div className="inline-actions">
            <button type="button" className="btn btn-muted" onClick={() => setShowAdvancedPluginControls((prev) => !prev)}>
              {showAdvancedPluginControls ? "Simple View" : "Advanced"}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveModuleKey(null);
                setActiveModuleResult(null);
                setImporterExportStep("select");
                setImporterUploadBase64("");
                setImporterUploadName("");
              }}
            >
              Close
            </button>
          </div>
        </header>
        <div className="plugin-surface-body">
          <div className="plugin-pane">
            <strong>Desktop Surface</strong>
            <p>Shared shell tokens are applied. Plugin-specific UI can be rendered in this pane.</p>
          </div>
          <div className="plugin-pane">
            <strong>Data Bridge</strong>
            <p>Connector route: `/quick/v1/modules/{activeModuleKey}/open`</p>
            <p>{activeModuleResult?.message ?? "No action response yet."}</p>
          </div>
          <div className="plugin-pane">
            <strong>State</strong>
            <p>Mode: {mode === "site" ? "Site" : "Store"} · Active Site: {activeStore?.storeName ?? "None"}</p>
          </div>
        </div>
        {activeModuleKey === "quick-importer" ? (
          <>
            {summary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Posts</strong>
                  <p>{String(summary.posts ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Pages</strong>
                  <p>{String(summary.pages ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Products</strong>
                  <p>{String(summary.products ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Media</strong>
                  <p>{String(summary.media ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Users</strong>
                  <p>{String(summary.users ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Entity</strong>
                <select
                  value={importerEntity}
                  onChange={(event) => {
                    setImporterEntity(event.target.value as ImporterEntity);
                    setImporterExportStep("select");
                  }}
                >
                  <option value="posts">Posts</option>
                  <option value="pages">Pages</option>
                  <option value="products">Products</option>
                </select>
              </div>
              <div className="plugin-pane">
                <strong>Export CSV</strong>
                {importerExportStep === "select" ? (
                  <button type="button" onClick={() => setImporterExportStep("columns")} disabled={isLoading || !activeStore}>
                    Next
                  </button>
                ) : (
                  <>
                    <div className="importer-column-grid">
                      {importerColumnOptions[importerEntity].map((column) => (
                        <label key={column} className="importer-column-item">
                          <input
                            type="checkbox"
                            checked={importerSelectedColumns[importerEntity].includes(column)}
                            onChange={() => onToggleImporterColumn(column)}
                          />
                          <span>{column}</span>
                        </label>
                      ))}
                    </div>
                    <div className="importer-step-actions">
                      <button type="button" onClick={() => setImporterExportStep("select")} disabled={isLoading}>
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => void onExporterRun()}
                        disabled={isLoading || !activeStore || importerSelectedColumns[importerEntity].length === 0}
                      >
                        Export {importerEntity}
                      </button>
                    </div>
                  </>
                )}
              </div>
              <div className="plugin-pane">
                <strong>Import CSV</strong>
                <input type="file" accept=".csv,text/csv" onChange={(event) => void onSelectImporterFile(event)} />
                <small>{importerUploadName || "No file selected"}</small>
                <button type="button" onClick={() => void onImporterRun()} disabled={isLoading || !importerUploadBase64}>
                  {actionButtonLabel("quick-importer", "import-csv", `Import ${importerEntity}`, "Importing...")}
                </button>
              </div>
              <div className="plugin-pane">
                <strong>Importer Settings</strong>
                <input
                  type="number"
                  min={1}
                  value={importerMaxUploadMb}
                  onChange={(event) => setImporterMaxUploadMb(event.target.value)}
                  placeholder="Max upload MB"
                />
                <input
                  type="number"
                  min={1}
                  value={importerBatchSize}
                  onChange={(event) => setImporterBatchSize(event.target.value)}
                  placeholder="Batch size"
                />
                <select value={importerDefaultImportMode} onChange={(event) => setImporterDefaultImportMode(event.target.value)}>
                  <option value="update_create">update_create</option>
                  <option value="update_only">update_only</option>
                  <option value="create_only">create_only</option>
                </select>
                <select value={importerDefaultMatchingKey} onChange={(event) => setImporterDefaultMatchingKey(event.target.value)}>
                  <option value="id">id</option>
                  <option value="slug">slug</option>
                  <option value="title">title</option>
                  <option value="sku">sku</option>
                  <option value="meta">meta</option>
                </select>
                <input
                  type="text"
                  maxLength={1}
                  value={importerDefaultDelimiter}
                  onChange={(event) => setImporterDefaultDelimiter(event.target.value.slice(0, 1))}
                  placeholder="Delimiter"
                />
                <label>
                  <input
                    type="checkbox"
                    checked={importerAutoCreateTerms}
                    onChange={(event) => setImporterAutoCreateTerms(event.target.checked)}
                  />
                  Auto-create terms
                </label>
                <label>
                  <input type="checkbox" checked={importerUtf8Bom} onChange={(event) => setImporterUtf8Bom(event.target.checked)} />
                  UTF-8 BOM for exports
                </label>
                <label>
                  <input type="checkbox" checked={importerDebugMode} onChange={(event) => setImporterDebugMode(event.target.checked)} />
                  Debug mode
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={importerScheduledExportsEnabled}
                    onChange={(event) => setImporterScheduledExportsEnabled(event.target.checked)}
                  />
                  Scheduled exports enabled
                </label>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      max_upload_mb: Number(importerMaxUploadMb || "10"),
                      batch_size: Number(importerBatchSize || "50"),
                      auto_create_terms: importerAutoCreateTerms,
                      default_import_mode: importerDefaultImportMode,
                      default_matching_key: importerDefaultMatchingKey,
                      default_delimiter: importerDefaultDelimiter || ",",
                      utf8_bom: importerUtf8Bom,
                      debug_mode: importerDebugMode,
                      scheduled_exports_enabled: importerScheduledExportsEnabled
                    })
                  }
                >
                  {actionButtonLabel("quick-importer", "save-settings", "Save Settings", "Saving...")}
                </button>
                {importerSettings ? <small>Settings synced from connector.</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Templates</strong>
                <select value={importerTemplateGroup} onChange={(event) => setImporterTemplateGroup(event.target.value)}>
                  <option value="import">import</option>
                  <option value="export">export</option>
                </select>
                <input
                  type="text"
                  placeholder="Template name"
                  value={importerTemplateName}
                  onChange={(event) => setImporterTemplateName(event.target.value)}
                />
                <div className="importer-step-actions">
                  <button
                    type="button"
                    disabled={isLoading || !importerTemplateName.trim()}
                    onClick={() =>
                      void onRunActiveModuleAction("save-template", {
                        group: importerTemplateGroup,
                        name: importerTemplateName.trim(),
                        template: {
                          entity: importerEntity,
                          columns: importerSelectedColumns[importerEntity],
                          delimiter: importerDefaultDelimiter || ","
                        }
                      })
                    }
                  >
                    {actionButtonLabel("quick-importer", "save-template", "Save Template", "Saving...")}
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !importerTemplateName.trim()}
                    onClick={() =>
                      void onRunActiveModuleAction("delete-template", {
                        group: importerTemplateGroup,
                        name: importerTemplateName.trim()
                      })
                    }
                  >
                    {actionButtonLabel("quick-importer", "delete-template", "Delete Template", "Deleting...")}
                  </button>
                </div>
                <div className="stack-list">
                  {importerTemplateNames.map((templateName) => (
                    <button
                      type="button"
                      className="stack-item"
                      key={`${importerTemplateGroup}:${templateName}`}
                      onClick={() => setImporterTemplateName(templateName)}
                    >
                      <strong>{templateName}</strong>
                    </button>
                  ))}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Run Logs</strong>
                <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("clear-logs")}>
                  {actionButtonLabel("quick-importer", "clear-logs", "Clear Logs", "Clearing...")}
                </button>
                <div className="stack-list">
                  {importerLogs.map((log, index) => (
                    <div className="stack-item" key={`${String(log.date ?? "log")}-${index}`}>
                      <strong>
                        {String(log.type ?? "run")} · {String(log.contentType ?? "")}
                      </strong>
                      <small>
                        {String(log.date ?? "")} · rows {String(log.totalRows ?? 0)} · ok {String(log.success ?? 0)} · fail{" "}
                        {String(log.failed ?? 0)}
                      </small>
                    </div>
                  ))}
                  {importerLogs.length === 0 ? <p className="muted">No importer logs yet.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-site" ? (
          <>
            {quickSiteSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Total Pages</strong>
                  <p>{String(quickSiteSummary.totalPages ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Draft Pages</strong>
                  <p>{String(quickSiteSummary.draftPages ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Total Posts</strong>
                  <p>{String(quickSiteSummary.totalPosts ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Cache Files</strong>
                  <p>{String(quickSiteSummary.cacheFiles ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Hits / Misses</strong>
                  <p>
                    {String(quickSiteSummary.cacheHits ?? 0)} / {String(quickSiteSummary.cacheMisses ?? 0)}
                  </p>
                </div>
                <div className="plugin-pane">
                  <strong>Drop-in</strong>
                  <p>{Number(quickSiteSummary.dropinInstalled ?? 0) > 0 ? "installed" : "missing"}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Create Draft Page</strong>
                <input
                  type="text"
                  placeholder="Draft page title"
                  value={quickSiteDraftTitle}
                  onChange={(event) => setQuickSiteDraftTitle(event.target.value)}
                />
                <textarea
                  placeholder="Draft page content"
                  value={quickSiteDraftContent}
                  onChange={(event) => setQuickSiteDraftContent(event.target.value)}
                  rows={5}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickSiteDraftTitle.trim()}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("create-draft-page", {
                        title: quickSiteDraftTitle,
                        content: quickSiteDraftContent
                      });
                      if (result) {
                        setQuickSiteDraftTitle("");
                        setQuickSiteDraftContent("");
                      }
                    })();
                  }}
                >
                  {actionButtonLabel("quick-site", "create-draft-page", "Create Draft", "Creating...")}
                </button>
                {quickSitePageId ? <small>Latest created draft page ID: {quickSitePageId}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Recently Updated Pages</strong>
                <div className="stack-list">
                  {quickSiteLatestPages.map((page) => (
                    <div className="stack-item" key={String(page.id)}>
                      <strong>{String(page.title ?? "(Untitled)")}</strong>
                      <small>
                        #{String(page.id)} · {String(page.status ?? "unknown")}
                      </small>
                    </div>
                  ))}
                  {quickSiteLatestPages.length === 0 ? <p className="muted">No recent pages.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Recently Updated Posts</strong>
                <div className="stack-list">
                  {quickSiteLatestPosts.map((post) => (
                    <div className="stack-item" key={String(post.id)}>
                      <strong>{String(post.title ?? "(Untitled)")}</strong>
                      <small>
                        #{String(post.id)} · {String(post.status ?? "unknown")}
                      </small>
                    </div>
                  ))}
                  {quickSiteLatestPosts.length === 0 ? <p className="muted">No recent posts.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Cache Controls</strong>
                <input
                  type="url"
                  placeholder="URL to purge"
                  value={quickSitePurgeUrl}
                  onChange={(event) => setQuickSitePurgeUrl(event.target.value)}
                />
                <div className="importer-step-actions">
                  <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("purge-all-cache")}>
                    {actionButtonLabel("quick-site", "purge-all-cache", "Purge All Cache", "Purging...")}
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickSitePurgeUrl.trim()}
                    onClick={() => void onRunActiveModuleAction("purge-cache-url", { url: quickSitePurgeUrl.trim() })}
                  >
                    {actionButtonLabel("quick-site", "purge-cache-url", "Purge URL", "Purging...")}
                  </button>
                </div>
                <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("install-dropin")}>
                  {actionButtonLabel("quick-site", "install-dropin", "Install/Reinstall Drop-in", "Installing...")}
                </button>
                {quickSiteCache ? (
                  <small>
                    Files: {String(quickSiteCache.files ?? 0)} · Size: {String(quickSiteCache.sizeBytes ?? 0)} bytes
                  </small>
                ) : null}
              </div>
              <div className="plugin-pane">
                <strong>Runtime Settings</strong>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSitePageCacheEnabled}
                    onChange={(event) => setQuickSitePageCacheEnabled(event.target.checked)}
                  />
                  Enable page cache
                </label>
                <label>
                  <input type="checkbox" checked={quickSiteSafeMode} onChange={(event) => setQuickSiteSafeMode(event.target.checked)} />
                  Safe mode
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteDropinEnabled}
                    onChange={(event) => setQuickSiteDropinEnabled(event.target.checked)}
                  />
                  Drop-in management enabled
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteDebugLog}
                    onChange={(event) => setQuickSiteDebugLog(event.target.checked)}
                  />
                  Debug log
                </label>
                <input type="number" min={60} value={quickSiteCacheTtl} onChange={(event) => setQuickSiteCacheTtl(event.target.value)} placeholder="Cache TTL seconds" />
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteCacheSearch}
                    onChange={(event) => setQuickSiteCacheSearch(event.target.checked)}
                  />
                  Cache search pages
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteSplitDevice}
                    onChange={(event) => setQuickSiteSplitDevice(event.target.checked)}
                  />
                  Split by device
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteSplitLanguage}
                    onChange={(event) => setQuickSiteSplitLanguage(event.target.checked)}
                  />
                  Split by language
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteAddCacheHeaders}
                    onChange={(event) => setQuickSiteAddCacheHeaders(event.target.checked)}
                  />
                  Add cache headers
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteDisableEtagHeader}
                    onChange={(event) => setQuickSiteDisableEtagHeader(event.target.checked)}
                  />
                  Disable ETag header
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSitePurgeOnCommentChange}
                    onChange={(event) => setQuickSitePurgeOnCommentChange(event.target.checked)}
                  />
                  Purge on comment changes
                </label>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      page_cache_enabled: quickSitePageCacheEnabled,
                      safe_mode: quickSiteSafeMode,
                      dropin_enabled: quickSiteDropinEnabled,
                      debug_log: quickSiteDebugLog,
                      cache_ttl: Number(quickSiteCacheTtl || "600"),
                      cache_search: quickSiteCacheSearch,
                      split_device: quickSiteSplitDevice,
                      split_language: quickSiteSplitLanguage,
                      add_cache_headers: quickSiteAddCacheHeaders,
                      disable_etag_header: quickSiteDisableEtagHeader,
                      purge_on_comment_change: quickSitePurgeOnCommentChange,
                      query_whitelist: quickSiteQueryWhitelist,
                      ignore_query_prefixes: quickSiteIgnoreQueryPrefixes,
                      exclude_urls: quickSiteExcludeUrls,
                      exclude_cookies: quickSiteExcludeCookies,
                      exclude_user_agents: quickSiteExcludeUserAgents
                    })
                  }
                >
                  Save Cache Settings
                </button>
                {quickSiteSettings ? <small>Settings synced from connector.</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Optimization</strong>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteDisableEmojis}
                    onChange={(event) => setQuickSiteDisableEmojis(event.target.checked)}
                  />
                  Disable emojis
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteDisableEmbeds}
                    onChange={(event) => setQuickSiteDisableEmbeds(event.target.checked)}
                  />
                  Disable embeds
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteRemoveAssetQueryStrings}
                    onChange={(event) => setQuickSiteRemoveAssetQueryStrings(event.target.checked)}
                  />
                  Remove asset query strings
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteLazyloadImages}
                    onChange={(event) => setQuickSiteLazyloadImages(event.target.checked)}
                  />
                  Lazy-load images
                </label>
                <label>
                  <input type="checkbox" checked={quickSiteDeferJs} onChange={(event) => setQuickSiteDeferJs(event.target.checked)} />
                  Defer JS
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteMinifyAssets}
                    onChange={(event) => setQuickSiteMinifyAssets(event.target.checked)}
                  />
                  Minify inline assets
                </label>
                <input
                  type="number"
                  min={15}
                  value={quickSiteHeartbeatAdmin}
                  onChange={(event) => setQuickSiteHeartbeatAdmin(event.target.value)}
                  placeholder="Heartbeat admin sec"
                />
                <input
                  type="number"
                  min={15}
                  value={quickSiteHeartbeatEditor}
                  onChange={(event) => setQuickSiteHeartbeatEditor(event.target.value)}
                  placeholder="Heartbeat editor sec"
                />
                <input
                  type="number"
                  min={15}
                  value={quickSiteHeartbeatFront}
                  onChange={(event) => setQuickSiteHeartbeatFront(event.target.value)}
                  placeholder="Heartbeat front sec"
                />
                <textarea
                  rows={3}
                  placeholder="Preload assets (one per line)"
                  value={quickSitePreloadAssets}
                  onChange={(event) => setQuickSitePreloadAssets(event.target.value)}
                />
                <textarea
                  rows={2}
                  placeholder="Defer excludes (one per line)"
                  value={quickSiteDeferExcludes}
                  onChange={(event) => setQuickSiteDeferExcludes(event.target.value)}
                />
                <textarea
                  rows={2}
                  placeholder="Minify excludes (one per line)"
                  value={quickSiteMinifyExcludes}
                  onChange={(event) => setQuickSiteMinifyExcludes(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      disable_emojis: quickSiteDisableEmojis,
                      disable_embeds: quickSiteDisableEmbeds,
                      remove_asset_query_strings: quickSiteRemoveAssetQueryStrings,
                      lazyload_images: quickSiteLazyloadImages,
                      defer_js: quickSiteDeferJs,
                      minify_assets: quickSiteMinifyAssets,
                      heartbeat_admin: Number(quickSiteHeartbeatAdmin || "60"),
                      heartbeat_editor: Number(quickSiteHeartbeatEditor || "60"),
                      heartbeat_front: Number(quickSiteHeartbeatFront || "120"),
                      preload_assets: quickSitePreloadAssets,
                      defer_excludes: quickSiteDeferExcludes,
                      minify_excludes: quickSiteMinifyExcludes
                    })
                  }
                >
                  Save Optimization
                </button>
              </div>
              <div className="plugin-pane">
                <strong>Database Tools</strong>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteDbCleanupEnabled}
                    onChange={(event) => setQuickSiteDbCleanupEnabled(event.target.checked)}
                  />
                  Enable DB cleanup tools
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteDbOptimizeTables}
                    onChange={(event) => setQuickSiteDbOptimizeTables(event.target.checked)}
                  />
                  Optimize tables during cleanup
                </label>
                <input
                  type="number"
                  min={1}
                  value={quickSiteDbDeleteRevisionsDays}
                  onChange={(event) => setQuickSiteDbDeleteRevisionsDays(event.target.value)}
                  placeholder="Delete revisions older than (days)"
                />
                <input
                  type="number"
                  min={1}
                  value={quickSiteDbDeleteAutodraftDays}
                  onChange={(event) => setQuickSiteDbDeleteAutodraftDays(event.target.value)}
                  placeholder="Delete auto-drafts older than (days)"
                />
                <input
                  type="number"
                  min={1}
                  value={quickSiteDbDeleteTrashDays}
                  onChange={(event) => setQuickSiteDbDeleteTrashDays(event.target.value)}
                  placeholder="Delete trash older than (days)"
                />
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      db_cleanup_enabled: quickSiteDbCleanupEnabled,
                      db_optimize_tables: quickSiteDbOptimizeTables,
                      db_delete_revisions_days: Number(quickSiteDbDeleteRevisionsDays || "30"),
                      db_delete_autodraft_days: Number(quickSiteDbDeleteAutodraftDays || "14"),
                      db_delete_trash_days: Number(quickSiteDbDeleteTrashDays || "14")
                    })
                  }
                >
                  Save DB Settings
                </button>
                <div className="importer-step-actions">
                  <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("db-preview")}>
                    Preview Cleanup
                  </button>
                  <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("db-cleanup")}>
                    Run Cleanup
                  </button>
                </div>
                {quickSiteDbPreview ? (
                  <small>
                    Preview: transients {String(quickSiteDbPreview.expired_transients ?? 0)} · revisions{" "}
                    {String(quickSiteDbPreview.old_revisions ?? 0)}
                  </small>
                ) : null}
                {quickSiteDbReport ? (
                  <small>
                    Cleanup: transients {String(quickSiteDbReport.expired_transients ?? 0)} · revisions{" "}
                    {String(quickSiteDbReport.old_revisions ?? 0)} · optimized {String(quickSiteDbReport.optimized_tables ?? 0)}
                  </small>
                ) : null}
                {quickSiteDatabase ? <small>Last run: {String(quickSiteDatabase.lastRun ?? "Never")}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Integrations + Settings JSON</strong>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteIntegrationSeo}
                    onChange={(event) => setQuickSiteIntegrationSeo(event.target.checked)}
                  />
                  Quick SEO
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteIntegrationAudit}
                    onChange={(event) => setQuickSiteIntegrationAudit(event.target.checked)}
                  />
                  Quick Audit
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteIntegrationCode}
                    onChange={(event) => setQuickSiteIntegrationCode(event.target.checked)}
                  />
                  Quick Code
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickSiteIntegrationTraffic}
                    onChange={(event) => setQuickSiteIntegrationTraffic(event.target.checked)}
                  />
                  Quick Traffic
                </label>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-integrations", {
                      quick_seo: quickSiteIntegrationSeo,
                      quick_audit: quickSiteIntegrationAudit,
                      quick_code: quickSiteIntegrationCode,
                      quick_traffic: quickSiteIntegrationTraffic
                    })
                  }
                >
                  Save Integrations
                </button>
                <div className="importer-step-actions">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => {
                      void (async () => {
                        const result = await onRunActiveModuleAction("export-settings");
                        if (!result) {
                          return;
                        }
                        const resultPayload = (result.payload ?? {}) as Record<string, unknown>;
                        const jsonBase64 = typeof resultPayload.jsonBase64 === "string" ? resultPayload.jsonBase64 : "";
                        const fileName =
                          typeof resultPayload.filename === "string" && resultPayload.filename.trim()
                            ? resultPayload.filename
                            : "quick-site-settings.json";
                        if (!jsonBase64) {
                          setError("Connector returned no JSON payload.");
                          return;
                        }
                        const binary = atob(jsonBase64);
                        const bytes = new Uint8Array(binary.length);
                        for (let index = 0; index < binary.length; index += 1) {
                          bytes[index] = binary.charCodeAt(index);
                        }
                        const blob = new Blob([bytes], { type: "application/json;charset=utf-8" });
                        const url = URL.createObjectURL(blob);
                        const anchor = document.createElement("a");
                        anchor.href = url;
                        anchor.download = fileName;
                        document.body.appendChild(anchor);
                        anchor.click();
                        anchor.remove();
                        URL.revokeObjectURL(url);
                        setStatus(`${result.message} Download triggered.`);
                      })();
                    }}
                  >
                    Export Settings JSON
                  </button>
                </div>
                <input type="file" accept=".json,application/json" onChange={(event) => void onSelectQuickSiteImportFile(event)} />
                <small>{quickSiteImportName || "No JSON file selected"}</small>
                <button
                  type="button"
                  disabled={isLoading || !quickSiteImportBase64}
                  onClick={() => void onRunActiveModuleAction("import-settings", { jsonBase64: quickSiteImportBase64 })}
                >
                  Import Settings JSON
                </button>
                {quickSiteIntegrations ? <small>Integration settings synced from connector.</small> : null}
                {quickSiteDiagnostics ? (
                  <small>
                    Diagnostics: cache writable {Number(quickSiteDiagnostics.cache_writable ?? 0) > 0 ? "yes" : "no"} · WP_CACHE{" "}
                    {Number(quickSiteDiagnostics.wp_cache_defined ?? 0) > 0 ? "on" : "off"}
                  </small>
                ) : null}
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-points" ? (
          <>
            {quickPointsSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Users With Points</strong>
                  <p>{String(quickPointsSummary.usersWithPoints ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Outstanding Points</strong>
                  <p>{String(quickPointsSummary.outstandingPoints ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Total Issued</strong>
                  <p>{String(quickPointsSummary.totalPointsIssued ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Total Redeemed</strong>
                  <p>{String(quickPointsSummary.totalPointsRedeemed ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Award / Redeem</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="User ID"
                  value={quickPointsUserId}
                  onChange={(event) => setQuickPointsUserId(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Amount"
                  value={quickPointsAmount}
                  onChange={(event) => setQuickPointsAmount(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Reason"
                  value={quickPointsReason}
                  onChange={(event) => setQuickPointsReason(event.target.value)}
                />
                <div className="importer-step-actions">
                  <button
                    type="button"
                    disabled={isLoading || !quickPointsUserId || !quickPointsAmount}
                    onClick={() => {
                      void (async () => {
                        const result = await onRunActiveModuleAction("award", {
                          userId: Number(quickPointsUserId),
                          amount: Number(quickPointsAmount),
                          reason: quickPointsReason
                        });
                        if (result) {
                          setQuickPointsReason("");
                        }
                      })();
                    }}
                  >
                    Award
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickPointsUserId || !quickPointsAmount}
                    onClick={() => {
                      void (async () => {
                        const result = await onRunActiveModuleAction("redeem", {
                          userId: Number(quickPointsUserId),
                          amount: Number(quickPointsAmount),
                          reason: quickPointsReason
                        });
                        if (result) {
                          setQuickPointsReason("");
                        }
                      })();
                    }}
                  >
                    Redeem
                  </button>
                </div>
                {quickPointsNewBalance !== null ? <small>Updated balance: {quickPointsNewBalance}</small> : null}
              </div>

              <div className="plugin-pane">
                <strong>Settings</strong>
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  placeholder="Points per currency"
                  value={quickPointsPointsPerCurrency}
                  onChange={(event) => setQuickPointsPointsPerCurrency(event.target.value)}
                />
                <div className="importer-step-actions">
                  <label>
                    <input
                      type="checkbox"
                      checked={quickPointsRedemptionEnabled}
                      onChange={(event) => setQuickPointsRedemptionEnabled(event.target.checked)}
                    />{" "}
                    Redemption Enabled
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickPointsExpiryEnabled}
                      onChange={(event) => setQuickPointsExpiryEnabled(event.target.checked)}
                    />{" "}
                    Expiry Enabled
                  </label>
                </div>
                <input
                  type="number"
                  min={1}
                  placeholder="Redemption points"
                  value={quickPointsRedemptionPoints}
                  onChange={(event) => setQuickPointsRedemptionPoints(event.target.value)}
                />
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  placeholder="Redemption value"
                  value={quickPointsRedemptionValue}
                  onChange={(event) => setQuickPointsRedemptionValue(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Expiry days"
                  value={quickPointsExpiryDays}
                  onChange={(event) => setQuickPointsExpiryDays(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Max redeem per order"
                  value={quickPointsMaxRedeemPerOrder}
                  onChange={(event) => setQuickPointsMaxRedeemPerOrder(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Min cart total for redeem"
                  value={quickPointsMinCartTotalForRedeem}
                  onChange={(event) => setQuickPointsMinCartTotalForRedeem(event.target.value)}
                />
                <select value={quickPointsOrderStatusTrigger} onChange={(event) => setQuickPointsOrderStatusTrigger(event.target.value)}>
                  <option value="completed">completed</option>
                  <option value="processing">processing</option>
                </select>
                <div className="importer-step-actions">
                  <label>
                    <input
                      type="checkbox"
                      checked={quickPointsEnableTiers}
                      onChange={(event) => setQuickPointsEnableTiers(event.target.checked)}
                    />{" "}
                    Enable Tiers
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickPointsEnableReferrals}
                      onChange={(event) => setQuickPointsEnableReferrals(event.target.checked)}
                    />{" "}
                    Enable Referrals
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickPointsEnableActivityRewards}
                      onChange={(event) => setQuickPointsEnableActivityRewards(event.target.checked)}
                    />{" "}
                    Activity Rewards
                  </label>
                </div>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      pointsPerCurrency: quickPointsPointsPerCurrency || undefined,
                      redemptionEnabled: quickPointsRedemptionEnabled,
                      redemptionPoints: quickPointsRedemptionPoints || undefined,
                      redemptionValue: quickPointsRedemptionValue || undefined,
                      expiryEnabled: quickPointsExpiryEnabled,
                      expiryDays: quickPointsExpiryDays || undefined,
                      maxRedeemPerOrder: quickPointsMaxRedeemPerOrder || undefined,
                      minCartTotalForRedeem: quickPointsMinCartTotalForRedeem || undefined,
                      orderStatusTrigger: quickPointsOrderStatusTrigger,
                      enableTiers: quickPointsEnableTiers,
                      enableReferrals: quickPointsEnableReferrals,
                      enableActivityRewards: quickPointsEnableActivityRewards
                    })
                  }
                >
                  Save Settings
                </button>
                {quickPointsSettings ? (
                  <small>
                    Active: {quickPointsSettings.expiry_enabled ? "expiry on" : "expiry off"} · {String(quickPointsSettings.tier_rule_mode ?? "lifetime_points")}
                  </small>
                ) : null}
              </div>
            </div>

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Tiers</strong>
                <input
                  type="number"
                  min={0}
                  placeholder="Tier ID (blank to create)"
                  value={quickPointsTierId}
                  onChange={(event) => setQuickPointsTierId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Name"
                  value={quickPointsTierName}
                  onChange={(event) => setQuickPointsTierName(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Threshold"
                  value={quickPointsTierThreshold}
                  onChange={(event) => setQuickPointsTierThreshold(event.target.value)}
                />
                <input
                  type="number"
                  min={0.1}
                  step="0.01"
                  placeholder="Multiplier"
                  value={quickPointsTierMultiplier}
                  onChange={(event) => setQuickPointsTierMultiplier(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Exclusive discount %"
                  value={quickPointsTierExclusiveDiscount}
                  onChange={(event) => setQuickPointsTierExclusiveDiscount(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Redemption bonus %"
                  value={quickPointsTierRedemptionBonus}
                  onChange={(event) => setQuickPointsTierRedemptionBonus(event.target.value)}
                />
                <div className="importer-step-actions">
                  <label>
                    <input
                      type="checkbox"
                      checked={quickPointsTierFreeShipping}
                      onChange={(event) => setQuickPointsTierFreeShipping(event.target.checked)}
                    />{" "}
                    Free Shipping
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickPointsTierEarlySale}
                      onChange={(event) => setQuickPointsTierEarlySale(event.target.checked)}
                    />{" "}
                    Early Sale Access
                  </label>
                </div>
                <div className="importer-step-actions">
                  <button
                    type="button"
                    disabled={isLoading || !quickPointsTierName.trim()}
                    onClick={() => {
                      void (async () => {
                        const result = await onRunActiveModuleAction("save-tier", {
                          tierId: quickPointsTierId ? Number(quickPointsTierId) : undefined,
                          name: quickPointsTierName,
                          threshold: quickPointsTierThreshold || undefined,
                          multiplier: quickPointsTierMultiplier || undefined,
                          exclusiveDiscountPercent: quickPointsTierExclusiveDiscount || undefined,
                          redemptionBonusPercent: quickPointsTierRedemptionBonus || undefined,
                          freeShipping: quickPointsTierFreeShipping,
                          earlySaleAccess: quickPointsTierEarlySale
                        });
                        if (result) {
                          setQuickPointsTierId("");
                          setQuickPointsTierName("");
                          setQuickPointsTierThreshold("0");
                          setQuickPointsTierMultiplier("1");
                          setQuickPointsTierExclusiveDiscount("0");
                          setQuickPointsTierRedemptionBonus("0");
                          setQuickPointsTierFreeShipping(false);
                          setQuickPointsTierEarlySale(false);
                        }
                      })();
                    }}
                  >
                    Save Tier
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickPointsTierId}
                    onClick={() => void onRunActiveModuleAction("delete-tier", { tierId: Number(quickPointsTierId) })}
                  >
                    Delete Tier
                  </button>
                </div>
                {quickPointsTierSavedId !== null ? <small>Latest tier saved: {quickPointsTierSavedId}</small> : null}
                <div className="stack-list">
                  {quickPointsTiers.map((tier) => (
                    <div className="stack-item" key={String(tier.id)}>
                      <strong>{String(tier.name ?? "Tier")}</strong>
                      <small>
                        #{String(tier.id)} · threshold {String(tier.threshold ?? 0)} · x{String(tier.multiplier ?? 1)}
                      </small>
                    </div>
                  ))}
                  {quickPointsTiers.length === 0 ? <p className="muted">No tiers yet.</p> : null}
                </div>
              </div>

              <div className="plugin-pane">
                <strong>Top Users</strong>
                <div className="stack-list">
                  {quickPointsTopUsers.map((user) => (
                    <div className="stack-item" key={String(user.userId)}>
                      <strong>{String(user.displayName ?? "User")}</strong>
                      <small>
                        #{String(user.userId)} · Balance {String(user.balance ?? 0)}
                      </small>
                    </div>
                  ))}
                  {quickPointsTopUsers.length === 0 ? <p className="muted">No points balances yet.</p> : null}
                </div>
                <strong style={{ marginTop: 10 }}>Balances</strong>
                <div className="stack-list">
                  {quickPointsBalances.map((user) => (
                    <div className="stack-item" key={`balance-${String(user.userId)}`}>
                      <strong>{String(user.displayName ?? "User")}</strong>
                      <small>
                        #{String(user.userId)} · balance {String(user.balance ?? 0)} · lifetime {String(user.lifetimePoints ?? 0)}
                      </small>
                    </div>
                  ))}
                  {quickPointsBalances.length === 0 ? <p className="muted">No balances available.</p> : null}
                </div>
              </div>
            </div>

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Transactions</strong>
                <input
                  type="number"
                  min={0}
                  placeholder="User ID filter"
                  value={quickPointsTxUserId}
                  onChange={(event) => setQuickPointsTxUserId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Type filter (award, redeem, expire)"
                  value={quickPointsTxType}
                  onChange={(event) => setQuickPointsTxType(event.target.value)}
                />
                <div className="importer-step-actions">
                  <input type="date" value={quickPointsTxDateFrom} onChange={(event) => setQuickPointsTxDateFrom(event.target.value)} />
                  <input type="date" value={quickPointsTxDateTo} onChange={(event) => setQuickPointsTxDateTo(event.target.value)} />
                </div>
                <div className="importer-step-actions">
                  <input
                    type="number"
                    min={1}
                    placeholder="Page"
                    value={quickPointsTxPage}
                    onChange={(event) => setQuickPointsTxPage(event.target.value)}
                  />
                  <input
                    type="number"
                    min={1}
                    max={100}
                    placeholder="Per page"
                    value={quickPointsTxPerPage}
                    onChange={(event) => setQuickPointsTxPerPage(event.target.value)}
                  />
                </div>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("list-transactions", {
                      userId: quickPointsTxUserId ? Number(quickPointsTxUserId) : undefined,
                      type: quickPointsTxType || undefined,
                      dateFrom: quickPointsTxDateFrom || undefined,
                      dateTo: quickPointsTxDateTo || undefined,
                      page: quickPointsTxPage ? Number(quickPointsTxPage) : undefined,
                      perPage: quickPointsTxPerPage ? Number(quickPointsTxPerPage) : undefined
                    })
                  }
                >
                  Load Transactions
                </button>
                <small>
                  Page {String(quickPointsTransactionsPage ?? 1)} · total {String(quickPointsTransactionsTotal ?? 0)}
                </small>
                <div className="stack-list">
                  {quickPointsTransactions.map((row) => (
                    <div className="stack-item" key={`tx-${String(row.id)}`}>
                      <strong>
                        #{String(row.id ?? 0)} · {String(row.displayName ?? "User")} ({String(row.pointsChange ?? 0)})
                      </strong>
                      <small>
                        {String(row.type ?? "n/a")} · {String(row.description ?? "")} · {String(row.createdAt ?? "")}
                      </small>
                    </div>
                  ))}
                  {quickPointsTransactions.length === 0 ? <p className="muted">No transactions loaded.</p> : null}
                </div>
              </div>

              <div className="plugin-pane">
                <strong>Maintenance + Export</strong>
                <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("run-expiry")}>
                  Run Expiry Now
                </button>
                {quickPointsLastExpiryRun ? (
                  <small>
                    Last run: {String(quickPointsLastExpiryRun.ran_at ?? "never")} · expired {String(quickPointsLastExpiryRun.expired ?? 0)} points
                  </small>
                ) : null}
                <select value={quickPointsExportEntity} onChange={(event) => setQuickPointsExportEntity(event.target.value)}>
                  <option value="transactions">transactions</option>
                  <option value="tiers">tiers</option>
                  <option value="balances">balances</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("export-csv", {
                        entity: quickPointsExportEntity,
                        userId: quickPointsTxUserId ? Number(quickPointsTxUserId) : undefined,
                        type: quickPointsTxType || undefined,
                        dateFrom: quickPointsTxDateFrom || undefined,
                        dateTo: quickPointsTxDateTo || undefined
                      });
                      if (!result) {
                        return;
                      }

                      await saveCsvFromModuleResult(result, `quick-points-${quickPointsExportEntity}.csv`);
                    })();
                  }}
                >
                  Export CSV
                </button>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-add" ? (
          <>
            {quickAddSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Published</strong>
                  <p>{String(quickAddSummary.publishedProducts ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Draft</strong>
                  <p>{String(quickAddSummary.draftProducts ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Recent</strong>
                  <p>{String(quickAddSummary.recentCount ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Create Product</strong>
                <input type="text" placeholder="Name" value={quickAddName} onChange={(event) => setQuickAddName(event.target.value)} />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Regular price"
                  value={quickAddPrice}
                  onChange={(event) => setQuickAddPrice(event.target.value)}
                />
                <input type="text" placeholder="SKU" value={quickAddSku} onChange={(event) => setQuickAddSku(event.target.value)} />
                <input
                  type="number"
                  min={0}
                  placeholder="Stock quantity"
                  value={quickAddStock}
                  onChange={(event) => setQuickAddStock(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickAddName.trim()}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("create-product", {
                        name: quickAddName,
                        regularPrice: quickAddPrice,
                        sku: quickAddSku,
                        stockQuantity: quickAddStock ? Number(quickAddStock) : undefined
                      });
                      if (result) {
                        setQuickAddName("");
                        setQuickAddPrice("");
                        setQuickAddSku("");
                        setQuickAddStock("");
                      }
                    })();
                  }}
                >
                  Create Draft Product
                </button>
                {quickAddProductId !== null ? <small>Created product ID: {quickAddProductId}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Recent Products</strong>
                <div className="stack-list">
                  {quickAddRecentProducts.map((product) => (
                    <div className="stack-item" key={String(product.id)}>
                      <strong>{String(product.name ?? "(Untitled)")}</strong>
                      <small>
                        #{String(product.id)} · {String(product.status ?? "unknown")} · ${String(product.price ?? "0")}
                      </small>
                    </div>
                  ))}
                  {quickAddRecentProducts.length === 0 ? <p className="muted">No products found yet.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-variations" ? (
          <>
            {quickVariationsSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Recent Variations</strong>
                  <p>{String(quickVariationsSummary.recentVariations ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Low Stock</strong>
                  <p>{String(quickVariationsSummary.lowStockVariations ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Variable Products</strong>
                  <p>{String(quickVariationsVariableProducts.length)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Created (Last Batch)</strong>
                  <p>{String(quickVariationCreatedCount ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Variation Generator</strong>
                <select
                  value={quickVariationGeneratorProductId}
                  onChange={(event) => setQuickVariationGeneratorProductId(event.target.value)}
                >
                  <option value="">Select variable product...</option>
                  {quickVariationsVariableProducts.map((product) => (
                    <option key={String(product.id)} value={String(product.id)}>
                      {String(product.label ?? `#${String(product.id)}`)}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={5}
                  value={quickVariationAttributeLines}
                  onChange={(event) => setQuickVariationAttributeLines(event.target.value)}
                />
                <small>Use one attribute per line: `Name: value1, value2`</small>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Default regular price (optional)"
                  value={quickVariationDefaultPrice}
                  onChange={(event) => setQuickVariationDefaultPrice(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Default stock quantity (optional)"
                  value={quickVariationDefaultStock}
                  onChange={(event) => setQuickVariationDefaultStock(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="SKU prefix (optional)"
                  value={quickVariationSkuPrefix}
                  onChange={(event) => setQuickVariationSkuPrefix(event.target.value)}
                />
                <div className="inline-actions">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() =>
                      void (async () => {
                        const attributes = parseVariationAttributeDefs(quickVariationAttributeLines);
                        if (attributes.length === 0) {
                          setError("Add at least one valid attribute line before generating combinations.");
                          return;
                        }

                        const result = await onRunActiveModuleAction("generate-combinations", {
                          attributes,
                          defaultRegularPrice: quickVariationDefaultPrice || undefined,
                          defaultStockQuantity: quickVariationDefaultStock || undefined,
                          skuPrefix: quickVariationSkuPrefix || undefined
                        });
                        if (!result) {
                          return;
                        }

                        const resultPayload = (result.payload ?? {}) as Record<string, unknown>;
                        const rows = Array.isArray(resultPayload.generatedRows)
                          ? (resultPayload.generatedRows as Array<Record<string, unknown>>)
                          : [];
                        if (rows.length > 0) {
                          setQuickVariationRowsJson(JSON.stringify(rows, null, 2));
                        }
                      })()
                    }
                  >
                    Generate Rows
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void onRunActiveModuleAction("list-variable-products", { limit: 200 })}
                  >
                    Refresh Products
                  </button>
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Update Variation</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Variation ID"
                  value={quickVariationId}
                  onChange={(event) => setQuickVariationId(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Regular price"
                  value={quickVariationPrice}
                  onChange={(event) => setQuickVariationPrice(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="SKU"
                  value={quickVariationSku}
                  onChange={(event) => setQuickVariationSku(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Stock quantity"
                  value={quickVariationStock}
                  onChange={(event) => setQuickVariationStock(event.target.value)}
                />
                <select value={quickVariationStatus} onChange={(event) => setQuickVariationStatus(event.target.value)}>
                  <option value="publish">publish</option>
                  <option value="private">private</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading || !quickVariationId}
                  onClick={() =>
                    void onRunActiveModuleAction("update-variation", {
                      variationId: Number(quickVariationId),
                      regularPrice: quickVariationPrice || undefined,
                      sku: quickVariationSku || undefined,
                      stockQuantity: quickVariationStock ? Number(quickVariationStock) : undefined,
                      status: quickVariationStatus
                    })
                  }
                >
                  Save Variation
                </button>
                {quickVariationUpdatedId !== null ? <small>Updated variation ID: {quickVariationUpdatedId}</small> : null}
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Generated Variation Rows (JSON)</strong>
                <textarea
                  rows={10}
                  value={quickVariationRowsJson}
                  onChange={(event) => setQuickVariationRowsJson(event.target.value)}
                />
                <small>Edit combo/price/sku/stock rows before creating variations.</small>
                <button
                  type="button"
                  disabled={isLoading || !quickVariationGeneratorProductId || !quickVariationRowsJson.trim()}
                  onClick={() =>
                    void (async () => {
                      let parsedRows: QuickVariationGeneratedRow[] = [];
                      try {
                        const parsed = JSON.parse(quickVariationRowsJson) as unknown;
                        if (Array.isArray(parsed)) {
                          parsedRows = parsed as QuickVariationGeneratedRow[];
                        }
                      } catch (err) {
                        setError("Generated rows JSON is invalid.");
                        return;
                      }

                      if (parsedRows.length === 0) {
                        setError("Generated rows JSON must include at least one row.");
                        return;
                      }

                      const attributes = parseVariationAttributeDefs(quickVariationAttributeLines);
                      const result = await onRunActiveModuleAction("create-variations", {
                        productId: Number(quickVariationGeneratorProductId),
                        attributes: attributes.length > 0 ? attributes : undefined,
                        rows: parsedRows
                      });
                      if (!result) {
                        return;
                      }

                      const resultPayload = (result.payload ?? {}) as Record<string, unknown>;
                      if (Array.isArray(resultPayload.recentVariations)) {
                        setQuickVariationRowsJson("");
                      }
                    })()
                  }
                >
                  Create Variations
                </button>
              </div>
              <div className="plugin-pane">
                <strong>Combination Preview</strong>
                <div className="stack-list">
                  {(quickVariationsGeneratedRows.length > 0
                    ? quickVariationsGeneratedRows
                    : (() => {
                        try {
                          const parsed = JSON.parse(quickVariationRowsJson) as unknown;
                          return Array.isArray(parsed) ? (parsed as Array<Record<string, unknown>>) : [];
                        } catch {
                          return [];
                        }
                      })()
                  )
                    .slice(0, 25)
                    .map((row, index) => (
                      <div className="stack-item" key={`${index}-${String((row.combo as Record<string, unknown>)?.["id"] ?? index)}`}>
                        <strong>
                          {Object.entries((row.combo as Record<string, unknown>) ?? {})
                            .map(([key, value]) => `${key}: ${String(value)}`)
                            .join(" | ")}
                        </strong>
                        <small>
                          ${String(row.regularPrice ?? "0")} · SKU {String(row.sku ?? "n/a")} · Stock{" "}
                          {String(row.stockQuantity ?? "n/a")}
                        </small>
                      </div>
                    ))}
                  {quickVariationsGeneratedRows.length === 0 && !quickVariationRowsJson.trim() ? (
                    <p className="muted">No generated rows yet.</p>
                  ) : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Recent Variations</strong>
                <div className="stack-list">
                  {quickVariationsItems.map((variation) => (
                    <div className="stack-item" key={String(variation.id)}>
                      <strong>{String(variation.parentName ?? "Product")}</strong>
                      <small>
                        Var #{String(variation.id)} · SKU {String(variation.sku ?? "n/a")} · ${String(variation.regularPrice ?? "0")}
                      </small>
                    </div>
                  ))}
                  {quickVariationsItems.length === 0 ? <p className="muted">No variations found yet.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-forms" ? (
          <>
            {quickFormsSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Total Forms</strong>
                  <p>{String(quickFormsSummary.totalForms ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Published</strong>
                  <p>{String(quickFormsSummary.publishedForms ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Draft</strong>
                  <p>{String(quickFormsSummary.draftForms ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Submissions</strong>
                  <p>{String(quickFormsSummary.totalSubmissions ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>New Submissions</strong>
                  <p>{String(quickFormsSummary.newSubmissions ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Save or Update Form</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Form ID (optional for update)"
                  value={quickFormsFormId}
                  onChange={(event) => setQuickFormsFormId(event.target.value)}
                />
                <input type="text" placeholder="Form name" value={quickFormsName} onChange={(event) => setQuickFormsName(event.target.value)} />
                <input type="text" placeholder="Form slug (optional)" value={quickFormsSlug} onChange={(event) => setQuickFormsSlug(event.target.value)} />
                <select value={quickFormsStatus} onChange={(event) => setQuickFormsStatus(event.target.value)}>
                  <option value="draft">draft</option>
                  <option value="publish">publish</option>
                  <option value="active">active</option>
                  <option value="inactive">inactive</option>
                </select>
                <textarea
                  rows={4}
                  placeholder="Field defs (one per line): key:label:type:required:option1,option2"
                  value={quickFormsFieldDefs}
                  onChange={(event) => setQuickFormsFieldDefs(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Quote type (optional)"
                  value={quickFormsQuoteType}
                  onChange={(event) => setQuickFormsQuoteType(event.target.value)}
                />
                <textarea
                  rows={2}
                  placeholder="Success message"
                  value={quickFormsSuccessMessage}
                  onChange={(event) => setQuickFormsSuccessMessage(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Notification recipients (comma email list)"
                  value={quickFormsRecipients}
                  onChange={(event) => setQuickFormsRecipients(event.target.value)}
                />
                <select value={quickFormsSubmissionMode} onChange={(event) => setQuickFormsSubmissionMode(event.target.value)}>
                  <option value="capture_only">capture_only</option>
                  <option value="instant_estimate">instant_estimate</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading || !quickFormsName.trim()}
                  onClick={() => {
                    const fields = quickFormsFieldDefs
                      .split("\n")
                      .map((line) => line.trim())
                      .filter(Boolean)
                      .map((line) => {
                        const [key, label, type, required, options] = line.split(":");
                        return {
                          key: (key || "").trim(),
                          label: (label || "").trim(),
                          type: (type || "text").trim(),
                          required: (required || "").trim().toLowerCase() === "true",
                          options: (options || "")
                            .split(",")
                            .map((value) => value.trim())
                            .filter(Boolean)
                        };
                      });
                    const settings = {
                      quote_type: quickFormsQuoteType || undefined,
                      submission_mode: quickFormsSubmissionMode,
                      success_message: quickFormsSuccessMessage,
                      notification_recipients: quickFormsRecipients || undefined
                    };
                    const action = quickFormsFormId ? "update-form" : "save-form";
                    void onRunActiveModuleAction(action, {
                      formId: quickFormsFormId ? Number(quickFormsFormId) : undefined,
                      name: quickFormsName,
                      slug: quickFormsSlug || undefined,
                      status: quickFormsStatus,
                      fields,
                      settings
                    });
                  }}
                >
                  {quickFormsFormId ? "Update Form" : "Save Form"}
                </button>
                {quickFormsSavedId !== null ? <small>Saved form ID: {quickFormsSavedId}</small> : null}
                {quickFormsSubmissionId !== null ? <small>Submission ID: {quickFormsSubmissionId}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Forms</strong>
                <div className="stack-list">
                  {quickFormsItems.map((form) => (
                    <div className="stack-item" key={String(form.id)}>
                      <strong>{String(form.name ?? "Form")}</strong>
                      <small>
                        #{String(form.id)} · {String(form.slug ?? "")} · {String(form.status ?? "draft")} · fields{" "}
                        {Array.isArray(form.fields) ? form.fields.length : 0}
                      </small>
                      <div className="inline-actions">
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => {
                            setQuickFormsFormId(String(form.id ?? ""));
                            setQuickFormsName(String(form.name ?? ""));
                            setQuickFormsSlug(String(form.slug ?? ""));
                            setQuickFormsStatus(String(form.status ?? "draft"));
                            const fieldLines = Array.isArray(form.fields)
                              ? (form.fields as Array<Record<string, unknown>>)
                                  .map((field) => {
                                    const options = Array.isArray(field.options)
                                      ? (field.options as Array<unknown>).map((value) => String(value)).join(",")
                                      : "";
                                    return `${String(field.key ?? "")}:${String(field.label ?? "")}:${String(field.type ?? "text")}:${String(Boolean(field.required))}${options ? `:${options}` : ""}`;
                                  })
                                  .join("\n")
                              : "";
                            setQuickFormsFieldDefs(fieldLines);
                            if (form.settings && typeof form.settings === "object") {
                              const settings = form.settings as Record<string, unknown>;
                              setQuickFormsQuoteType(String(settings.quote_type ?? ""));
                              setQuickFormsSuccessMessage(
                                String(settings.success_message ?? "Thank you! Your submission has been received.")
                              );
                              setQuickFormsRecipients(String(settings.notification_recipients ?? ""));
                              setQuickFormsSubmissionMode(String(settings.submission_mode ?? "capture_only"));
                            }
                          }}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => void onRunActiveModuleAction("duplicate-form", { formId: Number(form.id) })}
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() =>
                            void onRunActiveModuleAction("set-form-status", {
                              formId: Number(form.id),
                              status:
                                String(form.status ?? "draft") === "active" || String(form.status ?? "draft") === "publish"
                                  ? "inactive"
                                  : "active"
                            })
                          }
                        >
                          Toggle Status
                        </button>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => void onRunActiveModuleAction("delete-form", { formId: Number(form.id) })}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                  {quickFormsItems.length === 0 ? <p className="muted">No forms saved yet.</p> : null}
                </div>
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Submissions Controls</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Form ID"
                  value={quickFormsSubmissionFormId}
                  onChange={(event) => setQuickFormsSubmissionFormId(event.target.value)}
                />
                <select value={quickFormsSubmissionStatus} onChange={(event) => setQuickFormsSubmissionStatus(event.target.value)}>
                  <option value="">all statuses</option>
                  <option value="new">new</option>
                  <option value="read">read</option>
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="Page"
                  value={quickFormsSubmissionPage}
                  onChange={(event) => setQuickFormsSubmissionPage(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Per page"
                  value={quickFormsSubmissionPerPage}
                  onChange={(event) => setQuickFormsSubmissionPerPage(event.target.value)}
                />
                <textarea
                  rows={4}
                  placeholder='Manual submission data JSON (for test): {"email":"customer@example.com"}'
                  value={quickFormsSubmissionDataJson}
                  onChange={(event) => setQuickFormsSubmissionDataJson(event.target.value)}
                />
                <div className="inline-actions">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() =>
                      void onRunActiveModuleAction("list-submissions", {
                        formId: quickFormsSubmissionFormId ? Number(quickFormsSubmissionFormId) : undefined,
                        status: quickFormsSubmissionStatus || undefined,
                        page: quickFormsSubmissionPage ? Number(quickFormsSubmissionPage) : undefined,
                        perPage: quickFormsSubmissionPerPage ? Number(quickFormsSubmissionPerPage) : undefined
                      })
                    }
                  >
                    Load Submissions
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickFormsSubmissionFormId}
                    onClick={() => {
                      void (async () => {
                        let parsedData: Record<string, string> = {};
                        try {
                          const parsed = JSON.parse(quickFormsSubmissionDataJson) as unknown;
                          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                            parsedData = Object.fromEntries(
                              Object.entries(parsed as Record<string, unknown>).map(([key, value]) => [key, String(value)])
                            );
                          }
                        } catch {
                          setError("Submission data JSON is invalid.");
                          return;
                        }

                        await onRunActiveModuleAction("record-submission", {
                          formId: Number(quickFormsSubmissionFormId),
                          status: "new",
                          data: parsedData
                        });
                      })();
                    }}
                  >
                    Record Test Submission
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickFormsSubmissionFormId}
                    onClick={() => {
                      void (async () => {
                        const result = await onRunActiveModuleAction("export-submissions-csv", {
                          formId: Number(quickFormsSubmissionFormId)
                        });
                        if (!result) {
                          return;
                        }

                        await saveCsvFromModuleResult(
                          result,
                          `quick-forms-submissions-${quickFormsSubmissionFormId}.csv`,
                          "Forms export did not return CSV content."
                        );
                      })();
                    }}
                  >
                    Export CSV
                  </button>
                </div>
                {quickFormsSubmissionsPage !== null || quickFormsSubmissionsTotal !== null ? (
                  <small>
                    Page {String(quickFormsSubmissionsPage ?? 1)} · Total {String(quickFormsSubmissionsTotal ?? 0)}
                  </small>
                ) : null}
              </div>
              <div className="plugin-pane">
                <strong>Submissions</strong>
                <div className="stack-list">
                  {quickFormsSubmissions.map((submission) => (
                    <div className="stack-item" key={String(submission.id)}>
                      <strong>
                        #{String(submission.id)} · Form {String(submission.formId ?? "")} · {String(submission.formName ?? "")}
                      </strong>
                      <small>
                        {String(submission.status ?? "new")} · {String(submission.createdUtc ?? "")}
                      </small>
                      <small>{JSON.stringify(submission.submittedData ?? {})}</small>
                      <div className="inline-actions">
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() =>
                            void onRunActiveModuleAction("set-submission-status", {
                              submissionId: Number(submission.id),
                              status: String(submission.status ?? "new") === "new" ? "read" : "new"
                            })
                          }
                        >
                          Toggle Read
                        </button>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => void onRunActiveModuleAction("delete-submission", { submissionId: Number(submission.id) })}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                  {quickFormsSubmissions.length === 0 ? <p className="muted">No submissions loaded.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-quotes" ? (
          <>
            {quickQuotesSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Total Quotes</strong>
                  <p>{String(quickQuotesSummary.totalQuotes ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Open</strong>
                  <p>{String(quickQuotesSummary.openQuotes ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Approved</strong>
                  <p>{String(quickQuotesSummary.approvedQuotes ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Pending</strong>
                  <p>{String(quickQuotesSummary.pendingQuotes ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Rejected</strong>
                  <p>{String(quickQuotesSummary.rejectedQuotes ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Create or Update Quote</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Quote ID (optional for update)"
                  value={quickQuotesQuoteId}
                  onChange={(event) => setQuickQuotesQuoteId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Customer name"
                  value={quickQuotesCustomerName}
                  onChange={(event) => setQuickQuotesCustomerName(event.target.value)}
                />
                <input
                  type="email"
                  placeholder="Customer email"
                  value={quickQuotesCustomerEmail}
                  onChange={(event) => setQuickQuotesCustomerEmail(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Project type"
                  value={quickQuotesProjectType}
                  onChange={(event) => setQuickQuotesProjectType(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Product ID"
                  value={quickQuotesProductId}
                  onChange={(event) => setQuickQuotesProductId(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Quantity"
                  value={quickQuotesQuantity}
                  onChange={(event) => setQuickQuotesQuantity(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Tax %"
                  value={quickQuotesTaxPercent}
                  onChange={(event) => setQuickQuotesTaxPercent(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Discount %"
                  value={quickQuotesDiscountPercent}
                  onChange={(event) => setQuickQuotesDiscountPercent(event.target.value)}
                />
                <select value={quickQuotesPaymentMode} onChange={(event) => setQuickQuotesPaymentMode(event.target.value)}>
                  <option value="full">full</option>
                  <option value="percentage">percentage</option>
                  <option value="consultation">consultation</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  placeholder="Payment %"
                  value={quickQuotesPaymentPercent}
                  onChange={(event) => setQuickQuotesPaymentPercent(event.target.value)}
                />
                <textarea
                  rows={4}
                  placeholder='Line items JSON (optional): [{"description":"Design","qty":1,"unit_price":250}]'
                  value={quickQuotesLineItemsJson}
                  onChange={(event) => setQuickQuotesLineItemsJson(event.target.value)}
                />
                <input type="text" placeholder="Note" value={quickQuotesNote} onChange={(event) => setQuickQuotesNote(event.target.value)} />
                <button
                  type="button"
                  disabled={isLoading || !quickQuotesCustomerName.trim() || !quickQuotesCustomerEmail.trim()}
                  onClick={() => {
                    void (async () => {
                      let lineItems: Array<Record<string, unknown>> | undefined;
                      if (quickQuotesLineItemsJson.trim()) {
                        try {
                          const parsed = JSON.parse(quickQuotesLineItemsJson) as unknown;
                          if (Array.isArray(parsed)) {
                            lineItems = parsed as Array<Record<string, unknown>>;
                          } else {
                            setError("Line items JSON must be an array.");
                            return;
                          }
                        } catch {
                          setError("Line items JSON is invalid.");
                          return;
                        }
                      }

                      const action = quickQuotesQuoteId ? "update-quote" : "create-quote";
                      const result = await onRunActiveModuleAction(action, {
                        quoteId: quickQuotesQuoteId ? Number(quickQuotesQuoteId) : undefined,
                        customerName: quickQuotesCustomerName,
                        customerEmail: quickQuotesCustomerEmail,
                        projectType: quickQuotesProjectType,
                        productId: quickQuotesProductId ? Number(quickQuotesProductId) : undefined,
                        quantity: Number(quickQuotesQuantity || "1"),
                        lineItems,
                        taxPercent: quickQuotesTaxPercent || undefined,
                        discountPercent: quickQuotesDiscountPercent || undefined,
                        paymentMode: quickQuotesPaymentMode,
                        paymentPercent: quickQuotesPaymentPercent || undefined,
                        note: quickQuotesNote
                      });
                      if (result) {
                        setQuickQuotesNote("");
                      }
                    })();
                  }}
                >
                  {quickQuotesQuoteId ? "Update Quote" : "Create Quote"}
                </button>
                {quickQuotesCreatedId !== null ? <small>Created quote ID: {quickQuotesCreatedId}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Quote Actions</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Quote ID"
                  value={quickQuotesQuoteId}
                  onChange={(event) => setQuickQuotesQuoteId(event.target.value)}
                />
                <select value={quickQuotesStatusAction} onChange={(event) => setQuickQuotesStatusAction(event.target.value)}>
                  <option value="open">open</option>
                  <option value="pending">pending</option>
                  <option value="approved">approved</option>
                  <option value="rejected">rejected</option>
                </select>
                <div className="inline-actions">
                  <button
                    type="button"
                    disabled={isLoading || !quickQuotesQuoteId}
                    onClick={() =>
                      void onRunActiveModuleAction("set-status", {
                        quoteId: Number(quickQuotesQuoteId),
                        status: quickQuotesStatusAction
                      })
                    }
                  >
                    Set Status
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickQuotesQuoteId}
                    onClick={() => void onRunActiveModuleAction("delete-quote", { quoteId: Number(quickQuotesQuoteId) })}
                  >
                    Delete Quote
                  </button>
                </div>
                <select
                  value={quickQuotesExportStatusFilter}
                  onChange={(event) => setQuickQuotesExportStatusFilter(event.target.value)}
                >
                  <option value="">export all statuses</option>
                  <option value="open">open</option>
                  <option value="pending">pending</option>
                  <option value="approved">approved</option>
                  <option value="rejected">rejected</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("export-csv", {
                        status: quickQuotesExportStatusFilter || undefined
                      });
                      if (!result) {
                        return;
                      }

                      await saveCsvFromModuleResult(result, "quick-quotes.csv", "Quotes export did not return CSV content.");
                    })();
                  }}
                >
                  Export CSV
                </button>
              </div>
              <div className="plugin-pane">
                <strong>Quote Settings</strong>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Default tax %"
                  value={quickQuotesDefaultTaxPercent}
                  onChange={(event) => setQuickQuotesDefaultTaxPercent(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Default discount %"
                  value={quickQuotesDefaultDiscountPercent}
                  onChange={(event) => setQuickQuotesDefaultDiscountPercent(event.target.value)}
                />
                <label className="inline-row">
                  <span>Email notifications</span>
                  <input
                    type="checkbox"
                    checked={quickQuotesNotificationsEnabled}
                    onChange={(event) => setQuickQuotesNotificationsEnabled(event.target.checked)}
                  />
                </label>
                <input
                  type="email"
                  placeholder="Notification email"
                  value={quickQuotesNotificationEmail}
                  onChange={(event) => setQuickQuotesNotificationEmail(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      defaultTaxPercent: quickQuotesDefaultTaxPercent || undefined,
                      defaultDiscountPercent: quickQuotesDefaultDiscountPercent || undefined,
                      emailNotifications: quickQuotesNotificationsEnabled,
                      notificationEmail: quickQuotesNotificationEmail || undefined
                    })
                  }
                >
                  Save Settings
                </button>
                {quickQuotesSettings ? (
                  <small>
                    Active defaults: tax {String(quickQuotesSettings.default_tax_percent ?? 0)}% / discount{" "}
                    {String(quickQuotesSettings.default_discount_percent ?? 0)}%
                  </small>
                ) : null}
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Quote Requests</strong>
                <div className="stack-list">
                  {quickQuotesItems.map((quote, index) => (
                    <div className="stack-item" key={`${String(quote.id ?? "quote")}-${index}`}>
                      <strong>
                        #{String(quote.id ?? "")} · {String(quote.customerName ?? "Customer")} · {String(quote.status ?? "pending")}
                      </strong>
                      <small>
                        {String(quote.projectType ?? "General")} · {String(quote.customerEmail ?? "")} · Total $
                        {String(quote.estimatedTotal ?? "0")}
                      </small>
                      <small>
                        Subtotal ${String(quote.subtotal ?? "0")} · Tax {String(quote.taxPercent ?? "0")}% · Discount{" "}
                        {String(quote.discountPercent ?? "0")}%
                      </small>
                      <small>
                        Due today ${String(quote.dueToday ?? "0")} · {String(quote.paymentMode ?? "full")} (
                        {String(quote.paymentPercent ?? "100")}%)
                      </small>
                      <small>{String(quote.note ?? "")}</small>
                      <div className="inline-actions">
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => {
                            setQuickQuotesQuoteId(String(quote.id ?? ""));
                            setQuickQuotesCustomerName(String(quote.customerName ?? ""));
                            setQuickQuotesCustomerEmail(String(quote.customerEmail ?? ""));
                            setQuickQuotesProjectType(String(quote.projectType ?? "General"));
                            setQuickQuotesProductId(String(quote.productId ?? ""));
                            setQuickQuotesQuantity(String(quote.quantity ?? "1"));
                            setQuickQuotesTaxPercent(String(quote.taxPercent ?? "0"));
                            setQuickQuotesDiscountPercent(String(quote.discountPercent ?? "0"));
                            setQuickQuotesPaymentMode(String(quote.paymentMode ?? "full"));
                            setQuickQuotesPaymentPercent(String(quote.paymentPercent ?? "100"));
                            setQuickQuotesNote(String(quote.note ?? ""));
                            if (Array.isArray(quote.lineItems) && quote.lineItems.length > 0) {
                              setQuickQuotesLineItemsJson(JSON.stringify(quote.lineItems, null, 2));
                            } else {
                              setQuickQuotesLineItemsJson("");
                            }
                          }}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() =>
                            void onRunActiveModuleAction("set-status", {
                              quoteId: Number(quote.id),
                              status: String(quote.status ?? "pending") === "approved" ? "pending" : "approved"
                            })
                          }
                        >
                          Toggle Approve
                        </button>
                      </div>
                    </div>
                  ))}
                  {quickQuotesItems.length === 0 ? <p className="muted">No quotes created yet.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-schedule" ? (
          <>
            {quickScheduleSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Total Jobs</strong>
                  <p>{String(quickScheduleSummary.totalJobs ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Active</strong>
                  <p>{String(quickScheduleSummary.activeJobs ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Paused</strong>
                  <p>{String(quickScheduleSummary.pausedJobs ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Runs</strong>
                  <p>{String(quickScheduleSummary.totalRuns ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Appointments</strong>
                  <p>{String(quickScheduleSummary.totalAppointments ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Save or Update Job</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Job ID (optional for update)"
                  value={quickScheduleJobIdInput}
                  onChange={(event) => setQuickScheduleJobIdInput(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Job name"
                  value={quickScheduleName}
                  onChange={(event) => setQuickScheduleName(event.target.value)}
                />
                <select value={quickScheduleFrequency} onChange={(event) => setQuickScheduleFrequency(event.target.value)}>
                  <option value="hourly">hourly</option>
                  <option value="daily">daily</option>
                  <option value="weekly">weekly</option>
                </select>
                <input
                  type="text"
                  placeholder="Run at UTC (ISO)"
                  value={quickScheduleRunAtUtc}
                  onChange={(event) => setQuickScheduleRunAtUtc(event.target.value)}
                />
                <select value={quickScheduleStatus} onChange={(event) => setQuickScheduleStatus(event.target.value)}>
                  <option value="active">active</option>
                  <option value="paused">paused</option>
                </select>
                <select value={quickScheduleTarget} onChange={(event) => setQuickScheduleTarget(event.target.value)}>
                  <option value="site">site</option>
                  <option value="store">store</option>
                  <option value="plugins">plugins</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading || !quickScheduleName.trim()}
                  onClick={() =>
                    void onRunActiveModuleAction("save-job", {
                      jobId: quickScheduleJobIdInput ? Number(quickScheduleJobIdInput) : undefined,
                      name: quickScheduleName,
                      frequency: quickScheduleFrequency,
                      runAtUtc: quickScheduleRunAtUtc || new Date().toISOString(),
                      status: quickScheduleStatus,
                      target: quickScheduleTarget
                    })
                  }
                >
                  Save Job
                </button>
                {quickScheduleJobId !== null ? <small>Saved job ID: {quickScheduleJobId}</small> : null}
                {quickScheduleRunId !== null ? <small>Run ID: {quickScheduleRunId}</small> : null}
                <div className="inline-actions">
                  <button
                    type="button"
                    disabled={isLoading || !quickScheduleJobIdInput}
                    onClick={() => void onRunActiveModuleAction("run-job", { jobId: Number(quickScheduleJobIdInput) })}
                  >
                    Run Job
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickScheduleJobIdInput}
                    onClick={() =>
                      void onRunActiveModuleAction("set-job-status", {
                        jobId: Number(quickScheduleJobIdInput),
                        status: quickScheduleStatus
                      })
                    }
                  >
                    Set Job Status
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickScheduleJobIdInput}
                    onClick={() => void onRunActiveModuleAction("delete-job", { jobId: Number(quickScheduleJobIdInput) })}
                  >
                    Delete Job
                  </button>
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Schedule Settings</strong>
                <input
                  type="email"
                  placeholder="Admin email"
                  value={quickScheduleAdminEmail}
                  onChange={(event) => setQuickScheduleAdminEmail(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Consultation fee"
                  value={quickScheduleConsultationFee}
                  onChange={(event) => setQuickScheduleConsultationFee(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Stripe fee percent"
                  value={quickScheduleStripeFeePercent}
                  onChange={(event) => setQuickScheduleStripeFeePercent(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Stripe fixed fee"
                  value={quickScheduleStripeFeeFixed}
                  onChange={(event) => setQuickScheduleStripeFeeFixed(event.target.value)}
                />
                <label className="inline-row">
                  <span>Quick Quotes Integration</span>
                  <input
                    type="checkbox"
                    checked={quickScheduleQuoteIntegration}
                    onChange={(event) => setQuickScheduleQuoteIntegration(event.target.checked)}
                  />
                </label>
                <label className="inline-row">
                  <span>Quick Forms Integration</span>
                  <input
                    type="checkbox"
                    checked={quickScheduleFormsIntegration}
                    onChange={(event) => setQuickScheduleFormsIntegration(event.target.checked)}
                  />
                </label>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      adminEmail: quickScheduleAdminEmail || undefined,
                      consultationFee: quickScheduleConsultationFee || undefined,
                      stripeFeePercent: quickScheduleStripeFeePercent || undefined,
                      stripeFeeFixed: quickScheduleStripeFeeFixed || undefined,
                      quickQuotesIntegrationEnabled: quickScheduleQuoteIntegration,
                      quickFormsIntegrationEnabled: quickScheduleFormsIntegration
                    })
                  }
                >
                  Save Settings
                </button>
                {quickScheduleSettings ? (
                  <small>
                    Fee ${String(quickScheduleSettings.consultation_fee ?? "0")} · Stripe{" "}
                    {String(quickScheduleSettings.stripe_fee_percent ?? "0")}% + $
                    {String(quickScheduleSettings.stripe_fee_fixed ?? "0")}
                  </small>
                ) : null}
              </div>
              <div className="plugin-pane">
                <strong>Record Appointment</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Quote ID (optional)"
                  value={quickScheduleAppointmentQuoteId}
                  onChange={(event) => setQuickScheduleAppointmentQuoteId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Client name"
                  value={quickScheduleAppointmentClientName}
                  onChange={(event) => setQuickScheduleAppointmentClientName(event.target.value)}
                />
                <input
                  type="email"
                  placeholder="Client email"
                  value={quickScheduleAppointmentClientEmail}
                  onChange={(event) => setQuickScheduleAppointmentClientEmail(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Client phone"
                  value={quickScheduleAppointmentClientPhone}
                  onChange={(event) => setQuickScheduleAppointmentClientPhone(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Appointment at UTC (ISO)"
                  value={quickScheduleAppointmentAtUtc}
                  onChange={(event) => setQuickScheduleAppointmentAtUtc(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Quote due today"
                  value={quickScheduleAppointmentQuoteDueToday}
                  onChange={(event) => setQuickScheduleAppointmentQuoteDueToday(event.target.value)}
                />
                <select value={quickScheduleAppointmentStatus} onChange={(event) => setQuickScheduleAppointmentStatus(event.target.value)}>
                  <option value="pending">pending</option>
                  <option value="confirmed">confirmed</option>
                  <option value="completed">completed</option>
                  <option value="cancelled">cancelled</option>
                </select>
                <input
                  type="text"
                  placeholder="Notes"
                  value={quickScheduleAppointmentNotes}
                  onChange={(event) => setQuickScheduleAppointmentNotes(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickScheduleAppointmentClientName.trim() || !quickScheduleAppointmentClientEmail.trim() || !quickScheduleAppointmentAtUtc.trim()}
                  onClick={() =>
                    void onRunActiveModuleAction("record-appointment", {
                      quoteId: quickScheduleAppointmentQuoteId ? Number(quickScheduleAppointmentQuoteId) : undefined,
                      clientName: quickScheduleAppointmentClientName,
                      clientEmail: quickScheduleAppointmentClientEmail,
                      clientPhone: quickScheduleAppointmentClientPhone || undefined,
                      appointmentAtUtc: quickScheduleAppointmentAtUtc,
                      quoteDueToday: quickScheduleAppointmentQuoteDueToday || undefined,
                      status: quickScheduleAppointmentStatus,
                      notes: quickScheduleAppointmentNotes || undefined
                    })
                  }
                >
                  Record Appointment
                </button>
                {quickScheduleAppointmentIdResult !== null ? <small>Appointment ID: {quickScheduleAppointmentIdResult}</small> : null}
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Appointments Controls</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Appointment ID"
                  value={quickScheduleAppointmentId}
                  onChange={(event) => setQuickScheduleAppointmentId(event.target.value)}
                />
                <select value={quickScheduleAppointmentFilterStatus} onChange={(event) => setQuickScheduleAppointmentFilterStatus(event.target.value)}>
                  <option value="">all statuses</option>
                  <option value="pending">pending</option>
                  <option value="confirmed">confirmed</option>
                  <option value="completed">completed</option>
                  <option value="cancelled">cancelled</option>
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="Page"
                  value={quickScheduleAppointmentPage}
                  onChange={(event) => setQuickScheduleAppointmentPage(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Per page"
                  value={quickScheduleAppointmentPerPage}
                  onChange={(event) => setQuickScheduleAppointmentPerPage(event.target.value)}
                />
                <div className="inline-actions">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() =>
                      void onRunActiveModuleAction("list-appointments", {
                        status: quickScheduleAppointmentFilterStatus || undefined,
                        page: quickScheduleAppointmentPage ? Number(quickScheduleAppointmentPage) : undefined,
                        perPage: quickScheduleAppointmentPerPage ? Number(quickScheduleAppointmentPerPage) : undefined
                      })
                    }
                  >
                    Load Appointments
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickScheduleAppointmentId}
                    onClick={() =>
                      void onRunActiveModuleAction("set-appointment-status", {
                        appointmentId: Number(quickScheduleAppointmentId),
                        status: quickScheduleAppointmentStatus
                      })
                    }
                  >
                    Set Appointment Status
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickScheduleAppointmentId}
                    onClick={() =>
                      void onRunActiveModuleAction("delete-appointment", {
                        appointmentId: Number(quickScheduleAppointmentId)
                      })
                    }
                  >
                    Delete Appointment
                  </button>
                </div>
                <select value={quickScheduleExportEntity} onChange={(event) => setQuickScheduleExportEntity(event.target.value)}>
                  <option value="jobs">jobs</option>
                  <option value="runs">runs</option>
                  <option value="appointments">appointments</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("export-csv", { entity: quickScheduleExportEntity });
                      if (!result) {
                        return;
                      }

                      await saveCsvFromModuleResult(
                        result,
                        `quick-schedule-${quickScheduleExportEntity}.csv`,
                        "Schedule export did not return CSV content."
                      );
                    })();
                  }}
                >
                  Export CSV
                </button>
                {quickScheduleAppointmentsPage !== null || quickScheduleAppointmentsTotal !== null ? (
                  <small>
                    Page {String(quickScheduleAppointmentsPage ?? 1)} · Total {String(quickScheduleAppointmentsTotal ?? 0)}
                  </small>
                ) : null}
              </div>
              <div className="plugin-pane">
                <strong>Jobs</strong>
                <div className="stack-list">
                  {quickScheduleJobs.map((job) => (
                    <div className="stack-item" key={String(job.id)}>
                      <strong>#{String(job.id)} · {String(job.name ?? "Job")}</strong>
                      <small>
                        #{String(job.id)} · {String(job.frequency ?? "daily")} · {String(job.status ?? "active")}
                      </small>
                      <small>
                        Target {String(job.target ?? "site")} · Run {String(job.runAtUtc ?? "")} · Last {String(job.lastRunUtc ?? "n/a")}
                      </small>
                      <div className="inline-actions">
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => {
                            setQuickScheduleJobIdInput(String(job.id ?? ""));
                            setQuickScheduleName(String(job.name ?? ""));
                            setQuickScheduleFrequency(String(job.frequency ?? "daily"));
                            setQuickScheduleRunAtUtc(String(job.runAtUtc ?? ""));
                            setQuickScheduleStatus(String(job.status ?? "active"));
                            setQuickScheduleTarget(String(job.target ?? "site"));
                          }}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => void onRunActiveModuleAction("run-job", { jobId: Number(job.id) })}
                        >
                          Run
                        </button>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() =>
                            void onRunActiveModuleAction("set-job-status", {
                              jobId: Number(job.id),
                              status: String(job.status ?? "active") === "active" ? "paused" : "active"
                            })
                          }
                        >
                          Toggle
                        </button>
                      </div>
                    </div>
                  ))}
                  {quickScheduleJobs.length === 0 ? <p className="muted">No jobs saved yet.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Runs</strong>
                <div className="stack-list">
                  {quickScheduleRuns.map((run) => (
                    <div className="stack-item" key={String(run.id)}>
                      <strong>
                        #{String(run.id)} · Job {String(run.jobId ?? "")} ({String(run.jobName ?? "")})
                      </strong>
                      <small>
                        {String(run.status ?? "success")} · {String(run.durationMs ?? "0")}ms · {String(run.runAtUtc ?? "")}
                      </small>
                      <small>{String(run.output ?? "")}</small>
                    </div>
                  ))}
                  {quickScheduleRuns.length === 0 ? <p className="muted">No runs yet.</p> : null}
                </div>
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Appointments</strong>
                <div className="stack-list">
                  {quickScheduleAppointments.map((appointment) => (
                    <div className="stack-item" key={String(appointment.id)}>
                      <strong>
                        #{String(appointment.id)} · {String(appointment.clientName ?? "")} · {String(appointment.status ?? "pending")}
                      </strong>
                      <small>
                        {String(appointment.clientEmail ?? "")} · {String(appointment.clientPhone ?? "")}
                      </small>
                      <small>
                        Quote {String(appointment.quoteId ?? 0)} · At {String(appointment.appointmentAtUtc ?? "")}
                      </small>
                      <small>
                        Base ${String(appointment.baseAmount ?? 0)} + DueToday ${String(appointment.quoteDueToday ?? 0)} + Fee $
                        {String(appointment.processorFee ?? 0)} = ${String(appointment.totalDue ?? 0)}
                      </small>
                      <small>{String(appointment.notes ?? "")}</small>
                      <div className="inline-actions">
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => {
                            setQuickScheduleAppointmentId(String(appointment.id ?? ""));
                            setQuickScheduleAppointmentQuoteId(String(appointment.quoteId ?? ""));
                            setQuickScheduleAppointmentClientName(String(appointment.clientName ?? ""));
                            setQuickScheduleAppointmentClientEmail(String(appointment.clientEmail ?? ""));
                            setQuickScheduleAppointmentClientPhone(String(appointment.clientPhone ?? ""));
                            setQuickScheduleAppointmentAtUtc(String(appointment.appointmentAtUtc ?? ""));
                            setQuickScheduleAppointmentQuoteDueToday(String(appointment.quoteDueToday ?? "0"));
                            setQuickScheduleAppointmentStatus(String(appointment.status ?? "pending"));
                            setQuickScheduleAppointmentNotes(String(appointment.notes ?? ""));
                          }}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() =>
                            void onRunActiveModuleAction("set-appointment-status", {
                              appointmentId: Number(appointment.id),
                              status: String(appointment.status ?? "pending") === "confirmed" ? "pending" : "confirmed"
                            })
                          }
                        >
                          Toggle Confirm
                        </button>
                      </div>
                    </div>
                  ))}
                  {quickScheduleAppointments.length === 0 ? <p className="muted">No appointments loaded yet.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-images" ? (
          <>
            {quickImagesSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Recent Images</strong>
                  <p>{String(quickImagesSummary.recentImages ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Missing Alt</strong>
                  <p>{String(quickImagesSummary.missingAltText ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Watermark</strong>
                  <p>{quickImagesAssets?.watermarkAttachmentId ? `#${String(quickImagesAssets.watermarkAttachmentId)}` : "not set"}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Logo</strong>
                  <p>{quickImagesAssets?.logoAttachmentId ? `#${String(quickImagesAssets.logoAttachmentId)}` : "not set"}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Brand Assets</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Watermark attachment ID"
                  value={quickImagesWatermarkId}
                  onChange={(event) => setQuickImagesWatermarkId(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Logo attachment ID"
                  value={quickImagesLogoId}
                  onChange={(event) => setQuickImagesLogoId(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickImagesWatermarkId || !quickImagesLogoId}
                  onClick={() =>
                    void onRunActiveModuleAction("set-brand-assets", {
                      watermarkAttachmentId: Number(quickImagesWatermarkId),
                      logoAttachmentId: Number(quickImagesLogoId)
                    })
                  }
                >
                  Save Assets
                </button>
                {quickImagesAssets?.watermarkUrl ? <small>{String(quickImagesAssets.watermarkUrl)}</small> : null}
                {quickImagesAssets?.logoUrl ? <small>{String(quickImagesAssets.logoUrl)}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Batch Process</strong>
                <textarea
                  rows={6}
                  placeholder={"Rows: attachmentId|Name\nExample:\n123|Blue Dream\n124|OG Kush"}
                  value={quickImagesBatchRows}
                  onChange={(event) => setQuickImagesBatchRows(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickImagesBatchRows.trim() || !quickImagesWatermarkId || !quickImagesLogoId}
                  onClick={() => {
                    const rows = quickImagesBatchRows
                      .split("\n")
                      .map((line) => line.trim())
                      .filter(Boolean)
                      .map((line) => {
                        const [idPart, ...nameParts] = line.split("|");
                        return {
                          attachmentId: Number((idPart || "").trim()),
                          name: nameParts.join("|").trim()
                        };
                      })
                      .filter((row) => Number.isFinite(row.attachmentId) && row.attachmentId > 0 && row.name.length > 0);

                    void onRunActiveModuleAction("process-batch", {
                      watermarkAttachmentId: Number(quickImagesWatermarkId),
                      logoAttachmentId: Number(quickImagesLogoId),
                      rows
                    });
                  }}
                >
                  Process Batch
                </button>
                {quickImagesProcessed.length > 0 ? <small>Processed: {quickImagesProcessed.length}</small> : null}
                {quickImagesErrors.length > 0 ? <small>Errors: {quickImagesErrors.length}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Optimize Image</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Attachment ID"
                  value={quickImagesAttachmentId}
                  onChange={(event) => setQuickImagesAttachmentId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Alt text (optional)"
                  value={quickImagesAltText}
                  onChange={(event) => setQuickImagesAltText(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickImagesAttachmentId}
                  onClick={() =>
                    void onRunActiveModuleAction("optimize-image", {
                      attachmentId: Number(quickImagesAttachmentId),
                      altText: quickImagesAltText || undefined
                    })
                  }
                >
                  Save Alt Text
                </button>
                {quickImagesUpdatedId !== null ? <small>Updated image ID: {quickImagesUpdatedId}</small> : null}
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Batch Output</strong>
                <div className="stack-list">
                  {quickImagesProcessed.map((item, index) => (
                    <div className="stack-item" key={`${String(item.attachmentId)}-${index}`}>
                      <strong>{String(item.name ?? "Image")}</strong>
                      <small>
                        New #{String(item.attachmentId)} from #{String(item.sourceAttachmentId)}
                      </small>
                    </div>
                  ))}
                  {quickImagesProcessed.length === 0 ? <p className="muted">No batch output yet.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Batch Errors</strong>
                <div className="stack-list">
                  {quickImagesErrors.map((error, index) => (
                    <div className="stack-item" key={`${index}-${String(error)}`}>
                      <small>{String(error)}</small>
                    </div>
                  ))}
                  {quickImagesErrors.length === 0 ? <p className="muted">No batch errors.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Recent Images</strong>
                <div className="stack-list">
                  {quickImagesItems.map((image) => (
                    <div className="stack-item" key={String(image.id)}>
                      <strong>{String(image.title ?? "Image")}</strong>
                      <small>
                        #{String(image.id)} · {String(image.alt ?? "(no alt)")}
                      </small>
                    </div>
                  ))}
                  {quickImagesItems.length === 0 ? <p className="muted">No images found.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-ship" ? (
          <>
            {quickShipSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Pending Orders</strong>
                  <p>{String(quickShipSummary.pendingShipments ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Recorded Shipments</strong>
                  <p>{String(quickShipSummary.recordedShipments ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Rules</strong>
                  <p>{String(quickShipSummary.rulesCount ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Create Shipment</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Order ID"
                  value={quickShipOrderId}
                  onChange={(event) => setQuickShipOrderId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Carrier"
                  value={quickShipCarrier}
                  onChange={(event) => setQuickShipCarrier(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Tracking number"
                  value={quickShipTrackingNumber}
                  onChange={(event) => setQuickShipTrackingNumber(event.target.value)}
                />
                <select value={quickShipStatus} onChange={(event) => setQuickShipStatus(event.target.value)}>
                  <option value="label_created">label_created</option>
                  <option value="in_transit">in_transit</option>
                  <option value="delivered">delivered</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading || !quickShipOrderId || !quickShipCarrier.trim() || !quickShipTrackingNumber.trim()}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("create-shipment", {
                        orderId: Number(quickShipOrderId),
                        carrier: quickShipCarrier,
                        trackingNumber: quickShipTrackingNumber,
                        status: quickShipStatus
                      });
                      if (result) {
                        setQuickShipTrackingNumber("");
                      }
                    })();
                  }}
                >
                  Create Shipment
                </button>
                {quickShipShipmentId !== null ? <small>Created shipment ID: {quickShipShipmentId}</small> : null}
                <input
                  type="number"
                  min={1}
                  placeholder="Shipment ID"
                  value={quickShipShipmentIdInput}
                  onChange={(event) => setQuickShipShipmentIdInput(event.target.value)}
                />
                <div className="inline-actions">
                  <button
                    type="button"
                    disabled={isLoading || !quickShipShipmentIdInput}
                    onClick={() =>
                      void onRunActiveModuleAction("set-shipment-status", {
                        shipmentId: Number(quickShipShipmentIdInput),
                        status: quickShipStatus
                      })
                    }
                  >
                    Set Shipment Status
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickShipShipmentIdInput}
                    onClick={() =>
                      void onRunActiveModuleAction("delete-shipment", {
                        shipmentId: Number(quickShipShipmentIdInput)
                      })
                    }
                  >
                    Delete Shipment
                  </button>
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Pending Orders</strong>
                <div className="stack-list">
                  {quickShipPendingOrders.map((order) => (
                    <div className="stack-item" key={String(order.orderId)}>
                      <strong>Order #{String(order.orderId)}</strong>
                      <small>
                        {String(order.customer ?? "Customer")} · {String(order.total ?? "0")} {String(order.currency ?? "")}
                      </small>
                    </div>
                  ))}
                  {quickShipPendingOrders.length === 0 ? <p className="muted">No pending orders.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Shipments</strong>
                <div className="stack-list">
                  {quickShipShipments.map((shipment) => (
                    <div className="stack-item" key={String(shipment.id)}>
                      <strong>
                        #{String(shipment.id)} · Order {String(shipment.orderId)}
                      </strong>
                      <small>
                        {String(shipment.carrier ?? "")} {String(shipment.trackingNumber ?? "")} · {String(shipment.status ?? "")}
                      </small>
                      <div className="inline-actions">
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => {
                            setQuickShipShipmentIdInput(String(shipment.id ?? ""));
                            setQuickShipStatus(String(shipment.status ?? "label_created"));
                          }}
                        >
                          Load
                        </button>
                      </div>
                    </div>
                  ))}
                  {quickShipShipments.length === 0 ? <p className="muted">No shipments recorded yet.</p> : null}
                </div>
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Ship Settings</strong>
                <select value={quickShipMatchingMode} onChange={(event) => setQuickShipMatchingMode(event.target.value)}>
                  <option value="first_match">first_match</option>
                  <option value="stack">stack</option>
                </select>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Fallback rate"
                  value={quickShipFallbackRate}
                  onChange={(event) => setQuickShipFallbackRate(event.target.value)}
                />
                <label className="inline-row">
                  <span>Taxable default</span>
                  <input
                    type="checkbox"
                    checked={quickShipTaxableSetting}
                    onChange={(event) => setQuickShipTaxableSetting(event.target.checked)}
                  />
                </label>
                <label className="inline-row">
                  <span>Hide other methods</span>
                  <input
                    type="checkbox"
                    checked={quickShipHideOtherMethods}
                    onChange={(event) => setQuickShipHideOtherMethods(event.target.checked)}
                  />
                </label>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      matchingMode: quickShipMatchingMode,
                      fallbackRate: quickShipFallbackRate || undefined,
                      taxable: quickShipTaxableSetting,
                      hideOtherMethods: quickShipHideOtherMethods
                    })
                  }
                >
                  Save Settings
                </button>
                {quickShipSettings ? (
                  <small>
                    Active: {String(quickShipSettings.matching_mode ?? "first_match")} · fallback $
                    {String(quickShipSettings.fallback_rate ?? "0")}
                  </small>
                ) : null}
              </div>
              <div className="plugin-pane">
                <strong>Apply Preset</strong>
                <select value={quickShipPresetId} onChange={(event) => setQuickShipPresetId(event.target.value)}>
                  {quickShipPresets.map((preset) => (
                    <option key={String(preset.id)} value={String(preset.id)}>
                      {String(preset.label ?? preset.id ?? "preset")}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isLoading || !quickShipPresetId}
                  onClick={() => void onRunActiveModuleAction("apply-preset", { presetId: quickShipPresetId })}
                >
                  Apply Preset
                </button>
                <select value={quickShipExportEntity} onChange={(event) => setQuickShipExportEntity(event.target.value)}>
                  <option value="shipments">shipments</option>
                  <option value="rules">rules</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("export-csv", { entity: quickShipExportEntity });
                      if (!result) {
                        return;
                      }

                      await saveCsvFromModuleResult(
                        result,
                        `quick-ship-${quickShipExportEntity}.csv`,
                        "Quick Ship export did not return CSV content."
                      );
                    })();
                  }}
                >
                  Export CSV
                </button>
              </div>
              <div className="plugin-pane">
                <strong>Save Rule</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Rule ID (optional update)"
                  value={quickShipRuleId}
                  onChange={(event) => setQuickShipRuleId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Rule name"
                  value={quickShipRuleName}
                  onChange={(event) => setQuickShipRuleName(event.target.value)}
                />
                <select value={quickShipRuleMethodType} onChange={(event) => setQuickShipRuleMethodType(event.target.value)}>
                  <option value="flat_rate">flat_rate</option>
                  <option value="free_shipping">free_shipping</option>
                  <option value="pickup">pickup</option>
                </select>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Amount"
                  value={quickShipRuleAmount}
                  onChange={(event) => setQuickShipRuleAmount(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Priority"
                  value={quickShipRulePriority}
                  onChange={(event) => setQuickShipRulePriority(event.target.value)}
                />
                <textarea
                  rows={4}
                  placeholder='Conditions JSON, e.g. {"country_in":["US"],"subtotal_gte":75}'
                  value={quickShipRuleConditionsJson}
                  onChange={(event) => setQuickShipRuleConditionsJson(event.target.value)}
                />
                <label className="inline-row">
                  <span>Rule enabled</span>
                  <input
                    type="checkbox"
                    checked={quickShipRuleEnabled}
                    onChange={(event) => setQuickShipRuleEnabled(event.target.checked)}
                  />
                </label>
                <label className="inline-row">
                  <span>Rule taxable</span>
                  <input
                    type="checkbox"
                    checked={quickShipRuleTaxable}
                    onChange={(event) => setQuickShipRuleTaxable(event.target.checked)}
                  />
                </label>
                <button
                  type="button"
                  disabled={isLoading || !quickShipRuleName.trim()}
                  onClick={() => {
                    void (async () => {
                      let conditions: Record<string, unknown> = {};
                      try {
                        const parsed = JSON.parse(quickShipRuleConditionsJson || "{}") as unknown;
                        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                          conditions = parsed as Record<string, unknown>;
                        } else {
                          setError("Rule conditions JSON must be an object.");
                          return;
                        }
                      } catch {
                        setError("Rule conditions JSON is invalid.");
                        return;
                      }

                      await onRunActiveModuleAction("save-rule", {
                        ruleId: quickShipRuleId ? Number(quickShipRuleId) : undefined,
                        name: quickShipRuleName,
                        methodType: quickShipRuleMethodType,
                        amount: quickShipRuleAmount || undefined,
                        priority: quickShipRulePriority || undefined,
                        enabled: quickShipRuleEnabled,
                        taxable: quickShipRuleTaxable,
                        conditions
                      });
                    })();
                  }}
                >
                  Save Rule
                </button>
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Rules</strong>
                <div className="stack-list">
                  {quickShipRules.map((rule) => (
                    <div className="stack-item" key={String(rule.id)}>
                      <strong>
                        #{String(rule.id)} · {String(rule.name ?? "Rule")}
                      </strong>
                      <small>
                        {String(rule.method_type ?? "flat_rate")} · ${String(rule.amount ?? 0)} · prio {String(rule.priority ?? 100)} ·{" "}
                        {Number(rule.enabled ?? 0) > 0 ? "enabled" : "disabled"}
                      </small>
                      <small>{JSON.stringify(rule.conditions ?? {})}</small>
                      <div className="inline-actions">
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => {
                            setQuickShipRuleId(String(rule.id ?? ""));
                            setQuickShipRuleName(String(rule.name ?? ""));
                            setQuickShipRuleMethodType(String(rule.method_type ?? "flat_rate"));
                            setQuickShipRuleAmount(String(rule.amount ?? "0"));
                            setQuickShipRulePriority(String(rule.priority ?? "100"));
                            setQuickShipRuleEnabled(Number(rule.enabled ?? 0) > 0);
                            setQuickShipRuleTaxable(Number(rule.taxable ?? 0) > 0);
                            setQuickShipRuleConditionsJson(JSON.stringify(rule.conditions ?? {}, null, 2));
                          }}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() =>
                            void onRunActiveModuleAction("delete-rule", {
                              ruleId: Number(rule.id)
                            })
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                  {quickShipRules.length === 0 ? <p className="muted">No rules configured yet.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-accountant" ? (
          <>
            {quickAccountantSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Sales (30d)</strong>
                  <p>${String(quickAccountantSummary.salesLast30Days ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Completed Orders</strong>
                  <p>{String(quickAccountantSummary.completedOrdersLast30Days ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Processing Value</strong>
                  <p>${String(quickAccountantSummary.processingOrderValue ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Manual Entries</strong>
                  <p>{String(quickAccountantSummary.manualEntries ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Categories</strong>
                  <p>{String(quickAccountantSummary.categories ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Monthly Budget</strong>
                  <p>${String(quickAccountantSummary.monthlyBudgetTotal ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Record Entry</strong>
                <select value={quickAccountantType} onChange={(event) => setQuickAccountantType(event.target.value)}>
                  <option value="expense">expense</option>
                  <option value="income">income</option>
                  <option value="adjustment">adjustment</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  placeholder="Amount"
                  value={quickAccountantAmount}
                  onChange={(event) => setQuickAccountantAmount(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Note"
                  value={quickAccountantNote}
                  onChange={(event) => setQuickAccountantNote(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickAccountantAmount || !quickAccountantNote.trim()}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("record-entry", {
                        type: quickAccountantType,
                        amount: quickAccountantAmount,
                        note: quickAccountantNote
                      });
                      if (result) {
                        setQuickAccountantAmount("");
                        setQuickAccountantNote("");
                      }
                    })();
                  }}
                >
                  Record Entry
                </button>
                {quickAccountantEntryId !== null ? <small>Recorded entry ID: {quickAccountantEntryId}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Save Category</strong>
                <input
                  type="text"
                  placeholder="Category name"
                  value={quickAccountantCategoryName}
                  onChange={(event) => setQuickAccountantCategoryName(event.target.value)}
                />
                <select value={quickAccountantCategoryType} onChange={(event) => setQuickAccountantCategoryType(event.target.value)}>
                  <option value="expense">expense</option>
                  <option value="income">income</option>
                  <option value="adjustment">adjustment</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading || !quickAccountantCategoryName.trim()}
                  onClick={() =>
                    void onRunActiveModuleAction("save-category", {
                      name: quickAccountantCategoryName,
                      type: quickAccountantCategoryType
                    })
                  }
                >
                  Save Category
                </button>
              </div>
              <div className="plugin-pane">
                <strong>Save Budget</strong>
                <input
                  type="text"
                  placeholder="Budget name"
                  value={quickAccountantBudgetName}
                  onChange={(event) => setQuickAccountantBudgetName(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Monthly amount"
                  value={quickAccountantBudgetAmount}
                  onChange={(event) => setQuickAccountantBudgetAmount(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Category (optional)"
                  value={quickAccountantBudgetCategory}
                  onChange={(event) => setQuickAccountantBudgetCategory(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickAccountantBudgetName.trim() || !quickAccountantBudgetAmount}
                  onClick={() =>
                    void onRunActiveModuleAction("save-budget", {
                      name: quickAccountantBudgetName,
                      monthlyAmount: quickAccountantBudgetAmount,
                      category: quickAccountantBudgetCategory
                    })
                  }
                >
                  Save Budget
                </button>
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Range Report</strong>
                <input
                  type="text"
                  placeholder="From UTC (optional ISO)"
                  value={quickAccountantReportFromUtc}
                  onChange={(event) => setQuickAccountantReportFromUtc(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="To UTC (optional ISO)"
                  value={quickAccountantReportToUtc}
                  onChange={(event) => setQuickAccountantReportToUtc(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("report-range", {
                      fromUtc: quickAccountantReportFromUtc || undefined,
                      toUtc: quickAccountantReportToUtc || undefined
                    })
                  }
                >
                  Run Report
                </button>
                {quickAccountantReport ? (
                  <>
                    <small>Orders: {String(quickAccountantReport.orders ?? 0)}</small>
                    <small>Gross: ${String(quickAccountantReport.grossSales ?? 0)}</small>
                    <small>Net: ${String(quickAccountantReport.netSales ?? 0)}</small>
                  </>
                ) : null}
              </div>
              <div className="plugin-pane">
                <strong>Export CSV</strong>
                <select value={quickAccountantExportEntity} onChange={(event) => setQuickAccountantExportEntity(event.target.value)}>
                  <option value="entries">entries</option>
                  <option value="categories">categories</option>
                  <option value="budgets">budgets</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("export-csv", { entity: quickAccountantExportEntity });
                      if (!result) {
                        return;
                      }

                      await saveCsvFromModuleResult(
                        result,
                        `quick-accountant-${quickAccountantExportEntity}.csv`,
                        "Accountant export did not return CSV content."
                      );
                    })();
                  }}
                >
                  {actionButtonLabel("quick-seo", "export-csv", "Export", "Exporting...")}
                </button>
              </div>
              <div className="plugin-pane">
                <strong>Categories</strong>
                <div className="stack-list">
                  {quickAccountantCategories.map((item) => (
                    <div className="stack-item" key={String(item.id)}>
                      <strong>
                        #{String(item.id)} · {String(item.name ?? "category")}
                      </strong>
                      <small>{String(item.type ?? "expense")}</small>
                    </div>
                  ))}
                  {quickAccountantCategories.length === 0 ? <p className="muted">No categories saved yet.</p> : null}
                </div>
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Budgets</strong>
                <div className="stack-list">
                  {quickAccountantBudgets.map((item) => (
                    <div className="stack-item" key={String(item.id)}>
                      <strong>
                        #{String(item.id)} · {String(item.name ?? "budget")}
                      </strong>
                      <small>
                        ${String(item.monthlyAmount ?? "0")} · {String(item.category ?? "uncategorized")}
                      </small>
                    </div>
                  ))}
                  {quickAccountantBudgets.length === 0 ? <p className="muted">No budgets saved yet.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Ledger</strong>
                <div className="stack-list">
                  {quickAccountantEntries.map((entry) => (
                    <div className="stack-item" key={String(entry.id)}>
                      <strong>
                        #{String(entry.id)} · {String(entry.type ?? "entry")}
                      </strong>
                      <small>
                        ${String(entry.amount ?? "0")} · {String(entry.note ?? "")}
                      </small>
                    </div>
                  ))}
                  {quickAccountantEntries.length === 0 ? <p className="muted">No ledger entries recorded yet.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-edit" ? (
          <>
            {quickEditSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Editable Products</strong>
                  <p>{String(quickEditSummary.editableProducts ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Product Grid Filters</strong>
                <input
                  type="text"
                  placeholder="Search name or SKU"
                  value={quickEditSearch}
                  onChange={(event) => setQuickEditSearch(event.target.value)}
                />
                <select value={quickEditFilterStatus} onChange={(event) => setQuickEditFilterStatus(event.target.value)}>
                  <option value="all">all</option>
                  <option value="publish">publish</option>
                  <option value="draft">draft</option>
                  <option value="private">private</option>
                  <option value="pending">pending</option>
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="Page"
                  value={quickEditPage}
                  onChange={(event) => setQuickEditPage(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  max={100}
                  placeholder="Per page"
                  value={quickEditPerPage}
                  onChange={(event) => setQuickEditPerPage(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("list-products", {
                      search: quickEditSearch,
                      status: quickEditFilterStatus === "all" ? "" : quickEditFilterStatus,
                      page: Number(quickEditPage || "1"),
                      perPage: Number(quickEditPerPage || "20")
                    })
                  }
                >
                  Load Products
                </button>
                <small>Selected IDs: {quickEditSelectedIds.length}</small>
              </div>
              <div className="plugin-pane">
                <strong>Update Product</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Product ID"
                  value={quickEditProductId}
                  onChange={(event) => setQuickEditProductId(event.target.value)}
                />
                <input type="text" placeholder="Name" value={quickEditName} onChange={(event) => setQuickEditName(event.target.value)} />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Regular price"
                  value={quickEditPrice}
                  onChange={(event) => setQuickEditPrice(event.target.value)}
                />
                <input type="text" placeholder="SKU" value={quickEditSku} onChange={(event) => setQuickEditSku(event.target.value)} />
                <input
                  type="number"
                  min={0}
                  placeholder="Stock quantity"
                  value={quickEditStock}
                  onChange={(event) => setQuickEditStock(event.target.value)}
                />
                <select value={quickEditStatus} onChange={(event) => setQuickEditStatus(event.target.value)}>
                  <option value="draft">draft</option>
                  <option value="publish">publish</option>
                  <option value="private">private</option>
                  <option value="pending">pending</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading || !quickEditProductId}
                  onClick={() =>
                    void onRunActiveModuleAction("update-product", {
                      productId: Number(quickEditProductId),
                      name: quickEditName || undefined,
                      regularPrice: quickEditPrice || undefined,
                      sku: quickEditSku || undefined,
                      stockQuantity: quickEditStock ? Number(quickEditStock) : undefined,
                      status: quickEditStatus
                    })
                  }
                >
                  Save Product Changes
                </button>
                {quickEditUpdatedProductId !== null ? <small>Updated product ID: {quickEditUpdatedProductId}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Bulk Update Selected</strong>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Regular price"
                  value={quickEditBulkPrice}
                  onChange={(event) => setQuickEditBulkPrice(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="SKU"
                  value={quickEditBulkSku}
                  onChange={(event) => setQuickEditBulkSku(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Stock quantity"
                  value={quickEditBulkStock}
                  onChange={(event) => setQuickEditBulkStock(event.target.value)}
                />
                <select value={quickEditBulkStatus} onChange={(event) => setQuickEditBulkStatus(event.target.value)}>
                  <option value="publish">publish</option>
                  <option value="draft">draft</option>
                  <option value="private">private</option>
                  <option value="pending">pending</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading || quickEditSelectedIds.length === 0}
                  onClick={() =>
                    void onRunActiveModuleAction("bulk-update-products", {
                      productIds: quickEditSelectedIds,
                      regularPrice: quickEditBulkPrice || undefined,
                      sku: quickEditBulkSku || undefined,
                      stockQuantity: quickEditBulkStock ? Number(quickEditBulkStock) : undefined,
                      status: quickEditBulkStatus
                    })
                  }
                >
                  Apply Bulk Update
                </button>
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Recent Products</strong>
                <div className="stack-list">
                  {quickEditRecentProducts.map((product) => (
                    <div className="stack-item" key={String(product.id)}>
                      <strong>
                        <label>
                          <input
                            type="checkbox"
                            checked={quickEditSelectedIds.includes(Number(product.id))}
                            onChange={(event) => {
                              const id = Number(product.id);
                              if (!Number.isFinite(id) || id <= 0) {
                                return;
                              }
                              if (event.target.checked) {
                                setQuickEditSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
                              } else {
                                setQuickEditSelectedIds((prev) => prev.filter((value) => value !== id));
                              }
                            }}
                          />
                          <span>{String(product.name ?? "(Untitled)")}</span>
                        </label>
                      </strong>
                      <small>
                        #{String(product.id)} · {String(product.status ?? "unknown")} · ${String(product.price ?? "0")}
                      </small>
                    </div>
                  ))}
                  {quickEditRecentProducts.length === 0 ? <p className="muted">No products found yet.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-course-builder" ? (
          <>
            {quickCourseSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Total Courses</strong>
                  <p>{String(quickCourseSummary.totalCourses ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Published</strong>
                  <p>{String(quickCourseSummary.publishedCourses ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Draft</strong>
                  <p>{String(quickCourseSummary.draftCourses ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Modules</strong>
                  <p>{String(quickCourseSummary.totalModules ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Tests</strong>
                  <p>{String(quickCourseSummary.totalTests ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Create Course</strong>
                <input
                  type="text"
                  placeholder="Course title"
                  value={quickCourseTitle}
                  onChange={(event) => setQuickCourseTitle(event.target.value)}
                />
                <textarea
                  rows={6}
                  placeholder="Course description"
                  value={quickCourseDescription}
                  onChange={(event) => setQuickCourseDescription(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickCourseTitle.trim()}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("create-course", {
                        title: quickCourseTitle,
                        description: quickCourseDescription
                      });
                      if (result) {
                        setQuickCourseTitle("");
                        setQuickCourseDescription("");
                      }
                    })();
                  }}
                >
                  Create Draft Course
                </button>
                {quickCourseCreatedId !== null ? <small>Created course ID: {quickCourseCreatedId}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Create Module</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Course ID"
                  value={quickCourseModuleCourseId}
                  onChange={(event) => setQuickCourseModuleCourseId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Module title"
                  value={quickCourseModuleTitle}
                  onChange={(event) => setQuickCourseModuleTitle(event.target.value)}
                />
                <textarea
                  rows={4}
                  placeholder="Module content"
                  value={quickCourseModuleContent}
                  onChange={(event) => setQuickCourseModuleContent(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickCourseModuleCourseId || !quickCourseModuleTitle.trim()}
                  onClick={() =>
                    void onRunActiveModuleAction("create-module", {
                      courseId: Number(quickCourseModuleCourseId),
                      title: quickCourseModuleTitle,
                      content: quickCourseModuleContent
                    })
                  }
                >
                  Create Module
                </button>
                {quickCourseCreatedModuleId !== null ? <small>Created module ID: {quickCourseCreatedModuleId}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Create Test</strong>
                <input
                  type="text"
                  placeholder="Test title"
                  value={quickCourseTestTitle}
                  onChange={(event) => setQuickCourseTestTitle(event.target.value)}
                />
                <textarea
                  rows={5}
                  placeholder='Questions JSON [{"question":"","answers":["",""],"correctIndex":0}]'
                  value={quickCourseTestQuestionsJson}
                  onChange={(event) => setQuickCourseTestQuestionsJson(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickCourseTestTitle.trim()}
                  onClick={() => {
                    void (async () => {
                      let questions: unknown = [];
                      try {
                        questions = JSON.parse(quickCourseTestQuestionsJson || "[]");
                      } catch (error) {
                        setError(error instanceof Error ? error.message : "Invalid questions JSON.");
                        return;
                      }
                      await onRunActiveModuleAction("create-test", {
                        title: quickCourseTestTitle,
                        questions
                      });
                    })();
                  }}
                >
                  Create Test
                </button>
                {quickCourseCreatedTestId !== null ? <small>Created test ID: {quickCourseCreatedTestId}</small> : null}
              </div>
            </div>

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Course Status / Delete</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Course ID"
                  value={quickCourseStatusCourseId}
                  onChange={(event) => setQuickCourseStatusCourseId(event.target.value)}
                />
                <select value={quickCourseStatusValue} onChange={(event) => setQuickCourseStatusValue(event.target.value)}>
                  <option value="draft">draft</option>
                  <option value="publish">publish</option>
                  <option value="private">private</option>
                  <option value="pending">pending</option>
                </select>
                <div className="importer-step-actions">
                  <button
                    type="button"
                    disabled={isLoading || !quickCourseStatusCourseId}
                    onClick={() =>
                      void onRunActiveModuleAction("set-course-status", {
                        courseId: Number(quickCourseStatusCourseId),
                        status: quickCourseStatusValue
                      })
                    }
                  >
                    Update Status
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickCourseStatusCourseId}
                    onClick={() =>
                      void onRunActiveModuleAction("delete-course", {
                        courseId: Number(quickCourseStatusCourseId)
                      })
                    }
                  >
                    Delete Course
                  </button>
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Recent Courses</strong>
                <div className="stack-list">
                  {quickCourseItems.map((course) => (
                    <div className="stack-item" key={String(course.id)}>
                      <strong>{String(course.title ?? "(Untitled)")}</strong>
                      <small>
                        #{String(course.id)} · {String(course.postType ?? "course")} · {String(course.status ?? "unknown")} · modules{" "}
                        {String(course.moduleCount ?? 0)}
                      </small>
                    </div>
                  ))}
                  {quickCourseItems.length === 0 ? <p className="muted">No courses found yet.</p> : null}
                </div>
              </div>
            </div>

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Modules</strong>
                <div className="stack-list">
                  {quickCourseModules.map((module) => (
                    <div className="stack-item" key={String(module.id)}>
                      <strong>{String(module.title ?? "(Untitled)")}</strong>
                      <small>
                        #{String(module.id)} · course #{String(module.courseId ?? 0)} · {String(module.status ?? "unknown")}
                      </small>
                    </div>
                  ))}
                  {quickCourseModules.length === 0 ? <p className="muted">No modules found yet.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Tests</strong>
                <div className="stack-list">
                  {quickCourseTests.map((test) => (
                    <div className="stack-item" key={String(test.id)}>
                      <strong>{String(test.title ?? "(Untitled)")}</strong>
                      <small>
                        #{String(test.id)} · {String(test.status ?? "unknown")} · questions {String(test.questionCount ?? 0)}
                      </small>
                    </div>
                  ))}
                  {quickCourseTests.length === 0 ? <p className="muted">No tests found yet.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Export CSV</strong>
                <select value={quickCourseExportEntity} onChange={(event) => setQuickCourseExportEntity(event.target.value)}>
                  <option value="courses">courses</option>
                  <option value="modules">modules</option>
                  <option value="tests">tests</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("export-csv", { entity: quickCourseExportEntity });
                      if (!result) {
                        return;
                      }
                      await saveCsvFromModuleResult(result, `quick-course-builder-${quickCourseExportEntity}.csv`);
                    })();
                  }}
                >
                  Export
                </button>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-code" ? (
          <>
            {quickCodeSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Total Snippets</strong>
                  <p>{String(quickCodeSummary.totalSnippets ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Active</strong>
                  <p>{String(quickCodeSummary.activeSnippets ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Inactive</strong>
                  <p>{String(quickCodeSummary.inactiveSnippets ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Snippet Editor</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Snippet ID (for update/toggle/delete/conditions)"
                  value={quickCodeSnippetId}
                  onChange={(event) => setQuickCodeSnippetId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Snippet title"
                  value={quickCodeTitle}
                  onChange={(event) => setQuickCodeTitle(event.target.value)}
                />
                <select value={quickCodeLanguage} onChange={(event) => setQuickCodeLanguage(event.target.value)}>
                  <option value="php">PHP</option>
                  <option value="js">JavaScript</option>
                  <option value="css">CSS</option>
                  <option value="html">HTML</option>
                </select>
                <select value={quickCodeStatus} onChange={(event) => setQuickCodeStatus(event.target.value)}>
                  <option value="draft">draft</option>
                  <option value="publish">publish</option>
                  <option value="private">private</option>
                  <option value="pending">pending</option>
                </select>
                <label>
                  <input
                    type="checkbox"
                    checked={quickCodeEnabled}
                    onChange={(event) => setQuickCodeEnabled(event.target.checked)}
                  />
                  Enabled
                </label>
                <textarea
                  rows={7}
                  placeholder="Snippet code"
                  value={quickCodeSnippet}
                  onChange={(event) => setQuickCodeSnippet(event.target.value)}
                />
                <textarea
                  rows={5}
                  placeholder='Conditions JSON, e.g. {"include_post_types":["post"],"devices":["mobile"]}'
                  value={quickCodeConditionsJson}
                  onChange={(event) => setQuickCodeConditionsJson(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickCodeTitle.trim() || !quickCodeSnippet.trim()}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("save-snippet", {
                        title: quickCodeTitle,
                        language: quickCodeLanguage,
                        enabled: quickCodeEnabled,
                        code: quickCodeSnippet,
                        conditionsJson: quickCodeConditionsJson
                      });
                      if (result) {
                        setQuickCodeTitle("");
                        setQuickCodeSnippet("");
                        setQuickCodeConditionsJson("{}");
                      }
                    })();
                  }}
                >
                  Save Snippet
                </button>
                <div className="importer-step-actions">
                  <button
                    type="button"
                    disabled={isLoading || !quickCodeSnippetId}
                    onClick={() =>
                      void onRunActiveModuleAction("update-snippet", {
                        snippetId: Number(quickCodeSnippetId),
                        title: quickCodeTitle || undefined,
                        language: quickCodeLanguage || undefined,
                        status: quickCodeStatus,
                        enabled: quickCodeEnabled,
                        code: quickCodeSnippet || undefined,
                        conditionsJson: quickCodeConditionsJson
                      })
                    }
                  >
                  Update
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickCodeSnippetId}
                    onClick={() =>
                      void onRunActiveModuleAction("set-snippet-enabled", {
                        snippetId: Number(quickCodeSnippetId),
                        enabled: quickCodeEnabled
                      })
                    }
                  >
                    Toggle
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickCodeSnippetId}
                    onClick={() =>
                      void onRunActiveModuleAction("delete-snippet", {
                        snippetId: Number(quickCodeSnippetId)
                      })
                    }
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickCodeSnippetId}
                    onClick={() =>
                      void onRunActiveModuleAction("save-conditions", {
                        snippetId: Number(quickCodeSnippetId),
                        conditionsJson: quickCodeConditionsJson
                      })
                    }
                  >
                    Save Conditions
                  </button>
                </div>
                {quickCodeSavedId !== null ? <small>Saved snippet ID: {quickCodeSavedId}</small> : null}
              </div>

              <div className="plugin-pane">
                <strong>Recent Snippets</strong>
                <div className="stack-list">
                  {quickCodeItems.map((snippet) => (
                    <button
                      type="button"
                      className="stack-item"
                      key={String(snippet.id)}
                      onClick={() => {
                        const snippetId = typeof snippet.id === "number" ? snippet.id : Number(snippet.id ?? 0);
                        if (snippetId > 0) {
                          setQuickCodeSnippetId(String(snippetId));
                        }
                        if (typeof snippet.title === "string") {
                          setQuickCodeTitle(snippet.title);
                        }
                        if (typeof snippet.status === "string") {
                          setQuickCodeStatus(snippet.status);
                        }
                        if (typeof snippet.language === "string") {
                          setQuickCodeLanguage(snippet.language);
                        }
                        setQuickCodeEnabled(Boolean(snippet.enabled));
                        if (typeof snippet.code === "string") {
                          setQuickCodeSnippet(snippet.code);
                        }
                        if (typeof snippet.conditionsJson === "string" && snippet.conditionsJson.trim()) {
                          setQuickCodeConditionsJson(snippet.conditionsJson);
                        } else if (snippet.conditions && typeof snippet.conditions === "object") {
                          setQuickCodeConditionsJson(JSON.stringify(snippet.conditions, null, 2));
                        } else {
                          setQuickCodeConditionsJson("{}");
                        }
                      }}
                    >
                      <strong>{String(snippet.title ?? "(Untitled)")}</strong>
                      <small>
                        #{String(snippet.id)} · {String(snippet.language ?? "n/a")} ·{" "}
                        {snippet.enabled ? "enabled" : "disabled"}
                      </small>
                    </button>
                  ))}
                  {quickCodeItems.length === 0 ? <p className="muted">No snippets saved yet.</p> : null}
                </div>
              </div>

              <div className="plugin-pane">
                <strong>Runtime Settings</strong>
                <label>
                  <input
                    type="checkbox"
                    checked={quickCodeEnableGlobal}
                    onChange={(event) => setQuickCodeEnableGlobal(event.target.checked)}
                  />
                  Enable global injections
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickCodeEnablePerPage}
                    onChange={(event) => setQuickCodeEnablePerPage(event.target.checked)}
                  />
                  Enable per-page injections
                </label>
                <select value={quickCodeDefaultCssLocation} onChange={(event) => setQuickCodeDefaultCssLocation(event.target.value)}>
                  <option value="head">CSS location: head</option>
                  <option value="body_open">CSS location: body_open</option>
                  <option value="body_close">CSS location: body_close</option>
                </select>
                <select value={quickCodeDefaultJsLocation} onChange={(event) => setQuickCodeDefaultJsLocation(event.target.value)}>
                  <option value="head">JS location: head</option>
                  <option value="body_open">JS location: body_open</option>
                  <option value="body_close">JS location: body_close</option>
                </select>
                <label>
                  <input
                    type="checkbox"
                    checked={quickCodeBodyOpenFallback}
                    onChange={(event) => setQuickCodeBodyOpenFallback(event.target.checked)}
                  />
                  Body-open fallback
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickCodeDisableAll}
                    onChange={(event) => setQuickCodeDisableAll(event.target.checked)}
                  />
                  Disable all snippets
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickCodeExcludeAdmins}
                    onChange={(event) => setQuickCodeExcludeAdmins(event.target.checked)}
                  />
                  Exclude admins
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickCodeRespectDnt}
                    onChange={(event) => setQuickCodeRespectDnt(event.target.checked)}
                  />
                  Respect Do Not Track
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickCodeDisableOnPreview}
                    onChange={(event) => setQuickCodeDisableOnPreview(event.target.checked)}
                  />
                  Disable on preview
                </label>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      enable_global: quickCodeEnableGlobal,
                      enable_per_page: quickCodeEnablePerPage,
                      default_css_location: quickCodeDefaultCssLocation,
                      default_js_location: quickCodeDefaultJsLocation,
                      body_open_fallback: quickCodeBodyOpenFallback,
                      disable_all: quickCodeDisableAll,
                      exclude_admins: quickCodeExcludeAdmins,
                      respect_dnt: quickCodeRespectDnt,
                      disable_on_preview: quickCodeDisableOnPreview
                    })
                  }
                >
                  Save Settings
                </button>
                {quickCodeSettings ? <small>Settings synced from connector.</small> : null}
              </div>

              <div className="plugin-pane">
                <strong>History + Export</strong>
                <div className="importer-step-actions">
                  <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("list-history", { limit: 50 })}>
                    Refresh History
                  </button>
                  <select value={quickCodeExportEntity} onChange={(event) => setQuickCodeExportEntity(event.target.value)}>
                    <option value="snippets">snippets</option>
                    <option value="history">history</option>
                  </select>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => {
                      void (async () => {
                        const result = await onRunActiveModuleAction("export-csv", { entity: quickCodeExportEntity });
                        if (!result) {
                          return;
                        }

                        await saveCsvFromModuleResult(result, `quick-code-${quickCodeExportEntity}.csv`);
                      })();
                    }}
                  >
                    Export CSV
                  </button>
                </div>
                <div className="stack-list">
                  {quickCodeHistory.map((entry, index) => (
                    <div className="stack-item" key={`${String(entry.id ?? "row")}-${index}`}>
                      <strong>
                        #{String(entry.snippetId ?? 0)} · {String(entry.action ?? "update")}
                      </strong>
                      <small>
                        {String(entry.changedAt ?? "")} · {String(entry.changedByName ?? "System")}
                      </small>
                    </div>
                  ))}
                  {quickCodeHistory.length === 0 ? <p className="muted">No history rows yet.</p> : null}
                </div>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-seo" ? (
          <>
            {quickSeoSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane"><strong>Scanned</strong><p>{String(quickSeoSummary.scannedItems ?? 0)}</p></div>
                <div className="plugin-pane"><strong>Missing Meta</strong><p>{String(quickSeoSummary.missingMetaDescription ?? 0)}</p></div>
                <div className="plugin-pane"><strong>Short Titles</strong><p>{String(quickSeoSummary.shortTitle ?? 0)}</p></div>
                <div className="plugin-pane"><strong>Long Titles</strong><p>{String(quickSeoSummary.longTitle ?? 0)}</p></div>
                <div className="plugin-pane"><strong>Missing Alt</strong><p>{String(quickSeoSummary.missingAltOnRecentImages ?? 0)}</p></div>
                <div className="plugin-pane"><strong>Redirects</strong><p>{String(quickSeoSummary.redirectCount ?? 0)}</p></div>
                <div className="plugin-pane"><strong>Broken Links</strong><p>{String(quickSeoSummary.brokenLinkCount ?? 0)}</p></div>
                <div className="plugin-pane"><strong>Term Rows</strong><p>{String(quickSeoSummary.termRows ?? 0)}</p></div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Content Rows</strong>
                <select value={quickSeoFilterType} onChange={(event) => setQuickSeoFilterType(event.target.value)}>
                  <option value="all">All content</option>
                  <option value="post">Posts</option>
                  <option value="page">Pages</option>
                  <option value="product">Products</option>
                </select>
                <div className="stack-list">
                  {(quickSeoContentRows.length > 0 ? quickSeoContentRows : quickSeoContentItems)
                    .filter((item) => quickSeoFilterType === "all" || String(item.postType ?? "") === quickSeoFilterType)
                    .map((item) => (
                      <button
                        type="button"
                        className="stack-item"
                        key={`seo-content-${String(item.postId)}-${String(item.postType ?? "")}`}
                        onClick={() => {
                          setQuickSeoPostId(String(item.postId ?? ""));
                          setQuickSeoMetaDescriptionInput(String(item.metaDescription ?? ""));
                          setQuickSeoCanonicalInput(String(item.canonicalUrl ?? ""));
                          setQuickSeoFocusKeywordInput(String(item.focusKeyword ?? ""));
                          setQuickSeoSecondaryKeywordInput(String(item.secondaryKeyword ?? ""));
                          setQuickSeoTitleInput(String(item.seoTitle ?? ""));
                          setQuickSeoOgTitleInput(String(item.ogTitle ?? ""));
                          setQuickSeoOgDescriptionInput(String(item.ogDescription ?? ""));
                          setQuickSeoOgTypeInput(String(item.ogType ?? ""));
                          setQuickSeoOgImageInput(String(item.ogImage ?? ""));
                          setQuickSeoTwitterTitleInput(String(item.twitterTitle ?? ""));
                          setQuickSeoTwitterDescriptionInput(String(item.twitterDescription ?? ""));
                          setQuickSeoTwitterImageInput(String(item.twitterImage ?? ""));
                          setQuickSeoSchemaTypeInput(String(item.schemaType ?? "WebPage"));
                          setQuickSeoLongtailKeywordInput(String(item.longtailKeyword ?? ""));
                          setQuickSeoRobotsRuleInput(String(item.robots ?? "index, follow"));
                          setQuickSeoSitemapInput(String(item.sitemap ?? "yes"));
                          setQuickSeoNoindexInput(String(item.robots ?? "").includes("noindex"));
                        }}
                      >
                        <strong>{String(item.title ?? "(Untitled)")}</strong>
                        <small>#{String(item.postId)} · {String(item.postType ?? "content")} · {String(item.status ?? "status")}</small>
                      </button>
                    ))}
                  {(quickSeoContentRows.length > 0 ? quickSeoContentRows : quickSeoContentItems).length === 0 ? (
                    <p className="muted">No SEO content rows.</p>
                  ) : null}
                </div>
              </div>

              <div className="plugin-pane">
                <strong>Save SEO Metadata</strong>
                <input type="number" min={1} placeholder="Post / Page / Product ID" value={quickSeoPostId} onChange={(event) => setQuickSeoPostId(event.target.value)} />
                <input type="number" min={60} max={300} placeholder="Meta generator max length" value={quickSeoMaxLength} onChange={(event) => setQuickSeoMaxLength(event.target.value)} />
                <button type="button" disabled={isLoading || !quickSeoPostId} onClick={() => void onRunActiveModuleAction("generate-meta-description", { postId: Number(quickSeoPostId), maxLength: Number(quickSeoMaxLength || "155") })}>{actionButtonLabel("quick-seo", "generate-meta-description", "Generate Description", "Generating...")}</button>
                {quickSeoGeneratedDescription ? <small>{quickSeoGeneratedDescription}</small> : null}
                <textarea rows={3} placeholder="Meta description" value={quickSeoMetaDescriptionInput} onChange={(event) => setQuickSeoMetaDescriptionInput(event.target.value)} />
                <input type="url" placeholder="Canonical URL" value={quickSeoCanonicalInput} onChange={(event) => setQuickSeoCanonicalInput(event.target.value)} />
                <input type="text" placeholder="Focus keyword" value={quickSeoFocusKeywordInput} onChange={(event) => setQuickSeoFocusKeywordInput(event.target.value)} />
                <input type="text" placeholder="Secondary keyword" value={quickSeoSecondaryKeywordInput} onChange={(event) => setQuickSeoSecondaryKeywordInput(event.target.value)} />
                <input type="text" placeholder="SEO title" value={quickSeoTitleInput} onChange={(event) => setQuickSeoTitleInput(event.target.value)} />
                <input type="text" placeholder="OG title" value={quickSeoOgTitleInput} onChange={(event) => setQuickSeoOgTitleInput(event.target.value)} />
                <input type="text" placeholder="OG description" value={quickSeoOgDescriptionInput} onChange={(event) => setQuickSeoOgDescriptionInput(event.target.value)} />
                <input type="text" placeholder="OG type" value={quickSeoOgTypeInput} onChange={(event) => setQuickSeoOgTypeInput(event.target.value)} />
                <input type="url" placeholder="OG image URL" value={quickSeoOgImageInput} onChange={(event) => setQuickSeoOgImageInput(event.target.value)} />
                <input type="text" placeholder="Twitter title" value={quickSeoTwitterTitleInput} onChange={(event) => setQuickSeoTwitterTitleInput(event.target.value)} />
                <input type="text" placeholder="Twitter description" value={quickSeoTwitterDescriptionInput} onChange={(event) => setQuickSeoTwitterDescriptionInput(event.target.value)} />
                <input type="url" placeholder="Twitter image URL" value={quickSeoTwitterImageInput} onChange={(event) => setQuickSeoTwitterImageInput(event.target.value)} />
                <select value={quickSeoSchemaTypeInput} onChange={(event) => setQuickSeoSchemaTypeInput(event.target.value)}>
                  {quickSeoSchemaTypes.map((type) => <option key={`seo-schema-${type}`} value={type}>{type}</option>)}
                </select>
                <input type="text" placeholder="Longtail keyword" value={quickSeoLongtailKeywordInput} onChange={(event) => setQuickSeoLongtailKeywordInput(event.target.value)} />
                <select value={quickSeoRobotsRuleInput} onChange={(event) => setQuickSeoRobotsRuleInput(event.target.value)}>
                  <option value="index, follow">index, follow</option>
                  <option value="noindex, follow">noindex, follow</option>
                  <option value="index, nofollow">index, nofollow</option>
                  <option value="noindex, nofollow">noindex, nofollow</option>
                </select>
                <select value={quickSeoSitemapInput} onChange={(event) => setQuickSeoSitemapInput(event.target.value)}>
                  <option value="yes">Include in sitemap</option>
                  <option value="no">Exclude from sitemap</option>
                </select>
                <label><input type="checkbox" checked={quickSeoNoindexInput} onChange={(event) => { setQuickSeoNoindexInput(event.target.checked); setQuickSeoRobotsRuleInput(event.target.checked ? "noindex, follow" : "index, follow"); }} /> Noindex</label>
                <button
                  type="button"
                  disabled={isLoading || !quickSeoPostId}
                  onClick={() =>
                    void onRunActiveModuleAction("save-meta", {
                      postId: Number(quickSeoPostId),
                      metaDescription: quickSeoMetaDescriptionInput,
                      canonicalUrl: quickSeoCanonicalInput,
                      focusKeyword: quickSeoFocusKeywordInput,
                      secondaryKeyword: quickSeoSecondaryKeywordInput,
                      seoTitle: quickSeoTitleInput,
                      ogTitle: quickSeoOgTitleInput,
                      ogDescription: quickSeoOgDescriptionInput,
                      ogType: quickSeoOgTypeInput,
                      ogImage: quickSeoOgImageInput,
                      twitterTitle: quickSeoTwitterTitleInput,
                      twitterDescription: quickSeoTwitterDescriptionInput,
                      twitterImage: quickSeoTwitterImageInput,
                      schemaType: quickSeoSchemaTypeInput,
                      longtailKeyword: quickSeoLongtailKeywordInput,
                      robots: quickSeoRobotsRuleInput,
                      sitemap: quickSeoSitemapInput,
                      noindex: quickSeoNoindexInput
                    })
                  }
                >
                  {actionButtonLabel("quick-seo", "save-meta", "Save Metadata", "Saving...")}
                </button>
                <button
                  type="button"
                  disabled={isLoading || !quickSeoPostId}
                  onClick={() =>
                    void onRunActiveModuleAction("save-bulk", {
                      rows: [
                        {
                          targetType: "post",
                          id: Number(quickSeoPostId),
                          fields: {
                            focusKeyword: quickSeoFocusKeywordInput,
                            secondaryKeyword: quickSeoSecondaryKeywordInput,
                            seoTitle: quickSeoTitleInput,
                            metaDescription: quickSeoMetaDescriptionInput,
                            ogTitle: quickSeoOgTitleInput,
                            ogDescription: quickSeoOgDescriptionInput,
                            ogType: quickSeoOgTypeInput,
                            ogImage: quickSeoOgImageInput,
                            twitterTitle: quickSeoTwitterTitleInput,
                            twitterDescription: quickSeoTwitterDescriptionInput,
                            twitterImage: quickSeoTwitterImageInput,
                            schemaType: quickSeoSchemaTypeInput,
                            longtailKeyword: quickSeoLongtailKeywordInput,
                            robots: quickSeoRobotsRuleInput,
                            sitemap: quickSeoSitemapInput,
                            canonicalUrl: quickSeoCanonicalInput
                          }
                        }
                      ]
                    })
                  }
                >
                  {actionButtonLabel("quick-seo", "save-bulk", "Save Via Bulk Engine", "Saving...")}
                </button>
              </div>
            </div>

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Schema + Canonical</strong>
                <select value={quickSeoSchemaEditorType} onChange={(event) => { const nextType = event.target.value; setQuickSeoSchemaEditorType(nextType); const templates = quickSeoSchema && typeof quickSeoSchema.templates === "object" && quickSeoSchema.templates ? (quickSeoSchema.templates as Record<string, unknown>) : null; if (templates && typeof templates[nextType] === "string") { setQuickSeoSchemaEditorJson(String(templates[nextType])); } }}>
                  {quickSeoSchemaTypes.map((type) => <option key={`schema-editor-${type}`} value={type}>{type}</option>)}
                </select>
                <div className="importer-step-actions">
                  <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("load-schema-template", { schemaType: quickSeoSchemaEditorType })}>{actionButtonLabel("quick-seo", "load-schema-template", "Load Schema", "Loading...")}</button>
                  <button type="button" disabled={isLoading || !quickSeoSchemaEditorJson.trim()} onClick={() => void onRunActiveModuleAction("save-schema-template", { schemaType: quickSeoSchemaEditorType, schemaTemplate: quickSeoSchemaEditorJson })}>{actionButtonLabel("quick-seo", "save-schema-template", "Save Schema", "Saving...")}</button>
                </div>
                <textarea rows={8} placeholder="Schema JSON template" value={quickSeoSchemaEditorJson} onChange={(event) => setQuickSeoSchemaEditorJson(event.target.value)} />
                <select value={quickSeoCanonicalMode} onChange={(event) => setQuickSeoCanonicalMode(event.target.value)}>
                  <option value="default">Canonical: default permalink</option>
                  <option value="clean">Canonical: strip query params</option>
                  <option value="custom">Canonical: per-post custom field</option>
                </select>
                <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("save-canonical-mode", { canonicalMode: quickSeoCanonicalMode })}>{actionButtonLabel("quick-seo", "save-canonical-mode", "Save Canonical Mode", "Saving...")}</button>
                {quickSeoCanonical ? <small>Current mode: {String(quickSeoCanonical.mode ?? quickSeoCanonicalMode)}</small> : null}
              </div>

              <div className="plugin-pane">
                <strong>SEO Recommendations</strong>
                <div className="stack-list">
                  {quickSeoRecommendations.map((item, index) => (
                    <div className="stack-item" key={`${String(item.postId)}-${String(item.issue)}-${index}`}>
                      <strong>{String(item.title ?? "(Untitled)")}</strong>
                      <small>#{String(item.postId)} · {String(item.postType ?? "content")} · {String(item.issue ?? "issue").replace(/_/g, " ")}</small>
                    </div>
                  ))}
                  {quickSeoRecommendations.length === 0 ? <p className="muted">No SEO recommendations currently.</p> : null}
                </div>
                <strong>Term Rows</strong>
                <div className="stack-list">
                  {quickSeoTermRows.map((row, index) => (
                    <div className="stack-item" key={`seo-term-${String(row.termId ?? "row")}-${index}`}>
                      <strong>{String(row.name ?? "")}</strong>
                      <small>{String(row.taxonomyLabel ?? row.taxonomy ?? "")} · #{String(row.termId ?? "")}</small>
                    </div>
                  ))}
                  {quickSeoTermRows.length === 0 ? <p className="muted">No term rows loaded.</p> : null}
                </div>
              </div>
            </div>

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Broken Links + Redirects</strong>
                <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("run-link-scan")}>{actionButtonLabel("quick-seo", "run-link-scan", "Scan Broken Links", "Scanning...")}</button>
                <input type="text" placeholder="Redirect from path (/old-url)" value={quickSeoRedirectFrom} onChange={(event) => setQuickSeoRedirectFrom(event.target.value)} />
                <input type="text" placeholder="Redirect to URL or path" value={quickSeoRedirectTo} onChange={(event) => setQuickSeoRedirectTo(event.target.value)} />
                <div className="importer-step-actions">
                  <button type="button" disabled={isLoading || !quickSeoRedirectFrom.trim() || !quickSeoRedirectTo.trim()} onClick={() => void onRunActiveModuleAction("add-redirect", { from: quickSeoRedirectFrom, to: quickSeoRedirectTo })}>{actionButtonLabel("quick-seo", "add-redirect", "Add Redirect", "Adding...")}</button>
                  <button type="button" disabled={isLoading || !quickSeoRedirectFrom.trim()} onClick={() => void onRunActiveModuleAction("remove-redirect", { from: quickSeoRedirectFrom })}>{actionButtonLabel("quick-seo", "remove-redirect", "Remove Redirect", "Removing...")}</button>
                </div>
                <div className="stack-list">
                  {quickSeoBrokenLinks.map((row, index) => <div className="stack-item" key={`broken-${index}`}><strong>{String(row.path ?? "")}</strong><small>{String(row.sourceUrl ?? "")}</small></div>)}
                  {quickSeoBrokenLinks.length === 0 ? <p className="muted">No broken links from latest scan.</p> : null}
                </div>
                <div className="stack-list">
                  {quickSeoRedirects.map((row, index) => <div className="stack-item" key={`redirect-${index}`}><strong>{String(row.from ?? "")}</strong><small>{String(row.to ?? "")}</small></div>)}
                  {quickSeoRedirects.length === 0 ? <p className="muted">No redirects configured.</p> : null}
                </div>
              </div>

              <div className="plugin-pane">
                <strong>robots.txt + sitemap.xml</strong>
                <textarea rows={8} placeholder="robots.txt content" value={quickSeoRobotsContent} onChange={(event) => setQuickSeoRobotsContent(event.target.value)} />
                <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("save-robots", { content: quickSeoRobotsContent })}>{actionButtonLabel("quick-seo", "save-robots", "Save robots.txt", "Saving...")}</button>
                <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("generate-sitemap")}>{actionButtonLabel("quick-seo", "generate-sitemap", "Generate sitemap.xml", "Generating...")}</button>
                {quickSeoRobots ? <small>Robots writable: {quickSeoRobots.writable ? "yes" : "no"}</small> : null}
                {quickSeoSitemap ? <small>Sitemap: {quickSeoSitemap.exists ? "exists" : "missing"} · size {String(quickSeoSitemap.sizeBytes ?? 0)} bytes</small> : null}
              </div>
            </div>

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Export CSV</strong>
                <select value={quickSeoExportEntity} onChange={(event) => setQuickSeoExportEntity(event.target.value)}>
                  <option value="content">content</option>
                  <option value="content-rows">content-rows</option>
                  <option value="terms">terms</option>
                  <option value="recommendations">recommendations</option>
                  <option value="redirects">redirects</option>
                  <option value="broken-links">broken-links</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("export-csv", { entity: quickSeoExportEntity });
                      if (!result) return;
                      await saveCsvFromModuleResult(result, `quick-seo-${quickSeoExportEntity}.csv`);
                    })();
                  }}
                >
                  Export
                </button>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-audit" ? (
          <>
            {quickAuditSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Risk Score</strong>
                  <p>{String(quickAuditSummary.riskScore ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Core Update</strong>
                  <p>{quickAuditSummary.coreUpdateAvailable ? "Yes" : "No"}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Plugin Updates</strong>
                  <p>{String(quickAuditSummary.pluginUpdates ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Theme Updates</strong>
                  <p>{String(quickAuditSummary.themeUpdates ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Active Plugins</strong>
                  <p>{String(quickAuditSummary.activePlugins ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Pages Scanned</strong>
                  <p>{String(quickAuditSummary.scanPagesScanned ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Scan Issues</strong>
                  <p>{String(quickAuditSummary.scanIssuesFound ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Scan Mode</strong>
                  <p>{String(quickAuditSummary.scanMode ?? quickAuditScanMode)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Scan Controls</strong>
                <input
                  type="number"
                  min={1}
                  max={200}
                  placeholder="Max pages"
                  value={quickAuditMaxPages}
                  onChange={(event) => setQuickAuditMaxPages(event.target.value)}
                />
                <input
                  type="number"
                  min={0}
                  max={8}
                  placeholder="Max depth"
                  value={quickAuditMaxDepth}
                  onChange={(event) => setQuickAuditMaxDepth(event.target.value)}
                />
                <select value={quickAuditScanMode} onChange={(event) => setQuickAuditScanMode(event.target.value)}>
                  <option value="crawl">Crawl mode (live site)</option>
                  <option value="content">Content mode (published content)</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("run-scan", {
                      maxPages: Number(quickAuditMaxPages || "40"),
                      maxDepth: Number(quickAuditMaxDepth || "3"),
                      scanMode: quickAuditScanMode
                    })
                  }
                >
                  Run Audit Scan
                </button>
                <small>WP {String(quickAuditSummary?.wordpressVersion ?? "n/a")} · PHP {String(quickAuditSummary?.phpVersion ?? "n/a")}</small>
                {quickAuditScanSettings ? (
                  <small>
                    Active scan profile: {String(quickAuditScanSettings.maxPages ?? 40)} pages · depth {String(quickAuditScanSettings.maxDepth ?? 3)}
                  </small>
                ) : null}
                {quickAuditScanSummary ? (
                  <small>
                    Avg words: {String(quickAuditScanSummary.averageWordCount ?? 0)} · depth reached {String(quickAuditScanSummary.maxDepthReached ?? 0)}
                  </small>
                ) : null}
                {quickAuditCrawl && typeof quickAuditCrawl.site === "string" ? (
                  <small>Crawl site: {quickAuditCrawl.site}</small>
                ) : null}
              </div>
              <div className="plugin-pane">
                <strong>Findings</strong>
                <div className="stack-list">
                  {quickAuditFindings.map((finding, index) => (
                    <div className="stack-item" key={`${String(finding.code)}-${index}`}>
                      <strong>{String(finding.severity ?? "info").toUpperCase()}</strong>
                      <small>{String(finding.message ?? "No details")}</small>
                    </div>
                  ))}
                  {quickAuditFindings.length === 0 ? <p className="muted">No findings. Audit is clean.</p> : null}
                </div>
              </div>
            </div>

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Top Crawl Issues</strong>
                <div className="stack-list">
                  {quickAuditTopIssues.map((issue, index) => (
                    <div className="stack-item" key={`audit-issue-${index}`}>
                      <strong>{String(issue.code ?? "issue").replace(/_/g, " ")}</strong>
                      <small>
                        count {String(issue.count ?? 0)} · {String(issue.severity ?? "low")} · {String(issue.sample ?? "")}
                      </small>
                    </div>
                  ))}
                  {quickAuditTopIssues.length === 0 ? <p className="muted">No crawl issues yet.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Scanned Pages</strong>
                <div className="stack-list">
                  {quickAuditPages.map((page, index) => (
                    <div className="stack-item" key={`audit-page-${index}`}>
                      <strong>{String(page.url ?? "page")}</strong>
                      <small>
                        post #{String(page.postId ?? 0)} · words {String(page.wordCount ?? 0)} · issues{" "}
                        {Array.isArray(page.issues) ? String((page.issues as unknown[]).length) : 0}
                      </small>
                    </div>
                  ))}
                  {quickAuditPages.length === 0 ? <p className="muted">No page-level scan data yet.</p> : null}
                </div>
              </div>
            </div>

            {quickAuditCrawl ? (
              <div className="importer-controls">
                <div className="plugin-pane">
                  <strong>Crawl Summary</strong>
                  <small>Pages crawled: {String((quickAuditCrawl.summary as Record<string, unknown> | undefined)?.pages_crawled ?? 0)}</small>
                  <small>Pages with issues: {String((quickAuditCrawl.summary as Record<string, unknown> | undefined)?.pages_with_issues ?? 0)}</small>
                  <small>Non-200 pages: {String((quickAuditCrawl.summary as Record<string, unknown> | undefined)?.non_200_pages ?? 0)}</small>
                  <small>Avg words: {String((quickAuditCrawl.summary as Record<string, unknown> | undefined)?.avg_word_count ?? 0)}</small>
                  <small>Max depth: {String((quickAuditCrawl.summary as Record<string, unknown> | undefined)?.max_depth ?? 0)}</small>
                </div>
                <div className="plugin-pane">
                  <strong>Crawl Pages</strong>
                  <div className="stack-list">
                    {Array.isArray(quickAuditCrawl.pages)
                      ? (quickAuditCrawl.pages as Array<Record<string, unknown>>).map((page, index) => (
                          <div className="stack-item" key={`audit-crawl-page-${index}`}>
                            <strong>{String(page.url ?? "page")}</strong>
                            <small>
                              status {String(page.status ?? "n/a")} · depth {String(page.depth ?? 0)} · words{" "}
                              {String(((page.content as Record<string, unknown> | undefined)?.word_count ?? 0) as number)} · ms{" "}
                              {String(page.performance_ms ?? 0)}
                            </small>
                          </div>
                        ))
                      : null}
                    {!Array.isArray(quickAuditCrawl.pages) || (quickAuditCrawl.pages as Array<unknown>).length === 0 ? (
                      <p className="muted">No crawl page records yet.</p>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Integrations</strong>
                <div className="importer-step-actions">
                  <label>
                    <input type="checkbox" checked={quickAuditIntegrationSeo} onChange={(event) => setQuickAuditIntegrationSeo(event.target.checked)} /> Quick SEO
                  </label>
                  <label>
                    <input type="checkbox" checked={quickAuditIntegrationCode} onChange={(event) => setQuickAuditIntegrationCode(event.target.checked)} /> Quick Code
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickAuditIntegrationTraffic}
                      onChange={(event) => setQuickAuditIntegrationTraffic(event.target.checked)}
                    />{" "}
                    Quick Traffic
                  </label>
                  <label>
                    <input type="checkbox" checked={quickAuditIntegrationSite} onChange={(event) => setQuickAuditIntegrationSite(event.target.checked)} /> Quick Site
                  </label>
                </div>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-integrations", {
                      quickSeo: quickAuditIntegrationSeo,
                      quickCode: quickAuditIntegrationCode,
                      quickTraffic: quickAuditIntegrationTraffic,
                      quickSite: quickAuditIntegrationSite
                    })
                  }
                >
                  {actionButtonLabel("quick-audit", "save-integrations", "Save Integrations", "Saving...")}
                </button>
                {quickAuditIntegrations ? (
                  <small>
                    Saved: SEO {Number(quickAuditIntegrations.quick_seo ?? 0) ? "on" : "off"} · Code {Number(quickAuditIntegrations.quick_code ?? 0) ? "on" : "off"} ·
                    Traffic {Number(quickAuditIntegrations.quick_traffic ?? 0) ? "on" : "off"} · Site {Number(quickAuditIntegrations.quick_site ?? 0) ? "on" : "off"}
                  </small>
                ) : null}
              </div>

              <div className="plugin-pane">
                <strong>Export CSV</strong>
                <select value={quickAuditExportEntity} onChange={(event) => setQuickAuditExportEntity(event.target.value)}>
                  <option value="findings">findings</option>
                  <option value="top-issues">top-issues</option>
                  <option value="pages">pages</option>
                  <option value="crawl-pages">crawl-pages</option>
                  <option value="crawl-issues">crawl-issues</option>
                  <option value="summary">summary</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("export-csv", { entity: quickAuditExportEntity });
                      if (!result) {
                        return;
                      }

                      await saveCsvFromModuleResult(result, `quick-audit-${quickAuditExportEntity}.csv`);
                    })();
                  }}
                >
                  {actionButtonLabel("quick-audit", "export-csv", "Export", "Exporting...")}
                </button>
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-mail" ? (
          <>
            {quickMailSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Admin Email</strong>
                  <p>{String(quickMailSummary.adminEmail ?? "n/a")}</p>
                </div>
                <div className="plugin-pane">
                  <strong>SMTP Plugin</strong>
                  <p>{quickMailSummary.hasSmtpPlugin ? "Detected" : "Not detected"}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Last Test</strong>
                  <p>{String(quickMailSummary.lastTestStatus ?? "never")}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Provider</strong>
                  <p>{String(quickMailSummary.provider ?? "wp_mail")}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Queue</strong>
                  <p>{String(quickMailSummary.queueCount ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Templates</strong>
                  <p>{String(quickMailSummary.templateCount ?? 0)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Mail Settings</strong>
                <select value={quickMailDeliveryMode} onChange={(event) => setQuickMailDeliveryMode(event.target.value)}>
                  <option value="default">default</option>
                  <option value="smtp">smtp</option>
                  <option value="api">api</option>
                </select>
                <select value={quickMailProvider} onChange={(event) => setQuickMailProvider(event.target.value)}>
                  <option value="wp_mail">wp_mail</option>
                  <option value="sendgrid">sendgrid</option>
                  <option value="mailgun">mailgun</option>
                  <option value="postmark">postmark</option>
                  <option value="ses">ses</option>
                  <option value="webhook">webhook</option>
                  <option value="smtp">smtp</option>
                </select>
                <input
                  type="text"
                  placeholder="From name"
                  value={quickMailFromName}
                  onChange={(event) => setQuickMailFromName(event.target.value)}
                />
                <input
                  type="email"
                  placeholder="From email"
                  value={quickMailFromEmail}
                  onChange={(event) => setQuickMailFromEmail(event.target.value)}
                />
                <input
                  type="email"
                  placeholder="Reply-To"
                  value={quickMailReplyTo}
                  onChange={(event) => setQuickMailReplyTo(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="SMTP host"
                  value={quickMailSmtpHost}
                  onChange={(event) => setQuickMailSmtpHost(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="SMTP port"
                  value={quickMailSmtpPort}
                  onChange={(event) => setQuickMailSmtpPort(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="SMTP user"
                  value={quickMailSmtpUser}
                  onChange={(event) => setQuickMailSmtpUser(event.target.value)}
                />
                <select value={quickMailSmtpEncryption} onChange={(event) => setQuickMailSmtpEncryption(event.target.value)}>
                  <option value="none">none</option>
                  <option value="tls">tls</option>
                  <option value="ssl">ssl</option>
                </select>
                <input
                  type="password"
                  placeholder="SMTP password"
                  value={quickMailSmtpPass}
                  onChange={(event) => setQuickMailSmtpPass(event.target.value)}
                />
                <input
                  type="password"
                  placeholder="Provider API key"
                  value={quickMailApiKey}
                  onChange={(event) => setQuickMailApiKey(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  value={quickMailQueueBatchSize}
                  onChange={(event) => setQuickMailQueueBatchSize(event.target.value)}
                  placeholder="Queue batch size"
                />
                <input
                  type="number"
                  min={1}
                  value={quickMailLogRetentionDays}
                  onChange={(event) => setQuickMailLogRetentionDays(event.target.value)}
                  placeholder="Log retention days"
                />
                <label>
                  <input
                    type="checkbox"
                    checked={quickMailQueueEnabled}
                    onChange={(event) => setQuickMailQueueEnabled(event.target.checked)}
                  />
                  Queue enabled
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickMailFallbackToWpMail}
                    onChange={(event) => setQuickMailFallbackToWpMail(event.target.checked)}
                  />
                  Fallback to wp_mail
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={quickMailLogBodies}
                    onChange={(event) => setQuickMailLogBodies(event.target.checked)}
                  />
                  Log bodies
                </label>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      deliveryMode: quickMailDeliveryMode,
                      provider: quickMailProvider,
                      fromName: quickMailFromName,
                      fromEmail: quickMailFromEmail,
                      replyTo: quickMailReplyTo,
                      smtpHost: quickMailSmtpHost,
                      smtpPort: quickMailSmtpPort,
                      smtpUser: quickMailSmtpUser,
                      smtpEncryption: quickMailSmtpEncryption,
                      smtpPass: quickMailSmtpPass,
                      apiKey: quickMailApiKey,
                      queueEnabled: quickMailQueueEnabled,
                      queueBatchSize: Number(quickMailQueueBatchSize || "20"),
                      fallbackToWpMail: quickMailFallbackToWpMail,
                      logBodies: quickMailLogBodies,
                      logRetentionDays: Number(quickMailLogRetentionDays || "14")
                    })
                  }
                >
                  {actionButtonLabel("quick-mail", "save-settings", "Save Settings", "Saving...")}
                </button>
                <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("test-provider")}>
                  {actionButtonLabel("quick-mail", "test-provider", "Test Provider Config", "Testing...")}
                </button>
              </div>
              <div className="plugin-pane">
                <strong>Send Test Email</strong>
                <input
                  type="email"
                  placeholder="Recipient email"
                  value={quickMailTo}
                  onChange={(event) => setQuickMailTo(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Subject"
                  value={quickMailSubject}
                  onChange={(event) => setQuickMailSubject(event.target.value)}
                />
                <textarea
                  placeholder="Message"
                  rows={5}
                  value={quickMailMessage}
                  onChange={(event) => setQuickMailMessage(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Template ID (optional)"
                  value={quickMailTemplateId}
                  onChange={(event) => setQuickMailTemplateId(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickMailTo.trim() || !quickMailMessage.trim()}
                  onClick={() =>
                    void onRunActiveModuleAction("send-test-email", {
                      to: quickMailTo,
                      subject: quickMailSubject,
                      message: quickMailMessage,
                      templateId: quickMailTemplateId ? Number(quickMailTemplateId) : undefined
                    })
                  }
                >
                  {actionButtonLabel("quick-mail", "send-test-email", "Send Test", "Sending...")}
                </button>
                <div className="importer-step-actions">
                  <button
                    type="button"
                    disabled={isLoading || !quickMailTo.trim() || !quickMailSubject.trim() || !quickMailMessage.trim()}
                    onClick={() =>
                      void onRunActiveModuleAction("queue-email", {
                        to: quickMailTo,
                        subject: quickMailSubject,
                        message: quickMailMessage,
                        templateId: quickMailTemplateId ? Number(quickMailTemplateId) : undefined
                      })
                    }
                  >
                    {actionButtonLabel("quick-mail", "queue-email", "Queue", "Queueing...")}
                  </button>
                  <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("run-queue")}>
                    {actionButtonLabel("quick-mail", "run-queue", "Run Queue", "Running...")}
                  </button>
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Last Delivery</strong>
                {quickMailLastTest ? (
                  <div className="stack-list">
                    <div className="stack-item">
                      <span>To</span>
                      <span>{String(quickMailLastTest.to ?? "n/a")}</span>
                    </div>
                    <div className="stack-item">
                      <span>Subject</span>
                      <span>{String(quickMailLastTest.subject ?? "n/a")}</span>
                    </div>
                    <div className="stack-item">
                      <span>Status</span>
                      <span>{String(quickMailLastTest.status ?? "n/a")}</span>
                    </div>
                    <div className="stack-item">
                      <span>Time</span>
                      <span>{String(quickMailLastTest.timestamp ?? "n/a")}</span>
                    </div>
                  </div>
                ) : (
                  <p className="muted">No test email has been sent yet.</p>
                )}
              </div>
              <div className="plugin-pane">
                <strong>Template Editor</strong>
                <input
                  type="number"
                  min={1}
                  placeholder="Template ID (for update/delete/duplicate)"
                  value={quickMailTemplateId}
                  onChange={(event) => setQuickMailTemplateId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Template name"
                  value={quickMailTemplateName}
                  onChange={(event) => setQuickMailTemplateName(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Template slug"
                  value={quickMailTemplateSlug}
                  onChange={(event) => setQuickMailTemplateSlug(event.target.value)}
                />
                <select value={quickMailTemplateStatus} onChange={(event) => setQuickMailTemplateStatus(event.target.value)}>
                  <option value="draft">draft</option>
                  <option value="publish">publish</option>
                </select>
                <input
                  type="text"
                  placeholder="Template subject"
                  value={quickMailTemplateSubject}
                  onChange={(event) => setQuickMailTemplateSubject(event.target.value)}
                />
                <textarea
                  rows={4}
                  placeholder="Template HTML"
                  value={quickMailTemplateHtml}
                  onChange={(event) => setQuickMailTemplateHtml(event.target.value)}
                />
                <textarea
                  rows={3}
                  placeholder="Template text fallback"
                  value={quickMailTemplateText}
                  onChange={(event) => setQuickMailTemplateText(event.target.value)}
                />
                <select value={quickMailTemplateCategory} onChange={(event) => setQuickMailTemplateCategory(event.target.value)}>
                  <option value="transactional">transactional</option>
                  <option value="marketing">marketing</option>
                  <option value="system">system</option>
                </select>
                <input
                  type="text"
                  placeholder="Trigger event key"
                  value={quickMailTemplateTriggerEvent}
                  onChange={(event) => setQuickMailTemplateTriggerEvent(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Description"
                  value={quickMailTemplateDescription}
                  onChange={(event) => setQuickMailTemplateDescription(event.target.value)}
                />
                <div className="importer-step-actions">
                  <button
                    type="button"
                    disabled={isLoading || !quickMailTemplateName.trim() || !quickMailTemplateHtml.trim()}
                    onClick={() =>
                      void onRunActiveModuleAction("save-template", {
                        templateId: quickMailTemplateId ? Number(quickMailTemplateId) : undefined,
                        name: quickMailTemplateName,
                        slug: quickMailTemplateSlug || undefined,
                        status: quickMailTemplateStatus,
                        subject: quickMailTemplateSubject,
                        html: quickMailTemplateHtml,
                        text: quickMailTemplateText,
                        category: quickMailTemplateCategory,
                        triggerEvent: quickMailTemplateTriggerEvent,
                        description: quickMailTemplateDescription,
                        fromName: quickMailFromName,
                        fromEmail: quickMailFromEmail,
                        replyTo: quickMailReplyTo
                      })
                    }
                  >
                    Save Template
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickMailTemplateId}
                    onClick={() =>
                      void onRunActiveModuleAction("delete-template", {
                        templateId: Number(quickMailTemplateId)
                      })
                    }
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || !quickMailTemplateId}
                    onClick={() =>
                      void onRunActiveModuleAction("duplicate-template", {
                        templateId: Number(quickMailTemplateId)
                      })
                    }
                  >
                    Duplicate
                  </button>
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Mappings</strong>
                <select value={quickMailMappingEvent} onChange={(event) => setQuickMailMappingEvent(event.target.value)}>
                  {(quickMailSupportedEvents ? Object.keys(quickMailSupportedEvents) : ["custom_hook"]).map((eventKey) => (
                    <option key={eventKey} value={eventKey}>
                      {eventKey}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="Template ID"
                  value={quickMailMappingTemplateId}
                  onChange={(event) => setQuickMailMappingTemplateId(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Role condition (optional)"
                  value={quickMailMappingRole}
                  onChange={(event) => setQuickMailMappingRole(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Order status condition (optional)"
                  value={quickMailMappingOrderStatus}
                  onChange={(event) => setQuickMailMappingOrderStatus(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="User meta key condition (optional)"
                  value={quickMailMappingUserMeta}
                  onChange={(event) => setQuickMailMappingUserMeta(event.target.value)}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={quickMailMappingEnabled}
                    onChange={(event) => setQuickMailMappingEnabled(event.target.checked)}
                  />
                  Mapping enabled
                </label>
                <button
                  type="button"
                  disabled={isLoading || !quickMailMappingEvent}
                  onClick={() => {
                    const nextMappings: Record<string, unknown> = {
                      ...(quickMailMappings ?? {})
                    };
                    nextMappings[quickMailMappingEvent] = {
                      enabled: quickMailMappingEnabled,
                      templateId: Number(quickMailMappingTemplateId || "0"),
                      role: quickMailMappingRole,
                      orderStatus: quickMailMappingOrderStatus,
                      userMeta: quickMailMappingUserMeta
                    };
                    void onRunActiveModuleAction("save-mappings", { mappings: nextMappings });
                  }}
                >
                  {actionButtonLabel("quick-mail", "save-mappings", "Save Mapping", "Saving...")}
                </button>
              </div>
            </div>
            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Queue</strong>
                <div className="importer-step-actions">
                  <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("run-queue")}>
                    {actionButtonLabel("quick-mail", "run-queue", "Run Queue", "Running...")}
                  </button>
                  <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("clear-queue")}>
                    {actionButtonLabel("quick-mail", "clear-queue", "Clear Queue", "Clearing...")}
                  </button>
                </div>
                <div className="stack-list">
                  {quickMailQueue.map((item) => (
                    <div className="stack-item" key={String(item.id)}>
                      <strong>#{String(item.id)} · {String(item.status ?? "queued")}</strong>
                      <small>{String(item.to ?? "n/a")} · {String(item.subject ?? "no subject")}</small>
                    </div>
                  ))}
                  {quickMailQueue.length === 0 ? <p className="muted">Queue is empty.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Delivery Logs</strong>
                <select value={quickMailLogStatusFilter} onChange={(event) => setQuickMailLogStatusFilter(event.target.value)}>
                  <option value="">status: all</option>
                  <option value="sent">sent</option>
                  <option value="failed">failed</option>
                  <option value="pending">pending</option>
                </select>
                <select value={quickMailLogProviderFilter} onChange={(event) => setQuickMailLogProviderFilter(event.target.value)}>
                  <option value="">provider: all</option>
                  <option value="wp_mail">wp_mail</option>
                  <option value="sendgrid">sendgrid</option>
                  <option value="mailgun">mailgun</option>
                  <option value="postmark">postmark</option>
                  <option value="ses">ses</option>
                  <option value="webhook">webhook</option>
                  <option value="smtp">smtp</option>
                </select>
                <div className="importer-step-actions">
                  <button type="button" disabled={isLoading} onClick={() => void onRunActiveModuleAction("clear-logs")}>
                    {actionButtonLabel("quick-mail", "clear-logs", "Clear Logs", "Clearing...")}
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => {
                      void (async () => {
                        const result = await onRunActiveModuleAction("export-logs-csv", {
                          status: quickMailLogStatusFilter || undefined,
                          provider: quickMailLogProviderFilter || undefined
                        });
                        if (!result) {
                          return;
                        }
                        await saveCsvFromModuleResult(result, "quick-mail-logs.csv");
                      })();
                    }}
                  >
                    {actionButtonLabel("quick-mail", "export-logs-csv", "Export Logs CSV", "Exporting...")}
                  </button>
                </div>
                <div className="stack-list">
                  {quickMailLogs.map((item, index) => (
                    <div className="stack-item" key={`${String(item.queueId)}-${index}`}>
                      <strong>{String(item.status ?? "unknown").toUpperCase()}</strong>
                      <small>
                        {String(item.to ?? "n/a")} · {String(item.subject ?? "no subject")} ·{" "}
                        {String(item.provider ?? "wp_mail")}
                      </small>
                    </div>
                  ))}
                  {quickMailLogs.length === 0 ? <p className="muted">No delivery logs yet.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Templates Snapshot</strong>
                <div className="stack-list">
                  {quickMailTemplates.map((template) => (
                    <button
                      type="button"
                      className="stack-item"
                      key={String(template.id)}
                      onClick={() => {
                        if (typeof template.id === "number") {
                          setQuickMailTemplateId(String(template.id));
                        }
                        if (typeof template.name === "string") {
                          setQuickMailTemplateName(template.name);
                        }
                        if (typeof template.slug === "string") {
                          setQuickMailTemplateSlug(template.slug);
                        }
                        if (typeof template.status === "string") {
                          setQuickMailTemplateStatus(template.status);
                        }
                        if (typeof template.subject === "string") {
                          setQuickMailTemplateSubject(template.subject);
                        }
                        if (typeof template.html === "string") {
                          setQuickMailTemplateHtml(template.html);
                        }
                        if (typeof template.text === "string") {
                          setQuickMailTemplateText(template.text);
                        }
                        if (typeof template.category === "string") {
                          setQuickMailTemplateCategory(template.category);
                        }
                        if (typeof template.triggerEvent === "string") {
                          setQuickMailTemplateTriggerEvent(template.triggerEvent);
                        }
                        if (typeof template.description === "string") {
                          setQuickMailTemplateDescription(template.description);
                        }
                      }}
                    >
                      <strong>{String(template.name ?? "(Unnamed)")}</strong>
                      <small>
                        #{String(template.id ?? 0)} · {String(template.status ?? "draft")} ·{" "}
                        {String(template.triggerEvent ?? "custom_hook")}
                      </small>
                    </button>
                  ))}
                  {quickMailTemplates.length === 0 ? <p className="muted">No templates saved yet.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Settings Snapshot</strong>
                {quickMailSettings ? (
                  <>
                    <small>From: {String(quickMailSettings.fromName ?? "")} &lt;{String(quickMailSettings.fromEmail ?? "")}&gt;</small>
                    <small>Provider: {String(quickMailSettings.provider ?? "sendgrid")} ({String(quickMailSettings.deliveryMode ?? "default")})</small>
                    <small>SMTP: {String(quickMailSettings.smtpHost ?? "")}:{String(quickMailSettings.smtpPort ?? "")}</small>
                    <small>Queue: {quickMailSettings.queueEnabled ? "enabled" : "disabled"} (batch {String(quickMailSettings.queueBatchSize ?? 20)})</small>
                    <small>API key: {quickMailSettings.apiKeySet ? "set" : "not set"}</small>
                  </>
                ) : (
                  <p className="muted">No settings loaded.</p>
                )}
              </div>
            </div>
          </>
        ) : null}
        {activeModuleKey === "quick-traffic" ? (
          <>
            {quickTrafficSummary ? (
              <div className="plugin-surface-importer">
                <div className="plugin-pane">
                  <strong>Published Posts</strong>
                  <p>{String(quickTrafficSummary.publishedPosts ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Published Pages</strong>
                  <p>{String(quickTrafficSummary.publishedPages ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Published Products</strong>
                  <p>{String(quickTrafficSummary.publishedProducts ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Approved Comments</strong>
                  <p>{String(quickTrafficSummary.approvedComments ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Campaigns Tracked</strong>
                  <p>{String(quickTrafficSummary.campaignsTracked ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Range Views</strong>
                  <p>{String(quickTrafficSummary.rangeViews ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Range Uniques</strong>
                  <p>{String(quickTrafficSummary.rangeUniques ?? 0)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>Today Views</strong>
                  <p>{String(((quickTrafficDashboardSummary?.today as Record<string, unknown> | undefined)?.views ?? 0) as number)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>7d Views</strong>
                  <p>{String(((quickTrafficDashboardSummary?.["7d"] as Record<string, unknown> | undefined)?.views ?? 0) as number)}</p>
                </div>
                <div className="plugin-pane">
                  <strong>30d Views</strong>
                  <p>{String(((quickTrafficDashboardSummary?.["30d"] as Record<string, unknown> | undefined)?.views ?? 0) as number)}</p>
                </div>
              </div>
            ) : null}

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Generate UTM URL</strong>
                <input
                  type="url"
                  placeholder="Base URL"
                  value={quickTrafficBaseUrl}
                  onChange={(event) => setQuickTrafficBaseUrl(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="utm_source"
                  value={quickTrafficSource}
                  onChange={(event) => setQuickTrafficSource(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="utm_medium"
                  value={quickTrafficMedium}
                  onChange={(event) => setQuickTrafficMedium(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="utm_campaign"
                  value={quickTrafficCampaign}
                  onChange={(event) => setQuickTrafficCampaign(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="utm_content (optional)"
                  value={quickTrafficContent}
                  onChange={(event) => setQuickTrafficContent(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="utm_term (optional)"
                  value={quickTrafficTerm}
                  onChange={(event) => setQuickTrafficTerm(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || !quickTrafficBaseUrl.trim() || !quickTrafficSource || !quickTrafficMedium || !quickTrafficCampaign}
                  onClick={() =>
                    void onRunActiveModuleAction("generate-utm-url", {
                      baseUrl: quickTrafficBaseUrl,
                      source: quickTrafficSource,
                      medium: quickTrafficMedium,
                      campaign: quickTrafficCampaign,
                      content: quickTrafficContent,
                      term: quickTrafficTerm
                    })
                  }
                >
                  {actionButtonLabel("quick-traffic", "generate-utm-url", "Generate", "Generating...")}
                </button>
                {quickTrafficGeneratedUrl ? <small>{quickTrafficGeneratedUrl}</small> : null}
              </div>
              <div className="plugin-pane">
                <strong>Recent Campaign URLs</strong>
                <div className="stack-list">
                  {quickTrafficRecentCampaigns.map((campaign, index) => (
                    <div className="stack-item" key={`${String(campaign.timestamp)}-${index}`}>
                      <strong>{String(campaign.campaign ?? "campaign")}</strong>
                      <small>{String(campaign.url ?? "")}</small>
                    </div>
                  ))}
                  {quickTrafficRecentCampaigns.length === 0 ? <p className="muted">No campaigns tracked yet.</p> : null}
                </div>
              </div>
            </div>

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Traffic Report</strong>
                <select value={quickTrafficRange} onChange={(event) => setQuickTrafficRange(event.target.value)}>
                  <option value="today">today</option>
                  <option value="7d">7d</option>
                  <option value="30d">30d</option>
                  <option value="custom">custom</option>
                </select>
                <div className="importer-step-actions">
                  <input type="date" value={quickTrafficStartDate} onChange={(event) => setQuickTrafficStartDate(event.target.value)} />
                  <input type="date" value={quickTrafficEndDate} onChange={(event) => setQuickTrafficEndDate(event.target.value)} />
                </div>
                <div className="importer-step-actions">
                  <select value={quickTrafficPagePostType} onChange={(event) => setQuickTrafficPagePostType(event.target.value)}>
                    <option value="">all post types</option>
                    <option value="post">post</option>
                    <option value="page">page</option>
                    <option value="product">product</option>
                  </select>
                  <select value={quickTrafficPageSortBy} onChange={(event) => setQuickTrafficPageSortBy(event.target.value)}>
                    <option value="views">sort by views</option>
                    <option value="uniques">sort by uniques</option>
                  </select>
                  <select value={quickTrafficPageSortOrder} onChange={(event) => setQuickTrafficPageSortOrder(event.target.value)}>
                    <option value="desc">descending</option>
                    <option value="asc">ascending</option>
                  </select>
                </div>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("report-range", {
                      range: quickTrafficRange,
                      start: quickTrafficStartDate || undefined,
                      end: quickTrafficEndDate || undefined,
                      postType: quickTrafficPagePostType || undefined,
                      sortBy: quickTrafficPageSortBy,
                      sortOrder: quickTrafficPageSortOrder
                    })
                  }
                >
                  {actionButtonLabel("quick-traffic", "report-range", "Load Report", "Loading...")}
                </button>
                {quickTrafficRangePayload ? (
                  <small>
                    Active range: {String(quickTrafficRangePayload.start ?? "")} to {String(quickTrafficRangePayload.end ?? "")}
                  </small>
                ) : null}
                <div className="stack-list">
                  {quickTrafficSeries.slice(-12).map((point) => (
                    <div className="stack-item" key={String(point.day)}>
                      <strong>{String(point.day ?? "")}</strong>
                      <small>
                        views {String(point.views ?? 0)} · uniques {String(point.uniques ?? 0)}
                      </small>
                    </div>
                  ))}
                  {quickTrafficSeries.length === 0 ? <p className="muted">No report data loaded.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Top Pages</strong>
                <div className="stack-list">
                  {quickTrafficTopPages.map((page, index) => (
                    <div className="stack-item" key={`${String(page.urlPath)}-${index}`}>
                      <strong>{String(page.title ?? page.urlPath ?? "page")}</strong>
                      <small>
                        {String(page.urlPath ?? "")} · {String(page.postType ?? "content")} · views {String(page.views ?? 0)} · uniques{" "}
                        {String(page.uniques ?? 0)}
                      </small>
                    </div>
                  ))}
                  {quickTrafficTopPages.length === 0 ? <p className="muted">No page data in selected range.</p> : null}
                </div>
              </div>
              <div className="plugin-pane">
                <strong>Top Referrers</strong>
                <div className="stack-list">
                  {quickTrafficTopReferrers.map((referrer, index) => (
                    <div className="stack-item" key={`${String(referrer.domain)}-${index}`}>
                      <strong>{String(referrer.domain ?? "unknown")}</strong>
                      <small>
                        views {String(referrer.views ?? 0)} · uniques {String(referrer.uniques ?? 0)}
                      </small>
                    </div>
                  ))}
                  {quickTrafficTopReferrers.length === 0 ? <p className="muted">No referrer data in selected range.</p> : null}
                </div>
              </div>
            </div>

            <div className="importer-controls">
              <div className="plugin-pane">
                <strong>Tracking Settings</strong>
                <div className="importer-step-actions">
                  <label>
                    <input
                      type="checkbox"
                      checked={quickTrafficRespectDnt}
                      onChange={(event) => setQuickTrafficRespectDnt(event.target.checked)}
                    />{" "}
                    Respect DNT
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickTrafficBotFiltering}
                      onChange={(event) => setQuickTrafficBotFiltering(event.target.checked)}
                    />{" "}
                    Bot filtering
                  </label>
                </div>
                <input
                  type="number"
                  min={1}
                  placeholder="Events retention days"
                  value={quickTrafficEventsRetentionDays}
                  onChange={(event) => setQuickTrafficEventsRetentionDays(event.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Daily retention days"
                  value={quickTrafficDailyRetentionDays}
                  onChange={(event) => setQuickTrafficDailyRetentionDays(event.target.value)}
                />
                <textarea
                  rows={4}
                  placeholder="Excluded IPs (one per line)"
                  value={quickTrafficExcludedIps}
                  onChange={(event) => setQuickTrafficExcludedIps(event.target.value)}
                />
                <strong>Excluded Roles</strong>
                <div className="importer-step-actions">
                  {quickTrafficAvailableRoles.length > 0
                    ? quickTrafficAvailableRoles.map((role) => {
                        const roleKey = String(role.key ?? "");
                        const roleLabel = String(role.label ?? roleKey);
                        const checked = quickTrafficExcludedRoles.includes(roleKey);
                        return (
                          <label key={`qtrf-role-${roleKey}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(event) => {
                                if (event.target.checked) {
                                  setQuickTrafficExcludedRoles((current) => Array.from(new Set([...current, roleKey])));
                                } else {
                                  setQuickTrafficExcludedRoles((current) => current.filter((item) => item !== roleKey));
                                }
                              }}
                            />{" "}
                            {roleLabel}
                          </label>
                        );
                      })
                    : null}
                </div>
                {quickTrafficOwnerExcludeUrl ? <small>Owner exclude URL: {quickTrafficOwnerExcludeUrl}</small> : null}
                {quickTrafficLastAuditEvent ? (
                  <small>
                    Last audit event: {String(quickTrafficLastAuditEvent.stored_at ?? quickTrafficLastAuditEvent.storedAt ?? "n/a")}
                  </small>
                ) : null}
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-settings", {
                      respectDnt: quickTrafficRespectDnt,
                      botFiltering: quickTrafficBotFiltering,
                      eventsRetentionDays: quickTrafficEventsRetentionDays || undefined,
                      dailyRetentionDays: quickTrafficDailyRetentionDays || undefined,
                      excludedIps: quickTrafficExcludedIps,
                      excludedRoles: quickTrafficExcludedRoles
                    })
                  }
                >
                  {actionButtonLabel("quick-traffic", "save-settings", "Save Settings", "Saving...")}
                </button>
                {quickTrafficSettings ? (
                  <small>
                    Saved: {quickTrafficSettings.respect_dnt ? "DNT on" : "DNT off"} · retention{" "}
                    {String(quickTrafficSettings.events_retention_days ?? 30)}d/{String(quickTrafficSettings.daily_retention_days ?? 365)}d
                  </small>
                ) : null}
              </div>

              <div className="plugin-pane">
                <strong>Integrations</strong>
                <div className="importer-step-actions">
                  <label>
                    <input
                      type="checkbox"
                      checked={quickTrafficIntegrationSeo}
                      onChange={(event) => setQuickTrafficIntegrationSeo(event.target.checked)}
                    />{" "}
                    Quick SEO
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickTrafficIntegrationAudit}
                      onChange={(event) => setQuickTrafficIntegrationAudit(event.target.checked)}
                    />{" "}
                    Quick Audit
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickTrafficIntegrationCode}
                      onChange={(event) => setQuickTrafficIntegrationCode(event.target.checked)}
                    />{" "}
                    Quick Code
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={quickTrafficIntegrationSite}
                      onChange={(event) => setQuickTrafficIntegrationSite(event.target.checked)}
                    />{" "}
                    Quick Site
                  </label>
                </div>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    void onRunActiveModuleAction("save-integrations", {
                      quickSeo: quickTrafficIntegrationSeo,
                      quickAudit: quickTrafficIntegrationAudit,
                      quickCode: quickTrafficIntegrationCode,
                      quickSite: quickTrafficIntegrationSite
                    })
                  }
                >
                  {actionButtonLabel("quick-traffic", "save-integrations", "Save Integrations", "Saving...")}
                </button>
                {quickTrafficIntegrations ? (
                  <small>
                    Saved: SEO {Number(quickTrafficIntegrations.quick_seo ?? 0) ? "on" : "off"} · Audit{" "}
                    {Number(quickTrafficIntegrations.quick_audit ?? 0) ? "on" : "off"} · Code{" "}
                    {Number(quickTrafficIntegrations.quick_code ?? 0) ? "on" : "off"} · Site{" "}
                    {Number(quickTrafficIntegrations.quick_site ?? 0) ? "on" : "off"}
                  </small>
                ) : null}

                <strong>Danger Zone</strong>
                <input
                  type="text"
                  placeholder="Type YES to reset all traffic data"
                  value={quickTrafficResetConfirm}
                  onChange={(event) => setQuickTrafficResetConfirm(event.target.value)}
                />
                <button
                  type="button"
                  disabled={isLoading || quickTrafficResetConfirm.trim().toUpperCase() !== "YES"}
                  onClick={() =>
                    void onRunActiveModuleAction("reset-data", {
                      confirm: quickTrafficResetConfirm
                    })
                  }
                >
                  {actionButtonLabel("quick-traffic", "reset-data", "Reset All Traffic Data", "Resetting...")}
                </button>

                <strong>Export CSV</strong>
                <select value={quickTrafficExportEntity} onChange={(event) => setQuickTrafficExportEntity(event.target.value)}>
                  <option value="campaigns">campaigns</option>
                  <option value="daily-series">daily-series</option>
                  <option value="top-pages">top-pages</option>
                  <option value="top-referrers">top-referrers</option>
                  <option value="summary">summary</option>
                </select>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    void (async () => {
                      const result = await onRunActiveModuleAction("export-csv", {
                        entity: quickTrafficExportEntity,
                        range: quickTrafficRange,
                        start: quickTrafficStartDate || undefined,
                        end: quickTrafficEndDate || undefined,
                        postType: quickTrafficPagePostType || undefined,
                        sortBy: quickTrafficPageSortBy,
                        sortOrder: quickTrafficPageSortOrder
                      });
                      if (!result) {
                        return;
                      }

                      await saveCsvFromModuleResult(result, `quick-traffic-${quickTrafficExportEntity}.csv`);
                    })();
                  }}
                >
                  {actionButtonLabel("quick-traffic", "export-csv", "Export", "Exporting...")}
                </button>
              </div>
            </div>
          </>
        ) : null}
      </article>
    );
  };

  const renderDiagnosticsPanel = (): ReactElement | null => {
    if (!showDiagnostics) {
      return null;
    }

    return (
      <article className="diagnostics-panel">
        <div className="inline-row">
          <h3>Diagnostics</h3>
          <div className="inline-actions">
            <button type="button" className="btn btn-primary" onClick={() => onExportDiagnosticsBundle()}>
              Export Bundle
            </button>
            <button type="button" className="btn btn-muted" onClick={() => setShowDiagnostics(false)}>
              Close
            </button>
          </div>
        </div>
        <div className="diagnostics-grid">
          <div className="diagnostics-item">
            <strong>Connection</strong>
            <p>Store: {activeStore?.storeName ?? "None selected"}</p>
            <p>URL: {activeStore?.storeUrl ?? "n/a"}</p>
            <p>WP Access: {activeStore?.hasWordPressAccess ? "enabled" : "disabled"}</p>
          </div>
          <div className="diagnostics-item">
            <strong>Connector</strong>
            {connectorHealth ? (
              <>
                <p>Version: {connectorHealth.version}</p>
                <p>WordPress: {connectorHealth.wordpressVersion}</p>
                <p>Woo Active: {connectorHealth.wooActive ? "yes" : "no"}</p>
                <p>PHP: {connectorHealth.phpVersion}</p>
              </>
            ) : (
              <p>Connector health unavailable.</p>
            )}
          </div>
          <div className="diagnostics-item">
            <strong>UI State</strong>
            <p>Mode: {mode}</p>
            <p>Active Module: {activeModuleKey ?? "none"}</p>
            <p>Loading: {isLoading ? "yes" : "no"}</p>
            <p>Connected Sites: {stores.length}</p>
          </div>
        </div>
        <div className="diagnostics-log">
          <div className="inline-row">
            <strong>Connector Security Audit</strong>
            <button
              type="button"
              className="btn btn-muted"
              onClick={() => {
                if (!activeStore) {
                  return;
                }
                void (async () => {
                  try {
                    const log = await getQuickwooApi().getConnectorAuditLog(activeStore.id);
                    setConnectorAuditLog(log);
                    setStatus("Connector audit log refreshed.");
                  } catch (err) {
                    const message = err instanceof Error ? err.message : String(err);
                    setError(message);
                  }
                })();
              }}
              disabled={!activeStore}
            >
              Refresh
            </button>
          </div>
          <div className="stack-list">
            {(connectorAuditLog?.events ?? []).slice(0, 12).map((entry, index) => (
              <div className={`stack-item diagnostics-entry diagnostics-entry-${entry.outcome === "success" ? "success" : "error"}`} key={`${entry.timestamp}-${index}`}>
                <div className="inline-row">
                  <strong>{entry.scope}</strong>
                  <small>{new Date(entry.timestamp).toLocaleString()}</small>
                </div>
                <small>
                  {entry.outcome} · user {entry.userLogin || "unknown"} · {entry.ip || "no-ip"}
                </small>
                <small>{JSON.stringify(entry.context)}</small>
              </div>
            ))}
            {!(connectorAuditLog && connectorAuditLog.events.length > 0) ? (
              <p className="muted">No connector audit events yet.</p>
            ) : null}
          </div>
        </div>
        <div className="diagnostics-log">
          <div className="inline-row">
            <strong>Operation Log</strong>
            <button type="button" className="btn btn-muted" onClick={() => setFeedbackLog([])} disabled={feedbackLog.length === 0}>
              Clear
            </button>
          </div>
          <div className="stack-list">
            {feedbackLog.map((entry) => (
              <div className={`stack-item diagnostics-entry diagnostics-entry-${entry.level}`} key={entry.id}>
                <div className="inline-row">
                  <strong>{entry.scope}</strong>
                  <small>{new Date(entry.createdAt).toLocaleString()}</small>
                </div>
                <small>{entry.message}</small>
              </div>
            ))}
            {feedbackLog.length === 0 ? <p className="muted">No events yet.</p> : null}
          </div>
        </div>
      </article>
    );
  };

  const renderEmptyState = (title: string, detail: string): ReactElement => (
    <div className="empty-state">
      <strong>{title}</strong>
      <small>{detail}</small>
    </div>
  );

  const reorderSections = (
    items: string[],
    sourceId: string,
    targetId: string,
    insert: "before" | "after" = "before"
  ): string[] => {
    if (sourceId === targetId) {
      return items;
    }
    const sourceIndex = items.indexOf(sourceId);
    const targetIndex = items.indexOf(targetId);
    if (sourceIndex < 0 || targetIndex < 0) {
      return items;
    }
    const next = [...items];
    next.splice(sourceIndex, 1);
    const adjustedTargetIndex = sourceIndex < targetIndex ? targetIndex - 1 : targetIndex;
    const destinationIndex = insert === "after" ? adjustedTargetIndex + 1 : adjustedTargetIndex;
    next.splice(destinationIndex, 0, sourceId);
    return next;
  };

  const onSectionDrop = (dropMode: AppMode, targetId: string, dropped?: { mode: AppMode; id: string }): void => {
    const source = dropped ?? draggingSection;
    if (!source || source.mode !== dropMode) {
      setDragOverSectionKey("");
      return;
    }
    if (dropMode === "store") {
      setStoreSectionOrder((prev) => reorderSections(prev, source.id, targetId, dragInsertPosition));
    } else {
      setSiteSectionOrder((prev) => reorderSections(prev, source.id, targetId, dragInsertPosition));
    }
    setDragOverSectionKey("");
    setDraggingSection(null);
  };

  const toggleSectionCollapsed = (modeKey: AppMode, sectionId: string): void => {
    const key = `${modeKey}:${sectionId}`;
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isSectionHidden = (modeKey: AppMode, sectionId: string): boolean => {
    return Boolean(hiddenSections[`${modeKey}:${sectionId}`]);
  };

  const toggleSectionVisibility = (modeKey: AppMode, sectionId: string): void => {
    const key = `${modeKey}:${sectionId}`;
    setHiddenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderDashboardSection = (
    modeKey: AppMode,
    sectionId: string,
    title: string,
    content: ReactElement,
    className = "",
    options?: { locked?: boolean }
  ): ReactElement => {
    const collapseKey = `${modeKey}:${sectionId}`;
    const collapsed = Boolean(collapsedSections[collapseKey]);
    const isDragOver = dragOverSectionKey === collapseKey;
    const dragClass = isDragOver ? `is-drag-over is-drag-over-${dragInsertPosition}` : "";
    const locked = Boolean(options?.locked);
    return (
      <article
        key={sectionId}
        className={`dashboard-section ${className} ${locked ? "is-locked" : ""} ${collapsed ? "is-collapsed" : ""} ${dragClass}`.trim()}
        onDragOver={(event) => {
          if (locked) {
            return;
          }
          event.preventDefault();
          if (draggingSection && draggingSection.mode === modeKey && draggingSection.id !== sectionId) {
            setDragOverSectionKey(collapseKey);
            const rect = event.currentTarget.getBoundingClientRect();
            const offsetY = event.clientY - rect.top;
            setDragInsertPosition(offsetY >= rect.height / 2 ? "after" : "before");
          }
        }}
        onDragLeave={() => {
          if (locked) {
            return;
          }
          if (dragOverSectionKey === collapseKey) {
            setDragOverSectionKey("");
          }
        }}
        onDrop={(event) => {
          if (locked) {
            return;
          }
          event.preventDefault();
          const raw = event.dataTransfer.getData("text/plain");
          const [rawMode, rawId] = raw.split(":");
          const dropped =
            (rawMode === "store" || rawMode === "site") && rawId
              ? ({ mode: rawMode, id: rawId } as { mode: AppMode; id: string })
              : undefined;
          onSectionDrop(modeKey, sectionId, dropped);
        }}
      >
        <header className="dashboard-section-header">
          <button
            type="button"
            className="section-drag-handle"
            title={locked ? "Position locked" : "Drag to reorder"}
            draggable={!locked}
            onDragStart={(event) => {
              if (locked) {
                return;
              }
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", `${modeKey}:${sectionId}`);
              setDraggingSection({ mode: modeKey, id: sectionId });
            }}
            onDragEnd={() => {
              if (locked) {
                return;
              }
              setDraggingSection(null);
              setDragOverSectionKey("");
              setDragInsertPosition("before");
            }}
          >
            {locked ? "⛓" : "⋮⋮"}
          </button>
          <h3>{title}</h3>
          <button type="button" className="btn btn-muted" onClick={() => toggleSectionCollapsed(modeKey, sectionId)}>
            {collapsed ? "Expand" : "Collapse"}
          </button>
        </header>
        {!collapsed ? <div className="dashboard-section-body">{content}</div> : null}
      </article>
    );
  };

  const renderOperationQueue = (): ReactElement => (
    <article className="operations-panel">
      <div className="inline-row">
        <h3>Operations</h3>
        <button
          type="button"
          className="btn btn-muted"
          onClick={() => setOperationQueue((prev) => prev.filter((item) => item.status === "running"))}
          disabled={operationQueue.length === 0}
        >
          Clear Finished
        </button>
      </div>
      <input
        type="text"
        value={operationsSearchTerm}
        onChange={(event) => setOperationsSearchTerm(event.target.value)}
        placeholder="Filter operations"
      />
      <div className="stack-list">
        {filteredOperationQueue.slice(0, visibleOperationCount).map((item) => (
          <div className={`stack-item operation-entry operation-entry-${item.status}`} key={item.id}>
            <div className="inline-row">
              <strong>{item.label}</strong>
              <small>{new Date(item.startedAt).toLocaleTimeString()}</small>
            </div>
            <small>
              {item.status}
              {item.message ? ` · ${item.message}` : ""}
            </small>
            <div className="inline-actions">
              {item.status === "running" ? (
                <button type="button" className="btn btn-danger" onClick={() => cancelRunningOperation(item)}>
                  Cancel
                </button>
              ) : null}
              {(item.status === "error" || item.status === "canceled") && item.retry ? (
                <button type="button" className="btn btn-primary" onClick={() => void onRetryOperation(item)} disabled={isLoading}>
                  Retry
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {filteredOperationQueue.length === 0 ? renderEmptyState("No operations yet", "Run an action to populate the queue.") : null}
      </div>
      {filteredOperationQueue.length > visibleOperationCount ? (
        <button type="button" className="btn btn-muted" onClick={() => setVisibleOperationCount((prev) => prev + 40)}>
          Load More
        </button>
      ) : null}
    </article>
  );

  const renderViewsAndPresets = (): ReactElement => (
    <article className="views-panel">
      <div className="inline-row">
        <h3>Views & Presets</h3>
        <small>{savedViews.length} saved</small>
      </div>
      <div className="views-controls">
        <select value={selectedRolePreset} onChange={(event) => applyRolePreset(event.target.value as RolePreset)}>
          <option value="owner">Owner Preset</option>
          <option value="content-manager">Content Manager Preset</option>
          <option value="store-manager">Store Manager Preset</option>
        </select>
        <input
          type="text"
          value={savedViewName}
          onChange={(event) => setSavedViewName(event.target.value)}
          placeholder="Save current view as..."
        />
        <button type="button" className="btn btn-primary" onClick={saveCurrentView}>
          Save View
        </button>
      </div>
      <div className="stack-list">
        {savedViews.map((view) => (
          <div className="stack-item" key={`view-${view.name}`}>
            <div className="inline-row">
              <strong>{view.name}</strong>
              <small>
                {view.mode} · {view.timelineScopeFilter}/{view.timelineSeverityFilter}
              </small>
            </div>
            <div className="inline-actions">
              <button type="button" className="btn btn-muted" onClick={() => applySavedView(view)}>
                Apply
              </button>
              <button type="button" className="btn btn-danger" onClick={() => deleteSavedView(view.name)}>
                Delete
              </button>
            </div>
          </div>
        ))}
        {savedViews.length === 0 ? <p className="muted">No saved views for this site yet.</p> : null}
      </div>
    </article>
  );

  const onTimelineAction = (action?: TimelineAction): void => {
    if (!action) {
      return;
    }
    if (action === "open-site") {
      setMode("site");
      return;
    }
    if (action === "open-store") {
      setMode("store");
      return;
    }
    if (action === "open-plugins") {
      setMode("site");
      setStatus("Switched to Site Mode. Open Plugin Management below.");
      return;
    }
    if (action === "open-operations") {
      setStatus("Operations panel is visible above for in-app actions.");
    }
  };

  const buildCurrentView = (name: string): SavedView => ({
    name,
    mode,
    timelineScopeFilter,
    timelineSeverityFilter,
    timelineSearchTerm,
    ordersSearchTerm,
    pluginsSearchTerm,
    sitePagesSearchTerm,
    sitePostsSearchTerm
  });

  const applySavedView = (view: SavedView): void => {
    setMode(view.mode);
    setTimelineScopeFilter(view.timelineScopeFilter);
    setTimelineSeverityFilter(view.timelineSeverityFilter);
    setTimelineSearchTerm(view.timelineSearchTerm);
    setOrdersSearchTerm(view.ordersSearchTerm);
    setPluginsSearchTerm(view.pluginsSearchTerm);
    setSitePagesSearchTerm(view.sitePagesSearchTerm);
    setSitePostsSearchTerm(view.sitePostsSearchTerm);
    setStatus(`Applied view: ${view.name}`);
  };

  const applyRolePreset = (preset: RolePreset): void => {
    setSelectedRolePreset(preset);
    if (preset === "owner") {
      applySavedView({
        name: "Owner",
        mode: "store",
        timelineScopeFilter: "all",
        timelineSeverityFilter: "warning",
        timelineSearchTerm: "",
        ordersSearchTerm: "",
        pluginsSearchTerm: "",
        sitePagesSearchTerm: "",
        sitePostsSearchTerm: ""
      });
      return;
    }
    if (preset === "content-manager") {
      applySavedView({
        name: "Content Manager",
        mode: "site",
        timelineScopeFilter: "site",
        timelineSeverityFilter: "all",
        timelineSearchTerm: "",
        ordersSearchTerm: "",
        pluginsSearchTerm: "",
        sitePagesSearchTerm: "",
        sitePostsSearchTerm: ""
      });
      return;
    }
    applySavedView({
      name: "Store Manager",
      mode: "store",
      timelineScopeFilter: "store",
      timelineSeverityFilter: "all",
      timelineSearchTerm: "",
      ordersSearchTerm: "",
      pluginsSearchTerm: "",
      sitePagesSearchTerm: "",
      sitePostsSearchTerm: ""
    });
  };

  const saveCurrentView = (): void => {
    if (!activeStoreId || !savedViewName.trim()) {
      setError("Enter a view name first.");
      return;
    }
    const viewName = savedViewName.trim();
    const view = buildCurrentView(viewName);
    setSavedViews((prev) => {
      const next = [view, ...prev.filter((item) => item.name.toLowerCase() !== viewName.toLowerCase())].slice(0, 20);
      const map = readSavedViewsMap();
      map[activeStoreId] = next;
      writeSavedViewsMap(map);
      return next;
    });
    setStatus(`Saved view: ${viewName}`);
  };

  const deleteSavedView = (name: string): void => {
    if (!activeStoreId) {
      return;
    }
    setSavedViews((prev) => {
      const next = prev.filter((item) => item.name !== name);
      const map = readSavedViewsMap();
      map[activeStoreId] = next;
      writeSavedViewsMap(map);
      return next;
    });
    setStatus(`Deleted view: ${name}`);
  };

  const renderUnifiedTimeline = (): ReactElement => (
    <article className="timeline-panel">
      <div className="inline-row">
        <h3>Unified Timeline</h3>
        <small>{filteredTimelineEvents.length} events</small>
      </div>
      <div className="timeline-filters">
        <input
          type="text"
          value={timelineSearchTerm}
          onChange={(event) => setTimelineSearchTerm(event.target.value)}
          placeholder="Filter timeline"
        />
        <select
          value={timelineScopeFilter}
          onChange={(event) => setTimelineScopeFilter(event.target.value as "all" | TimelineScope)}
        >
          <option value="all">all scopes</option>
          <option value="site">site</option>
          <option value="store">store</option>
          <option value="system">system</option>
        </select>
        <select
          value={timelineSeverityFilter}
          onChange={(event) => setTimelineSeverityFilter(event.target.value as "all" | TimelineSeverity)}
        >
          <option value="all">all severities</option>
          <option value="info">info</option>
          <option value="warning">warning</option>
          <option value="error">error</option>
        </select>
      </div>
      <div className="stack-list">
        {filteredTimelineEvents.slice(0, visibleTimelineCount).map((event) => (
          <div className={`stack-item timeline-entry timeline-entry-${event.severity}`} key={event.id}>
            <div className="inline-row">
              <strong>{event.title}</strong>
              <small>{new Date(event.timestamp).toLocaleString()}</small>
            </div>
            <small>
              {event.scope} · {event.source}
            </small>
            <small>{event.detail}</small>
            {event.jumpTo ? (
              <div className="inline-actions">
                <button type="button" className="btn btn-muted" onClick={() => onTimelineAction(event.jumpTo)}>
                  Go To
                </button>
              </div>
            ) : null}
          </div>
        ))}
        {filteredTimelineEvents.length === 0
          ? renderEmptyState("No timeline matches", "Try a wider scope or clear current filters.")
          : null}
      </div>
      {filteredTimelineEvents.length > visibleTimelineCount ? (
        <button type="button" className="btn btn-muted" onClick={() => setVisibleTimelineCount((prev) => prev + 40)}>
          Load More Events
        </button>
      ) : null}
    </article>
  );

  const renderActionCenter = (): ReactElement => (
    <article className="action-center-panel">
      <div className="inline-row">
        <h3>Action Center</h3>
        <small>{actionableCards.length} active cards</small>
      </div>
      <div className="action-center-grid">
        {actionableCards.map((card) => (
          <article key={card.id} className={`actionable-card actionable-card-${card.severity}`}>
            <strong>{card.title}</strong>
            <p>
              <b>Changed:</b> {card.changed}
            </p>
            <p>
              <b>Impact:</b> {card.impact}
            </p>
            <button type="button" className="btn btn-primary" onClick={() => onTimelineAction(card.ctaAction)}>
              {card.ctaLabel}
            </button>
          </article>
        ))}
        {actionableCards.length === 0 ? <p className="muted">No high-priority actions right now.</p> : null}
      </div>
    </article>
  );

  const renderNotificationCenter = (): ReactElement => (
    <article className="notification-panel">
      <div className="inline-row">
        <h3>Notification Center</h3>
        <small>{visibleNotifications.length} active</small>
      </div>
      <div className="inline-actions notification-controls">
        <button
          type="button"
          className="btn btn-muted"
          onClick={clearDismissedNotifications}
          disabled={!activeStoreId || dismissedNotifications.length === 0}
        >
          Reset Dismissed
        </button>
      </div>
      <div className="stack-list">
        {visibleNotifications.slice(0, visibleNotificationCount).map((item) => (
          <div key={item.id} className={`stack-item notification-entry notification-entry-${item.severity}`}>
            <div className="inline-row">
              <strong>{item.title}</strong>
              <small>{item.source}</small>
            </div>
            <small>{item.detail}</small>
            <div className="inline-actions">
              <button type="button" className="btn btn-primary" onClick={() => onTimelineAction(item.jumpTo)}>
                {item.actionLabel}
              </button>
              <button type="button" className="btn btn-muted" onClick={() => dismissNotification(item.id)}>
                Dismiss
              </button>
            </div>
          </div>
        ))}
        {visibleNotifications.length === 0
          ? renderEmptyState("No active alerts", "Everything looks stable right now.")
          : null}
      </div>
      {visibleNotifications.length > visibleNotificationCount ? (
        <button type="button" className="btn btn-muted" onClick={() => setVisibleNotificationCount((prev) => prev + 8)}>
          Load More Notifications
        </button>
      ) : null}
    </article>
  );

  const renderQuickFindPanel = (): ReactElement => (
    <article className="quick-find-panel">
      <div className="inline-row">
        <h3>Quick Find</h3>
        <small>Ctrl/Cmd + K</small>
      </div>
      <input
        type="text"
        value={quickFindQuery}
        onChange={(event) => setQuickFindQuery(event.target.value)}
        placeholder="Search orders, content, plugins, alerts, commands"
      />
      <div className="stack-list">
        {quickFindResults.slice(0, visibleQuickFindCount).map((item) => (
          <div key={item.id} className="stack-item quick-find-entry">
            <div className="inline-row">
              <strong>{item.title}</strong>
              <small>{item.scope}</small>
            </div>
            <small>{item.detail}</small>
            <div className="inline-actions">
              <button type="button" className="btn btn-primary" onClick={() => onTimelineAction(item.jumpTo)}>
                Run
              </button>
            </div>
          </div>
        ))}
        {quickFindResults.length === 0 ? renderEmptyState("No results", "Try broader keywords.") : null}
      </div>
      {quickFindResults.length > visibleQuickFindCount ? (
        <button type="button" className="btn btn-muted" onClick={() => setVisibleQuickFindCount((prev) => prev + 10)}>
          Load More Results
        </button>
      ) : null}
    </article>
  );

  const renderDailyBriefPanel = (): ReactElement => (
    <article className="daily-brief-panel">
      <div className="inline-row">
        <h3>Daily Brief</h3>
        <small>{activeStore?.storeName ?? "No site selected"}</small>
      </div>
      <p className="muted">{executiveBrief.headline}</p>
      <div className="stack-list">
        {executiveBrief.lines.map((line) => (
          <div className="stack-item brief-line" key={line}>
            <small>{line}</small>
          </div>
        ))}
      </div>
      <div className="inline-actions">
        <button type="button" className="btn btn-primary" onClick={() => void copyExecutiveBrief()}>
          Copy Brief
        </button>
        {briefCopyStatus ? <small>{briefCopyStatus}</small> : null}
      </div>
    </article>
  );

  const renderChangeFeed = (): ReactElement => (
    <article className="change-feed-panel">
      <div className="inline-row">
        <h3>What Changed</h3>
        <small>{changeFeed.length} item(s)</small>
      </div>
      <div className="stack-list">
        {changeFeed.map((item, index) => (
          <div className="stack-item change-feed-entry" key={`${item}-${index}`}>
            <small>{item}</small>
          </div>
        ))}
        {changeFeed.length === 0 ? renderEmptyState("No recent changes", "Actions and status updates will appear here.") : null}
      </div>
    </article>
  );

  const renderOperationalHealthCenter = (): ReactElement => (
    <article className="health-center-panel">
      <div className="inline-row">
        <h3>Operational Health Center</h3>
        <small>{operationalHealth.issues.length === 0 ? "Stable" : `${operationalHealth.issues.length} issue(s)`}</small>
      </div>
      <section className="snapshot-strip health-strip">
        <article className="snapshot-card">
          <strong>Connector</strong>
          <h4>{operationalHealth.connectorUp ? "Healthy" : "Offline"}</h4>
        </article>
        <article className="snapshot-card">
          <strong>Running Ops</strong>
          <h4>{operationalHealth.runningOps}</h4>
        </article>
        <article className="snapshot-card">
          <strong>Failed Ops</strong>
          <h4>{operationalHealth.failedOps}</h4>
        </article>
        <article className="snapshot-card">
          <strong>Denied Actions</strong>
          <h4>{operationalHealth.deniedAudit}</h4>
        </article>
      </section>
      <div className="health-issues">
        <strong>Needs Attention Now</strong>
        <div className="stack-list">
          {operationalHealth.issues.map((issue) => (
            <div className={`stack-item health-issue health-issue-${issue.severity}`} key={issue.id}>
              <div className="inline-row">
                <strong>{issue.title}</strong>
                <small>{issue.severity}</small>
              </div>
              <small>{issue.detail}</small>
              <div className="inline-actions">
                <button type="button" className="btn btn-primary" onClick={() => onTimelineAction(issue.jumpTo)}>
                  {issue.actionLabel}
                </button>
              </div>
            </div>
          ))}
          {operationalHealth.issues.length === 0 ? <p className="muted">No critical operational issues right now.</p> : null}
        </div>
      </div>
    </article>
  );

  const renderConnectedSitesPanel = (): ReactElement => (
    <article className="connected-sites-panel">
      <h3>Connected Sites</h3>
      <div className="mode-switcher">
        <button type="button" className={mode === "site" ? "mode-btn active" : "mode-btn"} onClick={() => setMode("site")}>
          Site Mode
        </button>
        <button type="button" className={mode === "store" ? "mode-btn active" : "mode-btn"} onClick={() => setMode("store")}>
          Store Mode
        </button>
      </div>
      <div className="stack-list">
        {stores.map((store) => (
          <button
            key={store.id}
            type="button"
            className={store.id === activeStoreId ? "store-btn active" : "store-btn"}
            onClick={() => setActiveStoreId(store.id)}
          >
            <strong>{store.storeName}</strong>
            <small>{store.hasWordPressAccess ? "WP enabled" : "Woo only"}</small>
          </button>
        ))}
        {stores.length === 0 ? <p className="muted">No sites connected yet.</p> : null}
      </div>
    </article>
  );

  const renderStoreSnapshotStrip = (): ReactElement => {
    const currency = stats?.currency ?? "USD";
    const revenueToday = Number(stats?.revenueToday ?? 0);
    const revenue7d = Number(stats?.revenue7d ?? 0);
    const orders7d = Number(stats?.orders7d ?? 0);
    const aov7d = Number(stats?.averageOrderValue7d ?? 0);
    const refundRate7d = Number(stats?.refundRate7d ?? 0);

    return (
      <section className="snapshot-strip">
        <article className="snapshot-card">
          <strong>Revenue Today</strong>
          <h4>{formatCurrencyCompact(revenueToday, currency)}</h4>
          <small>7d: {formatCurrencyCompact(revenue7d, currency)}</small>
        </article>
        <article className="snapshot-card">
          <strong>Orders (7d)</strong>
          <h4>{orders7d}</h4>
          <small>
            Since last visit: {snapshotDelta ? (snapshotDelta.storeOrders7d >= 0 ? "+" : "") + String(snapshotDelta.storeOrders7d) : "n/a"}
          </small>
        </article>
        <article className="snapshot-card">
          <strong>AOV (7d)</strong>
          <h4>{formatCurrencyCompact(aov7d, currency)}</h4>
          <small>
            Revenue delta: {snapshotDelta ? (snapshotDelta.storeRevenue7d >= 0 ? "+" : "") + formatCurrencyCompact(snapshotDelta.storeRevenue7d, currency) : "n/a"}
          </small>
        </article>
        <article className="snapshot-card">
          <strong>Refund Rate (7d)</strong>
          <h4>{refundRate7d.toFixed(2)}%</h4>
          <small>Low stock: {Number(stats?.lowStockProducts ?? 0)}</small>
        </article>
      </section>
    );
  };

  const renderSiteSnapshotStrip = (): ReactElement => {
    const publishedPosts = Number(siteContent?.summary?.publishedPosts ?? 0);
    const publishedPages = Number(siteContent?.summary?.publishedPages ?? 0);
    const drafts = Number(siteContent?.summary?.draftPosts ?? 0) + Number(siteContent?.summary?.draftPages ?? 0);
    const lastEdited = siteContent?.summary?.lastEditedUtc ?? "n/a";
    const pluginRiskCount = plugins ? plugins.plugins.filter((item) => item.status !== "active").length : 0;

    return (
      <section className="snapshot-strip">
        <article className="snapshot-card">
          <strong>Published Content</strong>
          <h4>{publishedPosts + publishedPages}</h4>
          <small>
            Posts {publishedPosts} · Pages {publishedPages}
          </small>
        </article>
        <article className="snapshot-card">
          <strong>Draft Queue</strong>
          <h4>{drafts}</h4>
          <small>Last edit: {lastEdited !== "n/a" ? new Date(lastEdited).toLocaleString() : "n/a"}</small>
        </article>
        <article className="snapshot-card">
          <strong>Broken Links</strong>
          <h4>{currentBrokenLinksCount}</h4>
          <small>
            Since last visit: {snapshotDelta ? (snapshotDelta.siteBrokenLinks >= 0 ? "+" : "") + String(snapshotDelta.siteBrokenLinks) : "n/a"}
          </small>
        </article>
        <article className="snapshot-card">
          <strong>Plugin Risk Count</strong>
          <h4>{pluginRiskCount}</h4>
          <small>Inactive plugins or pending review</small>
        </article>
      </section>
    );
  };

  const globalDashboardSections: Record<string, ReactElement> = {
    "change-feed": renderChangeFeed(),
    "quick-find": renderQuickFindPanel(),
    notifications: renderNotificationCenter(),
    "views-presets": renderViewsAndPresets(),
    operations: renderOperationQueue(),
    timeline: renderUnifiedTimeline(),
    "health-center": renderOperationalHealthCenter(),
    "action-center": renderActionCenter(),
    "daily-brief": renderDailyBriefPanel(),
    "plugin-surface":
      renderPluginSurface() ??
      renderEmptyState("Plugin Surface", "Open any tool icon from the toolbar to load the plugin workspace."),
    diagnostics: renderDiagnosticsPanel() ?? renderEmptyState("Diagnostics Hidden", "Toggle Diagnostics from the toolbar.")
  };

  const renderStoreMode = (): ReactElement => {
    const sections: Record<string, ReactElement> = {
      ...globalDashboardSections,
      "store-snapshot": renderStoreSnapshotStrip(),
      "launch-opera": (
        <article className="launch-card launch-opera">
          <div className="bot-visual">
            <img src="/icons/opera.png" alt="Opera" />
          </div>
          <button type="button" className="launch-btn">
            Opera AI Coming Soon
          </button>
        </article>
      ),
      products: (
        <article className="mode-card">
          <div className="mode-card-content">
            <div className="inline-row">
              <span>Total</span>
              <strong>{stats?.totalProducts ?? 0}</strong>
            </div>
            <div className="inline-row">
              <span>Low Stock</span>
              <strong>{stats?.lowStockProducts ?? 0}</strong>
            </div>
            <div className="inline-row">
              <span>Open Orders</span>
              <strong>{stats?.openOrders ?? 0}</strong>
            </div>
          </div>
        </article>
      ),
      reviews: (
        <article className="mode-card">
          <div className="mode-card-content">
            <div className="inline-row">
              <span>@processing</span>
              <strong>{stats?.processingOrders ?? 0}</strong>
            </div>
            <p className="muted">Review management panel ready for next phase.</p>
          </div>
        </article>
      ),
      "orders-summary": (
        <article className="mode-card">
          <div className="mode-card-content">
            {filteredOrders.slice(0, 5).map((order) => (
              <div className="inline-row" key={order.id}>
                <span>#{order.id}</span>
                <span>{order.status}</span>
              </div>
            ))}
          </div>
        </article>
      ),
      "customer-insights": (
        <article className="action-panel">
          <div className="snapshot-strip customer-insight-strip">
            <article className="snapshot-card">
              <strong>New Customers (30d)</strong>
              <h4>{Number(stats?.customerInsights?.newCustomers30d ?? 0)}</h4>
            </article>
            <article className="snapshot-card">
              <strong>Returning (30d)</strong>
              <h4>{Number(stats?.customerInsights?.returningCustomers30d ?? 0)}</h4>
            </article>
            <article className="snapshot-card">
              <strong>High-LTV Tracked</strong>
              <h4>{stats?.customerInsights?.highLtvCustomers?.length ?? 0}</h4>
            </article>
            <article className="snapshot-card">
              <strong>Churn Risk Tracked</strong>
              <h4>{stats?.customerInsights?.churnRiskCustomers?.length ?? 0}</h4>
            </article>
          </div>
          <div className="importer-controls">
            <div className="plugin-pane">
              <strong>High-LTV Customers</strong>
              <div className="stack-list">
                {(stats?.customerInsights?.highLtvCustomers ?? []).map((customer) => (
                  <div className="stack-item" key={`ltv-${customer.email}`}>
                    <strong>{customer.name}</strong>
                    <small>{customer.email}</small>
                    <small>
                      Spend {formatCurrencyCompact(customer.totalSpend, stats?.currency ?? "USD")} · Orders {customer.orders}
                    </small>
                  </div>
                ))}
              </div>
            </div>
            <div className="plugin-pane">
              <strong>Churn-Risk Customers</strong>
              <div className="stack-list">
                {(stats?.customerInsights?.churnRiskCustomers ?? []).map((customer) => (
                  <div className="stack-item" key={`risk-${customer.email}`}>
                    <strong>{customer.name}</strong>
                    <small>{customer.email}</small>
                    <small>
                      {customer.daysSinceLastOrder} days since last order · Orders {customer.orders}
                    </small>
                  </div>
                ))}
              </div>
            </div>
            <div className="plugin-pane">
              <strong>Order Anomalies (7d)</strong>
              <div className="stack-list">
                {(stats?.customerInsights?.anomalies7d ?? []).map((anomaly, index) => (
                  <div className="stack-item" key={`anomaly-${anomaly.type}-${index}`}>
                    <strong>{anomaly.type.replace(/_/g, " ")}</strong>
                    <small>
                      Count {anomaly.count} · Rate {anomaly.ratePercent}% · Severity {anomaly.severity}
                    </small>
                    <small>{anomaly.detail}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </article>
      ),
      "recent-orders": (
        <article className="action-panel">
          <input
            type="text"
            value={ordersSearchTerm}
            onChange={(event) => setOrdersSearchTerm(event.target.value)}
            placeholder="Filter by order #, status, customer"
          />
          <div className="stack-list">
            {filteredOrders.slice(0, visibleOrderCount).map((order) => (
              <div className="stack-item" key={order.id}>
                <span>#{order.id}</span>
                <span>
                  {order.billing.first_name} {order.billing.last_name}
                </span>
                <span>
                  {order.total} {order.currency}
                </span>
              </div>
            ))}
            {filteredOrders.length === 0 ? <p className="muted">No recent orders loaded.</p> : null}
          </div>
          {filteredOrders.length > visibleOrderCount ? (
            <button type="button" className="btn btn-muted" onClick={() => setVisibleOrderCount((prev) => prev + 50)}>
              Load More Orders
            </button>
          ) : null}
        </article>
      )
    };

    const titles: Record<string, string> = {
      "store-snapshot": "Store Snapshot",
      "change-feed": "What Changed",
      "quick-find": "Quick Find",
      notifications: "Notifications",
      "views-presets": "Views & Presets",
      operations: "Operations",
      timeline: "Unified Timeline",
      "health-center": "Health Center",
      "action-center": "Action Center",
      "daily-brief": "Daily Brief",
      "plugin-surface": "Plugin Surface",
      diagnostics: "Diagnostics",
      "launch-opera": "Opera",
      products: "Products",
      reviews: "Reviews",
      "orders-summary": "Orders",
      "customer-insights": "Customer Insights",
      "recent-orders": "Recent Orders"
    };

    const orderedIds = normalizeSectionOrder(storeSectionOrder, DEFAULT_STORE_SECTION_ORDER);
    return (
      <>
        <section className="section-board section-board-store">
          {orderedIds
            .filter((id) => Boolean(sections[id]))
            .filter((id) => id === "store-snapshot" || id === "notifications" || !isSectionHidden("store", id))
            .filter((id) =>
              !focusLayoutEnabled
                || ["store-snapshot", "change-feed", "quick-find", "notifications", "products", "orders-summary", "recent-orders"].includes(id)
            )
            .map((id) =>
              renderDashboardSection(
                "store",
                id,
                titles[id] ?? id,
                sections[id],
                `${id}${id === "store-snapshot" ? " section-fixed-third-top" : ""}${id === "notifications" ? " section-fixed-third-second" : ""}`,
                { locked: id === "store-snapshot" || id === "notifications" }
              )
            )}
        </section>
      </>
    );
  };

  const renderSiteMode = (): ReactElement => (
    <>
      <section className="section-board section-board-site">
        {normalizeSectionOrder(siteSectionOrder, DEFAULT_SITE_SECTION_ORDER)
          .filter((id) => id === "site-snapshot" || id === "notifications" || !isSectionHidden("site", id))
          .filter((id) =>
            !focusLayoutEnabled
              ? true
              : ["site-snapshot", "change-feed", "quick-find", "notifications", "pages", "posts", "content-performance"].includes(id)
          )
          .map((id) => {
          if (id === "site-snapshot") {
            return renderDashboardSection("site", id, "Site Snapshot", renderSiteSnapshotStrip(), "site-snapshot section-fixed-third-top", {
              locked: true
            });
          }
          if (globalDashboardSections[id]) {
            const globalTitles: Record<string, string> = {
              "change-feed": "What Changed",
              "quick-find": "Quick Find",
              notifications: "Notifications",
              "views-presets": "Views & Presets",
              operations: "Operations",
              timeline: "Unified Timeline",
              "health-center": "Health Center",
              "action-center": "Action Center",
              "daily-brief": "Daily Brief",
              "plugin-surface": "Plugin Surface",
              diagnostics: "Diagnostics"
            };
            return renderDashboardSection(
              "site",
              id,
              globalTitles[id] ?? id,
              globalDashboardSections[id],
              `${id}${id === "notifications" ? " section-fixed-third-second" : ""}`,
              { locked: id === "notifications" }
            );
          }
          if (id === "pages") {
            return renderDashboardSection(
              "site",
              id,
              "Pages",
              <article className="mode-card">
                <div className="mode-card-content">
                  <input
                    type="text"
                    value={sitePagesSearchTerm}
                    onChange={(event) => setSitePagesSearchTerm(event.target.value)}
                    placeholder="Filter pages"
                  />
                  {filteredSitePages.slice(0, 8).map((page) => (
                    <div className="inline-row" key={page.id}>
                      <span>{page.title.rendered || "(Untitled)"}</span>
                      <span>{page.status}</span>
                    </div>
                  ))}
                  {!siteContent ? <p className="muted">Connect a WP-enabled site.</p> : null}
                </div>
              </article>,
              id
            );
          }
          if (id === "posts") {
            return renderDashboardSection(
              "site",
              id,
              "Posts",
              <article className="mode-card">
                <div className="mode-card-content">
                  <input
                    type="text"
                    value={sitePostsSearchTerm}
                    onChange={(event) => setSitePostsSearchTerm(event.target.value)}
                    placeholder="Filter posts"
                  />
                  {filteredSitePosts.slice(0, 6).map((post) => (
                    <div className="inline-row" key={post.id}>
                      <span>{post.title.rendered || "(Untitled)"}</span>
                      <span>{post.status}</span>
                    </div>
                  ))}
                </div>
              </article>,
              id
            );
          }
          if (id === "courses") {
            return renderDashboardSection(
              "site",
              id,
              "Courses",
              <article className="mode-card">
                <div className="mode-card-content">
                  {connectorModules?.modules.slice(0, 6).map((module) => (
                    <div className="inline-row" key={module.slug}>
                      <span>{module.name}</span>
                      <span>{module.enabled ? "on" : "off"}</span>
                    </div>
                  ))}
                </div>
              </article>,
              id
            );
          }
          if (id === "launch-auxil") {
            return renderDashboardSection(
              "site",
              id,
              "Auxil",
              <article className="launch-card launch-auxil">
                <div className="bot-visual">
                  <img src="/icons/auxil.png" alt="Auxil" />
                </div>
                <button type="button" className="launch-btn">
                  Auxil AI Coming Soon
                </button>
                {connectorHealth ? (
                  <small>
                    Connector v{connectorHealth.version} · WP {connectorHealth.wordpressVersion}
                  </small>
                ) : null}
              </article>,
              id
            );
          }
          if (id === "content-performance") {
            return renderDashboardSection(
              "site",
              id,
              "Content Performance",
              <article className="action-panel">
                <p className="muted">
                  Range: {siteTrafficRangeLabel} · revenue/order values are proxy allocations based on page view share.
                </p>
                <div className="stack-list">
                  {mergedContentPerformanceRows.map((row) => (
                    <div className="stack-item" key={row.id}>
                      <div className="inline-row">
                        <strong>{row.title}</strong>
                        <small>
                          {row.type} · {row.status}
                        </small>
                      </div>
                      <small>{row.path}</small>
                      <small>
                        Views {row.views} · Uniques {row.uniques} · Linked products {row.linkedProducts}
                      </small>
                      <small>
                        Revenue proxy {formatCurrencyCompact(row.attributedRevenueProxy, stats?.currency ?? "USD")} · Orders proxy{" "}
                        {row.attributedOrdersProxy.toFixed(1)}
                      </small>
                      <small>{row.tag}</small>
                    </div>
                  ))}
                  {mergedContentPerformanceRows.length === 0 ? <p className="muted">No content performance rows yet.</p> : null}
                </div>
                <div className="inline-actions">
                  <button
                    type="button"
                    className="btn btn-muted"
                    onClick={() => {
                      setMode("site");
                      void onToolbarPluginClick(siteIcons.find((item) => item.key === "quick-traffic") ?? siteIcons[siteIcons.length - 1]);
                    }}
                    disabled={!activeStore || isLoading}
                  >
                    Open Quick Traffic
                  </button>
                  <button
                    type="button"
                    className="btn btn-muted"
                    onClick={() => {
                      setMode("site");
                      void onToolbarPluginClick(siteIcons.find((item) => item.key === "quick-seo") ?? siteIcons[siteIcons.length - 1]);
                    }}
                    disabled={!activeStore || isLoading}
                  >
                    Open Quick SEO
                  </button>
                </div>
              </article>,
              id
            );
          }
          if (id === "plugin-management") {
            return renderDashboardSection(
              "site",
              "plugin-management",
              "Plugin Management",
              <article className="action-panel">
        {!activeStore ? <p className="muted">Select a site first.</p> : null}
        {activeStore && !activeStore.hasWordPressAccess ? <p className="muted">This site is Woo only.</p> : null}
        {plugins ? <p className="muted">{plugins.message}</p> : null}

        {plugins?.supported ? (
          <form className="plugin-install" onSubmit={(event) => void onInstallPlugin(event)}>
            <input
              type="text"
              value={pluginSlug}
              onChange={(event) => setPluginSlug(event.target.value)}
              placeholder="Install plugin by slug"
              required
            />
            <button type="submit" disabled={isLoading || !activeStore || !activeStore.hasWordPressAccess}>
              Install
            </button>
          </form>
        ) : null}

        {plugins?.supported ? (
          <div className="plugin-bulk-panel">
            <input
              type="text"
              value={pluginsSearchTerm}
              onChange={(event) => setPluginsSearchTerm(event.target.value)}
              placeholder="Filter plugins by name, file, status"
            />
            <div className="inline-row">
              <strong>
                Selected: {selectedPluginKeys.length} · Showing {Math.min(filteredPlugins.length, visiblePluginCount)} /{" "}
                {filteredPlugins.length}
              </strong>
              <button type="button" onClick={onToggleAllPlugins} disabled={isLoading}>
                {plugins.plugins.length > 0 && selectedPluginKeys.length === plugins.plugins.length ? "Clear All" : "Select All"}
              </button>
            </div>
            <div className="inline-actions">
              <button type="button" onClick={() => void onBulkPluginStatus("active")} disabled={isLoading || selectedPluginKeys.length === 0}>
                Activate Selected
              </button>
              <button type="button" onClick={() => void onBulkPluginStatus("inactive")} disabled={isLoading || selectedPluginKeys.length === 0}>
                Deactivate Selected
              </button>
              <button type="button" onClick={() => void onBulkPluginUpdate()} disabled={isLoading || selectedPluginKeys.length === 0}>
                Update Selected
              </button>
              <button type="button" onClick={() => void onBulkPluginDelete()} disabled={isLoading || selectedPluginKeys.length === 0}>
                Delete Selected
              </button>
            </div>
            {pluginStatusUndo.length > 0 ? (
              <div className="plugin-undo-list">
                {pluginStatusUndo.map((entry) => (
                  <div key={`${entry.plugin}-${entry.expiresAt}`} className="inline-row">
                    <small>
                      {entry.plugin} {"->"} {entry.previousStatus} (undo until{" "}
                      {new Date(entry.expiresAt).toLocaleTimeString()})
                    </small>
                    <button type="button" onClick={() => void onUndoPluginStatus(entry)} disabled={isLoading}>
                      Undo
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="stack-list">
          {filteredPlugins.slice(0, visiblePluginCount).map((plugin) => (
            <div className="stack-item plugin-item" key={plugin.plugin}>
              <div>
                <label className="plugin-select">
                  <input
                    type="checkbox"
                    checked={selectedPluginKeys.includes(plugin.plugin)}
                    onChange={() => onTogglePluginSelection(plugin.plugin)}
                  />
                  <span>Select</span>
                </label>
                <strong>{plugin.name}</strong>
                <small>
                  {plugin.plugin} · v{plugin.version ?? "unknown"}
                </small>
              </div>
              <div className="plugin-actions">
                {plugin.status === "inactive" ? (
                  <button type="button" onClick={() => void onSetPluginStatus(plugin.plugin, "active")} disabled={isLoading}>
                    Activate
                  </button>
                ) : (
                  <button type="button" onClick={() => void onSetPluginStatus(plugin.plugin, "inactive")} disabled={isLoading}>
                    Deactivate
                  </button>
                )}
                <button type="button" onClick={() => void onUpdatePlugin(plugin.plugin)} disabled={isLoading}>
                  Update
                </button>
                <button type="button" onClick={() => void onDeletePlugin(plugin.plugin)} disabled={isLoading}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
        {filteredPlugins.length > visiblePluginCount ? (
          <button type="button" className="btn btn-muted" onClick={() => setVisiblePluginCount((prev) => prev + 80)}>
            Load More Plugins
          </button>
        ) : null}
              </article>,
              "plugin-management"
            );
          }
          return null;
        })}
      </section>
    </>
  );

  if (showConnectForm && stores.length === 0) {
    return (
      <main className={`page ${mode === "site" ? "theme-site" : "theme-store"} connector-screen`}>
        <header className="brand-header centered-brand">
          <div className="logo-coin">QW</div>
          <div className="logo-text">
            <span className="logo-main">Quick <strong>Woo</strong></span>
            <span className="logo-sub">DESKTOP</span>
          </div>
        </header>
        <article className="connect-card connect-card-standalone">
          <h2>Connect a Site</h2>
          <form onSubmit={(event) => void onConnectStore(event)} className="form-grid">
            <label>
              Name of Site
              <input
                type="text"
                value={form.storeName}
                onChange={(event) => setForm((prev) => ({ ...prev, storeName: event.target.value }))}
                required
              />
            </label>
            <label>
              Site URL
              <input
                type="url"
                value={form.storeUrl}
                onChange={(event) => setForm((prev) => ({ ...prev, storeUrl: event.target.value }))}
                required
              />
            </label>
            <label>
              Woo Consumer Key
              <input
                type="text"
                value={form.consumerKey}
                onChange={(event) => setForm((prev) => ({ ...prev, consumerKey: event.target.value }))}
                required
              />
            </label>
            <label>
              Woo Consumer Secret
              <input
                type="password"
                value={form.consumerSecret}
                onChange={(event) => setForm((prev) => ({ ...prev, consumerSecret: event.target.value }))}
                required
              />
            </label>
            <label>
              WP User Name
              <input
                type="text"
                value={form.wpUsername}
                onChange={(event) => setForm((prev) => ({ ...prev, wpUsername: event.target.value }))}
              />
            </label>
            <label>
              WP App Password
              <input
                type="password"
                value={form.wpApplicationPassword}
                onChange={(event) => setForm((prev) => ({ ...prev, wpApplicationPassword: event.target.value }))}
              />
            </label>
            <button type="submit" className="connect-btn" disabled={isLoading}>
              {isLoading ? "Connecting..." : "Connect"}
            </button>
          </form>
          {status ? <p className="status ok">{status}</p> : null}
          {error ? <p className="status error">{error}</p> : null}
        </article>
      </main>
    );
  }

  return (
    <main className={`page ${mode === "site" ? "theme-site" : "theme-store"}`}>
      <div className={`app-shell dashboard-shell ${showConnectForm && stores.length > 0 ? "is-blurred" : ""}`}>
        <section className="workspace">
          <div className="top-shell">
            <div className="top-shell-row top-shell-primary">
              <header className="brand-header top-brand">
                <div className="logo-coin">QW</div>
                <div className="logo-text">
                  <span className="logo-main">Quick <strong>Woo</strong></span>
                  <span className="logo-sub">DESKTOP</span>
                </div>
              </header>
              <input
                ref={quickFindInputRef}
                type="text"
                className="toolbar-search"
                value={quickFindQuery}
                onChange={(event) => setQuickFindQuery(event.target.value)}
                placeholder="Quick find (Cmd/Ctrl + K)"
              />
            </div>
            <div className="top-shell-row top-shell-controls">
              <div className="top-controls-left">
                <button type="button" className="toolbar-btn toolbar-tools" onClick={() => setShowToolStrip((prev) => !prev)}>
                  {showToolStrip ? "×" : "◦"}
                </button>
                <button
                  type="button"
                  className={showSectionVisibilityMenu ? "mode-pill section-menu-toggle active" : "mode-pill section-menu-toggle"}
                  onClick={() => setShowSectionVisibilityMenu((prev) => !prev)}
                >
                  Sections
                </button>
                <button
                  type="button"
                  className={showDiagnostics ? "mode-pill diagnostics-toggle active" : "mode-pill diagnostics-toggle"}
                  onClick={() => setShowDiagnostics((prev) => !prev)}
                >
                  Diagnostics
                </button>
                <button type="button" className={mode === "site" ? "mode-btn active" : "mode-btn"} onClick={() => setMode("site")}>
                  Site Mode
                </button>
                <button type="button" className={mode === "store" ? "mode-btn active" : "mode-btn"} onClick={() => setMode("store")}>
                  Store Mode
                </button>
                <button
                  type="button"
                  className={focusLayoutEnabled ? "mode-pill focus-toggle active" : "mode-pill focus-toggle"}
                  onClick={() => setFocusLayoutEnabled((prev) => !prev)}
                >
                  {focusLayoutEnabled ? "Focus Off" : "Focus On"}
                </button>
                <button
                  type="button"
                  className="mode-pill refresh-connection-btn"
                  onClick={() => void onRefreshConnection()}
                  disabled={!activeStore || isLoading}
                >
                  {isLoading ? "Refreshing..." : "Refresh Connection"}
                </button>
              </div>
              <div className="top-right-controls">
                <div className="connected-site-dropdown">
                  <button
                    type="button"
                    className="mode-pill connected-site-btn"
                    onClick={() => setShowConnectedSitesMenu((prev) => !prev)}
                  >
                    {activeStore?.storeName ?? "No Site"} ▾
                  </button>
                  {showConnectedSitesMenu ? (
                    <div className="connected-site-menu">
                      <strong>Connected Sites</strong>
                      <div className="stack-list">
                        {stores.map((store) => (
                          <button
                            key={`top-site-${store.id}`}
                            type="button"
                            className={store.id === activeStoreId ? "store-btn active" : "store-btn"}
                            onClick={() => {
                              setActiveStoreId(store.id);
                              setShowConnectedSitesMenu(false);
                            }}
                          >
                            <strong>{store.storeName}</strong>
                            <small>{store.hasWordPressAccess ? "WP enabled" : "Woo only"}</small>
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          setShowConnectedSitesMenu(false);
                          setShowConnectForm(true);
                        }}
                      >
                        Connect Another Site
                      </button>
                    </div>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="mode-pill top-site-action-btn"
                  onClick={() => {
                    setShowConnectedSitesMenu(false);
                    setShowConnectForm(true);
                  }}
                >
                  Connect Site
                </button>
                <button
                  type="button"
                  className="mode-pill top-site-action-btn disconnect-site-btn"
                  onClick={() => void onDisconnectStore()}
                  disabled={!activeStore || isDisconnecting}
                >
                  {isDisconnecting ? "Disconnecting..." : "Disconnect Site"}
                </button>
              </div>
            </div>
          </div>
          {showSectionVisibilityMenu ? (
            <div className="section-visibility-menu">
              <strong>Show / Hide Sections ({mode === "site" ? "Site Mode" : "Store Mode"})</strong>
              <div className="section-visibility-grid">
                {normalizeSectionOrder(mode === "site" ? siteSectionOrder : storeSectionOrder, mode === "site" ? DEFAULT_SITE_SECTION_ORDER : DEFAULT_STORE_SECTION_ORDER).map((id) => (
                  <label key={`vis-${mode}-${id}`}>
                    <input
                      type="checkbox"
                      checked={!isSectionHidden(mode, id) || id === "notifications" || id === "store-snapshot" || id === "site-snapshot"}
                      disabled={id === "notifications" || id === "store-snapshot" || id === "site-snapshot"}
                      onChange={() => toggleSectionVisibility(mode, id)}
                    />{" "}
                    {id.replace(/-/g, " ")}
                  </label>
                ))}
              </div>
            </div>
          ) : null}
          {showToolStrip ? (
            <div className="tool-strip-panel">
              <div className="icon-strip">
                {(mode === "site" ? siteIcons : storeIcons).map((icon) => (
                  <button
                    key={icon.key}
                    type="button"
                    className="tool-icon"
                    title={icon.label}
                    aria-label={icon.label}
                    onClick={() => void onToolbarPluginClick(icon)}
                    disabled={!activeStore || isLoading}
                  >
                    <img src={icon.src} alt={icon.label} />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {mode === "store" ? renderStoreMode() : renderSiteMode()}

          {status ? <p className="status ok">{status}</p> : null}
          {error ? <p className="status error">{error}</p> : null}
        </section>
      </div>
      {showConnectForm && stores.length > 0 ? (
        <div className="connect-overlay">
          <article className="connect-card connect-card-standalone connect-modal">
            <div className="inline-row">
              <h2>Connect a Site</h2>
              <button type="button" className="btn btn-muted" onClick={() => setShowConnectForm(false)}>
                Close
              </button>
            </div>
            <small>Plan limit: {PLAN_LIMITS[planTier]} sites (testing build allows up to 5).</small>
            <form onSubmit={(event) => void onConnectStore(event)} className="form-grid">
              <label>
                Name of Site
                <input
                  type="text"
                  value={form.storeName}
                  onChange={(event) => setForm((prev) => ({ ...prev, storeName: event.target.value }))}
                  required
                />
              </label>
              <label>
                Site URL
                <input
                  type="url"
                  value={form.storeUrl}
                  onChange={(event) => setForm((prev) => ({ ...prev, storeUrl: event.target.value }))}
                  required
                />
              </label>
              <label>
                Woo Consumer Key
                <input
                  type="text"
                  value={form.consumerKey}
                  onChange={(event) => setForm((prev) => ({ ...prev, consumerKey: event.target.value }))}
                  required
                />
              </label>
              <label>
                Woo Consumer Secret
                <input
                  type="password"
                  value={form.consumerSecret}
                  onChange={(event) => setForm((prev) => ({ ...prev, consumerSecret: event.target.value }))}
                  required
                />
              </label>
              <label>
                WP User Name
                <input
                  type="text"
                  value={form.wpUsername}
                  onChange={(event) => setForm((prev) => ({ ...prev, wpUsername: event.target.value }))}
                />
              </label>
              <label>
                WP App Password
                <input
                  type="password"
                  value={form.wpApplicationPassword}
                  onChange={(event) => setForm((prev) => ({ ...prev, wpApplicationPassword: event.target.value }))}
                />
              </label>
              <button type="submit" className="connect-btn" disabled={isLoading}>
                {isLoading ? "Connecting..." : "Connect"}
              </button>
            </form>
          </article>
        </div>
      ) : null}
      {pendingExtensionInstall ? (
        <div className="connect-overlay">
          <article className="connect-card connect-card-standalone connect-modal">
            <h2>Install Extension</h2>
            <p>
              <strong>{pendingExtensionInstall.label}</strong>
            </p>
            <p className="muted">{pendingExtensionInstall.subtitle}</p>
            <p className="muted">
              This extension is bundled in QuickWoo. Install now so it can communicate through Quick Connector.
            </p>
            <div className="inline-actions">
              <button type="button" className="btn btn-primary" onClick={() => void onInstallExtensionAndOpen()}>
                Install & Open
              </button>
              <button type="button" className="btn btn-muted" onClick={() => setPendingExtensionInstall(null)}>
                Cancel
              </button>
            </div>
          </article>
        </div>
      ) : null}
    </main>
  );
};
