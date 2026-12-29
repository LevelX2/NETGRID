import { setTimeout as wait } from "node:timers/promises";
import type { ManifestChannel } from "../../../scripts/release/update-trust.mjs";
import {
  updateCatalogChannel,
  type WebUpdateCatalog,
} from "./web-update-catalog";
import type { UpdateChannel } from "./web-update";

type RecordMap = Record<string, unknown>;
type Download = {
  phase: "downloading" | "checking" | "ready" | "failed" | "expired";
  packageId: string;
  receivedBytes?: number;
  totalBytes?: number;
  reason?: string;
};
const reasons = new Set([
  "update_busy",
  "update_request_invalid",
  "update_not_configured",
  "update_package_stale",
  "update_no_space",
  "update_package_integrity",
  "update_source_unavailable",
  "update_source_forbidden",
  "update_source_failed",
  "unsafe_update_redirect",
  "unsafe_update_archive",
  "update_artifact_reader_failed",
  "update_prepare_rejected",
  "update_prepare_timeout",
  "update_plan_rejected",
  "update_schedule_expired",
  "update_download_timeout",
  "update_interrupted",
]);
const availablePhases = new Set([
  "idle",
  "prepared",
  "blocked",
  "cancelled",
  "done",
  "failed",
  "rolledBack",
]);
function object(value: unknown): RecordMap {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("update_request_invalid");
  return value as RecordMap;
}
function isTimeout(error: unknown) {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}
function safe(error: unknown) {
  if (!(error instanceof Error)) return "update_prepare_rejected";
  if ((error as NodeJS.ErrnoException).code === "ENOSPC")
    return "update_no_space";
  if (isTimeout(error)) return "update_download_timeout";
  return reasons.has(error.message) ? error.message : "update_prepare_rejected";
}
function scheduleRequest(command: RecordMap, now: number) {
  if (command.action === "prepare") {
    if (command.at !== undefined || command.minutes !== undefined)
      throw Error("update_request_invalid");
    return;
  }
  if (command.at !== undefined) {
    if (
      command.minutes !== undefined ||
      typeof command.at !== "string" ||
      !/(?:Z|[+-]\d{2}:\d{2})$/.test(command.at)
    )
      throw Error("update_request_invalid");
    const at = Date.parse(command.at);
    if (!Number.isSafeInteger(at) || at <= now || at - now > 366 * 86_400_000)
      throw Error("update_schedule_expired");
    return { at };
  }
  const minutes = command.minutes;
  if (minutes !== 0 && minutes !== 15 && minutes !== 30 && minutes !== 60)
    throw Error("update_request_invalid");
  return { minutes };
}
function equalPin(value: unknown, pin: RecordMap) {
  if (!value || typeof value !== "object") return false;
  const observed = value as RecordMap;
  return Object.entries(pin).every(([key, v]) => observed[key] === v);
}

// The supervisor allows four minutes for extraction and two hours for the
// image helper. Leave time for sealing, but bound an unresponsive socket separately.
const preparationLimitMs = (4 + 120 + 5) * 60_000;
const maxConsecutiveTimeouts = 6;

function downloadForStatus(download: Download, status: RecordMap): Download {
  // An earlier server may have recorded rejection while the supervisor was
  // still sealing the images. Only its final, pinned result can supersede that.
  if (
    download.phase === "failed" &&
    (download.reason === "update_prepare_rejected" ||
      download.reason === "update_prepare_timeout") &&
    status.phase === "prepared" &&
    !status.failure &&
    typeof status.current === "string" &&
    typeof status.target === "string" &&
    status.target !== status.current
  ) {
    const [, commit, sha256] = download.packageId.split(":");
    if (
      equalPin(status.targetPin, {
        id: "linux-x64-tar.gz",
        build: status.target,
        commit,
        sha256,
      })
    )
      return { phase: "ready", packageId: download.packageId };
  }
  return download;
}

export class WebUpdatePreparation {
  private latest: Download | undefined;
  private running = false;
  private timer: NodeJS.Timeout | undefined;
  private readonly selected = new Set<ManifestChannel>(["stable"]);
  constructor(
    private readonly catalog: WebUpdateCatalog,
    private readonly updates: Pick<UpdateChannel, "query">,
    private readonly now = Date.now,
    private readonly pause: (ms: number) => Promise<unknown> = wait,
  ) {}
  start() {
    this.timer = setInterval(
      () => {
        for (const channel of this.selected) void this.catalog.refresh(channel);
      },
      6 * 60 * 60_000,
    );
    this.timer.unref();
    void this.catalog.refresh("stable");
  }
  close() {
    if (this.timer) clearInterval(this.timer);
  }
  async catalogStatus(channel: ManifestChannel, refresh: boolean) {
    this.selected.add(channel);
    return refresh
      ? this.catalog.refresh(channel, true)
      : this.catalog.refresh(channel);
  }
  private async setDownload(download: Download) {
    await this.catalog.storePreparationStatus(download);
    this.latest = download;
  }
  private async restoreDownload(result: RecordMap) {
    if (this.latest || this.running) return;
    const value = await this.catalog.readPreparationStatus();
    if (!value || typeof value !== "object") return;
    const data = value as Partial<Download>;
    if (
      typeof data.packageId !== "string" ||
      !/^(?:stable|beta|development):[0-9a-f]{40}:[0-9a-f]{64}$/.test(
        data.packageId,
      )
    )
      return;
    if (data.phase === "failed" || data.phase === "expired") {
      this.latest = {
        phase: data.phase,
        packageId: data.packageId,
        reason:
          typeof data.reason === "string" && reasons.has(data.reason)
            ? data.reason
            : "update_prepare_rejected",
      };
      return;
    }
    const [, commit, digest] = data.packageId.split(":");
    const pin = result.targetPin as
      | { commit?: string; sha256?: string }
      | undefined;
    const matches = pin?.commit === commit && pin?.sha256 === digest;
    if (data.phase === "ready") {
      if (matches && result.target !== result.current)
        this.latest = { phase: "ready", packageId: data.packageId };
      return;
    }
    if (data.phase !== "downloading" && data.phase !== "checking") return;
    // The restart never submits an installation command. The privileged
    // planner independently verifies any interrupted stage before reuse.
    if (data.phase === "checking" && result.phase === "preparing")
      this.latest = { phase: "checking", packageId: data.packageId };
    else if (
      data.phase === "checking" &&
      result.phase === "prepared" &&
      matches
    )
      this.latest = { phase: "ready", packageId: data.packageId };
    else
      this.latest = {
        phase: "failed",
        packageId: data.packageId,
        reason: "update_interrupted",
      };
  }
  async begin(input: unknown) {
    const command = object(input);
    if (this.running) throw Error("update_busy");
    if (
      (command.action !== "prepare" &&
        command.action !== "prepareAndSchedule") ||
      Object.keys(command).some(
        (key) =>
          ![
            "action",
            "channel",
            "packageId",
            "revision",
            "commit",
            "at",
            "minutes",
          ].includes(key),
      ) ||
      typeof command.packageId !== "string" ||
      !Number.isSafeInteger(command.revision)
    )
      throw Error("update_request_invalid");
    const timing = scheduleRequest(command, this.now());
    const item = this.catalog.resolve(
      updateCatalogChannel(command.channel),
      command.packageId,
    );
    this.running = true;
    try {
      const current = object(await this.updates.query({ action: "status" }));
      if (
        current.revision !== command.revision ||
        !availablePhases.has(String(current.phase))
      )
        throw Error("update_busy");
      const installed =
        typeof current.current === "string" &&
        /^[1-9]\d{0,14}$/.test(current.current)
          ? Number(current.current)
          : current.current;
      if (
        typeof installed !== "number" ||
        !Number.isSafeInteger(installed) ||
        installed < 1 ||
        installed >= item.manifest.build
      )
        throw Error("update_package_stale");
      const pin = {
        id: item.pkg.id,
        version: item.manifest.version,
        build: String(item.manifest.build),
        commit: item.manifest.commit,
        sha256: item.pkg.sha256,
      };
      await this.setDownload({
        phase: "downloading",
        packageId: item.row.id,
        receivedBytes: 0,
        totalBytes: item.pkg.size,
      });
      void this.run(item, pin, Number(current.revision), timing)
        .catch(async (error) => {
          const reason = safe(error);
          const failure: Download = {
            phase: reason === "update_schedule_expired" ? "expired" : "failed",
            packageId: item.row.id,
            reason,
          };
          try {
            await this.setDownload(failure);
          } catch {
            this.latest = failure;
          }
        })
        .finally(() => {
          this.running = false;
        });
      return { ...current, download: this.latest };
    } catch (error) {
      this.running = false;
      throw error;
    }
  }
  private async run(
    item: ReturnType<WebUpdateCatalog["resolve"]>,
    pin: RecordMap,
    revision: number,
    timing: { at: number } | { minutes: number } | undefined,
  ) {
    await this.catalog.prepare(item, (receivedBytes) => {
      this.latest = {
        phase: "downloading",
        packageId: item.row.id,
        receivedBytes,
        totalBytes: item.pkg.size,
      };
    });
    await this.setDownload({ phase: "checking", packageId: item.row.id });
    if (timing && "at" in timing && timing.at <= this.now())
      throw Error("update_schedule_expired");
    const status = await this.stage(pin, revision);
    if (
      status.phase === "failed" &&
      status.failure === "update_archive_insufficient_space"
    )
      throw Error("update_no_space");
    if (
      status.phase !== "prepared" ||
      status.failure ||
      !equalPin(status.targetPin, pin)
    )
      throw Error("update_prepare_rejected");
    if (timing) {
      if ("at" in timing && timing.at <= this.now())
        throw Error("update_schedule_expired");
      try {
        await this.updates.query({
          action: "schedule",
          revision: status.revision,
          commit: status.commit,
          target: pin,
          ...timing,
        });
      } catch {
        throw Error("update_plan_rejected");
      }
    }
    await this.setDownload({ phase: "ready", packageId: item.row.id });
  }
  private async stage(pin: RecordMap, revision: number) {
    const deadline = this.now() + preparationLimitMs;
    let status: RecordMap;
    try {
      status = object(
        await this.updates.query({ action: "stage", revision, target: pin }),
      );
    } catch (error) {
      throw Error(
        isTimeout(error) ? "update_prepare_timeout" : "update_prepare_rejected",
      );
    }
    let timeouts = 0;
    while (status.phase === "preparing") {
      if (!equalPin(status.preparation, pin))
        throw Error("update_prepare_rejected");
      if (this.now() >= deadline) throw Error("update_prepare_timeout");
      await this.pause(1000);
      try {
        status = object(await this.updates.query({ action: "status" }));
        timeouts = 0;
      } catch (error) {
        // Synchronous image verification can outlast an individual socket
        // request. Repeat only this read, never the stage or schedule command.
        if (!isTimeout(error)) throw Error("update_prepare_rejected");
        if (++timeouts >= maxConsecutiveTimeouts)
          throw Error("update_prepare_timeout");
      }
    }
    return status;
  }
  async manual(input: unknown) {
    const command = object(input);
    if (
      !["default", "schedule", "cancel", "status"].includes(
        String(command.action),
      )
    )
      throw Error("update_request_invalid");
    if (this.running && command.action !== "status") throw Error("update_busy");
    // A prepared signed candidate is always sent with the exact server-verified pin.
    if (command.action === "schedule") {
      const status = object(await this.updates.query({ action: "status" }));
      if (
        status.targetPin &&
        command.commit === status.commit &&
        command.revision === status.revision &&
        !Object.hasOwn(command, "target")
      )
        command.target = status.targetPin;
    }
    const result = await this.updates.query(command);
    if (command.action === "status") {
      const status = object(result);
      if (this.latest?.phase === "checking" && !this.running)
        this.latest = undefined;
      await this.restoreDownload(status);
      if (this.latest) {
        this.latest = downloadForStatus(this.latest, status);
        return { ...status, download: this.latest };
      }
    }
    return result;
  }
}

export function webUpdateReason(error: unknown) {
  return safe(error);
}
