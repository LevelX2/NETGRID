import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import {
  installRunnerHardwareForTest,
  keepOnlyCorpArchivesCards,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { rollDeterministicDie } from "../../../../packages/engine/src/game/state/draw-random";
import { RandomPurposeCode } from "../../../../packages/shared/src/index";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, replayEvents, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { removeFromAllZones } from "../../../../packages/engine/src/game/state/zone-mutation";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply } from "../../../../tests/maintenance-window/front-money/fixture";
import {
  arasakaFixture,
  arasakaRun,
} from "../../../../tests/cards/arasaka-license/fixture";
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

it.each([
  ["hardware", 0],
  ["reduction", 0],
  ["wall", 0],
  ["code_gate", 0],
  ["code_gate", 4],
  ["wall", 4],
  ["hardware", 1],
  ["reduction", 1],
  ["locked", 1],
  ["hardware", 4],
  ["reduction", 2],
  ["hardware", 3],
  ["reduction", 3],
  ["archives", 0],
  ["empty", 0],
] as const)(
  "binds the actual %s start to the attacked fort (Cyber-Psychosis roll %i, zero if absent)",
  (mode, die) => {
    const hardware = mode === "hardware";
    const fixture = hardware ? trodesFixture() : arasakaFixture();
    const { source } = fixture;
    const before = "installed" in fixture ? fixture.installed : fixture.state;
    if (die) {
      before.runnerCyberPsychosis = { sourceDefinitionId: 1308, markers: 1 };
      const purpose = [
        RandomPurposeCode.CyberPsychosisRunDie,
        1308,
        before.stateVersion + 1,
      ] as const;
      for (let n = 0; n < 80; n++) {
        before.seed = "activated-run-" + n;
        if (rollDeterministicDie(structuredClone(before), purpose) === die)
          break;
      }
    }
    const archive = mode === "archives" || mode === "empty";
    if (mode === "empty") {
      keepOnlyCorpArchivesCards(before, []);
      addRunnerHandCard(before, "immediate-injector", 1277);
      installRunnerHardwareForTest(before, 1277);
    }
    const declared = archive ? "archives" : "rd";
    const locked = mode === "locked";
    // Controlled public Jar lock. The die points to HQ, the run must stay at R&D.
    if (locked)
      before.runnerRunDestinationLock = {
        serverId: "rd",
        sourceDefinitionId: 1011,
        sourceAbilityId: "access_persistent_fort_run_lock",
        counterType: "jar",
        placedDuringRunId: before.stateVersion,
      };
    const fort = die === 1 && !locked ? "hq" : declared;
    const taxed = mode === "wall" || die === 3;
    if (taxed) addRezzedCorpRootForTest(before, 544, "hq", "run-tax");
    const scored = mode === "code_gate";
    const loss = die === 4 && (scored || mode === "wall");
    if (loss) addRezzedCorpRootForTest(before, 30, "rd", "street");
    if (loss || scored) before.runner.tags = 1;
    if (scored) {
      const id = addCorpCardToHqForTest(before, 1106, "run-toll");
      removeFromAllZones(before, id);
      before.corp.scoreArea.push(id);
      Object.assign(before.cardInstances[id]!, {
        faceup: true,
        zone: { side: "corp", zone: "scoreArea" },
      });
    }
    const offer = hardware
      ? protectedRunOffer(before, source)
      : arasakaRun(
          before,
          source,
          mode === "reduction" || locked || archive ? undefined : mode,
          declared,
        );
    const after = apply(before, offer!);
    const paid = hardware ? 0 : 2;
    const clicks = mode === "wall" || mode === "code_gate" ? 2 : 1;
    expect(after.runner.credits).toBe(
      before.runner.credits - paid - Number(taxed) - Number(loss),
    );
    expect(after.runner.clicks).toBe(before.runner.clicks - clicks);
    expect(after.runner.heap.includes(source)).toBe(hardware);
    if (die === 3 || archive) expect(after.run).toBeUndefined();
    else expect(after.run?.attackedServerId).toBe(fort);

    expect(
      after.randomDrawRecords
        .slice(before.randomDrawRecords.length)
        .filter((r) => r.purpose[0] === RandomPurposeCode.CyberPsychosisRunDie),
    ).toHaveLength(die ? 1 : 0);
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
      const p = final.publicPayload;
      if (die) {
        const rolls = p.resolvedEffects!.filter(
          (e) => e.reason === "cyber_psychosis_run_die",
        );
        expect(rolls).toHaveLength(1);
        expect(rolls[0]).toMatchObject({
          dieRoll: die,
          runId: before.stateVersion + 1,
          serverId: "rd",
          attackedServerId: fort,
        });
      }
      const start = p.resolvedEffects!.find((e) => e.kind === "start_run")!;
      expect(p.actionCostClicks).toBe(clicks);
      if (mode === "empty")
        expect(p).toMatchObject({
          runStartAdvanceGrantedCredits: 3,
          runStartAdvanceRepaymentDue: 3,
          runCreditRepayment: {
            entries: [{ incident: 0, sourceDefinitionId: 1277, due: 3, paid: 3, meatDamage: null }],
          },
        });
      expect(start).toMatchObject({
        paidCredits: paid,
        sourceDefinitionId: hardware ? 1279 : 1281,
        serverId: fort,
        accessServerId: fort,
        runId: before.stateVersion + 1,
      });
      expect(start.endedRun === true).toBe(die === 3 || archive);
      expect(p.runBecameSuccessful === true).toBe(archive || fort === "hq");
      expect(start.sourceTrashed === true).toBe(hardware);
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
        if (side === "corp") {
          const incomplete = structuredClone(final);
          delete incomplete.publicPayload.resolvedEffects!.find(
            (e) => e.kind === "start_run",
          )!.paidCredits;
          expect(() => title(incomplete)).toThrow(
            "chronicle_activated_run_unbound",
          );
        }

        const name = cardPresentationsById[hardware ? 1279 : 1281]!.title;
        function phrase(
          key: string,
          values: Record<string, string | number> = {},
        ) {
          return normalize(translate("details." + key, values)).replace(
            /\.$/u,
            "",
          );
        }
        const cost = hardware
          ? phrase("runActivationTrashed")
          : phrase("runActivationPaid", { amount: 2 });
        const run = phrase(
          declared !== fort ? "activatedRunDeclared" : "activatedRunStarted",
          {
            server: translate("server." + declared),
          },
        );
        const effect = hardware
          ? phrase("protectedRun", { strength: 2 })
          : mode === "reduction" || locked || archive
            ? phrase("licenseRunReduce", { strength: 1 })
            : phrase("licenseRunBaseZero", {
                ice: phrase(
                  mode === "wall" ? "licenseWalls" : "licenseCodeGates",
                ),
              });
        const parts = [
          name,
          ...(taxed ? [cardPresentationsById[544]!.title] : []),
          cost,
          run,
          ...(loss && scored ? [cardPresentationsById[30]!.title] : []),
          ...(die
            ? [
                phrase(
                  die === 3
                    ? "cyberPsychosisJackOut"
                    : locked
                      ? "groupedCyberPsychosisRedirectProhibited"
                      : die === 1
                        ? "cyberPsychosisRedirect"
                        : "groupedCyberPsychosisContinues",
                  {
                    source: cardPresentationsById[1308]!.title,
                    die,
                    fort: translate("server." + fort),
                  },
                ),
              ]
            : []),
          ...(die === 3 ? [] : [effect]),
          ...(loss && !scored ? [cardPresentationsById[30]!.title] : []),
          ...(mode === "empty"
            ? [
                phrase("runCreditAdvance", {
                  source: cardPresentationsById[1277]!.title,
                  runNumber: 1,
                  granted: 3,
                  due: 3,
                }),
              ]
            : []),
          ...(archive ? [phrase("activatedRunCompleted")] : []),
          ...(scored ? [cardPresentationsById[1106]!.title] : []),
        ];
        const verify = (text: string, expected = parts) => {
          let previous = -1;
          for (const token of expected) {
            expect(text.split(token), text).toHaveLength(2);
            expect(text.indexOf(token), text).toBeGreaterThan(previous);
            previous = text.indexOf(token);
          }
        };
        verify(item);
        const headingTarget = translate("server." + fort);
        expect(item.split(headingTarget), item).toHaveLength(2);
        const otherGroup = formatChronicleEvent(final, side, {
          ...ctx,
          runGroupServerId: "r7",
        });
        expect(normalize(otherGroup.title)).toBe(item);
        if (die === 3) expect(item).not.toContain(effect);
        const followups = withChroniclePresentationForTest(final, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cardPresentationsById, translate);
        expect(followups.map(i => i.cardDefinitionId)).toEqual(mode === "empty" ? [1277] : []);
        if (mode === "empty") {
          expect(followups[0]!.title).toContain(headingTarget);
          expect(item).not.toContain(normalize(followups[0]!.title));
        }
        if (locale === "de")
          verify(
            normalize(
              formatChronicleEvent(final, side, { cardPresentationsById })
                .title,
            ),
          );
        if (side !== "observer") {
          const cues = deriveOpponentActionCues({
            viewerSide: side,
            playerView: getPlayerView(after, side),
            events: [final],
            includeOwnActions: true,
            translate,
            contextByEventId: { [final.eventId]: ctx },
          });
          const cue = cues[0]!;
          if (mode === "empty") expect(cues.slice(1).map(c => c.title)).toEqual([followups[0]!.title]);
          verify(normalize(cue.title));
          expect(cue.title.split(headingTarget), cue.title).toHaveLength(2);
          expect(cue.sound).toBe(
            die === 3 ? "run_stopped" : archive ? "run_success" : "run_start",
          );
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

          expect(text.split(headingTarget), text).toHaveLength(2);
          expect(text).toContain(normalize(translate("group.run", { server: headingTarget })));
          const grouped = [...parts];
          const startIndex = grouped.indexOf(run);
          if (declared === fort)
            grouped[startIndex] = phrase("groupedActivatedRunStarted");
          if (die && die !== 3)
            grouped[startIndex + (loss && scored ? 2 : 1)] = phrase(
              locked
                ? "groupedCyberPsychosisRedirectProhibited"
                : die === 1
                  ? "groupedCyberPsychosisRedirect"
                  : "groupedCyberPsychosisContinues",
              { source: cardPresentationsById[1308]!.title, die },
            );
          if (mode === "empty")
            grouped.unshift(phrase("runCreditRepayment", {
              source: cardPresentationsById[1277]!.title, due: 3, paid: 3,
            }));
          verify(text, grouped);
        }
      }
    }
  },
);
