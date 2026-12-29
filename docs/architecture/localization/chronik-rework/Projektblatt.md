# Chronik-Rework

Stand: 29.12.2026 · Status: teilweise umgesetzt, Gesamtabnahme offen

Diese Seite führt Ziel, Entscheidungen, Umsetzungsstand, offene Arbeit und
Abnahme des Chronik-Reworks. Sie gilt für alle beteiligten Chats, den
Arbeitsbranch und die Dot-Aufträge. Die
[Space-Arbeitsseite](https://chatgpt.com/space/page_d5b3f894530c81918eba02c26a361432)
erschließt die laufenden Aufträge; sie ist keine zweite maßgebliche
Projektbeschreibung. Technische Einzelregeln stehen im
[Ablaufvertrag](Ablaufvertrag.md) und im
[Präsentationsvertrag](../engine-presentation-boundaries.md).

## Ziel und Abgrenzung

Die Spielchronik soll jede zulässige öffentliche Folge vollständig,
verständlich und genau einmal darstellen. Zug, Run, Handlung und einzelne
Folge haben unterschiedliche Aufgaben. Zwei Runs auf dasselbe Fort bleiben
unterscheidbar. Innerhalb einer Handlung steht die Quelle einmal über den
geordneten Ergebnissen; einfache Meldungen bleiben einzeilig.

Offene Entscheidungen bleiben offen, bis ihr eigener Abschluss belegt ist.
Bereits ausgeführte Folgen und eigenständige Reaktionen bleiben erhalten.
Ein bloßes Schließen einer Ansicht erzeugt keine neue fachliche Meldung.
Alle relevanten öffentlichen Ergebnisse sollen später in einer Darstellung
stehen. Die Modi simple, medium und full entfallen erst nach dem
Vollständigkeitsnachweis. Zusätzliche Karteninformationen dürfen aufklappbar
bleiben.

Der Auftrag umfasst CHR-01 bis CHR-15 und die dafür nötigen Teilpakete.
Spielregeln, LegalActions, KI-Strategien, Sichtrechte, Zufallsverfahren,
Releases und Deployment gehören nicht zur Umstellung. Das technische
Journal bleibt vollständig; es wird nicht durch die sichtbare Chronik ersetzt.

## Aktueller Stand

| Gegenstand | Belegter Stand |
| --- | --- |
| Produktstand | CHR-11c.2 / FINAL-v4 auf der weiterhin gültigen Vorbasis `c29236255e0507285a6b1f549ab1c8de5afab0f1`; Paketprüfung siehe unten. Andere main-Änderungen werden getrennt erhalten und bewertet |
| Eigener Arbeitsbereich | `codex/chronik-rework` in `C:/Users/Lui/.codex/worktrees/chronik-rework/NETGRID`; main entwickelt sich durch andere Threads weiter |
| Gesamtgoal | Pausiert; keine Gesamtabnahme oder automatische Reaktivierung |
| Gesonderter Paketzyklus | Gesondert freigegebene Lieferprüfung alle 30 Minuten; operative Wiederaufnahme und Schedulerzustand führt das private Journal |
| Zuletzt geprüftes Produktpaket | [CHR-11c.2 · Nacharbeit 3 · P2](https://chatgpt.com/space/page_d1f05d1a73348191b64c6618b0d58915); FINAL-v4 lokal gezielt geprüft. Der private Nachweis und dieselbe Auftragsseite binden Abnahme, Commit und Integration; Lieferung allein bedeutet keine Abnahme |
| Nächstes Dot-Paket | [CHR-05b.1 · Private HQ-Durchsicht · P2](https://chatgpt.com/space/page_7c4ed23e62d481918aadf9338dfffcee) ist eingereiht; den Bearbeitungsstatus führt dieselbe Auftragsseite. Feste gesicherte Basis `6902efb364aac3e68e763537170da11c57b14b9d` / Baum `14470f3a5728cf6ee8ecfd3887762ea707699363`. Bestehende Quittungen und private Runner-Choice erhalten; separaten Nachbaralgorithmus durch gemeinsamen Ablaufowner ablösen. Umsetzung und lokale Abnahme stehen aus |
| Produktumfang | Chronikmodell ohne Tests: 138 Dateien, 26.645 Zeilen auf der festen Paketbasis (+209 gegenüber CHR-09b.2). Nach Abgleich mit main `6e8015dfd5`: 26.757 Zeilen, davon +209 eigenes Paket und +112 fremde Änderungen gegenüber 26.436. Ursprünglich 25.677; keine Einsparung durch dieses Paket |
| Gesamtabdeckung | Offen; zusätzliche Familien, Pilot-Gesamtabnahmen, Bediennachweise, Modusrückbau und Abschlussaudit dürfen nicht aus Einzelpaketen abgeleitet werden |

CHR-01 bis CHR-03 haben Bestand, Messbasis, strukturierte Zug-/Runzuordnung,
Lieferabgleich, öffentliche Bindungen und Sicht-/Transportproben geschaffen.
Zahlungs-, Ergebnislisten- und Rückbauarbeiten wurden vor dem weiteren
Familienausbau vorgezogen. Der fachliche Detailbestand mit Erzeugern,
Verbrauchern, Gegenproben und den jeweils belegten Teilabnahmen steht in der
[Migrationskarte](Migrationskarte.md). Eine zugeordnete Zeile bedeutet noch
keine erfolgreiche Umstellung der gesamten Familie.

**Bereits erfüllte Nutzerbeispiele.** CHR-05a.2 ist mit
`1cd0b184ae0d2659020329d9749c47127f631752` integriert:
Puls L-2 meldet das reine Ansichtsschließen nicht zusätzlich; tatsächliche
Messungsfolgen bleiben erhalten. Nur eine Kleinigkeit verwendet eine
gemeinsame Liste für tatsächlichen Creditgewinn, Ziehen und kostenlose
Wartung, offene Wahl sowie späteres Ziel oder Verzicht. Eine weitere
Kombination bekannter Folgen ist ohne Kartenzweig nachgewiesen. Diese Fälle
werden nicht erneut als offene Aufträge eingereiht.

Weitere abgenommene Bausteine umfassen gebundene Runzahlungen und
Rückversetzungen, den gemeinsamen Primäreinstieg, Ziehinstallation mit
Speicherwahl, Marker je öffentlichem ICE-Ziel, FIFO-Tagprävention,
Zugwechselhinweise sowie tatsächliche öffentliche Korp-Abgänge und
HQ-Abwürfe. Ihre Einzelabnahmen ersetzen weder die restliche
Familienmigration noch CHR-14/15.

### Zugstart-Würfelserie: gemeinsamer Ablauf und tatsächlicher Empfang

CHR-11c.2 verbindet das Angebot, Verzicht, einmalige tatsächliche Wurfserie,
Präventionsunterbrechung und das endgültige Ergebnis mit dem bestehenden
Ablaufowner. Die Herkunft wird vor Choice, Kosten und Zufallsziehung
gebunden. Ein tatsächlicher Tagempfang vor einer eigenständigen Schadens-
oder Rewardfortsetzung darf schon öffentlich belegt sein, ohne die Serie
nochmals auszuführen. Nur sein genau gebundener terminaler Beleg löst den
Zwischenstand ab. Unabhängige Agenda-, Schutz-, Credit- und Schadensfolgen
bleiben beim eigenen Owner sichtbar.

`projectChronicleSequences` stellt im vorhandenen Sammlerdurchlauf eine
neutrale Auskunft über Ereignisidentität, Reihenfolge, Versionsbindung und
Segmentkontinuität bereit. Akzeptierter Anfang in Revision 0 und erneuerter
Suffix in Revision 1 oder 2 bleiben gültig. Der fachliche Leser prüft nur
Quelle, Serie, Würfe, tatsächliche Menge und widersprüchliche Ansprüche.
Er führt keinen zweiten Kontinuitätsscan. Panel und Hinweise verwenden
dieselbe Auskunft. Beschädigte Belege, Lücken und fehlender Anfang werden
nicht zu einer vollständigen Folge ergänzt.

Die neue native Rückgabe FINAL-v4 ist an SHA256
`b32eefb9d4f38449954c53e056ec6b1c628e382052bba890e02348af946b1463`
und den ursprünglichen Ergebnisbaum
`dcbc790a049130468505ba58f15a9a7fc576b8e3` gebunden. Der lokale
Integrationskandidat erhält die konsolidierte Dokumentation und spätere
main-Änderungen; sein Baum ist deshalb gesondert im privaten Nachweis gebunden.
Die früheren Rückgaben sind keine abgenommenen Paketstände.

Lokal bestanden 10 gezielte Engine-, 10 Shared- und 18 Web-/Cuefälle sowie
die strikte Prüfung mit 29 expliziten Roots und 3.603 Programmdateien ohne
Diagnose. Dieselben zwei nativen Empfangs-/Schadensfälle wurden zusätzlich
mit automatischen Effekthinweisen an und aus nachgeprüft. Sie verwenden
tatsächliche öffentliche Ereignisse, kontrolliert zugewiesene Revisionen,
`chronicleDeliveries` und `actionCueWindow`; sie behaupten kein ausgeführtes
Browser-Undo. Panelproben decken DE/EN/FR, beide Spielersichten, Beobachter
und simple/medium/full ab. Badge- und direkte Tonbestätigungen bleiben
je tatsächlicher Folge einmalig. Die Engine-Fortsetzungen einschließlich
724-Schaden und 732-Reward wurden auf dem kombinierten Stand erneut gezielt
geprüft. Diese Nachweise ersetzen keine übrige Familien- oder Gesamtabnahme.

## Funktionsweise und Zuständigkeiten

1. **Engine:** Ein tatsächlich ausgeführter Übergang erzeugt typisierte
   Ergebnisse. Herkunft und Fortsetzung werden vor der ersten
   Unterbrechung gebunden. Kosten, Mengen, Ziele und Regeln bleiben beim
   zuständigen mechanischen Owner.
2. **Sicht und Lieferung:** Server und Web bestimmen den für den Empfänger
   zulässigen, autoritativ angenommenen Verlauf. Identische Lieferungen
   werden vor Verdichtung behandelt; Undo verwirft den ersetzten Suffix.
   Die Identität eines Ereignisses besteht aus Revision und Ereignisnummer.
   Verschiedene gültige Ereignisse müssen nicht dieselbe Revision haben.
3. **Gemeinsame Ablaufprojektion:** Öffentliche `chronicleParts` verweisen
   auf geschlossene typisierte Belege beziehungsweise tatsächliche
   `resolvedEffects` mit stabiler `effectId`. Der gemeinsame Sammler
   entscheidet Bindung, Kontinuität, Lücken und Widersprüche, ohne
   Karten-, Mechanik- oder Sprachwissen.
4. **Fachliche Leser und Ergebnisliste:** Leser prüfen ihren konkreten
   Beleg. Die gemeinsame Präsentation ersetzt nur nachweislich erledigte
   Fragen und erhält jede unabhängige Folge. Erst danach entstehen
   lokalisierte Texte, Kartenverweise und Darstellung.
5. **Live, Replay und Hinweise:** Sie verwenden dieselbe angenommene
   Ereignisgrundlage und Zuständigkeiten. Zusätzliche Badge-/Tonpfade
   dürfen denselben tatsächlichen Empfang nicht nochmals bestätigen.

Die vollständigen Bindungs- und Fehlerregeln führt der
[Ablaufvertrag](Ablaufvertrag.md); die Grenze zwischen Enginefakten,
Lokalisierung und Webausgabe der
[Präsentationsvertrag](../engine-presentation-boundaries.md).
[Öffentliche Ereignisse](../../engine/public-event-payload-architecture.md)
und [Sichtschutz](../../engine/hidden-information-architecture.md) bleiben
übergreifende Verträge.

Neue Karten kombinieren vorhandene Fakten und Belege. Ein neuer fachlicher
Beleg kann einen typisierten Erzeuger, einen geschlossenen Leser und eine
Übersetzung benötigen. Er erhält keinen eigenen Gruppierer, keine zweite
Ablaufverfolgung, keine Karten-ID-/Namens-/Label-Ausnahme, keine wachsende
Ergebnisfeld-Registry und kein Parsen fertiger Sätze. Gleiche Beträge oder
gleiche Quelldefinitionen beweisen keine gemeinsame Wirkung. Zwei echte
gleichlautende Handlungen bleiben zwei.

## Roadmap und Abnahme

Die Kennungen bezeichnen fachliche Arbeit, keine chronologische
Fertigstellungszusage. Innerhalb der noch offenen Familien werden kleine
zusammenhängende Teilpakete mit festem Stand, Gegenprobe und eigener
Abnahme geschnitten. Der aktuelle Einzelzuschnitt steht in der
Migrationskarte und auf dem jeweils einen laufenden Dot-Auftrag.

| Bereich | Verbindliches Ergebnis und Abschlussgrenze |
| --- | --- |
| CHR-01 | Alle bestehenden Wege von Engine über Sicht, Transport, Reconnect und Replay bis Panel/Hinweis/Optionen zuordnen; Messbasis und Zusatzfamilien bestimmen |
| CHR-02 | Gemeinsame fachliche Zuggrenzen und sprachunabhängige Zug-/Rungruppen; Aubrey-Runs gehören trotz end_turn-Zahlung zum bisherigen Runner-Zug |
| CHR-03 | Lieferung vor Verdichtung abgleichen; getrennte Ereignis-/Ablauf-/Folgenidentitäten, mehrere Bezüge je Ereignis und sichere Sicht einschließlich Vollstand, Delta, Zuschauer, Undo und Reconnect |
| CHR-04a/b | Pool-, Karten-, wiederkehrende, temporäre und Publicity-Zahlungen sowie unabhängige Gewinne einmalig belegen; Saldo und Marker sind keine weiteren Gewinne |
| CHR-05a | Gemeinsame Ergebnisliste und vollständige unabhängige Zusatzfolgen; Zahlungen/Gewinne bleiben Voraussetzung der Gesamtabnahme |
| CHR-05b/c | Angel Gibson mit 0/1/2 HQ-Karten und privater Einsicht; Ersatzteilkatalog mit zwei Funden, Pico-Installation, zweiter Karte auf der Hand und getrennter privater Folge |
| CHR-06 | Suche, Vorzeigen, Aufdecken, private Durchsicht, Mischen und Verbleib von null/einem/mehreren Funden |
| CHR-07 | Installation, öffentliche Zonenwechsel, Hosting, Speicher-/Reservewahl, Ersatz, Verzicht und tatsächlich gezahlte Kosten |
| CHR-08 | Markerart, öffentliches Ziel, Mutation und tatsächlicher Bestand neben Zahlung und eigenständigen Reaktionen |
| CHR-09 | Tatsächliche Zieh-/Ablagemengen, Teilmengen, offene Entscheidungen und private gegen öffentliche Kartenidentitäten |
| CHR-10 | Schaden, offene Prävention, Ersatz, Verbrauch, Rest, Quellentrash, Flatline und unabhängige Folgereaktionen |
| CHR-11 | Taggewinn/-entfernung, Prävention, Kosten, Verzicht und tatsächlicher Bestand; aktuell CHR-11c.2 |
| CHR-12 | Publicity-Änderung und Tausch beider Richtungen einschließlich Null und eigenständiger Gegenleistung |
| CHR-12.1–12.4 | Runstart/-ende/-umleitung/-sperre, ICE/Begegnung/Subroutinen, Zugriff/Alternativen/Trash sowie Fortschritt/Wertung/Raub/Tausch/Punkte |
| CHR-12.5–12.8 | Wartung/Zugbeginn/Einkommen, Trace/Gebote/Gegen-Trace, Auswahlbeginn/-abschluss/Würfel sowie Setup/Zeitablauf/Aktionsschuld/Spielende |
| CHR-12.9 | Aktionshinweise, Akteurspräfix, Quellen, sichtbare Folgen und direkte Audioentscheidung; Sprachtext darf keine Klassifizierung steuern |
| CHR-13 | Fachlich gleiche natürliche Begriffe und Mengen in DE/EN/FR; null, Singular und Plural |
| CHR-14a | Stummer Firefox: Live/Replay, breit/schmal, Fokus, Links, Tooltips, Klappzustand und Leseposition; alle früheren Detailergebnisse zugeordnet |
| CHR-14b | Erst nach vollständiger Abdeckung alte Modusumschalter und ausschließlich zugehörige Typ-/Speicher-/Replaypfade entfernen; unabhängige Einstellungen erhalten |
| CHR-15 | Bestand und Migrationskarte unabhängig neu abgleichen, dieselben Messszenarien wiederholen, technische Beschreibung abschließen und Gesamtreview bestehen |

### Vorgezogene Arbeiten während CHR-04a

CHR-12.9a/b (Korpus und Live-Hinweise), CHR-05a.1 (geordnete Ergebnisse),
CHR-05a.2 (gemeinsame Liste) und der nachfolgende CHR-12.9c-Rückbau wurden
vor dem weiteren Familienausbau vorgezogen. Die Zahlungs-/Gewinnabnahme
von CHR-04 sowie die Pilotabnahmen CHR-05b/c bleiben eigenständig.
CHR-12.9 bezeichnet Hinweise; `04a.12.9` ist ein eigener Zahlungsfall.

Nach Abschluss des laufenden CHR-11c.2 nur die nächste tatsächlich offene
Familie anhand der Migrationskarte auswählen. Bekannte Varianten verwenden
ihren gemeinsamen Owner. Die Reihenfolge darf keinen noch offenen Pfad
durch eine globale Fertigmeldung verdecken. Weitere bei der Bestandsaufnahme
belegte Wege gehören als Teilpakete in denselben Gesamtumfang.

## Prüfungen und entscheidende Gegenproben

Neue oder geänderte Mechaniken nativ über LegalActions und `applyAction`
bis zur erlaubten Sicht und tatsächlichen Chronik verfolgen. Native
Ausführung und Replay desselben Stands müssen denselben internen Endhash
liefern. Öffentlich wird kein StateHash als Bindung eingeführt.

Die folgenden ursprünglichen Gegenproben bleiben fachlich maßgeblich; die
alten Fehlerzahlen beschreiben ausschließlich ihre damaligen Stände
(`71b2b8307d`, nachgeprüft teils `8bcf8de266`, gegenüber Pilot D
`c567325660`). Sie sind keine Aussage über aktuelle Fehler:

| Gegenprobe | Eingabeart und bleibende Anforderung |
| --- | --- |
| Aubrey: zwei Archiv-Runs bei 2 Credits/0 Klicks | Nativer Verlauf mit Serverprojektion: Zahlung, beide Runs, tatsächlichen Zugabschluss und Folgewirkung korrekt zuordnen; Live und Replay gleich einklappen |
| Credit, HQ-Run, Abbruch, Credit | Kontrollierte Ereignisfolge: in DE/EN/FR je ein Zug-/Run-Schalter; die frühere französische Doppelgruppe sprachunabhängig beheben |
| Gefälschte Startbefehle: Ausspielen oder Zielwahl doppelt liefern | Native Ereignisse, künstlich wiederholte Lieferung: genau eine Handlung/Marke und konkretes ICE-Ziel; keine zweite Engineaktion oder beobachtete Serverdoppellieferung behaupten |
| Ersatzteilkatalog: zwei Funde und Pico | Nativer Übergang: zweite Karte bleibt auf der Hand, private Folge nur beim Runner; 80er-Fenster und verschobener Anfang dürfen Ergebnisse nicht verlieren |
| Publicity 2 gegen Credits 6 plus Pool 4→10 | Kontrolliert kombinierte öffentliche Belege: ein Gewinn; zwei tatsächlich unabhängige Gewinne zu 6 dagegen beide sichtbar |
| Erhaltener Anfang und erneuerter Suffix nach Undo | Unterschiedliche Revisionen verschiedener gültiger Ereignisse zulassen; verworfene Geschichte nicht wieder verbinden |
| Bedienung und Transport | Statisches HTML belegt keine WebSocket-Verbindung, Browserleseposition oder Tastaturbedienung; solche Nachweise gesondert führen |

Der ursprüngliche Pilotvergleich zeigte zusätzlich Typinkompatibilität beim
Zugriff auf `PublicGameEvent.stateHashAfter` trotz sauberer Textzusammenführung.
Die damaligen sieben Konfliktdateien sind keine aktuelle Konfliktliste.
Bei jeder Integration tatsächliche Überschneidungen und Verträge prüfen.
Historische Hashwerte zwischen verschiedenen Builds sind keine
Regressionsvorgabe.

Für jede betroffene Familie beide Spielersichten, Beobachter und DE/EN/FR
prüfen; bis CHR-14b auch die bestehenden Modi. Fehlender Anfang, interne
Lücke, widersprüchlicher Beleg, gleiche Quelle, echte zweite Aktion,
Duplikat und Undo sind getrennte Fälle. Die
[Testregeln](../../../runbooks/testing.md) führen die gezielte Auswahl.
Keine vollständigen lokalen Paket-/Workspace-Typechecks, breiten
Testsuiten oder großen CI-Läufe aus dem Umfang des Reworks ableiten.

## Messung und Erfolgskriterien

[Messung.md](Messung.md) enthält die reproduzierbare CHR-01b-Baseline für
`de6883531c` bei Produktcode `9414023c88`: Socket-Nachrichten,
Node-Projektions-/Renderzeiten und Erhebungsgrenzen. Vor CHR-15 dieselben
Szenarien mit gleicher Umgebung wiederholen. Sie belegen weder VPS-Last
noch Browserlaufzeit oder einen bereits erreichten Trafficvorteil.

An Übernahmepunkten physische TS/TSX-Zeilen einschließlich Leerzeilen und
Kommentaren unter `apps/web/features/chronicle/model` ohne Tests zählen.
Produktänderungen über alle Schichten, Tests/Hilfen, Kataloge und
Dokumentation getrennt bilanzieren. Fremde main-Änderungen nicht als
eigene Paketbilanz ausweisen. Verlagerung ist keine Einsparung.

Der letzte abgenommene Modellstand liegt noch 759 Zeilen über der
ursprünglichen Basis. Das Rückbauziel bleibt ein kleinerer Modellbestand
bei vollständiger Abdeckung; es ist keine Zusage von 5.000 Zeilen und
kein Ersatz für Korrektheit. Ein bloßer Zeilenrückgang beweist weder
weniger übertragene Daten noch kürzere Laufzeit.

## Arbeitsweise und Berechtigungen

- Genau ein eigener Worktree und Branch; vorhandene geprüfte Arbeit und
  fremde Änderungen erhalten. Ursprüngliche Startbasis ist
  `9414023c8829677125a33d9d64be299c9ee0c81b`.
- Nach jedem fachlichen Schritt und Teilpaket neuer unabhängiger,
  ausschließlich lesender Review. Bestätigte Mängel ursächlich beheben,
  geänderte Fassung gezielt prüfen und frisch nachprüfen lassen.
  Reviewer führen keine Datei-, Index- oder Space-Mutationen aus.
- Abgenommenen Paketstand lokal committen und mit seinem geprüften Baum
  sichern. Prüfergebnis, Scope, Grenzen und nächste Handlung müssen ohne
  Ursprungsdialog nachvollziehbar sein.
- Der freigegebene Dot-Zyklus umfasst Lieferung prüfen, gezielt testen,
  unabhängig abnehmen, lokal nach main übernehmen, normal origin/main
  pushen und genau ein nächstes kleines P2-Paket einreihen. Eine
  Dot-Lieferung ist noch keine lokale Abnahme. Ungeprüfte Kandidaten
  werden weder übernommen noch als Fortschritt gezählt.
- Vor Integration prüfen, ob der Commit bereits in main enthalten ist.
  Sonst aktuellen main im eigenen Worktree abgleichen, beide Absichten
  erhalten und nur betroffene Zusammenführungspfade gezielt nachprüfen.
- Der Zyklus erlaubt keinen Force-Push, neues Remoteziel, PR, Release,
  Deployment, Wiki-Push, breiten Lauf oder unbestätigten Löschvorgang.
  Dot erhält keine eigenen Integrations-, Push-, Zeitplan- oder
  Folgeauftragsrechte. Ein Nutzerstopp hat Vorrang.

## Offene Entscheidungen und Abschluss

Vier nach aktueller Erhebung ungenutzte Funktionen warten weiterhin auf
ausdrückliche Löschfreigabe:
`event-facts.ts::prepareEvent`, `actions.ts::describeAction`,
`event.ts::finishEvent` und
`access.ts::successfulRunCreditLossChronicleSummary`, jeweils unter
`apps/web/features/chronicle/model/`, samt danach ungenutzten Imports
und nötiger Entkopplung des weiter verwendeten EventFacts-Typs.
Eine frühere Freigabe anderer Dateien/Symbole gilt hierfür nicht.
Keine ganze Datei oder reine Typvorbereitung ist damit beauftragt.

Das Projekt ist erst abgeschlossen, wenn jeder bestehende Weg in der
Migrationskarte einen geprüften neuen Platz oder eine begründete
unveränderte Behandlung besitzt, sämtliche nötigen Familien und
Pilotabnahmen vorliegen, CHR-14/15 bestanden sind, die Messgrenzen klar
bleiben und ein neues unabhängiges Gesamtreview keine auftragsrelevanten
Mängel mehr findet. Ein grünes Teilpaket, eine Lieferung oder ein Bericht
erfüllt diese Grenze nicht.

## Ergänzende Unterlagen und Aufbewahrung

| Unterlage | Eigene aktuelle Aufgabe und Ende des Bedarfs |
| --- | --- |
| [Ablaufvertrag](Ablaufvertrag.md) | Gemeinsamer technischer Vertrag; bleibt während Implementierung und späterer Weiterentwicklung maßgeblich |
| [Migrationskarte](Migrationskarte.md) | Aktive Zuordnung von Erzeugern, Verbrauchern, Ersatzwegen und Restabnahmen; mindestens bis CHR-15 nötig |
| [Messung](Messung.md) | Reproduzierbare Ausgangsvergleichsmessung; bis zum Endvergleich und solange daraus Aussagen abgeleitet werden |
| [Laufende Dot-Aufträge](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c) | Auftrag, Rückgabe und lokale Abnahme des jeweiligen Pakets; nach Abschluss verwertbare Erkenntnisse hier beziehungsweise im zuständigen Vertrag pflegen |
| Privates `docs/Berichte/Chronik-Rework/Arbeitsstand.md` im Worktree | Detaillierte Abnahme- und Wiederherstellungsnachweise; aktueller Wiederaufnahmekopf statt vollständiger Chronik lesen |
| Private Originalpatches, fünf Stashes und Integritäts-/Prüf-/Übergabenachweise | Unabgenommene Arbeit, eindeutige Rückgaben und noch benötigte Abnahmen erhalten; vor späterer Entfernung aktuellen Bedarf prüfen |
| Privates ursprüngliches Auftragsbündel im Hauptcheckout | Der pausierte Goaltext verweist noch auf diese Eingangsunterlagen; bis zur Ablösung dieses Lesepfads erhalten. Für aktuelle Entscheidungen führt diese Projektseite |
| Private Architekturprüfung `Architekturpruefung-78e01b64bb.md` | Eigenständige Vergleichsmessung und Abhängigkeitsanalyse mit dokumentierten Grenzen; keine automatische Entfernung |

Die fortgeltenden Anforderungen und Gegenproben aus früheren Plan-,
Start- und Reviewunterlagen sind hier beziehungsweise in den technischen
Referenzen konsolidiert. Historische Fassungen versionierter Unterlagen
bleiben über Git nachvollziehbar. Neue Unterlagen brauchen eine eigene
aktuelle Aufgabe; die Bestandsprüfung wird spätestens bei CHR-15 erneuert.

Private Dokumentations-Prüffassungen und der konkrete Freigabe-/Linknachweis
dieser Konsolidierung bleiben bis zur Integration und Prüfung der neuen
öffentlichen Dokumentationseinstiege nötig. Danach ihren Bedarf erneut
prüfen; die heutige Pfadfreigabe erlaubt keine weitere pauschale Bereinigung.
