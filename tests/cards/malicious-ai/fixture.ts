import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  apply,
  installRunnerProgramForTest,
  moveCorpCardToHq,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { finishTurn } from "../employee-owned-franchise/fixture";
import { installAdmission } from "../admission-of-guilt/fixture";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

export const malicious = 1105;
const freeShield = 240;
const paidShield = 144;
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: freeShield, quantity: 1 },
    { id: paidShield, quantity: 1 },
  ],
};
export function maliciousAccess(opts: {
  credits: number;
  defense?: "free" | "paid" | "both";
  emptyGrip?: boolean;
  badPublicity?: number;
  rd?: boolean;
}) {
  let state = apply(
    createGameAfterSetup({
      seed: "rip-malicious-ai",
      runnerDeck,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: malicious, quantity: 1 },
        ],
      },
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const id = moveCorpCardToHq(state, malicious);
  let server = "rd";
  if (opts.rd) {
    removeFromAllZones(state, id);
    state.corp.rd.unshift(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  } else {
    state = installAdmission(state, id);
    server = state.corp.servers.find((s) => s.root.includes(id))!.id;
  }
  state = finishTurn(state);
  if (opts.defense === "free" || opts.defense === "both")
    installRunnerProgramForTest(state, freeShield);
  if (opts.defense === "paid" || opts.defense === "both")
    installRunnerProgramForTest(state, paidShield);
  state.runner.credits = opts.credits;
  state.corp.badPublicity = opts.badPublicity ?? 0;
  if (opts.emptyGrip)
    for (const rid of state.runner.grip.slice()) {
      removeFromAllZones(state, rid);
      state.runner.heap.push(rid);
      state.cardInstances[rid]!.zone = { side: "runner", zone: "heap" };
      state.cardInstances[rid]!.faceup = true;
    }
  const before = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  const access = apply(before, "runner", (a) => a.type === "access_card");
  return { id, before, access };
}
