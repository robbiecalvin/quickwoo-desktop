import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const appPath = path.join(root, "src/renderer/App.tsx");
const connectorPath = path.join(root, "wordpress-plugin/quick-connector/includes/class-quick-connector.php");

const appSource = fs.readFileSync(appPath, "utf8");
const connectorSource = fs.readFileSync(connectorPath, "utf8");

const toolbarModuleMatches = [...appSource.matchAll(/\{\s*key:\s*"([a-z0-9-]+)".*?action:\s*"([a-z0-9-]+)"/gs)];
const toolbarModules = toolbarModuleMatches.map((match) => ({ key: match[1], action: match[2] }));
const toolbarKeys = [...new Set(toolbarModules.map((entry) => entry.key))].sort();

const moduleBlockMatches = [...connectorSource.matchAll(/(?:if|elseif)\s*\(\$module === '([a-z0-9-]+)'\)\s*\{([\s\S]*?)(?=^\s*\}\s*elseif\s*\(\$module ===|\n\s*return new WP_REST_Response\(|\n\s*}\s*$)/gm)];
const connectorModuleData = new Map();

for (const match of moduleBlockMatches) {
  const moduleKey = match[1];
  const block = match[2];
  const actions = [...new Set([...block.matchAll(/\$action === '([a-z0-9-]+)'/g)].map((m) => m[1]))];
  connectorModuleData.set(moduleKey, {
    actions,
    hasOpen: actions.includes("open"),
    exportActions: actions.filter((action) => action.includes("export")),
  });
}

const panelKeyMatches = [...appSource.matchAll(/\{activeModuleKey === "([a-z0-9-]+)" \? \(/g)];
const panelBlocks = new Map();
for (let index = 0; index < panelKeyMatches.length; index += 1) {
  const match = panelKeyMatches[index];
  const key = match[1];
  const blockStart = match.index;
  if (typeof blockStart !== "number") {
    continue;
  }
  const nextMatch = panelKeyMatches[index + 1];
  const blockEnd = typeof nextMatch?.index === "number" ? nextMatch.index : appSource.length;
  panelBlocks.set(key, appSource.slice(blockStart, blockEnd));
}

const missingConnectorOpen = [];
const missingPanelBlock = [];
const missingUiExport = [];

for (const key of toolbarKeys) {
  const connectorModule = connectorModuleData.get(key);
  if (!connectorModule || !connectorModule.hasOpen) {
    missingConnectorOpen.push(key);
  }

  const panel = panelBlocks.get(key);
  if (!panel) {
    missingPanelBlock.push(key);
    continue;
  }

  if (connectorModule && connectorModule.exportActions.length > 0) {
    const hasExportCall = /onRunActiveModuleAction\("export-[a-z0-9-]+"/.test(panel);
    if (!hasExportCall) {
      missingUiExport.push(`${key} (${connectorModule.exportActions.join(", ")})`);
    }
  }
}

console.log(`Toolbar modules: ${toolbarKeys.length}`);
console.log(`Connector modules parsed: ${connectorModuleData.size}`);
console.log(`UI panel blocks parsed: ${panelBlocks.size}`);

if (missingConnectorOpen.length > 0 || missingPanelBlock.length > 0 || missingUiExport.length > 0) {
  if (missingConnectorOpen.length > 0) {
    console.error(`Missing connector open action for: ${missingConnectorOpen.join(", ")}`);
  }
  if (missingPanelBlock.length > 0) {
    console.error(`Missing UI panel block for: ${missingPanelBlock.join(", ")}`);
  }
  if (missingUiExport.length > 0) {
    console.error(`Missing UI export action for modules with connector export support: ${missingUiExport.join("; ")}`);
  }
  process.exit(1);
}

console.log("Workflow validation passed.");
