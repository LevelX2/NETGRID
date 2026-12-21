import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, offer, choose } from "../modal-ice/fixture";
import { effectiveIceRunSubroutines } from "../../../packages/engine/src/game/run/effective-ice-run-subroutines";
import { definitionFor } from "../../../packages/engine/src/game/state/card-server-lookup";
export { apply, offer, choose };
export function withRewardParameters(
  state: GameState,
  source: string,
  parameters: {
    dieFaces: 6;
    creditOnResults: number[];
    creditAmount: number;
    drawAmount: number;
  },
) {
  const original = effectiveIceRunSubroutines(
    state,
    source,
    definitionFor(state, source),
  )[0]!;
  // Controlled dynamic snapshot, consumed by the ordinary native continuation.
  state.run!.encounterAdditionalSubroutines = [
    {
      sourceCardInstanceId: source,
      sourceDefinitionId: 1223,
      sourceTitle: "Spot Check",
      targetIceId: source,
      originalSubroutineProvenance: original.provenance!,
      subroutineKind: "roll_die_credit_or_optional_draw",
      copiedSubroutine: {
        id: original.id,
        provenance: original.provenance!,
        type: "roll_die_credit_or_optional_draw",
        ...parameters,
      },
    },
  ];
  state.run!.brokenSubroutineIndexes = [0];
}
export const SPOT_CHECK = 1223;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "spot-check-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards.filter(
      (c) => ![1223, 89, 622, 541].includes(c.id),
    ),
    ...[1223, 89, 622, 541].map((id) => ({ id, quantity: 1 })),
  ],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "spot-check-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter((c) => c.id !== 248),
    { id: 248, quantity: 1 },
  ],
};
export function base(seed = "spot-check-0") {
  let state = createGameAfterSetup({ seed, corpDeck, runnerDeck });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 30;
  const source = moveCorpCardToHq(state, SPOT_CHECK);
  return { state, source };
}
export function encounter(
  seed = "spot-check-0",
  breaker = false,
  investment = false,
) {
  let { state, source } = base(seed);
  if (investment) {
    const firm = moveCorpCardToHq(state, 541);
    state = apply(
      state,
      offer(
        state,
        "corp",
        "install_card",
        (a) => a.source === firm && a.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", "rez_card", (a) => a.source === firm),
    );
  }
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (a) => a.source === source && a.payload?.serverId === "hq",
    ),
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 20;
  if (breaker) {
    const program = moveRunnerCardToGrip(state, 248);
    state = apply(
      state,
      offer(state, "runner", "install_card", (a) => a.source === program),
    );
  }
  const before = structuredClone(state);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "hq"),
  );
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (a) => a.source === source),
  );
  state = enterEncounterFromMovementWindow(state);
  return { state, source, before };
}
export function roll(state: GameState) {
  return apply(state, offer(state, "runner", "continue_run"));
}
const seeds = new Map<string, string>();
export function legacyRewardFixture(
  kind: "draw" | "credit",
  breaker = false,
  investment = false,
) {
  const setup = (seed?: string) => {
    const f = encounter(seed, breaker, investment);
    withRewardParameters(f.state, f.source, {
      dieFaces: 6,
      creditOnResults: [1, 2, 3],
      creditAmount: 2,
      drawAmount: 1,
    });
    return { ...f, before: structuredClone(f.state) };
  };
  const key = `legacy:${kind}:${breaker}:${investment}`;
  if (seeds.has(key)) return setup(seeds.get(key));
  for (let n = 0; n < 50; n++) {
    const seed = `spot-check-${n}`,
      f = setup(seed),
      after = roll(f.state);
    const isDraw = after.pendingChoice?.source.startsWith(
      "printed_subroutine.optional_draw:",
    );
    if ((kind === "draw") === !!isDraw) {
      seeds.set(key, seed);
      return f;
    }
  }
  throw Error("spot_check_seed_missing");
}
export function nativeRewardFixture(
  kind: "damage" | "credit",
  breaker = false,
  investment = false,
) {
  const key = `native:${kind}:${breaker}:${investment}`;
  if (seeds.has(key)) return encounter(seeds.get(key), breaker, investment);
  for (let n = 0; n < 60; n++) {
    const seed = `spot-check-${n}`;
    const f = encounter(seed, breaker, investment);
    const out = roll(f.state);
    const effects = out.eventLog.at(-1)?.publicPayload.resolvedEffects as
      | { subroutineType?: string; dieRoll?: number }[]
      | undefined;
    const face = effects?.find(
      (effect) => effect.subroutineType === "random_damage",
    )?.dieRoll;
    if (
      face !== undefined &&
      Number.isInteger(face) &&
      (kind === "damage") === face >= 4
    ) {
      seeds.set(key, seed);
      return f;
    }
  }
  throw Error("spot_check_native_seed_missing");
}
export function installFixture() {
  const f = base();
  const minotaur = putCorpIceOnServer(f.state, "hq", 89);
  const boreas = putCorpIceOnServer(f.state, "hq", 622);
  for (const id of [minotaur, boreas])
    Object.assign(f.state.cardInstances[id]!, { rezzed: true, faceup: true });
  return { ...f, minotaur, boreas };
}
export function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok || hashState(replay.state) !== hashState(after))
    throw Error("spot_check_replay_mismatch");
}
export function finishRun(state: GameState) {
  for (
    let n = 0;
    state.run && !state.pendingChoice && !state.winner && n < 8;
    n++
  ) {
    const next = getLegalActions(state, "runner").find(
      (a) => a.type === "continue_run",
    );
    if (!next) break;
    state = apply(state, next);
  }
  return state;
}
