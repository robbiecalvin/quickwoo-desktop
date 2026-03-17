import type { DashboardStats, WooApiOrder } from "../shared/types.js";
import { WooApiOrderSchema } from "../shared/types.js";

type WooCredentials = {
  consumerKey: string;
  consumerSecret: string;
};

const normalizeBaseUrl = (url: string): string => {
  const parsed = new URL(url);
  const normalizedPath = parsed.pathname.endsWith("/") ? parsed.pathname.slice(0, -1) : parsed.pathname;
  return `${parsed.origin}${normalizedPath}`;
};

const buildApiUrl = (storeUrl: string, path: string, creds: WooCredentials): URL => {
  const base = normalizeBaseUrl(storeUrl);
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base}/wp-json/wc/v3${cleanPath}`);
  url.searchParams.set("consumer_key", creds.consumerKey);
  url.searchParams.set("consumer_secret", creds.consumerSecret);
  return url;
};

const fetchWoo = async <T>(url: URL, schema: { parse: (value: unknown) => T }): Promise<T> => {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`WooCommerce API request failed (${response.status}): ${body}`);
  }

  const payload = (await response.json()) as unknown;
  return schema.parse(payload);
};

export class WooClient {
  async validateConnection(storeUrl: string, creds: WooCredentials): Promise<void> {
    const url = buildApiUrl(storeUrl, "/system_status", creds);
    const response = await fetch(url, {
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(`Could not authenticate with store (${response.status}).`);
    }
  }

  async getRecentOrders(storeUrl: string, creds: WooCredentials): Promise<WooApiOrder[]> {
    const url = buildApiUrl(storeUrl, "/orders?per_page=20&orderby=date&order=desc", creds);
    return fetchWoo(url, {
      parse: (value: unknown): WooApiOrder[] => {
        if (!Array.isArray(value)) {
          throw new Error("Orders response shape is invalid.");
        }

        return value.map((item) => WooApiOrderSchema.parse(item));
      }
    });
  }

  async getDashboardStats(storeUrl: string, creds: WooCredentials): Promise<DashboardStats> {
    const [openOrders, processingOrders, products, lowStockProducts] = await Promise.all([
      this.countOrdersByStatus(storeUrl, creds, "on-hold"),
      this.countOrdersByStatus(storeUrl, creds, "processing"),
      this.countProducts(storeUrl, creds),
      this.countLowStockProducts(storeUrl, creds)
    ]);

    return {
      openOrders,
      processingOrders,
      totalProducts: products,
      lowStockProducts
    };
  }

  private async countOrdersByStatus(storeUrl: string, creds: WooCredentials, status: string): Promise<number> {
    const url = buildApiUrl(storeUrl, `/orders?status=${encodeURIComponent(status)}&per_page=1`, creds);
    const response = await fetch(url, { headers: { Accept: "application/json" } });

    if (!response.ok) {
      throw new Error(`Failed to count orders for status '${status}' (${response.status}).`);
    }

    const totalHeader = response.headers.get("x-wp-total");
    return totalHeader ? Number.parseInt(totalHeader, 10) : 0;
  }

  private async countProducts(storeUrl: string, creds: WooCredentials): Promise<number> {
    const url = buildApiUrl(storeUrl, "/products?per_page=1", creds);
    const response = await fetch(url, { headers: { Accept: "application/json" } });

    if (!response.ok) {
      throw new Error(`Failed to count products (${response.status}).`);
    }

    const totalHeader = response.headers.get("x-wp-total");
    return totalHeader ? Number.parseInt(totalHeader, 10) : 0;
  }

  private async countLowStockProducts(storeUrl: string, creds: WooCredentials): Promise<number> {
    const url = buildApiUrl(storeUrl, "/products?stock_status=instock&per_page=100", creds);
    const products = await fetchWoo(url, {
      parse: (value: unknown): Array<{ low_stock_amount: number | null; stock_quantity: number | null }> => {
        if (!Array.isArray(value)) {
          throw new Error("Products response shape is invalid.");
        }

        return value.map((item) => {
          if (typeof item !== "object" || item === null) {
            throw new Error("Product item shape is invalid.");
          }

          const record = item as Record<string, unknown>;
          return {
            low_stock_amount:
              typeof record.low_stock_amount === "number" ? record.low_stock_amount : null,
            stock_quantity: typeof record.stock_quantity === "number" ? record.stock_quantity : null
          };
        });
      }
    });

    return products.filter((p) => {
      if (p.low_stock_amount === null || p.stock_quantity === null) {
        return false;
      }

      return p.stock_quantity <= p.low_stock_amount;
    }).length;
  }
}
