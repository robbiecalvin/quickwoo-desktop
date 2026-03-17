import type {
  ConnectorAuth,
  ConnectorAuditLog,
  ConnectorHealth,
  ConnectorModuleActionInput,
  ConnectorModuleActionResult,
  ConnectorModuleCatalog,
  ConnectorModules,
  PluginActionInput,
  PluginDeleteResult,
  DashboardStats,
  PluginInstallInput,
  PluginListResult,
  PluginSetStatusInput,
  SiteContent,
  WooApiOrder,
  WpMedia,
  WpPage,
  WpPlugin,
  WpPost
} from "../shared/types.js";
import {
  ConnectorAuthSchema,
  ConnectorAuditLogSchema,
  ConnectorHealthSchema,
  ConnectorModuleActionInputSchema,
  ConnectorModuleActionResultSchema,
  ConnectorModuleCatalogSchema,
  ConnectorModulesSchema,
  PluginActionInputSchema,
  PluginDeleteResultSchema,
  DashboardStatsSchema,
  PluginInstallInputSchema,
  PluginListResultSchema,
  PluginSetStatusInputSchema,
  SiteContentSchema,
  WooApiOrderSchema,
  WpMediaSchema,
  WpPageSchema,
  WpPluginSchema,
  WpPostSchema
} from "../shared/types.js";
import type { WordPressCredentials } from "./credential-store.js";

const normalizeBaseUrl = (url: string): string => {
  const parsed = new URL(url);
  const normalizedPath = parsed.pathname.endsWith("/") ? parsed.pathname.slice(0, -1) : parsed.pathname;
  return `${parsed.origin}${normalizedPath}`;
};

const buildWpApiUrl = (storeUrl: string, path: string): URL => {
  const base = normalizeBaseUrl(storeUrl);
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return new URL(`${base}/wp-json/wp/v2${cleanPath}`);
};

const getAuthHeader = (creds: WordPressCredentials): string => {
  const encoded = Buffer.from(`${creds.username}:${creds.applicationPassword}`, "utf8").toString("base64");
  return `Basic ${encoded}`;
};

const fetchWpArray = async <T>(url: URL, token: string, parser: (item: unknown) => T): Promise<T[]> => {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      Authorization: token
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`WordPress request failed (${response.status}): ${body}`);
  }

  const payload = (await response.json()) as unknown;
  if (!Array.isArray(payload)) {
    throw new Error("WordPress response shape is invalid.");
  }

  return payload.map((item) => parser(item));
};

const parsePlugin = (value: unknown): WpPlugin => {
  if (typeof value !== "object" || value === null) {
    throw new Error("Plugin response shape is invalid.");
  }

  const record = value as Record<string, unknown>;
  return WpPluginSchema.parse({
    plugin: typeof record.plugin === "string" ? record.plugin : "",
    name: typeof record.name === "string" ? record.name : "",
    version: typeof record.version === "string" ? record.version : undefined,
    status: record.status
  });
};

const CONNECTOR_MODULE_ACTION_SCHEMA_VERSION = "2026-02-20";

export class WordPressClient {
  async validateConnection(storeUrl: string, creds: WordPressCredentials): Promise<void> {
    const response = await fetch(buildWpApiUrl(storeUrl, "/users/me"), {
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(creds)
      }
    });

    if (!response.ok) {
      throw new Error(`Could not authenticate with WordPress (${response.status}).`);
    }
  }

  async getSiteContent(storeUrl: string, creds: WordPressCredentials): Promise<SiteContent> {
    const authHeader = getAuthHeader(creds);

    const [recentPosts, recentPages, recentMedia] = await Promise.all([
      fetchWpArray(buildWpApiUrl(storeUrl, "/posts?per_page=10&orderby=date&order=desc"), authHeader, (item: unknown): WpPost =>
        WpPostSchema.parse(item)
      ),
      fetchWpArray(buildWpApiUrl(storeUrl, "/pages?per_page=10&orderby=date&order=desc"), authHeader, (item: unknown): WpPage =>
        WpPageSchema.parse(item)
      ),
      fetchWpArray(buildWpApiUrl(storeUrl, "/media?per_page=10&orderby=date&order=desc"), authHeader, (item: unknown): WpMedia =>
        WpMediaSchema.parse(item)
      )
    ]);

    return SiteContentSchema.parse({
      recentPosts,
      recentPages,
      recentMedia
    });
  }

  async getConnectorHealth(storeUrl: string): Promise<ConnectorHealth> {
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/health`, {
      headers: {
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `Quick Connector health check failed (${response.status}). Ensure the Quick Connector plugin is installed and active. ${body}`
      );
    }

    const payload = (await response.json()) as unknown;
    return ConnectorHealthSchema.parse(payload);
  }

  async getConnectorAuth(storeUrl: string, creds: WordPressCredentials): Promise<ConnectorAuth> {
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/auth`, {
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(creds)
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector auth check failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return ConnectorAuthSchema.parse(payload);
  }

  async getConnectorModules(storeUrl: string, creds: WordPressCredentials): Promise<ConnectorModules> {
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/modules`, {
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(creds)
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector modules request failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return ConnectorModulesSchema.parse(payload);
  }

  async getConnectorAuditLog(storeUrl: string, creds: WordPressCredentials): Promise<ConnectorAuditLog> {
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/audit/recent`, {
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(creds)
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector audit request failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return ConnectorAuditLogSchema.parse(payload);
  }

  async getConnectorModuleCatalog(storeUrl: string, creds: WordPressCredentials): Promise<ConnectorModuleCatalog> {
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/modules/catalog`, {
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(creds)
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector module catalog request failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return ConnectorModuleCatalogSchema.parse(payload);
  }

  async invokeConnectorModuleAction(
    storeUrl: string,
    creds: WordPressCredentials,
    rawInput: ConnectorModuleActionInput
  ): Promise<ConnectorModuleActionResult> {
    const input = ConnectorModuleActionInputSchema.parse(rawInput);
    const response = await fetch(
      `${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/modules/${encodeURIComponent(input.module)}/${encodeURIComponent(input.action)}`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: getAuthHeader(creds)
        },
        body: JSON.stringify(input.payload ?? {})
      }
    );

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector module action failed (${response.status}): ${body}`);
    }

    const rawPayload = (await response.json()) as unknown;
    if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
      throw new Error("Quick Connector module action response shape is invalid.");
    }
    const payload = rawPayload as Record<string, unknown>;
    const schemaVersion = typeof payload.schemaVersion === "string" ? payload.schemaVersion : "";
    if (!schemaVersion) {
      throw new Error(
        `Quick Connector module contract is missing schemaVersion. Update the Quick Connector plugin to version ${CONNECTOR_MODULE_ACTION_SCHEMA_VERSION} or newer.`
      );
    }
    if (schemaVersion !== CONNECTOR_MODULE_ACTION_SCHEMA_VERSION) {
      throw new Error(
        `Quick Connector schema mismatch. Desktop expects ${CONNECTOR_MODULE_ACTION_SCHEMA_VERSION}, connector returned ${schemaVersion}. Update Quick Connector and reconnect.`
      );
    }

    return ConnectorModuleActionResultSchema.parse(payload);
  }

  async getConnectorSiteContent(storeUrl: string, creds: WordPressCredentials): Promise<SiteContent> {
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/site/content`, {
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(creds)
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector site content request failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return SiteContentSchema.parse(payload);
  }

  async getConnectorDashboardStats(storeUrl: string, creds: WordPressCredentials): Promise<DashboardStats> {
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/store/dashboard`, {
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(creds)
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector dashboard request failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return DashboardStatsSchema.parse(payload);
  }

  async getConnectorRecentOrders(storeUrl: string, creds: WordPressCredentials): Promise<WooApiOrder[]> {
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/store/orders`, {
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(creds)
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector orders request failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) {
      throw new Error("Quick Connector orders response shape is invalid.");
    }

    return payload.map((item) => WooApiOrderSchema.parse(item));
  }

  async listPlugins(storeUrl: string, creds: WordPressCredentials): Promise<PluginListResult> {
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/plugins`, {
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(creds)
      }
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector plugin list request failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return PluginListResultSchema.parse(payload);
  }

  async setPluginStatus(storeUrl: string, creds: WordPressCredentials, rawInput: PluginSetStatusInput): Promise<WpPlugin> {
    const input = PluginSetStatusInputSchema.parse(rawInput);
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/plugins/status`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: getAuthHeader(creds)
      },
      body: JSON.stringify({ plugin: input.plugin, status: input.status })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector plugin status update failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return parsePlugin(payload);
  }

  async installPlugin(storeUrl: string, creds: WordPressCredentials, rawInput: PluginInstallInput): Promise<WpPlugin> {
    const input = PluginInstallInputSchema.parse(rawInput);
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/plugins/install`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: getAuthHeader(creds)
      },
      body: JSON.stringify({ slug: input.slug, status: input.status })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector plugin install failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return parsePlugin(payload);
  }

  async updatePlugin(storeUrl: string, creds: WordPressCredentials, rawInput: PluginActionInput): Promise<WpPlugin> {
    const input = PluginActionInputSchema.parse(rawInput);
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/plugins/update`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: getAuthHeader(creds)
      },
      body: JSON.stringify({ plugin: input.plugin })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector plugin update failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return parsePlugin(payload);
  }

  async deletePlugin(storeUrl: string, creds: WordPressCredentials, rawInput: PluginActionInput): Promise<PluginDeleteResult> {
    const input = PluginActionInputSchema.parse(rawInput);
    const response = await fetch(`${normalizeBaseUrl(storeUrl)}/wp-json/quick/v1/plugins/delete`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: getAuthHeader(creds)
      },
      body: JSON.stringify({ plugin: input.plugin })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Quick Connector plugin delete failed (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as unknown;
    return PluginDeleteResultSchema.parse(payload);
  }
}
