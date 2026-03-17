import { dialog, ipcMain } from "electron";
import { writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { z } from "zod";
import { CredentialStore } from "./credential-store.js";
import { DatabaseService } from "./database.js";
import { WooClient } from "./woo-client.js";
import { WordPressClient } from "./wordpress-client.js";
import {
  ConnectorAuthSchema,
  ConnectorAuditLogSchema,
  ConnectorHealthSchema,
  ConnectorModuleActionInputSchema,
  ConnectorModuleActionResultSchema,
  ConnectorModuleCatalogSchema,
  ConnectorModulesSchema,
  DashboardStatsSchema,
  PluginActionInputSchema,
  PluginDeleteResultSchema,
  PluginInstallInputSchema,
  PluginListResultSchema,
  PluginSetStatusInputSchema,
  SiteContentSchema,
  StoreConnectionInputSchema,
  StoreConnectionResultSchema,
  StoreDisconnectResultSchema,
  StoreRecordSchema,
  WpPluginSchema,
  WooApiOrderSchema
} from "../shared/types.js";

const storeIdSchema = z.string().min(1);

const normalizeOptional = (value: string | undefined): string | undefined => {
  if (value === undefined) {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

export const registerIpcHandlers = (
  databaseService: DatabaseService,
  credentialStore: CredentialStore,
  wooClient: WooClient,
  wordPressClient: WordPressClient
): void => {
  ipcMain.handle("stores:connect", async (_, rawInput) => {
    const input = StoreConnectionInputSchema.parse(rawInput);

    await wooClient.validateConnection(input.storeUrl, {
      consumerKey: input.consumerKey,
      consumerSecret: input.consumerSecret
    });

    const wpUsername = normalizeOptional(input.wpUsername);
    const wpApplicationPassword = normalizeOptional(input.wpApplicationPassword);
    const hasWordPressCreds = Boolean(wpUsername && wpApplicationPassword);
    const existingStores = await databaseService.listStores();
    const existingStore = existingStores.find((item) => item.storeUrl === input.storeUrl);
    const existingCreds = existingStore
      ? await credentialStore.getStoreCredentials(existingStore.id).catch(() => null)
      : null;
    const effectiveWordPressCreds = hasWordPressCreds
      ? {
          username: wpUsername!,
          applicationPassword: wpApplicationPassword!
        }
      : existingCreds?.wordpress ?? null;

    if ((wpUsername && !wpApplicationPassword) || (!wpUsername && wpApplicationPassword)) {
      throw new Error("To enable Site mode, provide both WordPress Username and Application Password.");
    }

    if (effectiveWordPressCreds) {
      await wordPressClient.validateConnection(input.storeUrl, effectiveWordPressCreds);
      const connectorHealth = await wordPressClient.getConnectorHealth(input.storeUrl);
      ConnectorHealthSchema.parse(connectorHealth);
      const connectorAuth = await wordPressClient.getConnectorAuth(input.storeUrl, effectiveWordPressCreds);
      ConnectorAuthSchema.parse(connectorAuth);
    }

    const storeRecord = await databaseService.upsertStore({
      storeName: input.storeName,
      storeUrl: input.storeUrl,
      hasWordPressAccess: Boolean(effectiveWordPressCreds)
    });

    await credentialStore.upsertStoreCredentials(storeRecord.id, {
      woo: {
        consumerKey: input.consumerKey,
        consumerSecret: input.consumerSecret
      },
      wordpress: effectiveWordPressCreds
    });

    return StoreConnectionResultSchema.parse({
      ok: true,
      message: effectiveWordPressCreds
        ? "WooCommerce and WordPress connections successful."
        : "WooCommerce connected. Add WordPress credentials to enable Site mode.",
      store: storeRecord
    });
  });

  ipcMain.handle("stores:list", async () => {
    const stores = await databaseService.listStores();
    const hydrated = await Promise.all(
      stores.map(async (store) => {
        const creds = await credentialStore.getStoreCredentials(store.id).catch(() => null);
        return {
          ...store,
          hasWordPressAccess: Boolean(creds?.wordpress)
        };
      })
    );

    return z.array(StoreRecordSchema).parse(hydrated);
  });

  ipcMain.handle("stores:disconnect", async (_, rawStoreId) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      return StoreDisconnectResultSchema.parse({
        ok: false,
        message: "Site not found. It may already be disconnected."
      });
    }

    await credentialStore.removeStoreCredentials(storeId).catch(() => false);
    const removed = await databaseService.removeStore(storeId);

    return StoreDisconnectResultSchema.parse({
      ok: removed,
      message: removed ? `Disconnected ${store.storeName}.` : "Could not disconnect site.",
      disconnectedStoreId: removed ? storeId : undefined
    });
  });

  ipcMain.handle("dashboard:stats", async (_, rawStoreId) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    const stats = creds.wordpress
      ? await wordPressClient.getConnectorDashboardStats(store.storeUrl, creds.wordpress)
      : await wooClient.getDashboardStats(store.storeUrl, creds.woo);
    return DashboardStatsSchema.parse(stats);
  });

  ipcMain.handle("orders:recent", async (_, rawStoreId) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    const orders = creds.wordpress
      ? await wordPressClient.getConnectorRecentOrders(store.storeUrl, creds.wordpress)
      : await wooClient.getRecentOrders(store.storeUrl, creds.woo);
    return z.array(WooApiOrderSchema).parse(orders);
  });

  ipcMain.handle("site:content", async (_, rawStoreId) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    if (!creds.wordpress) {
      throw new Error("WordPress credentials are not configured for this store.");
    }

    const content = await wordPressClient.getConnectorSiteContent(store.storeUrl, creds.wordpress);
    return SiteContentSchema.parse(content);
  });

  ipcMain.handle("site:plugins", async (_, rawStoreId) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    if (!creds.wordpress) {
      throw new Error("WordPress credentials are not configured for this store.");
    }

    const plugins = await wordPressClient.listPlugins(store.storeUrl, creds.wordpress);
    return PluginListResultSchema.parse(plugins);
  });

  ipcMain.handle("site:plugins:set-status", async (_, rawStoreId, rawInput) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const input = PluginSetStatusInputSchema.parse(rawInput);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    if (!creds.wordpress) {
      throw new Error("WordPress credentials are not configured for this store.");
    }

    const plugin = await wordPressClient.setPluginStatus(store.storeUrl, creds.wordpress, input);
    return WpPluginSchema.parse(plugin);
  });

  ipcMain.handle("site:plugins:install", async (_, rawStoreId, rawInput) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const input = PluginInstallInputSchema.parse(rawInput);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    if (!creds.wordpress) {
      throw new Error("WordPress credentials are not configured for this store.");
    }

    const plugin = await wordPressClient.installPlugin(store.storeUrl, creds.wordpress, input);
    return WpPluginSchema.parse(plugin);
  });

  ipcMain.handle("site:plugins:update", async (_, rawStoreId, rawInput) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const input = PluginActionInputSchema.parse(rawInput);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    if (!creds.wordpress) {
      throw new Error("WordPress credentials are not configured for this store.");
    }

    const plugin = await wordPressClient.updatePlugin(store.storeUrl, creds.wordpress, input);
    return WpPluginSchema.parse(plugin);
  });

  ipcMain.handle("site:plugins:delete", async (_, rawStoreId, rawInput) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const input = PluginActionInputSchema.parse(rawInput);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    if (!creds.wordpress) {
      throw new Error("WordPress credentials are not configured for this store.");
    }

    const result = await wordPressClient.deletePlugin(store.storeUrl, creds.wordpress, input);
    return PluginDeleteResultSchema.parse(result);
  });

  ipcMain.handle("connector:module-catalog", async (_, rawStoreId) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    if (!creds.wordpress) {
      throw new Error("WordPress credentials are not configured for this store.");
    }

    const catalog = await wordPressClient.getConnectorModuleCatalog(store.storeUrl, creds.wordpress);
    return ConnectorModuleCatalogSchema.parse(catalog);
  });

  ipcMain.handle("connector:audit-log", async (_, rawStoreId) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    if (!creds.wordpress) {
      throw new Error("WordPress credentials are not configured for this store.");
    }

    const audit = await wordPressClient.getConnectorAuditLog(store.storeUrl, creds.wordpress);
    return ConnectorAuditLogSchema.parse(audit);
  });

  ipcMain.handle("connector:module-action", async (_, rawStoreId, rawInput) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const input = ConnectorModuleActionInputSchema.parse(rawInput);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    if (!creds.wordpress) {
      throw new Error("WordPress credentials are not configured for this store.");
    }

    const result = await wordPressClient.invokeConnectorModuleAction(store.storeUrl, creds.wordpress, input);
    return ConnectorModuleActionResultSchema.parse(result);
  });

  ipcMain.handle("files:save-csv-base64", async (_, rawInput) => {
    const input = z
      .object({
        filename: z.string().min(1),
        csvBase64: z.string().min(1)
      })
      .parse(rawInput);

    const csvContent = Buffer.from(input.csvBase64, "base64").toString("utf8");
    const normalizedFilename = basename(input.filename.endsWith(".csv") ? input.filename : `${input.filename}.csv`);

    try {
      const saveResult = await dialog.showSaveDialog({
        title: "Save CSV Export",
        defaultPath: normalizedFilename,
        filters: [{ name: "CSV", extensions: ["csv"] }]
      });

      if (!saveResult.canceled && saveResult.filePath) {
        await writeFile(saveResult.filePath, csvContent, "utf8");
        return { saved: true, filePath: saveResult.filePath };
      }
    } catch {
      // Fall back to Downloads if native save dialog fails.
    }

    const fallbackPath = join(homedir(), "Downloads", normalizedFilename);
    await writeFile(fallbackPath, csvContent, "utf8");
    return { saved: true, filePath: fallbackPath, autoSaved: true };
  });

  ipcMain.handle("connector:health", async (_, rawStoreId) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const health = await wordPressClient.getConnectorHealth(store.storeUrl);
    return ConnectorHealthSchema.parse(health);
  });

  ipcMain.handle("connector:modules", async (_, rawStoreId) => {
    const storeId = storeIdSchema.parse(rawStoreId);
    const stores = await databaseService.listStores();
    const store = stores.find((item) => item.id === storeId);

    if (!store) {
      throw new Error(`Unknown store id: ${storeId}`);
    }

    const creds = await credentialStore.getStoreCredentials(storeId);
    if (!creds.wordpress) {
      throw new Error("WordPress credentials are not configured for this store.");
    }

    const modules = await wordPressClient.getConnectorModules(store.storeUrl, creds.wordpress);
    return ConnectorModulesSchema.parse(modules);
  });
};
