import type { ArtifactRevision } from "./set-project.ts";
import type { PersonalSourceImage } from "./source-set-production.ts";
import type { SavedProductionWork } from "./shared-production.ts";
import type {
  SourceIntegrationContext,
  SourceIntegrationProof,
} from "./production-source-integration.ts";

export const productionStages = [
  "implementation",
  "illustration",
  "layout",
] as const;
export type ProductionStage = (typeof productionStages)[number];
export type CardProduction = {
  /** Canonical CardSpec set, never the Studio project's UUID. */
  setId?: string;
  /** Existing full card face; controller publishes only to personal. */
  personalImage?: PersonalSourceImage;
  /** Reserved by the controller before code is assigned, shared across active cards. */
  definitionId?: number;
  printing?: { printingId: string; collectorNumber: string };
  cleanupProblem?: string;
  sourceIntegration?: SourceIntegrationContext;
  faces?: { locale: "de" | "en"; imageUrl: string; sha256: string }[];
  artifact: ArtifactRevision;
  /** Proposed extension for a newly approved card; committed with the card. */
  skeletonRevision?: ArtifactRevision;
  editorialProposal?: {
    artifact: ArtifactRevision;
    reason: string;
    reviewTaskId: string;
  };
  editorialRevisions?: {
    previous: ArtifactRevision;
    currentHash: string;
    reason: string;
    reviewTaskId: string;
  }[];
  workspace: string;
  /** Bound stages may outlive their code checkout. */
  parallel?: true;
  privateLayout?: true;
  conflictFiles?: string[];
  /** A parked job retains its checkout even after releasing its execution slot. */
  workerCheckout?: string;
  requiredCheck?: string[];
  workerSlot?: number;
  sharedWorkspace?: true;
  savedWork?: SavedProductionWork;
  /** Durable metadata and evidence, independent of the temporary worktree. */
  jobDirectory: string;
  dataDirectory: string;
  sourceRepository: string;
  runtimeRepository: string;
  results: {
    stage: ProductionStage;
    taskId: string;
    summary: string;
    files: string[];
    checks: { args: string[] }[];
    sourceIntegration?: SourceIntegrationProof;
  }[];
};
export function stagesForProduction(
  production: CardProduction,
): readonly ProductionStage[] {
  return production.personalImage ? ["implementation"] : productionStages;
}
export type ProductionEvidence = {
  stage: ProductionStage;
  artifactHash: string;
  approvalHash: string;
  files: string[];
  faces?: CardProduction["faces"];
  sourceIntegration?: SourceIntegrationProof;
};

export function productionProtocol(stage: ProductionStage): string {
  const common =
    "Du führst die ausdrücklich menschlich freigegebene Karte tatsächlich aus. basicDesign.production bindet Originalrevision, Ziel-Checkout und Quellrepository. basicDesign.approval.note ist verbindlich. Lies die gebundene vollständige Karte, Freigabe und Fachberichte; ihre Mechanik nicht neu gestalten. Arbeite ausschließlich im zugewiesenen Checkout. Keine anderen Agenten oder Chats starten. Keine Server starten/stoppen, keine globalen Einstellungen, keinen Git-Commit/Merge/Push und keine Datenbanken ändern. Der Controller speichert die überprüften Dateien. Erhalte vorhandene Kartenänderungen. Wenn savedWork eine unterbrochene Vorarbeit bindet, prüfe zuerst git status und git diff --check. Löse übernommene Git-Konfliktmarker fachlich unter Erhalt beider Änderungsabsichten und vorhandener Karten. Erzeuge betroffene Register neu und prüfe den gemeinsamen Stand. Lies AGENTS.md und die für geänderte Pakete geltenden Regeln, einschließlich packages/ai/AGENTS.md vor jedem KI-Verhaltenspatch. Das hier ist der ausführende Produktionspfad; ältere Hinweise auf ausschließlich theoretische SDK-Worker gelten für diesen konkreten Auftrag nicht. Vollständige Quellen stehen weiter im netgrid_bound_input-Leser. Nutze ausschließlich die bereitgestellten netgrid_production-Werkzeuge für Projektdateien und Befehle: read_file (zeilenweise), write_file, edit_file (eindeutiger Originaltext), run_command {program: git|node|pnpm,args:[wörtliche Argumente ohne Shellquotierung]}, view_image und copy_image. Es gibt keinen direkten Shellauftrag. run_command läuft fest im zugewiesenen Checkout; Node und pnpm sind bereits eingerichtet. Für Dateiänderungen vorzugsweise write_file/edit_file verwenden. Lies nur die fachlich nötigen Quellen, nicht pauschal ganze Handbücher. Ein bereits vorhandener gleichwertiger generischer Karteneffekt benötigt keine Neuimplementierung; eine reine Quellenbindung verlangt keine zusätzlichen Tests, sofern vorhandene aussagekräftige Szenarien unverändert passen. ";
  const sharedSources =
    " Die gemeinsamen Regeln, Bild- und Rahmenfestlegungen stehen in sourceContexts aus dem gebundenen Quellrepository. Der Katalog docs/architecture/card-rules/card-authoring-sources.json ist auch der Einstieg für normale Kartenaufträge. Lies die für diese Stufe passenden Quellen: Regeln bei Implementierung, Setmotiv und Bildvorgaben bei Illustration, Rahmen-/Satzvertrag bei Layout. Abweichungen ausdrücklich benennen; veraltete Pilotbeschreibungen ersetzen keine aktuelle CardSpec oder Rahmenquelle. ";
  const work = {
    implementation:
      "Implementiere die Karte regulär in CardSpec, generischen Enginefähigkeiten und gegebenenfalls KI. Vorhandene Registrierungen und generische Effekte verwenden. Lies für Wiederverwendung und Erweiterung docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig. Benenne im vorhandenen Umsetzungs-/Prüfplan gemeinsamen Vertrag, Owner und betroffene Aufrufpfade. Neue mechanische Parameter durch Angebotsprüfung, Ausführung und bezahlte Fortsetzung weiterreichen und am gemeinsamen Owner mit passendem Parameter- und Gegenfall in den betroffenen Aufrufarten prüfen. Erlaubte Kombinationen unabhängiger Parameter auch dann prüfen, wenn aktuelle Karten nur einen Teil davon nutzen; Quellenort beispielsweise aus availability und nicht aus onEmpty binden. Hypothetische Zustandsänderungen brauchen neu abgeleitete Engine-Fakten über denselben Mutationsowner wie die Ausführung, mit expliziter Annahme, Quellen-/Options-/Versionsbindung und unknown ohne behauptete Zahlenwerte bei unvollständiger Sicht. Quotes des Ausgangszustands sind kein Nachherbeweis. Prüfe alle betroffenen Empfänger einschließlich relativer ICE-Abhängigkeiten, dynamischer Subroutinen und gehosteter Programme nach vollständigen Quellenkosten; ein lokales Zielprofil beweist keine Invarianz des Restpfads. Die allgemeine Mechanikerkennung trägt die vollständige Kostenunion; Wiederverwendung und Reparierbarkeit getrennt bewerten. Kostenfolgen wie der Verlust passiver Handkapazität durch Quellenabschaltung bereits vor der Wirkung quotieren. Bedingte Stärken mit Vorzeichen, Untergrenzen und Schutzwirkungen am gemeinsamen Engine-Ableitungsowner berechnen; keine eigene Stärkeformel in der KI. Einen tatsächlichen Plan-Kopf durch Kostenprüfung und Zugrestsuche bis zur nativen Ausführung nachweisen; ai_supported und Owner-Zuordnung allein genügen nicht. Freie Preise und Mengen bis zur nativen, nummerierten und DE/EN/FR-Präsentation sowie zur tatsächlichen Chronik mit Parametervarianten prüfen. Ein neuer Trigger verwendet vorhandene Wirkungs- und Ergebnisowner weiter. Eine neue Bedingung oder ein neuer Aufrufpfad ist keine reine Quellenbindung. basicDesign.production.definitionId ist die vom Controller über alle aktiven Karten reservierte Definition-ID und verbindlich zu verwenden. basicDesign.production.printing bindet außerdem Printing-ID und Sammlernummer; beide Werte exakt verwenden. Eine bereits regulär registrierte Karte behält ihre Definition-ID und Printing-ID. Eigene noch nicht integrierte Vorarbeit gegebenenfalls auf diese gebundene ID bringen; andere Karten unverändert lassen. Normale Restarbeit, noch fehlende Implementierung und zunächst rote Tests sind keine äußeren Blocker. Behebe die verantwortlichen Code- und Plananschlüsse und arbeite bis zur vollständigen geprüften Umsetzung weiter. Übernimm Titel, Untertitel, Regeltexte und Sprachumfang aus artifact.content.texts unverändert in die CardSpec; keine zusätzlichen Kartenübersetzungen oder stillen redaktionellen Änderungen. Die nötige UI- und Chroniklokalisierung in DE/EN/FR gehört weiterhin zum Auftrag. Hinterlege exakt studio:<artifact.artifactId>:<artifact.hash> als Studioquellenreferenz. Generiere die betroffenen Register mit den bestehenden Werkzeugen. Der generierte CardSpec-Importindex führt den Kartenbestand; neue gemeinsame Mechanikkenntnisse gehören in den zuständigen Regel- oder Architekturvertrag. Ergänze für eine einzelne neue Karte keinen eigenen Absatz in docs/codex/CODEX_STATUS.md; der Projektstatus wird am gemeinsamen Abschluss aktualisiert. Engine bleibt einzige Regelautorität; keine verdeckten Daten leaken. Schreibe wenige aussagekräftige Szenarientests für tatsächliche Wirkung und Grenzen. Erzeugt oder verändert die Karte eine Auswahl für eine KI-Seite, prüfe mindestens eine echte native chooseAiAction-Entscheidung an diesem Enginefenster und wende sie erfolgreich an. Reine Hint-/Metadatenprüfungen reichen dafür nicht. Eine formal gebundene Auswahl beweist noch keine fachliche Bewertung: Die Ressourcen- oder Strategieentscheidung gehört in den Bewertungsweg des bestehenden Fachowners, gemeinsame Choice-Helfer liefern nur Fakten und Bindungen. Für eine abwägbare optionale Zahlung auch einen begründeten Verzicht trotz ausreichenden Guthabens nativ prüfen. Bei installierten Reaktionsquellen den nativen Vorbereitungskopf vor Installation sowie Rezzen und gegebenenfalls Reparatur nachweisen. Typisierte Hintparameter über Generat und gemeinsames Semantikprofil bis zum bestehenden Fachowner verfolgen. Zugriffskosten, kostenlose oder wiederkehrende Zahlungen und zweckgebundene Mittel aus gemeinsamen Engine-Fakten lesen; den gewählten Choice-Preis auch in der aktuellen Zugprojektion binden. Bedingte Vorbereitung und aktuelle Reaktion behalten getrennte Zeitgrenzen. Fehlende Plan- oder Choice-Anschlüsse im vorhandenen Fachowner beheben; kein zusätzlicher Chooser und kein stiller Pass als Ersatz. Eine neue umfassende Strategie oder Balancepartien sind dafür nicht erforderlich. Auch ein Fachbericht ohne Auftrag für zusätzliche KI-Bewertung entbindet nicht von dieser nötigen Auswahlauflösung. Liefere checks:[{args:[konkrete pnpm-Argumente]}] für den kleinsten erforderlichen ausführbaren Test; der Controller führt diese selbst im Checkout aus. Akzeptierte Prüfformate sind pnpm-Testskripte, exec vitest run, exec node --test, typecheck, check:-Skripte oder exec tsc mit ausdrücklich angegebenem --noEmit. Verwende für die KI-Typprüfung die Argumente [--filter,@netgrid/ai,typecheck]; das Paketskript setzt den benötigten Node-Heap bereits selbst. Reine Format- und Gitprüfungen direkt ausführen und im reason dokumentieren, nicht in checks eintragen. Wähle die nach AGENTS.md erforderlichen fokussierten Tests und betroffenen Typprüfungen. Nachweislich unveränderte Fehler außerhalb dieser Änderung in zusätzlich ausgeführten breiten Checks gehören mit Datei und Prüfergebnis in den Bericht. Sie blockieren keine sonst vollständig geprüfte Kartenumsetzung; betroffene Fehler müssen behoben werden. Bilder, Bildmanifeste, Decklisten und Studioquellen in dieser Stufe nicht ändern.",
    illustration:
      "Entwickle den Bildbrief aus dem freigegebenen Motiv (nameRationale) und der aktuellen Wirkung. Berücksichtige einen vorliegenden separaten Bildbrief. Du allein entscheidest anhand der Dateien über Wiederverwendung oder Neuanfertigung und begründest das im Bericht. Prüfe die eigene bestehende Illustration dieser Karte in docs/ui-designsets/maintenance-window-studio/art/manifest.json. Betrachte vorhandene lokale Bilder zuerst mit netgrid_production.view_image. Wenn Motiv und neuer Karteninhalt weiterhin passen, verwende das Bild weiter und binde es ausdrücklich an die aktuelle Revision. Sonst erzeuge mit dem nativen image_gen__imagegen-Werkzeug eine originale passende Illustration. Kein API-/CLI-Ersatz, keine Platzhalter. Das eingebaute Bildwerkzeug ist freigegeben; es benötigt keinen zusätzlichen API-Schlüssel. Kopiere die tatsächliche Bilddatei aus dem Werkzeugergebnis mit netgrid_production.copy_image {source: tatsächlicher Bildpfad, path: relativer Zielpfad} in den Checkout. Erhalte passende Bildsprache; keine fremden Kartenrahmen, Logos oder Artworks. Speichere Prompt und Bild als neue Dateien und ergänze die bestehende Assetliste nur für diese Karte (cardId=artifact.artifactId, artifactHash=artifact.hash, title={de:artifact.content.texts.de.title,en:artifact.content.texts.en.title}). Die beiden title-Werte sind einfache Zeichenketten; keine vollständigen Textobjekte eintragen. Vorhandene andere Assets erhalten. Aktualisiere gegebenenfalls einen passenden vorhandenen Zuschnitt; erfinde keine erfolgreiche Bildprüfung. Erzeuge noch keine vollständigen Kartenbilder. checks:[] ist für diese Bildstufe zulässig; der Controller prüft PNG und Manifestbindung selbst.",
    layout:
      "Erzeuge die vollständigen deutschen und englischen Kartenbilder mit dem vorhandenen Renderer. Führe mit netgrid_production.run_command (program: node, args: layoutCommand ohne das erste Executable-Element) exakt die Argumentliste aus basicDesign.production.layoutCommand aus; kein eigener Raster- oder Textlayout-Ersatz. Der Snapshot und die Illustration sind bereits gebunden. Betrachte beide fertigen Kartenbilder mit netgrid_production.view_image und prüfe Textvollständigkeit, Zahlen, Lesbarkeit und Zuschnitt. Dokumentiere die Prüfung im Feld reason des JSON-Inhalts von proposal.body und dauerhafte Layoutbefunde in der über den Quellenkatalog gebundenen Layoutdokumentation. Die Illustrationsmanifeste und ihr brief-Feld bleiben in dieser Stufe unverändert. Ein dortiger Hinweis auf eine damals noch ausstehende Layoutprüfung beschreibt den Stand bei Illustrationserstellung und wird hier nicht redigiert. Behebe erforderliche Karten-spezifische Darstellungsprobleme in den vorhandenen Vorlagen; Inhalt und freigegebene Wirkung bleiben gleich. Die beiden Bilder müssen zum gebundenen Hash gehören. Ein Plan oder Renderbericht ersetzt die Dateien nicht. checks:[] ist hier zulässig; der Controller prüft beide fertigen PNGs und die Mindestschrift selbst.",
  }[stage];
  return (
    common +
    sharedSources +
    work +
    (stage === "illustration"
      ? ' Im isolierten Bildordner ist die Assetliste bei neuen Karten leer. Das Manifest enthält genau schemaVersion, setId und assets. Jeder Eintrag in assets hat exakt diese Felder: {"id":"eindeutige-kleinbuchstaben-und-ziffern-mit-bindestrichen","cardId":"<artifact.artifactId>","title":{"de":"<deutscher Titel>","en":"<englischer Titel>"},"artifactHash":"<artifact.hash>","status":"draft","file":"motiv.png","sha256":"<64 kleine Hexziffern der PNG-Datei>","promptFile":"motiv.prompt.txt","brief":"<Motiv und Gestaltung>"}. file und promptFile sind Dateinamen ohne Verzeichnisse. Keine weiteren Pfad- oder Größenfelder eintragen. Im isolierten Ordner (production.parallel) vor Einreichung mit run_command, program node, args ["check-art.mjs"] die Karte prüfen und alle gemeldeten Fehler beheben. '
      : "") +
    (stage === "implementation"
      ? ' Bei production.conflictFiles liegt im eigenen Checkout eine gesicherte Zusammenführung vor. Prüfe jede genannte Datei und verbinde die Absicht beider Seiten fachlich. Erhalte bereits integrierte Karten, löse alle Git-Markierungen, prüfe die angrenzenden Imports und Verzweigungen und lies vor KI-Änderungen packages/ai/AGENTS.md. Erzeuge betroffene Register und Hints über die Projektgeneratoren erneut, dann prüfe die kombinierte Umsetzung. Keine Git-Operationen an Branch oder Index. Die Freigabequelle muss in rules.references exakt als {source:"project_ruling",reference:"studio:<artifact.artifactId>:<artifact.hash>"} stehen. Eine gedruckte Originalquelle mit source:"card_text" bleibt bei Originalimporten ein eigener Beleg; der Studiohash ist die Projektfreigabe und erhält immer source:"project_ruling". '
      : "") +
    (stage === "implementation"
      ? " Wenn basicDesign.production.sourceIntegration vorhanden ist, liegt unter dessen relativeWorkspace eine eigene, gebundene Zusammenführung mit der aktuellen Hauptarbeitskopie. Lies diesen Kontext zuerst. Die ursprüngliche Kartenumsetzung bleibt im äußeren Checkout; ändere für diese Zusammenführung ausschließlich Dateien aus sourceIntegration.files innerhalb der separaten Integrationsarbeitskopie. sourceIntegration.conflictFiles benennt die markierten Textkonflikte. Löse die diff3-Markierungen durch eine fachliche Verbindung beider Änderungsabsichten, ohne fremde Arbeit oder Kartenwirkungen zu entfernen. Behebe auch nachgewiesene Zusammenführungsfehler in anderen bereits gebundenen Dateien aus sourceIntegration.files, etwa doppelte Imports; diese notwendigen Ursachenfixes gehören zum vorhandenen Umsetzungsauftrag und benötigen keine zusätzliche Freigabe. Unabhängige Quellen außerhalb dieses Umfangs bleiben unverändert. Lies vor KI-Anpassungen auch dort packages/ai/AGENTS.md. Erzeugte Register nicht von Hand auflösen. Vor eigenen Tests dieser Kopie die zu den benannten files gehörenden Register mit den bestehenden Generierungsbefehlen erzeugen; der Controller regeneriert sie anschließend erneut. Tests dieser Kopie mit pnpm --dir <relativeWorkspace> ausführen; der Controller führt anschließend alle angegebenen Prüfungen im tatsächlich zusammengeführten Projektstand aus und prüft nach sauberem Quellenfortschritt den aktualisierten Stand erneut. Behalte in files und checks die regulären Quellpfade und Prüfargumente des äußeren Checkouts. "
      : "") +
    ` Liefere das normale WorkerResult-JSON, proposal.body als JSON {kind:'basic_design_production',approvedDraftHash,approvalHash,stage:'${stage}',outcome:'complete',reason,files:[relative geänderte Quelldateien],checks:[{args:[Strings]}]}. Bei einem echten technischen Hindernis liefere outcome:'blocked' und den konkreten Grund. Keine fertige Umsetzung behaupten, wenn Dateien oder Prüfungen fehlen. reviewDecisions:[],localizations:null.`
  );
}
