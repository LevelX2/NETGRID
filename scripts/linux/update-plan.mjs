import { randomUUID } from "node:crypto";
import { AccessError } from "./update-access.mjs";
import { sameUpdatePin, updatePin } from "./update-pin.mjs";

const preparationFailures = new Set([
  "release_not_protected",
  "invalid_update_input",
  "update_input_changed",
  "update_input_missing",
  "update_trust_unconfigured",
  "update_runtime_incompatible",
  "release_identity_mismatch",
  "invalid_release_identity",
  "update_archive_insufficient_space",
  "update_archive_timeout",
  "update_archive_aborted",
  "update_archive_path",
  "update_archive_size_mismatch",
  "update_archive_sha256_mismatch",
  "update_archive_helper_failed",
  "update_archive_python3_unavailable",
  "update_manifest_signature_invalid",
  "invalid_update_manifest",
  "linux_game_asset_missing",
  "linux_game_asset_digest",
  "linux_game_index_digest",
  "linux_game_asset_file_invalid",
  "linux_game_binding_invalid",
  "linux_game_preparation_failed",
  "linux_game_assets_unprotected",
]);
function preparationFailure(error) {
  const code = error?.code ?? error?.message;
  return preparationFailures.has(code) ? code : "preparation_failed";
}

function stepFailure(error, reason) {
  if (!(error instanceof AccessError))
    return preparationFailures.has(error?.message) ? error.message : reason;
  console.error("web_update_access_failed", error.message);
  return error.code;
}

function requireValid(value) {
  if (!value) throw Error("invalid_update_request");
}
function minutes(value) {
  requireValid(Number.isSafeInteger(value) && value >= 1 && value <= 10080);
  return value;
}
function approvalTarget(target) {
  return target?.pin ? JSON.stringify(updatePin(target.pin)) : target?.commit;
}
function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
function conflicts(report) {
  return report.matches.filter((m) => !m.compatible);
}
function inventory(report) {
  return report.matches.map(
    ({ id, status, state, version, matchVersion, mode }) => ({
      id,
      status,
      state,
      version,
      matchVersion,
      mode,
    }),
  );
}
function verified(before, after) {
  requireValid(
    before.players === after.players &&
      before.bindings === after.bindings &&
      same(inventory(before), inventory(after)),
  );
}
function safeMatch({ id, status, version, mode, compatible }) {
  return { id, status, version, mode, compatible };
}

// One local controller serializes commands. Only scheduled jobs may be
// rescheduled or withdrawn. Authorization for cancellation is revision-bound.
export class UpdatePlan {
  constructor(db, host, now = Date.now) {
    this.db = db;
    this.host = host;
    this.now = now;
    db.exec(
      "CREATE TABLE IF NOT EXISTS planner (id INTEGER PRIMARY KEY, value TEXT NOT NULL)",
    );
    const row = db.prepare("SELECT value FROM planner WHERE id=1").get();
    this.data = row
      ? JSON.parse(row.value)
      : { phase: "idle", minutes: 15, revision: 0, history: [], matches: [] };
    if (
      this.data.phase === "checking" ||
      (this.data.phase === "scheduled" && this.data.job.at < this.now())
    )
      this.finish(
        "failed",
        this.data.phase === "checking"
          ? "preflight_interrupted"
          : "schedule_expired",
      );
    if (this.data.phase === "preparing") {
      let prepared = false;
      try {
        const expected = this.data.preparation?.target;
        prepared =
          !!expected &&
          sameUpdatePin(this.host.release("candidate")?.pin, expected);
      } catch {
        // A missing/unverified candidate must not complete an interrupted stage.
      }
      this.finish(
        prepared ? "prepared" : "failed",
        prepared ? null : "preparation_interrupted",
      );
    }
    if (
      ["freezing", "backup", "switching", "verifying", "rollback"].includes(
        this.data.phase,
      )
    )
      this.finish("manual");
  }

  save(patch) {
    const value = { ...this.data, ...patch, revision: this.data.revision + 1 };
    this.db
      .prepare("INSERT OR REPLACE INTO planner VALUES(1,?)")
      .run(JSON.stringify(value));
    const id = value.job?.id ?? this.data.job?.id;
    this.data = value;
    if (id && this.host.progress) {
      try {
        this.host.progress(id, value.phase);
      } catch {
        console.error("web_update_progress_unavailable");
      }
    }
  }
  finish(phase, failure = null) {
    const { job, history, preparation } = this.data;
    const target = job?.target;
    const targetPin = target?.pin ?? preparation?.target;
    const event = {
      phase,
      at: this.now(),
      build: target?.build ?? targetPin?.build,
      version: targetPin?.version,
      commit: targetPin?.commit ?? target?.revision,
      ...(failure ? { failure } : {}),
      scheduled: job?.at,
      count: this.data.matches.length,
      conflicts: job?.approved?.length ?? 0,
    };
    this.save({
      phase,
      job: null,
      preparation: null,
      failure,
      history: [event, ...history].slice(0, 30),
    });
  }
  // A local operator can acknowledge recovery after checking the chosen
  // release. This operation is intentionally absent from the socket protocol.
  async acknowledgeRecovery(held) {
    requireValid(this.data.phase === "manual");
    const release = this.host.release("current");
    await this.host.verifyAccess(release);
    if (held) {
      await this.host.drain(release);
      requireValid(!conflicts(await this.host.probe(release)).length);
      await this.host.resume(release, this.data.pauseFrom);
      this.host.releaseHold();
    }
    this.save({ phase: "idle", generation: (this.data.generation ?? 0) + 1 });
  }
  command(input) {
    const { phase, job, revision, history, matches, preparation, failure } =
      this.data;
    const now = this.now();
    const current = this.host.release("current");
    if (input.action === "notice") {
      return {
        now,
        commit: current.commit,
        generation: this.data.generation ?? 0,
        at: phase === "scheduled" ? job.at : null,
        affected: phase === "scheduled" && job.approved.length > 0,
      };
    }
    const target = this.host.release("candidate");
    if (input.action === "status") {
      return {
        now,
        phase,
        revision,
        history,
        minutes: this.data.minutes,
        current: current.build,
        target: target?.build,
        commit: target?.commit,
        targetPin: target?.pin,
        preparation: preparation?.target,
        failure,
        at: job?.at,
        progress: job?.id,
        matches: matches.map(safeMatch),
        confirmable:
          phase === "blocked" &&
          this.data.blockedTarget === approvalTarget(target) &&
          conflicts(this.data).length > 0,
      };
    }
    requireValid(
      input.revision === revision &&
        phase !== "manual" &&
        phase !== "preparing",
    );
    if (input.action === "stage") {
      requireValid(
        typeof this.host.stage === "function" &&
          !job &&
          Object.keys(input).every((key) =>
            ["action", "revision", "target"].includes(key),
          ),
      );
      const pin = updatePin(input.target);
      requireValid(
        pin.commit !== current.revision &&
          Number(pin.build) > Number(current.build),
      );
      this.save({
        phase: "preparing",
        preparation: { target: pin },
        failure: null,
        matches: [],
        blockedTarget: null,
      });
      void this.stage(pin);
      return this.command({ action: "status" });
    }
    if (input.action === "default") {
      this.save({ minutes: minutes(input.minutes) });
    } else if (input.action === "cancel") {
      requireValid(phase === "scheduled" && now < job.at);
      this.finish("cancelled");
    } else {
      requireValid(
        input.action === "schedule" &&
          target &&
          target.commit === input.commit &&
          sameUpdatePin(
            target.pin,
            input.target === undefined ? undefined : updatePin(input.target),
          ) &&
          (current.revision ?? current.commit) !==
            (target.revision ?? target.commit) &&
          (!job ||
            (phase === "scheduled" &&
              now < job.at &&
              same(target, job.target))),
      );
      requireValid(input.at === undefined || input.minutes === undefined);
      const delay =
        input.at === undefined
          ? input.minutes === 0
            ? 0
            : minutes(input.minutes ?? this.data.minutes)
          : null;
      const at = delay === null ? input.at : now + delay * 60000;
      requireValid(
        Number.isSafeInteger(at) &&
          (delay === null ? at > now : at >= now) &&
          at - now <= 366 * 86400000,
      );
      let approved = [];
      if (input.cancelConflicts === true) {
        requireValid(
          phase === "blocked" &&
            this.data.blockedTarget === approvalTarget(target) &&
            conflicts(this.data).length,
        );
        approved = conflicts(this.data);
      }
      if (job) {
        // A change of time retains the already checked target and consent.
        // Full validation runs again at execution; failed edits never erase it.
        this.save({ job: { ...job, at }, failure: null });
        void this.tick();
        return this.command({ action: "status" });
      }
      const next = { id: randomUUID(), current, target, at, approved };
      this.save({
        phase: "checking",
        job: next,
        matches: [],
        blockedTarget: null,
        failure: null,
      });
      void this.check(next, delay);
    }
    return this.command({ action: "status" });
  }
  async stage(pin) {
    try {
      await this.host.stage(pin);
      if (!sameUpdatePin(this.host.release("candidate")?.pin, pin))
        throw Error("release_identity_mismatch");
      this.finish("prepared");
    } catch (error) {
      this.finish("failed", preparationFailure(error));
    }
  }
  block(report) {
    this.save({
      matches: report.matches,
      blockedTarget: approvalTarget(this.data.job.target),
    });
    this.finish("blocked");
  }
  async check(job, delay) {
    try {
      this.host.checkCapacity();
      this.host.checkAccess(job.target);
      await this.host.verifyAccess(job.current);
      const current = await this.host.probe(job.current);
      requireValid(!conflicts(current).length);
      const report = await this.host.probe(job.target);
      if (!same(conflicts(report), job.approved)) return this.block(report);
      requireValid(same(this.host.release("candidate"), job.target));
      if (delay === null) requireValid(job.at > this.now());
      const scheduled =
        delay === null ? job : { ...job, at: this.now() + delay * 60000 };
      this.save({
        phase: "scheduled",
        job: scheduled,
        matches: report.matches,
      });
    } catch (error) {
      console.error("web_update_preflight_failed");
      this.finish(
        "failed",
        delay === null && job.at <= this.now()
          ? "schedule_expired"
          : stepFailure(error, "preflight_failed"),
      );
      return;
    }
    await this.tick();
  }
  async start(release) {
    await this.host.start(release);
    await this.host.verifyAccess(release);
  }
  async tick() {
    const { job, phase } = this.data;
    if (phase !== "scheduled" || this.now() < job.at) return;
    const host = this.host;
    let paused = false,
      stopped = false,
      switched = false,
      before,
      from;
    try {
      requireValid(
        same(host.release("current"), job.current) &&
          same(host.release("candidate"), job.target),
      );
      host.checkCapacity();
      host.checkAccess(job.current);
      host.checkAccess(job.target);
      from = this.now();
      this.save({ phase: "freezing", pauseFrom: from });
      host.hold();
      paused = true;
      await host.drain(job.current);
      this.save({
        phase: "backup",
        generation: (this.data.generation ?? 0) + 1,
      });
      stopped = true;
      await host.stop();
      await host.backup(job.current);
      before = await host.probe(job.current);
      requireValid(!conflicts(before).length);
      let target = await host.probe(job.target);
      verified(before, target);
      if (!same(conflicts(target), job.approved)) {
        await this.start(job.current);
        await host.resume(job.current, from);
        host.releaseHold();
        paused = false;
        this.block(target);
        return;
      }
      if (job.approved.length) {
        await host.cancelMatches(job.current, job.approved);
        before = await host.probe(job.current);
        target = await host.probe(job.target);
        verified(before, target);
        requireValid(!conflicts(target).length);
      }
      this.save({ phase: "switching", matches: target.matches });
      host.switchTo(job.target);
      switched = true;
      await this.start(job.target);
      this.save({ phase: "verifying" });
      const result = await host.probe(job.target);
      verified(before, result);
      requireValid(!conflicts(result).length);
      await host.resume(job.target, from);
      host.releaseHold();
      paused = false;
      this.finish("done");
    } catch (error) {
      console.error("web_update_step_failed", this.data.phase);
      const failure = stepFailure(error, "switch_failed");
      if (!paused && stopped) {
        this.finish("manual", failure);
        return;
      }
      try {
        if (stopped) {
          this.save({ phase: "rollback" });
          await host.stop();
          const restored = await host.probe(job.current);
          requireValid(!conflicts(restored).length);
          if (before) verified(before, restored);
          if (switched) host.switchTo(job.current);
          await this.start(job.current);
          await host.resume(job.current, from);
        } else if (paused) {
          // A failed web check can leave the game server frozen with live sockets.
          await host.resumeLive(job.current, from);
        }
        if (paused) host.releaseHold();
        this.finish(switched ? "rolledBack" : "failed", failure);
      } catch (rollbackError) {
        this.finish(
          "manual",
          stepFailure(rollbackError, "rollback_unconfirmed"),
        );
      }
    }
  }
}
