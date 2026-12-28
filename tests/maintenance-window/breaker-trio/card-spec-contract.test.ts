import { describe, it, expect } from "vitest";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { cardSpec as deep } from "../../../packages/cards/src/specs/maintenance-window/mw_r05_deep-bore.card-spec";
import { cardSpec as master } from "../../../packages/cards/src/specs/maintenance-window/mw_r06_master-key.card-spec";
import { cardSpec as fault } from "../../../packages/cards/src/specs/maintenance-window/mw_r07_faultline.card-spec";

const canonical = [
  {
    id: 664,
    artifact: "card:mw-r05",
    printingId: "maintenance_window_mw-r05",
    hash: "f488c64715cf37bf73930f2ab620f5b42a3c9a4324bf15a44146ef5bf383a4ff",
    revision: "f0d64a16-8f9d-4e05-9815-d13d2a2388b5",
    de: "Tiefenbohrer",
    en: "Deep Bore",
  },
  {
    id: 665,
    artifact: "card:mw-r06",
    printingId: "maintenance_window_mw-r06",
    hash: "80c775550ef9bf5732f8c0d630cd742bcb73328617b8a06d2de3a30dc9b7766a",
    revision: "258ee66d-06af-4711-8bea-d753168f7268",
    de: "Generalschlüssel",
    en: "Master Key",
  },
  {
    id: 666,
    artifact: "card:mw-r07",
    printingId: "maintenance_window_mw-r07",
    hash: "18cd4c53c9bc2a9aa5b20eec9f77997c424802a197c8feee1791f68138e848bd",
    revision: "5be9ed70-7f38-483d-bdfd-a861c15c8aa9",
    de: "Bruchlinie",
    en: "Faultline",
  },
];
describe("canonical ordinary breaker trio", () => {
  it.each([deep, master, fault])(
    "accepts the active normal specification $identity.title",
    (spec) => {
      expect(() => assertCardSpecContract(spec)).not.toThrow();
      const source = canonical.find(
        (c) => c.id === spec.identity.cardDefinitionId,
      )!;
      expect(spec.identity.title).toBe(source.en);
      expect(spec.text.localizations.de.title).toBe(source.de);
      expect(spec.rules.references).toContainEqual({
        source: "project_ruling",
        reference: `studio:${source.artifact}:${source.hash}`,
      });
      expect(spec.rules.references).toContainEqual({
        source: "project_ruling",
        reference: `studio-revision:${source.revision}`,
      });
      expect(spec.printings).toContainEqual(
        expect.objectContaining({
          printingId: source.printingId,
          setId: "maintenance-window",
        }),
      );
      expect(spec.publication.status).toBe("active");
      const view = getPublicCardView(spec.identity.cardDefinitionId)!;
      expect(view.rulesText).toBe(spec.text.rulesText);
      expect(view.localizations?.de.rulesText).toBe(
        spec.text.localizations.de.rulesText,
      );
    },
  );
  it.each([0, 0.5, NaN])(
    "rejects a noninteger or zero current strength effect: %s",
    (amount) => {
      const spec = structuredClone(fault) as any;
      spec.engine.abilities[0].effects[0].amount = amount;
      expect(() => assertCardSpecContract(spec)).toThrow();
    },
  );
});
