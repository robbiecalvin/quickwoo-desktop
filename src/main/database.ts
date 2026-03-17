import { app } from "electron";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";
import { randomUUID } from "node:crypto";
import type { StoreRecord } from "../shared/types.js";

const dbFilePath = (): string => join(app.getPath("userData"), "cache", "quickwoo.sqlite");

const schemaSql = `
CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY,
  store_name TEXT NOT NULL,
  store_url TEXT NOT NULL UNIQUE,
  has_wordpress_access INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

const ensureDbDir = async (): Promise<void> => {
  await mkdir(dirname(dbFilePath()), { recursive: true });
};

const toIsoNow = (): string => new Date().toISOString();

export class DatabaseService {
  private sql: SqlJsStatic | null = null;
  private db: Database | null = null;

  private async loadSql(): Promise<SqlJsStatic> {
    if (this.sql) {
      return this.sql;
    }

    this.sql = await initSqlJs({
      locateFile: (file: string) => join(process.cwd(), "node_modules", "sql.js", "dist", file)
    });

    return this.sql;
  }

  async init(): Promise<void> {
    if (this.db) {
      return;
    }

    await ensureDbDir();
    const SQL = await this.loadSql();

    try {
      const buffer = await readFile(dbFilePath());
      this.db = new SQL.Database(buffer);
    } catch {
      this.db = new SQL.Database();
    }

    this.db.run(schemaSql);
    // Migrate older db files that predate has_wordpress_access.
    try {
      this.db.run("ALTER TABLE stores ADD COLUMN has_wordpress_access INTEGER NOT NULL DEFAULT 0;");
    } catch {
      // Column already exists.
    }
    await this.persist();
  }

  private requireDb(): Database {
    if (!this.db) {
      throw new Error("Database not initialized.");
    }

    return this.db;
  }

  private async persist(): Promise<void> {
    const db = this.requireDb();
    const bytes = db.export();
    await writeFile(dbFilePath(), Buffer.from(bytes));
  }

  async upsertStore(input: {
    storeName: string;
    storeUrl: string;
    hasWordPressAccess: boolean;
  }): Promise<StoreRecord> {
    const db = this.requireDb();
    const existing = db.exec(
      "SELECT id, created_at, has_wordpress_access FROM stores WHERE store_url = $storeUrl",
      {
        $storeUrl: input.storeUrl
      }
    );

    const now = toIsoNow();
    const id = existing.length > 0 ? String(existing[0].values[0][0]) : randomUUID();
    const createdAt = existing.length > 0 ? String(existing[0].values[0][1]) : now;
    const priorWpAccess = existing.length > 0 ? Number(existing[0].values[0][2]) === 1 : false;

    db.run(
      `
      INSERT INTO stores (id, store_name, store_url, has_wordpress_access, created_at, updated_at)
      VALUES ($id, $storeName, $storeUrl, $hasWordPressAccess, $createdAt, $updatedAt)
      ON CONFLICT(id) DO UPDATE SET
        store_name = excluded.store_name,
        store_url = excluded.store_url,
        has_wordpress_access = excluded.has_wordpress_access,
        updated_at = excluded.updated_at;
      `,
      {
        $id: id,
        $storeName: input.storeName,
        $storeUrl: input.storeUrl,
        $hasWordPressAccess: input.hasWordPressAccess ? 1 : priorWpAccess ? 1 : 0,
        $createdAt: createdAt,
        $updatedAt: now
      }
    );

    await this.persist();

    return {
      id,
      storeName: input.storeName,
      storeUrl: input.storeUrl,
      hasWordPressAccess: input.hasWordPressAccess ? true : priorWpAccess,
      createdAt,
      updatedAt: now
    };
  }

  async listStores(): Promise<StoreRecord[]> {
    const db = this.requireDb();
    const result = db.exec(
      "SELECT id, store_name, store_url, has_wordpress_access, created_at, updated_at FROM stores ORDER BY created_at DESC;"
    );

    if (result.length === 0) {
      return [];
    }

    const table = result[0];
    return table.values.map((row: unknown[]) => {
      const [id, storeName, storeUrl, hasWordPressAccess, createdAt, updatedAt] = row;
      return {
        id: String(id),
        storeName: String(storeName),
        storeUrl: String(storeUrl),
        hasWordPressAccess: Number(hasWordPressAccess) === 1,
        createdAt: String(createdAt),
        updatedAt: String(updatedAt)
      };
    });
  }

  async removeStore(storeId: string): Promise<boolean> {
    const db = this.requireDb();
    const normalizedStoreId = storeId.trim();

    if (!normalizedStoreId) {
      throw new Error("storeId cannot be empty.");
    }

    db.run("DELETE FROM stores WHERE id = $storeId", {
      $storeId: normalizedStoreId
    });

    const changes = db.exec("SELECT changes() AS count;");
    const deletedCount = changes.length > 0 ? Number(changes[0].values[0][0]) : 0;
    await this.persist();
    return deletedCount > 0;
  }
}
