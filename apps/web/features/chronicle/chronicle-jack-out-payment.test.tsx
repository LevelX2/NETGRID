import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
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
import { apply } from "../../../../tests/maintenance-window/front-money/fixture";
import {
  shanghai,
  shanghaiRoll,
  enterShanghai,
  reachShanghaiPass,
} from "../../../../tests/cards/shanghai-loop/fixture";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import { removeFromAllZones } from "../../../../packages/engine/src/game/state/zone-mutation";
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
  "pool",
  "mixed",
  "bank",
  "free",
  "openReserve",
  "hiddenReserve",
] as const)("shows actual jack-out payments (%s)", (mode) => {
  const { state } = shanghaiRoll(mode === "free" ? 2 : 1);
  const before = reachShanghaiPass(enterShanghai(state), 2);
  // Some cases add a controlled payment source after the native passage.
  // Replay both sections from their respective, exact starting state.
  const approach = before.eventLog.slice(state.eventLog.length);
  const firstReplay = replayEvents(state, approach);
  expect(firstReplay.ok).toBe(true);
  expect(firstReplay.actualFinalStateHash).toBe(hashState(before));
  const bankId = "bank";
  if (mode === "bank") {
    addRunnerHandCard(before, bankId, 191);
    removeFromAllZones(before, bankId);
    before.runner.rig.resources.push(bankId);
    Object.assign(before.cardInstances[bankId]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "rig" },
    });
    before.runner.credits = 1;
  }
  // Controlled state: no unrestricted recurring source is currently printed
  // for this use. The actual payment is made by the native jack-out action.
  const reserve = mode === "openReserve" || mode === "hiddenReserve";
  if (reserve) {
    addRunnerHandCard(before, bankId, 398);
    removeFromAllZones(before, bankId);
    before.runner.rig.resources.push(bankId);
    Object.assign(before.cardInstances[bankId]!, {
      faceup: mode === "openReserve",
      rezzed: mode === "openReserve",
      zone: { side: "runner", zone: "rig" },
      counters: { recurring_credit: 2 },
    });
  }
  // Controlled combination after Shanghai's actual pass.
  if (mode === "mixed") {
    before.run!.badPublicityCredits = 1;
    before.run!.runnerRunTemporaryCredits = {
      sourceDefinitionId: 98,
      remaining: 2,
      returnUnusedAtRunEnd: true,
    };
  }
  const leave = (state: GameState) =>
    getLegalActions(state, "runner").find((a) => a.type === "jack_out")!;
  const first = apply(before, leave(before));
  const supported =
    mode === "bank"
      ? apply(
          first,
          getLegalActions(first, "runner").find((a) => a.source === bankId)!,
        )
      : first;
  const after = mode === "bank" ? apply(supported, leave(supported)) : first;

  expect(after.run).toBeUndefined();
  const pool = mode === "free" ? 0 : mode === "mixed" ? 1 : reserve ? 2 : 4;
  expect(after.runner.credits).toBe(
    (mode === "bank" ? supported : before).runner.credits - pool,
  );
  if (reserve)
    expect(after.cardInstances[bankId]!.counters?.recurring_credit ?? 0).toBe(
      0,
    );
  if (mode === "bank") {
    expect(first.run!.runId).toBe(before.run!.runId);
    expect(first.runner.credits).toBe(1);
    expect(supported.runner.credits).toBe(4);
  }
  const steps = after.eventLog.slice(before.eventLog.length);
  const replay = replayEvents(before, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  for (const side of ["corp", "runner", "observer"] as const) {
    const read = (current: GameState, count: number) =>
      side === "observer"
        ? current.eventLog
            .slice(-count)
            .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(current, side).publicEvents.slice(-count);
    const wholeRun = read(after, approach.length + steps.length);
    expect(wholeRun[0]!.publicPayload.actionType).toBe("start_run");
    expect([
      ...read(firstReplay.state, approach.length),
      ...read(replay.state, steps.length),
    ]).toEqual(wholeRun);
    const events = wholeRun.slice(-steps.length);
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
      const ids = wholeRun.flatMap(publicChronicleCardDefinitionIds);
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

      const p = final.publicPayload;
      const server = translate("server.remote") + " 1";
      const noAccess = normalize(
        translate("details.jackOutNoAccess", { server }),
      );
      expect(item).toContain(server);
      expect(
        normalize(formatChronicleEvent(final, side, ctx).description!),
      ).toContain(noAccess);
      expect(item).toMatch(
        mode === "free"
          ? /vor dem Zugriff|before access|avant l’accès/u
          : /vor ICE 2|before ICE 2|avant la GLACE 2/u,
      );
      expect(
        withChroniclePresentationForTest(final, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cardPresentationsById, translate),
      ).toEqual([]);
      if (locale === "de")
        expect(
          normalize(
            formatChronicleEvent(final, side, { cardPresentationsById })
              .title,
          ),
        ).toEqual(item);
      if (mode === "free") expect(p.runCreditPayments).toBeUndefined();
      else {
        expect(p.runCreditPayments).toEqual([
          {
            purpose: "jackOut",
            runId: before.run!.runId,
            amount: 4,
            poolCredits: pool,
            temporaryCredits: mode === "mixed" ? 2 : 0,
            badPublicityCredits: mode === "mixed" ? 1 : 0,
            hiddenHostedCredits: mode === "hiddenReserve" ? 2 : 0,
            reserves:
              mode === "openReserve"
                ? [
                    {
                      sourceDefinitionId: 398,
                      amount: 2,
                      counterType: "recurring_credit",
                      remaining: 0,
                    },
                  ]
                : [],
          },
        ]);
        if (side === "corp" && locale === "de") {
          const broken = structuredClone(final);
          broken.publicPayload.runCreditPayments![0]!.poolCredits++;
          expect(() => title(broken)).toThrow(
            "chronicle_run_payment_sum_invalid",
          );
          delete broken.publicPayload.runCreditPayments;
          expect(() => title(broken)).toThrow(
            "chronicle_jack_out_payment_unbound",
          );
        }
      }
      const marked = (key: string, args: Record<string, string | number>) =>
        normalize(translate("event." + key, args)).replace(/\.$/u, "");
      const tokens =
        mode === "free"
          ? []
          : pool === 4
            ? [marked("breakerPaymentPoolOnly", { amount: 4 })]
            : [
                marked("breakerPaymentPool", { amount: pool }),
                ...(mode === "mixed"
                  ? [
                      marked("breakerPaymentTemporary", { amount: 2 }),
                      marked("breakerPaymentBadPublicity", { amount: 1 }),
                    ]
                  : mode === "openReserve"
                    ? [
                        cardPresentationsById[398]!.title,
                        marked("breakerRecurringLeft", { remaining: 0 }),
                      ]
                    : [marked("breakerPaymentHidden", { amount: 2 })]),
              ];
      for (const token of tokens)
        expect(item.split(token), item).toHaveLength(2);
      if (mode === "hiddenReserve")
        expect(publicChronicleCardDefinitionIds(final)).not.toContain(398);
      const render = (
        window: PublicGameEvent[],
        detailMode: "simple" | "medium" | "full",
      ) =>
        normalize(
          accessibleCreditText(
            renderToStaticMarkup(
              <IntlProvider
                messages={messages[locale]}
                locale={locale}
                timeZone="UTC"
                onError={(e) => {
                  throw e;
                }}
              >
                <ChroniclePanel
                  events={window}
                  side={side}
                  cardPresentationsById={cardPresentationsById}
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
      const pendingText = marked("jackOutFunding", {
        subject: translate("side.runner"),
        server,
        amount: 4,
      })
        .split(": ")
        .slice(-1)[0]!;
      if (mode === "bank") {
        expect(pending!.publicPayload.runCreditPayments).toBeUndefined();
        expect(p.runnerCostPenaltySupportWindowId).toEqual(
          pending!.publicPayload.runnerCostPenaltySupportWindowId,
        );
        expect(title(pending!)).toContain(pendingText);
        if (side !== "observer") {
          const cue = deriveOpponentActionCues({
            viewerSide: side,
            playerView: getPlayerView(first, side),
            events: [pending!],
            includeOwnActions: true,
            translate,
            contextByEventId: { [pending!.eventId]: ctx },
          })[0]!;
          expect(normalize(cue.title)).toContain(pendingText);
          expect(cue.sound).not.toBe("jack_out");
        }
        expect(render([pending!, final], "simple")).toContain(pendingText);
        const mismatch = structuredClone(final);
        mismatch.publicPayload.runnerCostPenaltySupportWindowId =
          p.runnerCostPenaltySupportWindowId! + 1;
        expect(render([...events.slice(0, -1), mismatch], "simple")).toContain(
          pendingText,
        );
      }
      const source = cardPresentationsById[shanghai]!.title;
      const loop = normalize(
        mode === "free"
          ? translate("details.groupedLoopMiss", { source, die: 2 })
          : translate("details.groupedLoopReturn", { source, die: 1, credits: 4 }),
      );
      for (const detail of ["simple", "medium", "full"] as const) {
        const displayed = render(events, detail);
        expect(displayed).toContain(server);
        const grouped = render(wholeRun, detail);
        expect(grouped).toContain(translate("group.run", { server }));
        expect(grouped.split(server), grouped).toHaveLength(2);
        expect(grouped.split(loop), grouped).toHaveLength(2);
        if (detail !== "simple") {
          expect(grouped).toContain(translate("details.groupedJackOutNoAccess"));
          expect(displayed).toContain(noAccess);
        }
        expect(grouped).toMatch(
          mode === "free"
            ? /vor dem Zugriff|before access|avant l’accès/u
            : /vor ICE 2|before ICE 2|avant la GLACE 2/u,
        );
        if (mode === "bank") {
          const open = render(wholeRun.slice(0, -2), detail);
          expect(open.split(server), open).toHaveLength(2);
          expect(open).toMatch(/stehen noch 4 Credits aus|4 credits.*pending|4 crédits.*reste à effectuer/u);
          expect(grouped).not.toMatch(/stehen noch 4 Credits aus|4 credits.*pending|4 crédits.*reste à effectuer/u);
        }
        for (const token of tokens)
          expect(grouped.split(token), grouped).toHaveLength(2);
        for (const token of tokens)
          expect(displayed.split(token), displayed).toHaveLength(2);
        if (mode === "bank") {
          expect(displayed).not.toContain(pendingText);
          expect(displayed).toContain(cardPresentationsById[191]!.title);
          expect(render(events.slice(0, 1), detail)).toContain(pendingText);
        }
      }
    }
  }
});
