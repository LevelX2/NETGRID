/** Controller-only bridge to the application's existing personal image importer. */
import path from "node:path";
import { pathToFileURL } from "node:url";

const [repository, mappingFile, printingId] = process.argv.slice(2);
if (!repository || !path.isAbsolute(repository) || !mappingFile || !printingId)
  throw new Error(
    "Quellcheckout, Mapping und gebundene Printing-ID erforderlich.",
  );
const { CardImageStore } = await import(
  pathToFileURL(path.join(repository, "packages/card-images/src/store.ts")).href
);
const { importCardImagesFromCsv } = await import(
  pathToFileURL(path.join(repository, "packages/card-images/src/importer.ts"))
    .href
);
const store = new CardImageStore({
  root: path.join(repository, "data/local-assets/card-images/managed"),
});
const report = await importCardImagesFromCsv({
  mappingFile,
  store,
  collectionId: "personal",
  onExisting: "fail",
  dryRun: false,
});
if (
  report.results.length !== 1 ||
  report.results[0].printingId !== printingId ||
  !["bound", "unchanged"].includes(report.results[0].status) ||
  (await store.readCollection("personal")).bindings[printingId]?.assetHash !==
    report.results[0].assetHash
)
  throw new Error("Persönliches Originalbild wurde nicht eindeutig gebunden.");
process.stdout.write(
  JSON.stringify({
    printingId,
    collectionId: "personal",
    status: report.results[0].status,
  }) + "\n",
);
