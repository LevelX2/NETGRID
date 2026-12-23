import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";

export function freshSeries(
  id,
  entry = new URL("./series.mjs", import.meta.url),
) {
  return new Promise((resolve, reject) => {
    const child = fork(fileURLToPath(entry), [id], {
      cwd: fileURLToPath(new URL("../..", import.meta.url)),
      execArgv: ["--import", "tsx"],
      windowsHide: true,
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    });
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0 && !signal) resolve();
      else reject(Error("lab_series_process_failed"));
    });
  });
}
