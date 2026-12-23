/**
 * Load test with AI matches against a separate instance of an installed
 * release. It needs only this file, Node 24 and the unpacked Linux package.
 * Data, accounts, ports and the token salt are temporary; the running game
 * service and its database are never opened.
 */
import { execFileSync, spawn } from "node:child_process";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { once } from "node:events";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { availableParallelism, cpus, loadavg, tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const HOST = "127.0.0.1";
const ORIGIN = "https://netgrid.example";
/** All public sets, so the random standard decks cover late expansions too. */
const CARD_POOL =
  "originalset_chrysalid-matrix_classic_maintenance-window_proteus_repeat-intrusion-patterns";
const REPLY_TIMEOUT_MS = 60_000;
const CHOICE_ATTEMPTS = 25;
const PRESENCE_MS = 10_000;
const MEMORY_POINTS = 24;
/** The run stops at once below this, long before the system would swap. */
const ABORT_FREE_MIB = 1024;

export const LIMITS = Object.freeze({
  humanP95Ms: 300,
  aiP95Ms: 2000,
  minFreeMiB: 2048,
  minSamples: 10,
});

export function percentile(values, share) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)];
}

/** Every reason why a stage misses the limits; an empty list means passed. */
export function stageProblems(stage, limits = LIMITS) {
  const problems = [];
  const slow = (name, series, limit) => {
    if (series.count < limits.minSamples)
      problems.push(`${name}: nur ${series.count} Messwerte`);
    else if (series.p95 > limit)
      problems.push(`${name}: 95 % erst nach ${Math.round(series.p95)} ms`);
  };
  slow("Spieleraktion", stage.human, limits.humanP95Ms);
  slow("KI-Zug", stage.ai, limits.aiP95Ms);
  const errors = Object.entries(stage.errors);
  if (errors.length)
    problems.push(
      "Fehler: " + errors.map(([code, n]) => `${code} (${n})`).join(", "),
    );
  if (stage.minFreeMiB < limits.minFreeMiB)
    problems.push(`nur ${Math.round(stage.minFreeMiB)} MiB RAM frei`);
  if (stage.aborted) problems.push(`abgebrochen: ${stage.aborted}`);
  return problems;
}

/** Two thirds of the last stage before the first miss, at least one match. */
export function recommendation(stages) {
  let highest = 0;
  for (const stage of stages) {
    if (stage.problems.length) break;
    highest = stage.matches;
  }
  return {
    highestPassed: highest,
    suggestedLimit: highest ? Math.max(1, Math.floor((highest * 2) / 3)) : 0,
    limitReached: stages.some((stage) => stage.problems.length > 0),
  };
}

/** Compares the last third with the middle one. The first third is left out,
 * because caches and the heap still settle there. Undefined: too few points. */
export function memoryTrend(points, key, { minMiB, share }) {
  if (points.length < 9) return undefined;
  const third = Math.floor(points.length / 3);
  const mean = (part, field) =>
    part.reduce((sum, point) => sum + point[field], 0) / part.length;
  const middle = points.slice(-2 * third, -third);
  const last = points.slice(-third);
  const before = mean(middle, key);
  const growthMiB = mean(last, key) - before;
  const hours = (mean(last, "minutes") - mean(middle, "minutes")) / 60;
  return {
    growthMiB,
    growthMiBPerHour: growthMiB / hours,
    suspicious: growthMiB > Math.max(minMiB, before * share),
  };
}

function patched(before, { set = [], remove = [] }) {
  const result = { ...before, ...Object.fromEntries(set) };
  for (const key of remove) delete result[key];
  return result;
}

/** Applies the compact updates of the web client, without the chronicle.
 * Undefined asks for a complete view, as a client does after a gap. */
export function applyUpdate(previous, message) {
  if (message.type === "state_update") {
    const { publicEvents: _, ...playerView } = message.payload.playerView;
    return { ...message.payload, playerView };
  }
  const { payload } = message;
  if (!previous || previous.matchVersion + 1 !== payload.matchVersion) return;
  if (message.type === "state_update_delta") return payload;
  const { sideFields, viewFields, stateVersion, ...binding } = payload;
  return {
    ...patched(previous, sideFields),
    ...binding,
    playerView: { ...patched(previous.playerView, viewFields), stateVersion },
  };
}

/** Prefers board development, so matches reach more than credits and passes. */
export function pickOffer(offers, random) {
  const weight = ({ type }) =>
    type === "end_turn"
      ? 1
      : /^(gain_credit|draw_card|start_run)$/.test(type)
        ? 3
        : 6;
  let ticket = random(offers.reduce((sum, offer) => sum + weight(offer), 0));
  return offers.find((offer) => (ticket -= weight(offer)) < 0);
}

export function pickSelection(choice, random) {
  const open = choice.options.filter((option) => option.selectable !== false);
  const maximum = Math.min(choice.maxSelections, open.length);
  const count =
    choice.minSelections +
    random(Math.max(0, maximum - choice.minSelections) + 1);
  const selected = Array.from(
    { length: Math.min(count, open.length) },
    () => open.splice(random(open.length), 1)[0],
  );
  return {
    choiceId: choice.choiceId,
    selectedOptionIds: selected.map((option) => option.id),
    ...(choice.corpIceRezPayment || choice.traceCorpPayment
      ? {
          selectedOptionAmounts: selected.map(({ metadata }) => {
            const available =
              metadata?.corpIceRezPaymentSource?.available ??
              metadata?.traceCorpPaymentSource?.maxAmount;
            if (!available) throw new LoadError("payment_without_amount");
            return 1 + random(available);
          }),
        }
      : {}),
  };
}

/** Diagnostic codes can carry a match ID, which must not reach the report. */
export function serverErrorName({ code, diagnosticCode }) {
  const detail = diagnosticCode?.replace(/match_[0-9a-f]+\w*/g, "*");
  return "server:" + code + (detail ? ":" + detail : "");
}

class LoadError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function seededRandom(seed) {
  let value = (seed * 2654435761 + 1) >>> 0;
  return (limit) => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return Math.floor((value / 2 ** 32) * limit);
  };
}

/** Aggregates only: no tokens, names, cards or match data reach the report. */
class Measurement {
  human = [];
  ai = [];
  health = [];
  freeMiB = [];
  errors = {};
  rejectedChoices = 0;
  finished = 0;
  bytes = 0;

  error(code) {
    this.errors[code] = (this.errors[code] ?? 0) + 1;
  }
}

/** One account on one simulated address, playing against the AI in a loop. */
class Player {
  constructor(index, context) {
    this.context = context;
    this.index = index;
    this.random = seededRandom(index + 1);
    // The server trusts the proxy header, so its limits apply per player.
    this.address = `10.77.${index >> 8}.${(index & 255) + 1}`;
    this.games = 0;
  }

  async request(route, body) {
    const response = await fetch(this.context.server + "/api/" + route, {
      method: "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        "x-forwarded-for": this.address,
        "x-forwarded-proto": "https",
        ...(this.auth
          ? {
              cookie: this.auth.cookie,
              "x-netgrid-csrf": this.auth.csrfToken,
            }
          : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REPLY_TIMEOUT_MS),
    });
    if (!response.ok) {
      const { error } = await response.json().catch(() => ({}));
      const detail = error?.diagnosticCode ?? error?.code ?? "";
      const name = route.replace(/[^/]*(\d|_)[^/]*/g, "*");
      throw new LoadError(`http_${response.status}:${name}:${detail}`);
    }
    return response;
  }

  async signIn(route, body) {
    const response = await this.request(route, body);
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    const { csrfToken } = await response.json();
    if (!cookie || !csrfToken) throw new LoadError("session_missing");
    this.auth = { cookie, csrfToken };
  }

  async play() {
    // Spread the starts, as people do not press the button together.
    await this.pause(this.random(15_000));
    while (!this.context.stopped) {
      try {
        await this.playMatch();
        this.context.measurement.finished += 1;
      } catch (error) {
        if (this.context.stopped) return;
        const code =
          error instanceof LoadError
            ? error.code
            : (error.cause?.code ?? error.name);
        this.context.measurement.error(code);
        await this.leaveMatch();
        await this.pause(3000);
      }
    }
  }

  pause(ms) {
    return delay(ms, undefined, { signal: this.context.stop.signal }).catch(
      () => {},
    );
  }

  /** A failed match still holds the account; the next one needs it free. */
  async leaveMatch() {
    this.socket?.close();
    if (!this.match) return;
    const { matchId, side, sessionToken } = this.match;
    this.match = undefined;
    await this.request(`matches/${matchId}/forfeit`, {
      side,
      sessionToken,
    }).catch(() => {});
  }

  async createMatch() {
    const side = (this.index + this.games) % 2 ? "corp" : "runner";
    const decks = {
      runnerDeckSnapshotId: "random_standard",
      corpDeckSnapshotId: "random_standard",
    };
    await this.request("account/beta", {
      action: "join",
      connectionId: `load-test-player-${this.index}`,
    });
    const response = await this.request("matches", {
      playMode: "human_vs_ai",
      humanSide: side,
      hostSide: side,
      isPublic: false,
      aiPacingMode: "paced",
      runnerDifficulty: "hard",
      corpDifficulty: "hard",
      ...(side === "runner"
        ? { corpAiVariant: this.games % 4 < 2 ? "oldboy" : "maestro" }
        : {}),
      settings: { cardPool: this.context.cardPool },
      participantADecks: decks,
      participantBDecks: decks,
    });
    this.games += 1;
    const { matchId, hostSessionToken } = await response.json();
    this.match = { matchId, side, sessionToken: hostSessionToken };
  }

  async connect() {
    this.state = undefined;
    this.failure = undefined;
    this.receipts = new Map();
    const socket = new WebSocket(
      this.context.server.replace("http:", "ws:") + "/ws",
      {
        headers: {
          origin: ORIGIN,
          cookie: this.auth.cookie,
          "x-forwarded-for": this.address,
        },
      },
    );
    this.socket = socket;
    socket.addEventListener("message", ({ data }) => {
      this.context.measurement.bytes += data.length;
      this.receive(JSON.parse(data));
    });
    const lost = () => {
      if (this.socket !== socket) return;
      this.failure ??= new LoadError("connection_lost");
      this.wake?.();
    };
    socket.addEventListener("close", lost);
    socket.addEventListener("error", lost);
    await this.until(() => socket.readyState === WebSocket.OPEN, socket);
    this.send("join_match", { ...this.match, stateDeltaVersion: 1 });
    await this.until(() => this.state);
  }

  send(type, payload) {
    this.socket.send(JSON.stringify({ type, payload }));
  }

  receive(message) {
    if (message.type.startsWith("state_update")) {
      const next = applyUpdate(this.state, message);
      if (next) this.state = next;
      else this.send("request_state_update", {});
    } else if (message.type === "action_receipt")
      this.receipts.set(message.payload.idempotencyKey, message.payload);
    // The receipt already reports a rejected action.
    else if (message.type === "error" && !message.actionIdempotencyKey)
      this.failure = new LoadError(serverErrorName(message.payload));
    this.wake?.();
  }

  /** Resolves with the arrival time of the message that met the condition. */
  async until(condition, opening) {
    const deadline = performance.now() + REPLY_TIMEOUT_MS;
    while (!condition()) {
      if (this.failure) throw this.failure;
      const left = deadline - performance.now();
      if (left <= 0) throw new LoadError("reply_timeout");
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, left);
        this.wake = () => {
          clearTimeout(timer);
          resolve();
        };
        opening?.addEventListener("open", this.wake, { once: true });
      });
    }
    if (this.failure) throw this.failure;
    return performance.now();
  }

  async playMatch() {
    await this.createMatch();
    await this.connect();
    const presence = setInterval(() => {
      if (this.socket.readyState === WebSocket.OPEN)
        this.send("player_clock_presence", { visible: true });
    }, PRESENCE_MS);
    try {
      this.send("player_clock_presence", { visible: true });
      while (!this.context.stopped) {
        const { matchStatus, winner, playerView, aiTurnPresentation } =
          this.state;
        if (matchStatus !== "active" || winner) break;
        if (aiTurnPresentation?.canAdvanceAi) await this.advanceAi();
        else if (playerView.legalActions.length) await this.act();
        else {
          const { matchVersion } = this.state;
          await this.until(() => this.state.matchVersion > matchVersion);
        }
      }
      this.match = undefined;
    } finally {
      clearInterval(presence);
    }
    const { socket } = this;
    this.socket = undefined;
    socket.close();
  }

  async advanceAi() {
    // The web client waits 650 ms, or 900 ms while it shows the last action.
    await this.pause(650 + this.random(250));
    if (this.context.stopped) return;
    const { matchVersion, playerView } = this.state;
    const started = performance.now();
    this.send("advance_ai", {
      knownStateVersion: playerView.stateVersion,
      knownMatchVersion: matchVersion,
      mode: "single_step",
    });
    const arrived = await this.until(
      () => this.state.matchVersion > matchVersion,
    );
    this.context.measurement.ai.push(arrived - started);
  }

  async act() {
    const [least, most] = this.context.thinkMs;
    await this.pause(least + this.random(most - least + 1));
    for (let attempt = 1; !this.context.stopped; attempt += 1) {
      const { matchVersion, playerView } = this.state;
      const offer = pickOffer(playerView.legalActions, this.random);
      const choice =
        offer.type === "resolve_choice" ? playerView.pendingChoice : undefined;
      const idempotencyKey = randomUUID();
      const started = performance.now();
      this.send("submit_action", {
        matchId: this.match.matchId,
        side: this.match.side,
        actionId: offer.actionId,
        clientKnownStateVersion: playerView.stateVersion,
        clientKnownMatchVersion: matchVersion,
        idempotencyKey,
        ...(choice
          ? { selectedChoices: pickSelection(choice, this.random) }
          : {}),
      });
      const arrived = await this.until(() => {
        const receipt = this.receipts.get(idempotencyKey);
        return (
          receipt &&
          (!receipt.accepted || this.state.matchVersion > matchVersion)
        );
      });
      const { accepted, errorCode } = this.receipts.get(idempotencyKey);
      this.receipts.clear();
      if (accepted) {
        this.context.measurement.human.push(arrived - started);
        return;
      }
      // A random set of picks or amounts can break a rule that no single
      // option shows. Every other rejection is an error.
      const retry =
        choice &&
        (choice.maxSelections > 1 ||
          choice.corpIceRezPayment ||
          choice.traceCorpPayment);
      if (!retry || attempt === CHOICE_ATTEMPTS)
        throw new LoadError(`rejected:${offer.type}:${errorCode}`);
      this.context.measurement.rejectedChoices += 1;
      await this.pause(250);
    }
  }
}

const processGone = ({ code }) => code === "ENOENT" || code === "ESRCH";

function processTable() {
  return readdirSync("/proc")
    .filter((name) => /^\d+$/.test(name))
    .flatMap((pid) => {
      const stat = readStat(`/proc/${pid}/stat`);
      return stat ? [{ pid: Number(pid), parent: Number(stat[1]) }] : [];
    });
}

/** Fields after the command name, which may itself contain spaces. */
function readStat(file) {
  try {
    const text = readFileSync(file, "utf8");
    return text.slice(text.lastIndexOf(")") + 2).split(" ");
  } catch (error) {
    // Processes and threads may end between listing and reading.
    if (processGone(error)) return undefined;
    throw error;
  }
}

/** Undefined once the server has ended, which its exit event reports. */
function processRssMiB(pid) {
  try {
    return memoryMiB(`/proc/${pid}/status`, "VmRSS");
  } catch (error) {
    // An ended process keeps its entry without memory until it is collected.
    if (processGone(error) || error.message === "load_test_memory_unavailable")
      return undefined;
    throw error;
  }
}

/** CPU seconds of the main thread, which plays all matches, and of the rest. */
function cpuSeconds(pid, ticks) {
  let main = 0;
  let others = 0;
  let threads;
  try {
    threads = readdirSync(`/proc/${pid}/task`);
  } catch (error) {
    if (processGone(error)) return undefined;
    throw error;
  }
  for (const tid of threads) {
    const stat = readStat(`/proc/${pid}/task/${tid}/stat`);
    if (!stat) continue;
    const seconds = (Number(stat[11]) + Number(stat[12])) / ticks;
    if (Number(tid) === pid) main += seconds;
    else others += seconds;
  }
  return { main, others };
}

function memoryMiB(file, name) {
  const line = readFileSync(file, "utf8").match(
    new RegExp(`^${name}:\\s+(\\d+) kB`, "m"),
  );
  if (!line) throw Error("load_test_memory_unavailable");
  return Number(line[1]) / 1024;
}

function storageMiB(data) {
  const folder = path.join(data, "runtime", "multiplayer");
  return (
    readdirSync(folder)
      .filter((name) => name.startsWith("netgrid.sqlite"))
      .reduce((sum, name) => sum + statSync(path.join(folder, name)).size, 0) /
    1024 ** 2
  );
}

/** Heap of the main thread after a full collection. SIGUSR1 opens Node's
 * inspector on loopback, for the temporary test server only. */
async function openHeapProbe(serverPid, findInspectorUrl) {
  process.kill(serverPid, "SIGUSR1");
  let url;
  for (let attempt = 0; !url; attempt += 1) {
    if (attempt === 40) throw Error("load_test_inspector_unavailable");
    await delay(250);
    url = findInspectorUrl();
  }
  const socket = new WebSocket(url);
  await once(socket, "open");
  let id = 0;
  const call = async (method) => {
    const request = ++id;
    const listening = new AbortController();
    const reply = new Promise((resolve, reject) => {
      socket.addEventListener(
        "message",
        ({ data }) => {
          const message = JSON.parse(data);
          if (message.id !== request) return;
          if (message.error) reject(Error("load_test_inspector:" + method));
          else resolve(message.result);
        },
        listening,
      );
      socket.addEventListener(
        "close",
        () => reject(new LoadError("server_exited")),
        listening,
      );
    }).finally(() => listening.abort());
    socket.send(JSON.stringify({ id: request, method }));
    return reply;
  };
  return {
    async usedMiB() {
      await call("HeapProfiler.collectGarbage");
      return (await call("Runtime.getHeapUsage")).usedSize / 1024 ** 2;
    },
    close: () => socket.close(),
  };
}

async function freePort() {
  const listener = createServer();
  listener.listen(0, HOST);
  await once(listener, "listening");
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return port;
}

function options(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      stages: { type: "string", default: "1,5,10,15,20,30" },
      minutes: { type: "string", default: "5" },
      warmup: { type: "string", default: "45" },
      think: { type: "string", default: "1.5,6" },
      workers: { type: "string" },
      "card-pool": { type: "string", default: CARD_POOL },
      out: { type: "string" },
      endurance: { type: "string" },
      hours: { type: "string", default: "3" },
    },
  });
  const numbers = (text) => text.split(",").map(Number);
  const endurance = values.endurance !== undefined;
  const stages = numbers(endurance ? values.endurance : values.stages);
  const minutes = endurance
    ? Number(values.hours) * 60
    : Number(values.minutes);
  const warmup = Number(values.warmup);
  const think = numbers(values.think);
  if (
    positionals.length > 1 ||
    (endurance && stages.length !== 1) ||
    !stages.every(
      (count, index) =>
        Number.isSafeInteger(count) &&
        count > (stages[index - 1] ?? 0) &&
        count <= 200,
    ) ||
    !(minutes > 0) ||
    !(warmup >= 0) ||
    think.length !== 2 ||
    !(think[0] >= 0 && think[1] >= think[0])
  )
    throw Error("load_test_arguments_invalid");
  return {
    release: path.resolve(positionals[0] ?? "/opt/netgrid/current"),
    endurance,
    stages,
    minutes,
    warmup,
    think,
    workers: values.workers,
    cardPool: values["card-pool"],
    out:
      values.out ??
      path.join(
        tmpdir(),
        `netgrid-lasttest-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
      ),
  };
}

const show = (value) => (value === null ? "–" : Math.round(value));

async function main() {
  if (
    process.platform !== "linux" ||
    process.versions.node.split(".")[0] !== "24"
  )
    throw Error("load_test_requires_linux_node24");
  const config = options(process.argv.slice(2));
  const build = JSON.parse(
    readFileSync(path.join(config.release, "build.json"), "utf8"),
  );
  const ticks = Number(
    execFileSync("getconf", ["CLK_TCK"], { encoding: "utf8" }),
  );
  const data = mkdtempSync(path.join(tmpdir(), "netgrid-load-test-"));
  const port = await freePort();
  const password = randomBytes(24).toString("hex");
  const env = {
    PATH: process.env.PATH,
    HOME: data,
    NETGRID_WEB_BASE_URL: ORIGIN,
    NETGRID_DATA_ROOT: data,
    NETGRID_SERVER_PORT: String(port),
    NETGRID_TOKEN_SALT: randomBytes(32).toString("hex"),
    ...(config.workers ? { NETGRID_AI_WORKERS: config.workers } : {}),
  };
  const stop = new AbortController();
  const context = {
    server: `http://${HOST}:${port}`,
    cardPool: config.cardPool,
    thinkMs: config.think.map((seconds) => seconds * 1000),
    measurement: new Measurement(),
    stop,
    get stopped() {
      return stop.signal.aborted;
    },
  };
  const abort = (reason) => {
    if (!context.stopped) stop.abort(reason);
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.once(signal, () => abort(signal));
  const log = [];
  let workerPool;
  let child;
  let serverPid;
  let heapProbe;
  let inspectorUrl;
  const memory = [];
  const stages = [];
  const loadBefore = loadavg()[0];

  try {
    execFileSync(
      process.execPath,
      ["runtime.mjs", "account-auth", "bootstrap", "loadadmin", "LoadAdmin"],
      {
        cwd: config.release,
        env: { ...env, NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD: password },
        stdio: ["ignore", "ignore", "inherit"],
        timeout: 60_000,
      },
    );
    child = spawn(process.execPath, ["runtime.mjs", "server"], {
      cwd: config.release,
      env,
      stdio: ["ignore", "pipe", "pipe"],
      // Ctrl+C reaches this script only; it then stops the server in order.
      detached: true,
    });
    for (const stream of [child.stdout, child.stderr]) {
      let rest = "";
      stream.setEncoding("utf8").on("data", (chunk) => {
        const lines = (rest + chunk).split("\n");
        rest = lines.pop();
        for (const line of lines) {
          if (line.includes('"ai_worker_pool"')) workerPool = JSON.parse(line);
          inspectorUrl ??= line.match(/Debugger listening on (ws:\S+)/)?.[1];
          log.push(line);
          if (log.length > 40) log.shift();
        }
      });
    }
    child.once("exit", () => abort("server_exited"));
    for (let attempt = 0; ; attempt += 1) {
      if (context.stopped || attempt === 240)
        throw Error("load_test_server_start_failed");
      const response = await fetch(context.server + "/health").catch(
        (error) => {
          if (error.cause?.code === "ECONNREFUSED") return undefined;
          throw error;
        },
      );
      if (response?.ok) break;
      await delay(250);
    }
    serverPid = processTable().find(({ parent }) => parent === child.pid)?.pid;
    if (!serverPid) throw Error("load_test_server_process_missing");

    const most = config.stages.at(-1);
    const admin = new Player(most, context);
    await admin.signIn("account/login", { loginName: "loadadmin", password });
    await admin.request("account/beta/admin", {
      action: "configure",
      settings: { limit: most + 5, aiMatchLimit: null },
    });
    const players = [];
    for (let index = 0; index < most; index += 1) {
      const invite = await admin.request("account/admin/invites", {});
      const { inviteToken } = await invite.json();
      const player = new Player(index, context);
      await player.signIn(`account/invites/${inviteToken}/accept`, {
        loginName: `loadtest${index + 1}`,
        password: randomBytes(24).toString("hex"),
      });
      players.push(player);
    }

    console.log(
      `NETGRID ${build.buildNumber} (${build.commit}), KI-Worker: ` +
        `${workerPool?.workers ?? "?"}, CPUs: ${availableParallelism()}, ` +
        `Last vor dem Start: ${loadBefore.toFixed(2)}`,
    );
    if (loadBefore > 1)
      console.log("Achtung: Der Rechner war vor dem Test nicht im Leerlauf.");
    console.log(
      `Dauer höchstens ${Math.ceil((config.stages.length * (config.minutes * 60 + config.warmup)) / 60)} Minuten. Abbruch mit Strg+C.\n`,
    );
    if (config.endurance) {
      heapProbe = await openHeapProbe(serverPid, () => inspectorUrl);
      console.log(
        "Minute | beendete Partien | belegt nach Aufräumen | Prozess gesamt | Datenbank",
      );
    } else
      console.log(
        "Partien | Spieleraktion 95 % | KI-Zug 95 % | KI-Züge/min | Hauptthread | übrige Threads | RAM frei",
      );

    const games = [];
    let playing = 0;
    for (const matches of config.stages) {
      while (playing < matches) games.push(players[playing++].play());
      // Errors while the new matches start count too, their timings do not.
      const rampErrors = context.measurement.errors;
      await players[0].pause(config.warmup * 1000);
      if (context.stopped) break;
      const measurement = new Measurement();
      measurement.errors = rampErrors;
      context.measurement = measurement;
      const started = performance.now();
      const cpuBefore = cpuSeconds(serverPid, ticks);
      const ownBefore = process.cpuUsage();
      let peakRssMiB = 0;
      const rssStartMiB = processRssMiB(serverPid);
      let rssEndMiB = rssStartMiB;
      let nextPoint = started;
      while (
        !context.stopped &&
        performance.now() - started < config.minutes * 60_000
      ) {
        const asked = performance.now();
        await fetch(context.server + "/health", {
          signal: AbortSignal.timeout(REPLY_TIMEOUT_MS),
        }).then(
          async (response) => {
            await response.arrayBuffer();
            measurement.health.push(performance.now() - asked);
          },
          () => measurement.error("health_failed"),
        );
        if (context.stopped) break;
        const free = memoryMiB("/proc/meminfo", "MemAvailable");
        measurement.freeMiB.push(free);
        const rss = processRssMiB(serverPid);
        if (rss === undefined) {
          abort("server_exited");
          break;
        }
        rssEndMiB = rss;
        peakRssMiB = Math.max(peakRssMiB, rss);
        if (heapProbe && performance.now() >= nextPoint) {
          nextPoint += (config.minutes * 60_000) / MEMORY_POINTS;
          const heapMiB = await heapProbe.usedMiB().catch((error) => {
            if (!(error instanceof LoadError)) throw error;
            abort(error.code);
          });
          if (heapMiB === undefined) break;
          const point = {
            minutes: (performance.now() - started) / 60_000,
            finishedMatches: measurement.finished,
            heapMiB,
            rssMiB: rssEndMiB,
            storageMiB: storageMiB(data),
          };
          memory.push(point);
          console.log(
            [
              point.minutes.toFixed(1).padStart(6),
              String(point.finishedMatches).padStart(16),
              `${show(point.heapMiB)} MiB`.padStart(21),
              `${show(point.rssMiB)} MiB`.padStart(14),
              `${show(point.storageMiB)} MiB`.padStart(9),
            ].join(" | "),
          );
        }
        if (free < ABORT_FREE_MIB) abort("memory_low");
        await players[0].pause(1000);
      }
      const seconds = (performance.now() - started) / 1000;
      const cpuAfter = cpuSeconds(serverPid, ticks);
      const cpuShare = (part) =>
        cpuBefore && cpuAfter
          ? ((cpuAfter[part] - cpuBefore[part]) / seconds) * 100
          : null;
      const own = process.cpuUsage(ownBefore);
      const series = (values) => ({
        count: values.length,
        medianMs: percentile(values, 0.5),
        p95: percentile(values, 0.95),
        maxMs: percentile(values, 1),
      });
      const stage = {
        matches,
        seconds,
        human: series(measurement.human),
        ai: series(measurement.ai),
        health: series(measurement.health),
        aiMovesPerMinute: (measurement.ai.length / seconds) * 60,
        finishedMatches: measurement.finished,
        rejectedRandomChoices: measurement.rejectedChoices,
        receivedMiB: measurement.bytes / 1024 ** 2,
        errors: measurement.errors,
        // 100 % is one full core.
        mainThreadPercent: cpuShare("main"),
        otherThreadsPercent: cpuShare("others"),
        loadGeneratorPercent: (own.user + own.system) / seconds / 10_000,
        minFreeMiB: Math.min(...measurement.freeMiB),
        serverRssMiB: { start: rssStartMiB, end: rssEndMiB, peak: peakRssMiB },
        ...(context.stopped ? { aborted: String(stop.signal.reason) } : {}),
      };
      stage.problems = stageProblems(stage);
      stages.push(stage);
      if (config.endurance)
        console.log(
          `\n${matches} Partien: Spieleraktion 95 % ${show(stage.human.p95)} ms, ` +
            `KI-Zug 95 % ${show(stage.ai.p95)} ms, ` +
            `RAM frei mindestens ${show(stage.minFreeMiB)} MiB`,
        );
      else
        console.log(
          [
            String(matches).padStart(7),
            `${show(stage.human.p95)} ms`.padStart(18),
            `${show(stage.ai.p95)} ms`.padStart(11),
            String(show(stage.aiMovesPerMinute)).padStart(11),
            `${show(stage.mainThreadPercent)} %`.padStart(11),
            `${show(stage.otherThreadsPercent)} %`.padStart(14),
            `${show(stage.minFreeMiB)} MiB`.padStart(8),
          ].join(" | "),
        );
      for (const problem of stage.problems) console.log("        ! " + problem);
      if (stage.problems.length) break;
      // Late replies of this stage belong to no measurement.
      context.measurement = new Measurement();
    }
    const serverLost = stop.signal.reason === "server_exited";
    abort("finished");
    for (const { socket } of players) socket?.close();
    await Promise.all(games);

    const trend = {
      heap: memoryTrend(memory, "heapMiB", { minMiB: 20, share: 0.1 }),
      rss: memoryTrend(memory, "rssMiB", { minMiB: 100, share: 0.1 }),
    };
    if (config.endurance)
      for (const [name, growth] of [
        ["Belegt nach Aufräumen", trend.heap],
        ["Prozess gesamt", trend.rss],
      ])
        console.log(
          growth
            ? `${name}: ${growth.growthMiB.toFixed(1)} MiB Änderung, ` +
                `${growth.growthMiBPerHour.toFixed(1)} MiB je Stunde – ` +
                (growth.suspicious
                  ? "VERDACHT auf ein Speicherleck"
                  : "kein auffälliger Anstieg")
            : `${name}: zu wenige Messpunkte für ein Urteil`,
        );
    const result = config.endurance ? undefined : recommendation(stages);
    if (result)
      console.log(
        result.highestPassed
          ? `\nHöchste bestandene Stufe: ${result.highestPassed} KI-Partien` +
              (result.limitReached ? "" : " (Grenze nicht erreicht)") +
              `\nVorschlag für die Servereinstellung: ${result.suggestedLimit}`
          : "\nKeine Stufe bestanden.",
      );
    if (serverLost) {
      process.exitCode = 1;
      console.log("Der Testserver endete vorzeitig:\n" + log.join("\n"));
    }
    const report = {
      schema: "netgrid-load-test-v1",
      measuredAt: new Date().toISOString(),
      build: { buildNumber: build.buildNumber, commit: build.commit },
      machine: {
        cpu: cpus()[0]?.model,
        cpus: availableParallelism(),
        ramMiB: memoryMiB("/proc/meminfo", "MemTotal"),
        node: process.version,
        loadBefore,
      },
      workerPool,
      settings: {
        endurance: config.endurance,
        stages: config.stages,
        minutes: config.minutes,
        warmupSeconds: config.warmup,
        thinkSeconds: config.think,
        cardPool: config.cardPool,
      },
      limits: LIMITS,
      stages,
      ...(config.endurance ? { memory, trend } : { result }),
    };
    writeFileSync(config.out, JSON.stringify(report, null, 2) + "\n");
    console.log("Ergebnisdatei: " + config.out);
  } catch (error) {
    if (log.length) console.error(log.join("\n"));
    throw error;
  } finally {
    abort("finished");
    heapProbe?.close();
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill("SIGTERM");
      // The launcher does not survive its server, so stopping that is enough.
      const force = setTimeout(() => {
        if (serverPid) process.kill(serverPid, "SIGKILL");
        else child.kill("SIGKILL");
      }, 15_000);
      await exited;
      clearTimeout(force);
    }
    rmSync(data, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
