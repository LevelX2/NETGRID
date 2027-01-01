import { DatabaseSync } from "node:sqlite";
import {
  backupEvidenceRegistry,
  primaryEvidencePath,
} from "../lib/evidence-backup.mjs";

if (import.meta.main) {
  const source = new DatabaseSync(primaryEvidencePath(), { readOnly: true });
  try {
    console.log(await backupEvidenceRegistry(source));
  } finally {
    source.close();
  }
}
