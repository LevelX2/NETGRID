import { getLegalActions } from "../../../packages/engine/src/index";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cyberpunkBreachFixture } from "../cyberpunk-breach/fixture";

export const raldoRequestId = 1207;
export const raldoChoiceSource = "successful_run.hq_operation_review";
export const accountsReceivable = 493;
export const tychoAgenda = 432;
export const walkingWall = 102;

export function raldoFixture({
  credits = 2,
  badPublicity = 0,
  seed = "raldo-review",
  targetCards = [
    accountsReceivable,
    tychoAgenda,
    accountsReceivable,
    walkingWall,
  ],
  blocked = false,
  root = false,
  blockOtherCentrals = false,
}: {
  credits?: number;
  badPublicity?: number;
  seed?: string;
  targetCards?: number[];
  blocked?: boolean;
  root?: boolean;
  blockOtherCentrals?: boolean;
} = {}) {
  const f = cyberpunkBreachFixture({
    target: "hq",
    cardId: raldoRequestId,
    cops: 0,
    solos: 0,
    seed,
    targetCards,
    blockOtherCentrals,
  });
  const before = f.before;
  before.runner.credits = credits;
  before.corp.badPublicity = badPublicity;
  const server = before.corp.servers.find((s) => s.id === "hq")!;
  if (blocked || root) {
    const id = blocked ? "raldo-blocking-ice" : "raldo-unaccessed-hq-root";
    const zone = blocked ? "serverIce" : "serverRoot";
    before.cardInstances[id] = {
      instanceId: id,
      definitionId: blocked ? 456 : 578,
      zone: { side: "corp", zone, serverId: "hq" },
      owner: "corp",
      controller: "corp",
      faceup: blocked,
      rezzed: blocked,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    (blocked ? server.ice : server.root).push(id);
  }
  return f;
}
export function reachRaldoOutcome(f: ReturnType<typeof raldoFixture>) {
  let s = apply(
    f.before,
    "runner",
    (a) => a.type === "play_event" && a.source === f.source,
  );
  for (let i = 0; i < 16 && s.run && !s.pendingChoice; i++) {
    const offers = getLegalActions(s, s.activeSide);
    const head = offers.find(
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
    if (!head)
      throw Error(
        `raldo transition missing: ${s.timingPoint} / ${offers.map((a) => a.type).join(",")}`,
      );
    s = apply(s, s.activeSide, (a) => a.actionId === head.actionId);
  }
  return s;
}
