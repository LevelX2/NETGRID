import { prepare } from "./corp-paired-decks.mts";
import fs from "node:fs";
for (const id of JSON.parse(fs.readFileSync(process.argv[2]!, "utf8"))) {
  try {
    const p = prepare(id);
    console.log(
      JSON.stringify({
        id,
        side: p.side,
        contentHash: p.contentHash,
        native: p.snapshot.deckHash,
      }),
    );
  } catch (e) {
    console.log(JSON.stringify({ id, error: (e as Error).message }));
    process.exitCode = 1;
  }
}
