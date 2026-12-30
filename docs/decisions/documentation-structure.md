# Dokumentationsstruktur von NETGRID

- Status: `accepted_current`
- Ursprüngliche Entscheidung: 2026-05-18
- Fortgeschriebener Stand: 2026-12-30
- Primärer Agent: `architecture-review-agent`

Diese Richtlinie legt fest, wo Wissen über NETGRID und seine Projekte
zu finden ist. Die [Aufbewahrungsrichtlinie](documentation-retention.md)
regelt, wie es aktuell bleibt und wann Unterlagen entfallen dürfen.

## Einstieg und Zuständigkeit

- Die [Dokumentationsübersicht](../README.md) erschließt die Fachbereiche
  und verweist auf den [Entwicklungsstatus](../entwicklungsstatus.md).
- Der Entwicklungsstatus beschreibt je Projekt in höchstens drei Sätzen
  das Ziel, den Stand und den nächsten Schritt und verlinkt die führende
  Projektseite. Er ändert sich nur, wenn ein Projekt beginnt, pausiert
  oder endet oder wenn sich sein nächster Schritt grundlegend ändert.
  Einzelne Pakete, Abnahmen und Integrationen stehen ausschließlich auf
  der Projektseite.
- Die jeweilige Bereichsübersicht verlinkt die dort geführten Projekte und
  gemeinsamen Verträge. Sie bleibt auch nach dem Projektabschluss der
  Einstieg in das Fachgebiet.
- Die [führende Projektseite](documentation-retention.md#ein-führendes-dokument-je-projekt)
  enthält den fachlichen Zusammenhang. Eine gemeinsam genutzte Regel
  wird an ihrer zuständigen Quelle gepflegt. Andere Seiten verlinken sie
  und erläutern nur ihre konkrete Auswirkung.

Bei einer Abweichung die zuständige Quelle anhand der aktuellen Verträge,
des Codes und der ausführbaren Prüfungen klären. Widersprüche dort
berichtigen und betroffene Verweise nachziehen.

## Projekt oder Einzeländerung?

Ein Vorhaben mit eigenem Ziel und eigenen fachlichen Entscheidungen erhält
von Beginn an genau eine führende Seite. Eine kleine Korrektur an einer
bestehenden Funktion gehört in deren vorhandene Beschreibung. Weitere
Chats, Arbeitsbranches oder Dot-Aufträge begründen keine weiteren
Projektseiten.

**Fachbereich wählen.** Maßgeblich ist die Aufgabe, die das Projekt für
Spielende, Betreiber oder Entwickler löst. Bei mehreren beteiligten
Komponenten die Seite dort führen, wo die übergreifenden Entscheidungen
zur Funktion getroffen werden. Ein mitbenutzter Editor oder Speicherort
bestimmt die Zuordnung nicht. Andere beteiligte Bereiche verlinken die Seite.

**Ordner wählen.**

| Situation | Ablage |
| --- | --- |
| Eine Seite reicht voraussichtlich aus | Direkt im zuständigen Fachbereich, etwa `<fachbereich>/<projekt>.md`. |
| Mehrere unmittelbar zusammengehörende Projektunterlagen sind vorhanden oder absehbar | Gemeinsamer Unterordner `<fachbereich>/<projekt>/` mit der führenden Seite `<projekt>.md` und den fachlich nötigen Ergänzungen. |
| Ein Spezialthema braucht eine ausführliche Referenz | Beim Projekt ablegen und von der führenden Seite mit Zweck und Fundort erschließen. |
| Mehrere Projekte nutzen denselben Vertrag oder Prüfablauf | Einmal im gemeinsamen Fachbereich oder unter `runbooks/` pflegen und aus den Projekten verlinken. |

Beispielsweise gilt die [Speicherung von Begegnungen](../architecture/live-match/encounter-storage.md)
für Constructed und Sealed. Die [Prüfung des Deck-Editors](../runbooks/deck-editor-local-check.md)
deckt beide ab. Für beide Aufgaben genügt jeweils eine gemeinsame Anleitung
oder ein gemeinsamer Vertrag.

## Zielbereiche

Alle Pfade in der Tabelle liegen unter `docs/`. Einen Bereich bei Bedarf
verwenden. Ein leeres Verzeichnis oder eine zusätzliche Übersichtsseite
für jedes Vorhaben ist entbehrlich.

| Bereich | Was gehört hierher? |
| --- | --- |
| [architecture/](../architecture/README.md) | Projektbeschreibungen im jeweiligen Fachbereich, geltende Architektur, Schnittstellen, Schichtgrenzen und fachliche Zielbilder |
| [decisions/](README.md) | Dauerhafte Grundsatzentscheidungen zu Produkt, Projekt, Quellen, Git und Dokumentation |
| [runbooks/](../runbooks/README.md) | Wiederholbare Prüfungen, Betrieb, Diagnose, Wiederherstellung und Wartung |
| [wiki/](../wiki/Home.md) | Englische Erklärungen und Anleitungen für Spielende und Betreiber |
| [source/](../source/README.md) und [spoiler/](../spoiler/README.md) | Originalquellen, Regelreferenzen und quellennahe Kartenlisten |
| [set-design/](../set-design/README.md) | Setentwurf und zugehörige Fachunterlagen gemäß den dortigen Vorgaben |
| [activities/](../activities/README.md) | Offene und laufende Arbeitspakete. `done/` dient dem kurzen Übergang beim Abschluss. |
| `reviews/` und `diagnostics/` | Aktuell benötigte Prüfberichte, Untersuchungen und Nachweise |
| `releases/` | Noch benötigte Releaseanforderungen, Freigaben, Prüfgrundlagen und Pläne |
| [entwicklungsstatus.md](../entwicklungsstatus.md) | Aktuelle Projekte, nächste Schritte und Links zu den führenden Seiten |
| `ui-designsets/` und `screenshots/` | Gültige Gestaltungsreferenzen und verwendete Bildschirmabbildungen |
| `Berichte/` | Lokale, unversionierte [Spiel- und Analyseberichte](documentation-retention.md#berichte) |
| `local/` | [Private Dokumentation](#private-dokumentation) im Hauptcheckout |
| [derived/](../derived/README.md) | Ausschließlich noch benötigte Altbestände bis zur Ablösung ihrer technischen Nutzung |

Für das Wiki die technische Quelle verlinken, soweit sie der Zielgruppe
zugänglich ist. Private Betriebsdetails bleiben im lokalen Bereich.
Die Veröffentlichung im GitHub-Wiki benötigt einen ausdrücklichen Auftrag.

## Private Dokumentation

Für nicht öffentliche Unterlagen gilt im **primären Checkout** dieselbe
fachliche Gliederung unter `docs/local/`. Eine Betriebsanleitung liegt
beispielsweise unter `docs/local/runbooks/`. Nur benötigte Ordner anlegen.
`docs/local/README.md` führt zu den privaten Projektseiten und nennt den
Sicherungsweg. Bei Arbeit in einem Worktree die Seite im Hauptcheckout
weiterführen. Dort auch den privaten Stand und offene Punkte pflegen.

Allgemeine Anleitungen bleiben im gemeinsamen Fachbereich. Private Seiten
verlinken sie und ergänzen die tatsächliche Installation, Prüfergebnisse und
lokale Entscheidungen. Versionierte Einstiege verweisen nur auf diese
Ablageregel. Sie müssen auch in einem frischen Klon funktionieren.
Zugangsdaten, Schlüssel, personenbezogene Daten und rohe Protokolle gehören
auch nicht in die private Dokumentation. Für Originalscans und Berichte
gelten ihre bisherigen Ablageorte.

Vor der ersten Ablage den Git-Ausschluss prüfen. `git check-ignore -v` muss
den vorgesehenen Dateipfad erfassen und `git ls-files -- docs/local` leer
bleiben. Der Ausschluss schützt weder bereits versionierte Inhalte noch
manuell zusammengestellte Archive. Private Unterlagen aus GitHub, Wiki,
Cloud-Übergaben und Releasepaketen heraushalten. Die
[lokale Sicherung](documentation-retention.md#private-dokumentation-sichern)
getrennt prüfen.

## Benennung

Namen sollen auch nach dem nächsten Release oder einem Wechsel der
Bearbeiter verständlich bleiben.

- Für neue dauerhafte technische Seiten kurze, sprechende Namen in
  Kleinbuchstaben mit Bindestrichen wählen. Beispiele sind `sealed.md`,
  `sealed-generator.md` und `encounter-storage.md`.
- Version, Stand und verantwortliche Rolle bei Bedarf im Dokument angeben.
  Paketnummern wie `S4`, Bearbeitungsphasen, Datumsangaben, Agentennamen
  und Zusätze wie `final` im dauerhaften Dateinamen vermeiden.
- Versionsgebundene Unterlagen, Releases, Messreihen und historische
  Originalquellen dürfen die für ihre Identifikation nötigen Angaben tragen.
  Vorgeschriebene Dateinamen und stabile Schnittstellen wie `README.md`,
  `AGENTS.md`, Wiki-Seitentitel, Activity-IDs und maschinell gelesene
  Datenpfade behalten ihre Konventionen.

## Bestehende Unterlagen einordnen

Neue und laufende Projekte nach diesen Regeln führen. Einen vorhandenen
Bestand bei der nächsten substanziellen Bearbeitung projektweise prüfen.
Zuerst die geeignete führende Seite bestimmen und Lücken schließen.
Bestehende Verzeichnisse nur bei konkretem Ordnungsbedarf umstellen.

Vor einer Verschiebung oder Umbenennung Verweise, Abschnittsanker und
technische Abhängigkeiten prüfen. Eingehende Links und relative Ziele
der verschobenen Seite im selben Commit anpassen. Bei Bedarf Skripte und
Tests einbeziehen. Anschließend die betroffenen Einstiege und Ziele prüfen.
Alte Pfade brauchen ohne konkrete technische Nutzung keine Weiterleitungsdateien.
Für entbehrliche Unterlagen gilt das [Löschverfahren](documentation-retention.md#löschverfahren).
