import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
  applyChoices,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { rebuildNetFixture } from "../../../../packages/engine/src/test-fixtures/mw-rebuild-net-fixture";
import de from "../../messages/de.json";
import { BoardLayoutContext } from "./BoardLayout";
import { CorpSparePartBoard } from "./spare-part-board.fixture";
import { boardIceLayout } from "./ice-redistribution";
import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";

it.each([false, true])(
  "moves cards from the waiting row to the correct fort and slot, columns=%s",
  (columns) => {
    const f = rebuildNetFixture();
    const played = apply(
      f.state,
      "corp",
      (a) => a.type === "play_operation" && a.source === f.source,
    );
    const choice = played.pendingChoice!;
    let state = applyChoices(
      played,
      "corp",
      [f.tribunal, f.mobius].map(
        (id) => choice.options.find((o) => o.value === id)!.id,
      ),
    );
    for (const step of [0, 1, 2]) {
      for (const side of ["corp", "runner"] as const) {
        const native = getPlayerView(state, side);
        for (const view of [native, buildMatchPlayerOffer(native)]) {
          const layout = boardIceLayout(view);
          expect(layout.waiting).toHaveLength(2 - step);
          expect(layout.servers.find((s) => s.id === "hq")!.ice).toEqual([]);
          const rdIce = layout.servers.find((server) => server.id === "rd")!.ice;
          expect(rdIce).toHaveLength(step);
          if (step > 0) {
            const reference = side === "corp" ? f.tribunal : publicInstallationOf(state, f.tribunal);
            expect(rdIce.at(-1)?.instanceId).toBe(reference);
            if (side === "runner") expect(reference).not.toBe(f.tribunal);
          }
          if (side === "corp" && step === 2) expect(rdIce[0]?.instanceId).toBe(f.mobius);
          if (view.iceRedistribution) {
            expect(layout.waiting.map(card => card.instanceId)).toEqual(view.iceRedistribution.waiting);
            const ids = view.iceRedistribution.forts.find(fort => fort.serverId === "rd")!.ice;
            expect(rdIce.map(card => card.instanceId)).toEqual(ids);
          }
          const html = renderToStaticMarkup(
            <IntlProvider locale="de" messages={de} timeZone="UTC">
              <BoardLayoutContext.Provider
                value={{
                  columns,
                  phone: false,
                  preferColumns: columns,
                  handInfo: false,
                }}
              >
                <CorpSparePartBoard view={view} />
              </BoardLayoutContext.Provider>
            </IntlProvider>,
          );
          expect(html.includes("Noch zu platzierende ICE")).toBe(step < 2);
          const rd = html
            .split('data-server-id="rd"')[1]!
            .split("</article>")[0]!;
          expect(rd.match(/class="iceCardSlot /g) ?? []).toHaveLength(step);
          expect(rd.includes("Tribunal")).toBe(step > 0);
          expect(rd.includes("Möbius")).toBe(side === "corp" && step === 2);
          if (side === "runner") {
            expect(html).not.toContain("Möbius");
            expect(html).not.toContain(f.mobius);
          }
          if (step === 2) {
            const inner =
              side === "corp" ? "Möbius" : 'data-testid="hidden-card"';
            expect(rd).toContain(inner);
            expect(rd.indexOf(inner)).toBeLessThan(rd.indexOf("Tribunal"));
          }
        }
      }
      if (step < 2) {
        const target = state.pendingChoice!.options.find(
          (o) =>
            o.metadata?.targetServerId === "rd" &&
            o.metadata.targetIcePosition === 0,
        )!;
        state = applyChoice(state, "corp", target.id);
      }
    }
  },
);
