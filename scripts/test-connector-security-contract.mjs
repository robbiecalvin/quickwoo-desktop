import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const connectorPath = path.join(root, "wordpress-plugin/quick-connector/includes/class-quick-connector.php");
const wpClientPath = path.join(root, "src/main/wordpress-client.ts");
const sharedTypesPath = path.join(root, "src/shared/types.ts");

const connectorSource = fs.readFileSync(connectorPath, "utf8");
const wpClientSource = fs.readFileSync(wpClientPath, "utf8");
const sharedTypesSource = fs.readFileSync(sharedTypesPath, "utf8");

const requiredConnectorPatterns = [
  "private const MODULE_ACTION_SCHEMA_VERSION = '2026-02-20';",
  "private const AUDIT_LOG_OPTION = 'quick_connector_audit_log';",
  "private const AUDIT_LOG_MAX = 250;",
  "register_rest_route('quick/v1', '/audit/recent'",
  "public function audit_recent_endpoint(",
  "private function assert_module_action_capability(",
  "private function required_module_action_capability(",
  "private function record_audit_event(",
  "private function sanitize_audit_context(",
  "$capability_error = $this->assert_module_action_capability($module, $action);",
  "$this->record_audit_event('module-action', 'success'"
];

const requiredWpClientPatterns = [
  'const CONNECTOR_MODULE_ACTION_SCHEMA_VERSION = "2026-02-20";',
  "schemaVersion",
  "Quick Connector schema mismatch.",
  "getConnectorAuditLog("
];

const requiredSharedTypePatterns = [
  "schemaVersion: z.string()",
  "export const ConnectorAuditLogSchema = z.object(",
  "export const ConnectorAuditEventSchema = z.object("
];

const missingConnector = requiredConnectorPatterns.filter((pattern) => !connectorSource.includes(pattern));
const missingWpClient = requiredWpClientPatterns.filter((pattern) => !wpClientSource.includes(pattern));
const missingSharedTypes = requiredSharedTypePatterns.filter((pattern) => !sharedTypesSource.includes(pattern));

console.log("Connector security contract checks:");
console.log(`- connector assertions: ${requiredConnectorPatterns.length}`);
console.log(`- wp client assertions: ${requiredWpClientPatterns.length}`);
console.log(`- shared type assertions: ${requiredSharedTypePatterns.length}`);

if (missingConnector.length > 0 || missingWpClient.length > 0 || missingSharedTypes.length > 0) {
  if (missingConnector.length > 0) {
    console.error(`Missing connector contract fragments: ${missingConnector.join(" | ")}`);
  }
  if (missingWpClient.length > 0) {
    console.error(`Missing wordpress-client contract fragments: ${missingWpClient.join(" | ")}`);
  }
  if (missingSharedTypes.length > 0) {
    console.error(`Missing shared-type contract fragments: ${missingSharedTypes.join(" | ")}`);
  }
  process.exit(1);
}

console.log("Connector security contract smoke test passed.");
