import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  apply,
  installRunnerProgramForTest,
  putCorpIceOnServer,
  putCorpRootInRemote,
  setCardCounterForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  approachVariableCode,
  decoder,
  otherBreaker,
  pumpVariableDecoder,
  variableAccessCode,
} from "../variable-access-code/fixture";

export const ghost = 1171;
export const nonBreaker = 276;
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[decoder, otherBreaker, nonBreaker].map((id) => ({ id, quantity: 1 })),
  ],
};
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: ghost, quantity: 2 },
    { id: variableAccessCode, quantity: 1 },
  ],
};
export const ghostCorpDeck = corpDeck.cards.map(({ id, quantity }) => ({
  cardId: id,
  quantity,
}));

export function ghostSetup({
  rezzed = true,
  marks = [1, 0, 0],
  doubleSource = false,
  duplicateBreakers = false,
  connectGate = false,
  caseId = "engine",
}: {
  rezzed?: boolean;
  marks?: readonly number[];
  doubleSource?: boolean;
  duplicateBreakers?: boolean;
  connectGate?: boolean;
  caseId?: string;
} = {}) {
  let s = createGameAfterSetup({
    matchId: "rip-ghost-" + caseId,
    seed: "rip-ghost-" + caseId,
    corpDeck,
    runnerDeck: duplicateBreakers
      ? {
          ...runnerDeck,
          cards: runnerDeck.cards.map((entry) =>
            entry.id === decoder ? { ...entry, quantity: 2 } : entry,
          ),
        }
      : runnerDeck,
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s.corp.credits = 10;
  const source = putCorpRootInRemote(s, ghost);
  if (rezzed)
    s = apply(s, "corp", (a) => a.type === "rez_card" && a.source === source);
  let another: string | undefined;
  if (doubleSource) {
    const next = Object.values(s.cardInstances).find(
      (c) => c.definitionId === ghost && c.instanceId !== source,
    )!;
    another = next.instanceId;
    removeFromAllZones(s, another);
    s.corp.servers.push({
      id: "r2",
      kind: "remote",
      label: "Remote 2",
      ice: [],
      root: [another],
    });
    next.zone = { side: "corp", zone: "serverRoot", serverId: "r2" };
    next.faceup = false;
    next.rezzed = false;
    s = apply(s, "corp", (a) => a.type === "rez_card" && a.source === another);
  }
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 12;
  s.runner.clicks = 4;
  const primary = installRunnerProgramForTest(s, decoder);
  let secondary: string;
  if (duplicateBreakers) {
    const next = Object.values(s.cardInstances).find(
      (c) => c.definitionId === decoder && c.instanceId !== primary,
    )!;
    secondary = next.instanceId;
    removeFromAllZones(s, secondary);
    s.runner.rig.programs.push(secondary);
    s.runner.memoryUsed += 1;
    next.zone = { side: "runner", zone: "rig" };
    next.faceup = true;
    next.rezzed = true;
  } else secondary = installRunnerProgramForTest(s, otherBreaker);
  const utility = installRunnerProgramForTest(s, nonBreaker);
  for (const [i, id] of [primary, secondary, utility].entries())
    if (marks[i]) setCardCounterForTest(s, id, "rip", marks[i]);
  if (connectGate) putCorpIceOnServer(s, "rd", variableAccessCode);
  return { before: s, source, another, primary, secondary, utility };
}

export function markFromVariableCode(s: GameState, primary: string) {
  let position = approachVariableCode(s);
  position = apply(position, "corp", (a) => a.type === "rez_ice");
  position = pumpVariableDecoder(position, primary);
  position = apply(
    position,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === primary,
  );
  position = apply(position, "runner", (a) => a.type === "continue_run");
  return apply(position, "runner", (a) => a.type === "jack_out");
}

export function reachGhost(s: GameState, server = "r1") {
  let position = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  for (let i = 0; i < 10; i++) {
    const actions = getLegalActions(position, position.activeSide);
    const access = actions.find((a) => a.type === "access_card");
    if (access)
      return apply(
        position,
        access.side,
        (a) => a.actionId === access.actionId,
      );
    const advance = actions.find(
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
    if (!advance) break;
    position = apply(
      position,
      advance.side,
      (a) => a.actionId === advance.actionId,
    );
  }
  throw Error("did not reach Ghost's access");
}
