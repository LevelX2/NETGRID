import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { presentation } from "../../test-utils/chronicle-run-start";
import { territoryTrash } from "../../../../packages/engine/src/test-fixtures/territory-trash";
import { applyChoices } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

it("shows only the resources actually trashed by Corporate Detective Agency", () => {
  const { played, ordinary } = territoryTrash(1273);
  const none = territoryTrash(1273, 0).played;
  const singleOffer = territoryTrash(1273, 1).played;
  const declined = applyChoices(played, "corp", []);
  const one = applyChoices(played, "corp", ["target_" + ordinary[0]]);
  const both = applyChoices(
    played,
    "corp",
    ordinary.map((id) => "target_" + id),
  );
  const cards = listPublicCardViews();
  for (const locale of ["de", "en", "fr"] as const) {
    for (const side of ["corp", "runner"] as const) {
      const { render, cardPresentationsById: titles } = presentation(
        cards,
        locale,
        side,
      );
      const text = (state: typeof played) =>
        render(getPlayerView(state, side).publicEvents.slice(-1), "full");
      const source = titles[498]!.title;
      for (const stage of [played, singleOffer, none, declined, one, both]) {
        const outcome = text(stage);
        expect(outcome).toContain(source);
        expect(outcome).not.toContain(titles[1273]!.title);
      }
      expect(text(played)).toMatch(/maximal 2|maximum 2/);
      expect(text(singleOffer)).toMatch(/maximal 1|maximum 1/);
      expect(text(none)).toMatch(
        /keine zulässige Ressource|no legal resource targets|Aucune ressource/,
      );
      expect(text(declined)).toMatch(
        /keine Ressource getrasht|No resources were trashed|Aucune ressource n’a été effacée/,
      );
      expect(text(one)).toContain("(1)");
      expect(text(one)).toContain(titles[370]!.title);
      expect(text(one)).not.toContain(titles[391]!.title);
      expect(text(both)).toContain("(2)");
      expect(text(both)).toContain(titles[370]!.title);
      expect(text(both)).toContain(titles[391]!.title);
    }
  }
});
