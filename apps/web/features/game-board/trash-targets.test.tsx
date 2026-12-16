import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import {
  handDiscardFixture,
  activateHandDiscard,
} from "../../../../packages/engine/src/test-fixtures/hand-discard-fixture";
import { underworldFixture } from "../../../../tests/cards/underworld-resources/fixture";
import { putCorpIceOnServer } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fieldCardChoiceOptionsForCard,
  shouldUseFieldCardChoice,
} from "../../app/action-board-ui";
import {
  boardTrashActionProps,
  isTrashChoice,
  resourceTrashOption,
} from "../../app/action-board/trash-targets";
import { ActiveHandCards } from "./ActiveHandCards";
import de from "../../messages/de.json";
import type { PlayerView } from "../../lib/presented-player-view";

const noop = () => {};
it("binds unrezzed ICE only by public fort and position, including numbered offers", () => {
  const { state } = handDiscardFixture();
  putCorpIceOnServer(state, "hq", 449);
  const target = putCorpIceOnServer(state, "hq", 442);
  putCorpIceOnServer(state, "rd", 444);
  state.pendingChoice = {
    choiceId: "ice-trash",
    side: "runner",
    source: "card_implementation.trash_unrezzed_ice:source:1",
    kind: "select_cards",
    prompt: "ICE",
    visibility: "public",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion,
    options: [
      {
        id: "ice_1",
        label: "HQ ICE 2",
        publicLabel: "HQ ICE 2",
        value: target,
        metadata: { targetServerId: "hq", targetIcePosition: 1 },
      },
    ],
  };
  const native = getPlayerView(state, "runner");
  for (const view of [native, buildMatchPlayerOffer(native)]) {
    const choice = view.pendingChoice!;
    expect(choice.options[0]?.value).toBeUndefined();
    expect(isTrashChoice(choice)).toBe(true);
    const hq = view.servers.find((s) => s.id === "hq")!;
    expect(hq.ice[1]?.known).toBe(false);
    expect(
      view.servers
        .flatMap((s) => s.ice)
        .filter(
          (card) => fieldCardChoiceOptionsForCard(choice, view, card).length,
        ),
    ).toEqual([hq.ice[1]]);
    expect(
      shouldUseFieldCardChoice(
        {
          ...choice,
          options: [{ id: "ice_1", label: "HQ ICE 2" }],
        },
        view,
      ),
    ).toBe(false);
  }
});
it("shows trash buttons on the actual selectable grip cards for Nuri Fenn", () => {
  const f = handDiscardFixture();
  const native = getPlayerView(
    activateHandDiscard(f.state, f.sourceId),
    "runner",
  );
  for (const view of [native, buildMatchPlayerOffer(native)]) {
    const choice = view.pendingChoice!;
    expect(isTrashChoice(choice)).toBe(true);
    expect(shouldUseFieldCardChoice(choice, view)).toBe(true);
    const html = renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="UTC">
        <ActiveHandCards
          view={view}
          actionDisabled={false}
          selectedActionContext={null}
          selectedDiscardOptionIdSet={new Set()}
          handCardsStyle={{}}
          cardDisplayMode="text-card"
          cardActionsFor={() => []}
          enrichCard={(card) => card}
          discardOptionForCard={() => null}
          toggleDiscardOption={noop}
          fieldChoiceCardProps={(card) => {
            const options = fieldCardChoiceOptionsForCard(choice, view, card);
            expect(options.map((o) => o.value)).toEqual([card.instanceId]);
            return {
              choiceShortcut: {
                icon: "trash",
                selected: false,
                disabled: false,
                label: "Trashen",
                selectedLabel: "Abwählen",
                onToggle: noop,
              },
            };
          }}
          onAction={noop}
          onFocus={noop}
          onActionContextSelect={noop}
        />
      </IntlProvider>,
    );
    expect(html.match(/class="cardDiscardShortcut"/g)).toHaveLength(
      choice.options.length,
    );
    expect(html).toContain('aria-label="Trashen"');
  }
});

it("keeps the pawnshop pass separate and excludes protection and keep choices", () => {
  const choice: NonNullable<PlayerView["pendingChoice"]> = {
    choiceId: 7,
    side: "runner",
    source: "runner.installed_resource_trash_for_credits:x:2:1",
    kind: "select_option",
    presentationKey: "resource_trash_for_credits",
    prompt: "?",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: 1,
    visibility: "public",
    options: [
      { id: 1, label: "Nein" },
      { id: 2, label: "A", value: "a" },
      { id: 3, label: "B", value: "b", selectable: false },
    ],
  };
  expect(resourceTrashOption(choice, "a")?.id).toBe(2);
  expect(resourceTrashOption(choice, "b")).toBeUndefined();
  expect(resourceTrashOption(choice, "x")).toBeUndefined();
  for (const presentationKey of [
    "unique_cleanup",
    "trash_prevention_targets",
    "rez_or_trash_ice",
  ] as const)
    expect(isTrashChoice({ ...choice, presentationKey })).toBe(false);
});

it("uses the current public resource slot and never offers a second payment implicitly", () => {
  const f = underworldFixture();
  f.state.runner.tags = 1;
  const view = buildMatchPlayerOffer(getPlayerView(f.state, "corp"));
  const action = view.legalActions.find(
    (a) => a.type === "trash_resource" && a.payload?.hiddenRunnerResource,
  )!;
  const slot = String(action.payload?.cardId);
  expect(slot).not.toBe(f.hidden);
  expect(boardTrashActionProps(view, null, slot).trashAction).toBe(action);
  expect(
    boardTrashActionProps(
      { ...view, legalActions: [action, action] },
      null,
      slot,
    ),
  ).toEqual({});
});
