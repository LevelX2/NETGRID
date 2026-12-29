import { listPublicCardViews } from "@netgrid/cards/server";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const cards = listPublicCardViews();

function bundle() {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "valu-pak-host",
      runnerDeck: {
        ...runner,
        cards: [
          { id: 329, quantity: 1 },
          { id: 287, quantity: 1 },
          { id: 281, quantity: 1 },
          { id: 224, quantity: 1 },
          ...runner.cards,
        ],
      },
      corpDeck: corp,
    }),
  );
  state.runner.credits = 5;
  const pak = moveRunnerCardToGrip(state, 329);
  const installer = moveRunnerCardToGrip(state, 287);
  const host = moveRunnerCardToGrip(state, 281);
  const clown = moveRunnerCardToGrip(state, 224);
  const initial = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "play_event" && a.source === pak,
  );
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === installer,
  );
  state = apply(
    state,
    "runner",
    (a) =>
      a.source === host &&
      a.payload?.runnerInstallPaymentSourceAmounts === "2" &&
      !a.payload.runnerProgramTrashBeforeInstall,
  );
  return { initial, state, host, clown };
}

describe("Valu-Pak program hosting", () => {
  const { initial, state, host, clown } = bundle();
  const after = apply(
    state,
    "runner",
    (a) => a.source === clown && a.payload?.hostOnCardId === host,
  );

  const stopped = apply(
    state,
    "runner",
    (a) => a.type === "stop_restricted_action_sequence",
  );
  const plain = apply(
    state,
    "runner",
    (a) =>
      a.source === clown &&
      !a.payload?.hostOnCardId &&
      !a.payload?.runnerProgramTrashBeforeInstall,
  );

  it("uses one restricted action, pays once and keeps hosted memory off the rig", () => {
    expect(state.runner).toMatchObject({
      credits: 5,
      clicks: 6,
      memoryUsed: 2,
    });
    expect(after.runner).toMatchObject({
      credits: 1,
      clicks: 5,
      memoryUsed: 2,
    });
    expect(after.cardInstances[clown]?.hostedOn).toBe(host);
    expect(plain.runner.credits).toBe(state.runner.credits - 4);
    expect(plain.runner.clicks).toBe(state.runner.clicks - 1);
    expect(plain.cardInstances[clown]?.hostedOn).toBeUndefined();
    expect(plain.runner.memoryUsed).toBeGreaterThan(after.runner.memoryUsed);
    expect(
      plain.runnerTurnFlags?.restrictedActionGrants?.valu_pak_program_install
        ?.remainingActions,
    ).toBe(2);
    expect(
      stopped.runnerTurnFlags?.restrictedActionGrants?.valu_pak_program_install
        ?.remainingActions ?? 0,
    ).toBe(0);
    expect(stopped.runner.grip).toContain(clown);
    expect(
      after.runnerTurnFlags?.restrictedActionGrants?.valu_pak_program_install
        ?.remainingActions,
    ).toBe(2);
    const replay = replayEvents(
      initial,
      after.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  });

  it.each(["de", "en", "fr"] as const)(
    "names the host in both offers and both players' chronicle in %s",
    (locale) => {
      const presentations = Object.fromEntries(
        cards.map((card) => [
          card.cardDefinitionId,
          { title: card.localizations?.[locale]?.title ?? card.title },
        ]),
      );
      const t = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle.details",
      });
      const hostTitle = presentations[281]!.title;
      const native = getPlayerView(state, "runner");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const offers = view.legalActions.filter(
          (a) => a.type === "install_card" && a.payload?.cardId === clown,
        );
        expect(
          offers.some(
            (a) =>
              !a.payload?.hostOnCardId &&
              !a.payload?.runnerProgramTrashBeforeInstall,
          ),
        ).toBe(true);
        const hosted = offers.filter((a) => a.payload?.hostOnCardId === host);
        expect(hosted).toHaveLength(1);
        expect(
          boardCardActionLabel(view, hosted[0]!, presentations, locale),
        ).toContain(hostTitle);
      }
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(after, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          cardDefinitionId: 224,
          hostDefinitionId: 281,
          installCostPaid: 4,
          valuPakInstallActionSpent: true,
          valuPakProgramInstallActionsRemaining: 2,
        });
        const renderEvent = (current: typeof event) =>
          renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[current]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
        const mixed = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(mixed.publicPayload).toMatchObject({
          installCostPaid: 3,
          runnerInstallNormalCreditsPaid: 0,
          runnerInstallHostedCreditsPaid: 2,
          runnerInstallTemporaryCreditsPaid: 1,
          runnerInstallPaymentSourceDefinitionIds: "287",
        });
        expect(mixed.publicPayload.creditChanges).toBeUndefined();
        const payment = accessibleCreditText(renderEvent(mixed));
        for (const fact of [
          t("installCost", { total: 3 }),
          t("paymentTemporary", { amount: 1 }),
          t("paymentHosted", { amount: 2, sources: presentations[287]!.title }),
        ])
          expect(payment.split(fact.replace(/\.$/u, "")), fact).toHaveLength(2);
        const html = renderEvent(event);
        const plainEvent = getPlayerView(plain, side).publicEvents.at(-1)!;
        expect(plainEvent.publicPayload.cardDefinitionId).toBe(224);
        expect(plainEvent.publicPayload.hostDefinitionId).toBeUndefined();
        expect(plainEvent.publicPayload.installCostPaid).toBe(4);
        const plainHtml = renderEvent(plainEvent);
        expect(plainHtml).toContain("Clown");
        expect(plainHtml).not.toContain(hostTitle);
        const stopHtml = renderEvent(
          getPlayerView(stopped, side).publicEvents.at(-1)!,
        );
        expect(stopHtml).toContain("Valu-Pak");
        expect(stopHtml).toContain("3");
        expect(html).toContain(hostTitle);
        expect(html).toContain("Clown");
      }
    },
  );
});
