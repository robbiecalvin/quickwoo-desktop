import { z } from "zod";

export const StoreConnectionInputSchema = z.object({
  storeUrl: z.url(),
  storeName: z.string().min(1).max(80),
  consumerKey: z.string().min(1),
  consumerSecret: z.string().min(1),
  wpUsername: z.string().optional(),
  wpApplicationPassword: z.string().optional()
});

export type StoreConnectionInput = z.infer<typeof StoreConnectionInputSchema>;

export const StoreRecordSchema = z.object({
  id: z.string(),
  storeName: z.string(),
  storeUrl: z.url(),
  hasWordPressAccess: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string()
});

export type StoreRecord = z.infer<typeof StoreRecordSchema>;

export const StoreConnectionResultSchema = z.object({
  ok: z.boolean(),
  message: z.string(),
  store: StoreRecordSchema.optional()
});

export type StoreConnectionResult = z.infer<typeof StoreConnectionResultSchema>;

export const StoreDisconnectResultSchema = z.object({
  ok: z.boolean(),
  message: z.string(),
  disconnectedStoreId: z.string().optional()
});

export type StoreDisconnectResult = z.infer<typeof StoreDisconnectResultSchema>;

export const DashboardStatsSchema = z.object({
  openOrders: z.number().int().nonnegative(),
  processingOrders: z.number().int().nonnegative(),
  totalProducts: z.number().int().nonnegative(),
  lowStockProducts: z.number().int().nonnegative(),
  revenueToday: z.number().nonnegative().optional(),
  revenue7d: z.number().nonnegative().optional(),
  ordersToday: z.number().int().nonnegative().optional(),
  orders7d: z.number().int().nonnegative().optional(),
  averageOrderValue7d: z.number().nonnegative().optional(),
  refundRate7d: z.number().nonnegative().optional(),
  currency: z.string().optional(),
  customerInsights: z
    .object({
      newCustomers30d: z.number().int().nonnegative(),
      returningCustomers30d: z.number().int().nonnegative(),
      highLtvCustomers: z.array(
        z.object({
          email: z.string(),
          name: z.string(),
          totalSpend: z.number().nonnegative(),
          orders: z.number().int().nonnegative()
        })
      ),
      churnRiskCustomers: z.array(
        z.object({
          email: z.string(),
          name: z.string(),
          daysSinceLastOrder: z.number().int().nonnegative(),
          orders: z.number().int().nonnegative(),
          totalSpend: z.number().nonnegative()
        })
      ),
      anomalies7d: z.array(
        z.object({
          type: z.string(),
          count: z.number().int().nonnegative(),
          ratePercent: z.number().nonnegative(),
          severity: z.string(),
          detail: z.string()
        })
      )
    })
    .optional()
});

export type DashboardStats = z.infer<typeof DashboardStatsSchema>;

export const WooApiOrderSchema = z.object({
  id: z.number(),
  status: z.string(),
  date_created: z.string(),
  total: z.string(),
  currency: z.string(),
  billing: z.object({
    first_name: z.string(),
    last_name: z.string()
  })
});

export type WooApiOrder = z.infer<typeof WooApiOrderSchema>;

export const WpPostSchema = z.object({
  id: z.number(),
  date: z.string(),
  status: z.string(),
  link: z.string(),
  title: z.object({ rendered: z.string() })
});

export type WpPost = z.infer<typeof WpPostSchema>;

export const WpPageSchema = z.object({
  id: z.number(),
  date: z.string(),
  status: z.string(),
  link: z.string(),
  title: z.object({ rendered: z.string() })
});

export type WpPage = z.infer<typeof WpPageSchema>;

export const WpMediaSchema = z.object({
  id: z.number(),
  date: z.string(),
  media_type: z.string(),
  source_url: z.string(),
  title: z.object({ rendered: z.string() })
});

export type WpMedia = z.infer<typeof WpMediaSchema>;

export const SiteContentSchema = z.object({
  recentPosts: z.array(WpPostSchema),
  recentPages: z.array(WpPageSchema),
  recentMedia: z.array(WpMediaSchema),
  summary: z
    .object({
      totalPosts: z.number().int().nonnegative(),
      publishedPosts: z.number().int().nonnegative(),
      draftPosts: z.number().int().nonnegative(),
      totalPages: z.number().int().nonnegative(),
      publishedPages: z.number().int().nonnegative(),
      draftPages: z.number().int().nonnegative(),
      totalMedia: z.number().int().nonnegative(),
      lastEditedUtc: z.string()
    })
    .optional()
});

export type SiteContent = z.infer<typeof SiteContentSchema>;

export const WpPluginSchema = z.object({
  plugin: z.string(),
  name: z.string(),
  version: z.string().optional(),
  status: z.enum(["active", "inactive"])
});

export type WpPlugin = z.infer<typeof WpPluginSchema>;

export const PluginListResultSchema = z.object({
  supported: z.boolean(),
  message: z.string(),
  plugins: z.array(WpPluginSchema)
});

export type PluginListResult = z.infer<typeof PluginListResultSchema>;

export const PluginSetStatusInputSchema = z.object({
  plugin: z.string().min(1),
  status: z.enum(["active", "inactive"])
});

export type PluginSetStatusInput = z.infer<typeof PluginSetStatusInputSchema>;

export const PluginInstallInputSchema = z.object({
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/i, "Plugin slug may contain only letters, numbers, and hyphens."),
  status: z.enum(["active", "inactive"]).default("inactive")
});

export type PluginInstallInput = z.infer<typeof PluginInstallInputSchema>;

export const PluginActionInputSchema = z.object({
  plugin: z.string().min(1)
});

export type PluginActionInput = z.infer<typeof PluginActionInputSchema>;

export const PluginDeleteResultSchema = z.object({
  ok: z.boolean(),
  message: z.string(),
  plugin: z.string()
});

export type PluginDeleteResult = z.infer<typeof PluginDeleteResultSchema>;

export const ConnectorHealthSchema = z.object({
  ok: z.literal(true),
  plugin: z.literal("quick-connector"),
  version: z.string(),
  wordpressVersion: z.string(),
  phpVersion: z.string(),
  siteUrl: z.string(),
  wooActive: z.boolean(),
  timestamp: z.string()
});

export type ConnectorHealth = z.infer<typeof ConnectorHealthSchema>;

export const ConnectorAuthSchema = z.object({
  ok: z.literal(true),
  user: z.object({
    id: z.number(),
    login: z.string(),
    email: z.string(),
    displayName: z.string()
  }),
  capabilities: z.object({
    manageOptions: z.boolean(),
    activatePlugins: z.boolean(),
    installPlugins: z.boolean(),
    updatePlugins: z.boolean()
  })
});

export type ConnectorAuth = z.infer<typeof ConnectorAuthSchema>;

export const ConnectorModuleSchema = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  version: z.string(),
  enabled: z.boolean()
});

export type ConnectorModule = z.infer<typeof ConnectorModuleSchema>;

export const ConnectorModulesSchema = z.object({
  ok: z.literal(true),
  count: z.number().int().nonnegative(),
  modules: z.array(ConnectorModuleSchema)
});

export type ConnectorModules = z.infer<typeof ConnectorModulesSchema>;

export const ConnectorModuleCatalogSchema = z.object({
  ok: z.literal(true),
  siteModules: z.array(z.object({ slug: z.string(), name: z.string(), enabled: z.boolean() })),
  storeModules: z.array(z.object({ slug: z.string(), name: z.string(), enabled: z.boolean() }))
});

export type ConnectorModuleCatalog = z.infer<typeof ConnectorModuleCatalogSchema>;

export const ConnectorModuleActionInputSchema = z.object({
  module: z.string().min(1),
  action: z.string().min(1),
  payload: z.record(z.string(), z.unknown()).optional()
});

export type ConnectorModuleActionInput = z.infer<typeof ConnectorModuleActionInputSchema>;

export const ConnectorModuleActionResultSchema = z.object({
  ok: z.boolean(),
  schemaVersion: z.string(),
  module: z.string(),
  action: z.string(),
  message: z.string(),
  payload: z.record(z.string(), z.unknown()).optional()
});

export type ConnectorModuleActionResult = z.infer<typeof ConnectorModuleActionResultSchema>;

export const ConnectorAuditEventSchema = z.object({
  timestamp: z.string(),
  scope: z.string(),
  outcome: z.string(),
  userId: z.number().int().nonnegative(),
  userLogin: z.string(),
  ip: z.string(),
  context: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
});

export type ConnectorAuditEvent = z.infer<typeof ConnectorAuditEventSchema>;

export const ConnectorAuditLogSchema = z.object({
  ok: z.literal(true),
  count: z.number().int().nonnegative(),
  events: z.array(ConnectorAuditEventSchema)
});

export type ConnectorAuditLog = z.infer<typeof ConnectorAuditLogSchema>;
