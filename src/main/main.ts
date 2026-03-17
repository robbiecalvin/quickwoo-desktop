import { app, BrowserWindow } from "electron";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CredentialStore } from "./credential-store.js";
import { DatabaseService } from "./database.js";
import { registerIpcHandlers } from "./ipc.js";
import { WooClient } from "./woo-client.js";
import { WordPressClient } from "./wordpress-client.js";

const isDev = !app.isPackaged;
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, "..", "..");
const preloadPath = join(__dirname, "..", "preload", "preload.js");

const resolveAppIconPath = (): string | undefined => {
  const candidates = [
    join(projectRoot, "public", "icons", "quickwoologo.png"),
    join(projectRoot, "dist", "icons", "quickwoologo.png"),
    join(projectRoot, "quickplugins", "icons", "quickwoologo.png")
  ];

  return candidates.find((candidate) => existsSync(candidate));
};

const createWindow = async (): Promise<void> => {
  const iconPath = resolveAppIconPath();
  const mainWindow = new BrowserWindow({
    width: 1260,
    height: 840,
    minWidth: 980,
    minHeight: 640,
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  if (isDev) {
    await mainWindow.loadURL("http://127.0.0.1:5173");
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    await mainWindow.loadFile(join(projectRoot, "dist", "index.html"));
  }
};

const bootstrap = async (): Promise<void> => {
  await app.whenReady();

  const iconPath = resolveAppIconPath();
  if (iconPath && process.platform === "darwin" && app.dock) {
    app.dock.setIcon(iconPath);
  }

  const databaseService = new DatabaseService();
  await databaseService.init();

  const credentialStore = new CredentialStore();
  const wooClient = new WooClient();
  const wordPressClient = new WordPressClient();
  registerIpcHandlers(databaseService, credentialStore, wooClient, wordPressClient);

  await createWindow();

  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow();
    }
  });
};

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error("Failed to start QuickWoo Desktop:", message);
  app.quit();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
