import { localizedCardText } from "../../fixtures/card-localizations";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  moveCorpCardCopyToHq,
  putCorpRootInRemote,
  putCorpIceOnServer,
  removeEverywhere,
  moveCorpCardToArchives,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c51_prefabrication-line.card-spec";
import {
  fixture,
  advance,
  choose,
  apply,
  offered,
  CARD,
  BANK,
} from "./fixture";

it.each([
  [1, 2],
  [2, 5],
  [3, 10],
] as const)(
  "pays each of %i active copies separately for %i credits including the basic advance and preserves snapshot/replay",
  (copies, total) => {
    const f = fixture(copies);
    f.state.corp.credits = total + 1; // Reserve one further basic advance.
    const before = structuredClone(f.state);
    let state = advance(f.state, f.target);
    expect(state.corp.clicks).toBe(2);
    expect(
      getLegalActions(state, "corp").every((a) => a.type === "resolve_choice"),
    ).toBe(true);
    for (let i = 0; i < copies; i++) {
      expect(state.pendingChoice!.options[0]!.metadata?.creditCost).toBe(
        copies,
      );
      expect(state.pendingChoice?.sourceCardInstanceId).toBe(
        f.sources.slice().sort()[i],
      );
      state = choose(JSON.parse(JSON.stringify(state)), "pay");
    }
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[f.target]!.advancementCounters).toBe(
      before.cardInstances[f.target]!.advancementCounters + 1 + copies,
    );
    expect(before.corp.credits - state.corp.credits).toBe(total);
    expect(state.corp.clicks).toBe(2);
    state = advance(state, f.target);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[f.target]!.advancementCounters).toBe(
      before.cardInstances[f.target]!.advancementCounters + 2 + copies,
    );
    expect(state.corp.credits).toBe(0);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(state));
  },
);

it("keeps decisions independent, consumes the occasion despite no budget, and rejects stale or unaffordable choices atomically", () => {
  const f = fixture(3);
  f.state.corp.credits = 4;
  let state = advance(f.state, f.target);
  state = choose(state, "decline");
  const staleState = structuredClone(state);
  state = choose(state, "pay");
  expect(state.corp.credits).toBe(0);
  expect(
    state.pendingChoice!.options.find((o) => o.id === "pay")!.selectable,
  ).toBe(false);
  const beforeHash = hashGameState(state);
  const action = offered(state, "corp", (a) => a.type === "resolve_choice");
  for (const [version, option] of [
    [state.stateVersion, "pay"],
    [staleState.stateVersion, "decline"],
  ] as const) {
    const bad = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: version,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [option],
      },
    });
    expect(bad.ok).toBe(false);
    expect(hashGameState(state)).toBe(beforeHash);
  }
  state = choose(state, "decline");
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "gain_credit"),
  );
  state = advance(state, f.target);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(3);
});

it("records the fort before any source is rezzed and does not reopen for late rez or a new copy", () => {
  const f = fixture(1, BANK, false);
  let state = advance(f.state, f.target);
  expect(state.pendingChoice).toBeUndefined();
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === f.sources[0],
    ),
  );
  const source = Object.keys(state.cardInstances).find(
    (id) =>
      state.cardInstances[id]!.definitionId === CARD && !f.sources.includes(id),
  )!;
  removeEverywhere(state, source);
  state.corp.hq.push(source);
  state.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === "r1",
    ),
  );
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "rez_card" && a.source === source),
  );
  state = advance(state, f.target);
  expect(state.pendingChoice).toBeUndefined();
  // The next actual own turn has its own occasion.
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = advance(state, f.target);
  expect(state.pendingChoice?.sourceCardDefinitionId).toBe(CARD);
});

it("separates actual marker placement from basic Advance and protects hidden targets in both views", () => {
  const f = fixture(1, BANK);
  const other = putCorpRootInRemote(f.state, 426);
  // Two targets may coexist under Namatoki Plaza.
  const plaza = putCorpRootInRemote(f.state, 71);
  f.state.cardInstances[plaza]!.rezzed = true;
  f.state.cardInstances[plaza]!.faceup = true;
  const operation = moveCorpCardCopyToHq(f.state, 720);
  let state = apply(
    f.state,
    offered(
      f.state,
      "corp",
      (a) => a.type === "play_operation" && a.source === operation,
    ),
  );
  const option = state.pendingChoice!.options.find(
    (o) =>
      String(o.value).split("|").includes(`${f.target}:2`) &&
      String(o.value).split("|").includes(`${other}:1`),
  )!;
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [option.id],
    },
  );
  expect(state.normalRootAdvanceThisTurn).toBeUndefined();
  const start = state.eventLog.length;
  state = advance(state, f.target);
  const corp = getPlayerView(state, "corp");
  expect(corp.pendingChoice!.options[0]!.card?.definitionId).toBe(BANK);
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  state = choose(state, "pay");
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(4);
  state = advance(state, other);
  expect(state.pendingChoice).toBeUndefined();
  for (const side of ["corp", "runner"] as const) {
    const payloads = getPlayerView(state, side)
      .publicEvents.slice(start)
      .map((e) => e.publicPayload);
    expect(
      payloads.some(
        (p) =>
          Array.isArray(p.normalAdvanceOutcomes) &&
          p.normalAdvanceOutcomes.some((o) => o.status === "paid") &&
          p.resolvedEffects?.some(
            (e) =>
              e.kind === "counter_change" &&
              e.counterMutation?.counterType === "advancement" &&
              e.counterMutation.amount === 1 &&
              e.targetCardDefinitionId === undefined,
          ),
      ),
    ).toBe(true);
    for (const p of payloads)
      expect(p.normalAdvanceTargetDefinitionId).toBeUndefined();
  }
  expect(validateGameState(state).ok).toBe(true);
});

it("keeps forts independent, ignores ICE and failed actions, and preserves counters after source loss", () => {
  const f = fixture(2, BANK);
  const target2 = Object.keys(f.state.cardInstances).find(
    (id) => f.state.cardInstances[id]!.definitionId === BANK && id !== f.target,
  )!;
  const source2 = f.sources[1]!;
  removeEverywhere(f.state, target2);
  removeEverywhere(f.state, source2);
  f.state.corp.servers.push({
    id: "r2",
    kind: "remote",
    label: "Remote 2",
    root: [target2, source2],
    ice: [],
  });
  for (const id of [target2, source2])
    f.state.cardInstances[id]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "r2",
    };
  const ice = putCorpIceOnServer(f.state, "r1", 635);
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "advance_card" && a.source === ice,
    ),
  ).toBe(false);
  const initialHash = hashGameState(f.state);
  const legal = offered(
    f.state,
    "corp",
    (a) => a.type === "advance_card" && a.source === f.target,
  );
  const bad = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: legal.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  expect(bad.ok).toBe(false);
  expect(hashGameState(f.state)).toBe(initialHash);
  expect(f.state.normalRootAdvanceThisTurn).toBeUndefined();
  let state = advance(f.state, f.target);
  expect(state.pendingChoice!.sourceCardInstanceId).toBe(f.sources[0]);
  state = choose(state, "pay");
  state = advance(state, target2);
  expect(state.pendingChoice!.sourceCardInstanceId).toBe(source2);
  state = choose(state, "pay");
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(2);
  expect(state.cardInstances[target2]!.advancementCounters).toBe(2);
  moveCorpCardToArchives(state, CARD);
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(2);
  expect(validateGameState(state).ok).toBe(true);
});

it("does not renew the fort occasion when Pacifica converts its counters into more actions", () => {
  const f = fixture(2, BANK);
  let state = apply(
    f.state,
    offered(
      f.state,
      "corp",
      (a) => a.type === "rez_card" && a.source === f.target,
    ),
  );
  state = choose(choose(advance(state, f.target), "pay"), "pay");
  for (let i = 0; i < 3; i++)
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) => a.type === "activated_card_ability" && a.source === f.target,
      ),
    );
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(0);
  expect(state.corp.clicks).toBe(5);
  state = advance(state, f.target);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(1);
});

it("binds the exact approved text, values, printing and studio revision", () => {
  expect(cardSpec.identity.cardDefinitionId).toBe(722);
  expect(cardSpec.text.rulesText).toContain(
    "1 credit per active copy of Line Nine in this fort",
  );
  expect(cardSpec.text.localizations.de.rulesText).toContain(
    "1 Credit pro aktiver Linie Neun in diesem Fort",
  );
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c51",
    collectorNumber: "MW-C51",
    rarity: "uncommon",
  });
  expect(cardSpec.text.localizations).toMatchObject({
    de: localizedCardText,
    fr: localizedCardText,
  });
  expect(cardSpec.text.localizations.fr.rulesText).toContain(
    "1 crédit par exemplaire actif de Ligne neuf dans ce fort",
  );
  expect(cardSpec.text.localizations.de.title).toBe("Linie Neun");
  expect(cardSpec.engine.characteristics.numeric).toMatchObject({
    rezCost: 3,
    trashCost: 3,
  });
  expect(cardSpec.engine.characteristics.subtypes).toEqual(["asset"]);
  expect(cardSpec.rules.references[0]!.reference).toBe(
    "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-8a9f1987-2461-4676-96f5-866afc8a27dd:0286b995442e4590b49e5323bf8bbde94c56a791b970b35681c792b848be0507",
  );
});
