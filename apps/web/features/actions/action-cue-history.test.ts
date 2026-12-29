import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { PublicGameEvent } from "@netgrid/shared";
import { useMatchPresentation } from "../match-session/useMatchPresentation";
import { deriveDamageImpactCues } from "../../app/action-cues";
import { createGame, getPlayerView } from "@netgrid/engine";
import type { ChronicleTranslate } from "../../app/chronicle";
import { createTranslator } from "use-intl/core";
import { expect, it, vi } from "vitest";
import {
  apply,
  applyChoice,
  toCorpTurnFromRunnerMain,
  toRunnerTurn,
  v181CardReleaseGame,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  actionCueWindow,
  deriveEventPresentation,
} from "../../app/action-cues";
import {
  confirmedEventSounds,
  localActionSoundKey,
  resourceEffectSounds,
  takeConfirmedActionSounds,
} from "./local-action-sounds";
import { chronicleContextByEventId } from "../chronicle/ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };

it.each(["corp", "runner"] as const)("orders two turn changes in one delivery for %s", viewerSide => {
  const initial = createGame({ seed: "cue-game-test" });
  const setup = applyChoice(initial, "runner", "keep");
  const start = applyChoice(setup, "corp", "keep");
  const runner = toRunnerTurn(start);
  const corp = toCorpTurnFromRunnerMain(runner);
  const playerView = getPlayerView(corp, viewerSide);
  const events = playerView.publicEvents;
  const baseline = actionCueWindow(getPlayerView(setup, viewerSide).publicEvents, undefined);
  const batch = actionCueWindow(events, baseline.latest);
  if (batch.diagnostic) throw Error(batch.diagnostic.code);
  for (const actionCuesEnabled of [true, false]) {
    const { cues, actionSound } = deriveEventPresentation({
      viewerSide, playerView, events, lastPresentedEventId: batch.lastPresentedEventId,
      contextByEventId: chronicleContextByEventId(events, {}),
    }, { matchEnded: false, actionCuesEnabled });
    const played = batch.newEvents.flatMap(event => confirmedEventSounds(event, actionSound(event)));
    expect(played.map(cue => cue.sound)).toEqual([
      "corp_turn", "draw", "runner_turn", "corp_turn", "draw",
    ]);
    expect(cues.some(cue => cue.sound === "choice")).toBe(false);
  }
  // Neither joining this board, a retransmission nor rolling back plays a turn.
  expect(actionCueWindow(events, undefined).newEvents).toEqual([]);
  expect(actionCueWindow(events, batch.latest).newEvents).toEqual([]);
  expect(actionCueWindow(getPlayerView(runner, viewerSide).publicEvents, batch.latest).newEvents).toEqual([]);
});

it.each([0, 1])("sounds only the credit reaching the pool with %i redirected", (redirect) => {
  const initial = apply(v181CardReleaseGame("cue-allocation"), "corp", a => a.type === "mandatory_draw");
  addRezzedCorpRootForTest(initial, 541, "r2", "firm");
  const opened = apply(initial, "corp", a => a.type === "gain_credit" && a.source === "basic_action");
  const result = applyChoice(opened, "corp", `redirect_${redirect}`);
  expect(result.corp.credits).toBe(initial.corp.credits + 1 - redirect);
  for (const viewerSide of ["corp", "runner"] as const) {
    const playerView = getPlayerView(result, viewerSide);
    const events = playerView.publicEvents.slice(-2);
    const { actionSound, cues } = deriveEventPresentation({
      viewerSide, playerView, events, includeOwnActions: true,
      contextByEventId: chronicleContextByEventId(events, {}, {
        cardPresentationsById: { 541: { title: "Investment Firm" } },
      }),
    }, { matchEnded: false, actionCuesEnabled: true });
    expect(cues.some(cue => cue.sound)).toBe(false);
    expect(events.map(actionSound)).toEqual([undefined, undefined]);
    expect(events.map(resourceEffectSounds)).toEqual([
      [], redirect ? [] : [{ sound: "credit", soundCount: 1 }],
    ]);
  }
});

it("announces only the new credit after replacing a draw at the same event number", () => {
  const initial = toRunnerTurn(v181CardReleaseGame("cue-history"));
  const draw = apply(
    initial,
    "runner",
    (action) => action.type === "draw_card",
  );
  const gain = apply(
    initial,
    "runner",
    (action) => action.type === "gain_credit",
  );
  assertReplay(initial, draw);
  assertReplay(initial, gain);
  expect(gain.runner.credits).toBe(initial.runner.credits + 1);
  for (const viewerSide of ["corp", "runner"] as const) {
    const original = getPlayerView(draw, viewerSide);
    const playerView = getPlayerView(gain, viewerSide);
    const baseline = actionCueWindow(original.publicEvents, undefined);
    expect(baseline.newEvents).toEqual([]);
    // Native timelines with a controlled server revision and redelivery.
    const receipt = { ...playerView.publicEvents.at(-1)!, historyRevision: 1 };
    expect(receipt.eventId).toBe(baseline.latest?.eventId);
    const deliveries = [
      ...playerView.publicEvents.slice(0, -1),
      receipt,
      structuredClone(receipt),
    ];
    const step = actionCueWindow(deliveries, baseline.latest);
    if (step.diagnostic) throw Error(step.diagnostic.code);
    expect(step.newEvents).toEqual([receipt]);
    expect(actionCueWindow(deliveries, step.latest).newEvents).toEqual([]);
    const receipts = new Set(
      viewerSide === "runner"
        ? [
            localActionSoundKey(
              viewerSide,
              receipt.stateVersionBefore,
              "gain_credit",
            ),
          ]
        : [],
    );
    const buffered = takeConfirmedActionSounds(
      step.newEvents,
      viewerSide,
      receipts,
      [],
    );
    expect(receipts.size).toBe(0);
    const confirmed = takeConfirmedActionSounds(
      step.newEvents,
      viewerSide,
      receipts,
      buffered,
    );
    expect(confirmed).toEqual(viewerSide === "runner" ? [step.latest] : []);
    expect(
      takeConfirmedActionSounds(
        [{ ...receipt, historyRevision: 2 }],
        viewerSide,
        receipts,
        buffered,
      ),
    ).toEqual([]);
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
      }) as unknown as ChronicleTranslate;
      const { cues, damageImpacts, actionSound } = deriveEventPresentation(
        {
          viewerSide,
          playerView,
          events: step.events,
          lastPresentedEventId: step.lastPresentedEventId,
          includeOwnCreditChanges: true,
          locallySoundedEventIds: new Set(
            confirmed.map((item) => item.eventId),
          ),
          contextByEventId: chronicleContextByEventId(
            step.events,
            {},
            { translate },
          ),
          translate,
        },
        { matchEnded: false, actionCuesEnabled: true },
      );
      expect(damageImpacts).toEqual([]);
      expect(cues).toHaveLength(1);
      expect(cues[0]).toMatchObject({
        actionType: "gain_credit",
        actor: "runner",
        creditChanges: [
          {
            side: "runner",
            before: initial.runner.credits,
            after: gain.runner.credits,
          },
        ],
        actionUse: { label: "1" },
      });
      expect(cues[0]!.sound).toBeUndefined();
      expect(actionSound(receipt)).toEqual(
        viewerSide === "runner" ? undefined : { sound: "credit", soundCount: 1 },
      );
      expect(cues[0]!.title).toContain(
        translate("event.creditsGained", {
          subject: translate(
            viewerSide === "runner" ? "actor.you" : "actor.runner",
          ),
          amount: 1,
        }),
      );
    }
  }
});

it("keeps an accepted impact separate from a conflicting access in the rendered match hook (synthetic)", () => {
  const { pendingChoice, ...view } = getPlayerView(
    toRunnerTurn(v181CardReleaseGame("cue-conflict")),
    "runner",
  );
  expect(pendingChoice).toBeUndefined();
  const operation = {
    eventId: 42,
    historyRevision: 0,
    type: "play_operation",
    stateVersionBefore: 40,
    stateVersionAfter: 41,
    publicPayload: {
      actionType: "play_operation",
      actor: "corp",
      damageResolved: true,
      damageType: "meat",
      damageAmount: 2,
      cardsTrashed: 2,
    },
  } satisfies PublicGameEvent;
  const access = {
    ...operation,
    type: "access_card",
    historyRevision: 1,
    publicPayload: {
      actor: "runner",
      actionType: "access_card",
      cardDefinitionId: 552,
      title: "Setup!",
      serverLabel: "HQ",
    },
  } satisfies PublicGameEvent;
  const [hit] = deriveDamageImpactCues({
    viewerSide: "runner",
    playerView: { ...view, legalActions: [] },
    events: [operation],
  });
  expect(hit).toBeDefined();
  function Probe({ events }: { events: PublicGameEvent[] }) {
    const model = useMatchPresentation({
      payload: {
        matchId: "cue-conflict",
        matchStatus: "active",
        matchVersion: 3,
        isPublic: false,
        side: "runner",
        opponentStatus: { side: "corp", connected: true },
        playerView: { ...view, legalActions: [], publicEvents: events },
      },
      locale: "en",
      activeMatchIsGame: true,
      catalogDetailsById: {},
      pendingAccessContinuationRef: { current: null },
    });
    if (!model.currentDamageImpact) {
      model.setDamageImpactQueue([hit!]);
      return null;
    }
    return JSON.stringify([
      model.accessReveal?.identity,
      model.accessDamageImpact?.cueId,
      model.standaloneDamageImpact?.cueId,
    ]);
  }
  const render = (events: PublicGameEvent[]) => {
    vi.stubGlobal("window", { localStorage: { getItem: () => null } });
    try {
      return renderToStaticMarkup(createElement(Probe, { events }));
    } finally {
      vi.unstubAllGlobals();
    }
  };
  expect(render([operation, access])).toBe(render([operation]));
  expect(render([access, operation])).toBe(render([operation]));
  expect(render([access, structuredClone(access)])).toBe(render([access]));
  expect(render([operation])).toContain(hit!.cueId);
  expect(render([access])).not.toBe(render([operation]));
  expect(render([access])).toContain("historyRevision");
});
