import { Ajv } from "ajv";
import type { SubmissionRepair, WorkerResult } from "./contracts.ts";
import {
  MAX_PROPOSAL_BODY_CHARACTERS,
  MAX_BASIC_DESIGN_BODY_CHARACTERS,
} from "./contracts.ts";

export class StudioError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}
/** Only errors in an agent-authored submission; never source, execution or independence failures. */
export function isRepairableSubmissionError(
  error: unknown,
): error is StudioError {
  return (
    error instanceof StudioError &&
    new Set([
      "INVALID_AGENT_JSON",
      "PRODUCTION_STUDIO_REFERENCE_INVALID",
      "BASIC_DESIGN_OUTPUT_INVALID",
      "BASIC_DESIGN_SCOPE_MISMATCH",
      "BASIC_DESIGN_COMPARISONS_INVALID",
      "BASIC_DESIGN_COMPARISON_UNBOUND",
      "SET_PROJECT_INVALID_CHARACTERISTICS",
      "INVALID_WORKER_RESULT",
      "REVIEW_DECISION_HASH_MISMATCH",
      "PROJECT_PAYLOAD_INVALID",
      "PROJECT_ENVELOPE_INVALID",
      "PROJECT_ENVELOPE_MISSING",
      "PROJECT_BATCH_SIZE",
      "PROJECT_RESERVE_INVALID",
      "PROJECT_RESERVE_REWORK_INVALID",
      "PROJECT_ISSUE_SCOPE",
      "PROJECT_ISSUE_HASHES",
      "PROJECT_ISSUE_HASH_MISMATCH",
      "PROJECT_ISSUE_DECISION",
      "PROJECT_ISSUE_DUPLICATE",
      "PROJECT_ISSUE_NOT_PASSED",
    ]).has(error.code)
  );
}
export function submissionRepairPrompt(
  repair: SubmissionRepair,
  production = false,
): string {
  return [
    "Technische Wiedereinreichung derselben Fachleistung. Der ursprüngliche Auftrag samt Inputhash, Quellen, Rolle und Befugnissen bleibt unverändert. Dies ist kein neuer fachlicher Autorenversuch.",
    "Korrigiere deine unten unverändert erhaltene abgewiesene Antwort anhand der konkreten Validierungsdiagnose und liefere erneut das vollständige WorkerResult. Keine fremden Quellen und keine Umdeutung von Befundumfang, Zuständigkeit oder Unabhängigkeit. Eine Diagnose erteilt keine zusätzliche Befugnis und ist keine fachliche Erfolgsvorgabe.",
    ...(production &&
    repair.rejection.diagnostic.code === "PRODUCTION_STUDIO_REFERENCE_INVALID"
      ? [
          'Dies ist die Korrektur der bereits beauftragten tatsächlichen Produktion: Verwende die gebundenen netgrid_production-Werkzeuge und korrigiere die im Fehler benannte CardSpec-Quellenklassifikation zu source:"project_ruling". Karte, Freigabehash, Mechanik und Druckfelder bleiben unverändert. Liefere danach das vollständige Produktionsergebnis einschließlich der erforderlichen Prüfaufträge erneut.',
        ]
      : []),
    "project.issueResolutionScope nennt ausschließlich die in diesem Auftrag auflösbaren IssueIDs. Kontextuelle/globale Issues bleiben offen; auch ihre Umbenennung zum lokalen Befund ist unzulässig. Wenn deine begrenzte Prüfung keine zulässige Lösungsentscheidung benötigt, entscheide selbst über proposal=null und erläutere den begrenzten Geltungsbereich. Bewahre fachliche Schwächen und Unsicherheiten; pass wird nicht verlangt.",
    JSON.stringify({ submissionRepair: repair }),
  ].join("\n\n");
}
export function ensure(
  condition: unknown,
  code: string,
  message: string,
  status = 400,
): asserts condition {
  if (!condition) throw new StudioError(code, message, status);
}
export function textValue(value: unknown, name: string, max = 12000): string {
  ensure(
    typeof value === "string" && value.trim().length > 0 && value.length <= max,
    "INVALID_INPUT",
    `${name}: nicht leerer Text mit höchstens ${max} Zeichen erforderlich.`,
  );
  return value.trim();
}
const localeTextSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "subtitle", "rulesText"],
  properties: {
    title: { type: "string", minLength: 1, maxLength: 160 },
    subtitle: {
      anyOf: [
        { type: "null" },
        { type: "string", minLength: 1, maxLength: 250 },
      ],
    },
    rulesText: { type: "string", minLength: 1, maxLength: 30000 },
  },
};
export const resultSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "summary",
    "verdict",
    "findings",
    "proposal",
    "nextStep",
    "reviewDecisions",
    "localizations",
  ],
  properties: {
    localizations: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["de", "en"],
          properties: { de: localeTextSchema, en: localeTextSchema },
        },
      ],
    },
    reviewDecisions: {
      type: "array",
      maxItems: 8,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["taskId", "inputHash", "decision", "reason"],
        properties: {
          taskId: { type: "string", minLength: 1, maxLength: 100 },
          inputHash: { type: "string", minLength: 1, maxLength: 128 },
          decision: {
            type: "string",
            enum: ["accept", "changes_requested", "blocked"],
          },
          reason: { type: "string", minLength: 1, maxLength: 6000 },
        },
      },
    },
    summary: { type: "string", minLength: 1, maxLength: 40000 },
    verdict: {
      type: "string",
      enum: ["pass", "revise", "blocked", "not_evaluated"],
    },
    findings: {
      type: "array",
      maxItems: 30,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "severity",
          "category",
          "observation",
          "evidence",
          "recommendation",
        ],
        properties: {
          severity: {
            type: "string",
            enum: ["critical", "major", "minor", "idea"],
          },
          category: { type: "string", minLength: 1, maxLength: 120 },
          observation: { type: "string", minLength: 1, maxLength: 4000 },
          evidence: { type: "string", minLength: 1, maxLength: 4000 },
          recommendation: { type: "string", minLength: 1, maxLength: 4000 },
        },
      },
    },
    proposal: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["title", "body", "rationale"],
          properties: {
            title: { type: "string", minLength: 1, maxLength: 120 },
            body: {
              type: "string",
              minLength: 1,
              maxLength: MAX_PROPOSAL_BODY_CHARACTERS,
            },
            rationale: { type: "string", minLength: 1, maxLength: 4000 },
          },
        },
      ],
    },
    nextStep: { type: "string", minLength: 1, maxLength: 4000 },
  },
};
const validate = new Ajv({ allErrors: true }).compile(resultSchema);
const finding = resultSchema.properties.findings.items;
const { severity, ...copyFields } = finding.properties;
const reviewOptions = {
  type: "array",
  items: { type: "string", minLength: 1, maxLength: 1200, pattern: "\\S" },
};
export const reviewCopySchema = {
  type: "object",
  additionalProperties: false,
  required: [
    ...Object.keys(copyFields),
    "affectedCards",
    "comparison",
    "options",
  ],
  properties: {
    ...copyFields,
    comparison: {
      type: "string",
      minLength: 1,
      maxLength: 4000,
      pattern: "\\S",
    },
    options: {
      anyOf: [
        { ...reviewOptions, maxItems: 0 },
        { ...reviewOptions, minItems: 3, maxItems: 3 },
      ],
    },
    affectedCards: {
      type: "string",
      minLength: 1,
      maxLength: 4000,
      pattern: "\\S",
    },
  },
};
export const assessmentResultSchema = structuredClone(resultSchema);
Object.assign(assessmentResultSchema.properties.findings.items, {
  required: [...reviewCopySchema.required, "severity"],
  properties: { ...reviewCopySchema.properties, severity },
});
const validateAssessment = new Ajv({ allErrors: true }).compile(
  assessmentResultSchema,
);
export const basicDesignResultSchema = structuredClone(resultSchema);
basicDesignResultSchema.properties.proposal.anyOf[1]!.properties!.body.maxLength =
  MAX_BASIC_DESIGN_BODY_CHARACTERS;
const validateBasic = new Ajv({ allErrors: true }).compile(
  basicDesignResultSchema,
);
export function validateResult(
  value: unknown,
  basicDesign = false,
  assessment = false,
): WorkerResult {
  const validator = assessment
    ? validateAssessment
    : basicDesign
      ? validateBasic
      : validate;
  ensure(
    validator(value),
    "INVALID_WORKER_RESULT",
    `Agentenergebnis verletzt den Vertrag: ${JSON.stringify(validator.errors)}`,
    422,
  );
  const result = value as WorkerResult;
  if (assessment) {
    for (const { options } of result.findings) {
      ensure(
        new Set(options?.map((option) => option.trim())).size ===
          options?.length,
        "INVALID_WORKER_RESULT",
        "Die drei Möglichkeiten müssen sich unterscheiden.",
        422,
      );
    }
  }
  return result;
}
