import {
  createGameAfterSetup,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import { describe, expect, it } from "vitest";
import {
  corpDeck,
  runnerDeck,
  initial,
  installCorp,
  runnerInitial,
} from "../../../../tests/maintenance-window/basic-native-batch/fixture";
import * as exchange from "../../../../tests/maintenance-window/replacement-by-parts-list/fixture";
import { base } from "../../../../tests/maintenance-window/prestage-relay/fixture";
import {
  apply,
  toRunnerTurn,
  putCorpIceOnServer,
  moveRunnerCardToGrip,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { installationHighlights } from "./InstallHighlights";

describe.each(["corp", "runner"] as const)(
  "installation markers in the %s view",
  (side) => {
    const view = (state: ReturnType<typeof initial>) =>
      buildMatchPlayerOffer(getPlayerView(state, side));
    it.each([0, 1])(
      "tracks inserted ICE at position %i without restarting its neighbour",
      (index) => {
        const { state, source } = base();
        putCorpIceOnServer(state, "hq", 89);
        const before = view(state);
        const old = before.servers.find((s) => s.id === "hq")!.ice[0]!;
        const after = view(
          apply(
            state,
            "corp",
            (a) =>
              a.type === "install_card" &&
              a.source === source &&
              a.payload?.serverId === "hq" &&
              a.payload.iceInstallIndex === index,
          ),
        );
        const cards = after.servers.find((s) => s.id === "hq")!.ice;
        const marks = installationHighlights(
          before,
          after,
          new Map([[old.instanceId, 20]]),
          300,
        );
        expect(marks.get(cards[index]!.instanceId)).toBe(300);
        expect(marks.get(cards[1 - index]!.instanceId)).toBe(20);
        if (side === "runner") {
          expect(cards.every((c) => !c.known)).toBe(true);
          expect(marks.has(source)).toBe(false);
        }
      },
    );

    it("marks the actual root on creation and replacement, and resets on undo", () => {
      const state = initial();
      const before = view(state);
      const installed = installCorp(state, 594, "new_remote");
      const first = view(installed);
      const remote = first.servers.find(
        (s) => s.root.length && s.id !== "archives",
      )!;
      const marks = installationHighlights(before, first, new Map(), 10);
      expect([...marks]).toEqual([[remote.root[0]!.instanceId, 10]]);
      const replaced = view(installCorp(installed, 588, remote.id));
      const card = replaced.servers.find((s) => s.id === remote.id)!.root[0]!;
      const next = installationHighlights(first, replaced, marks, 100);
      expect([...next]).toEqual([[card.instanceId, 100]]);
      expect(installationHighlights(replaced, first, next, 200).size).toBe(0);
      expect(installationHighlights(first, first, marks, 300)).toBe(marks);
      expect(
        installationHighlights(
          first,
          {
            ...replaced,
            publicEvents: replaced.publicEvents.map((e) => ({
              ...e,
              historyRevision: 1,
            })),
          },
          marks,
          400,
        ).size,
      ).toBe(0);
    });

    it("marks a replacement upgrade only once the new card has been installed", () => {
      const f = exchange.fixture();
      const open = exchange.apply(
        f.state,
        exchange.operation(f.state, f.source, f.predecessor),
      );
      const search = view(open);
      expect(
        installationHighlights(view(f.state), search, new Map(), 10).size,
      ).toBe(0);
      const done = view(exchange.choose(open, f.targets[0]));
      const card = done.servers.find((s) => s.id === f.server)!.root[0]!;
      expect([...installationHighlights(search, done, new Map(), 20)]).toEqual([
        [card.instanceId, 20],
      ]);
    });

    it("marks newly installed hardware without exposing cards still in hand", () => {
      const state = toRunnerTurn(
        createGameAfterSetup({
          seed: "mark-corolla",
          corpDeck,
          runnerDeck: {
            ...runnerDeck,
            cards: [...runnerDeck.cards, { id: 336, quantity: 1 }],
          },
        }),
      );
      const chip = moveRunnerCardToGrip(state, 336);
      const before = view(state);
      const after = view(
        apply(
          state,
          "runner",
          (a) => a.type === "install_card" && a.source === chip,
        ),
      );
      const rig = side === "runner" ? after.own.rig : after.opponent.rig;
      expect([...installationHighlights(before, after, new Map(), 20)]).toEqual(
        [[rig![0]!.instanceId, 20]],
      );
    });

    it("marks Rig additions independently and ignores credit changes", () => {
      const state = runnerInitial(false);
      const before = view(state);
      const program = moveRunnerCardToGrip(state, 597);
      const installed = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === program,
      );
      const first = view(installed);
      const resource = moveRunnerCardToGrip(installed, 647);
      const more = apply(
        installed,
        "runner",
        (a) => a.type === "install_card" && a.source === resource,
      );
      const second = view(more);
      const marks = installationHighlights(before, first, new Map(), 100);
      expect(marks.size).toBe(1);
      const both = installationHighlights(first, second, marks, 500);
      expect([...both.values()].sort()).toEqual([100, 500]);
      const credit = view(
        apply(more, "runner", (a) => a.type === "gain_credit"),
      );
      expect(installationHighlights(second, credit, both, 700)).toEqual(both);
      expect(installationHighlights(second, credit, new Map(), 700).size).toBe(
        0,
      );
    });
  },
);
