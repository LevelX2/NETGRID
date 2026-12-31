import { expect, it } from "vitest";
import type { CardInstance, CardInstanceId } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { mustInstance as damageReader } from "../damage/damage-runtime-context";
import { agendaPointsForScoredCard } from "../win-conditions";
import { createGame } from "../../index";
import { mustInstanceFromRecord } from "./card-instance-reader";
import { printedDefinitionFor } from "./printed-card-definition";
import {
  mustInstance as ownReader,
  resolvedDefinitionFor,
} from "./card-server-lookup";

const id = "reader_test";
const instance = { instanceId: id, definitionId: 152 } as CardInstance;
const own = { [id]: instance };
const nullPrototype = Object.assign(Object.create(null), own) as Record<
  CardInstanceId,
  CardInstance
>;
const inherited = Object.create(own) as Record<CardInstanceId, CardInstance>;

it("retains direct record identity, including inherited entries, independently of the strict reader", () => {
  expect(damageReader).toBe(mustInstanceFromRecord);
  for (const source of [own, nullPrototype, inherited]) {
    expect(mustInstanceFromRecord(source, id)).toBe(instance);
    expect(printedDefinitionFor({ cardInstances: source }, id)).toBe(
      CARD_DEFINITIONS_BY_ID[152],
    );
  }
  expect(ownReader(own, id)).toBe(instance);
  expect(ownReader(nullPrototype, id)).toBe(instance);
  expect(() => ownReader(inherited, id)).toThrow(`CardInstance fehlt: ${id}`);
});

it("retains missing-instance diagnostics before unknown-definition diagnostics", () => {
  for (const source of [{}, { [id]: undefined }] as Record<
    CardInstanceId,
    CardInstance
  >[]) {
    expect(() => mustInstanceFromRecord(source, id)).toThrow(
      `CardInstance fehlt: ${id}`,
    );
    expect(() => printedDefinitionFor({ cardInstances: source }, id)).toThrow(
      `CardInstance fehlt: ${id}`,
    );
  }
  const invalid = { ...instance, definitionId: 358042617 };
  expect(() =>
    printedDefinitionFor({ cardInstances: { [id]: invalid } }, id),
  ).toThrow("Unbekannte Karte: 358042617");
});

it.each([152, 157])(
  "keeps printed definition %i distinct from revised Unique resolution",
  (definitionId) => {
    const base = createGame({
      matchId: "printed-reader",
      seed: "printed-reader",
      setupMode: "completed",
    });
    const state = {
      ...base,
      cardInstances: { [id]: { ...instance, definitionId } },
      rulesFormatId: "revised_constructed" as const,
    };
    const printed = printedDefinitionFor(state, id);
    expect(printed).toBe(CARD_DEFINITIONS_BY_ID[definitionId]);
    expect(printed.subtypes?.includes("unique")).toBe(false);
    expect(resolvedDefinitionFor(state, id).subtypes?.includes("unique")).toBe(
      true,
    );
  },
);

it("reads printed agenda points using only the instance record", () => {
  const base = createGame({
    matchId: "printed-score",
    seed: "printed-score",
    setupMode: "completed",
  });
  const agenda = Object.values(base.cardInstances).find(
    (card) => CARD_DEFINITIONS_BY_ID[card.definitionId]?.type === "agenda",
  )!;
  const minimal = { cardInstances: { [agenda.instanceId]: agenda } };
  expect(agendaPointsForScoredCard(minimal, agenda.instanceId)).toBe(
    CARD_DEFINITIONS_BY_ID[agenda.definitionId]!.agendaPoints,
  );
});
