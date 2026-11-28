import { Ajv } from "ajv";
import type { WorkerResult } from "./contracts.ts";

export class StudioError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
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
    summary: { type: "string", minLength: 1, maxLength: 10000 },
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
            body: { type: "string", minLength: 1, maxLength: 25000 },
            rationale: { type: "string", minLength: 1, maxLength: 4000 },
          },
        },
      ],
    },
    nextStep: { type: "string", minLength: 1, maxLength: 4000 },
  },
};
const validate = new Ajv({ allErrors: true }).compile(resultSchema);
export function validateResult(value: unknown): WorkerResult {
  ensure(
    validate(value),
    "INVALID_WORKER_RESULT",
    `Agentenergebnis verletzt den Vertrag: ${JSON.stringify(validate.errors)}`,
    422,
  );
  return value as WorkerResult;
}
