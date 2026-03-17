import type {
  ConnectorAuditLog,
  ConnectorHealth,
  ConnectorModuleActionResult,
  ConnectorModuleCatalog,
  ConnectorModules,
  DashboardStats,
  PluginActionInput,
  PluginDeleteResult,
  PluginInstallInput,
  PluginListResult,
  PluginSetStatusInput,
  SiteContent,
  StoreConnectionInput,
  StoreConnectionResult,
  StoreDisconnectResult,
  StoreRecord,
  WooApiOrder,
  WpPlugin
} from "../shared/types";

declare global {
  interface Window {
    quickwoo: {
      connectStore: (input: StoreConnectionInput) => Promise<StoreConnectionResult>;
      listStores: () => Promise<StoreRecord[]>;
      disconnectStore: (storeId: string) => Promise<StoreDisconnectResult>;
      getDashboardStats: (storeId: string) => Promise<DashboardStats>;
      getRecentOrders: (storeId: string) => Promise<WooApiOrder[]>;
      getSiteContent: (storeId: string) => Promise<SiteContent>;
      getSitePlugins: (storeId: string) => Promise<PluginListResult>;
      setSitePluginStatus: (storeId: string, input: PluginSetStatusInput) => Promise<WpPlugin>;
      installSitePlugin: (storeId: string, input: PluginInstallInput) => Promise<WpPlugin>;
      updateSitePlugin: (storeId: string, input: PluginActionInput) => Promise<WpPlugin>;
      deleteSitePlugin: (storeId: string, input: PluginActionInput) => Promise<PluginDeleteResult>;
      getConnectorHealth: (storeId: string) => Promise<ConnectorHealth>;
      getConnectorModules: (storeId: string) => Promise<ConnectorModules>;
      getConnectorModuleCatalog: (storeId: string) => Promise<ConnectorModuleCatalog>;
      getConnectorAuditLog: (storeId: string) => Promise<ConnectorAuditLog>;
      invokeConnectorModuleAction: (
        storeId: string,
        module: string,
        action: string,
        payload?: Record<string, unknown>
      ) => Promise<ConnectorModuleActionResult>;
      saveCsvBase64: (filename: string, csvBase64: string) => Promise<{ saved: boolean; filePath?: string }>;
    };
  }
}

export {};
