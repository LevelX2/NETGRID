import { describe, it, expect } from "vitest";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import {
  getPublicSetView,
  listPublicCardViews,
} from "../../../packages/cards/src/server/index";
const cards = [
  [670, "Millipede", "Tausendfüßler"],
  [671, "Priority Relay", "Vorrangrelais"],
  [672, "Calibration Station", "Kalibrierstation"],
  [673, "Flanking Run", "Flankenangriff"],
] as const;
describe("canonical normal bilingual fort cards", () => {
  it.each(cards)(
    "discovers %s with the exact normal DE/EN face and active printing",
    (id, en, de) => {
      const spec = authoredCardSpecByDefinitionId(id)!;
      expect(spec.identity.title).toBe(en);
      expect(spec.text.localizations?.de?.title).toBe(de);
      expect(spec.text.rulesText.trim()).not.toBe("");
      expect(spec.text.localizations?.de?.rulesText.trim()).not.toBe("");
      expect(spec.printings[0]!.setId).toBe("maintenance-window");
      expect(spec.publication.status).toBe("active");
      expect(listPublicCardViews().some((c) => c.cardDefinitionId === id)).toBe(
        true,
      );
      expect(Object.isFrozen(spec.engine)).toBe(true);
      expect(getPublicSetView("maintenance-window")).toBeDefined();
    },
  );
});
