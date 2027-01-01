import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { spendLimitSetup } from "../../../../tests/fixtures/chronicle-run-spend-limit";
import { chronicleServerLabel } from "./model/chronicle-public-location";
import { coreRunEnd, deckHostTrace, hardwareTrace, heldRigTrash, jukeboxTrace, mixedRepaymentDamage, programLostOnLaterRun, protectedRigBackup, prototypeTrace, rigTrashAccess, rigTrashBackupWithChild, rigTrashHostedProgram, rigTrashJukebox, rigTrashProtection, sharedDeckTargets, spinChipSelection, spinChipTrace } from "../../../../tests/fixtures/chronicle-run-damage";
import { basicInjectionRun, celeritineAutoInjectFixture } from "../../../../tests/cards/celeritine-auto-inject/fixture";
import { terminalRepaymentFixture, terminalQueuedRewardFixture } from "../../../../tests/cards/celeritine-auto-inject/terminal-repayment-fixture";
import { boostRun, celeritineBoosterFixture } from "../../../../tests/cards/celeritine-booster/fixture";
import { apply, choose, offer } from "../../../../tests/maintenance-window/switchyard/fixture";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { deckHostAmbush } from "../../../../tests/chrysalid-matrix/tenebrum-roundhouse/fixture";
import { aubreyFixture, aubreyActivate, aubreyLaunch } from "../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import {
  installRunnerHardwareForTest, installRunnerResourceForTest, keepOnlyCorpArchivesCards,
  putCorpCardOnTopOfRd, scoreCorpAgendaForTest, setCardCounterForTest, toRunnerTurn, v192CardReleaseGame,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../packages/engine/src/game/state/zone-mutation";
import { accessRevealFromLatestEvent } from "../actions/access-review-derivation";
import { accessPresentationOwnsActionCue } from "../actions/access-presentation";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { coalesceActionCues, cueOwnsAction, damageAudioCuesForEvent, deriveEventPresentation, dismissDamageImpact, filterActionCues } from "../../app/action-cues";
import { accessibleCreditText, markupAttributes, markupElementTexts, markupText } from "../../test-utils/markup";
import { presentation } from "../../test-utils/chronicle-run-start";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { formatChronicleEffectItems, formatChronicleEvent } from "./chronicle";

const cards = listPublicCardViews();
const modes = ["simple", "medium", "full"] as const;

function* repaymentViews(initial: GameState, result: GameState) {
  const steps = result.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
  for (const side of ["corp", "runner", "observer"] as const) {
    const read = (s: GameState) => side === "observer"
      ? s.eventLog.slice(-steps.length).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
      : getPlayerView(s, side).publicEvents.slice(-steps.length);
    const events = read(result);
    expect(read(replay.state)).toEqual(events);
    const end = events.at(-1)!;
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const { cardPresentationsById: titles, translate: t } = ui;
      function effects(group?: string) {
        return withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t, { runGroupServerId: group ?? null }).filter(i => i.category === "run");
      }
      const live = side === "observer" ? undefined : deriveEventPresentation({
        viewerSide: side, events: [end], playerView: getPlayerView(result, side),
        includeOwnCreditChanges: false, includeAutomaticEffectCues: true,
        translate: t, contextByEventId: { [end.eventId]: { cardPresentationsById: titles, translate: t } },
      }, { matchEnded: !!result.winner, actionCuesEnabled: true });
      const cues = live?.cues;
      const visible = cues && filterActionCues(coalesceActionCues(null, [], cues),
        cue => !accessPresentationOwnsActionCue(cue.actionType)).queue.filter(cue => !cueOwnsAction(cue));
    yield { ...ui, side, locale, events, end, titles, t, effects, visible, cues, impacts: live?.damageImpacts,
      actionSound: live?.actionSound };
    }
  }
}

it.each([false, true])("charges the limit before repayment and a possible bonus (booster %s)", booster => {
  const f = celeritineAutoInjectFixture({ credits: 0, tags: 0, scored: false, installedCopies: 1 });
  const initial = f.state;
  addRezzedCorpRootForTest(initial, 124, "r1", "limit");
  if (booster) {
    addRunnerHandCard(initial, "extra-run-source", 335);
    installRunnerHardwareForTest(initial, 335);
  }
  const start = booster ? boostRun(initial, f.boosterId, "r1") : basicInjectionRun(initial, "r1");
  const declared = choose(start, "spend_3");
  const accessed = apply(declared, offer(declared, "runner", a => a.type === "access_card"));
  const ended = apply(accessed, offer(accessed, "runner", a => a.type === "decline_trash"));
  expect(ended.runner.credits).toBe(0);
  expect(ended.runner.grip.length).toBe(initial.runner.grip.length - (booster ? 2 : 0));
  for (const { events, end, titles, t, effects, visible, impacts, render, show, side, locale } of repaymentViews(initial, ended)) {
    if (impacts) expect(impacts).toMatchObject(booster
      ? [{ sourceDefinitionId: 1197, sourceLabel: titles[1197]!.title, amount: 1 }]
      : []);
    const grouped = effects("r1");
    const standalone = effects();
    const sources = booster ? [124, 1197, 1277, 335] : [124, 1277];
    expect(grouped.map(item => item.cardDefinitionId)).toEqual(sources);
    expect(publicChronicleCardDefinitionIds(end)).toEqual(expect.arrayContaining(sources));
    expect(end.publicPayload.runEndDamagePosition).toBe(booster ? "only" : undefined);
    const receipt = end.publicPayload.runCreditRepayment!;
    const last = { sourceDefinitionId: 1277, incident: Number(booster), due: 3, paid: 0, meatDamage: null };
    expect(receipt).toEqual({ runId: start.run!.runId, serverId: "r1",
      entries: booster ? [{ sourceDefinitionId: 1197, incident: 0, due: 6, paid: 6, meatDamage: {
        amount: 1, cardsTrashed: 1, flatline: false,
        runnerGripBefore: ended.runner.grip.length + 1, runnerGripAfter: ended.runner.grip.length,
      } }, last] : [last] });
    expect(end.publicPayload.runSpendLimitSettlement?.lostCredits).toBe(3);
    const fort = t("server.remote") + " 1";
    const payment = t("details.runCreditRepayment", { source: titles[1277]!.title, paid: 0, due: 3 });
    expect(grouped[booster ? 2 : 1]!.title).toContain(payment);
    expect(grouped[booster ? 2 : 1]!.title).toContain(t("details.runCreditRepaymentShort", { amount: 3 }));
    expect(show(end).title).not.toContain(payment);
    if (booster) expect(grouped[1]!.title).toContain(t("details.runCreditRepaymentDamage", { amount: 1 }));
    expect(standalone[1]!.title).toContain(fort);
    expect(effects("rd")).toEqual(standalone);
    if (locale === "de")
      expect(withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, undefined).filter(i => i.category === "run")).toEqual(standalone);
    if (visible) {
      expect(visible.map(c => c.title)).toEqual(standalone.map(item => item.title));
      expect(visible.map(c => c.cardDefinitionId)).toEqual(sources);
      expect(visible.every(c => !c.relatedCard && !c.sound)).toBe(true);
    }
    for (const mode of modes) {
      const text = render(events, mode);
      expect(text.split(fort), text).toHaveLength(2);
      let before = text.length;
      for (const item of grouped) {
        expect(text.split(item.title), text).toHaveLength(2);
        expect(text.indexOf(item.title), text).toBeLessThan(before);
        before = text.indexOf(item.title);
      }
      expect(render([end], mode)).toContain(standalone[1]!.title);
    }
  }
});

it("keeps the payments of two copies distinct even if both payments look the same", () => {
  const { state: initial, boosterId } = celeritineAutoInjectFixture({
    credits: 2, tags: 3, copies: 2, installedCopies: 2,
  });
  const paid = choose(boostRun(initial, boosterId), "pay");
  const first = choose(paid, "end");
  const second = choose(basicInjectionRun(first), "end");
  for (const { events, t, titles, visible, effects, render, locale } of repaymentViews(initial, first)) {
    const items = effects("rd");
    expect(items.map(i => i.cardDefinitionId)).toEqual([1197, 1277, 1277]);
    expect(items[2]!.title).toContain(t("details.runCreditRepayment", { source: titles[1277]!.title, due: 3, paid: 2 }));
    expect(items[2]!.title).toContain(t("details.runCreditRepaymentShort", { amount: 1 }));
    if (locale === "de") expect(items[2]!.title).toContain("1 Credit war nicht verfügbar");
    if (visible) expect(visible.map(c => c.title)).toEqual(effects().map(i => i.title));
    for (const mode of modes) expect(render(events, mode)).toContain(items[2]!.title);
  }
  for (const { events, effects, visible, render, impacts } of repaymentViews(first, second)) {
    if (impacts) {
      expect(impacts).toMatchObject(Array(2).fill({ sourceDefinitionId: 1277, amount: 1 }));
      expect(impacts[0]!.cueId).not.toBe(impacts[1]!.cueId);
    }
    const items = effects("rd");
    expect(items).toHaveLength(2);
    expect(items[0]!.title).toBe(items[1]!.title);
    expect(items[0]!.id).not.toBe(items[1]!.id);
    if (visible) expect(new Set(visible.map(c => c.cueId)).size).toBe(2);
    for (const mode of modes) expect(render(events, mode).split(items[0]!.title)).toHaveLength(3);
  }
});

it.each([false, true])("reports an immediate Archives repayment even to the acting player (booster %s)", booster => {
  const { state, boosterId } = celeritineAutoInjectFixture({
    credits: 0, tags: 0, scored: false, installedCopies: 1,
  });
  const result = booster ? boostRun(state, boosterId, "archives") : basicInjectionRun(state, "archives");
  expect(result.run).toBeUndefined();
  for (const { events, end, t, titles, render, show, effects, visible } of repaymentViews(state, result)) {
    const source = titles[1277]!.title;
    const advance = t("details.runCreditAdvance", { source, runNumber: 1, granted: 3, due: 3 }).replace(/\.$/u, "");
    const payment = t("details.runCreditRepayment", { source, paid: 3, due: 3 }).replace(/\.$/u, "");
    const title = show(end).title;
    expect(title).toContain(advance);
    expect(title).not.toContain(payment);
    const paid = effects();
    expect(paid.map(i => i.cardDefinitionId)).toEqual(booster ? [1197, 1277] : [1277]);
    if (visible) expect(visible.map(c => c.title)).toEqual(paid.map(i => i.title));
    for (const mode of modes) {
      const text = render(events, mode);
      expect(text.split(payment), text).toHaveLength(2);
      expect(text.split(t("server.archives")), text).toHaveLength(2);
      if (booster) {
        const gain = t("details.compactGain", { amount: 6 });
        expect(text, text).toContain(gain);
        expect(text.indexOf(advance), text).toBeGreaterThan(text.indexOf(gain));
        const first = t("details.runCreditRepayment", { source: titles[1197]!.title, paid: 6, due: 6 }).replace(/\.$/u, "");
        expect(text.indexOf(first), text).toBeLessThan(text.indexOf(advance));
        expect(text.indexOf(payment), text).toBeLessThan(text.indexOf(first));
      }
    }
  }
});

it.each(["sequence", "pair"] as const)("finishes the %s before collecting the immediate Archives debt", kind => {
  const aubrey = aubreyFixture();
  const initial = kind === "sequence" ? toRunnerTurn(v192CardReleaseGame("native-chronicle-sequence")) : aubrey.state;
  if (kind === "sequence") {
    initial.runner.credits = 12;
    addRunnerHandCard(initial, "private-pirate", 174);
    keepOnlyCorpArchivesCards(initial, []);
    putCorpCardOnTopOfRd(initial, 596);
  }
  addRunnerHandCard(initial, "extra", 1277);
  installRunnerHardwareForTest(initial, 1277);
  let result: GameState;
  if (kind === "pair") {
    const first = aubreyLaunch(aubreyActivate(aubrey));
    result = aubreyLaunch(first);
  } else {
    result = apply(initial, offer(initial, "runner", a => a.type === "play_event" && a.source === "private-pirate"));
    for (let i = 0; i < 24 && (result.run || result.runnerTurnFlags?.pendingSequences?.length); i++) {
      result = apply(result, offer(result, result.activeSide, a =>
        a.payload?.multiServerSuccessSequenceRun === true ||
        ["steal_agenda", "access_card", "decline_rez", "decline_trash", "continue_run"].includes(a.type),
      ));
    }
  }
  for (const { events, end, t, titles, render, show, effects, visible } of repaymentViews(initial, result)) {
    const p = end.publicPayload;
    expect(p.runCreditRepayment?.runId).toBe(end.stateVersionAfter);
    if (kind === "sequence") expect(p.fortSequenceResult?.stage).toBe("scored");
    else expect(p.runnerEndRunPairCompleted).toBe(true);
    const grouped = effects("archives");
    const sources = kind === "sequence" ? [174, 1277] : [1277];
    expect(grouped.map(item => item.cardDefinitionId)).toEqual(sources);
    const paid = grouped.at(-1)!.title;
    expect(paid).toContain(t("details.runCreditRepaymentDamage", { amount: 1 }));
    expect(show(end).title).not.toContain(paid);
    if (visible) expect(visible.map(c => c.title)).toEqual(effects().map(i => i.title));
    for (const mode of modes) {
      const text = render(events, mode);
      // The second and third runs of the sequence have identical receipts.
      expect(text.split(paid), text).toHaveLength(kind === "sequence" ? 3 : 2);
      expect(render([end], mode).split(paid)).toHaveLength(2);
      const outcome = kind === "sequence" ? grouped[0]!.title : titles[1058]!.title;
      expect(text.indexOf(outcome), text).toBeGreaterThan(text.indexOf(paid));
      expect(render([end], mode).split(t("server.archives")), text).toHaveLength(2);
    }
  }
});

it.each(["loss", "income"])("orders the immediate payment with a separate %s", kind => {
  const { state } = celeritineAutoInjectFixture({
    credits: 0, tags: kind === "loss" ? 1 : 0, scored: false, installedCopies: 1,
  });
  if (kind === "loss") addRezzedCorpRootForTest(state, 30, "archives", "street");
  else {
    addRunnerHandCard(state, "income", 378);
    installRunnerResourceForTest(state, 378);
  }
  const result = basicInjectionRun(state, "archives");
  expect(result.run).toBeUndefined();
  expect(result.runner.credits).toBe(kind === "loss" ? 0 : 1);
  for (const { events, end, t, titles, render, visible } of repaymentViews(state, result)) {
    const payment = t("details.runCreditRepayment", { source: titles[1277]!.title, paid: 3, due: 3 });
    const loss = t("event.runStartLoss", { source: titles[30]!.title, amount: 0 });
    if (kind === "loss") {
      expect(end.publicPayload.runStartLossApplied).toBe(0);
      if (visible) expect(visible.map(c => c.cardDefinitionId)).toEqual([1277, 30]);
    }
    for (const mode of modes) {
      const text = render(events, mode);
      expect(text.split(payment), text).toHaveLength(2);
      const other = kind === "loss" ? loss : titles[378]!.title;
      expect(text.split(other), text).toHaveLength(2);
      if (kind === "loss") expect(text.indexOf(other), text).toBeLessThan(text.indexOf(payment));
      else expect(text.indexOf(other), text).toBeGreaterThan(text.indexOf(payment));
    }
  }
});

it("separates damage from each public source even when the advances settle in a single event", () => {
  const { initial, ended } = mixedRepaymentDamage();
  for (const { impacts, titles, end } of repaymentViews(initial, ended)) {
    expect(end.publicPayload).toMatchObject({ damageAmount: 2, cardsTrashed: 2, flatline: false });
    if (!impacts) continue;
    expect(impacts).toMatchObject([1197, 1277].map(sourceDefinitionId => ({
      sourceDefinitionId, sourceLabel: titles[sourceDefinitionId]!.title,
      amount: 1, cardsTrashed: 1, flatline: false, damageType: "meat",
    })));
    expect(impacts[0]!.cueId).not.toEqual(impacts[1]!.cueId);
    const rest = dismissDamageImpact(impacts, impacts[0]);
    expect(rest).toEqual([impacts[1]]);
    expect(dismissDamageImpact(rest, impacts[0])).toBe(rest);
    expect(dismissDamageImpact(rest, impacts[1])).toEqual([]);
  }
});

const accessSource = { sourceDefinitionId: 27, serverId: "r1" } as const;
const lostOnAccess = (type: "hardware" | "program", cardDefinitionId: number | null) =>
  ({ type, cardDefinitionId, destination: "heap" });

it.each([250, 712, 1182] as const)("distinguishes the protection cost of %i from a subsequent loss", id => {
  const { initial, protectedCard } = rigTrashProtection(id);
  for (const { line, titles, t, end } of rigViews(initial, protectedCard)) {
    const source = titles[id]!.title;
    const cost = id === 250 ? t("details.sourceTrashed", { source }) :
      id === 712 ? t("details.accessRigMaintenance", { source, credits: 1 }) :
        t("details.accessRigReturn", { source, credits: 0 });
    expect(line).toContain(cost);
    expect(line).toContain(t("details.accessRigProtected", { source, targets: titles[257]!.title }));
    expect(end.publicPayload.accessRigTrash).toMatchObject({
      lost: id === 712 ? [lostOnAccess("program", 712)] : [],
    });
    if (id === 712) expect(line).toContain(t("details.accessRigHeap", { cards: source }));
  }
});

it.each([true, false])("limits the next protection to remaining targets before ending the run (hidden %s)", hidden => {
  const { initial, protectedCard } = rigTrashProtection(1325, hidden ? "target" : undefined);
  const result = choose(protectedCard, "pass");
  expect(protectedCard.run).toBeDefined();
  expect(result.run).toBeUndefined();
  for (const { line, steps, titles, t, show } of rigViews(initial, result)) {
    const pending = steps.at(-2)!;
    expect(pending.publicPayload).toMatchObject({
      trashPreventionTargetDefinitionIds: "1325", trashPreventionTargetCount: 1,
      accessRigTrash: { step: "protection" }, remainingCounters: 2, removedCounterAmount: 1,
    });
    const text = show(pending, "r1").title;
    const source = titles[1325]!.title;
    expect(text).toContain(t("details.counter_emergency_power", { amount: 1 }));
    expect(text).toContain(t("details.accessRigPending", { cause: titles[27]!.title, targets: source }));
    if (hidden) for (const e of steps) expect(show(e).title).not.toContain(titles[257]!.title);
    expect(text).not.toContain(t("details.preventionRunEnd", { source }));
    expect(line).toContain(t("details.preventionRunEnd", { source }));
  }
});

it.each([false, true])("keeps the independent tag result when protection ends a run (protect again %s)", again => {
  const { initial, protectedCard } = rigTrashProtection(1325, undefined, 171);
  const target = again && choose(protectedCard, protectedCard.pendingChoice!.options.find(o => o.id !== "pass")!.id);
  const result = target ? choose(target, target.pendingChoice!.options[0]!.id) : choose(protectedCard, "pass");
  expect(result.run).toBeUndefined();
  expect(result.runner.tags).toBe(6);
  for (const { end, events, side, titles, cues, actionSound, t, render, show } of repaymentViews(initial, result)) {
    expect(end.publicPayload).toMatchObject({
      runEndTagSourceDefinitionId: 171, tagsAdded: 2, runnerTagsAfter: 6,
      preventionRunEndSourceDefinitionId: 1325, accessRigTrash: { step: "resolved" },
      ...(again ? { sourceDefinitionId: 1325, remainingCounters: 1 } : {}),
    });
    expect(publicChronicleCardDefinitionIds(end)).toContain(171);
    const tags = withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t).filter(i => i.impact?.kind === "tag_gain");
    expect(tags).toMatchObject([{ cardDefinitionId: 171, impact: { amount: 2 } }]);
    expect(tags[0]!.description).toContain(titles[171]!.title);
    for (const mode of modes) {
      const panel = render(events, mode);
      for (const line of [show(end, "r1").title, tags[0]!.title]) expect(panel.split(line), panel).toHaveLength(2);
    }
    if (side === "observer") continue;
    const live = filterActionCues(coalesceActionCues(null, [], cues!),
      c => !accessPresentationOwnsActionCue(c.actionType)).queue;
    expect(live).toMatchObject([
      { actionType: "access_rig_trash", cardDefinitionId: 27, title: show(end).title },
      { actionType: "resolve_choice", presentationKind: "tag_gain", iconBadge: "+2",
        cardDefinitionId: 171, title: tags[0]!.title },
    ]);
    expect(live.every(cue => !cue.sound)).toBe(true);
    expect(actionSound!(end)).toEqual({ sound: "gain_tag", soundCount: 1 });
  }
});

it("retains the protection cost and the independent publicity with a controlled Black ICE count", () => {
  const { protectedCard } = rigTrashProtection(1325, undefined, 171);
  protectedCard.run!.encounteredBlackIceCount = 1;
  const target = choose(protectedCard, protectedCard.pendingChoice!.options.find(o => o.id !== "pass")!.id);
  const result = choose(target, target.pendingChoice!.options[0]!.id);
  expect(result.corp.badPublicity).toBe(protectedCard.corp.badPublicity + 1);
  for (const { end, titles, show, side, t } of repaymentViews(protectedCard, result)) {
    expect(end.publicPayload).toMatchObject({
      runEndTagSourceDefinitionId: 171, tagsAdded: 2, sourceDefinitionId: 1325, remainingCounters: 1,
      resolvedEffects: expect.arrayContaining([expect.objectContaining({
        kind: "add_bad_publicity", sourceDefinitionId: 171, amount: 1,
      })]),
    });
    expect(show(end).title).not.toContain(titles[171]!.title);
    expect(show(end).title).toContain(titles[1325]!.title);
    expect(withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t).filter(i => i.cardDefinitionId === 171)).toHaveLength(2);
  }
});

it.each([true, false])("describes a held window without implying a protection offer (automatic %s)", automatic => {
  const { initial, opened, result } = heldRigTrash(automatic);
  expect(opened.pendingChoice!.options.map(o => o.id)).toEqual(["pass"]);
  for (const { steps, titles, show, t, line, end } of rigViews(initial, result)) {
    const source = titles[27]!.title;
    expect(steps[0]!.publicPayload.trashPreventionTargetCount).toBe(automatic ? 0 : 1);
    expect(show(steps[0]!, "r1").title).toBe(automatic
      ? t("details.accessRigWindow", { source })
      : t("details.accessRigThreat", { source, targets: titles[344]!.title }));
    expect(line).toContain(t("details.accessRigDecline"));
    expect(end.publicPayload.accessRigTrash).toMatchObject({
      step: "resolved", lost: automatic ? [] : [lostOnAccess("hardware", 344)],
    });
  }
});

it("retains the backup drive as the replacement source alongside run publicity", () => {
  const { initial, result } = protectedRigBackup();
  for (const { end, titles, t, show, side } of repaymentViews(initial, result)) {
    expect(end.publicPayload).toMatchObject({
      sourceDefinitionId: 343, replacementOutcome: "trash_destination_replaced",
      runEndTagSourceDefinitionId: 171, tagsAdded: 2, badPublicityAdded: 1, preventionRunEndSourceDefinitionId: 1325,
    });
    expect(show(end).title).toContain(t("details.accessRigBackup", { source: titles[343]!.title }));
    expect(show(end).title).not.toContain(titles[171]!.title);
    expect(withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t).filter(i => i.cardDefinitionId === 171)).toHaveLength(2);
  }
});

it("excludes the spent protector from the next threat and target selection", () => {
  const { initial, protectedCard } = rigTrashProtection(250, undefined, 1325);
  const source = protectedCard.pendingChoice!.options.find(o => o.id !== "pass")!;
  const picking = choose(protectedCard, source.id);
  expect(picking.pendingChoice!.options).toHaveLength(1);
  const result = choose(picking, picking.pendingChoice!.options[0]!.id);
  for (const { steps, titles, show, t } of rigViews(initial, result)) {
    const [paid, selecting] = steps.slice(-3, -1);
    const pending = t("details.accessRigPending", { cause: titles[27]!.title, targets: titles[1325]!.title });
    expect(show(paid!, "r1").title).toContain(pending);
    expect(show(selecting!).title).not.toContain(titles[250]!.title);
    for (const e of steps.slice(-3)) expect(e.publicPayload).toMatchObject({
      trashPreventionTargetDefinitionIds: "1325", trashPreventionTargetCount: 1,
    });
  }
});

it.each([true, false])("distinguishes chosen program protection from automatic hardware protection (hidden %s)", hidden => {
  const { initial, protectedCard } = rigTrashProtection(398, hidden ? "target" : undefined, 1296);
  for (const { end, line, steps, titles, t } of rigViews(initial, protectedCard)) {
    const targets = hidden ? t("details.accessRigHidden") : titles[257]!.title;
    for (const step of steps) expect(step.publicPayload.trashPreventionTargetCount).toBe(1);
    expect(end.publicPayload).toMatchObject({
      preventedTrashCount: 1, preventedPublicCardDefinitionIds: hidden ? "" : "257",
      accessRigTrash: { step: "resolved", lost: [] },
    });
    expect(line).toContain(t("details.accessRigProtected", { source: titles[398]!.title, targets }));
    expect(line).toContain(t("details.installedTrashProhibited", { source: titles[1296]!.title, target: titles[344]!.title }));
    expect(line.split(titles[344]!.title)).toHaveLength(2);
  }
});

it("keeps an undisclosed protection source anonymous through target selection", () => {
  const { initial, selecting } = rigTrashProtection(712, "source");
  for (const { steps, titles, show, line, t } of rigViews(initial, selecting)) {
    expect(line).toContain(t("details.accessRigHidden"));
    for (const step of steps) {
      expect(publicChronicleCardDefinitionIds(step)).not.toContain(712);
      expect(show(step).title).not.toContain(titles[712]!.title);
    }
  }
});

it("projects a synthetic public removal separately and preserves unrelated host effects", () => {
  const { initial, result } = rigTrashJukebox(false);
  for (const { end, titles, show, t, side } of repaymentViews(initial, result)) {
    const ordered = end.publicPayload.resolvedEffects!.find(e => e.reason === "ordered_program_trashed_with_host")!;
    const event: typeof end = { ...end, publicPayload: {
      ...end.publicPayload, accessRigTrash: { ...accessSource, step: "resolved", lost: [
        { type: "hardware", cardDefinitionId: 1052, destination: "heap" },
        { type: "program", cardDefinitionId: 8, destination: "removed_from_game" },
      ] }, resolvedEffects: [ordered],
    } };
    expect(show(event).title).toContain(t("details.accessRigRemoved", { cards: titles[8]!.title }));
    expect(show(event).title).toContain(t("details.accessRigHeap", { cards: titles[1052]!.title }));
    expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t).map(i => i.title))
      .toEqual([t("details.orderedProgramTrashed", { source: titles[1052]!.title, program: titles[257]!.title })]);
  }
});

it("distinguishes declining backup and storing zero programs from a successful backup", () => {
  const { initial, opened, selecting } = rigTrashProtection(343);
  for (const result of [choose(opened, "pass"), choose(selecting)])
    for (const { line, titles, t } of rigViews(initial, result)) {
      expect(line).toContain(t("details.accessRigNoBackup"));
      expect(line).not.toContain(t("details.accessRigHosted", { card: titles[257]!.title, host: titles[343]!.title }));
    }
});

function lostDeckHardware(protectedId?: number) {
  const host = lostOnAccess("hardware", 1051);
  const deck = lostOnAccess("hardware", 1054);
  if (protectedId === 1051) return [deck];
  if (protectedId === 1054) return [host];
  return [host, { ...deck, hostDefinitionId: 1051 }];
}

function* rigViews(initial: GameState, result: GameState) {
  for (const view of repaymentViews(initial, result)) {
    const { end, events, side, locale, titles, show, render, t, visible } = view;
    const steps = events.filter(e => e.publicPayload.accessRigTrash);
    const fort = chronicleServerLabel("r1", t);
    const line = show(end).title;
    for (const event of steps) {
      const item = show(event);
      expect(item).toMatchObject({ cardDefinitionId: 27, visibility: "public", category: "run" });
      expect(item.title).toContain(titles[27]!.title);
      expect(item.title).toContain(fort);
      expect(show(event, "r2").title).toBe(item.title);
      expect(show(event, "r1").title).not.toContain(fort);
      if (locale === "de")
        expect(formatChronicleEvent(event, side, { cardPresentationsById: titles }).title).toBe(item.title);
    }
    for (const mode of modes) {
      const panel = render(events, mode);
      for (const event of steps) expect(panel.split(show(event, "r1").title), panel).toHaveLength(2);
      expect(render([end], mode)).toContain(line);
    }
    if (side !== "observer") {
      const cues = visible!.filter(c => c.actionType === "access_rig_trash");
      expect(cues.map(c => c.title)).toEqual([line]);
      expect(cues[0]!.cardDefinitionId).toBe(27);
      expect(cues[0]!.sound).toBeUndefined();
      const all = deriveEventPresentation({
        viewerSide: side, events: steps, playerView: getPlayerView(result, side), translate: t,
        contextByEventId: Object.fromEntries(steps.map(e => [e.eventId, { cardPresentationsById: titles }])),
      }, { matchEnded: false, actionCuesEnabled: true }).cues;
      expect(all.filter(c => c.actionType !== "deck_host_departure").map(c => c.title))
        .toEqual(steps.map(e => show(e).title));
    }
    yield { ...view, line, steps };
  }
}

it.each([0, 1, 2, 3])("identifies hardware and program losses separately with %i installed programs", n => {
  for (const decks of [false, true]) {
    const { initial, result } = rigTrashAccess(n, decks);
    const lost = [
      ...(decks ? lostDeckHardware() : []),
      ...(n === 3 ? [257, 274] : [257, 271].slice(0, n)).map(id => lostOnAccess("program", id)),
    ];
    for (const { events, end, show, line, titles, t, effects } of rigViews(initial, result)) {
      if (n === 3) {
        expect(show(events.at(-2)!, "r1").title).toBe(t("details.accessRigChoose", {
          source: titles[27]!.title, programs: t("details.accessTrashTargets_program", { count: 2 }),
          hardware: decks ? 2 : 0,
        }));
        expect(line).not.toContain(titles[271]!.title);
        expect(events.at(-2)!.publicPayload.accessRigTrash).toEqual({
          ...accessSource, step: "choosePrograms", count: 2, hardwareCount: decks ? 2 : 0,
        });
        expect(publicChronicleCardDefinitionIds(end)).not.toContain(271);
      }
      expect(end.publicPayload.accessRigTrash).toEqual({ ...accessSource, step: "resolved", lost });
      expect(end.publicPayload.advancementCounterCount).toBeUndefined();
      expect(effects()).toEqual([]);
      expect(line).not.toMatch(/Advancement|Entwicklungsmarker|avancement/i);
      const source = titles[27]!.title;
      const hardware = t("details.accessTrashTargets_hardware", { count: 2 });
      const programs = t("details.accessTrashTargets_program", { count: Math.min(2, n) });
      const targets = decks && n ? t("details.accessRigBoth", { hardware, programs }) : decks ? hardware : programs;
      expect(show(end, "r1").title).toContain(lost.length
        ? t("details.accessRigLoss", { source, targets }) : t("details.accessRigNoLoss", { source }));
      for (const card of lost) {
        const name = titles[card.cardDefinitionId!]!.title;
        if (card.cardDefinitionId === 1054) expect(line).not.toContain(name);
        else expect(line).toContain(name);
      }
    }
  }
});

it("does not claim the rig was threatened below the tag threshold", () => {
  const { initial, result } = rigTrashAccess(1, true, undefined, 3);
  expect(result.runner.rig).toEqual(initial.runner.rig);
  for (const { end, visible, show, titles, side } of repaymentViews(initial, result)) {
    expect(end.publicPayload.accessRigTrash).toBeUndefined();
    expect(show(end).title).not.toContain(titles[1051]!.title);
    if (side !== "observer") expect(visible!.some(c => c.actionType === "access_rig_trash")).toBe(false);
  }
});

it.each([1296, 1298, 398] as const)("keeps the accessed source through hardware protection %i", protection => {
  for (const n of [0, 1, 3]) {
    const { initial, result } = rigTrashAccess(n, true, protection);
    const lost = [
      ...(protection === 398 ? lostDeckHardware() : []),
      ...(n === 3 ? [257, 274] : n ? [257] : []).map(id => lostOnAccess("program", id)),
    ];
    for (const { events, end, line, titles, t } of rigViews(initial, result)) {
      if (protection === 398) {
        expect(line).toContain(t("details.accessRigDecline"));
        expect(events.at(-2)!.publicPayload).toMatchObject({
          trashPreventionCauseDefinitionId: 27,
          accessRigTrash: { ...accessSource, step: "protection" },
        });
        expect(end.publicPayload.trashPreventionCauseDefinitionId).toBe(27);
      } else {
        const key = protection === 1296 ? "installedTrashProhibited" : "licenseHardwareReturned";
        expect(line).toContain(t("details." + key, { source: titles[protection]!.title, target: titles[1051]!.title }));
        expect(line).not.toContain(t("details.accessTrashTargets_hardware", { count: 2 }));
      }
      expect(end.publicPayload.accessRigTrash).toEqual({ ...accessSource, step: "resolved", lost });
    }
  }
});

it.each([1051, 1054, 257])("keeps the protection of %i distinct from losses due to the accessed card", target => {
  const { initial, selected } = rigTrashAccess(3, true, 398);
  const option = selected.pendingChoice!.options.find(o => o.id !== "pass")!;
  const picking = choose(selected, option.id);
  const id = picking.pendingChoice!.options.find(o => picking.cardInstances[o.id]?.definitionId === target)!.id;
  const result = choose(picking, id);
  const lost = [
    ...lostDeckHardware(target),
    ...[257, 274].filter(d => d !== target).map(d => lostOnAccess("program", d)),
  ];
  for (const { events, end, line, t, titles, visible, side } of rigViews(initial, result)) {
    expect(line).toContain(t("details.accessRigProtected", { source: titles[398]!.title, targets: titles[target]!.title }));
    expect(line).toContain(t("details.sourceTrashed", { source: titles[398]!.title }));
    if (side !== "observer") {
      const deck = titles[1054]!.title;
      const viaHost = visible!.filter(c => c.title.includes(t("details.deckHostTrashed", { deck })));
      expect(viaHost).toHaveLength(target === 1051 ? 0 : 1);
    }
    expect(events.at(-2)!.publicPayload).toMatchObject({
      accessRigTrash: { ...accessSource, step: "protection" },
      eventModificationDecision: "select_targets", sourceDefinitionId: 398,
      trashPreventionCauseDefinitionId: 27,
    });
    expect(end.publicPayload).toMatchObject({
      sourceDefinitionId: 398, sourceTrashed: true, trashPreventionCauseDefinitionId: 27,
      preventedPublicCardDefinitionIds: String(target),
    });
    expect(end.publicPayload.accessRigTrash).toEqual({ ...accessSource, step: "resolved", lost });
    if (target === 1051) expect(end.publicPayload.deckHostDepartures).toBeUndefined();
    if (target === 1054) {
      expect(result.runner.heap).toContain(id);
      expect(end.publicPayload.deckHostDepartures![0]!.decks).toContainEqual({
        cardDefinitionId: 1054, destination: "heap",
      });
    }
  }
});

it.each(["direct", "pass", "protected", "backup"] as const)("tracks the lost hosted program on access (%s)", mode => {
  const { initial, result } = rigTrashHostedProgram(mode);
  const drive = mode === "backup";
  const host = drive ? 343 : 197;
  const guest = drive ? 257 : 248;
  const lost = [lostOnAccess("hardware", host), {
    ...lostOnAccess("program", guest), hostDefinitionId: host,
  }, ...(drive ? [] : [257, 271].map(id => lostOnAccess("program", id)))];
  expect(result.runner.heap.map(id => result.cardInstances[id]!.definitionId)).toContain(guest);
  for (const { end, line, t, titles, steps, show } of rigViews(initial, result)) {
    expect(line).toContain(t("details.accessRigHosted", { card: titles[guest]!.title, host: titles[host]!.title }));
    if (drive) {
      expect(show(steps.at(-2)!, "r1").title).toBe(t("details.accessRigBackupChoice", { source: titles[27]!.title }));
      expect(line).toContain(t("details.accessRigBackup", { source: titles[343]!.title }));
    }
    if (mode === "protected") expect(end.publicPayload.preventedPublicCardDefinitionIds).toBe("248");
    if (drive) expect(end.publicPayload).toMatchObject({
      sourceDefinitionId: 343, replacementDecision: "apply", replacementOutcome: "trash_destination_replaced",
    });
    expect(end.publicPayload.accessRigTrash).toEqual({ ...accessSource, step: "resolved", lost });
  }
});

it.each([true, false])("keeps the visibility of the ordered program in every access effect (concealed %s)", concealed => {
  const { initial, result } = rigTrashJukebox(concealed);
  expect(result.runner.heap).toContain("guest");
  for (const { end, line, titles, t, side } of rigViews(initial, result)) {
    expect(withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t)).toEqual([]);
    expect(line.split(titles[257]!.title)).toHaveLength(concealed ? 1 : 2);
    expect(end.publicPayload.accessRigTrash).toEqual({ ...accessSource, step: "resolved", lost: [
      lostOnAccess("hardware", 1052),
      { ...lostOnAccess("program", concealed ? null : 257), hostDefinitionId: 1052 },
    ] });
    const named = end.publicPayload.resolvedEffects!.filter(e => e.reason === "ordered_program_trashed_with_host");
    expect(named.map(e => e.cardDefinitionId)).toEqual(concealed ? [] : [257]);
    if (concealed) expect(publicChronicleCardDefinitionIds(end)).not.toContain(257);
  }
});

it.each([true, false])("binds the parent identity before backup of a nested program (concealed %s)", concealed => {
  const { initial, result } = rigTrashBackupWithChild(concealed);
  const host = concealed ? null : 245;
  for (const { end, steps, show, titles, line } of rigViews(initial, result)) {
    expect(line).toContain(titles[257]!.title);
    if (concealed) for (const e of steps) expect(show(e).title).not.toContain(titles[245]!.title);
    else expect(line).toContain(titles[245]!.title);
    expect(end.publicPayload.accessRigTrash).toEqual({ ...accessSource, step: "resolved", lost: [
      lostOnAccess("hardware", 343),
      { ...lostOnAccess("program", host), hostDefinitionId: 343 },
      { ...lostOnAccess("program", 257), hostDefinitionId: host },
    ] });
  }
});

it.each(["protected", "backup"] as const)("keeps a hidden hosted program out of all earlier identity fields (%s)", mode => {
  const { initial, result } = rigTrashHostedProgram(mode, true);
  const guest = mode === "backup" ? 257 : 248;
  for (const { end, events, steps, titles, show, line, t } of rigViews(initial, result)) {
    for (const e of steps) expect(show(e).title).not.toContain(titles[guest]!.title);
    expect(line).toContain(t("details.accessRigHidden"));
    for (const event of events) expect(publicChronicleCardDefinitionIds(event)).not.toContain(guest);
    expect(end.publicPayload.accessRigTrash).toMatchObject({
      lost: expect.arrayContaining([expect.objectContaining({ type: "program", cardDefinitionId: null })]),
    });
    expect(end.publicPayload.preventedPublicCardDefinitionIds).not.toBe(String(guest));
  }
});

it.each([undefined, 398, 1296, 1298] as const)("keeps the previous program identity hidden after access (protection %s)", protection => {
  const { initial, result } = rigTrashAccess(1, protection === 1296 || protection === 1298, protection, 4, true);
  for (const { end, line, t, titles } of rigViews(initial, result)) {
    expect(line).toContain(t("details.accessRigHidden"));
    expect(line).not.toContain(titles[257]!.title);
    expect(end.publicPayload.accessRigTrash).toEqual({ ...accessSource, step: "resolved",
      lost: [{ type: "program", destination: "heap", cardDefinitionId: null }],
    });
    expect(publicChronicleCardDefinitionIds(end)).not.toContain(257);
    expect(end.publicPayload.trashedCardDefinitionId).toBeUndefined();
    expect(end.publicPayload.trashedCardDefinitionIds).toBeUndefined();
  }
});

for (const hostFirst of [true, false])
  it.each([true, false])("counts each simultaneous hardware return once (host first " + hostFirst + ", insured %s)", insured => {
    for (const copies of [false, true]) {
      const { initial, targets, result } = sharedDeckTargets(hostFirst, insured, copies);
      expect(result.runner.grip).toEqual(expect.arrayContaining(targets));
      for (const { end, titles, render, t } of repaymentViews(initial, result)) {
        const p = end.publicPayload;
        const returns = p.resolvedEffects?.filter(e => e.kind === "return_installed_hardware_instead_of_trash")
          .map(e => e.targetCardDefinitionId);
        const decks = p.deckHostDepartures!.flatMap(row => row.decks);
        expect(decks.filter(d => d.destination === "heap").map(d => d.cardDefinitionId)).toEqual([1053]);
        expect(decks.filter(d => d.destination === "grip").map(d => d.cardDefinitionId)).toEqual(hostFirst ? [1054] : []);
        expect(returns).toEqual([...(hostFirst ? [] : [1054]), 1051, ...(copies ? [1051] : [])]);
        const source = titles[1298]!.title;
        const direct = (id: number) => t("details.licenseHardwareReturned", { source, target: titles[id]!.title });
        const viaHost = t("details.deckHostReturned", { source, deck: titles[1054]!.title });
        for (const mode of modes) {
          const panel = render([end], mode);
          expect(panel.split(direct(1051)), panel).toHaveLength(copies ? 3 : 2);
          expect(panel.split(direct(1054)), panel).toHaveLength(hostFirst ? 1 : 2);
          expect(panel.split(viaHost), panel).toHaveLength(hostFirst ? 2 : 1);
        }
      }
    }
  });

it("retains Deck losses beside the original ambush when there is no hardware trace", () => {
  const { initial, result } = deckHostAmbush();
  for (const { end, events, side, t, titles, render, visible } of repaymentViews(initial, result)) {
    expect(end.publicPayload.traceHardware).toBeUndefined();
    const line = [t("details.deckHostDeparted", { source: titles[1051]!.title }),
      ...[1054, 1053].map(id => t("details.deckHostTrashed", { deck: titles[id]!.title }))].join(" ");
    for (const mode of modes) expect(render(events, mode).split(line)).toHaveLength(2);
    if (side !== "observer")
      expect(visible!.filter(c => c.actionType === "deck_host_departure").map(c => c.title)).toEqual([line]);
  }
});

for (const parked of [false, true])
  it.each([true, false])("separates deck return and discard (parked " + parked + ", licence %s)", license => {
    const { ready, result } = deckHostTrace(parked, license);
    const held = deckHostTrace(parked, license, true);
    expect(result.runner.heap).toContain("active");
    if (license) expect(held.lost.runner.grip).toContain("active");
    else expect(held.lost.runner.heap).toContain("active");
    if (parked) expect(held.lost.runner.heap).toContain("parked");
    const decks = [
      license ? { cardDefinitionId: 1054, destination: "grip", replacementSourceDefinitionId: 1298 }
        : { cardDefinitionId: 1054, destination: "heap" },
      ...(parked ? [{ cardDefinitionId: 1053, destination: "heap" }] : []),
    ];
    const receipt = [{ sourceDefinitionId: 1051, decks }];
    expect(!!result.winner).toBe(!license);
    for (const [from, to] of [[ready, result], [held.chosen, held.lost]] as const)
      for (const { end, events, t, titles, render, visible, side } of repaymentViews(from, to)) {
        expect(events.at(-2)?.publicPayload.deckHostDepartures).toBeUndefined();
        expect(end.publicPayload.deckHostDepartures).toEqual(receipt);
        if (to === result) expect(end.publicPayload.damageAmount).toBe(2);
        expect(events.filter(e => e.publicPayload.deckHostDepartures)).toHaveLength(1);
        expect(publicChronicleCardDefinitionIds(end)).toEqual(expect.arrayContaining(
          [1051, 1054, ...(parked ? [1053] : []), ...(license ? [1298] : [])],
        ));
        const active = titles[1054]!.title;
        const title = [
          t("details.deckHostDeparted", { source: titles[1051]!.title }),
          license ? t("details.deckHostReturned", { source: titles[1298]!.title, deck: active })
            : t("details.deckHostTrashed", { deck: active }),
          ...(parked ? [t("details.deckHostTrashed", { deck: titles[1053]!.title })] : []),
        ].join(" ");
        if (side !== "observer")
          expect(visible!.filter(c => c.actionType === "deck_host_departure").map(c => c.title)).toEqual(to.winner ? [] : [title]);
        for (const mode of modes) {
          const panel = render(events, mode);
          expect(panel.split(title), panel).toHaveLength(2);
          expect(render([end], mode)).toContain(title);
          if (license) expect(panel).not.toContain(t("details.deckHostTrashed", { deck: active }));
          if (events.length > 1) expect(render(events.slice(0, -1), mode)).not.toContain(titles[1053]!.title);
        }
      }
    for (const { events, end } of repaymentViews(held.chosen, held.result)) {
      expect(events.at(-2)!.publicPayload.deckHostDepartures).toEqual(receipt);
      expect(end.publicPayload.deckHostDepartures).toBeUndefined();
    }
  });

for (const second of [false, true])
  it.each([false, true])("separates the returned Code-Net from the parked copy " + second + " (held %s)", held => {
    const { chosen, returned, result } = prototypeTrace(second, held);
    if (held) expect(returned.runner.grip).toContain("active");
    if (second) expect(returned.runner.heap).toContain("parked");
    expect(result.runner.heap).toContain("active");
    for (const { end, events } of repaymentViews(chosen, result)) {
      const payment = held ? events.at(-2)! : end;
      expect(payment.publicPayload).toMatchObject({
        sourceDefinitionId: 1182, paidCredits: 0, returnedSourceToGrip: true,
      });
      const lost = events.flatMap(e => e.publicPayload.resolvedEffects ?? [])
        .filter(effect => effect.reason === "ordered_program_trashed_with_host");
      expect(lost.map(e => e.cardDefinitionId)).toEqual(second ? [1182] : []);
      expect(payment.publicPayload.traceHardware?.departedPrograms)
        .toEqual(second ? [{ cardDefinitionId: 1182, destination: "heap" }] : undefined);
      expect(end.publicPayload.damageAmount).toBe(2);
    }
  });

it("does not attribute a later Banpei loss to an earlier hardware trace", () => {
  const { initial, result } = programLostOnLaterRun();
  expect(result.runner.heap).toContain("guest");
  for (const { end } of repaymentViews(initial, result)) {
    expect(end.publicPayload.trashPreventionCauseDefinitionId).toBe(435);
    expect(end.publicPayload.traceHardware?.departedPrograms).toBeUndefined();
  }
});

it("keeps the public result identical whether damage discards the returned program or not", () => {
  function outcome(seed: string, discarded: boolean) {
    const { initial, chosen } = jukeboxTrace(false, 440, seed);
    const next = choose(chosen, "pass");
    const selecting = choose(next, next.pendingChoice!.options.find(o => o.id.includes("joan"))!.id);
    const result = choose(selecting, "imp");
    expect(result.runner.heap.includes("joan")).toBe(discarded);
    expect(result.runner.grip.includes("joan")).toBe(!discarded);
    return Array.from(repaymentViews(initial, result), ({side,end}) => {
      // The authorized Runner view may include its actual damage-loss receipt.
      // Corp and spectators must still get no such private information.
      const {runnerDamageLosses, ...publicPayload} = end.publicPayload;
      if (side === "runner") {
        expect(runnerDamageLosses).toHaveLength(2);
        expect(runnerDamageLosses?.includes(250)).toBe(discarded);
      } else {
        expect(runnerDamageLosses).toBeUndefined();
      }
      return publicPayload;
    });
  }
  expect(outcome("chronicle-trace-joan-0", true)).toEqual(outcome("chronicle-trace-joan-3", false));
});

it.each([false, true])("separates Joan returning to hand from the later damage discard (held %s)", held => {
  const { chosen } = jukeboxTrace(false);
  for (const id of chosen.runner.grip.slice(1)) {
    removeFromAllZones(chosen, id);
    chosen.runner.heap.push(id);
    chosen.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  if (held) chosen.reinforcedWindowHold = { runner: true };
  const next = choose(chosen, "pass");
  const selecting = choose(next, next.pendingChoice!.options.find(o => o.id.includes("joan"))!.id);
  const returned = choose(selecting, "imp");
  if (held) expect(returned.runner.grip).toContain("joan");
  const result = held ? choose(returned, "pass") : returned;
  expect(result.runner.heap).toContain("joan");
  expect(result.runner.grip).toHaveLength(0);
  for (const { end, events } of repaymentViews(chosen, result)) {
    const payment = held ? events.at(-2)! : end;
    expect(payment.publicPayload.traceHardware?.departedPrograms).toEqual([
      { cardDefinitionId: 245, destination: "heap" },
    ]);
    expect(payment.publicPayload).toMatchObject({
      sourceDefinitionId: 250, returnedSourceToGrip: true, paidCredits: 1,
    });
    expect(end.publicPayload.damageAmount).toBe(2);
    if (held) expect(end.publicPayload.traceHardware?.departedPrograms).toBeUndefined();
  }
});

for (const ice of [440, 460] as const)
  it.each([false, true])("records Joan at payment on " + ice + " with follow-up window %s", insured => {
    const { initial, paid, result } = jukeboxTrace(insured, ice);
    expect(paid.runner.heap).toContain("joan");
    expect(paid.runner.rig.programs.includes("imp")).toBe(insured);
    expect(result.runner.heap).toContain("imp");
    for (const { end, events } of repaymentViews(initial, result)) {
      const payment = insured ? events.at(-2)! : end;
      expect(payment.publicPayload).toMatchObject({
        sourceTrashed: true, sourceDefinitionId: 250, preventedPublicCardDefinitionIds: "245",
        traceHardware: { step: insured ? "protectionDecision" : "trashed", sourceDefinitionId: ice },
      });
      const departures = events.flatMap(e => e.publicPayload.traceHardware?.departedPrograms ?? []);
      const cost = { cardDefinitionId: 250, destination: "heap", paidAsCost: true };
      expect(payment.publicPayload.traceHardware!.departedPrograms).toContainEqual(cost);
      expect(end.publicPayload.traceHardware!.departedPrograms)
        .toContainEqual({ cardDefinitionId: 245, destination: "heap" });
      expect(departures).toHaveLength(2);
      if (insured) expect(end.publicPayload.traceHardware!.departedPrograms).not.toContainEqual(cost);
    }
  });

it.each([undefined, 1296, 1298] as const)("tracks the program leaving a Spin Chip (automatic protection %s)", source => {
  const { initial, selected } = spinChipSelection(source);
  // Lylewood protects hardware only. The simultaneous program target is still lost.
  expect(selected.runner.heap).toContain("guest");
  for (const { end } of repaymentViews(initial, selected)) {
    const trace = end.publicPayload.traceHardware!;
    expect(trace.step).toBe(source === 1296 ? "prevented" : source === 1298 ? "returned" : "trashed");
    if (source) {
      expect(end.publicPayload.trashedCardDefinitionId).toBe(248);
      expect(end.publicPayload.trashedCardType).toBeUndefined();
    } else {
      expect(end.publicPayload).toMatchObject({ trashedCardDefinitionId: 197, trashedCardType: "hardware" });
    }
    expect(trace.departedPrograms).toEqual([{ cardDefinitionId: 248, destination: "heap" }]);
  }
});

it("distinguishes an empty copy of the same host during hardware selection", () => {
  const { hit } = spinChipSelection(undefined, false, true);
  const empty = hit.runner.rig.hardware.find(id => id !== "chip")!;
  expect(hit.cardInstances[empty]!.definitionId).toBe(197);
  const result = choose(hit, "hardware_" + empty);
  expect(result.runner.heap).toContain(empty);
  expect(result.runner.rig.programs).toContain("guest");
  for (const { end } of repaymentViews(hit, result)) {
    expect(end.publicPayload.traceHardware).toMatchObject({ step: "trashed", targetDefinitionId: 197 });
    expect(end.publicPayload.traceHardware?.departedPrograms).toBeUndefined();
  }
});

it("reports the lost program before a held damage window exactly once", () => {
  const { hit } = spinChipSelection();
  hit.reinforcedWindowHold = { runner: true };
  const selected = choose(hit, "hardware_chip");
  const loss = choose(selected, "pass");
  expect(loss.runner.heap).toContain("guest");
  expect(loss.imminentEvent?.eventType).toBe("damage");
  const result = choose(loss, "pass");
  for (const { end, events } of repaymentViews(hit, result)) {
    expect(events.at(-2)!.publicPayload.traceHardware).toMatchObject({
      damagePending: true, departedPrograms: [{ cardDefinitionId: 248, destination: "heap" }],
    });
    expect(end.publicPayload.traceHardware?.step).toBe("damage");
    expect(end.publicPayload.traceHardware?.departedPrograms).toBeUndefined();
  }
});

it("does not disclose the prior identity of a concealed hosted card", () => {
  const { hit } = spinChipSelection();
  hit.cardInstances.guest!.faceup = false;
  const result = choose(hit, "hardware_chip");
  expect(result.runner.heap).toContain("guest");
  for (const { end } of repaymentViews(hit, result)) {
    expect(end.publicPayload.traceHardware?.departedPrograms)
      .toEqual([{ cardDefinitionId: null, destination: "heap" }]);
    expect(publicChronicleCardDefinitionIds(end)).not.toContain(248);
  }
});

it.each(["chip", "guest"] as const)("reports no program departure when both policies protect, starting with %s", first => {
  const { initial, outcome } = spinChipTrace(first, true);
  const decision = choose(outcome, outcome.pendingChoice!.options.find(o => o.id !== "pass")!.id);
  const result = choose(decision, first === "guest" ? "chip" : "guest");
  expect(result.runner.rig.programs).toContain("guest");
  for (const { events } of repaymentViews(initial, result))
    for (const e of events) expect(e.publicPayload.traceHardware?.departedPrograms).toBeUndefined();
});

for (const twice of [false, true])
  it.each(["pass", "chip", "guest"] as const)("identifies the hardware separately from its program (second policy " + twice + ", protect %s)", protect => {
    const { initial, result, outcome } = spinChipTrace(protect, twice);
    const protectedChip = protect === "chip";
    const separate = protectedChip && twice;
    expect(result.runner.rig.hardware.includes("chip")).toBe(protectedChip);
    expect(result.runner.heap).toContain("guest");
    if (separate) expect(outcome.pendingChoice?.side).toBe("runner");
    for (const { end, events } of repaymentViews(initial, result)) {
      expect(end.publicPayload.damageAmount).toBe(2);
      expect(end.publicPayload.traceHardware?.departedPrograms).toEqual([
        { cardDefinitionId: 248, destination: "heap" },
      ]);
      for (const before of events.slice(0, -1))
        expect(before.publicPayload.traceHardware?.departedPrograms).toBeUndefined();
      const windows = events.map(e => e.publicPayload).filter(p => p.imminentEventType === "runner_installed_trash");
      expect(windows).toHaveLength(protect === "pass" ? 2 : twice ? 4 : 3);
      for (const p of windows) {
        expect(p.trashPreventionCauseDefinitionId).toBe(440);
        expect(p.traceHardware).toMatchObject({ sourceDefinitionId: 440, serverId: "rd",
          runId: end.publicPayload.traceHardware!.runId, traceId: end.publicPayload.traceHardware!.traceId });
      }
      if (protect !== "pass") {
        expect(windows[1]).toMatchObject({
          sourceDefinitionId: 398, eventModificationDecision: "select_targets",
          traceHardware: { step: "protectionDecision" },
        });
        expect(windows[2]).toMatchObject({
          sourceDefinitionId: 398, sourceTrashed: true, eventModificationDecision: "apply",
          preventedPublicCardDefinitionIds: protectedChip ? "197" : "248",
        });
        if (twice && !protectedChip)
          expect(windows[2]!.traceHardware?.step).toBe("protectionDecision");
      }
      const target = separate ? events.at(-2)! : end;
      expect(target.publicPayload.traceHardware).toMatchObject({
        sourceDefinitionId: 440, targetDefinitionId: 197, damagePending: separate,
        ...(protectedChip ? { step: "prevented", protectionSourceDefinitionId: 398 } : { step: "trashed" }),
      });
      if (separate) expect(end.publicPayload.traceHardware).toMatchObject({
        step: "damage", sourceDefinitionId: 440, damagePending: false,
      });
    }
  });

for (const source of [1296, 1298, 398] as const)
  it.each([false, true])("binds trace protection " + source + " only to public hardware (hidden %s)", hiddenTarget => {
    const { initial, result } = hardwareTrace(440, "noDebt", false, { source, hiddenTarget });
    if (source !== 398) {
      expect(result.pendingChoice).toBeUndefined();
      expect(result.eventModificationWindow).toBeUndefined();
    }
    for (const { end, impacts } of repaymentViews(initial, result)) {
      if (impacts) expect(impacts).toEqual([]);
      expect(end.publicPayload.damageResolved).not.toBe(true);
      expect(end.publicPayload.trashedCardType).toBeUndefined();
      expect(end.publicPayload.traceHardware).toMatchObject({
        sourceDefinitionId: 440,
        targetDefinitionId: hiddenTarget ? null : 344,
        ...(source === 398 ? { step: "protection" } : {
          step: source === 1296 ? "prevented" : "returned",
          protectionSourceDefinitionId: source, damagePending: true,
        }),
      });
    }
  });

it.each(["noDebt", "noTarget"] as const)("retains the public trace source after Olivia derezzes ICE (%s)", mode => {
  const { initial, result } = hardwareTrace(440, mode, false, { olivia: true });
  const ice = getPlayerView(result, "runner").servers.find(s => s.id === "rd")!.ice[0]!;
  expect(ice.known).toBe(false);
  expect(ice.definitionId).toBeUndefined();
  for (const { impacts, titles, end } of repaymentViews(initial, result)) {
    expect(end.publicPayload.traceHardware?.sourceDefinitionId).toBe(440);
    if (impacts) expect(impacts.at(-1)).toMatchObject({
      sourceDefinitionId: 440, sourceLabel: titles[440]!.title, amount: 2,
    });
  }
});

for (const id of [440, 460] as const)
  it.each(["mixed", "noDebt", "noTarget"] as const)("separates " + id + " damage and repayment (%s)", mode => {
    const { initial, hit, result } = hardwareTrace(id, mode);
    const debt = { sourceDefinitionId: 1197, damageType: "meat", amount: 1, cardsTrashed: 1 };
    const ice = { sourceDefinitionId: id, damageType: "meat", amount: 2, cardsTrashed: 2 };
    for (const { impacts, end, side, t, titles, render, events, visible } of repaymentViews(initial, hit)) {
      const source = titles[id]!.title;
      const fort = chronicleServerLabel("rd", t);
      const consequence = mode === "noTarget"
        ? t("details.traceHardwareNone") + " " + t("details.runCreditRepaymentDamage", { amount: 2 })
        : t("details.traceHardwareChoose");
      const single = t("details.traceHardwareEndAt", { source, fort }) + " " + consequence;
      const grouped = t("details.traceHardwareEnd", { source }) + " " + consequence;
      const all = withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t);
      expect(all.at(-1)).toMatchObject({ title: single, cardDefinitionId: id });
      if (visible) expect(visible.at(-1)).toMatchObject({
        actionType: "trace_hardware", title: single, cardDefinitionId: id,
      });
      for (const detail of modes) {
        const panel = render(events, detail);
        expect(panel.split(grouped), panel).toHaveLength(2);
        expect(panel.split(fort), panel).toHaveLength(2);
        expect(render([end], detail)).toContain(single);
      }
      expect(end.publicPayload.trashedCardType).toBeUndefined();
      expect(end.publicPayload.traceHardware).toMatchObject({
        sourceDefinitionId: id, serverId: "rd", printedDamageAmount: 2,
        ...(mode === "noTarget" ? { step: "noTarget", damagePending: false } : { step: "choose" }),
      });
      expect(damageAudioCuesForEvent(end.publicPayload)).toEqual(mode === "noDebt" ? []
        : [{ sound: "damage_meat", soundCount: mode === "mixed" ? 1 : 3 }]);
      if (impacts) expect(impacts).toMatchObject(mode === "mixed" ? [debt] : mode === "noDebt" ? [] : [debt, ice]);
    }
    if (mode !== "noTarget") {
      for (const { impacts, end, t, locale, titles, show, side, cues, render, events } of repaymentViews(initial, result)) {
        const fort = chronicleServerLabel("rd", t);
        const source = titles[id]!.title;
        const target = titles[mode === "mixed" ? 1277 : 344]!.title;
        const damage = t("details.runCreditRepaymentDamage", { amount: 2 });
        const line = t("details.traceHardwareTrashed", { source, target }) + " " + damage;
        const single = t("details.traceHardwareTrashedAt", { source, target, fort }) + " " + damage;
        expect(show(end)).toMatchObject({ title: single, cardDefinitionId: id, actor: "corp" });
        expect(show(end, "rd").title).toBe(line);
        expect(show(end, "hq").title).toBe(single);
        const bid = events.at(-2)!;
        const standalone = (nextEvent: typeof end) => withChroniclePresentationForTest(bid, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t, { nextEvent }).at(-1)!.title;
        expect(standalone(end)).toBe(t("details.traceHardwareEndAt", { source, fort }));
        expect(standalone({ ...end, stateVersionBefore: end.stateVersionBefore + 1 }))
          .toContain(t("details.traceHardwareChoose"));
        const outcome = end.publicPayload.traceHardware!;
        expect(standalone({ ...end, publicPayload: { ...end.publicPayload,
          traceHardware: { ...outcome, traceId: outcome.traceId + 1 },
        } })).toContain(t("details.traceHardwareChoose"));
        if (side === "runner") expect(cues).toContainEqual(expect.objectContaining({
          title: single, actor: "corp", cardDefinitionId: id,
        }));
        for (const detail of modes) {
          const panel = render(events, detail);
          expect(panel.split(line), panel).toHaveLength(2);
          expect(panel).not.toContain(t("details.traceHardwareChoose"));
          expect(panel).toContain(t("details.traceHardwareEnd", { source }));
          expect(panel.split(fort), panel).toHaveLength(2);
          const corpChoice = { de: "Die Korp wählt", en: "The Corp chooses", fr: "La Corpo choisit" }[locale];
          expect(panel).toContain(corpChoice + " " + target);
          const partial = render([bid, end], detail);
          const isolated = render([end], detail);
          expect(isolated).toContain(single);
          expect(partial).toContain(single);
          for (const owner of ["runner", "corp"] as const) {
            const side = t("side." + owner);
            const switchLabel = t("group.partialTurn", { side, number: "" });
            expect(partial).not.toContain(switchLabel);
            expect(isolated).not.toContain(switchLabel);
            const stored = { ...end, publicPayload: {
              ...end.publicPayload, chronicleTurnSide: owner, chronicleTurnNumber: 4,
            } };
            const restored = render([bid, stored], detail);
            expect(restored.split(t("group.turn", { side, number: 4 }))).toHaveLength(2);
            expect(restored).toContain(single);
          }
        }
        expect(end.publicPayload.traceHardware).toMatchObject({
          step: "trashed", sourceDefinitionId: id, targetDefinitionId: mode === "mixed" ? 1277 : 344,
          damagePending: false,
        });
        if (impacts) expect(impacts).toMatchObject([ice]);
      }
    }
  });

it.each([false, true])("keeps a preceding core hit and the repayment in order (flatline %s)", lethal => {
  const { state: initial } = celeritineAutoInjectFixture({
    credits: 10, tags: 0, scored: false, installedCopies: 1,
  });
  if (lethal) {
    for (const id of initial.runner.grip.slice(1)) {
      removeFromAllZones(initial, id);
      initial.runner.heap.unshift(id);
      initial.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
  }
  addRunnerHandCard(initial, "run-with-core-damage", 310);
  const first = basicInjectionRun(initial, "archives");
  const result = apply(first, offer(first, "runner", a => a.type === "play_event" &&
    a.source === "run-with-core-damage" && a.payload?.serverId === "archives"));
  expect(result.winner === "corp").toBe(lethal);
  for (const { impacts, end, t, effects, side } of repaymentViews(initial, result)) {
    expect(end.publicPayload.runEndDamagePosition).toBe("only");
    expect(damageAudioCuesForEvent(end.publicPayload)).toEqual(lethal
      ? [{ sound: "flatline", soundCount: 1 }]
      : [{ sound: "damage_core", soundCount: 1 }, { sound: "damage_meat", soundCount: 1 }]);
    if (lethal) expect(effects().at(-1)?.title).toContain(t("effect.flatline"));
    if (!impacts || side === "observer") continue;
    expect(impacts).toMatchObject([
      { sourceDefinitionId: 310, damageType: "core", amount: 1, cardsTrashed: 1, flatline: false },
      { sourceDefinitionId: 1277, damageType: "meat", amount: 1, cardsTrashed: lethal ? 0 : 1, flatline: lethal },
    ]);
    const access = accessRevealFromLatestEvent({
      ...end, publicPayload: { ...end.publicPayload, actionType: "access_card" },
    }, {}, [], side);
    expect(access?.status?.kind === "damage").toBe(lethal);
    if (lethal) expect(access?.status).toMatchObject({ damageType: "meat", amount: 1, gripBefore: 0, own: side === "runner" });
  }
});

for (const id of [440, 460] as const)
  it.each(["mixed", "noTarget"] as const)("ends the damage sequence when repayment flatlines before " + id + " (%s)", mode => {
    const { initial, hit } = hardwareTrace(id, mode, true);
    expect(hit.winner).toBe("corp");
    expect(hit.pendingChoice).toBeUndefined();
    for (const { impacts, end, t, titles, side, show, effects, events, render } of repaymentViews(initial, hit)) {
      const source = titles[id]!.title;
      const grouped = t("details.traceHardwareEnd", { source });
      const fort = chronicleServerLabel("rd", t);
      expect(show(end).title).toContain(t("details.traceHardwareEndAt", { source, fort }));
      expect(withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t).some(i => i.cardDefinitionId === id)).toBe(false);
      for (const detail of modes) {
        const panel = render(events, detail);
        expect(panel.split(grouped), panel).toHaveLength(2);
        expect(panel).not.toContain(t("details.traceHardwareChoose"));
        expect(panel).not.toContain(t("details.traceHardwareNone"));
      }
      expect(end.publicPayload).toMatchObject({
        traceHardware: { step: "stopped", sourceDefinitionId: id },
        damageAmount: 1, cardsTrashed: 0, flatline: true, runEndDamagePosition: "only",
      });
      if (impacts) expect(impacts).toMatchObject([
        { sourceDefinitionId: 1197, amount: 1, cardsTrashed: 0, flatline: true, runnerGripBefore: 0 },
      ]);
      expect(damageAudioCuesForEvent(end.publicPayload)).toEqual([{ sound: "flatline", soundCount: 1 }]);
      expect(effects().filter(item => item.title.includes(t("effect.flatline"))).map(item => item.cardDefinitionId)).toEqual([1197]);
    }
  });

it.each([
  ["mastiff", 467, 1, "core"],
  ["cerberus", 439, 2, "net"],
] as const)("identifies the public %s hit before the Booster", (counter, id, amount, damageType) => {
  const { state: initial, boosterId } = celeritineBoosterFixture({ credits: 2, tags: 0, scored: false });
  setCardCounterForTest(initial, initial.runner.identity, counter, 1);
  const result = boostRun(initial, boosterId, "archives");
  for (const { impacts, titles, end } of repaymentViews(initial, result)) {
    expect(end.publicPayload.runEndDamagePosition).toBe("afterActionDamage");
    if (impacts) expect(impacts).toMatchObject([
      { sourceDefinitionId: id, sourceLabel: titles[id]!.title, amount, damageType },
      { sourceDefinitionId: 1197, amount: 1, damageType: "meat" },
    ]);
  }
});

it.each(["none", "mastiff", "cerberus"] as const)("keeps public marker and first-tag damage before collection (%s)", counter => {
  const { state: initial } = celeritineAutoInjectFixture({
    credits: 10, tags: 0, scored: false, installedCopies: 1,
  });
  addRezzedCorpRootForTest(initial, 724, "r1", "tag-reaction");
  scoreCorpAgendaForTest(initial, 724);
  addRunnerHandCard(initial, "tag-run", 171);
  const first = basicInjectionRun(initial, "archives");
  if (counter !== "none") setCardCounterForTest(first, first.runner.identity, counter, 1);
  const result = apply(first, offer(first, "runner", a => a.type === "play_event" &&
    a.source === "tag-run" && a.payload?.serverId === "archives"));
  for (const { impacts, titles, end } of repaymentViews(first, result)) {
    expect(end.publicPayload.runEndDamagePosition).toBe("afterActionDamage");
    expect(damageAudioCuesForEvent(end.publicPayload)).toEqual([
      ...(counter === "mastiff" ? [{ sound: "damage_core", soundCount: 1 }] : []),
      { sound: "damage_net", soundCount: counter === "cerberus" ? 3 : 2 },
      { sound: "damage_meat", soundCount: 1 },
    ]);
    if (impacts) {
      expect(impacts).toMatchObject([
        ...(counter === "mastiff" ? [{ sourceDefinitionId: 467, amount: 1, damageType: "core" }] : []),
        ...(counter === "cerberus" ? [{ sourceDefinitionId: 439, amount: 2, damageType: "net" }] : []),
        { sourceDefinitionId: 724, sourceLabel: titles[724]!.title, amount: 2, damageType: "net" },
        { sourceDefinitionId: 1277, amount: 1, damageType: "meat" },
      ]);
      expect(new Set(impacts.map(hit => hit.cueId)).size).toBe(impacts.length);
    }
  }
});

it("keeps the intermediate grip and hand limit of each Mastiff hit before collection", () => {
  const { state: initial, boosterId } = celeritineBoosterFixture({ credits: 2, tags: 0, scored: false });
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 2);
  const result = boostRun(initial, boosterId, "archives");
  const grip = initial.runner.grip.length - 1;
  for (const { impacts, end } of repaymentViews(initial, result)) {
    const expected = [1, 2].map(n => ({
      sourceDefinitionId: 467, coreDamageAfter: n, runnerMaxHandSizeAfter: 5 - n,
      runnerGripBefore: grip + 1 - n, runnerGripAfter: grip - n,
    }));
    expect(end.publicPayload.resolvedEffects?.filter(e => e.kind === "damage")).toMatchObject(expected);
    if (impacts) expect(impacts).toMatchObject([...expected, {
      sourceDefinitionId: 1197, runnerGripBefore: grip - 2, runnerGripAfter: grip - 3,
    }]);
  }
});

it.each(["access", "accessFlatline", "marker", "markerFlatline", "trace"] as const)(
  "preserves the independent Lucidrine hit at run end (%s)", kind => {
    const { initial, result } = coreRunEnd(kind);
    expect(result.run).toBeUndefined();
    const marker = kind === "marker" || kind === "markerFlatline";
    const fatal = kind === "markerFlatline" || kind === "accessFlatline";
    expect(result.winner === "corp").toBe(fatal);
    for (const { impacts, end, titles, side } of repaymentViews(initial, result)) {
      const p = end.publicPayload;
      const expected = [
        ...(marker ? [{ sourceDefinitionId: 467, damageType: "core", coreDamageAfter: 1, flatline: false }] : []),
        { sourceDefinitionId: 310, sourceLabel: titles[310]!.title, damageType: "core", amount: 1, flatline: fatal,
          ...(fatal ? { cardsTrashed: 0 } : { coreDamageAfter: marker ? 2 : 1, runnerMaxHandSizeAfter: marker ? 3 : 4 }) },
        ...(kind === "trace" ? [{ sourceDefinitionId: 440, damageType: "meat", amount: 2 }]
          : fatal ? [] : [{ sourceDefinitionId: 1277, damageType: "meat", amount: 1 }]),
      ];
      if (impacts) expect(impacts).toMatchObject(expected);
      expect(p.runEndCoreDamage).toMatchObject({
        sourceDefinitionId: 310, amount: 1, flatline: fatal,
        serverId: marker ? "archives" : "rd", returnedCredits: 9,
      });
      expect(publicChronicleCardDefinitionIds(end)).toContain(310);
      expect(JSON.stringify(p.runEndCoreDamage)).not.toContain("private-source");
      expect(p.runEndDamagePosition).toBe(marker ? "afterActionDamage" : kind === "trace" ? "beforeActionDamage" : "only");
      if (kind === "access" || kind === "accessFlatline") {
        expect(p).toMatchObject({ cardDefinitionId: 1101, actionType: "steal_agenda" });
        if (side !== "observer") {
          const access = accessRevealFromLatestEvent(end, {}, [], side);
          expect(access?.outcome?.kind).toBe("stolen");
          expect(access?.status?.kind === "damage").toBe(fatal);
          if (fatal) expect(access?.status).toMatchObject({
            damageType: "core", amount: 1, gripBefore: 0, own: side === "runner",
          });
        }
      }
      if (kind === "trace") expect(p).toMatchObject({ sourceDefinitionId: 440, damageAmount: 2, damageType: "meat" });
      expect(damageAudioCuesForEvent(p)).toEqual(fatal ? [{ sound: "flatline", soundCount: 1 }] : [
        { sound: "damage_core", soundCount: marker ? 2 : 1 },
        { sound: "damage_meat", soundCount: kind === "trace" ? 2 : 1 },
      ]);
    }
  },
);

it.each(["access", "marker", "accessFlatline", "trace", "partial", "spent", "bonus"] as const)(
  "reports the temporary run credits and the actual core hit (%s)", kind => {
    const granted = kind === "bonus" ? 10 : 9;
    function spend(all: boolean) {
      const { initial } = spendLimitSetup({ ice: 473, breaker: true, credits: 0 });
      if (kind === "bonus") {
        addRunnerHandCard(initial, "modifier", 49);
        installRunnerResourceForTest(initial, 49);
      }
      addRunnerHandCard(initial, "temporary", 310);
      const start = apply(initial, offer(initial, "runner", a => a.type === "play_event" &&
        a.source === "temporary" && a.payload?.serverId === "r1"));
      expect(start.runner.credits).toBe(0);
      expect(start.run?.runnerRunTemporaryCredits?.remaining).toBe(granted);
      let result = choose(start, all ? "spend_9" : "spend_3");
      for (let i = 0; i < (all ? 4 : 1); i++)
        result = apply(result, offer(result, "runner", a => a.type === "pump_breaker"));
      for (const type of ["break_subroutine", "continue_run", "jack_out"] as const)
        result = apply(result, offer(result, "runner", a => a.type === type));
      expect(result.runner.credits).toBe(0);
      return { initial, result };
    }
    const limited = kind === "bonus" || kind === "partial" || kind === "spent";
    const { initial, result } = limited ? spend(kind !== "partial") : coreRunEnd(kind);
    const server = limited ? "r1" : kind === "marker" ? "archives" : "rd";
    const returned = kind === "bonus" ? 1 : kind === "spent" ? 0 : kind === "partial" ? 6 : 9;
    for (const { effects, events, end, titles, show, renderMarkup, visible, t, side, locale } of repaymentViews(initial, result)) {
      const start = events[0]!;
      const card = titles[310]!.title;
      const fort = chronicleServerLabel(server, t);
      const opening = show(start).title;
      expect(opening).toContain(card);
      expect(opening).toContain(fort);
      expect(opening).toContain(t("details.runTemporaryGrant", { amount: granted }));
      if (limited) expect(opening).toMatch(/\?$/u);
      if (kind === "bonus")
        expect(opening).toContain(t("details.runTemporaryBonus", { amount: 1, source: titles[49]!.title }));
      const due = t("details.runEndCoreDue", { amount: 1 });
      expect(opening.includes(due)).toBe(kind !== "marker");
      if (kind !== "marker") expect(start.publicPayload.damageResolved).not.toBe(true);
      expect(end.publicPayload.runEndCoreDamage?.returnedCredits).toBe(returned);
      const grouped = effects(server);
      const standalone = effects();
      const item = grouped.find(i => i.cardDefinitionId === 310)!;
      const single = standalone.find(i => i.cardDefinitionId === 310)!;
      expect(item.title).toContain(t("details.runEndCoreHit", { source: card, amount: 1 }));
      expect(item.title).toContain(t("details.runTemporaryReturn", { amount: returned }));
      expect(item.title.includes(t("effect.flatline"))).toBe(kind === "accessFlatline");
      expect(item.title).not.toContain(fort);
      expect(single.title).toContain(fort);
      expect(effects("hq")).toEqual(standalone);
      expect(standalone.filter(i => i.cardDefinitionId === 310)).toHaveLength(1);
      if (limited) expect(grouped.map(i => i.cardDefinitionId)).toEqual([310, 124]);
      if (kind === "marker" || kind === "access") expect(grouped.map(i => i.cardDefinitionId)).toEqual([310, 1277]);
      if (kind === "trace") {
        const all = withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t);
        expect(all.map(i => i.cardDefinitionId)).toEqual([310, 440]);
      }
      if (visible && result.winner) expect(visible).toEqual([]);
      else if (visible) expect(visible.filter(c => c.actionType === "run_end_core_damage").map(c => c.title))
        .toEqual([single.title]);
      if (locale === "de") expect(withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, undefined).find(i => i.id === single.id))
        .toEqual(single);
      const assertCoin = (html: string, value: number) => {
        const filter = { name: "data-credit-amount", value: String(value) };
        const unit = { de: "Credit", en: "credit", fr: "crédit" }[locale];
        const label = `${value} ${unit}${value === 1 ? "" : "s"}`;
        expect(markupElementTexts(html, "span", filter)).toContain(String(value));
        expect(markupAttributes(html, "span", "aria-label")).toContain(label);
        expect(markupText(html)).not.toContain(label);
      };
      for (const mode of modes) {
        const html = renderMarkup(events, mode);
        const text = accessibleCreditText(html);
        assertCoin(html, granted);
        if (kind === "bonus") assertCoin(html, 1);
        expect(text.split(item.title), text).toHaveLength(2);
        expect(text.split(t("details.runTemporaryGrant", { amount: granted })), text).toHaveLength(2);
        if (kind === "bonus") expect(text.split(titles[49]!.title), text).toHaveLength(2);
        expect(text.includes(due)).toBe(kind !== "marker");
        expect(text.split(fort), text).toHaveLength(2);
        if (kind !== "marker") {
          const lastHtml = renderMarkup([end], mode);
          if (returned) assertCoin(lastHtml, returned);
          const last = accessibleCreditText(lastHtml);
          expect(last, last).toContain(single.title);
          expect(last).not.toContain(due);
        }
      }
    }
  },
);

it.each(["booster", "injector"] as const)(
  "shows only executed repayment before the first lethal hit (%s)",
  (variant) => {
    const f = terminalRepaymentFixture(variant);
    const initial = f.first ?? f.initial,
      ended = f.ended;
    expect(initial.winner).toBeFalsy();
    const source = variant === "booster" ? 1197 : 1277,
      paid = variant === "booster" ? 6 : 3;
    expect(ended.winner).toBe("corp");
    expect(ended.runner.credits).toBe(paid);
    expect(ended.pendingChoice).toBeUndefined();
    for (const { events, end, t, titles, effects, render, impacts, visible } of repaymentViews(
      initial,
      ended,
    )) {
      expect(end.publicPayload.runCreditRepayment?.entries).toEqual([
        expect.objectContaining({
          incident: 0,
          sourceDefinitionId: source,
          due: paid,
          paid,
          meatDamage: expect.objectContaining({ amount: 1, cardsTrashed: 0, flatline: true }),
        }),
      ]);
      const grouped = effects("archives");
      const expected =
        t("details.runCreditRepayment", { source: titles[source]!.title, due: paid, paid }) +
        " " +
        t("details.runCreditRepaymentDamage", { amount: 1 }) +
        " " +
        t("effect.flatline");
      expect(
        grouped.map((item) => ({ card: item.cardDefinitionId, title: item.title })),
      ).toEqual([{ card: source, title: expected }]);
      const standby = effects();
      expect(standby).toHaveLength(1);
      expect(standby[0]!.cardDefinitionId).toBe(source);
      expect(damageAudioCuesForEvent(end.publicPayload)).toEqual([
        { sound: "flatline", soundCount: 1 },
      ]);
      if (impacts)
        expect(impacts).toMatchObject([
          { sourceDefinitionId: source, amount: 1, cardsTrashed: 0, flatline: true },
        ]);
      // Match-end presentation suppresses new action cues; the real receipt
      // remains in the chronicle and its lethal damage cue is still reported.
      if (visible) expect(visible).toEqual([]);
      for (const mode of modes) {
        const text = render(events, mode);
        expect(text.split(expected)).toHaveLength(2);
        const unpaid = t("details.runCreditRepayment", {
          source: titles[1277]!.title,
          due: 3,
          paid: 3,
        });
        expect(text.split(unpaid)).toHaveLength(variant === "booster" ? 1 : 2);
      }
    }
  },
);

it("does not report repayment when earlier core damage already ended the run", () => {
  const { initial, ended } = terminalRepaymentFixture("core");
  expect(ended.winner).toBe("corp");
  expect(ended.runner.credits).toBe(6);
  for (const { events, end, t, titles, effects, render, impacts, visible } of repaymentViews(
    initial,
    ended,
  )) {
    expect(end.publicPayload.runCreditRepayment).toBeUndefined();
    const items = effects("archives");
    expect(items.filter((item) => item.cardDefinitionId === 1277)).toEqual([]);
    expect(
      items
        .filter((item) => item.title.includes(t("effect.flatline")))
        .map((item) => item.cardDefinitionId),
    ).toEqual([310]);
    if (visible) expect(visible).toEqual([]);
    if (impacts)
      expect(impacts).toMatchObject([{ sourceDefinitionId: 310, amount: 1, flatline: true }]);
    expect(damageAudioCuesForEvent(end.publicPayload)).toEqual([
      { sound: "flatline", soundCount: 1 },
    ]);
    for (const mode of modes) {
      const text = render(events, mode);
      expect(text).not.toContain(
        t("details.runCreditRepayment", { source: titles[1277]!.title, due: 3, paid: 3 }),
      );
      expect(text).toContain(t("effect.flatline"));
    }
  }
});

it("does not report the queued Tokyo-Chiba reward after a lethal repayment", () => {
  const { run, ended } = terminalQueuedRewardFixture();
  expect(ended.winner).toBe("corp");
  expect(ended.runner.credits).toBe(6);
  expect(ended.corp.credits).toBe(run.corp.credits);
  for (const { events, end, t, titles, effects, render, impacts, visible } of repaymentViews(
    run,
    ended,
  )) {
    const items = effects("rd");
    const expected =
      t("details.runCreditRepayment", { source: titles[1197]!.title, due: 6, paid: 6 }) +
      " " +
      t("details.runCreditRepaymentDamage", { amount: 1 }) +
      " " +
      t("effect.flatline");
    expect(
      items.filter((item) => item.cardDefinitionId === 1197).map((item) => item.title),
    ).toEqual([expected]);
    expect(items.filter((item) => item.cardDefinitionId === 583)).toEqual([]);
    expect(end.publicPayload.resolvedEffects ?? []).not.toContainEqual(
      expect.objectContaining({ sourceDefinitionId: 583, kind: "gain_credits" }),
    );
    if (visible) expect(visible).toEqual([]);
    if (impacts)
      expect(impacts).toMatchObject([{ sourceDefinitionId: 1197, amount: 1, flatline: true }]);
    const standaloneSource = t("details.sourceAtRunEnd", {
      source: titles[1197]!.title,
      fort: chronicleServerLabel("rd", t),
    });
    const standalone =
      t("details.runCreditRepayment", { source: standaloneSource, due: 6, paid: 6 }) +
      " " +
      t("details.runCreditRepaymentDamage", { amount: 1 }) +
      " " +
      t("effect.flatline");
    // The test window begins after the run opening, so the standalone row must
    // identify the fort and still mention the actual repayment only once.
    for (const mode of modes) {
      const text = render(events, mode);
      expect(text.split(standalone)).toHaveLength(2);
      expect(text).not.toContain(titles[583]!.title);
    }
  }
});
