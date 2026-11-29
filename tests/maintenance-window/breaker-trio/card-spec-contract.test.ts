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
    hash: "f488c64715cf37bf73930f2ab620f5b42a3c9a4324bf15a44146ef5bf383a4ff",
    revision: "f0d64a16-8f9d-4e05-9815-d13d2a2388b5",
    de: {
      title: "Tiefenbohrer",
      subtitle: null,
      rulesText:
        "Während einer Begegnung mit einem Wall-ICE hat Tiefenbohrer +1 Stärke für jedes andere ICE, das auf demselben Datenfort außerhalb des angetroffenen ICE installiert ist.\n\n1 Credit: Brich eine Wall-Subroutine.\n\n2 Credits: +3 Stärke für die aktuelle Begegnung.",
    },
    en: {
      title: "Deep Bore",
      subtitle: null,
      rulesText:
        "During an encounter with a wall, Deep Bore has +1 strength for each other piece of ice installed outside the encountered ice on the same data fort.\n\n1 credit: Break a wall subroutine.\n\n2 credits: +3 strength for the current encounter.",
    },
  },
  {
    id: 665,
    artifact: "card:mw-r06",
    hash: "80c775550ef9bf5732f8c0d630cd742bcb73328617b8a06d2de3a30dc9b7766a",
    revision: "258ee66d-06af-4711-8bea-d753168f7268",
    de: {
      title: "Generalschlüssel",
      subtitle: null,
      rulesText:
        "2 Credits: Brich eine oder mehrere Code-Gate-Subroutinen desselben ICE.\n\n3 Credits: +3 Stärke für die aktuelle Begegnung.",
    },
    en: {
      title: "Master Key",
      subtitle: null,
      rulesText:
        "2 credits: Break one or more code gate subroutines on a single piece of ice.\n\n3 credits: +3 strength for the current encounter.",
    },
  },
  {
    id: 666,
    artifact: "card:mw-r07",
    hash: "18cd4c53c9bc2a9aa5b20eec9f77997c424802a197c8feee1791f68138e848bd",
    revision: "5be9ed70-7f38-483d-bdfd-a861c15c8aa9",
    de: {
      title: "Bruchlinie",
      subtitle: null,
      rulesText:
        "Trashe Bruchlinie: Das ICE, dem du gerade begegnest, erhält bis zum Ende dieser Begegnung −3 Stärke.",
    },
    en: {
      title: "Faultline",
      subtitle: null,
      rulesText:
        "Trash Faultline: The ice you are currently encountering gets −3 strength until the end of this encounter.",
    },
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
      expect(spec.identity.title).toBe(source.en.title);
      expect(spec.text.rulesText).toBe(source.en.rulesText);
      expect(spec.text.localizations.de.title).toBe(source.de.title);
      expect(spec.text.localizations.de.rulesText).toBe(source.de.rulesText);
      expect(spec.rules.references).toContainEqual({
        source: "project_ruling",
        reference: `studio:${source.artifact}:${source.hash}`,
      });
      expect(spec.rules.references).toContainEqual({
        source: "project_ruling",
        reference: `studio-revision:${source.revision}`,
      });
      expect(spec.printings[0]!.setId).toBe("maintenance-window");
      expect(spec.publication.status).toBe("active");
      expect(getPublicCardView(spec.identity.cardDefinitionId)).toBeDefined();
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
