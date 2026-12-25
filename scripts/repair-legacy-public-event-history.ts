import { parseArgs } from "node:util";
import { repairLegacyPublicEventHistory } from "../apps/server/src/maintenance-public-event-history";

const { values } = parseArgs({ options: {
  database: { type: "string" },
  match: { type: "string", multiple: true },
  backup: { type: "string" },
  write: { type: "boolean", default: false },
} });
if (!values.database || !values.match?.length || (values.write && !values.backup) || (!values.write && values.backup))
  throw Error("Usage: --database <path> --match <id> [--match <id> ...] [--write --backup <new-path>]");
console.log(JSON.stringify(await repairLegacyPublicEventHistory({
  databasePath: values.database,
  matchIds: values.match,
  ...(values.write ? { backupPath: values.backup! } : {}),
}), null, 2));
