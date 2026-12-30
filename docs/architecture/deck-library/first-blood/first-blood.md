# First Blood · Strategie der eigenen Deckliste

**Stand 30.12.2026 · Das Projekt ruht.** Phase 1 ist abgeschlossen.
Der erste Abschnitt von Phase 2 ist lokal integriert. Die untersuchten Fragen zum
zusätzlichen Deckwissen sind ausgewertet. Phase 3 hat nicht begonnen.

First Blood erklärt für Runner und Korp, wie die gewählte Liste gewinnen
kann, welche Karten zusammenwirken und was den Plan gefährdet. Wer ein
Deck für einen Bot auswählt, soll außerdem erkennen, welche Teile dieser
Strategie der Bot nachweislich beherrscht. Eine technisch spielbare Liste
kann eine Folge verlangen, die der Bot noch nie selbst aufgebaut hat.

## Was heute genutzt wird

| Bereich | Ergebnis und Grenze |
| --- | --- |
| Standarddecks und Editor | Für 139 Standardlisten und eigene Listen gelten dieselben Kriterien. Neben Siegwegen bleiben [Deckzweck](../deck-purpose-classification.md), [redaktionelle Anleitung](../standard-deck-guide-validation.md), Tempo und Schwierigkeit eigenständige Angaben. Keine davon misst die Gewinnchance. |
| [Deckauswahl](deckauswahl.md) | Bei ausdrücklich gewähltem Bot-Deck erscheint je führendem Weg „Unterstützt“, „Eingeschränkt“, „Nicht unterstützt“ oder „Ungeprüft“. Die technische Freigabe über `aiPlayable` bleibt getrennt. Die Anzeige selbst sperrt keine Partie. |
| [Sealed-Deckbau](../../../../packages/ai/src/sealed-deckbuild.ts) | Der Bot nutzt einzelne Kartenfunktionen für den Bau. Er prüft die fertige Liste mit `analyzeFirstBlood` und übernimmt Kartenanzahl und Agendapunkte in die Diagnose. |
| Spielender Runner | Der Abschlussplan erkennt den [sicheren Sofortsieg mit Faked Hit](nachweise.md#sofortsieg-mit-faked-hit) aus der aktuellen Stellung. Für die indirekte Suche gibt es nur einen lesenden Versuch. Eine ganze Trefferfolge ist nicht belegt. |
| Spielende Korp | Oldboy und Maestro verwenden bereits eigene Profile und das Playbook. Bei [Vapor Ops](nachweise.md#vapor-ops) kennen sie die Quelle und den Wertungspartner. Ein Vergleich beider Verwendungen durch Maestro steht aus. |

Die [reguläre KI-Eingabe](../../../../packages/ai/src/runtime/ai-decision-input.ts)
verwendet weiterhin die bisherigen Auswertungen. Weder der Hinweis vor dem
Start noch die phasenbezogenen Kartenrollen steuern die Zugwahl. Die
[bisherige strategische Absicht des Runners](../../../../packages/ai/src/runner-strategic-intent.ts)
kennt als primäres Ziel nur `runner.steal_agendas_default` oder
`runner.unknown`. Der Sofortsieg ist trotzdem möglich. Er beruht auf
einer Prüfung der Engine und funktioniert unabhängig von Deckname und
vorberechnetem Strategieprofil.

## Vom Deck zum Hinweis

### Kartenfakten

Der eigene Einstieg [`@netgrid/ai/first-blood`](../../../../packages/ai/src/first-blood.ts)
liest eine eigene editierbare Liste und den ausdrücklich gewählten
Regelkontext. Die Aufrufer bestimmen Pool und Format unabhängig von der
gespeicherten Vorliebe des Decks. Ein unbekanntes Verfolgungsprofil
bleibt offen. Die gemeinsame Deckprüfung unterscheidet gültige Listen,
unvollständige Entwürfe und nicht auswertbare Eingaben.

Kartenregeln und strukturierte KI-Hinweise liefern Wirkungen, Kosten,
Bedingungen und Funktionssignale. Bestehende Rangfolgen und redaktionelle
Taktiken begründen keine Kartenwirkung. Bei zufälligem Ziehen beziehen
sich die Chancen auf fünf Karten ohne Zurücklegen, Suche oder Neuziehen.
Für zwei benötigte Gruppen zählt die gemeinsame Ziehchance. Eine
gezogene Kombination kann noch zu teuer oder zu spät sein.

Der Katalog enthält vorberechnete Kartenfakten. Listen mit gleichem
Inhalt und Regelkontext teilen sich einen Eintrag.
Weder Deckname noch ID, Anleitung oder Kontozugehörigkeit sind Teil des Schlüssels.

Für Katalog und Editor gilt [derselbe Kontext](../../../../apps/web/app/api/decks/strategy-profile/first-blood-editor.ts).
Der Editor prüft das Listenformat mit sieben Agendapunkten als Vergleichsziel.
Partiepool und Verfolgungsprofil sind dort unbestimmt. Das gespeicherte
Poolkürzel kann historisch sein, etwa bei „Mobile Werkstatt“. Ein ausdrücklich
gewählter Partiepool ist dagegen verbindlich und ändert den Schlüssel.

Beim Öffnen des internen KI-Deckprofils prüft der
[Server](../../../../apps/web/app/api/decks/strategy-profile/first-blood-data.ts)
zuerst die aktuelle Eingabe. Er bildet den Schlüssel aus der normierten
Liste und den wirksamen Regeln, Karten- und Hint-Fassungen. Bei einem
Treffer verwendet er den Katalog oder bestätigt den letzten Befund im
[geöffneten Editor](../../../../apps/web/features/decks/deck-strategy-profile-request.ts).
Der Browser erhält nur die Zusammenfassung der eigenen Liste und sendet
zur Wiederverwendung nur deren Schlüssel neben dem aktuellen Deck.
Bei einer neuen Liste berechnet der Server die Fakten auf Anfrage.
Der Entwurfsstatus wird auch bei gleichem Schlüssel neu geprüft.
Ungültige Eingaben liefern Fehlergründe ohne alten Befund. Private Listen
werden nicht global zwischengespeichert. Die [Zugangsprüfungen](../../../../apps/web/app/api/decks/strategy-profile/first-blood-data.test.ts)
decken Konto, Gastbibliothek, Kopien und Import ab.

### Siegwege

`deriveFirstBloodPaths` ordnet die Fakten nach Ziel, Wegen, Bedarf,
Kartenverwendungen und Risiken. Jede Verwendung hat eigene Voraussetzungen.
Ausspielen, Aktivieren und Verbrauchen einer Karte können sehr verschiedene
Folgen haben. Derselbe Vorrat darf in einem Ablauf nur einmal verbraucht
werden. Die Abdeckung bleibt ausdrücklich unvollständig (`partial`).

Die [gemeinsame Einordnung](../../../../packages/ai/src/first-blood-strategy.ts)
unterscheidet starke Indizien für die Absicht, bedingte Wege und einzelne
Beiträge. Gibt es starke Indizien für genau ein Ziel, wird es Hauptziel.
Weitere bedingte Wege bleiben sichtbar. Bei mehreren gleichrangigen Zielen
bleibt der Vorrang offen. Ohne starke Indizien zeigen wir bedingte Kandidaten.
Einzelbeiträge, Kartenziehen und Einkommen begründen allein kein Ziel.

Diese Kriterien sind Annahmen der aktuellen Analyse. Die Engine entscheidet,
wann tatsächlich ein Sieg eintritt.

- **[Runner](../../../../packages/ai/src/first-blood-runner.ts).** Direkte
  Punkte gelten ab einem Fehlbetrag von höchstens einem Punkt als starkes
  Indiz. Für die Kombination zählen nur Einsätze mit genügend Connections
  für die erforderlichen Paare. Ein bereits starker direkter Vorrat wertet
  einen kleinen zusätzlichen Paarvorrat nicht automatisch auf. Ein
  eigener Run ist für diese beiden Beiträge entbehrlich. Ein gegnerischer
  Trace zählt nicht zum festen Vorrat. Zufallsertrag über HQ zusammen
  mit einer Belohnung für beide Zentralen stützt die Absicht auch bei
  offener Ausbeute. Für Erschöpfung müssen Abbau und erzwungenes Ziehen
  zusammenkommen, um als starkes Indiz zu gelten. Für Agendazugriff zählen
  mehrere Zugangsmittel mit Mehrfachzugriff, Punkteersatz oder ICE-Abbau.
- **[Korp](../../../../packages/ai/src/first-blood-corp.ts).** Eigene
  Tag-Quelle und mehr als eine Verwertungskopie stützen die Flatline-Absicht.
  Eine vorhandene Markierung kann eine fehlende Quelle ersetzen.
  Zugriffsschaden bleibt vom Zugriff abhängig. Für ein starkes Indiz
  zugunsten der Wertung zählen neben Agenden direkte Marker oder Transfer.
  Alternativ zählt ICE mit Run-Ende zusammen mit Mietkauf oder kostenlosem
  Rez nach Wertung. Allein aus Pflichtagenden oder gewöhnlichem ICE lässt
  sich der Vorrang gegenüber einem anderen Siegweg nicht ablesen.

### Publicity ohne Run

Bei TRQ 14 – Fixer erlauben zwölf Faked Hit einen direkten Weg zu sieben
Bad Publicity. Die sieben Einsätze kosten zusammen 35 Credits. Hirnschaden
senkt das Handlimit. Ein Chip erhöht es, neues Ziehen füllt nur die Hand.
Die Analyse erkennt deshalb Bedarf an Einkommen und Handlimit. Ob es sich
lohnt, jetzt N.E.T.O. zu aktivieren oder einen anderen Weg zu wählen,
entscheidet die Runner-Planung. Bei TRQ 17 mit Poisoned Water Supply
sind jeweils zwei installierte Connections nötig. Eine Zusage für Faked
Hit lässt sich darauf nicht übertragen.

### Tag und Schaden

Bei Express Shutdown kann Trojan Horse nach einem Agendadiebstahl im
vorigen Runner-Zug einen Tag ermöglichen. Scorched Earth und Punitive
Counterstrike können den Tag für Schaden nutzen. Ein Zugriff kann auch
unabhängig davon schaden. Bei Classic Tag ’n’ Bag übernimmt unter anderem
Urban Renewal die Verwertung. Deshalb ermittelt die Analyse für jede
Liste getrennt Quelle, Auslöser, Partner und Alternativen. Eine einmal
ausgeführte Folge bei Express Shutdown belegt keinen allgemeinen
Tag-und-Schaden-Plan.

### Bewertung für einen Bot

Die [gemeinsame Kurzfassung](../../../../apps/web/app/api/decks/strategy-profile/first-blood-plan.ts)
führt die erkannten Wege für Standardanleitung, Editor und Auswahl zusammen.
Erst `assessFirstBlood` prüft für den angegebenen Regelkontext und jedes
gewählte Profil die verfügbaren Belege. Ein vollständiger Weg verlangt
zusammenhängende Entscheidungen zu Aufbau, Übergang und Abschluss sowie
geeignete Gegenproben zum Ausweichen. Fehlt der Nachweis, bleibt der
Umfang ungeprüft. Darum sind die sechs vorbereiteten Faked-Hit-Siege
in den Details sichtbar, während der Gesamtweg bei Alpha / 14 Mantis
weiterhin als ungeprüft erscheint.

## Zuständigkeiten

- **First Blood** beantwortet Fragen zur eigenen Liste. Fehlendes
  Deckwissen muss sich an einer konkreten Entscheidung zeigen. Vor
  einer neuen Berechnung prüfen, was [bestehende Profile und Pläne](referenzfaelle.md#wer-die-bisherigen-berechnungen-verwendet)
  bereits liefern. Jede gemeinsame Auskunft einmal ableiten.
- **[Runner-Planung](../../ai/runner-plan-contracts.md)** verantwortet
  Beschaffung, Finanzierung, Reserven und den Wechsel zum Abschluss.
  **[Korp-Planung und Meister](../../ai/projekt-meister.md#zusammenarbeit-mit-first-blood)**
  verantworten Schutz, Wertungsfenster, Zulassung und Bewertung von
  Alternativen sowie Maestros Vorschau und Training. Die früheren
  Vorschläge FB-12 und FB-13 gehören in diese Bereiche. Die gemeinsame
  [Zug- und Kampagnenplanung](../../ai/turn-campaign-planner.md) bleibt
  für Fortsetzungen zuständig. Zusätzlichen Speicher erst begründen,
  wenn Neuberechnung in derselben Folgestellung nachweislich nicht genügt.
- **[Enemy](../../ai/projekt-enemy.md)** untersucht, was sich aus erlaubten
  Beobachtungen über die Gegenseite vermuten lässt. Dafür gibt First Blood
  weder die gegnerische Liste noch deren Profil heraus. Eine sichtbare
  Signalkarte beweist keine Deckklasse.
- **Die Rules Engine** bestimmt legale Aktionen, Kosten, Wirkung und
  Siegbedingungen. Im Spiel zählen nur die zulässige Sicht und die
  angebotenen Aktionen. Die Engine prüft jede eingereichte Aktion erneut.
  Bei identischer Sicht bleibt die Wahl von verborgenen Karten unabhängig.
  Das öffentliche Replay darf keine verdeckten Informationen preisgeben.

## Nachweise und Weiterentwicklung

Phase 1 (FB-01 bis FB-06) lieferte Referenzen, Kartenfakten, Siegwege,
Bot-Bewertung und Anzeige. Die unabhängige Prüfung führte zu Korrekturen
bei Zugriffsersatz und ICE-Unterstützung. Bei 44 von 65 Runner- und 41
von 74 Korp-Listen war ein eindeutiges Ziel erkennbar. Für viele einzelne
Karten blieb der Zweck offen.

Phase 2 (FB-07 bis FB-10 und die beiden Abnahmen in FB-14) trennte
Fehlentscheidungen von fehlendem Wissen. Bei 26 freien Entscheidungen
verbesserte sich die Wahl sechsmal, ausschließlich beim unmittelbaren
Abschluss. Die übrigen 20 blieben gleich. Für zusätzliches Deckwissen
ist auf beiden Seiten noch kein Spielvorteil nachgewiesen. Für Vapor Ops
entfällt die zusätzliche Listenberechnung aus FB-11.

Bei einer Wiederaufnahme zuerst entscheiden, ob die Runner-Planung den
Bedarf **vor** einer Suche feststellen und nach dem Aufdecken auf das
tatsächliche Angebot reagieren soll. Freiwilligen Erwerb und sinnvolle
Alternative bis zur Wirkung vergleichen. Die Finanzierung von Faked Hit
und Maestros Vergleich von Auszahlung und Transfer sind zurückgestellt.
Es gibt keinen laufenden Umsetzungsauftrag.

Phase 3 beginnt erst, wenn alle betroffenen Leser bei Runner, Oldboy
und Maestro umgestellt sind und ihre bisherigen Aufgaben nachweislich
übernommen wurden. Gleiche Ergebnisse,
beabsichtigte Änderungen und tatsächlichen Nutzen getrennt prüfen.
Keine alte Berechnung entfernen, solange ein Leser sie benötigt.

## Pflege und Quellen

Der [Kataloglauf](../../../../scripts/first-blood-catalog.ts) schreibt mit
`corepack pnpm generate:first-blood` die Fakten in
`data/decks/first-blood-v1.json` und die Kurzfassungen in
`apps/web/features/decks/standard-deck-plans.generated.ts`.
Bei Änderungen an Liste, Regeln oder Ableitung die betroffene Revision
prüfen und den [Pflegeablauf](../standard-deck-guide-validation.md#pflege-gate)
anwenden. `corepack pnpm check:first-blood` vergleicht beide Dateien mit
der aktuellen Berechnung. Fakten (`fb02-facts-v5`), Wege (`fb03-paths-v6`)
und Belege (`fb04-evidence-v4`) haben getrennte Fassungen. Eine neue
Belegfassung ersetzt keine Prüfung des betreffenden Softwarestands.

| Ergänzung | Wofür sie gebraucht wird |
| --- | --- |
| [Kartenrollen](kartenrollen.md) | Herleitung der Phasen, Kosten und Risiken aus zwei Partien und den Korp-Beispielen |
| [Referenzfälle](referenzfaelle.md) | Zuordnung der 24 Strategieziele, heutige Leser und Erwartungen für die [39 Testlisten](../first-blood-referenzlisten.json). Die beiden KI-Tests importieren die JSON-Datei direkt. |
| [Deckauswahl](deckauswahl.md) | Verbindliche Stufen, Bindung der Nachweise, Sichtregeln und Prüfstellen für die Oberfläche |
| [Nachweise](nachweise.md) | Vergleichsmethode, Ergebnisse, technische Grenzen und Gegenproben für weitere Änderungen |
| [Englisches Wiki](../../../wiki/Deck-building.md#deck-strategy-support) | Erklärung der Strategiehinweise für Spielende |
