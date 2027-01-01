import { getLegalActions, createGameAfterSetup } from "../index";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  putCorpRootInRemote,
  putCorpIceOnServer,
  moveCorpCardToHq,
  keepOnlyCorpHqCards,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";

export const pavitFort = (s: GameState) =>
  s.corp.servers.find((s) => s.id === "r1")!;
export const pavitRez = (p: string) => (a: LegalAction) =>
  a.type === "rez_card" && a.source === p;

/** Prepared initial board only; subsequent steps use current native offers. */
export function pavitJennyPosition(
  sourceDefinition = 571,
  hqIceDefinition = 449,
  alternateDefinition = 588,
) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "p31-pavit-true-false-true",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          ...[
            127,
            576,
            sourceDefinition,
            457,
            hqIceDefinition,
            606,
            594,
            alternateDefinition,
          ].map((id) => ({ id, quantity: 1 })),
        ],
      },
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 285, quantity: 1 }],
      },
    }),
  );
  const p = putCorpRootInRemote(state, 127);
  const j = putCorpRootInRemote(state, sourceDefinition);
  const old = putCorpIceOnServer(state, "r1", 457);
  const hqIce = moveCorpCardToHq(state, hqIceDefinition);
  const asset = moveCorpCardToHq(state, 594);
  const upgrade = moveCorpCardToHq(state, 606);
  const alternate = moveCorpCardToHq(state, alternateDefinition);
  keepOnlyCorpHqCards(state, [hqIce, asset, upgrade, alternate]);
  state.corp.credits = 12;
  return { state, p, j, old, hqIce, asset, upgrade, alternate };
}

export function pavitWindowCheckpoint(state: GameState, p: string) {
  for (let n = 0; n < 16; n++) {
    if (
      state.run?.position.kind === "server" &&
      getLegalActions(state, "corp").some(pavitRez(p))
    )
      return state;
    const pass = getLegalActions(state, state.activeSide).find((a) =>
      ["decline_rez", "continue_run"].includes(a.type),
    );
    if (!pass) throw Error("pavit_fixture_missing_pass:" + state.timingPoint);
    state = apply(state, state.activeSide, (a) => a.actionId === pass.actionId);
  }
  throw Error("pavit_fixture_missing_window");
}

export function pavitJennyPassageFixture(
  credits = 12,
  alternateDefinition = 588,
) {
  const f = pavitJennyPosition();
  f.state.corp.credits = credits;
  // Controlled concealed twin: change only the private HQ alternative in
  // the prepared initial board; all actions below still execute natively.
  if (alternateDefinition !== 588)
    f.state.cardInstances[f.alternate]!.definitionId = alternateDefinition;
  const initial = structuredClone(f.state);
  const firstWindow = pavitWindowCheckpoint(
    apply(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
    f.p,
  );
  const afterJennyRez = apply(firstWindow, "corp", pavitRez(f.j));
  const firstDecline = apply(
    afterJennyRez,
    "corp",
    (a) => a.type === "decline_rez",
  );
  const option = firstDecline.pendingChoice?.options.find(
    (o) => o.value === f.hqIce,
  );
  if (!option) throw Error("pavit_fixture_jenny_ice_missing");
  const inserted = applyChoice(firstDecline, "corp", option.id);
  const secondPass = apply(inserted, "corp", (a) => a.type === "decline_rez");
  const secondWindow = apply(
    secondPass,
    "runner",
    (a) => a.type === "continue_run",
  );
  return {
    ...f,
    initial,
    firstWindow,
    afterJennyRez,
    firstDecline,
    inserted,
    secondPass,
    secondWindow,
  };
}
