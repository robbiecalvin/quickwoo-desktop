import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const ipcPath = path.join(root, "src/main/ipc.ts");
const preloadPath = path.join(root, "src/preload/preload.ts");
const globalTypesPath = path.join(root, "src/renderer/global.d.ts");

const ipcSource = fs.readFileSync(ipcPath, "utf8");
const preloadSource = fs.readFileSync(preloadPath, "utf8");
const globalTypesSource = fs.readFileSync(globalTypesPath, "utf8");

const ipcChannels = new Set([...ipcSource.matchAll(/ipcMain\.handle\("([^"]+)"/g)].map((match) => match[1]));
const preloadChannels = new Set([...preloadSource.matchAll(/ipcRenderer\.invoke\("([^"]+)"/g)].map((match) => match[1]));

const quickwooMethodMatches = [...preloadSource.matchAll(/^\s*([a-zA-Z0-9_]+):\s*async\s*\(/gm)];
const preloadMethods = new Set(quickwooMethodMatches.map((match) => match[1]));

const globalMethodMatches = [...globalTypesSource.matchAll(/^\s*([a-zA-Z0-9_]+):\s*\(/gm)];
const globalMethods = new Set(globalMethodMatches.map((match) => match[1]));

const missingIpcHandlers = [...preloadChannels].filter((channel) => !ipcChannels.has(channel));
const missingGlobalMethods = [...preloadMethods].filter((name) => !globalMethods.has(name));
const staleGlobalMethods = [...globalMethods].filter((name) => !preloadMethods.has(name));

console.log(`IPC handlers: ${ipcChannels.size}`);
console.log(`Preload channels: ${preloadChannels.size}`);
console.log(`Preload methods: ${preloadMethods.size}`);
console.log(`Renderer global methods: ${globalMethods.size}`);

if (missingIpcHandlers.length > 0 || missingGlobalMethods.length > 0 || staleGlobalMethods.length > 0) {
  if (missingIpcHandlers.length > 0) {
    console.error(`Missing ipcMain.handle for preload channels: ${missingIpcHandlers.join(", ")}`);
  }
  if (missingGlobalMethods.length > 0) {
    console.error(`Methods exposed in preload but missing in global.d.ts: ${missingGlobalMethods.join(", ")}`);
  }
  if (staleGlobalMethods.length > 0) {
    console.error(`Methods declared in global.d.ts but missing in preload: ${staleGlobalMethods.join(", ")}`);
  }
  process.exit(1);
}

console.log("Bridge contract smoke test passed.");
