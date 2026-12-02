import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import type { AgentInput } from "./adapter.ts";
import { basicSketches, type BasicSketch } from "./basic-design.ts";
import type { WorkerResult } from "./contracts.ts";
import {
  BASIC_DESIGN_CARDS_PER_PART,
  basicDesignCapacity,
} from "./basic-design-capacity.ts";
import {
  BoundInputReader,
  type InputSourceBinding,
} from "./sdk-input-source.ts";
import { ensure, textValue, StudioError } from "./validation.ts";

export const BASIC_OUTPUT_TOOLS = [
  "save_design_cards",
  "design_output_status",
] as const;
const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

/** Attempts and runtime revisions may change; all actual input sources remain bound. */
function deliveryBinding(input: AgentInput): string {
  const copy = structuredClone(input);
  copy.task.inputHash = "";
  copy.task.attempt = 0;
  copy.task.sourceRevision = "";
  return digest(copy);
}
function compact(card: BasicSketch) {
  return {
    ...card,
    ...(card.comparisons
      ? {
          comparisons: card.comparisons.map(
            ({ refId, similarity, difference }) => ({
              refId,
              similarity,
              difference,
            }),
          ),
        }
      : {}),
  };
}
type SavedCard = ReturnType<typeof compact>;
type Parts = { taskId: string; bindingHash: string; cards: SavedCard[] };
export type BasicDeliveryEvidence = {
  receipt: string;
  partsHash: string;
  cards: SavedCard[];
};

/** A task-local submission outbox, never a project edit or an accepted design. */
export class BasicDesignOutput {
  readonly input: AgentInput;
  readonly file: string;
  readonly bindingHash: string;
  constructor(binding: InputSourceBinding) {
    new BoundInputReader(binding);
    this.input = JSON.parse(readFileSync(binding.sourceFile, "utf8"));
    ensure(
      ["perspective", "integration"].includes(
        this.input.basicDesign?.stage ?? "",
      ),
      "BASIC_DELIVERY_STAGE",
      "Teilabgaben gehören ausschließlich zu Grunddesign und Zusammenführung.",
      409,
    );
    this.bindingHash = deliveryBinding(this.input);
    this.file = path.join(
      path.dirname(path.dirname(binding.sourceFile)),
      "sdk-output-parts",
      `${this.bindingHash}.json`,
    );
  }
  private validate(cards: unknown): SavedCard[] {
    const targets = this.input.basicDesign!.scope.targets.filter((target) =>
      this.input.basicDesign!.targetIds.includes(target.id),
    );
    ensure(
      Array.isArray(cards) &&
        cards.every(
          (card) => object(card) && targets.some((t) => t.id === card.targetId),
        ),
      "BASIC_DESIGN_SCOPE_MISMATCH",
      "Teilabgabe enthält ein unbekanntes Ziel.",
      422,
    );
    return basicSketches(
      cards,
      targets.filter((target) =>
        cards.some((card) => card.targetId === target.id),
      ),
      this.input.referenceCardFacts ?? [],
    ).map(compact);
  }
  private read(): Parts {
    if (!existsSync(this.file))
      return {
        taskId: this.input.task.id,
        bindingHash: this.bindingHash,
        cards: [],
      };
    let value: unknown;
    try {
      value = JSON.parse(readFileSync(this.file, "utf8"));
    } catch {
      ensure(
        false,
        "BASIC_DELIVERY_INVALID",
        "Gespeicherte Teilabgabe ist nicht lesbar.",
        409,
      );
    }
    ensure(
      object(value) &&
        value.taskId === this.input.task.id &&
        value.bindingHash === this.bindingHash,
      "BASIC_DELIVERY_BINDING",
      "Teilabgabe gehört nicht zu diesem unveränderten Auftrag.",
      409,
    );
    return {
      taskId: this.input.task.id,
      bindingHash: this.bindingHash,
      cards: this.validate(value.cards),
    };
  }
  /** Earlier ideas are readable working material, never current submitted cards. */
  private previousCards(): SavedCard[] {
    const directory = path.dirname(this.file);
    if (!existsSync(directory)) return [];
    const cards = new Map<string, SavedCard>();
    const files = readdirSync(directory)
      .filter((name) => /^[a-f0-9]{64}\.json$/.test(name))
      .map((name) => path.join(directory, name))
      .filter((file) => file !== this.file)
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    for (const file of files) {
      let previous: Parts;
      try {
        previous = JSON.parse(readFileSync(file, "utf8")) as Parts;
      } catch {
        throw new StudioError(
          "BASIC_DELIVERY_INVALID",
          `Frühere Teilabgabe ist nicht lesbar: ${path.basename(file)}.`,
          409,
        );
      }
      ensure(
        object(previous) && typeof previous.taskId === "string",
        "BASIC_DELIVERY_BINDING",
        `Frühere Teilabgabe ohne Auftragsbindung: ${path.basename(file)}.`,
        409,
      );
      if (previous.taskId !== this.input.task.id) continue;
      ensure(
        Array.isArray(previous.cards) &&
          path.basename(file) === `${previous.bindingHash}.json`,
        "BASIC_DELIVERY_BINDING",
        `Frühere Teilabgabe ist beschädigt: ${path.basename(file)}.`,
        409,
      );
      for (const card of previous.cards)
        if (
          this.input.basicDesign!.targetIds.includes(card.targetId) &&
          !cards.has(card.targetId)
        )
          cards.set(card.targetId, card);
    }
    return [...cards.values()];
  }
  status(args: unknown = {}) {
    ensure(
      object(args) && Object.keys(args).every((key) => key === "targetIds"),
      "BASIC_DELIVERY_QUERY",
      "Statusabfrage unterstützt nur optionale Zielkennungen.",
    );
    const parts = this.read();
    const requested = args.targetIds;
    ensure(
      requested === undefined ||
        (Array.isArray(requested) &&
          requested.every(
            (id) =>
              typeof id === "string" &&
              this.input.basicDesign!.targetIds.includes(id),
          )),
      "BASIC_DELIVERY_QUERY",
      "Nur gebundene Ziele sind lesbar.",
    );
    const missingTargetIds = this.input.basicDesign!.targetIds.filter(
      (id) => !parts.cards.some((card) => card.targetId === id),
    );
    const previous = this.previousCards().filter((card) =>
      missingTargetIds.includes(card.targetId),
    );
    return {
      taskId: this.input.task.id,
      inputHash: this.input.task.inputHash,
      partsHash: digest(parts),
      deliveryPlan: basicDesignCapacity(
        this.input.basicDesign!.targetIds.length,
      ),
      nextTargetIds: missingTargetIds.slice(0, BASIC_DESIGN_CARDS_PER_PART),
      saved: parts.cards.map(({ targetId, workingTitle }) => ({
        targetId,
        workingTitle,
      })),
      previousDrafts: previous.map(({ targetId, workingTitle }) => ({
        targetId,
        workingTitle,
      })),
      missingTargetIds,
      ...(Array.isArray(requested)
        ? {
            cards: parts.cards.filter((card) =>
              requested.includes(card.targetId),
            ),
            previousCards: previous.filter((card) =>
              requested.includes(card.targetId),
            ),
          }
        : {}),
    };
  }
  save(args: unknown) {
    ensure(
      object(args) &&
        Object.keys(args).length === 1 &&
        Array.isArray(args.cards) &&
        args.cards.length > 0,
      "BASIC_DELIVERY_QUERY",
      "Teilabgabe benötigt ein nicht leeres cards-Array.",
    );
    ensure(
      args.cards.length <= BASIC_DESIGN_CARDS_PER_PART,
      "BASIC_DELIVERY_PART_TOO_LARGE",
      `Teilabgaben enthalten höchstens ${BASIC_DESIGN_CARDS_PER_PART} Karten; design_output_status liefert das nächste Paket.`,
      422,
    );
    // Validate the entire incoming part before touching an earlier valid part.
    const incoming = this.validate(args.cards);
    const parts = this.read();
    const merged = new Map(parts.cards.map((card) => [card.targetId, card]));
    for (const card of incoming) merged.set(card.targetId, card);
    parts.cards = this.input.basicDesign!.targetIds.flatMap((id) =>
      merged.has(id) ? [merged.get(id)!] : [],
    );
    mkdirSync(path.dirname(this.file), { recursive: true });
    const temporary = `${this.file}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporary, JSON.stringify(parts), { flag: "wx" });
      renameSync(temporary, this.file);
    } finally {
      if (existsSync(temporary)) rmSync(temporary);
    }
    return this.status();
  }
  resolve(
    result: WorkerResult,
    receipt: string,
  ): {
    result: WorkerResult;
    evidence: BasicDeliveryEvidence;
  } {
    ensure(
      result.proposal,
      "BASIC_DELIVERY_INVALID",
      "Abschlussquittung fehlt.",
      422,
    );
    const body = JSON.parse(result.proposal.body);
    const parts = this.read();
    const missing = this.input.basicDesign!.targetIds.filter(
      (id) => !parts.cards.some((card) => card.targetId === id),
    );
    ensure(
      body.kind === "basic_design_delivery" && body.partsHash === digest(parts),
      "BASIC_DELIVERY_BINDING",
      "Abschlussquittung bindet nicht die gespeicherten Teilabgaben.",
      422,
    );
    ensure(
      missing.length === 0,
      "BASIC_DESIGN_SCOPE_MISMATCH",
      `Grunddesign noch unvollständig; fehlende Ziele: ${missing.join(", ")}.`,
      422,
    );
    const integration = this.input.basicDesign!.stage === "integration";
    if (integration)
      ensure(
        ["iterate", "ready_for_human"].includes(body.next) &&
          typeof body.directives === "string",
        "BASIC_DESIGN_OUTPUT_INVALID",
        "Zusammenführung benötigt Entscheidung und Direktiven.",
        422,
      );
    const completed = {
      kind: integration
        ? "basic_design_integration"
        : "basic_design_perspective",
      summary: textValue(body.summary, "Zusammenfassung", 12000),
      cards: parts.cards,
      ...(integration ? { next: body.next, directives: body.directives } : {}),
    };
    return {
      result: {
        ...result,
        proposal: { ...result.proposal, body: JSON.stringify(completed) },
      },
      evidence: { receipt, partsHash: digest(parts), cards: parts.cards },
    };
  }
}

export const BASIC_OUTPUT_PROMPT = [
  `Grunddesign wird während der Arbeit verlustfrei in Teilabgaben gespeichert: Nutze netgrid_bound_input.save_design_cards mit {cards:[...]} für höchstens ${BASIC_DESIGN_CARDS_PER_PART} Karten je Aufruf. Bei ausführlichen Skizzen einzeln speichern. Entwickle den Gesamtzusammenhang des Auftrags, aber schreibe seine Karten schrittweise; keine große Sammelantwort am Schluss. Alle Felder und Vergleichsbelege aus basicDesign.protocol bleiben erhalten. Dies speichert ausschließlich deinen Vorschlag; es ändert keine Projektdateien und erteilt keine Freigabe. Bereits gespeicherte Karten dürfen gezielt ersetzt werden.`,
  "Beginne mit design_output_status. deliveryPlan nennt Paketgröße und Zeitfenster; nextTargetIds liefert das nächste konkrete Kartenpaket. Bearbeite und speichere dieses Paket, bevor du die nächsten Karten ausschreibst. Wiederhole bis missingTargetIds leer ist. Mit {targetIds:[...]} liest du gespeicherte Karten vollständig. previousDrafts und previousCards sind deine früheren eigenen Vorschläge bei geändertem Input. Diese erst gegen die aktuellen Quellen prüfen, bei Bedarf anpassen und dann neu speichern; sie zählen noch nicht als aktuelle Teilabgabe. Setze vorhandene Entwürfe und deine bisherige Vorarbeit fort. Nach einem unterbrochenen Turn nicht bei null anfangen oder alle Quellen erneut lesen, wenn ihr unveränderter Inhalt bereits in dieser Sitzung vorliegt.",
  "Liefere nach Speicherung ALLER gebundenen Karten ein kurzes WorkerResult-JSON. proposal.body enthält ausschließlich das JSON {kind:'basic_design_delivery',partsHash,summary} mit dem zuletzt gemeldeten partsHash; bei Integration zusätzlich next:'iterate'|'ready_for_human' und directives. Die vollständigen Karten werden unverändert aus deinen gespeicherten Teilabgaben übernommen und regulär geprüft. Wiederhole die Karten nicht in der Schlussantwort. Keine Teilabgabe als vollständigen Entwurf behaupten.",
].join("\n\n");
