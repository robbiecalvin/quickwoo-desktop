import { app, safeStorage } from "electron";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export type WooCredentials = {
  consumerKey: string;
  consumerSecret: string;
};

export type WordPressCredentials = {
  username: string;
  applicationPassword: string;
};

export type StoreCredentials = {
  woo: WooCredentials;
  wordpress: WordPressCredentials | null;
};

type EncryptedVault = Record<string, string>;

const vaultPath = (): string => join(app.getPath("userData"), "secrets", "store-vault.json");

const ensureVaultDir = async (): Promise<void> => {
  await mkdir(dirname(vaultPath()), { recursive: true });
};

const readVault = async (): Promise<EncryptedVault> => {
  try {
    const data = await readFile(vaultPath(), "utf8");
    const parsed = JSON.parse(data) as unknown;
    return typeof parsed === "object" && parsed !== null ? (parsed as EncryptedVault) : {};
  } catch {
    return {};
  }
};

const writeVault = async (vault: EncryptedVault): Promise<void> => {
  await ensureVaultDir();
  await writeFile(vaultPath(), JSON.stringify(vault, null, 2), "utf8");
};

const encode = (creds: StoreCredentials): string => {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("OS-level encryption is unavailable on this system.");
  }

  const plain = JSON.stringify(creds);
  return safeStorage.encryptString(plain).toString("base64");
};

const decode = (cipherBase64: string): StoreCredentials => {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("OS-level encryption is unavailable on this system.");
  }

  const decrypted = safeStorage.decryptString(Buffer.from(cipherBase64, "base64"));
  const parsed = JSON.parse(decrypted) as unknown;

  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("Stored credentials are invalid.");
  }

  const record = parsed as Record<string, unknown>;

  if ("woo" in record) {
    const woo = record.woo as Record<string, unknown>;
    if (typeof woo?.consumerKey !== "string" || typeof woo?.consumerSecret !== "string") {
      throw new Error("Stored Woo credentials are malformed.");
    }

    let wordpress: WordPressCredentials | null = null;
    if (record.wordpress !== null && record.wordpress !== undefined) {
      const wp = record.wordpress as Record<string, unknown>;
      if (typeof wp?.username === "string" && typeof wp?.applicationPassword === "string") {
        wordpress = {
          username: wp.username,
          applicationPassword: wp.applicationPassword
        };
      }
    }

    return {
      woo: {
        consumerKey: woo.consumerKey,
        consumerSecret: woo.consumerSecret
      },
      wordpress
    };
  }

  // Backward compatibility with older Woo-only shape.
  if (typeof record.consumerKey === "string" && typeof record.consumerSecret === "string") {
    return {
      woo: {
        consumerKey: record.consumerKey,
        consumerSecret: record.consumerSecret
      },
      wordpress: null
    };
  }

  throw new Error("Stored credentials are malformed.");
};

export class CredentialStore {
  async upsertStoreCredentials(storeId: string, creds: StoreCredentials): Promise<void> {
    if (!storeId.trim()) {
      throw new Error("storeId cannot be empty.");
    }

    const vault = await readVault();
    vault[storeId] = encode(creds);
    await writeVault(vault);
  }

  async getStoreCredentials(storeId: string): Promise<StoreCredentials> {
    const vault = await readVault();
    const encrypted = vault[storeId];

    if (!encrypted) {
      throw new Error(`No credentials found for store ${storeId}.`);
    }

    return decode(encrypted);
  }

  async removeStoreCredentials(storeId: string): Promise<boolean> {
    const normalizedStoreId = storeId.trim();
    if (!normalizedStoreId) {
      throw new Error("storeId cannot be empty.");
    }

    const vault = await readVault();
    if (!(normalizedStoreId in vault)) {
      return false;
    }

    delete vault[normalizedStoreId];
    await writeVault(vault);
    return true;
  }
}
