import { capture } from "./source.mts";
for (const id of process.argv.slice(2)) capture(id);
