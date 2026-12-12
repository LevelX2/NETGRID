import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../card-implementations/registry";
import type { CardIceStrengthModifierImplementation } from "./definition-types";
import { iceStrengthModifierBonusFor } from "./ice-strength-modifiers";
import {
  BACKSTOP,
  main,
  ice,
  root,
} from "../../../../tests/maintenance-window/backstop/fixture";

afterEach(() => vi.restoreAllMocks());

it("combines position independently with fort scope, subtype, encounter binding, sign and amount at the common owner", () => {
  const s = main("position-parameter-union");
  const ids = [
    ice(s, 491, "hq", "inner"),
    ice(s, 590, "hq", "outer"),
    ice(s, 491, "rd", "only"),
  ];
  root(s, BACKSTOP, "hq", "support");
  const original = registry.cardImplementationForDefinitionId;
  let modifier: CardIceStrengthModifierImplementation;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) =>
      id === BACKSTOP
        ? { cardDefinitionId: id, modifiers: [modifier] }
        : original(id),
  );
  for (const position of ["innermost", "outermost", "only"] as const)
    for (const sameServerAsSource of [true, false])
      for (const subtype of [undefined, "wall"])
        for (const encounteredOnly of [false, true])
          for (const operation of ["increase", "reduce"] as const) {
            modifier = {
              kind: "ice_strength",
              operation,
              amount: 3,
              activeWhile: "rezzed",
              sourceZone: "corp_root",
              visibility: "public",
              appliesTo: {
                side: "corp",
                cardType: "ice",
                position,
                sameServerAsSource,
                ...(subtype ? { subtype } : {}),
                encounteredOnly,
              },
            };
            const candidates =
              position === "innermost"
                ? [ids[0], ids[2]]
                : position === "outermost"
                  ? [ids[1], ids[2]]
                  : [ids[2]];
            for (const id of ids) {
              const matches =
                candidates.includes(id) &&
                (!sameServerAsSource || id !== ids[2]) &&
                (!subtype || id !== ids[1]) &&
                (!encounteredOnly || id === ids[0]);
              expect(iceStrengthModifierBonusFor(s, id!, ids[0])).toBe(
                matches ? (operation === "increase" ? 3 : -3) : 0,
              );
            }
          }
});

it("binds self-only innermost support to its installed source, even with a same-fort restriction", () => {
  const s = main("position-self-source");
  const inner = ice(s, 491, "hq", "self");
  const outer = ice(s, 491, "hq", "other");
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) =>
      id === 491
        ? {
            cardDefinitionId: id,
            modifiers: [
              {
                kind: "ice_strength",
                operation: "increase",
                amount: 3,
                activeWhile: "rezzed",
                sourceZone: "corp_installed",
                visibility: "public",
                appliesTo: {
                  side: "corp",
                  cardType: "ice",
                  sourceCardOnly: true,
                  sameServerAsSource: true,
                  position: "innermost",
                },
              },
            ],
          }
        : original(id),
  );
  expect(iceStrengthModifierBonusFor(s, inner)).toBe(3);
  expect(iceStrengthModifierBonusFor(s, outer)).toBe(0);
});
