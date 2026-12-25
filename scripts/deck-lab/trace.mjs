import {
  createReadStream,
  readFileSync,
  writeFileSync,
  lstatSync,
} from "node:fs";
import { createGunzip, gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { check, digest, config } from "./plan.mjs";
import { verify } from "./store.mjs";
import { simulate } from "./dispatch.mjs";
import { isDeepStrictEqual } from "node:util";

export function verifyReplay(j, game, m) {
  if (m.exception)
    throw Error(
      /^lab_/.test(m.exception) ? m.exception : "lab_capture_failure",
    );
  const fresh = verify(j.p, game.x, m);
  check(
    fresh.replayOk === true &&
      isDeepStrictEqual(JSON.parse(JSON.stringify(fresh)), {
        ...game.g,
        replayOk: true,
      }),
    "lab_diagnostic_mismatch",
  );
}
function matchesDecision({ decision, legalAction, application, actionIndex }) {
  const kind = decision.selectionKind ?? "direct";
  if (kind !== application.kind) return false;
  if (kind === "direct")
    return (
      decision.actionId === legalAction.actionId &&
      application.command.actionId === decision.actionId
    );
  // Randomized selections delegate the concrete action to the engine.
  return (
    decision.engineCommand?.kind === kind &&
    isDeepStrictEqual(application.command, {
      ...decision.engineCommand,
      idempotencyKey: "ai-sim-" + actionIndex,
    }) &&
    isDeepStrictEqual(application.receipt?.selectedLegalAction, legalAction)
  );
}

async function* lines(stream) {
  let pending = "";
  for await (const chunk of stream.setEncoding("utf8")) {
    const parts = chunk.split("\n");
    if (parts.length === 1) {
      pending += chunk;
      continue;
    }
    yield pending + parts[0];
    for (let i = 1; i < parts.length - 1; i++) yield parts[i];
    pending = parts.at(-1);
  }
  check(!pending, "lab_capture_incomplete");
}
export async function inspectTrace(path, game, actions) {
  const hash = createHash("sha256");
  const raw = createReadStream(path);
  raw.on("data", (part) => hash.update(part));
  const turns = new Map(game.g.turns.map((t) => [t.serial, t]));
  let count = 0,
    last = 0,
    debugged = 0,
    header = false;
  const index = [];
  await pipeline(raw, createGunzip(), async (stream) => {
    for await (const line of lines(stream)) {
      const a = JSON.parse(line);
      if (!header && a.kind === "deck-lab-trace-1") {
        check(
          a.seed === game.x.seed &&
            a.case === game.x.key &&
            a.finalHash === game.g.finalHash,
          "lab_capture_header",
        );
        header = true;
        continue;
      }
      const {
        stateBefore: before,
        stateAfter: after,
        side,
        input,
        decision,
        legalAction,
      } = a;
      check(
        header &&
          a.seed === game.x.seed &&
          a.actionIndex === count &&
          before.stateVersion + 1 === after.stateVersion &&
          before.stateVersion === last &&
          input.side === side &&
          legalAction.side === side &&
          matchesDecision(a) &&
          (turns.has(before.turnSerial) ||
            before.phase === "setup" ||
            before.timingPoint.startsWith("setup.")) &&
          input.legalActions.some(
            (opt) => opt.actionId === legalAction.actionId,
          ),
        "lab_capture_binding",
      );
      last = after.stateVersion;
      count++;
      const debug = decision.decisionDebug;
      if (debug) debugged++;
      const plan = debug?.planFirstDecision;
      index.push({
        actionIndex: a.actionIndex,
        turn: before.turnSerial,
        side,
        version: before.stateVersion,
        timing: before.timingPoint,
        action: legalAction.type,
        actionId: legalAction.actionId,
        choices: input.legalActions.length,
        offered: [...new Set(input.legalActions.map((a) => a.type))],
        plan: plan?.selectedPlan?.moduleId ?? debug?.planKind,
        alternatives: debug?.actionAlternatives?.length,
        clicksBefore: before[side].clicks,
        clicksAfter: after[side].clicks,
        creditsBefore: before[side].credits,
        creditsAfter: after[side].credits,
      });
    }
  });
  check(
    count === actions && count > 0 && debugged === count,
    "lab_capture_incomplete",
  );
  return {
    actions,
    debugged,
    sha256: hash.digest("hex"),
    bytes: lstatSync(path).size,
    index,
  };
}
export async function capture(j, game, out) {
  const file = join(j.dir, "game.mjs");
  check(
    j.p.node === process.version && digest(readFileSync(file)) === j.package,
    "lab_runtime_changed",
  );
  const settings = { ...config(j.p, game.x), replayPolicy: "always" };
  const header = {
    kind: "deck-lab-trace-1",
    id: j.id,
    case: game.x.key,
    revision: j.p.cfg.revision,
    seed: game.x.seed,
    finalHash: game.g.finalHash,
    settings,
  };
  writeFileSync(out, gzipSync(JSON.stringify(header) + "\n"), { flag: "wx" });
  const m = await simulate(
    fileURLToPath(new URL("./capture-worker.mjs", import.meta.url)),
    { ...settings, labCapture: { file, out, reserveMiB: j.p.cfg.reserveMiB } },
    j.p.cfg.timeoutSeconds,
  );
  verifyReplay(j, game, m);
  return inspectTrace(out, game, m.actions);
}
