import { readFileSync } from "node:fs";
import { request } from "node:http";
import type { MultiplayerService } from "./multiplayer";

export const updateDirectory = "/var/lib/netgrid-updater";
export type UpdateChannel = {
  held: () => boolean;
  ready: () => boolean;
  query: (command: Record<string, unknown>) => Promise<unknown>;
};

// The controller outlives both application services. Only its local socket
// accepts commands. The server never forwards a pathname or a shell command.
export function updateRequest(
  command: Record<string, unknown>,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const call = request(
      {
        socketPath: "/run/netgrid-updater/control.sock",
        path: "/",
        method: "POST",
        signal: AbortSignal.timeout(8000),
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("error", reject);
        res.on("end", () => {
          try {
            if (res.statusCode !== 200) throw Error("update_request_rejected");
            resolve(JSON.parse(Buffer.concat(chunks).toString()));
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    call.on("error", reject);
    call.end(JSON.stringify(command));
  });
}

export function webUpdateGate(
  service: MultiplayerService,
  readOwner = () => {
    try {
      return readFileSync(updateDirectory + "/pause", "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
  },
) {
  let owner: string | undefined;
  let ready = false;
  let pending = false;
  let failed = false;
  const refresh = async () => {
    if (pending) return;
    pending = true;
    try {
      const next = readOwner();
      if (next !== owner) {
        if (owner) service.cancelPreparedUpdate(owner);
        ready = false;
        owner = next;
        if (next) {
          await service.prepareWebUpdate(next);
          ready = true;
        }
      }
      failed = false;
    } catch {
      if (!failed) console.error("web_update_gate_failed");
      failed = true;
    } finally {
      pending = false;
    }
  };
  void refresh();
  const timer = setInterval(refresh, 200);
  timer.unref();
  return {
    held: () => failed || owner !== undefined,
    ready: () => ready && !failed,
    query: updateRequest,
    close: () => clearInterval(timer),
    refresh,
  };
}
