// The frozen simulator reads the same workerData object on import. Install the
// existing observation hook without modifying its code or replacing its chooser.
import { workerData } from "node:worker_threads";
import { pathToFileURL } from "node:url";
import { appendFileSync, statfsSync } from "node:fs";
import { gzipSync } from "node:zlib";

const { file, out, reserveMiB } = workerData.labCapture;
delete workerData.labCapture;
let count = 0;
workerData.diagnosticAppliedActionCapture = (frame) => {
  const block = gzipSync(JSON.stringify(frame) + "\n", { level: 2 });
  const disk = statfsSync(out);
  if (disk.bavail * disk.bsize - block.length < reserveMiB * 1048576)
    throw Error("lab_disk_reserve");
  if (frame.actionIndex !== count++) throw Error("lab_capture_gap");
  appendFileSync(out, block);
};
await import(pathToFileURL(file).href);
