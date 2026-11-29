import { cardDefinitionId, type CardSpec } from "../..";
import {
  BRIDGE_FUNDING_SPEC,
  NEUTRAL_OPERATION_SOURCE,
} from "../../test-fixtures/maintenance-window-neutral-operations";

const source = NEUTRAL_OPERATION_SOURCE["mw-c26"];

/** Real authoring source; runtime activation belongs solely to the named test adapter. */
export const cardSpec = {
  ...BRIDGE_FUNDING_SPEC,
  identity: {
    ...BRIDGE_FUNDING_SPEC.identity,
    cardDefinitionId: cardDefinitionId(627),
  },
  text: {
    ...BRIDGE_FUNDING_SPEC.text,
    localizations: {
      de: {
        title: source.texts.de.title,
        rulesText: source.texts.de.rulesText,
      },
    },
  },
  rules: {
    ...BRIDGE_FUNDING_SPEC.rules,
    references: [
      ...BRIDGE_FUNDING_SPEC.rules.references,
      {
        source: "project_ruling",
        reference: `studio:${source.artifactId}:${source.contentHash}`,
      },
    ],
  },
  printings: [
    {
      ...BRIDGE_FUNDING_SPEC.printings[0]!,
      setId: "testset",
    },
  ],
} satisfies CardSpec;
