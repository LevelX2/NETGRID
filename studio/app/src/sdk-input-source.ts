import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import type { AgentInput } from "./adapter.ts";
import {
  buildReviewEvidence,
  resolveReviewEvidence,
} from "./review-evidence.ts";
import { ensure } from "./validation.ts";

export const INPUT_SOURCE_SERVER = "netgrid_bound_input";
export const INPUT_SOURCE_TOOLS = ["describe_input", "read_input"] as const;
export const MAX_SDK_PROMPT_CHARACTERS = 1_048_576;
const PAGE_CHARACTERS = 16_000;
const PAGE_ENTRIES = 20;
const sha = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");
const serialized = (value: unknown) => JSON.stringify(value);
const validHash = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

export type InputSourceBinding = {
  schemaVersion: "netgrid.sdk-input-source.v1";
  taskId: string;
  inputHash: string;
  sourceFile: string;
  fileSHA256: string;
};

function verifyInput(input: AgentInput): void {
  // Reuse the existing strict JSON, claim and original-input hash owner.
  buildReviewEvidence({}, [
    { taskId: input.task.id, inputHash: input.task.inputHash, input },
  ]);
  if (input.reviewEvidence)
    for (const target of input.reviewEvidence.targets)
      resolveReviewEvidence(input, input.reviewEvidence, target.taskId);
}

export function materializeInputSource(
  dataDirectory: string,
  input: AgentInput,
): InputSourceBinding {
  verifyInput(input);
  const directory = path.resolve(dataDirectory, "sdk-input-sources");
  mkdirSync(directory, { recursive: true });
  const relativeDirectory = path.relative(
    realpathSync(dataDirectory),
    realpathSync(directory),
  );
  ensure(
    relativeDirectory.length > 0 &&
      !relativeDirectory.startsWith("..") &&
      !path.isAbsolute(relativeDirectory),
    "SDK_INPUT_SOURCE_PATH",
    "Quellenverzeichnis liegt nicht im gebundenen Studio-Datenverzeichnis.",
    409,
  );
  const sourceFile = path.join(directory, `${input.task.inputHash}.json`);
  const bytes = Buffer.from(serialized(input));
  if (!existsSync(sourceFile)) writeFileSync(sourceFile, bytes, { flag: "wx" });
  const stat = lstatSync(sourceFile);
  ensure(
    stat.isFile() &&
      !stat.isSymbolicLink() &&
      path.dirname(realpathSync(sourceFile)) === realpathSync(directory),
    "SDK_INPUT_SOURCE_PATH",
    "Gebundene Inputquelle muss eine reguläre Datei im eigenen Quellenverzeichnis sein.",
    409,
  );
  ensure(
    readFileSync(sourceFile).equals(bytes),
    "SDK_INPUT_SOURCE_DRIFT",
    "Bestehende gebundene Inputquelle wurde verändert; kein Überschreiben oder Ersatzinput.",
    409,
  );
  return {
    schemaVersion: "netgrid.sdk-input-source.v1",
    taskId: input.task.id,
    inputHash: input.task.inputHash,
    sourceFile,
    fileSHA256: sha(bytes),
  };
}

export function inputSourceConfiguration(
  repository: string,
  binding: InputSourceBinding,
  outputTools: readonly string[] = [],
) {
  return {
    enabled: true,
    required: true,
    command: process.execPath,
    args: [
      path.resolve(repository, "studio/app/src/sdk-input-source-server.mjs"),
      binding.sourceFile,
      binding.fileSHA256,
      binding.taskId,
      binding.inputHash,
      ...(outputTools.length ? ["basic-output"] : []),
    ],
    cwd: path.resolve(repository),
    enabled_tools: [...INPUT_SOURCE_TOOLS, ...outputTools],
    default_tools_approval_mode: "auto",
    startup_timeout_sec: 15,
  };
}

type SourcePath = (string | number)[];
type SourceQuery = {
  scope?: "current" | "original";
  originalTaskId?: string;
  path?: SourcePath;
  start?: number;
  count?: number;
};
type SourceReply = {
  taskId: string;
  inputHash: string;
  sourceTaskId: string;
  sourceInputHash: string;
  scope: "current" | "original";
  originalTaskId?: string;
  path: SourcePath;
  sha256: string;
  view: "index" | "text" | "value";
  value?: unknown;
  complete?: boolean;
  offset?: number;
  nextOffset?: number | null;
  offsetUnit?: string;
  start?: number;
  nextStart?: number | null;
  children?: { path: SourcePath; [key: string]: unknown }[];
  instruction?: string;
  [key: string]: unknown;
};
function ownObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export class BoundInputReader {
  private readonly input: AgentInput;
  private readonly originals = new Map<string, Record<string, unknown>>();
  readonly binding: InputSourceBinding;
  constructor(binding: InputSourceBinding) {
    ensure(
      validHash(binding.fileSHA256) && validHash(binding.inputHash),
      "SDK_INPUT_SOURCE_BINDING",
      "Vollständige Input- und Dateihashes erforderlich.",
      409,
    );
    const stat = lstatSync(binding.sourceFile);
    ensure(
      stat.isFile() && !stat.isSymbolicLink(),
      "SDK_INPUT_SOURCE_PATH",
      "Gebundene Inputquelle ist keine reguläre Datei.",
      409,
    );
    const bytes = readFileSync(binding.sourceFile);
    ensure(
      sha(bytes) === binding.fileSHA256,
      "SDK_INPUT_SOURCE_DRIFT",
      "Gebundene Inputdatei stimmt nicht mit ihrem SHA256 überein.",
      409,
    );
    this.input = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    ) as AgentInput;
    ensure(
      this.input.task.id === binding.taskId &&
        this.input.task.inputHash === binding.inputHash,
      "SDK_INPUT_SOURCE_BINDING",
      "Die Quelle gehört nicht zum gebundenen Claim.",
      409,
    );
    verifyInput(this.input);
    this.binding = Object.freeze({ ...binding });
    if (this.input.reviewEvidence)
      for (const target of this.input.reviewEvidence.targets)
        this.originals.set(
          target.taskId,
          resolveReviewEvidence(
            this.input,
            this.input.reviewEvidence,
            target.taskId,
          ),
        );
  }
  private node(query: SourceQuery) {
    ensure(
      ownObject(query) &&
        Object.keys(query).every((key) =>
          ["scope", "originalTaskId", "path", "start", "count"].includes(key),
        ),
      "SDK_INPUT_SOURCE_QUERY",
      "Unbekannte Quellenabfrage oder Felder.",
    );
    const scope = query.scope ?? "current";
    ensure(
      scope === "current" || scope === "original",
      "SDK_INPUT_SOURCE_QUERY",
      "Unbekannter Quellenbereich.",
    );
    let value: unknown = this.input;
    if (scope === "original") {
      ensure(
        typeof query.originalTaskId === "string" &&
          this.input.task.reviewOf.includes(query.originalTaskId) &&
          this.originals.has(query.originalTaskId),
        "SDK_INPUT_ORIGINAL_MISSING",
        "Originalquelle gehört nicht zu den ausdrücklichen Abnahmezielen.",
        409,
      );
      value = this.originals.get(query.originalTaskId);
    } else
      ensure(
        query.originalTaskId === undefined,
        "SDK_INPUT_SOURCE_QUERY",
        "Originalkennung ist nur im Originalbereich zulässig.",
      );
    const sourceTask = (value as { task: { id: string; inputHash: string } })
      .task;
    const pointer = query.path ?? [];
    ensure(
      Array.isArray(pointer) && pointer.length <= 64,
      "SDK_INPUT_SOURCE_QUERY",
      "Quellenpfad benötigt höchstens 64 eigene Schlüssel oder Arrayindizes.",
    );
    for (const key of pointer) {
      ensure(
        (typeof key === "string" &&
          key.length <= 256 &&
          !["__proto__", "prototype", "constructor"].includes(key)) ||
          (Number.isSafeInteger(key) && (key as number) >= 0),
        "SDK_INPUT_SOURCE_QUERY",
        "Ungültiger eigener Quellenpfad.",
      );
      ensure(
        value !== null &&
          typeof value === "object" &&
          Object.hasOwn(value, key) &&
          (Array.isArray(value)
            ? typeof key === "number"
            : typeof key === "string"),
        "SDK_INPUT_SOURCE_MISSING",
        "Der ausdrücklich verlangte Quellenpfad existiert nicht.",
        409,
      );
      value = (value as Record<string | number, unknown>)[key];
    }
    return {
      value,
      scope,
      path: pointer,
      sourceTaskId: sourceTask.id,
      sourceInputHash: sourceTask.inputHash,
    };
  }
  private descriptor(value: unknown) {
    const text = serialized(value);
    return {
      kind: Array.isArray(value)
        ? "array"
        : value === null
          ? "null"
          : typeof value,
      sha256: sha(text),
      jsonCharacters: text.length,
      ...(typeof value === "string" ? { stringCharacters: value.length } : {}),
      ...(value && typeof value === "object"
        ? { entries: Object.keys(value).length }
        : {}),
      ...(ownObject(value)
        ? {
            identity: Object.fromEntries(
              ["id", "artifactId", "hash", "kind", "roleId", "title"]
                .filter(
                  (key) =>
                    typeof value[key] === "string" &&
                    (value[key] as string).length <= 120,
                )
                .map((key) => [key, value[key]]),
            ),
          }
        : {}),
    };
  }
  describe(query: SourceQuery = {}): SourceReply {
    const selected = this.node(query);
    const start = query.start ?? 0;
    ensure(
      Number.isSafeInteger(start) && start >= 0,
      "SDK_INPUT_SOURCE_QUERY",
      "Startposition muss eine nichtnegative ganze Zahl sein.",
    );
    const entries =
      selected.value && typeof selected.value === "object"
        ? Object.entries(selected.value)
        : [];
    ensure(
      start <= entries.length,
      "SDK_INPUT_SOURCE_QUERY",
      "Indexstart liegt außerhalb der Quelle.",
    );
    const page = entries
      .slice(start, start + PAGE_ENTRIES)
      .map(([key, value]) => ({
        path: [
          ...selected.path,
          Array.isArray(selected.value) ? Number(key) : key,
        ],
        ...this.descriptor(value),
      }));
    return {
      taskId: this.binding.taskId,
      inputHash: this.binding.inputHash,
      sourceTaskId: selected.sourceTaskId,
      sourceInputHash: selected.sourceInputHash,
      scope: selected.scope,
      ...(query.originalTaskId ? { originalTaskId: query.originalTaskId } : {}),
      path: selected.path,
      ...this.descriptor(selected.value),
      view: "index",
      start,
      nextStart:
        start + page.length < entries.length ? start + page.length : null,
      children: page,
    };
  }
  read(query: SourceQuery = {}): SourceReply {
    const selected = this.node(query);
    const start = query.start ?? 0;
    ensure(
      Number.isSafeInteger(start) && start >= 0,
      "SDK_INPUT_SOURCE_QUERY",
      "Startposition muss eine nichtnegative ganze Zahl sein.",
    );
    const header = {
      taskId: this.binding.taskId,
      inputHash: this.binding.inputHash,
      sourceTaskId: selected.sourceTaskId,
      sourceInputHash: selected.sourceInputHash,
      scope: selected.scope,
      ...(query.originalTaskId ? { originalTaskId: query.originalTaskId } : {}),
      path: selected.path,
      ...this.descriptor(selected.value),
    };
    if (query.count !== undefined) {
      ensure(
        Array.isArray(selected.value) &&
          Number.isSafeInteger(query.count) &&
          query.count >= 1 &&
          query.count <= 100 &&
          start <= selected.value.length,
        "SDK_INPUT_SOURCE_QUERY",
        "Wertseiten benötigen ein Array, gültigen Start und count von 1 bis 100.",
      );
      const end = Math.min(start + query.count, selected.value.length);
      const value = selected.value.slice(start, end);
      ensure(
        serialized(value).length <= PAGE_CHARACTERS,
        "SDK_INPUT_SOURCE_QUERY",
        "Array-Wertseite zu groß: count verkleinern oder gezielt ein Kind lesen.",
      );
      return {
        ...header,
        view: "value",
        value,
        complete: start === 0 && end === selected.value.length,
        start,
        nextStart: end < selected.value.length ? end : null,
        instruction:
          "Exakte Array-Wertseite; nextStart setzt dieselbe Quelle fort.",
      };
    }
    if (typeof selected.value === "string") {
      ensure(
        start <= selected.value.length,
        "SDK_INPUT_SOURCE_QUERY",
        "Textstart liegt außerhalb der Quelle.",
      );
      const end = Math.min(start + PAGE_CHARACTERS, selected.value.length);
      return {
        ...header,
        view: "text",
        complete: start === 0 && end === selected.value.length,
        offset: start,
        nextOffset: end < selected.value.length ? end : null,
        offsetUnit: "UTF-16 code units",
        value: selected.value.slice(start, end),
      };
    }
    if (serialized(selected.value).length <= PAGE_CHARACTERS && start === 0)
      return {
        ...header,
        view: "value",
        complete: true,
        value: selected.value,
      };
    return {
      ...this.describe(query),
      complete: false,
      instruction:
        "Großer Container: lies benötigte Kinder an deren exakten Pfaden; nextStart paginiert ausschließlich diesen vollständigen Index.",
    };
  }
}

export function sourceLinkedBrief(
  input: AgentInput,
  binding: InputSourceBinding,
) {
  return {
    source: {
      schemaVersion: binding.schemaVersion,
      taskId: binding.taskId,
      inputHash: binding.inputHash,
      fileSHA256: binding.fileSHA256,
      server: INPUT_SOURCE_SERVER,
      tools: [...INPUT_SOURCE_TOOLS],
      originalInputTargets:
        input.reviewEvidence?.targets.map((target) => ({
          taskId: target.taskId,
          inputHash: target.inputHash,
        })) ?? [],
    },
    task: input.task,
    role: input.role,
    ...(input.assessment
      ? {
          assessment: {
            edition: input.assessment.edition,
            main: input.assessment.main,
            setId: input.assessment.setId,
            title: input.assessment.title,
            count: input.assessment.count,
            mode: input.assessment.mode,
          },
        }
      : { instructions: input.instructions }),
    framework: input.framework,
    setBrief:
      input.assessment || input.basicDesign?.stage === "production"
        ? {
            title: input.setBrief.title,
            sourcePath: input.setBrief.sourcePath,
            hash: input.setBrief.hash,
            field: "setBrief.body",
          }
        : input.setBrief,
    feedback: input.feedback,
    ...(input.leadRetry ? { leadRetry: input.leadRetry } : {}),
    ...(input.basicDesign
      ? {
          basicDesign: {
            sessionId: input.basicDesign.sessionId,
            iteration: input.basicDesign.iteration,
            stage: input.basicDesign.stage,
            targetIds: input.basicDesign.targetIds,
            protocolField: "basicDesign.protocol",
          },
        }
      : {}),
    ...(input.project
      ? {
          project: {
            taskKind: input.project.taskKind,
            targetIds: input.project.targetIds,
            protocol: input.project.protocol,
            reviewTargets: input.project.reviewTargets,
            designDefaults: input.project.designDefaults,
          },
        }
      : {}),
    sourceFields: Object.keys(input),
  };
}
