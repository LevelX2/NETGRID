import { getPlayerView } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import { expect, it } from "vitest";
import { viacoxFixture } from "../../../server/src/viacox-reveal.test-support";
import { corpArchivesRecoveryFixture } from "../../../../packages/engine/src/test-fixtures/corp-archives-recovery";
import {
  apply,
  applyChoice,
  applyChoices,
  moveRunnerCardCopyToGrip,
  putRunnerCardOnTopOfStack,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  inspectedStack,
  stackInspectionFixture,
} from "../../../../packages/engine/src/test-fixtures/stack-inspection";
import { eurotheaterFixture } from "../../../../tests/cards/eurotheater/fixture";
import { rustbeltFixture } from "../../../../tests/cards/rustbelt/fixture";
import {
  derek,
  wordFixture,
} from "../../../../tests/cards/word-on-the-street/fixture";
import {
  hostOperations,
  score,
  vaultPosition,
} from "../../../../tests/chrysalid-matrix/contingency-plans-storage-vault/fixture";
import * as exchange from "../../../../tests/maintenance-window/replacement-by-parts-list/fixture";
import * as catalogue from "../../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import { nextOpponentReveal } from "./access-review-derivation";

function review(state: GameState, viewer: Side, publicTable = false) {
  const events = getPlayerView(state, viewer, { publicTable }).publicEvents;
  return nextOpponentReveal(events, [], {}, viewer);
}

function expectShown(
  state: GameState,
  viewer: Side,
  source: number,
  ids: number[],
) {
  const result = review(state, viewer);
  expect(result).toMatchObject({
    kind: "opponent_reveal",
    viewerSide: viewer,
    dismissLabel: "finishViewing",
    description: { source: { definitionId: source }, count: ids.length },
    actions: [],
  });
  expect(result!.revealedCards!.map((card) => card.definitionId)).toEqual(ids);
  expect(review(state, viewer === "corp" ? "runner" : "corp")).toBeNull();
  const events = getPlayerView(state, viewer).publicEvents;
  expect(nextOpponentReveal(events, [result!.eventId], {}, viewer)).toBeNull();
}

it.each([22, 1008, 1014] as const)(
  "shows only the returned cards for Archives recovery %i",
  (source) => {
    const f = corpArchivesRecoveryFixture(source, false);
    expect(review(f.opened, "runner")).toBeNull();
    expectShown(f.completed, "runner", source, f.selectedDefinitions);
  },
);

it("skips private and empty Archives recovery", () => {
  expect(
    review(corpArchivesRecoveryFixture(508, false).completed, "runner"),
  ).toBeNull();
  expect(
    review(corpArchivesRecoveryFixture(22, false, []).completed, "runner"),
  ).toBeNull();
});

it("reveals stored operations together in selection order", () => {
  const f = vaultPosition();
  const open = score(f.state, f.vault);
  expect(review(open, "runner")).toBeNull();
  expect(review(hostOperations(open, []), "runner")).toBeNull();
  expectShown(
    hostOperations(open, [f.hq, f.archives]),
    "runner",
    1003,
    [500, 507],
  );
});

it("shows only the selected replacement, once even if installation resumes", () => {
  const f = exchange.fixture();
  const open = exchange.apply(
    f.state,
    exchange.operation(f.state, f.source, f.predecessor),
  );
  expect(review(open, "runner")).toBeNull();
  expect(review(exchange.choose(open), "runner")).toBeNull();
  const done = exchange.choose(open, f.targets[0]);
  expectShown(done, "runner", 1230, [672]);
  // Split the native result at the optional installation interruption.
  const event = getPlayerView(done, "runner").publicEvents.at(-1)!;
  const installed = {
    ...event,
    publicPayload: {
      ...event.publicPayload,
      upgradeExchangeStatus: "installed",
    },
  };
  const complete = {
    ...event,
    eventId: event.eventId + 1,
    publicPayload: {
      hiddenZoneAction: "upgrade_exchange",
      upgradeExchangeStatus: "complete",
      upgradeExchangeSourceDefinitionId: 1230,
      upgradeExchangeReplacementDefinitionId: 672,
    },
  };
  expect(
    nextOpponentReveal([installed, complete], [], {}, "runner")?.eventId,
  ).toBe(installed.eventId);
  expect(
    nextOpponentReveal(
      [installed, complete],
      [installed.eventId],
      {},
      "runner",
    ),
  ).toBeNull();
});

it("takes Viacox only from the recipient's projected roll, including after installation", () => {
  const { state, after, replay } = viacoxFixture();
  for (const current of [state, after, replay]) {
    expectShown(current, "corp", 189, [356]);
    expect(review(current, "corp", true)).toBeNull();
  }
});

it("keeps all three copies of a Stack search and no unselected card", () => {
  const f = wordFixture();
  const open = apply(f.state, "runner", (a) => a.source === f.source);
  expect(review(open, "corp")).toBeNull();
  expect(review(applyChoices(open, "runner", []), "corp")).toBeNull();
  const ids = f.targets
    .slice(0, 3)
    .map((id) => open.pendingChoice!.options.find((o) => o.value === id)!.id);
  expectShown(applyChoices(open, "runner", ids), "corp", 1213, [
    derek,
    derek,
    derek,
  ]);
});

it("shows both finds once even after an optional installation", () => {
  const state = catalogue.fixture(2);
  catalogue.add(state, 1236, "pico", "stack");
  const found = catalogue.choose(catalogue.play(state), [
    "card_pico",
    "card_found",
  ]);
  const installed = catalogue.choose(found, [
    catalogue.installOption(found, "pico"),
  ]);
  for (const current of [found, installed])
    expectShown(current, "corp", 1247, [
      1236,
      state.cardInstances.found!.definitionId,
    ]);
});

it.each([1271, 1272])(
  "shows the single card chosen with territory %i",
  (source) => {
    const f = source === 1271 ? eurotheaterFixture() : rustbeltFixture();
    const card = "rust" in f ? f.rust : f.source;
    const target = source === 1271 ? f.targets.ordinary : f.targets.hardware;
    const open = apply(
      f.state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === card,
    );
    const option = open.pendingChoice!.options.find((o) => o.value === target)!;
    expectShown(applyChoice(open, "runner", option.id), "corp", source, [
      f.state.cardInstances[target]!.definitionId,
    ]);
  },
);

it("shows the selected Pico hardware, never the other inspected cards or their order", () => {
  const { state, sourceId } = stackInspectionFixture("review-pico", [668]);
  const top = inspectedStack(state, [591, 668, 227, 1236, 381]);
  const open = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === sourceId,
  );
  const chosen = applyChoice(open, "runner", `card_${top[1]}`);
  const done = applyChoices(
    chosen,
    "runner",
    chosen.pendingChoice!.options.map((o) => o.id),
  );
  expectShown(done, "corp", 1236, [668]);
});

it("shows hardware from Grip only on accepting Under the Counter", () => {
  const { state } = stackInspectionFixture("review-grip", [633, 689]);
  const prep = moveRunnerCardCopyToGrip(state, 633);
  const hardware = putRunnerCardOnTopOfStack(state, 689);
  const open = apply(
    state,
    "runner",
    (a) => a.type === "play_event" && a.source === prep,
  );
  expect(review(open, "corp")).toBeNull();
  expect(review(applyChoice(open, "runner", "decline"), "corp")).toBeNull();
  expectShown(applyChoice(open, "runner", hardware), "corp", 633, [689]);
});
