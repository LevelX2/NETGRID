import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import type { ChronicleViewer } from "./model/types";
import { deriveOpponentActionCues } from "../../app/action-cues";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
  toRunnerTurn,
  v181CardReleaseGame,
  onrV1Game,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { hiddenTwin } from "../../../../packages/engine/src/test-fixtures/hidden-information-twin";
import { dreffVortexFixture, progressDreffVortex } from "../../../../packages/engine/src/test-fixtures/dreff-vortex";
import { chronicleServerLabel } from "./model/chronicle-public-location";
import { addRezzedCorpIceForTest, addCorpCardToHqForTest, addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import {
  markupElementTexts,
  accessibleCreditText,
} from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import {
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";

const messages = { de, en, fr };
const cards = listPublicCardViews();
const normalize = (text: string) =>
  text.replace(/\s+/gu, " ").replace(/\s+:/gu, ":").trim();

it.each(["rd", "archives", "decline"] as const)(
  "keeps the Corp decision and its payment inside the Runner turn (%s)",
  (target) => {
    const before = toRunnerTurn(v181CardReleaseGame("chronicle-entrapment"));
    before.corp.credits = 12;
    addRezzedCorpIceForTest(before, 14, "hq", "trap");
    addRezzedCorpIceForTest(before, 440, "rd", "barrier");
    if (target === "decline")
      addRezzedCorpIceForTest(before, 14, "rd", "second-trap");
    const start = apply(
      before,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const open = apply(start, "runner", (a) => a.type === "continue_run");
    const redirected = target !== "decline";
    const after = applyChoice(
      open,
      "corp",
      redirected ? "server_" + target : "decline",
    );
    const cueView = redirected
      ? after
      : apply(after, "runner", (a) => a.type === "continue_run");
    expect(open.corp.credits).toBe(12);
    expect(after.corp.credits).toBe(redirected ? 10 : 12);
    expect(after.run?.attackedServerId).toBe(redirected ? target : "hq");
    if (redirected)
      expect(after.run?.phase).toBe(
        target === "rd" ? "encounter_ice" : "movement",
      );
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    for (const viewer of ["corp", "runner", "observer"] as const) {
      const read = (state: typeof before) =>
        viewer === "observer"
          ? state.eventLog
              .slice(-3)
              .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
          : getPlayerView(state, viewer).publicEvents.slice(-3);
      const events = read(after);
      expect(read(replay.state)).toEqual(events);
      checkDeflection(
        events,
        cueView,
        viewer,
        redirected ? "paid" : "refused",
        14,
        redirected ? target : "hq",
      );
      const opening = events.at(-2)!.publicPayload;
      expect(opening).toMatchObject({
        deflectorChoiceOpened: true,
        deflectorCost: 2,
        serverId: "hq",
      });
      expect(opening.paidCredits).toBeUndefined();
      expect(opening.runDestination).toBeUndefined();
      expect(opening.runDestinationIcePosition).toBeUndefined();
      const decision = events.at(-1)!;
      expect(decision.publicPayload.deflectorCost).toBeUndefined();
      expect(decision.publicPayload).toMatchObject({
        actor: "corp",
        deflectedRun: redirected,
        paidCredits: redirected ? 2 : 0,
        resolvedEffects: [
          {
            subroutineType: "deflect_run",
            side: "runner",
            sourceDefinitionId: 14,
          },
        ],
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
        const ids = events.flatMap(publicChronicleCardDefinitionIds);
        const catalog = Object.fromEntries(
          cards
            .filter((c) => ids.includes(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const source = catalog[14]!.title;
        const subject = translate(
          viewer === "corp" ? "actor.you" : "actor.corp",
        );
        const items = withChroniclePresentationForTest(decision, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, catalog, translate);
        expect(items).toHaveLength(1);
        const item = items[0]!;
        expect(item.actor).toBe("corp");
        expect(item.chips).toContain(translate("side.corp"));
        expect(item.chips).not.toContain(translate("side.runner"));
        expect(item.title).toContain(subject);
        expect(item.title).toContain(source);
        if (redirected)
          expect(normalize(item.title)).toMatch(/2 (?:[cC]redits|crédits)/u);
        else expect(item.title).not.toMatch(/\d+\s+(?:[cC]redits|crédits)/u);
        const server = translate(redirected ? "server." + target : "server.hq");
        if (redirected) expect(item.title).toContain(server);
        const expected = normalize(
          translate(
            redirected
              ? "details.groupedRedirectDecision"
              : "details.redirectRefused",
            { source, number: 1, subject, paid: redirected ? 2 : 0 },
          ),
        );
        expect(expected).toContain(subject);
        expect(expected).toContain(source);
        if (redirected) expect(expected).toMatch(/2 (?:[cC]redits|crédits)/u);
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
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
                side={viewer}
                cardPresentationsById={catalog}
                cardDetailsById={{}}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = normalize(accessibleCreditText(html));
          expect(
            markupElementTexts(html, "strong", undefined, true).map(normalize),
          ).toContain(expected);
          expect(text.split(expected), text).toHaveLength(2);
          expect(text.split(server), text).toHaveLength(2);
          if (redirected && detailMode !== "simple")
            expect(text).toContain(
              normalize(
                translate(
                  target === "rd"
                    ? "details.redirectRezzed"
                    : "details.redirectPassed",
                ),
              ),
            );
        }
      }
    }
  },
);

it.each([
  ["archives", 13],
  ["fixedIce", 13],
  ["oneRemote", 18],
  ["chooseRemote", 18],
  ["noRemote", 18],
  ["insufficient", 19],
] as const)("projects the actual deflector transition (%s)", (mode, id) => {
  const before = toRunnerTurn(v181CardReleaseGame("chronicle-deflector"));
  const blocked = mode === "insufficient" || mode === "noRemote";
  const choice = mode === "chooseRemote";
  const target = blocked ? "hq" : id === 13 ? "archives" : "r1";
  const toIce = !blocked && mode !== "archives";
  before.corp.credits = mode === "insufficient" ? 1 : 12;
  addRezzedCorpIceForTest(before, id, "hq", "deflector");
  if (toIce) addRezzedCorpIceForTest(before, 440, target, "deflected");
  if (choice) addRezzedCorpIceForTest(before, 434, "r2", "alternate");
  if (mode === "fixedIce")
    addRezzedCorpIceForTest(before, 13, "rd", "another-copy");
  const act = (initial: typeof before) => {
    const started = apply(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const encounter = apply(
      started,
      "runner",
      (a) => a.type === "continue_run",
    );
    if (choice)
      expect(encounter.pendingChoice?.options.map((o) => o.id).sort()).toEqual([
        "server_r1",
        "server_r2",
      ]);
    else expect(encounter.pendingChoice).toBeUndefined();
    return choice ? applyChoice(encounter, "corp", "server_r1") : encounter;
  };
  const after = act(before);
  expect(after.corp.credits).toBe(before.corp.credits);
  expect(after.run?.attackedServerId).toBe(target);
  expect(after.run?.phase).toBe(toIce ? "encounter_ice" : "movement");
  const steps = after.eventLog.slice(before.eventLog.length);
  const replay = replayEvents(before, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  const [left, right] = before.corp.hq;
  const twin = act(hiddenTwin(before, left!, right!));
  for (const viewer of ["corp", "runner", "observer"] as const) {
    const read = (state: typeof before) =>
      viewer === "observer"
        ? state.eventLog
            .slice(-steps.length)
            .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(state, viewer).publicEvents.slice(-steps.length);
    const events = read(after);
    expect(read(replay.state)).toEqual(events);
    if (viewer !== "corp") expect(read(twin)).toEqual(events);
    if (choice) {
      const opening = events.at(-2)!.publicPayload;
      expect(opening).toMatchObject({
        deflectorChoiceOpened: true,
        deflectorCost: 0,
        serverId: "hq",
      });
      expect(opening.paidCredits).toBeUndefined();
      expect(opening.runDestination).toBeUndefined();
      expect(opening.runDestinationIcePosition).toBeUndefined();
    }
    checkDeflection(
      events,
      after,
      viewer,
      choice
        ? "choice"
        : mode === "noRemote"
          ? "noTarget"
          : blocked
            ? "insufficient"
            : "automatic",
      id,
      target,
    );
    const result = events.at(-1)!.publicPayload;
    expect(result).toMatchObject({
      classicDeflector: true,
      deflectedRun: !blocked,
      sourceDefinitionId: id,
    });
    expect(result.deflectorChoiceOpened).toBeUndefined();
    if (!blocked) {
      expect(result).toMatchObject({
        actor: choice ? "corp" : "runner",
        selectedServerId: target,
        redirectedToRezzedIce: toIce,
        paidCredits: 0,
      });
      expect(result.deflectorCost).toBeUndefined();
      expect(result.deflectorBlocked).toBeUndefined();
    } else if (mode === "noRemote") {
      expect(result).toMatchObject({
        deflectorAutoBroken: true,
        deflectorBlocked: "noTarget",
      });
    } else {
      expect(result).toMatchObject({
        deflectorBlocked: "insufficientCredits",
        deflectorCost: 2,
        paidCredits: 0,
      });
    }
  }
});

function checkDeflection(
  events: PublicGameEvent[],
  state: GameState,
  viewer: ChronicleViewer,
  mode:
    | "paid"
    | "refused"
    | "automatic"
    | "choice"
    | "noTarget"
    | "insufficient",
  sourceId: number,
  target: string,
) {
  const last = events.at(-1)!;
  const paidChoice = mode === "paid" || mode === "refused";
  const offered = paidChoice || mode === "choice";
  const redirect = mode === "paid" || mode === "automatic" || mode === "choice";
  const ids = events.flatMap(publicChronicleCardDefinitionIds);
  for (const locale of ["de", "en", "fr"] as const) {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError(e) {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const catalog = Object.fromEntries(
      cards
        .filter((c) => ids.includes(c.cardDefinitionId))
        .map((c) => [
          c.cardDefinitionId,
          { title: c.localizations?.[locale]?.title ?? c.title },
        ]),
    );
    const source = catalog[sourceId]!.title;
    const server =
      target === "r1" ? t("server.remote") + " 1" : t("server." + target);
    const cueFor = (e: PublicGameEvent) => {
      if (viewer === "observer") throw Error("no observer cue");
      const cues = deriveOpponentActionCues({
        viewerSide: viewer,
        playerView: getPlayerView(state, viewer),
        events: [e],
        includeOwnActions: true,
        translate: t,
        contextByEventId: { [e.eventId]: { cardPresentationsById: catalog } },
      });
      expect(cues).toHaveLength(1);
      const cue = cues[0]!;
      expect(cue.cardDefinitionId).toBe(sourceId);
      expect(cue.title).toContain(source);
      expect(cue.relatedCard).toBeUndefined();
      expect(cue.relatedCardPositionBadge).toBeUndefined();
      expect(cue.creditChanges).toEqual(e.publicPayload.creditChanges);
      return cue;
    };
    const show = (
      window: PublicGameEvent[],
      detailMode: "simple" | "medium" | "full",
    ) =>
      normalize(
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
                events={window}
                side={viewer}
                cardPresentationsById={catalog}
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
    const args = { source, number: 1, paid: 2 };
    if (offered) {
      const opened = events.at(-2)!;
      const question = normalize(
        t(
          paidChoice ? "details.redirectChoice" : "details.redirectFreeChoice",
          args,
        ),
      );
      if (paidChoice) expect(question).toMatch(/2 (?:[cC]redits|crédits)/u);
      else expect(question).not.toMatch(/\d+ (?:[cC]redits?|crédits?)/u);
      for (const detail of ["simple", "medium", "full"] as const) {
        const pending = show(events.slice(0, -1), detail);
        expect(pending.split(question), pending).toHaveLength(2);
        const isolated = show([opened], detail);
        expect.soft(isolated.split(t("server.hq")), isolated).toHaveLength(2);
        expect(pending.split(t("server.hq"))).toHaveLength(2);
        expect(pending).not.toContain(t("details.unknown"));
      }
      if (viewer === "runner" && locale === "de") {
        const invalid = structuredClone(opened);
        delete invalid.publicPayload.deflectorCost;
        expect(() =>
          withChroniclePresentationForTest(invalid, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, catalog, t),
        ).toThrow("chronicle_deflection_cost_unbound");
      }
      if (viewer !== "observer") {
        const cue = cueFor(opened);
        expect(normalize(cue.title)).toContain(question);
        expect.soft(cue.title).toContain(t("server.hq"));
        expect(cue.sound).toBeUndefined();
        expect(cue.highlight).toMatchObject({ kind: "run", serverId: "hq" });
        // Only the triggering Runner continuation carries this synthetic AI marker.
        const byAi = structuredClone(opened);
        byAi.publicPayload.aiReasonCode = "runner.encounter.continue";
        byAi.publicPayload.aiExplanation = "runner continuation only";
        for (const candidate of [cue, cueFor(byAi)]) {
          expect.soft(candidate.actor).toBe("corp");
          expect.soft(candidate.opponent).toBe(viewer === "runner");
          expect.soft(candidate.actorLabel).toBe(t("actor.corp"));
          expect.soft(candidate.source).toBe("system");
          expect.soft(candidate.aiExplanation).toBeUndefined();
        }
      }
    }
    const item = withChroniclePresentationForTest(last, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, catalog, t)[0]!;
    if (!redirect) {
      expect.soft(last.publicPayload.serverId).toBe("hq");
      for (const detail of ["simple", "medium", "full"] as const) {
        const isolated = show([last], detail);
        expect.soft(isolated.split(server), isolated).toHaveLength(2);
      }
    }
    if (viewer !== "observer") {
      const cue = cueFor(last);
      expect(cue.title).toBe(item.title);
      expect(cue.highlight).toMatchObject({ kind: "run", serverId: target });
      expect(cue.title).toContain(server);
    }
    if (paidChoice) continue;
    const expected = normalize(
      mode === "choice"
        ? t("details.groupedRedirectDecision", {
            source,
            number: 1,
            subject: t(viewer === "corp" ? "actor.you" : "actor.corp"),
            paid: 0,
          })
        : t(
            mode === "automatic"
              ? "details.groupedAutoRedirect"
              : mode === "noTarget"
                ? "details.redirectAutoBroken"
                : "details.redirectInsufficient",
            args,
          ),
    );
    for (const detail of ["simple", "medium", "full"] as const) {
      const text = show(events, detail);
      expect(text.split(expected), text).toHaveLength(2);
      expect(text.split(server), text).toHaveLength(2);
      expect(text).not.toMatch(/0 (?:[cC]redits?|crédits?)/u);
      if (redirect) {
        expect(item.title).toContain(server);
        expect(text).toContain(normalize(t("group.run", { server })));
        if (detail !== "simple")
          expect(text).toContain(
            normalize(
              t(
                last.publicPayload.redirectedToRezzedIce
                  ? "details.redirectRezzed"
                  : "details.redirectPassed",
              ),
            ),
          );
      }
    }
  }
}

it("renders Dreff's actual temporary Vortex redirect without claiming passage or run end", () => {
  const f = dreffVortexFixture("r1");
  const after = applyChoice(f.opened, "corp", "server_r2");
  const replay = replayEvents(
    f.initial,
    after.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  const decisionId = after.eventLog.at(-1)!.eventId;
  for (const viewer of ["runner", "corp", "observer"] as const) {
    const read = (state: GameState) =>
      viewer === "observer"
        ? state.eventLog
            .slice(-2)
            .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(state, viewer).publicEvents.slice(-2);
    const events = read(after);
    expect(read(replay.state)).toEqual(events);
    const decision = events.at(-1)!;
    expect(decision.eventId).toBe(decisionId);
    expect(decision.publicPayload).toMatchObject({
      deflectedRun: true,
      selectedServerId: "r2",
      paidCredits: 2,
      temporaryEncounterTrashed: true,
      temporaryIceDefinitionId: 19,
    });
    expect(
      decision.publicPayload.successfulRunFinalizedAfterIntervention,
    ).not.toBe(true);
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError(e) {
          throw e;
        },
      }) as unknown as ChronicleTranslate;
      const ids = events.flatMap(publicChronicleCardDefinitionIds);
      const catalog = Object.fromEntries(
        cards
          .filter((c) => ids.includes(c.cardDefinitionId))
          .map((c) => [
            c.cardDefinitionId,
            { title: c.localizations?.[locale]?.title ?? c.title },
          ]),
      );
      const source = catalog[19]!.title;
      const fort = chronicleServerLabel("r2", t);
      const subject = t(viewer === "corp" ? "actor.you" : "actor.corp");
      const items = withChroniclePresentationForTest(
        decision,
        (p) =>
          formatChronicleEffectItems(
            p.event,
            p.side,
            p.cards,
            p.translate,
            p.context,
          ),
        viewer,
        catalog,
        t,
      );
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({ actor: "corp", cardDefinitionId: 19 });
      expect(items[0]!.title).toContain(fort);
      expect(normalize(items[0]!.title)).toMatch(/2 (?:[cC]redits|crédits)/u);
      const projected = normalize(
        t("details.groupedRedirectDecision", {
          source,
          number: 1,
          subject,
          paid: 2,
        }),
      );
      const cleanup = normalize(
        t("details.temporaryEncounterDeflected", { subject, ice: source }),
      );
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const rendered = normalize(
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
                  side={viewer}
                  cardPresentationsById={catalog}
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
        expect(rendered.split(projected), rendered).toHaveLength(2);
        expect(rendered.split(cleanup), rendered).toHaveLength(2);
        expect(rendered).toContain(fort);
        // Existing generic temporary-trash wording must not falsely label
        // a continuing deflection as a passage or an ended run.
        expect(rendered).not.toContain(
          normalize(
            t("details.temporaryEncounterRunEnded", { subject, ice: source }),
          ),
        );
        expect(rendered).not.toContain(
          normalize(
            t("details.temporaryEncounterFinished", {
              subject,
              ice: source,
              source: "Dr. Dreff",
            }),
          ),
        );
      }
    }
  }
});

it.each(["successful", "ended"] as const)(
  "keeps native temporary encounter %s wording distinct from redirect",
  (outcome) => {
    let initial: GameState, state: GameState, temporary: string;
    if (outcome === "successful") {
      const f = dreffVortexFixture("r1");
      initial = f.initial;
      temporary = f.temporary;
      state = applyChoice(f.opened, "corp", "decline");
      for (
        let step = 0;
        step < 5 &&
        !state.eventLog.some(
          (e) => e.publicPayload.temporaryEncounterTrashed === true,
        );
        step++
      )
        state = progressDreffVortex(state);
    } else {
      initial = toRunnerTurn(onrV1Game("native-dreff-run-ended"));
      initial.corp.credits = 20;
      initial.runner.credits = 20;
      addRezzedCorpRootForTest(initial, 570, "r1", "dreff");
      temporary = addCorpCardToHqForTest(initial, 473, "temporary-ending-ice");
      state = apply(
        initial,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      );
      const option = state.pendingChoice!.options.find(
        (o) => o.value === temporary,
      )!;
      state = applyChoice(state, "corp", option.id);
      for (
        let step = 0;
        step < 5 &&
        !state.eventLog.some(
          (e) => e.publicPayload.temporaryEncounterTrashed === true,
        );
        step++
      )
        state = progressDreffVortex(state);
    }
    expect(state.corp.archives.filter((id) => id === temporary)).toHaveLength(
      1,
    );
    expect(state.run?.delayedSuccessfulRun).toBeUndefined();
    if (outcome === "successful") {
      for (let step = 0; step < 4 && state.run && !state.run.successful; step++)
        state = progressDreffVortex(state);
      expect(state.run?.successful).toBe(true);
    } else expect(state.run).toBeUndefined();
    const native = state.eventLog.find(
      (e) => e.publicPayload.temporaryEncounterTrashed === true,
    )!;
    expect(native).toBeDefined();
    expect(native.publicPayload.deflectedRun).not.toBe(true);
    expect(
      native.publicPayload.successfulRunFinalizedAfterIntervention === true,
    ).toBe(outcome === "successful");
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(state),
    });
    for (const viewer of ["runner", "corp", "observer"] as const) {
      const read = (s: GameState) =>
        (viewer === "observer"
          ? s.eventLog.map((e) =>
              spectatorEvent(projectEngineEventToPublicEvent(e)),
            )
          : getPlayerView(s, viewer).publicEvents
        ).find((e) => e.eventId === native.eventId)!;
      const event = read(state);
      expect(read(replay.state)).toEqual(event);
      for (const locale of ["de", "en", "fr"] as const) {
        const t = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError(e) {
            throw e;
          },
        }) as unknown as ChronicleTranslate;
        const catalog = Object.fromEntries(
          cards
            .filter((c) => [570, 19, 473].includes(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const subject = t(
          viewer === event.publicPayload.actor
            ? "actor.you"
            : event.publicPayload.actor === "corp"
              ? "actor.corp"
              : "actor.runner",
        );
        const ice = catalog[outcome === "successful" ? 19 : 473]!.title;
        const expected = normalize(
          outcome === "successful"
            ? t("details.temporaryEncounterFinished", { subject, ice, source: catalog[570]!.title })
            : t("effect.numberedEndRunSubroutine", { source: ice, number: 1 }),
        );
        const wrong = normalize(
          t("details.temporaryEncounterDeflected", { subject, ice }),
        );
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = normalize(
            accessibleCreditText(
              renderToStaticMarkup(
                <IntlProvider
                  locale={locale}
                  messages={messages[locale]}
                  timeZone="UTC"
                >
                  <ChroniclePanel
                    events={[event]}
                    side={viewer}
                    cardPresentationsById={catalog}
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
          expect(html.split(expected), html).toHaveLength(2);
          expect(html).not.toContain(wrong);
        }
      }
    }
  },
);
