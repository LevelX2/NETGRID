import { listPublicCardViews } from "@netgrid/cards/server";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import { presentation } from "../../test-utils/chronicle-run-start";
import { chronicleServerLabel } from "./model/chronicle-public-location";
import { actionButtonLabel } from "../../app/action-board/action-label";
import { actionPresentationText } from "../../i18n/action-presentation";
import {
  apply,
  edgerunnerInstallWindowStart,
  edgerunnerExtendedWindowSequence,
  passRestrictedCorpInstallWindow,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

it("reports actual restricted installation, rez and both paid-window passes without consuming another installation", () => {
  const { initial, played, first, asset } = edgerunnerInstallWindowStart();
  const rezzed = apply(
    first,
    "corp",
    (a) => a.type === "rez_card" && a.source === asset,
  );
  const corpPass = passRestrictedCorpInstallWindow(rezzed, "corp");
  const runnerPass = passRestrictedCorpInstallWindow(corpPass, "runner");
  const checkpoints = [played, first, rezzed, corpPass, runnerPass] as const;
  const actionTypes = [
    "play_operation",
    "install_card",
    "rez_card",
    "trigger_ability",
    "trigger_ability",
  ];
  const replay = replayEvents(
    initial,
    runnerPass.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(runnerPass));
  const cardViews = listPublicCardViews();
  for (const locale of ["de", "en", "fr"] as const) {
    for (const side of ["corp", "runner"] as const) {
      const p = presentation(cardViews, locale, side);
      const card = (id: number) => p.cardPresentationsById[id]!.title;
      const subject = (actor: "corp" | "runner") =>
        p.translate(actor === side ? "actor.you" : `actor.${actor}`);
      const events = checkpoints.map(
        (s) => getPlayerView(s, side).publicEvents.at(-1)!,
      );
      const replayed = getPlayerView(replay.state, side).publicEvents.filter(
        (e) => e.stateVersionAfter > initial.stateVersion,
      );
      expect(events).toEqual(replayed);
      expect(events.map((e) => e.type)).toEqual(actionTypes);
      const [grant, installed, rez, firstPass, finalPass] = events;
      expect(grant!.publicPayload).toMatchObject({
        cardDefinitionId: 501,
        gainedActions: 3,
        edgerunnerTempsInstallActionsRemaining: 3,
      });
      const grantTitle = p.translate("details.installActionsOnly", {
        subject: subject("corp"),
        source: card(501),
        actions: 3,
        remaining: 3,
      });
      expect(p.show(grant!).title).toContain(grantTitle);
      expect(installed!.publicPayload).toMatchObject({
        edgerunnerTempsInstallActionSpent: true,
        edgerunnerTempsInstallActionsRemaining: 2,
      });
      if (side === "runner")
        expect(installed!.publicPayload.cardDefinitionId).toBeUndefined();
      const server = chronicleServerLabel(
        String(
          installed!.publicPayload.serverLabel ??
            installed!.publicPayload.serverId,
        ),
        p.translate,
      );
      expect(p.show(installed!).title).toContain(
        p.translate("event.corpRootInstalled", {
          subject: subject("corp"),
          server,
        }),
      );
      expect(p.show(installed!).title).toContain(
        p.translate("details.installWindowSpent", { remaining: 2 }),
      );
      expect(rez!.publicPayload.cardDefinitionId).toBe(116);
      expect(p.show(rez!).title).toContain(card(116));
      expect(p.show(rez!).actionUse).toBeUndefined();
      for (const [event, actor, closed, next] of [
        [firstPass!, "corp", false, "runner"],
        [finalPass!, "runner", true, undefined],
      ] as const) {
        expect(event.publicPayload).toMatchObject({
          actor,
          sourceDefinitionId: 501,
          restrictedInstallWindowPassed: true,
          restrictedInstallWindowClosed: closed,
          edgerunnerTempsInstallActionsRemaining: 2,
        });
        expect(event.publicPayload.restrictedInstallWindowNextSide).toBe(next);
        const title = p.translate(
          closed
            ? "details.installWindowClosed"
            : "details.installWindowPassed",
          {
            subject: subject(actor),
            source: card(501),
            remaining: 2,
            ...(next ? { next: p.translate(`side.${next}`) } : {}),
          },
        );
        const item = p.show(event);
        expect(item.title).toBe(title);
        expect(item.actionUse).toBeUndefined();
        expect(p.render([event], "full")).toContain(title);
      }
      for (const [state, actor] of [
        [rezzed, "corp"],
        [corpPass, "runner"],
      ] as const) {
        const pass = getPlayerView(state, actor).legalActions.find(
          (a) =>
            a.payload?.actionEconomyAbility ===
            "pass_restricted_install_window",
        );
        expect(pass).toBeDefined();
        expect(
          getLegalActions(state, actor).some(
            (a) => a.actionId === pass!.actionId,
          ),
        ).toBe(true);
        expect(actionButtonLabel(pass!, p.cardPresentationsById, locale)).toBe(
          actionPresentationText(locale, "choicePass"),
        );
      }
      for (const mode of ["simple", "medium", "full"] as const)
        expect(p.renderMarkup(replayed, mode)).toBe(
          p.renderMarkup(events, mode),
        );
    }
  }
  expect(rezzed.corp.clicks).toBe(first.corp.clicks);
  expect(runnerPass.corp.clicks).toBe(first.corp.clicks);
  expect(
    runnerPass.corpTurnFlags?.restrictedActionGrants?.edgerunner_temps_install
      ?.remainingActions,
  ).toBe(2);
});

it("reports actual score, paid abilities, interrupted choice and both installation windows through the third installation", () => {
  const f = edgerunnerExtendedWindowSequence();
  const stages = [
    f.played,
    f.first,
    f.rez1,
    f.score1,
    f.passScore,
    f.vapor1,
    f.cpass,
    f.look,
    f.seen,
    f.rpass,
    f.closed1,
    f.second,
    f.rez2,
    f.paid2,
    f.scored,
    f.scoredDone,
    f.pass2Corp,
    f.close2,
    f.final,
  ];
  const replay = replayEvents(
    f.initial,
    f.final.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(f.final));
  const cards = listPublicCardViews();
  for (const locale of ["de", "en", "fr"] as const)
    for (const side of ["corp", "runner"] as const) {
      const p = presentation(cards, locale, side);
      const card = (id: number) => p.cardPresentationsById[id]!.title;
      const event = (s: typeof f.final) =>
        getPlayerView(s, side).publicEvents.at(-1)!;
      const events = stages.map(event);
      const replayed = getPlayerView(replay.state, side).publicEvents.filter(
        (e) => e.stateVersionAfter > f.initial.stateVersion,
      );
      expect(events).toEqual(replayed);
      for (const [state, id, type] of [
        [f.rez1, 116, "rez_card"],
        [f.score1, 405, "score_agenda"],
        [f.vapor1, 559, "activated_card_ability"],
        [f.look, 54, "activated_card_ability"],
        [f.rez2, 566, "rez_card"],
        [f.paid2, 559, "activated_card_ability"],
        [f.scored, 424, "score_agenda"],
      ] as const) {
        const ev = event(state);
        expect(ev.type).toBe(type);
        const item = p.show(ev);
        expect(item.title).toContain(card(id));
        expect(item.actionUse).toBeUndefined();
      }
      for (const [state, remaining] of [
        [f.first, 2],
        [f.second, 1],
        [f.final, 0],
      ] as const) {
        const ev = event(state);
        expect(ev.publicPayload).toMatchObject({
          edgerunnerTempsInstallActionSpent: true,
          edgerunnerTempsInstallActionsRemaining: remaining,
        });
        expect(p.show(ev).title).toContain(
          p.translate("details.installWindowSpent", { remaining }),
        );
      }
      const passes = [
        [f.cpass, "corp", false, "runner", 2],
        [f.rpass, "runner", false, "corp", 2],
        [f.closed1, "corp", true, undefined, 2],
        [f.pass2Corp, "corp", false, "runner", 1],
        [f.close2, "runner", true, undefined, 1],
      ] as const;
      for (const [state, actor, closed, next, remaining] of passes) {
        const ev = event(state);
        const subject = p.translate(
          actor === side ? "actor.you" : `actor.${actor}`,
        );
        expect(ev.publicPayload).toMatchObject({
          actor,
          restrictedInstallWindowPassed: true,
          restrictedInstallWindowClosed: closed,
          edgerunnerTempsInstallActionsRemaining: remaining,
        });
        expect(ev.publicPayload.restrictedInstallWindowNextSide).toBe(next);
        expect(p.show(ev).title).toBe(
          p.translate(
            closed
              ? "details.installWindowClosed"
              : "details.installWindowPassed",
            {
              subject,
              source: card(501),
              remaining,
              ...(next ? { next: p.translate(`side.${next}`) } : {}),
            },
          ),
        );
        expect(p.show(ev).actionUse).toBeUndefined();
      }
      for (const mode of ["simple", "medium", "full"] as const)
        expect(p.renderMarkup(replayed, mode)).toBe(
          p.renderMarkup(events, mode),
        );
    }
});
