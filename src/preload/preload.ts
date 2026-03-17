import { contextBridge, ipcRenderer } from "electron";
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
} from "../shared/types.js";

type QuickWooApi = {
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
  invokeConnectorModuleAction: (storeId: string, module: string, action: string, payload?: Record<string, unknown>) => Promise<ConnectorModuleActionResult>;
  saveCsvBase64: (filename: string, csvBase64: string) => Promise<{ saved: boolean; filePath?: string }>;
};

const api: QuickWooApi = {
  connectStore: async (input) => ipcRenderer.invoke("stores:connect", input),
  listStores: async () => ipcRenderer.invoke("stores:list"),
  disconnectStore: async (storeId) => ipcRenderer.invoke("stores:disconnect", storeId),
  getDashboardStats: async (storeId) => ipcRenderer.invoke("dashboard:stats", storeId),
  getRecentOrders: async (storeId) => ipcRenderer.invoke("orders:recent", storeId),
  getSiteContent: async (storeId) => ipcRenderer.invoke("site:content", storeId),
  getSitePlugins: async (storeId) => ipcRenderer.invoke("site:plugins", storeId),
  setSitePluginStatus: async (storeId, input) => ipcRenderer.invoke("site:plugins:set-status", storeId, input),
  installSitePlugin: async (storeId, input) => ipcRenderer.invoke("site:plugins:install", storeId, input),
  updateSitePlugin: async (storeId, input) => ipcRenderer.invoke("site:plugins:update", storeId, input),
  deleteSitePlugin: async (storeId, input) => ipcRenderer.invoke("site:plugins:delete", storeId, input),
  getConnectorHealth: async (storeId) => ipcRenderer.invoke("connector:health", storeId),
  getConnectorModules: async (storeId) => ipcRenderer.invoke("connector:modules", storeId),
  getConnectorModuleCatalog: async (storeId) => ipcRenderer.invoke("connector:module-catalog", storeId),
  getConnectorAuditLog: async (storeId) => ipcRenderer.invoke("connector:audit-log", storeId),
  invokeConnectorModuleAction: async (storeId, module, action, payload) =>
    ipcRenderer.invoke("connector:module-action", storeId, { module, action, payload }),
  saveCsvBase64: async (filename, csvBase64) => ipcRenderer.invoke("files:save-csv-base64", { filename, csvBase64 })
};

contextBridge.exposeInMainWorld("quickwoo", api);
