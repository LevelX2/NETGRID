import { execFileSync, spawn } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  realpathSync,
  existsSync,
  copyFileSync,
} from "node:fs";
import path from "node:path";
import { homedir } from "node:os";
import { ensure } from "./validation.ts";

export const PRODUCTION_SERVER = "netgrid_production";
export const PRODUCTION_TOOLS = [
  "read_file",
  "write_file",
  "edit_file",
  "run_command",
  "view_image",
  "copy_image",
] as const;
const quote = (value: string) => "'" + value.replaceAll("'", "''") + "'";
// All SDK tool servers and the controller spawn separate PowerShell processes.
// A named OS mutex is released with the process, including interrupted runs.
export function windowsProductionCheck(
  args: string[],
  command: string,
): string {
  if (!args.some((arg) => /^(?:typecheck(?::.*)?|tsc(?:\.cmd)?)$/.test(arg)))
    return command;
  return [
    "$ErrorActionPreference = 'Stop'",
    "$gate = [System.Threading.Mutex]::new($false, 'Local\\NETGRID-Studio-TypeScript')",
    "try {",
    "  [void]$gate.WaitOne()",
    "  try {",
    command,
    "  } finally { $gate.ReleaseMutex() }",
    "} finally { $gate.Dispose() }",
  ].join("\n");
}
// pnpm executes each package script in its own directory. A relative cache
// therefore stays local to both package and worker, including grouped filters.
export function studioCheckArguments(args: string[]) {
  if (args.at(-1) !== "typecheck" || args.length < 3 || args.length % 2 === 0)
    return args;
  const packages = new Set([
    "@netgrid/shared",
    "@netgrid/cards",
    "@netgrid/engine",
    "@netgrid/ai",
  ]);
  for (let i = 0; i < args.length - 1; i += 2)
    if (args[i] !== "--filter" || !packages.has(args[i + 1]!)) return args;
  return [
    ...args,
    "--incremental",
    "--tsBuildInfoFile",
    ".netgrid-studio.tsbuildinfo",
  ];
}

// A path overlap is a warning, not a merge decision. Only compare committed
// upstream changes with files touched here, never read another worker's edits.
export function productionOverlaps(workspace: string, source: string) {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8", windowsHide: true });
  const head = git(source, "rev-parse", "HEAD").trim();
  if (head === git(workspace, "rev-parse", "HEAD").trim()) return [];
  const upstream = new Set(
    git(workspace, "diff", "--name-only", "-z", "HEAD", head, "--").split("\0"),
  );
  return git(workspace, "diff", "--name-only", "-z", "HEAD", "--")
    .split("\0")
    .filter(
      (file) =>
        file &&
        upstream.has(file) &&
        !file.includes("/generated/") &&
        !file.endsWith("-generated.json"),
    );
}
export class ProductionTools {
  workspace: string;
  sourceRepository?: string;
  constructor(workspace: string, sourceRepository?: string) {
    if (sourceRepository) this.sourceRepository = sourceRepository;
    this.workspace = realpathSync(workspace);
  }
  file(value: unknown, write = false): string {
    ensure(
      typeof value === "string",
      "PRODUCTION_PATH_INVALID",
      "Konkreter Projektpfad fehlt.",
      422,
    );
    const file = path.resolve(this.workspace, value);
    const relative = path.relative(this.workspace, file);
    ensure(
      relative &&
        !relative.startsWith("..") &&
        !path.isAbsolute(relative) &&
        !relative.startsWith(".git"),
      "PRODUCTION_PATH_INVALID",
      "Datei muss im beauftragten Checkout liegen.",
      422,
    );
    if (write) {
      let parent = path.dirname(file);
      while (!existsSync(parent)) parent = path.dirname(parent);
      const actual = path.relative(this.workspace, realpathSync(parent));
      ensure(
        !actual.startsWith("..") && !path.isAbsolute(actual),
        "PRODUCTION_PATH_INVALID",
        "Schreibziel darf keiner Verknüpfung aus dem Checkout folgen.",
        422,
      );
      if (existsSync(file)) {
        const target = path.relative(this.workspace, realpathSync(file));
        ensure(
          !target.startsWith("..") && !path.isAbsolute(target),
          "PRODUCTION_PATH_INVALID",
          "Dateiverknüpfung verlässt den Checkout.",
          422,
        );
      }
    }
    return file;
  }
  async call(name: string, args: Record<string, unknown>) {
    if (name === "read_file") {
      const lines = readFileSync(this.file(args.path), "utf8")
        .replaceAll("\r\n", "\n")
        .split("\n");
      const start = Number(args.startLine ?? 1),
        count = Math.min(Number(args.lineCount ?? 160), 500);
      ensure(
        Number.isInteger(start) &&
          start >= 1 &&
          Number.isInteger(count) &&
          count > 0,
        "PRODUCTION_READ_INVALID",
        "Zeilenbereich ist ungültig.",
        422,
      );
      return {
        text: lines.slice(start - 1, start - 1 + count).join("\n"),
        startLine: start,
        totalLines: lines.length,
        nextLine: start - 1 + count < lines.length ? start + count : null,
      };
    }
    if (name === "write_file" || name === "edit_file") {
      const file = this.file(args.path, true);
      ensure(
        typeof args.text === "string",
        "PRODUCTION_TEXT_INVALID",
        "Dateiinhalt fehlt.",
        422,
      );
      let text = args.text;
      if (name === "edit_file") {
        ensure(
          typeof args.oldText === "string" && args.oldText.length > 0,
          "PRODUCTION_TEXT_INVALID",
          "Eindeutiger Originaltext fehlt.",
          422,
        );
        const original = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
        ensure(
          original.split(args.oldText).length === 2,
          "PRODUCTION_EDIT_AMBIGUOUS",
          "Originaltext muss genau einmal in der Datei vorkommen.",
          409,
        );
        text = original.replace(args.oldText, () => text);
      }
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, text, "utf8");
      return { path: args.path, written: true };
    }
    if (name === "view_image" || name === "copy_image") {
      let source: string;
      if (name === "view_image") source = this.file(args.path);
      else {
        ensure(
          typeof args.source === "string",
          "PRODUCTION_IMAGE_INVALID",
          "Bildquelle fehlt.",
          422,
        );
        source = realpathSync(args.source);
        const generated = path.resolve(
          process.env.CODEX_HOME ?? path.join(homedir(), ".codex"),
          "generated_images",
        );
        const relative = path.relative(generated, source);
        ensure(
          relative && !relative.startsWith("..") && !path.isAbsolute(relative),
          "PRODUCTION_IMAGE_INVALID",
          "Bildquelle muss aus dem eingebauten Bildwerkzeug stammen.",
          422,
        );
      }
      const bytes = readFileSync(source);
      ensure(
        bytes
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
        "PRODUCTION_IMAGE_INVALID",
        "Tatsächliche PNG-Datei erforderlich.",
        422,
      );
      if (name === "view_image") return { image: bytes.toString("base64") };
      const target = this.file(args.path, true);
      mkdirSync(path.dirname(target), { recursive: true });
      copyFileSync(source, target);
      return { path: args.path, copied: true };
    }
    ensure(
      name === "run_command" &&
        ["git", "node", "pnpm"].includes(String(args.program)) &&
        Array.isArray(args.args) &&
        args.args.every((arg) => typeof arg === "string"),
      "PRODUCTION_COMMAND_INVALID",
      "Projektbefehl benötigt git, node oder pnpm und eine Argumentliste.",
      422,
    );
    let executable =
      args.program === "node" ? process.execPath : String(args.program);
    let parameters = args.args as string[];
    if (args.program === "pnpm") parameters = studioCheckArguments(parameters);
    const overlap =
      this.sourceRepository && args.program === "pnpm"
        ? productionOverlaps(this.workspace, this.sourceRepository)
        : [];
    if (args.program === "pnpm" && process.platform === "win32") {
      executable = "powershell.exe";
      parameters = [
        "-NoProfile",
        "-Command",
        windowsProductionCheck(
          parameters,
          `& corepack pnpm ${parameters.map(quote).join(" ")}; exit $LASTEXITCODE`,
        ),
      ];
    } else if (args.program === "pnpm") {
      executable = "corepack";
      parameters = ["pnpm", ...parameters];
    }
    return await new Promise((resolve, reject) => {
      const child = spawn(executable, parameters, {
        cwd: this.workspace,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
      let output = "";
      child.stdout.on("data", (data) => (output += data));
      child.stderr.on("data", (data) => (output += data));
      child.on("error", reject);
      child.on("close", (code) =>
        resolve({
          exitCode: code,
          output: output.slice(-24000),
          ...(overlap.length
            ? {
                overlap,
                notice:
                  "Auch im Produktionsstand geändert. Beide Änderungen bei der Übergabe berücksichtigen. Keine eigenständige Git-Integration.",
              }
            : {}),
        }),
      );
    });
  }
}
