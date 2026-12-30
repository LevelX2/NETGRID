# Dokumentation pflegen und aufbewahren

- Status: `accepted_current`
- Ursprüngliche Entscheidung: 2026-07-08
- Fortgeschriebener Stand: 2026-12-29
- Primärer Agent: `release-implementation-agent`

Im Arbeitsbaum von NETGRID zählt der aktuelle Nutzen einer Unterlage.
Die [Dokumentationsstruktur](documentation-structure.md) bestimmt ihren
Ablageort. Diese Richtlinie regelt für die private Version 0, wie Wissen
während eines Projekts erhalten bleibt und wie die Unterlagen zum Abschluss
geprüft werden. **Sie erteilt keine Löschfreigabe.**

## Ein führendes Dokument je Projekt

Für jedes Vorhaben mit eigenem Schwerpunkt von Anfang an genau eine
führende Seite bestimmen. Eine geeignete vorhandene Seite weiterführen.
Bereichsübersicht und [Entwicklungsstatus](../entwicklungsstatus.md) verweisen
darauf. Bei jeder Fortsetzung zuerst diese Seite lesen. Das gilt auch bei
einem Wechsel des Chats, des Worktrees oder des ausführenden Agenten.

### Was gehört auf die Projektseite?

Je nach Vorhaben die folgenden Fragen so beantworten, dass eine neue
Person die Arbeit ohne frühere Chats nachvollziehen und fortsetzen kann.
Die Gliederung darf sich nach dem Thema richten.

| Thema | Inhalt |
| --- | --- |
| Ziel und Motivation | Welches Problem wird für wen gelöst? |
| Umfang und Abgrenzung | Was ist vereinbart, was bleibt außerhalb des Projekts? Woran ist der Abschluss erkennbar? |
| Grundlagen | Welche fachlichen Vorgaben, Quellen und technischen Verträge gelten? |
| Entscheidungen | Welche Lösung wurde aus welchem Grund gewählt? Welche Abwägungen bleiben wichtig? |
| Funktionsweise | Wie führt ein typischer Anwendungsfall von der Eingabe zum Ergebnis? Wer ist für welche Schnittstelle verantwortlich? |
| Umsetzungsstand | Was ist bereits verfügbar, was noch geplant oder in Arbeit? |
| Ergebnisse und Nachweise | Was wurde mit welchem Stand geprüft? Was belegen die Ergebnisse und welche Prüfungen fehlen? |
| Grenzen und Risiken | Welche Fehlerfälle sind bekannt? Was muss bei Betrieb und Änderungen erhalten bleiben? |
| Offene Fragen und Ausblick | Welche Entscheidungen stehen aus? Was ist der nächste Schritt? Welche Ideen sind bislang nur Vorschläge? |
| Weitere Unterlagen | Wo liegen die weiterhin benötigten Quellen und Ergänzungen? Welchen Zweck erfüllen sie? |

### Pflege im Projektverlauf

1. **Beginn.** Ziel, Abgrenzung, Vorgaben und Abschlusskriterien festhalten.
   Übergreifende Verträge verlinken und ihre Auswirkung auf das Vorhaben
   erklären.
2. **Nach jeder Etappe.** Stand, Pläne und offene Punkte aktualisieren.
   Belegte Ergebnisse mit Quelle und Geltungsstand von Annahmen trennen.
   Überholte Aussagen ersetzen. Die zeitliche Abfolge bleibt in Git.
3. **Bei Übergaben und Dot-Rückgaben.** Ergebnisse prüfen und das weiterhin
   benötigte Wissen an der zuständigen Stelle einarbeiten. Ein Verweis auf
   einen Chat, einen Anhang oder eine Auftragsseite allein genügt nicht.
   Laufende Aufträge behalten ihre Arbeitsseiten für Bearbeitung und Abnahme.
4. **Bei vorläufigem oder endgültigem Abschluss.** Die führende Seite zur
   [fachlichen Abschlussbeschreibung](#fachliche-abschlussdokumentation)
   fortschreiben. Den Bestand prüfen und entbehrliche Unterlagen benennen.
5. **Bei späteren Erweiterungen.** Dieselbe Seite wieder aufnehmen, den
   neuen Umfang abgrenzen und die betroffenen Nachweise aktualisieren.

## Fachliche Abschlussdokumentation

Sobald ein Modul, ein Bereich oder eine größere Funktion einen nutzbaren
Stand erreicht, muss die Beschreibung den erreichten Zustand selbstständig
erklären. Das gilt auch für einen vorläufigen Abschluss. Die Seite darf
auf Englisch verfasst sein.

Den Zweck und die tragenden Entscheidungen erläutern, einen typischen
Ablauf durch die beteiligten Komponenten verfolgen und die für Betrieb und
Weiterentwicklung wichtigen Grenzen festhalten. Auf Befehle, Fachverträge
und ausführbare Prüfungen direkt verweisen. Die verbleibenden offenen
Entscheidungen und fehlenden Nachweise als solche kennzeichnen.

Im Regelfall genügt die fortgeschriebene Projektseite. Sie ersetzt
getrennte Konzept-, Umsetzungs- und Abschlussfassungen. Eine zusätzliche
Unterlage bleibt, wenn sie eine eigenständige Aufgabe erfüllt. Auf der
Projektseite Fundort und Zweck nennen. Bei befristetem Bedarf festhalten,
wann er endet. Gemeinsame Fachverträge, Originalquellen, Betriebsdaten und
vorgeschriebene Nachweise behalten ihre eigenen Aufbewahrungsregeln.

## Bestand prüfen

Zum Abschluss für jede projektspezifische Unterlage klären, wer oder was
sie noch braucht. Die verbleibenden Unterlagen und die zur Entfernung
vorgeschlagenen Dateien mit kurzem Grund nennen. Dafür genügt die
Bestandsaufnahme im Abschlussbericht an den Nutzer. Eine zusätzliche
dauerhafte Inventarliste ist entbehrlich.

### Behalten

- Aktuelle Übersichten, führende Projektseiten, fachliche und technische
  Verträge einschließlich Sicherheitsregeln sowie gültige Entscheidungen.
- Eigenständige technische Referenzen, mathematische Grundlagen oder
  Vergleichsmessungen, die bei Änderungen erneut gebraucht werden.
- Wiederverwendbare Prüf- und Betriebsanleitungen und eigene Erklärungen
  für andere Zielgruppen, etwa die [englischen Wiki-Seiten](../wiki/Home.md).
- Originalquellen, aktive Roadmaps, offene und laufende Activities sowie
  aktuell benötigte Release- und Freigabeunterlagen.
- Weiter gepflegte Datenbestände und erforderliche Freigabe-, Prüf- und
  Wiederherstellungsnachweise. Reviews bleiben, solange eine Prüfung,
  Entscheidung, Statusaussage oder Bedingung für die spätere Ablösung
  darauf angewiesen ist.
- Große generierte Rohberichte nur im Repository halten, wenn Code,
  Tests, Freigabeprüfungen oder Skripte sie tatsächlich verwenden.

### Zur Entfernung vorschlagen

Nach Übernahme der Ergebnisse und Wegfall der letzten aktuellen Nutzung
kommen insbesondere folgende Dateien infrage.

- Ersetzte Entwürfe, doppelte Fassungen, historische Designstudien und
  reine Zwischenstände.
- Abgeschlossene Detailpläne, Vorprüfungen, Umsetzungsprotokolle,
  Migrationsunterlagen und erledigte Activities ohne offene Bedingung.
- Frühere Reviews, Audits und Korrekturberichte ohne laufende Nachweisfunktion.
- Überholte Selbstspiel-, Seed-, Snapshot-, Replay-, Benchmark- und
  Trace-Serien sowie generierte JSON-, CSV- oder Markdown-Berichte ohne
  weitere Verwendung. Die besonderen Regeln für [Berichte](#berichte)
  und geschützte Nachweise beachten.

Git hält die Historie versionierter Dateien. Ein zusätzlicher Bestand
unter `docs/archive/`, eine Sammelchronik oder eine Monatszusammenfassung
ist dafür nicht erforderlich.

### Gesondert prüfen

Aktive Verweise, eine unklare Funktion oder der einzige vorhandene Nachweis
einer Entscheidung, Freigabe oder Wiederherstellung erfordern eine
Inhaltsprüfung. Bei ungeklärtem Bedarf die Datei erhalten und die offene
Frage mit dem Nutzer klären. Der Dateiname allein entscheidet weder über
das Behalten noch über die Entfernung.

Ein Beispiel ist die [Classic-Deckfixture](../derived/classic-high-share-editable-decks-2026-07-01.json).
Sie bleibt trotz der auslaufenden Ablage unter `docs/derived/` so lange
erhalten, wie der [Decktest](../../packages/decks/src/index.test.ts)
sie einliest.

## Private Dokumentation sichern

Für die [private Ablage](documentation-structure.md#private-dokumentation)
gelten dieselben Regeln für führende Seite, Nachweise, Pflege und
Löschfreigaben. Der lokale Einstieg übernimmt die Funktion von
Bereichsübersicht und Projektstatus. Git enthält für diese Seiten keine
Historie.

Nach Änderungen einen eigenen, datierten Stand auf einem zweiten lokalen
Datenträger sichern. Den relativen Aufbau erhalten, die Kopie anhand der
Dateiliste und Prüfsummen mit der Quelle vergleichen und den Einstieg vom
Ziel lesen. Fundort, Verfahren und Grenzen im lokalen Einstieg festhalten.
Bei einer Wiederherstellung zuerst separat prüfen und neuere Fassungen
erhalten. Vor Rechnerwechsel oder Bereinigung die Sicherung nachweisen.
Vor Einbindung in bestehende Aufgaben auch deren weitere Ziele prüfen.
Eine lokale Sicherung gibt keine Übertragung in die Cloud frei.

## Berichte

Paarungs-, Metaserien- und Selbstspielberichte sowie zugehörige
Korrekturberichte liegen unabhängig von der Spielzahl lokal unter
`docs/Berichte/`. Die üblichen Paarungs- und Metaserienberichte über
40 Spiele bleiben erhalten. Für Ablage, Nachweise und Sicherung gilt
das [Runbook zur Evidence-Registry](../runbooks/ai-selfplay-evidence-registry.md#berichtsablage-ohne-regelmäßigen-mailversand).

Entwicklungs-, Umstellungs-, Implementierungs-, Übergabe- und
Einzelpartie-Korrekturberichte begründen nach Abschluss für sich allein
keine zusätzliche Aufbewahrungspflicht. Gültige Regeln und Erkenntnisse
in die zuständige Dokumentation übernehmen. Offene Fragen auf der
führenden Seite oder als aktuelle Aufgabe sichern. Benötigte Nachweise
erhalten und unklaren Bedarf mit Lui anhand des Inhalts klären.

## Löschverfahren

1. **Umfang bestimmen.** Konkrete Pfade, Zweck und Ergebnis der
   Bestandsprüfung benennen. Prüfen, ob Erkenntnisse und offene Aufgaben
   an der zuständigen Stelle gesichert sind.
2. **Abhängigkeiten suchen.** Eingehende Links, Abschnittsanker und
   technisch gelesene Pfade prüfen. Dazu zählen `AGENTS.md`, Projektstatus,
   Übersichten, `package.json`, Skripte, Pakete, Apps, Daten, Tests und
   dynamisch zusammengesetzte Pfade. Historische Protokolle dürfen
   frühere Pfade als solche nennen.
3. **Freigabe prüfen.** Nur die für diesen Umfang ausdrücklich vom Nutzer
   bestätigten Dateien entfernen. Ohne Freigabe die Kandidaten benennen
   und erhalten. Eine Freigabe für andere Bestände gilt hier nicht.
4. **Zusammenhängend ändern.** Betroffene Verträge, Übersichten und
   Verweise im selben Commit aktualisieren. Erst dann die freigegebenen
   Altdateien entfernen. Ohne aktuelle technische Nutzung entfallen
   Weiterleitungsdateien.
5. **Ergebnis kontrollieren.** Diff und Löschliste abgleichen, geänderte
   Links und betroffene technische Abhängigkeiten prüfen. Entfernte und
   gegebenenfalls zurückgestellte Dateien mit Grund melden.

Zusätzlich gelten [AGENTS.md](../../AGENTS.md#bereinigung) und das
[Cleanup-Runbook](../runbooks/netgrid-cleanup.md#abschluss-und-integrierte-worktrees).
Unversionierte oder fremde Arbeit, laufende Server und Builds, private
Quellen, Zugangsdaten, Registry, Backups und benötigte Berichte schützen.
Vor dem Entfernen einer Sicherung uncommitteter Arbeit ihre weitere
Verwendung klären. Git kann unversionierte Dateien nicht wiederherstellen.
