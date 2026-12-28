import { describe, it, expect } from "vitest";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import {
  getPublicSetView,
  listPublicCardViews,
} from "../../../packages/cards/src/server/index";
const cards = [
  [670, "Millipede", "Tausendfüßler", "maintenance_window_mw-c15"],
  [671, "Helix R-4", "Helix R-4", "maintenance_window_mw-c18"],
  [672, "Calibration Station", "Kalibrierstation", "maintenance_window_mw-c24"],
  [673, "Flanking Run", "Flankenangriff", "maintenance_window_mw-r30"],
] as const;
describe("canonical normal bilingual fort cards", () => {
  it.each(cards)(
    "discovers %s with the exact normal DE/EN face and active printing",
    (id, en, de, printingId) => {
      const spec = authoredCardSpecByDefinitionId(id)!;
      expect(spec.identity.title).toBe(en);
      expect(spec.text.localizations?.de?.title).toBe(de);
      expect(spec.text.rulesText.trim()).not.toBe("");
      expect(spec.text.localizations?.de?.rulesText.trim()).not.toBe("");
      expect(spec.printings).toContainEqual(
        expect.objectContaining({ printingId, setId: "maintenance-window" }),
      );
      expect(spec.publication.status).toBe("active");
      expect(listPublicCardViews().some((c) => c.cardDefinitionId === id)).toBe(
        true,
      );
      expect(Object.isFrozen(spec.engine)).toBe(true);
      expect(getPublicSetView("maintenance-window")).toBeDefined();
    },
  );
});
