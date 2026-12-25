import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  moveCorpCardCopyToHq,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { corpIceInstallDefenseProfile } from "./corp-defense-domain-signals";
import {
  projectVisibleModalSubroutines,
  readVisiblePrintedModeFamily,
  printedModeBreakIdentity,
} from "../../run-analysis/visible-modal-subroutine";

const HOURGLASS = 705;

it("recognizes Hourglass's actual install quote as credit pressure or a conditional stop", () => {
  let state = createGameAfterSetup({
    seed: "native-hourglass-modal-install-diagnostic",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(({ id }) => id !== HOURGLASS),
        { id: HOURGLASS, quantity: 1 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const sourceId =
    state.corp.hq.find(
      (id) => state.cardInstances[id]?.definitionId === HOURGLASS,
    ) ?? moveCorpCardCopyToHq(state, HOURGLASS);
  const playerView = getPlayerView(state, "corp");
  const legalActions = getLegalActions(state, "corp");
  const action = legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === sourceId &&
      a.payload?.serverId === "hq",
  )!;
  const source = playerView.own.gripOrHq.find(
    (card) => card.instanceId === sourceId,
  );
  const profile = corpIceInstallDefenseProfile(
    {
      decisionId: "native-hourglass-modal-install",
      matchId: state.matchId,
      eventTail: [], difficulty: "hard", variationKey: state.seed,
      actionNumber: state.stateVersion, profileId: "maintenance-window-native",
      playerView,
      legalActions,
      side: "corp",
    },
    action,
    source,
    "hq",
  );
  expect(profile).toMatchObject({
    isVisibleIce: true,
    hasImmediateStop: true,
    hasMeaningfulTaxOrDamage: true,
  });
  // This is a capability profile, not a proof of funded protection.
  const installed = apply(state, "corp", (a) => a.actionId === action.actionId);
  expect(installed.corp.servers.find((fort) => fort.id === "hq")!.ice).toContain(sourceId);
  const approach = (credits: number) => {
    const next = structuredClone(installed);
    next.corp.credits = credits;
    return apply(toRunnerTurnFromCorpMain(next), "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq");
  };
  const funded = approach(printedRez(HOURGLASS));
  const rez = getLegalActions(funded, "corp").find(
    (a) => a.type === "rez_ice" && a.source === sourceId,
  )!;
  expect(rez).toBeDefined();
  const paid = apply(funded, "corp", (a) => a.actionId === rez.actionId);
  expect(paid.cardInstances[sourceId]!.rezzed).toBe(true);
  expect(paid.corp.credits).toBe(funded.corp.credits - printedRez(HOURGLASS));
  const unfunded = approach(printedRez(HOURGLASS) - 1);
  expect(getLegalActions(unfunded, "corp").some(
    (a) => a.type === "rez_ice" && a.source === sourceId,
  )).toBe(false);
  expect(unfunded.cardInstances[sourceId]!.rezzed).toBe(false);
});

it("keeps the original break identity and treats the modal branches as alternatives", () => {
  const sub = {
    id: "mode",
    type: "choose_mode",
    modes: [
      {
        id: "normal",
        costs: [],
        subroutine: { id: "normal", type: "runner_lose_credits", amount: 2 },
      },
      {
        id: "maintenance",
        costs: [{ kind: "enter_maintenance", amount: 1 }],
        subroutine: { id: "maintenance", type: "end_the_run" },
      },
    ],
  } as const;
  expect(readVisiblePrintedModeFamily(sub)?.family).toBe(
    "credit_loss_or_end_run",
  );
  const [projected] = projectVisibleModalSubroutines({
    iceInstanceId: "hourglass",
    iceDefinitionId: HOURGLASS,
    effectiveStrength: 3,
    subroutines: [sub],
  }).subroutines;
  expect(projected?.type).toBe("end_the_run");
  expect(printedModeBreakIdentity(projected!)).toBe(sub);
  expect(
    readVisiblePrintedModeFamily({
      ...sub,
      modes: [
        {
          ...sub.modes[0],
          subroutine: { ...sub.modes[0].subroutine, amount: 0 },
        },
        sub.modes[1],
      ],
    }),
  ).toBeUndefined();
});
