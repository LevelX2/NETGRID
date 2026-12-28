import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { normalMaintenanceRewardFixture } from "../../../../packages/engine/src/test-fixtures/normal-maintenance-reward-fixture";
import { rollDeterministicDie } from "../../../../packages/engine/src/game/state/draw-random";
import { RandomPurposeCode } from "@netgrid/shared";
import { resource } from "../../../../tests/chrysalid-matrix/headmaster/fixture";
import { hardwiredFixture } from "../../../../tests/chrysalid-matrix/hardwired-customization/fixture";
import * as atlas from "../../../../tests/maintenance-window/atlas/fixture";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  getLegalActions,
  getPlayerView,
  replayEvents,
  hashState,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  fixture,
  runnerDeck,
  strong,
  placeCorpRoot,
  apply,
} from "../../../../tests/maintenance-window/front-money/fixture";
import {
  aubreyActivate,
  aubreyFixture,
  aubreyLaunch,
  driveAubreyRun,
} from "../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  moveRunnerCardToGrip,
  putCorpRootInRemote,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import {
  trodesFixture,
  protectedRunOffer,
} from "../../../../tests/cards/skin-inductance-trodes/fixture";
import { deriveOpponentActionCues } from "../../app/action-cues";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";

const messages = { de, en, fr };
const cards = listPublicCardViews();
const normalize = (text: string) =>
  text.replace(/\s+/gu, " ").replace(/\s+:/gu, ":").trim();
function check(
  before: GameState,
  after: GameState,
  amount: number,
  loss?: number,
) {
  const steps = after.eventLog.slice(before.eventLog.length);
  const replay = replayEvents(before, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  for (const side of ["corp", "runner", "observer"] as const) {
    const read = (state: GameState) =>
      side === "observer"
        ? state.eventLog
            .slice(-steps.length)
            .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(state, side).publicEvents.slice(-steps.length);
    const events = read(after);
    expect(read(replay.state)).toEqual(events);
    const final = events.at(-1)!;
    const pending = events.find(
      (e) => e.publicPayload.runnerCostPenaltySupportWindowOpened === true,
    );
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError(e) {
          throw e;
        },
      }) as unknown as ChronicleTranslate;
      const ids = events.flatMap(publicChronicleCardDefinitionIds);
      const cardPresentationsById = Object.fromEntries(
        cards
          .filter((c) => ids.includes(c.cardDefinitionId))
          .map((c) => [
            c.cardDefinitionId,
            { title: c.localizations?.[locale]?.title ?? c.title },
          ]),
      );
      const ctx = { cardPresentationsById, translate };
      const title = (e: PublicGameEvent) =>
        normalize(formatChronicleEvent(e, side, ctx).title);
      const item = title(final);
      if (final.publicPayload.prepaidRunPaymentPending === false) {
        const source = cardPresentationsById[651]!.title;
        const activation = pending ?? final;
        const income = normalize(translate("details.compactGain", { amount: 4 }));
        const activated = title(activation);
        expect(activated.split(source), activated).toHaveLength(2);
        expect(activated.split(income), activated).toHaveLength(2);
        if (pending) {
          expect(item.split(source), item).toHaveLength(2);
          expect(item).not.toContain(income);
        }
        if (side !== "observer") {
          const cue = deriveOpponentActionCues({
            viewerSide: side,
            playerView: getPlayerView(after, side),
            events: [activation],
            includeOwnActions: true,
            translate,
            contextByEventId: { [activation.eventId]: ctx },
          })[0]!;
          expect(normalize(cue.title)).toBe(activated);
        }
      }
      const tax = cardPresentationsById[544]!.title;
      const payment = normalize(
        translate("event.breakerPaymentPoolOnly", { amount }),
      ).replace(/\.$/u, "");
      expect(item).toContain(amount === 2 ? "2 × " + tax : tax);
      expect(item.split(payment)).toHaveLength(2);
      const taxLine = normalize(
        translate("event.runStartTax", {
          sources: amount === 2 ? "2 × " + tax : tax,
          payment,
        }),
      );
      const grantId = final.publicPayload.abilityId === "gain_run_only_action"
        ? final.publicPayload.sourceDefinitionId : final.publicPayload.optionalBonusRunSourceDefinitionId;
      const grant = grantId !== undefined ? cardPresentationsById[grantId]!.title : undefined;
      const checkGrant = (text: string) => {
        if (!grant) return;
        expect(text.split(grant), text).toHaveLength(2);
        expect(text).toContain(taxLine);
        expect(text.indexOf(grant), text).toBeGreaterThan(text.indexOf(taxLine) + taxLine.length - 1);
        const roll = cardPresentationsById[1308]?.title;
        if (roll) expect(text.indexOf(roll), text).toBeGreaterThan(text.indexOf(grant));
      };
      if (grant) {
        checkGrant(item);
        if (pending)
          expect(title(pending)).not.toMatch(/Pflichtaktion|Zusatzaktion|required run action|extra action|action supplémentaire|piratage obligatoire/iu);
        if (side !== "observer") {
          const cue = deriveOpponentActionCues({
            viewerSide: side, playerView: getPlayerView(after, side), events: [final],
            includeOwnActions: true, translate, contextByEventId: { [final.eventId]: ctx },
          })[0]!;
          checkGrant(normalize(cue.title));
        }
      }
      let lossLine: string | undefined;
      if (loss !== undefined) {
        expect(final.publicPayload.runStartLossApplied).toBe(loss);
        expect(final.publicPayload.runStartLossSourceDefinitionIds).toBe("30");
        expect(pending?.publicPayload.runStartLossApplied).toBeUndefined();
        if (pending)
          expect(title(pending)).not.toMatch(/verloren|lost |perdu/u);
        const source = cardPresentationsById[30]!.title;
        lossLine = normalize(
          translate("event.runStartLoss", { source, amount: loss }),
        ).replace(/\.$/u, "");
        expect(item).toContain(lossLine);
        expect(item.indexOf(payment)).toBeLessThan(item.indexOf(lossLine));
        expect(
          withChroniclePresentationForTest(final, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cardPresentationsById, translate)
            .map((e) => e.title)
            .join(" "),
        ).not.toMatch(/verloren|lost |perdu/iu);
        if (side !== "observer") {
          const cue = deriveOpponentActionCues({
            viewerSide: side,
            playerView: getPlayerView(after, side),
            events: [final],
            includeOwnActions: true,
            translate,
            contextByEventId: { [final.eventId]: ctx },
          })[0]!;
          expect(normalize(cue.title)).toContain(lossLine);
        }
      }
      if (final.publicPayload.protectedRunEncounterStrengthIncrease !== undefined) {
        expect(pending?.publicPayload.sourceTrashed).toBeUndefined();
        expect(pending?.publicPayload.resolvedEffects?.some(e => e.kind === "start_run")).not.toBe(true);
        const source = cardPresentationsById[1279]!.title;
        const trash = normalize(translate("details.runActivationTrashed")).replace(/\.$/u, "");
        const start = normalize(translate("details.activatedRunStarted", {
          server: translate("server.rd"),
        })).replace(/\.$/u, "");
        expect(item.split(source), item).toHaveLength(2);
        expect(item.split(trash), item).toHaveLength(2);
        expect(item.split(start), item).toHaveLength(2);
        expect(item.indexOf(payment)).toBeLessThan(item.indexOf(trash));
        expect(item.indexOf(trash)).toBeLessThan(item.indexOf(start));
        expect(item.indexOf(start)).toBeLessThan(item.indexOf(lossLine!));
      }
      if (final.publicPayload.runStartStrengthDecision === "offered") {
        const offer = cardPresentationsById[699]!.title;
        expect(item).toContain(offer);
        expect(item.indexOf(payment)).toBeLessThan(item.indexOf(offer));
      }
      if (amount === 2) {
        expect(item).toMatch(/4 (Credits|credits|crédits)/u);
        expect(item.indexOf("4 ")).toBeLessThan(item.indexOf(payment));
      }
      if (locale === "de")
        expect(
          normalize(
            formatChronicleEvent(final, side, { cardPresentationsById }).title,
          ),
        ).toEqual(item);
      if (pending) {
        expect(
          pending.publicPayload.runnerCostPenaltySupportWindowId,
        ).toBeDefined();
        expect(final.publicPayload.runnerCostPenaltySupportWindowId).toBe(
          pending.publicPayload.runnerCostPenaltySupportWindowId,
        );
        if (pending.publicPayload.prepaidRunActivationPaid === true) {
          expect(pending.publicPayload.actionCostClicks).toBe(1);
          expect(final.publicPayload.actionCostClicks).toBeUndefined();
        } else {
          expect(pending.publicPayload.actionCostClicks).toBeUndefined();
          if (final.publicPayload.optionalBonusRunSourceDefinitionId !== undefined) {
            expect(final.publicPayload.actionCostClicks).toBeUndefined();
            expect(pending.publicPayload.optionalBonusRunSourceDefinitionId).toBeUndefined();
            expect(title(pending)).not.toMatch(/Bonus-Run|bonus run|piratage bonus/iu);
          } else expect(final.publicPayload.actionCostClicks).toBe(1);
        }
        expect(title(pending)).not.toContain(payment);
        expect(title(pending)).toMatch(
          /steht noch aus|\bpending\b|reste à effectuer/u,
        );
        if (side !== "observer") {
          const cue = deriveOpponentActionCues({
            viewerSide: side,
            playerView: getPlayerView(after, side),
            events: [pending],
            includeOwnActions: true,
            translate,
            contextByEventId: { [pending.eventId]: ctx },
          })[0]!;
          expect(normalize(cue.title)).toBe(title(pending));
          expect(cue.sound).not.toBe("run_start");
        }
      }
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const text = normalize(
          accessibleCreditText(
            renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
                onError={(e) => {
                  throw e;
                }}
              >
                <ChroniclePanel
                  events={events}
                  cardPresentationsById={cardPresentationsById}
                  side={side}
                  cardDetailsById={{}}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            ),
          ),
        );
        expect(text).toContain(tax);
        checkGrant(text);
        const { prepaidRunPaymentPending, serverId } = final.publicPayload;
        if (prepaidRunPaymentPending === false ||
            final.publicPayload.protectedRunEncounterStrengthIncrease !== undefined) {
          const target = translate("server." + serverId);
          expect(item).toContain(target);
          expect(text.split(target), text).toHaveLength(2);
          expect(text).toContain(normalize(translate("group.run", { server: target })));
          if (pending) expect(title(pending)).toContain(target);
        }
        if (prepaidRunPaymentPending === false && serverId === "archives") {
          const success = normalize(translate("details.activatedRunCompleted")).replace(/\.$/u, "");
          expect(text.split(success), text).toHaveLength(2);
          expect(text.indexOf(success)).toBeGreaterThan(text.indexOf(payment));
        }
        // Chiba's activation can cost exactly as much as the subsequent run.
        expect(text.split(taxLine)).toHaveLength(2);
        if (pending) {
          expect(text).not.toMatch(/steht noch aus|\bpending\b|reste à effectuer/u);
          if (pending.publicPayload.prepaidRunActivationPaid) {
            const activation = normalize(
              translate("details.groupedOverloadedRunActivation", {
                subject: "R",
                source: cardPresentationsById[651]!.title,
              }),
            )
              .replace(/^R:\s*/u, "")
              .replace(/\.$/u, "");
            expect(text).toContain(activation);
            expect(text).toMatch(/4 (Credits|credits|crédits)/u);
          }
          expect(text).toContain(cardPresentationsById[191]!.title);
          expect(text.toLowerCase().split(payment.toLowerCase())).toHaveLength(
            3,
          );
        }
        if (amount === 2) expect(text).toMatch(/4 (Credits|credits|crédits)/u);
        if (lossLine) {
          expect(text.split(lossLine)).toHaveLength(2);
          expect(text.match(/verloren|lost |perdu/giu)).toHaveLength(1);
          if (loss === 1)
            expect(text).toMatch(
              /1 Credit verloren|lost 1 credit|1 crédit perdu/iu,
            );
        }
      }
    }
  }
}

it("separates the actual tax from income and loss on one activation", () => {
  const { state, source } = fixture(0);
  placeCorpRoot(state, 544, "hq");
  placeCorpRoot(state, 544, "rd", 1);
  placeCorpRoot(state, 30, "archives");
  state.runner.tags = 1;
  const after = apply(state, strong(state, source));
  expect(after.run).toBeUndefined();
  const p = getPlayerView(after, "corp").publicEvents.at(-1)!.publicPayload;
  expect(p.runBecameSuccessful).toBe(true);
  expect(p.resolvedEffects?.filter((e) => e.kind === "start_run")).toEqual([
    expect.objectContaining({
      serverId: "archives", accessServerId: "archives",
      runId: state.stateVersion + 1, endedRun: true, sourceDefinitionId: 651,
    }),
  ]);
  check(state, after, 2, 1);
});

it("shows each start tax separately from the price of Aubrey", () => {
  const f = aubreyFixture({ credits: 4, tax: true });
  const active = aubreyActivate(f);
  const first = aubreyLaunch(active);
  check(active, first, 1);
  const ready = driveAubreyRun(first);
  check(ready, aubreyLaunch(ready), 1);
});

it.each([false, true])(
  "waits for payment after opening a bank window (prepaid %s)",
  (prepaid) => {
    const { state: s, source } = fixture(6, {
      ...runnerDeck,
      cards: [...runnerDeck.cards, { id: 191, quantity: 1 }],
    });
    const bank = moveRunnerCardToGrip(s, 191);
    const before = apply(
      s,
      getLegalActions(s, "runner").find(
        (a) => a.type === "install_card" && a.source === bank,
      )!,
    );
    before.runner.credits = prepaid ? 0 : 1;
    before.runner.clicks = 4;
    placeCorpRoot(before, 544, "hq");
    placeCorpRoot(before, 30, "hq");
    before.runner.tags = 1;
    const offer = prepaid
      ? strong(before, source, "hq")
      : getLegalActions(before, "runner").find(
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        )!;
    const pending = apply(before, offer);
    const support = apply(
      pending,
      getLegalActions(pending, "runner").find((a) => a.source === bank)!,
    );
    const resume = getLegalActions(support, "runner").find(
      (a) => a.actionId === offer.actionId,
    )!;

    check(before, apply(support, resume), 1, 1);
  },
);

it("waits for payment before reporting a signed hardware run", () => {
  const f = trodesFixture();
  let s = f.installed;
  addCorpCardToHqForTest(s, 544, "trodes-tax");
  const tax = putCorpRootInRemote(s, 544);
  s.cardInstances[tax]!.rezzed = s.cardInstances[tax]!.faceup = true;
  addRezzedCorpRootForTest(s, 30, "rd", "street");
  s.runner.tags = 1;
  const bank = "trodes-chiba-bank";
  addRunnerHandCard(s, bank, 191);
  s = apply(
    s,
    getLegalActions(s, "runner").find(
      (a) => a.type === "install_card" && a.source === bank,
    )!,
  );
  s.runner.credits = 1;
  const offer = protectedRunOffer(s, f.source)!;
  const pending = apply(s, offer);
  const supported = apply(
    pending,
    getLegalActions(pending, "runner").find((a) => a.source === bank)!,
  );
  const started = apply(
    supported,
    getLegalActions(supported, "runner").find(
      (a) => a.actionId === offer.actionId,
    )!,
  );

  check(s, started, 1, 1);
});

it("uses the supplied breakdown and rejects missing or conflicting run receipts", () => {
  const { state } = fixture(4);
  placeCorpRoot(state, 544, "hq");
  const after = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!,
  );
  const event = getPlayerView(after, "corp").publicEvents.at(-1)!;
  const p = event.publicPayload;
  const { runCreditPayments, runStartTaxCredits, ...withoutPrice } = p;
  const receipt = runCreditPayments![0]!;
  const cardPresentationsById = {
    544: { title: "Tax" },
    631: { title: "Visible" },
  };
  const show = (changes: Partial<typeof p>) =>
    formatChronicleEvent(
      { ...event, publicPayload: { ...p, ...changes } },
      "corp",
      { cardPresentationsById },
    ).title;
  for (const incomplete of [
    withoutPrice,
    { ...withoutPrice, runStartTaxCredits, prepaidRunPaymentPending: true },
    { ...withoutPrice, runStartTaxCredits },
    { ...withoutPrice, runStartTaxCredits: -1 },
  ])
    expect(() =>
      formatChronicleEvent({ ...event, publicPayload: incomplete }, "corp", {
        cardPresentationsById,
      }),
    ).toThrow(/chronicle_run_payment/);
  for (const changes of [
    { runCreditPayments: [] },
    { runCreditPayments: [receipt, receipt] },
    { runnerCostPenaltySupportWindowOpened: true },
    { runStartTaxCredits: 2 },
    { runStartTaxPaid: 0 },
    { runStartTaxSourceDefinitionIds: "631" },
    { runCreditPayments: [{ ...receipt, hiddenHostedCredits: 1 }] },
    { runCreditPayments: [{ ...receipt, causeDefinitionIds: [] }] },
  ])
    expect(() => show(changes)).toThrow(/chronicle_run_payment/);
  expect(() => formatChronicleEvent(event, "corp")).toThrow(
    /chronicle_run_payment_cause_missing/,
  );

  // A controlled receipt with three contributions, including an anonymous one.
  const mixed = {
    ...receipt,
    amount: 3,
    hiddenHostedCredits: 1,
    causeDefinitionIds: [544, 544, 544],
    reserves: [
      {
        sourceDefinitionId: 631,
        amount: 1,
        remaining: 2,
        counterType: "recurring_credit" as const,
      },
    ],
  };
  const split = {
    runCreditPayments: [mixed],
    runStartTaxCredits: 3,
    runStartTaxSourceDefinitionIds: "544,544,544",
  };
  const text = show(split);
  expect(text).toContain("3 × Tax");
  expect(text).toContain("3 Credits bezahlt");
  expect(text).toContain("1 von Visible");
  expect(text).toContain("1 von verdeckten Quellen");
  expect(text).toContain("1 aus dem Creditpool");
  expect(text).toMatch(/2 wiederkehrende/i);
  expect(
    publicChronicleCardDefinitionIds({
      ...event,
      publicPayload: { ...p, ...split },
    }),
  ).toContain(631);
  expect(() =>
    show({
      ...split,
      runCreditPayments: [
        { ...mixed, reserves: [{ ...mixed.reserves[0]!, remaining: -1 }] },
      ],
    }),
  ).toThrow(/chronicle_run_payment/);
});

it("charges the run before offering Atlas", () => {
  const f = atlas.main({ hidden: true });
  addCorpCardToHqForTest(f.state, 544, "atlas-tax");
  const tax = putCorpRootInRemote(f.state, 544);
  f.state.cardInstances[tax]!.rezzed = f.state.cardInstances[tax]!.faceup =
    true;
  const { initial, state } = atlas.start(f);
  expect(state.eventLog.at(-1)!.publicPayload.runStartStrengthDecision).toBe(
    "offered",
  );
  check(initial, state, 1);
});

it("binds the maintenance bonus run to the paid start after funding", () => {
  const f = normalMaintenanceRewardFixture(1);
  addCorpCardToHqForTest(f.state, 544, "bonus-run-tax");
  const tax = putCorpRootInRemote(f.state, 544);
  f.state.cardInstances[tax]!.rezzed = f.state.cardInstances[tax]!.faceup = true;
  const bank = "bonus-run-chiba";
  addRunnerHandCard(f.state, bank, 191);
  const installed = apply(f.state, getLegalActions(f.state, "runner").find(
    a => a.type === "install_card" && a.source === bank,
  )!);
  const before = apply(installed, getLegalActions(installed, "runner").find(
    a => a.type === "repair_card" && a.source === f.targets[0],
  )!);
  before.runner.credits = 1;
  const action = getLegalActions(before, "runner").find(
    a => a.payload?.bonusRunSource === 694 && a.payload?.serverId === "hq",
  )!;
  const pending = apply(before, action);
  expect(pending.runnerTurnFlags?.bonusRunPending).toBe(true);
  expect(pending.eventLog.at(-1)!.publicPayload.optionalBonusRunSourceDefinitionId).toBeUndefined();
  const funded = apply(pending, getLegalActions(pending, "runner").find(a => a.source === bank)!);
  const after = apply(funded, getLegalActions(funded, "runner").find(a => a.actionId === action.actionId)!);
  expect(after.runnerTurnFlags?.bonusRunPending).toBe(false);
  expect(after.runner.clicks).toBe(before.runner.clicks);
  expect(after.eventLog.at(-1)!.publicPayload.optionalBonusRunSourceDefinitionId).toBe(694);
  check(before, after, 1);
});

it.each([1050, 399].flatMap(id => [false, true].map(roll => ({ id, roll }))))(
  "consumes the run-only grant from $id only once, after funding (roll $roll)", ({ id, roll }) => {
    const f = hardwiredFixture({ clicks: 2, installed: id === 1050 });
    const source = id === 1050 ? f.source! : resource(f.state, id, "limited");
    const receipt = id === 1050 ? "Pflichtaktion von Hardwired genutzt" : "Zusatzaktion von Wilson genutzt";
    addCorpCardToHqForTest(f.state, 544, "mandatory-tax");
    const tax = putCorpRootInRemote(f.state, 544);
    f.state.cardInstances[tax]!.rezzed = f.state.cardInstances[tax]!.faceup =
      true;
    if (roll) {
      f.state.runnerCyberPsychosis = { sourceDefinitionId: 1308, markers: 1 };
      // Install, open payment, accept support, then start the run.
      const purpose = [RandomPurposeCode.CyberPsychosisRunDie, 1308, f.state.stateVersion + 4] as const;
      for (let n = 0; n < 80; n++) {
        f.state.seed = "grant-funded-" + n;
        if (rollDeterministicDie(structuredClone(f.state), purpose) === 2) break;
      }
    }
    const bank = "mandatory-chiba";
    addRunnerHandCard(f.state, bank, 191);
    const before = apply(
      f.state,
      getLegalActions(f.state, "runner").find(
        (a) => a.type === "install_card" && a.source === bank,
      )!,
    );
    before.runner.credits = 1;
    const offer = getLegalActions(before, "runner").find(
      (a) =>
        a.payload?.runOnlyAction === true && a.source === source &&
        a.payload?.serverId === "hq",
    )!;
    const pending = apply(before, offer);
    expect(
      pending.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn ?? [],
    ).not.toContain(source);
    const supported = apply(
      pending,
      getLegalActions(pending, "runner").find((a) => a.source === bank)!,
    );
    const started = apply(
      supported,
      getLegalActions(supported, "runner").find(
        (a) => a.actionId === offer.actionId,
      )!,
    );
    expect(started.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn).toEqual([source]);
    if (roll) {
      expect(started.eventLog.at(-1)!.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({ reason: "cyber_psychosis_run_die", dieRoll: 2 }),
      );
    }
    if (id === 399) expect(started.run?.runActionSpendingCap?.limit).toBe(3);
    const cardPresentationsById = {
      1050: { title: "Hardwired" },
      399: { title: "Wilson" },
      1308: { title: "Cyber" },
      544: { title: "Tax" },
    };
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(started, side).publicEvents.slice(-3);
      const title = (i: number) =>
        formatChronicleEvent(events[i]!, side, { cardPresentationsById }).title;
      expect(title(0)).not.toContain(receipt);
      expect(title(2).split(receipt)).toHaveLength(2);
    }
    check(before, started, 1);
  },
);

it.each([0, 2])(
  "limits a loss of three to the available %i credits, even without a start tax",
  (credits) => {
    const { state } = fixture(credits);
    placeCorpRoot(state, 30, "hq");
    state.runner.tags = 3;
    const after = apply(
      state,
      getLegalActions(state, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      )!,
    );
    expect(after.runner.credits).toBe(0);
    const replay = replayEvents(
      state,
      after.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      expect(getPlayerView(replay.state, side).publicEvents.at(-1)).toEqual(
        event,
      );
      expect(event.publicPayload).toMatchObject({
        runStartLossCredits: 3,
        runStartLossApplied: credits,
      });
      for (const locale of ["de", "en", "fr"] as const) {
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError(e) {
            throw e;
          },
        }) as unknown as ChronicleTranslate;
        const line = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: { 30: { title: "Street Enforcer" } },
        }).title;
        expect(line).toContain(
          translate("event.runStartLoss", {
            source: "Street Enforcer",
            amount: credits,
          }),
        );
        expect(line).toMatch(
          new RegExp(credits + " (Credits|credits|crédits)", "u"),
        );
      }
      const cards = { 30: { title: "Straßen-Vollstrecker" } };
      const show = (extra: Partial<typeof event.publicPayload>) =>
        formatChronicleEvent(
          { ...event, publicPayload: { ...event.publicPayload, ...extra } },
          side,
          { cardPresentationsById: cards },
        ).title;
      expect(show({})).toContain("Straßen-Vollstrecker");
      expect(show({})).toContain(credits + " Credits verloren");
      expect(show({})).not.toMatch(/bezahlt|3 Credits/);
      expect(() => show({ runStartLossApplied: 1 })).toThrow(
        /chronicle_run_loss/,
      );
      expect(() => show({ resolvedEffects: [] })).toThrow(/chronicle_run_loss/);
      expect(() => show({ runStartLossSourceDefinitionIds: "" })).toThrow(
        /chronicle_run_loss/,
      );
    }
  },
);

it("preserves multiplicity, excludes an unrezzed copy and keeps another equal loss", () => {
  const { state } = fixture(4);
  state.runner.tags = 1;
  // Deliberately duplicate public upgrades to exercise an aggregate binding.
  placeCorpRoot(state, 30, "rd");
  addRezzedCorpRootForTest(state, 30, "rd", "second");
  const concealed = addRezzedCorpRootForTest(state, 30, "rd", "concealed");
  state.cardInstances[concealed]!.faceup = state.cardInstances[
    concealed
  ]!.rezzed = false;
  const after = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!,
  );
  expect(after.runner.credits).toBe(2);
  const catalog = { 30: { title: "Street Enforcer" } };
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(after, side).publicEvents.at(-1)!;
    expect(event.publicPayload.runStartLossSourceDefinitionIds).toBe("30,30");
    const title = formatChronicleEvent(event, side, {
      cardPresentationsById: catalog,
    }).title;
    expect(title).toContain("2 × Street Enforcer");
    expect(title).toContain("2 Credits verloren");
    const effect = event.publicPayload.resolvedEffects!.find(
      (e) => e.reason === "start_of_run",
    )!;
    // Controlled additional effect with the same amount, but a separate identity.
    const separate = {
      ...effect,
      effectId: effect.effectId + 1,
      reason: "other_loss",
    };
    const injected = {
      ...event,
      publicPayload: {
        ...event.publicPayload,
        resolvedEffects: [effect, separate],
      },
    };
    expect(
      withChroniclePresentationForTest(injected, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, catalog, undefined).map((i) => i.id),
    ).toEqual([event.eventId + ":effect:" + separate.effectId]);
    expect(() =>
      formatChronicleEvent(
        {
          ...event,
          publicPayload: {
            ...event.publicPayload,
            resolvedEffects: [
              effect,
              { ...separate, effectId: effect.effectId },
            ],
          },
        },
        side,
        { cardPresentationsById: catalog },
      ),
    ).toThrow(/chronicle_run_loss/);
  }
});
