import { cardDefinitionId, type CardSpec } from "../..";
import {
  NEUTRAL_OPERATION_SOURCE,
  SUPPLY_REQUISITION_SPEC,
} from "../../test-fixtures/maintenance-window-neutral-operations";

const source = NEUTRAL_OPERATION_SOURCE["mw-c27"];

/** Real authoring source; runtime activation belongs solely to the named test adapter. */
export const cardSpec = {
  ...SUPPLY_REQUISITION_SPEC,
  identity: {
    ...SUPPLY_REQUISITION_SPEC.identity,
    cardDefinitionId: cardDefinitionId(628),
  },
  text: {
    ...SUPPLY_REQUISITION_SPEC.text,
    localizations: {
      de: {
        title: source.texts.de.title,
        rulesText: source.texts.de.rulesText,
      },
    },
  },
  rules: {
    ...SUPPLY_REQUISITION_SPEC.rules,
    references: [
      ...SUPPLY_REQUISITION_SPEC.rules.references,
      {
        source: "project_ruling",
        reference: `studio:${source.artifactId}:${source.contentHash}`,
      },
    ],
  },
  printings: [
    {
      ...SUPPLY_REQUISITION_SPEC.printings[0]!,
      setId: "testset",
    },
  ],
} satisfies CardSpec;
