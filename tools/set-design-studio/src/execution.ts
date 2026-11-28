import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import {
  closeSync,
  existsSync,
  fstatSync,
  openSync,
  readFileSync,
  readdirSync,
  readSync,
  realpathSync,
  statSync,
} from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { parse } from "smol-toml";
import { ensure, StudioError } from "./validation.ts";

export type ExecutionConfig = {
  model: string | null;
  reasoningEffort: string | null;
  source: string;
};
export type ObservedExecution = {
  model: string;
  reasoningEffort: string;
  source: "codex-session-turn-context";
};
export type ModelInfo = {
  id: string;
  model: string;
  displayName: string;
  supportedReasoningEfforts: { reasoningEffort: string; description: string }[];
  defaultReasoningEffort: string;
  isDefault: boolean;
};

export function assertExecutionConfigured(
  configuration: ExecutionConfig | undefined,
  label = "Agentenauftrag",
): asserts configuration is ExecutionConfig & {
  model: string;
  reasoningEffort: string;
} {
  ensure(
    configuration &&
      nonempty(configuration.model) &&
      nonempty(configuration.reasoningEffort),
    "EXECUTION_NOT_CONFIGURED",
    `${label}: Modell und Reasoningeffort müssen ausdrücklich gebunden sein.`,
    422,
  );
}

export function assertExecutionSupported(
  configuration: ExecutionConfig | undefined,
  models: ModelInfo[],
  label = "Agentenrolle",
): void {
  assertExecutionConfigured(configuration, label);
  const model = models.find((entry) => entry.model === configuration.model);
  ensure(
    model,
    "UNSUPPORTED_EXECUTION_MODEL",
    `${label}: Das konfigurierte Modell ${configuration.model} wird vom aktuellen Codex-Katalog nicht angeboten.`,
    422,
  );
  ensure(
    model.supportedReasoningEfforts.some(
      (option) => option.reasoningEffort === configuration.reasoningEffort,
    ),
    "UNSUPPORTED_EXECUTION_EFFORT",
    `${label}: ${configuration.reasoningEffort} wird für ${configuration.model} nicht angeboten.`,
    422,
  );
}
type ConfigOptions = { codexHome?: string; profile?: string };
type DiscoveryOptions = { entrypoint?: string; timeoutMs?: number };
const codexHome = (override?: string) =>
  path.resolve(
    override ?? process.env.CODEX_HOME ?? path.join(homedir(), ".codex"),
  );

function configFile(file: string): Record<string, unknown> | null {
  if (!existsSync(file)) return null;
  let data: Record<string, unknown>;
  try {
    data = parse(readFileSync(file, "utf8"));
  } catch {
    throw new StudioError(
      "INVALID_EXECUTION_CONFIG",
      `${file}: Konfiguration kann nicht als TOML gelesen werden.`,
      422,
    );
  }
  ensure(
    !Object.hasOwn(data, "profile") && !Object.hasOwn(data, "profiles"),
    "UNSUPPORTED_EXECUTION_PROFILE",
    `${file}: profile und [profiles.*] sind keine unterstützten Profilauswahlen. Ein Profil muss ausdrücklich als separate <name>.config.toml ausgewählt werden.`,
    422,
  );
  return data;
}

/** Resolves explicit file defaults only. CLI/SDK overrides and the actually used
 * execution are distinct; observeExecution supplies the latter. Project files
 * are the declared layers; the CLI still controls project trust and policy. */
export function readExecutionDefaults(
  repository: string,
  options: ConfigOptions = {},
): ExecutionConfig {
  let current: string;
  try {
    current = realpathSync(repository);
  } catch {
    throw new StudioError(
      "EXECUTION_REPOSITORY_NOT_FOUND",
      "Das Repository für die Modellkonfiguration fehlt.",
      422,
    );
  }
  const home = codexHome(options.codexHome);
  const files = [path.join(home, "config.toml")];
  if (options.profile !== undefined) {
    ensure(
      /^[A-Za-z0-9_-]+$/.test(options.profile),
      "INVALID_EXECUTION_PROFILE",
      "Profilname enthält unzulässige Zeichen.",
      422,
    );
    const profileFile = path.join(home, `${options.profile}.config.toml`);
    ensure(
      existsSync(profileFile),
      "EXECUTION_PROFILE_NOT_FOUND",
      `${profileFile}: ausgewähltes Profil fehlt.`,
      422,
    );
    files.push(profileFile);
  }
  const ancestors = [current];
  let directory = current;
  while (!existsSync(path.join(directory, ".git"))) {
    const parent = path.dirname(directory);
    if (parent === directory) break;
    ancestors.push(parent);
    directory = parent;
  }
  // Without Git metadata, the supplied repository is the explicit boundary.
  const projectDirectories = existsSync(path.join(directory, ".git"))
    ? ancestors.reverse()
    : [current];
  files.push(
    ...projectDirectories.map((folder) =>
      path.join(folder, ".codex/config.toml"),
    ),
  );
  let model: string | null = null;
  let reasoningEffort: string | null = null;
  let modelSource: string | null = null;
  let effortSource: string | null = null;
  for (const file of [...new Set(files)]) {
    const data = configFile(file);
    if (!data) continue;
    for (const key of ["model", "model_reasoning_effort"] as const)
      if (Object.hasOwn(data, key)) {
        const value = data[key];
        ensure(
          typeof value === "string" &&
            value.trim().length > 0 &&
            value === value.trim(),
          "INVALID_EXECUTION_CONFIG",
          `${file}: ${key} muss ein nicht leerer String ohne äußere Leerzeichen sein.`,
          422,
        );
        if (key === "model") {
          model = value;
          modelSource = file;
        } else {
          reasoningEffort = value;
          effortSource = file;
        }
      }
  }
  return {
    model,
    reasoningEffort,
    source: `model: ${modelSource ?? "nicht explizit gesetzt"}; reasoningEffort: ${effortSource ?? "nicht explizit gesetzt"}; geprüfte Konfigurationspfade: ${[...new Set(files)].join(", ")}`,
  };
}

function record(
  value: unknown,
  code: string,
  message: string,
): Record<string, unknown> {
  ensure(
    value !== null && typeof value === "object" && !Array.isArray(value),
    code,
    message,
    502,
  );
  return value as Record<string, unknown>;
}
function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
function modelInfo(value: unknown): ModelInfo {
  const code = "INVALID_MODEL_CATALOG";
  const entry = record(
    value,
    code,
    "Modellkatalog enthält einen ungültigen Eintrag.",
  );
  ensure(
    nonempty(entry.id) &&
      nonempty(entry.model) &&
      nonempty(entry.displayName) &&
      nonempty(entry.defaultReasoningEffort) &&
      typeof entry.isDefault === "boolean" &&
      Array.isArray(entry.supportedReasoningEfforts),
    code,
    "Pflichtfelder eines Modelleintrags fehlen oder sind ungültig.",
    502,
  );
  const efforts = entry.supportedReasoningEfforts.map((option) => {
    const item = record(
      option,
      code,
      "Ungültige Reasoningoption im Modellkatalog.",
    );
    ensure(
      nonempty(item.reasoningEffort) && typeof item.description === "string",
      code,
      "Reasoningoption besitzt keine gültige Kennung oder Beschreibung.",
      502,
    );
    return {
      reasoningEffort: item.reasoningEffort,
      description: item.description,
    };
  });
  ensure(
    new Set(efforts.map((option) => option.reasoningEffort)).size ===
      efforts.length &&
      efforts.some(
        (option) => option.reasoningEffort === entry.defaultReasoningEffort,
      ),
    code,
    "Reasoningoptionen sind widersprüchlich oder die Standardoption fehlt.",
    502,
  );
  return {
    id: entry.id,
    model: entry.model,
    displayName: entry.displayName,
    defaultReasoningEffort: entry.defaultReasoningEffort,
    isDefault: entry.isDefault,
    supportedReasoningEfforts: efforts,
  };
}
function publicEntrypoint(): string {
  try {
    const require = createRequire(import.meta.url);
    const packageFile = require.resolve("@openai/codex/package.json");
    const metadata = JSON.parse(readFileSync(packageFile, "utf8")) as {
      bin?: { codex?: unknown };
    };
    ensure(
      typeof metadata.bin?.codex === "string",
      "CODEX_ENTRYPOINT_MISSING",
      "Das installierte Codex-Paket besitzt keinen öffentlichen CLI-Einstieg.",
      503,
    );
    return realpathSync(
      path.resolve(path.dirname(packageFile), metadata.bin.codex),
    );
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError(
      "CODEX_ENTRYPOINT_MISSING",
      "Der öffentliche CLI-Einstieg des installierten Codex-Pakets fehlt.",
      503,
    );
  }
}

/** Only initialize/initialized/model/list are emitted. No work thread or turn
 * is created, and stderr/protocol error contents are never returned. */
export async function discoverModels(
  options: DiscoveryOptions = {},
): Promise<ModelInfo[]> {
  const timeoutMs = options.timeoutMs ?? 30000;
  ensure(
    Number.isInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= 30000,
    "INVALID_DISCOVERY_TIMEOUT",
    "Modellabfrage benötigt ein Zeitfenster zwischen 1 und 30.000 ms.",
    422,
  );
  const entrypoint = options.entrypoint
    ? path.resolve(options.entrypoint)
    : publicEntrypoint();
  const child = spawn(process.execPath, [entrypoint, "app-server"], {
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
    detached: process.platform !== "win32",
  });
  child.stderr.resume();
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  let closed = false;
  let closeCode: number | null = null;
  const closePromise = new Promise<void>((resolve) =>
    child.once("close", (code) => {
      closed = true;
      closeCode = code;
      resolve();
    }),
  );
  let timeout: ReturnType<typeof setTimeout> | null = null;
  let responseDone = false;
  let failure: unknown = null;
  let models: ModelInfo[] = [];
  try {
    models = await new Promise<ModelInfo[]>((resolve, reject) => {
      let requestId = 1;
      let initialized = false;
      let pageCount = 0;
      const cursors = new Set<string>();
      const found: ModelInfo[] = [];
      const fail = (error: unknown) => {
        if (responseDone) return;
        responseDone = true;
        reject(error);
      };
      const send = (message: unknown) => {
        child.stdin.write(`${JSON.stringify(message)}\n`, (error) => {
          if (error)
            fail(
              new StudioError(
                "MODEL_DISCOVERY_IO",
                "Die Modellabfrage konnte nicht an Codex übergeben werden.",
                503,
              ),
            );
        });
      };
      timeout = setTimeout(
        () =>
          fail(
            new StudioError(
              "MODEL_DISCOVERY_TIMEOUT",
              "Codex hat die Modellabfrage nicht innerhalb des Zeitfensters beendet.",
              504,
            ),
          ),
        timeoutMs,
      );
      child.once("error", () =>
        fail(
          new StudioError(
            "MODEL_DISCOVERY_START_FAILED",
            "Codex app-server konnte nicht für die Modellabfrage gestartet werden.",
            503,
          ),
        ),
      );
      child.stdin.on("error", () =>
        fail(
          new StudioError(
            "MODEL_DISCOVERY_IO",
            "Der Eingabekanal der Modellabfrage wurde unerwartet geschlossen.",
            503,
          ),
        ),
      );
      child.stdout.on("error", () =>
        fail(
          new StudioError(
            "MODEL_DISCOVERY_IO",
            "Der Ausgabekanal der Modellabfrage wurde unerwartet geschlossen.",
            503,
          ),
        ),
      );
      child.once("close", () => {
        if (!responseDone)
          fail(
            new StudioError(
              "MODEL_DISCOVERY_EXIT",
              `Codex beendete die Modellabfrage vor einer vollständigen Antwort (Exitcode ${closeCode ?? "unbekannt"}).`,
              503,
            ),
          );
      });
      lines.on("line", (line) => {
        if (responseDone || line.trim().length === 0) return;
        try {
          ensure(
            Buffer.byteLength(line) <= 2 * 1024 * 1024,
            "INVALID_MODEL_PROTOCOL",
            "Antwort der Modellabfrage überschreitet das zulässige Protokollfenster.",
            502,
          );
          let parsed: unknown;
          try {
            parsed = JSON.parse(line);
          } catch {
            throw new StudioError(
              "INVALID_MODEL_PROTOCOL",
              "Codex liefert keine gültige JSON-RPC-Antwort.",
              502,
            );
          }
          const message = record(
            parsed,
            "INVALID_MODEL_PROTOCOL",
            "Ungültige JSON-RPC-Hülle der Modellabfrage.",
          );
          if (!Object.hasOwn(message, "id")) {
            ensure(
              typeof message.method === "string",
              "INVALID_MODEL_PROTOCOL",
              "Unbekannte Nachricht der Modellabfrage.",
              502,
            );
            return;
          }
          ensure(
            !Object.hasOwn(message, "method"),
            "MODEL_DISCOVERY_INTERACTION_REQUIRED",
            "Codex fordert eine zusätzliche Clientinteraktion an; die lesende Modellabfrage kann sie nicht ausführen.",
            503,
          );
          ensure(
            message.id === requestId,
            "INVALID_MODEL_PROTOCOL",
            "Codex antwortet auf eine nicht angefragte Protokollkennung.",
            502,
          );
          if (Object.hasOwn(message, "error")) {
            const error = record(
              message.error,
              "INVALID_MODEL_PROTOCOL",
              "Ungültige RPC-Fehlerhülle.",
            );
            throw new StudioError(
              "MODEL_DISCOVERY_RPC_ERROR",
              `Codex verweigert die Modellabfrage (RPC-Code ${typeof error.code === "number" ? error.code : "unbekannt"}).`,
              503,
            );
          }
          const result = record(
            message.result,
            "INVALID_MODEL_PROTOCOL",
            "Codex liefert keine vollständige Ergebnisstruktur.",
          );
          if (!initialized) {
            initialized = true;
            requestId++;
            send({ method: "initialized", params: {} });
            send({
              method: "model/list",
              id: requestId,
              params: { limit: 100, includeHidden: false },
            });
            return;
          }
          ensure(
            Array.isArray(result.data) &&
              (result.nextCursor === null || nonempty(result.nextCursor)),
            "INVALID_MODEL_CATALOG",
            "Modellseite oder Fortsetzungskennung fehlt.",
            502,
          );
          const page = result.data.map(modelInfo);
          ensure(
            page.every(
              (model) => !found.some((previous) => previous.id === model.id),
            ) && new Set(page.map((model) => model.id)).size === page.length,
            "DUPLICATE_MODEL_ID",
            "Modellkatalog enthält mehrfach dieselbe Modellkennung.",
            502,
          );
          found.push(...page);
          pageCount++;
          if (result.nextCursor === null) {
            responseDone = true;
            resolve(found);
            return;
          }
          ensure(
            pageCount < 100 && !cursors.has(result.nextCursor),
            "MODEL_CURSOR_LOOP",
            "Modellkatalog wiederholt eine Fortsetzungskennung oder überschreitet 100 Seiten.",
            502,
          );
          cursors.add(result.nextCursor);
          requestId++;
          send({
            method: "model/list",
            id: requestId,
            params: {
              limit: 100,
              includeHidden: false,
              cursor: result.nextCursor,
            },
          });
        } catch (error) {
          fail(error);
        }
      });
      send({
        method: "initialize",
        id: requestId,
        params: {
          clientInfo: {
            name: "netgrid_set_studio_discovery",
            title: "NETGRID Studio Modellabfrage",
            version: "0.1.0",
          },
        },
      });
    });
  } catch (error) {
    failure = error;
  } finally {
    if (timeout) clearTimeout(timeout);
    child.stdin.end();
    await boundedWait(closePromise, 700);
    if (!closed && child.pid) await terminateOwnedProcess(child);
    lines.close();
    child.stdin.destroy();
    child.stdout.destroy();
    child.stderr.destroy();
    await boundedWait(closePromise, 1000);
    if (!closed && !failure)
      failure = new StudioError(
        "MODEL_DISCOVERY_CLEANUP_FAILED",
        "Der eigene Modellabfrageprozess wurde nicht zuverlässig beendet.",
        503,
      );
  }
  if (failure) throw failure;
  return models;
}

async function boundedWait(
  promise: Promise<void>,
  milliseconds: number,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      promise,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, milliseconds);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function terminateOwnedProcess(
  child: ChildProcessWithoutNullStreams,
): Promise<void> {
  if (!child.pid || child.exitCode !== null) return;
  if (process.platform === "win32") {
    await new Promise<void>((resolve) => {
      const killer = spawn(
        "taskkill",
        ["/PID", String(child.pid), "/T", "/F"],
        { windowsHide: true, stdio: "ignore" },
      );
      killer.once("error", () => resolve());
      killer.once("close", () => resolve());
    });
  } else {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ESRCH")
        throw new StudioError(
          "MODEL_DISCOVERY_CLEANUP_FAILED",
          "Die eigene Modellabfrage-Prozessgruppe konnte nicht beendet werden.",
          503,
        );
    }
  }
}

/** Scans top-level field spans without deserializing unrelated payloads or
 * strings. Session content is neither returned nor copied to another file. */
function fields(line: string): Map<string, string> {
  const found = new Map<string, string>();
  let index = 0;
  const space = () => {
    while (/\s/.test(line[index] ?? "") && index < line.length) index++;
  };
  const quoted = () => {
    ensure(
      line[index] === '"',
      "INVALID_SESSION_METADATA",
      "Sitzungsmetadaten enthalten ein ungültiges Feld.",
      422,
    );
    const start = index++;
    while (index < line.length) {
      const char = line[index++];
      if (char === "\\") {
        index++;
        continue;
      }
      if (char === '"') return line.slice(start, index);
    }
    throw new StudioError(
      "INVALID_SESSION_METADATA",
      "Sitzungsmetadaten enthalten einen unvollständigen String.",
      422,
    );
  };
  space();
  ensure(
    line[index++] === "{",
    "INVALID_SESSION_METADATA",
    "Sitzungsmetadaten besitzen keine Objekthülle.",
    422,
  );
  while (index < line.length) {
    space();
    if (line[index] === "}") {
      index++;
      break;
    }
    let key: string;
    try {
      key = JSON.parse(quoted()) as string;
    } catch {
      throw new StudioError(
        "INVALID_SESSION_METADATA",
        "Sitzungsmetadaten enthalten einen ungültigen Feldnamen.",
        422,
      );
    }
    ensure(
      !found.has(key),
      "INVALID_SESSION_METADATA",
      "Sitzungsmetadaten enthalten doppelte Feldnamen.",
      422,
    );
    space();
    ensure(
      line[index++] === ":",
      "INVALID_SESSION_METADATA",
      "Sitzungsmetadaten enthalten keine Feldzuordnung.",
      422,
    );
    space();
    const start = index;
    if (line[index] === '"') quoted();
    else if (line[index] === "{" || line[index] === "[") {
      const stack: string[] = [line[index++]!];
      while (index < line.length && stack.length) {
        if (line[index] === '"') {
          quoted();
          continue;
        }
        const char = line[index++];
        if (char === "{" || char === "[") stack.push(char);
        else if (char === "}" || char === "]") {
          const opening = stack.pop();
          ensure(
            (opening === "{" && char === "}") ||
              (opening === "[" && char === "]"),
            "INVALID_SESSION_METADATA",
            "Sitzungsmetadaten besitzen unpassende Klammern.",
            422,
          );
        }
      }
      ensure(
        stack.length === 0,
        "INVALID_SESSION_METADATA",
        "Sitzungsmetadaten sind unvollständig.",
        422,
      );
    } else
      while (index < line.length && line[index] !== "," && line[index] !== "}")
        index++;
    found.set(key, line.slice(start, index).trim());
    space();
    if (line[index] === ",") {
      index++;
      continue;
    }
    ensure(
      line[index] === "}",
      "INVALID_SESSION_METADATA",
      "Sitzungsmetadaten besitzen keinen gültigen Feldabschluss.",
      422,
    );
    index++;
    break;
  }
  space();
  ensure(
    index === line.length,
    "INVALID_SESSION_METADATA",
    "Sitzungsmetadaten enthalten unerwartete Schlussdaten.",
    422,
  );
  return found;
}
function context(line: string): ObservedExecution | null {
  const envelope = fields(line);
  if (envelope.get("type") !== '"turn_context"') return null;
  const payload = envelope.get("payload");
  ensure(
    payload,
    "SESSION_EXECUTION_INCOMPLETE",
    "Letzter turn_context enthält keine Nutzlast.",
    422,
  );
  const metadata = fields(payload);
  let model: unknown;
  let effort: unknown;
  try {
    model = JSON.parse(metadata.get("model") ?? "null");
    effort = JSON.parse(metadata.get("effort") ?? "null");
  } catch {
    throw new StudioError(
      "INVALID_SESSION_METADATA",
      "Modell- oder Reasoningmetadaten sind kein gültiges JSON.",
      422,
    );
  }
  ensure(
    nonempty(model) && nonempty(effort),
    "SESSION_EXECUTION_INCOMPLETE",
    "Der letzte turn_context weist Modell und Reasoningeffort nicht vollständig aus.",
    422,
  );
  return {
    model,
    reasoningEffort: effort,
    source: "codex-session-turn-context",
  };
}

function knownSessionFile(
  sessionId: string,
  options: Pick<ConfigOptions, "codexHome"> = {},
): string {
  ensure(
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(sessionId),
    "INVALID_SESSION_ID",
    "Bekannte Sitzung muss eine gültige Codex-UUID sein.",
    422,
  );
  const directory = path.join(codexHome(options.codexHome), "sessions");
  ensure(
    existsSync(directory),
    "SESSION_NOT_FOUND",
    "Lokales Codex-Sitzungsverzeichnis fehlt.",
    422,
  );
  const matches: string[] = [];
  function walk(folder: string): void {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (
        entry.isFile() &&
        entry.name.endsWith(".jsonl") &&
        entry.name.toLowerCase().includes(sessionId.toLowerCase())
      )
        matches.push(file);
    }
  }
  walk(directory);
  ensure(
    matches.length > 0,
    "SESSION_NOT_FOUND",
    `Keine lokale Sitzungsdatei für ${sessionId} gefunden.`,
    422,
  );
  ensure(
    matches.length === 1,
    "AMBIGUOUS_SESSION",
    `Mehrere lokale Sitzungsdateien für ${sessionId} gefunden; Herkunft bleibt unklar.`,
    422,
  );
  return matches[0]!;
}

/** Byte boundary before resuming a known session; no conversation is read. */
export function executionCheckpoint(
  sessionId: string,
  options: Pick<ConfigOptions, "codexHome"> = {},
): number {
  return statSync(knownSessionFile(sessionId, options)).size;
}

export function observeExecution(
  sessionId: string,
  options: Pick<ConfigOptions, "codexHome"> & { afterByteOffset?: number } = {},
): ObservedExecution {
  const minimum = options.afterByteOffset ?? 0;
  ensure(
    Number.isSafeInteger(minimum) && minimum >= 0,
    "INVALID_EXECUTION_CHECKPOINT",
    "Gültige Bytebindung für die Sitzungsbeobachtung erforderlich.",
    422,
  );
  const descriptor = openSync(knownSessionFile(sessionId, options), "r");
  try {
    let position = fstatSync(descriptor).size;
    ensure(
      position >= minimum,
      "SESSION_READ_CHANGED",
      "Sitzungsdatei wurde seit der Aufrufbindung verkürzt.",
      409,
    );
    let remainder = Buffer.alloc(0);
    while (position > 0) {
      const start = Math.max(0, position - 65536);
      const part = Buffer.alloc(position - start);
      const read = readSync(descriptor, part, 0, part.length, start);
      ensure(
        read === part.length,
        "SESSION_READ_CHANGED",
        "Sitzungsdatei wurde während der Metadatenprüfung verändert.",
        409,
      );
      const combined = Buffer.concat([part, remainder]);
      let end = combined.length;
      for (
        let newline = combined.lastIndexOf(10, end - 1);
        newline >= 0;
        newline = combined.lastIndexOf(10, end - 1)
      ) {
        const bytes = combined.subarray(newline + 1, end);
        end = newline;
        const line = bytes.toString("utf8").trim();
        if (line) {
          const observed = context(line);
          if (observed) {
            ensure(
              start + newline + 1 >= minimum,
              "SESSION_EXECUTION_STALE",
              "Der letzte Sitzungskontext stammt aus einem früheren Aufruf; aktueller Ausführungsnachweis fehlt.",
              422,
            );
            return observed;
          }
        }
        if (end === 0) break;
      }
      remainder = combined.subarray(0, end);
      position = start;
    }
    const first = remainder.toString("utf8").trim();
    if (first) {
      const observed = context(first);
      if (observed) {
        ensure(
          minimum === 0,
          "SESSION_EXECUTION_STALE",
          "Der Sitzungskontext stammt aus einem früheren Aufruf; aktueller Ausführungsnachweis fehlt.",
          422,
        );
        return observed;
      }
    }
    throw new StudioError(
      "SESSION_EXECUTION_MISSING",
      "Bekannte Sitzung enthält keinen beobachtbaren turn_context.",
      422,
    );
  } finally {
    closeSync(descriptor);
  }
}
