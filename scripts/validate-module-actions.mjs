import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const appPath = path.join(root, "src/renderer/App.tsx");
const connectorPath = path.join(root, "wordpress-plugin/quick-connector/includes/class-quick-connector.php");

const appSource = fs.readFileSync(appPath, "utf8");
const connectorSource = fs.readFileSync(connectorPath, "utf8");

const appActionMatches = [...appSource.matchAll(/onRunActiveModuleAction\("([a-z0-9-]+)"/g)];
const appActions = [...new Set(appActionMatches.map((match) => match[1]))].sort();

const toolbarActionMatches = [...appSource.matchAll(/action:\s*"([a-z0-9-]+)"/g)];
const toolbarActions = [...new Set(toolbarActionMatches.map((match) => match[1]))].sort();

const connectorActionMatches = [...connectorSource.matchAll(/\$action === '([a-z0-9-]+)'/g)];
const connectorActions = [...new Set(connectorActionMatches.map((match) => match[1]))].sort();

const missingAppActions = appActions.filter((action) => !connectorActions.includes(action));
const missingToolbarActions = toolbarActions.filter((action) => !connectorActions.includes(action));

console.log(`App actions: ${appActions.length}`);
console.log(`Toolbar actions: ${toolbarActions.length}`);
console.log(`Connector actions: ${connectorActions.length}`);

if (missingAppActions.length > 0 || missingToolbarActions.length > 0) {
  if (missingAppActions.length > 0) {
    console.error(`Missing app-invoked actions in connector: ${missingAppActions.join(", ")}`);
  }
  if (missingToolbarActions.length > 0) {
    console.error(`Missing toolbar actions in connector: ${missingToolbarActions.join(", ")}`);
  }
  process.exit(1);
}

console.log("Action validation passed.");
