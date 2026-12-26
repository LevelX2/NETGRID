# Project Lion – Kapselung und Ausführungsstapel der NETGRID Engine

Stand 26.12.2026 · Projektplan und Abnahmen · Auch unter **Engine Lion** und **Projekt Lion** zu finden

**Project Lion ist mit allen fünf Korrekturen lokal in [`main` übernommen](#lokale-übernahme).**
Alle fünf Befunde zum Stand `ca3d403c32` sind behoben und unabhängig
nachgeprüft. Der [Spielervertrag](player-contract.md)
trennt die Entscheidungen von Mensch und KI von Anzeige und Regelausführung.
Beim Bezahlten Stresstest, bei TRAP und bei Schlaghund setzt die Engine
unterbrochene Aktionen über den [Stapel](execution-stack.md) fort. Beide
ursprünglichen Fehler sind behoben.

**Fortsetzung in [Project Lion 2](project-lion-2.md).** Der Folgeplan führt
die Korrekturen am Run-Beginn, die Teilabnahme LION-18a und die
verbleibenden Aufgaben.

Die [Gesamtabnahme](#lion-11--gesamtprojekt-abnehmen) und die
[Nachprüfung](#nachprüfung-vor-der-übernahme) betreffen den Arbeitszweig
`codex/project-lion` ab `268a32d805`. Die [Tabelle](#arbeitsstand) führt Aufgabe, Abhängigkeit
und Nachweis. Zu jedem der 13 Pakete ab LION-01 gibt es eine gezielte
Prüfung, ein unabhängiges Review und einen lokalen Commit mit der Kennung
des Schritts.

## Ziel und Reihenfolge

1. **Kapselung.** Ein Mensch am Webclient und eine interne KI können dieselbe
   Seite spielen. Beide wählen aus den Möglichkeiten, die ihnen die Engine
   anbietet. Ein Wechsel des Spielers erfordert keine Änderung der Regeln.
2. **Ausführungsstapel.** An zwei realen Abläufen prüfen, wie die Engine
   verschachtelte Unterbrechungen und Fortsetzungen gemeinsam verwalten kann.
   Über weitere Umstellungen entscheiden wir anhand des Nutzens und der
   gemessenen Kosten. Spieler bleiben von der internen Speicherung unabhängig.

Die beiden Ziele lassen sich getrennt prüfen. Zuerst zeigen wir, dass ein
anderer Spieler über die bestehende Schnittstelle handeln kann. Danach
tauschen wir einen internen Ablauf aus und prüfen mit denselben Spielern
erneut, ob sie dieselben Entscheidungen treffen können.

Eine externe Modellanbindung, neue KI-Strategien, eine Neugestaltung der
Oberfläche und eine grafische Stapeldiagnose liegen außerhalb von Lion.

## Architekturgrundsatz für Laufzeitprüfungen

Programmierfehler sollen möglichst durch klare Schnittstellen, Typen und
gezielte Entwicklungstests verhindert oder erkannt werden. Eine zusätzliche
Prüfung bei jeder Ausführung braucht eine konkrete Begründung. Sie muss
ein benanntes Risiko abdecken, das diese Maßnahmen offenlassen, und eine
sinnvolle Reaktion im laufenden Spiel ermöglichen.

Die Engine prüft weiterhin jede eingereichte Aktion und erzeugt für jeden
Empfänger nur die zulässige Sicht. Ob die Erzeuger dabei geheime Informationen
preisgeben, prüfen wir in regelmäßigen Audits anhand der Datenwege und
reproduzierbarer Stellungen. Dafür ist kein zusätzlicher Scan jedes Ereignisses
in Partien oder KI-Simulationen vorgesehen.

### Kennungen gegnerischer Karten

Die physische `CardInstanceId` einer gegnerischen Karte bleibt in der Engine.
Das gilt auch für offene und früher bekannte Karten, für KI und Zuschauer
sowie für indirekte Verweise in Aktionen, Auswahloptionen und Ereignissen.
Der Empfänger erhält nur die für Anzeige oder Antwort nötige Referenz.
Sie bezeichnet eine öffentliche Installation, eine sichtbare Position oder
die aktuelle Auswahl. Sie wird unabhängig von der physischen Kopie vergeben.

Eine Installation darf erkennbar bleiben, solange ihr Verlauf öffentlich
nachvollziehbar ist. Nach Rückkehr auf die Hand, verdeckter Neuordnung oder
erneuter Installation darf eine alte Referenz die Kopie nicht wiedererkennen
lassen. Die Engine ordnet Antworten dem gültigen Angebot zu. Eigene Karten
werden gesondert behandelt.

## Arbeitsstand

| Schritt | Aufgabe | Voraussetzung | Status | Ergebnis oder nächster Nachweis |
| --- | --- | --- | --- | --- |
| LION-00 | Ziel, Ausgangsstand und Reihenfolge festhalten | Projektauftrag | Erledigt | 24.12.2026 · Projektplan und [Ausgangsstand](#ausgangsstand) auf `42765fbe4a` |
| LION-00a | Beide Reviews auswerten und Plan anpassen | 00 | Erledigt | 26.12.2026 · [Zwei Reviews und Gegenprüfung](#reviewbefunde) auf `e069875ea2`, Codeabgleich mit `7481ec2e92` |
| LION-01 | Spielerwege, Rückfragen und wartende Abläufe aufnehmen | 00 | Erledigt | 26.12.2026 · [Spielerwege](project-lion-spielerwege.md) auf `268a32d805` statisch geprüft. Review zu Sitzwahl, Routen und Maestro eingearbeitet. |
| LION-01a | Auszahlungsfehler als Testfall für LION-08 sichern | 00a | Erledigt | 26.12.2026 · `ddbf5eda24` mit [Testvorbereitung](#lion-01a--fehlende-auszahlung). Zwei Fehler, drei Kontrollen und fünf Replays unabhängig reproduziert. Fehler bis 08 offen. |
| LION-01b | KI-Rückfrage zur gewichteten Zugplanauswahl kapseln | 00a | Erledigt | 26.12.2026 · [Rückfrage v2](#lion-01b--gegnerische-kartenkennung) ab `6faa9be797`. 5 Engine-, 31 KI- und 2 Servertests bestanden, Typprüfung Shared, Engine, KI und Server grün. Unabhängiges Review ohne offene Befunde. |
| LION-02 | Gemeinsamen Spielervertrag festlegen | 01 | Erledigt | 26.12.2026 · [Spielervertrag](player-contract.md) auf `4f6ba1b983`. Review zu Sitzwahl, Undo-Quittungen, Zufall und Strafroute nach Codeabgleich eingearbeitet. Verweise geprüft. |
| LION-03 | Spielerzugriffe und Regelabfragen kapseln | 02 | Erledigt | 26.12.2026 · [Zugriffe und Vergleiche](project-lion-spielerwege.md#ergebnis-der-kapselung-in-lion-03) ab `ecb80b0778`. Gebührenbeleg und Vorschau nach unabhängiger Prüfung korrigiert, Nachreview ohne Befund. 85 Engine-Fälle, Programmtausch, 23 KI-Fälle, 6 Maestro-Prüfungen, beide Simulationswege, Worker und Matchdienst grün. Typprüfungen in vier Paketen sowie Paket- und KI-Grenzen bestanden. |
| LION-04 | Anzeige, menschliche Bedienung und Transport trennen | 02 | Erledigt | 26.12.2026 · [Anzeige und Bedienung](#lion-04--anzeige-und-eingabe-im-webclient-trennen) ab `bd0c058e82`. Sitzungsbindung, alte Markierungen und reine Anzeigeoptionen nach Review abgesichert. Nachprüfung freigegeben. Gezielte Web-, Render- und sechs Servertests sowie beide Typprüfungen grün. |
| LION-05 | Austauschbarkeit belegen und Teil 1 abnehmen | 03, 04, 01b | Erledigt | 26.12.2026 · [Abnahme](#lion-05--kapselung-abnehmen) ab `e0c2c34929`. Neun Vergleiche, 24 Engine- und drei Serverfälle sowie Typprüfung des Vergleichs bestanden. Eigene KI-Auswahl, Kartendaten und öffentliche Resultate nach Review verschärft, Nachprüfung freigegeben. |
| LION-06 | Offene Abläufe nach ihrer Aufgabe ordnen | 05 | Erledigt | 26.12.2026 · [Bestandsaufnahme](project-lion-ablaeufe.md) auf `7a3c5a6d94`. Namen gegen beide Zustandstypen geprüft. Review zu Vorauszahlung, verzögertem Erfolg, Trace, Reserve, Tags, Fälligkeit, Hardware und Lizenzen am Code eingearbeitet. |
| LION-07 | Stapelmodell und Übergänge festlegen | 06 | Erledigt | 26.12.2026 · [Stapelvertrag](execution-stack.md) ab `71b1972b34`. Fünf isolierte Stapeltests, Typprüfung Shared und Engine sowie Struktur- und Paketgrenzen bestanden. Review zum Beleg bei Spielende eingearbeitet und freigegeben. |
| LION-08 | Fehlende Auszahlung mit dem Ausführungsstapel beheben | 07, 01a | Erledigt | 26.12.2026 · [Erster Pilot](#lion-08--pilot-mit-dem-bezahlten-stresstest) ab `379b50a51d`. Auszahlung 5/5. 134 Engine-, 12 Web-, 8 KI- und drei Tiefenfälle grün. Typen, Struktur, Credit- und Paketgrenzen geprüft. Nachreview zu Verteilung, Reihenfolge, Fenstern und Bindungen freigegeben. |
| LION-09 | TRAP beim Zugriff integrieren und beide Piloten bewerten | 08 | Erledigt | 26.12.2026 · [Zweiter Pilot und Messungen](project-lion-piloten.md) ab `1838b2be75`. 244 Engine-, 16 KI- und 7 Chronikfälle grün. Typen, Struktur, Credit- und Paketgrenzen geprüft. Nachreview zu Belegen, Aktivierung und Tagfenster freigegeben. |
| LION-10 | Umfang nach Pilotbilanz festhalten und geeignete Abläufe umstellen | 09 | Erledigt | 26.12.2026 · [Schlaghund und Abgrenzung](#lion-10--umfang-festlegen-und-gezielt-umstellen) ab `1e707ae69d`. 129 Engine-Fälle plus ein direkter Treffer, 4 Webfälle, Typen, i18n und Struktur grün. Unabhängige Nachprüfung von Bindung und Abbruch freigegeben. |
| LION-11 | Teil 2 und Gesamtprojekt abnehmen | 10 | Erledigt | 26.12.2026 · [Gesamtabnahme](#lion-11--gesamtprojekt-abnehmen) ab `67f7738f21`. 285 gezielte Tests bestanden, davon 21 paketübergreifende Vergleiche, 236 Engine-, fünf Server-, 15 Web- und acht KI-Fälle. Typ- und Strukturprüfungen bestanden. Das unabhängige Abschlussreview hat die Korrekturen am Schutz verdeckter Angaben und an der Reihenfolge der Halte nachgeprüft und freigegeben. |
| Nachprüfung | Fünf Befunde aus den beiden Fachreviews und der gemeinsamen Rückgabe prüfen und beheben | 11 | Erledigt | 26.12.2026 · [Korrekturen und Nachweise](#nachprüfung-vor-der-übernahme) bis `4ef1842277`. 296 gezielte Tests bestanden. Drei unabhängige Nachprüfungen abgeschlossen. |
| Übernahme | Abgenommenen Stand mit den parallelen Änderungen auf `main` zusammenführen | Nachprüfung | Erledigt | 26.12.2026 · [Lokale Übernahme](#lokale-übernahme) von `fa5f422bcd` in `main` auf `480c0ea16b`. |

### Fortsetzung in einem neuen Chat

Bei „Project Lion“ zuerst diese Tabelle und die
[Gesamtabnahme](#lion-11--gesamtprojekt-abnehmen) mit der
[Nachprüfung](#nachprüfung-vor-der-übernahme) und der
[lokalen Übernahme](#lokale-übernahme) lesen. Die Tabelle unterscheidet
Nachweis und Korrektur. LION-01a hat die fehlenden fünf Credits reproduziert,
LION-08 hat den Auslöser über den Stapel behoben. LION-01b gehört zur
Spielergrenze. Bei einem Rückschritt den betroffenen Schritt und seine
Abhängigkeiten am aktuellen Code prüfen und den Stand mit Beleg nachführen.

## Ausgangsstand

Der [Vertrag für verdeckte Spielinformationen](hidden-information-architecture.md)
gilt bereits. Die Änderungen in `c4a16c214f`, `92ddd18ec2` und `42765fbe4a`
gehören zur Vorarbeit. Dazu zählen öffentliche Installationsreferenzen,
verdeckte Zielpositionen und getrennte Spielersichten. Die dort beschriebenen
Grenzen bleiben für den Vergleich relevant. So kann bereits eine Pause im
Spielablauf dem Gegner eine Handlungsmöglichkeit verraten.

Die [Zwillingstests der Engine](../../../packages/engine/src/index-tests/mechanics/hidden-information-boundary.test.ts)
und der [KI-Eingaben](../../../packages/ai/src/runtime/ai-decision-input-hidden-state.native.test.ts)
belegten bereits einzelne Pfade. Lion ergänzte die Prüfung der Trennung von
Regelausführung, Darstellung und Entscheidung.

### Reviewbefunde

Review A entwarf die Ablaufsteuerung ohne Kenntnis des Plans. Review B
prüfte den Plan gegen die Implementierung. Beide untersuchten den Code
statisch auf `e069875ea2`. Erst die anschließende Gegenprüfung reproduzierte
die beiden Fehler an vorbereiteten Stellungen. Zwischen dem Prüfstand
und `7481ec2e92` änderten sich ausschließlich Webtests.

**Entscheidung zur Reihenfolge.** Der Moderator empfahl, beide Fehler vor
dem Umbau separat zu beheben. Für die KI-Rückfrage gilt diese Empfehlung.
Bei der Auszahlung diente die fehlende Rückkehr als Nachweis für den Stapel.
Deshalb sicherte LION-01a den Ausgangsfall. Erst LION-08 änderte den Ablauf
und behob den Fehler.

Die drei Berichte liegen lokal unter `docs/Berichte/Project-Lion/` und sind
von Git ausgenommen. Die folgenden Aufgaben enthalten die entscheidenden
Befunde und Abnahmekriterien auch für Checkouts ohne diese Berichte.

- `A-Blindentwurf-e069875ea2.md` untersucht die verteilten Entscheidungen über die Fortsetzung.
- `B-Konzeptkritik-e069875ea2.md` prüft Spielergrenzen, Pilotfälle und Vergleichsbedingungen.
- `Vergleich-e069875ea2.md` enthält die Nachstellungen, Kontrollfälle und ihre Ergebnisse.

### Eigene verdeckte Karten – Befunde für LION-01

Beide Befunde sind seit `386df491a4` auf `main` behoben. Bei umgekehrtem Stack blieben
Browserangebot und KI-Eingabe für beide folgenden Fälle gleich. Mystery Box
veröffentlichte die fünf Karten und die Programmzahl erst bei Aktivierung.
Die Suche behielt die eigenen Instanz-IDs und ließ den Stapel bis zur
Auswahl unverändert. Der [Sichtvertrag](hidden-information-architecture.md#rechtmäßig-erworbenes-wissen)
beschreibt die unterschiedlichen Regeln für Suche und Einsicht.

Auf `57114d2ab1` lieferte [Mystery Box](../../../packages/engine/src/game/run/encounter-actions.ts#L1224)
im Browserangebot für `trigger_ability` schon vor der Aktivierung
`revealedCardDefinitionIds` in Stapelreihenfolge und `revealedProgramCount`.
Bei sonst gleicher Stellung mit umgekehrtem Stack änderten sich beide Felder.
Die KI-Eingabe blieb gleich. Vor der Aktivierung muss auch das Browserangebot
bei diesem Vergleich gleich bleiben. Die Aufdeckung gehört zur Ausführung.

Bei [Temple Microcode Outlet](../../../packages/engine/src/game/hidden-zone/search-choice-activations.ts#L220)
enthielten Browserangebot und KI-Eingabe während der erlaubten Suche die
Optionen in Stack-Reihenfolge einschließlich nicht wählbarer Karten.
Das anschließende Mischen wurde beobachtet. Für die Suche ist die vorherige
Reihenfolge entbehrlich. Bei ausdrücklicher Einsicht in die obersten Karten
oder einer Neuordnung ist die Reihenfolge Teil der Spielinformation.

## Teil 1 – Kapselung

### Wer sieht, entscheidet und handelt?

| Bereich | Verantwortung |
| --- | --- |
| Rules Engine | Hält den Spielzustand, löst Regeln auf, bestimmt Sicht und legale Angebote und prüft jede eingereichte Aktion erneut. |
| Server | Bindet Sitzung, Match, Seite und Version. Er transportiert die zulässige Sicht, koordiniert Anfragen und speichert bestätigte Änderungen. |
| Anzeige | Stellt Brett, Karten und Chronik aus der jeweils erlaubten Sicht dar. Sie kann auch bei einem Zuschauer oder während des gegnerischen Zuges laufen. Allein durch die Anzeige entsteht kein Eingaberecht. |
| Menschlicher Spieler | Nutzt die Bedienung im Webclient, um aus angebotenen Aktionen, Zielen, Varianten und Auswahlwerten zu wählen. |
| KI-Spieler | Wählt anhand des Wissens seiner Seite, der aktuellen Angebote und seines eigenen Gedächtnisses. Die gewählte Aktion durchläuft dieselbe Regelprüfung. |

Während die Corp eine private Auswahl trifft, kann der Runner das Brett
weiter betrachten. Seine Anzeige
braucht weder die Optionen der Corp noch eine eigene Berechnung, wann die
Auswahl endet. Erst ein neues Angebot der Engine ermöglicht die nächste Eingabe.

### LION-01 – Istzustand aufnehmen

Je einen normalen Zug und eine unterbrochene Aktion mit Auswahl für Corp
und Runner verfolgen. Für jeden Weg Erzeuger, Empfänger, übergebene Felder,
Versionsprüfung und Rückgabe festhalten. Auch die jeweils wartende Seite
betrachten. Für jede erreichbare Regelabfrage Anlass, erlaubte Eingabe,
Antwort und Fehlerfall erfassen, einschließlich ungewöhnlicher Anfragen,
die die aktuelle Strategie selten oder gar nicht stellt.

- **Mensch.** Von der [Spielersicht](../../../packages/engine/src/game/player-view.ts)
  über [Serverausgabe](../../../apps/server/src/multiplayer-payload.ts),
  [Aktionsangebot](../../../packages/engine/src/game/player-offer.ts) und
  [Webtransport](../../../apps/web/features/match-session/match-transport-connection.ts)
  bis zur [Anwendung der Aktion](../../../packages/engine/src/game/apply-action.ts).
- **KI.** Den [Eingabeauftrag des Servers](../../../packages/ai/src/runtime/ai-decision-input-job.ts),
  die [Aufbereitung](../../../packages/ai/src/runtime/ai-decision-input.ts),
  die [gefilterte Eingabe](../../../packages/ai/src/input-dto.ts) und die
  [Planung im Worker](../../../apps/server/src/ai-decision-worker.ts) mit dem
  direkten Pfad im [Matchdienst](../../../apps/server/src/multiplayer.ts) vergleichen.

Der Server verwendet für die Aufbereitung den vollständigen Zustand. Dieser
Schritt liegt heute teilweise im KI-Paket. Deshalb getrennt belegen, was
der Server liest, was den Planer erreicht und welche Antworten er später
abfragen kann. Das Ergebnis ist eine Tabelle mit erlaubten, ungeklärten und
zu korrigierenden Abhängigkeiten samt Fundstellen.

Für jede sichtbare Unterbrechung bereits den passenden Ausschnitt aus
LION-06 aufnehmen. Welches Ergebnis steht schon fest? Wer wartet worauf?
Welche Stelle setzt nach der letzten Antwort den Ablauf fort? Diese
Zuordnung in LION-06 ergänzen. Die Bestandsaufnahme selbst ändert keine Regeln.

### LION-01a – Fehlende Auszahlung

Der [Bezahlte Stresstest](../../../packages/cards/src/specs/maintenance-window/mw_r50_paid-stress-test.card-spec.ts)
verursacht zwei Netzwerkschaden und bringt danach fünf Credits. Die
[Nachtapotheke](../../../packages/cards/src/specs/maintenance-window/mw_r52_all-night-pharmacy.card-spec.ts)
lässt den Runner nach dem ersten Schaden ziehen. Würfelt die
[Ressourcenkontrolle](../../../packages/engine/src/game/corp/resource-control-draw.ts)
eine Eins, kann die Korp über die Investmentgesellschaft den Credit umleiten.
Im Ausgangsstand erhielt der Runner nach der Antwort bereits neue Aktionen,
obwohl die fünf Credits ausstanden und `pendingOnPlayDamageContinuation`
noch offen war.

Die [Auswahlauflösung](../../../packages/engine/src/game/choices/pending-choice-resolution.ts)
prüfte die Rückkehr, während die Ziehfolge noch wartete. Erst die
[Nachbereitung](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts)
schloss das Ziehen ab. Die [Schadensbelohnung](../../../packages/engine/src/game/damage/first-damage-rewards.ts)
endete dann, ohne die [ursprüngliche Effektfolge](../../../packages/engine/src/ability-engine/onplay-damage-continuation.ts)
fortzusetzen. Der produktive Ablauf blieb in diesem Schritt unverändert.

**Nachstellung.** In den [Testdecks](../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures.ts)
`ONR_V1_1_2K_RUNNER_DECK` und `ONR_V1_1_2K_CORP_DECK` die beteiligten
Karten jeweils ans Ende setzen. Beim Runner sind das 730 einmal und 732
zweimal, bei der Korp 1304 und 541 je einmal in dieser Reihenfolge.
1304 in `r1` und 541 in `r2` installieren. Beide sind aktiv, außer in
der Kontrolle mit inaktiver 541. Der Runner installiert die Apotheken,
beginnt das Event mit null Credits, überlebt und wählt `draw`.

**Prüffälle.** An die [bestehenden Schadensfälle](../../../packages/engine/src/index-tests/mechanics/maintenance-window-first-damage.test.ts)
anknüpfen. Jede Korp-Antwort vom selben Zwischenstand
aus prüfen. Bei `redirect_0` geht der Credit in den Pool, bei `redirect_1`
kommen zwei Credits auf die [Investmentgesellschaft](../../../packages/cards/src/specs/originalset-v1/onr_v1_329_investment-firm.card-spec.ts).

| Stellung | Korp-Entscheidung | Runner am Ende beobachtet | Runner am Ende erwartet |
| --- | --- | --- | --- |
| Eine Apotheke, Investmentgesellschaft aktiv, `lion-check-0` | `redirect_0` und `redirect_1` | Je 0 Credits, ungültiger Zustand | Je 5 Credits |
| Eine Apotheke, Investmentgesellschaft inaktiv, gleicher Wurf | Keine Umleitung | 5 Credits | 5 Credits |
| Zwei Apotheken, zweite abgelehnt, `lion-check-7` | `redirect_0` und `redirect_1` | Je 5 Credits | Je 5 Credits |

**Abnahme von LION-01a.** Die fünf Stellungen reproduzierbar vorbereiten,
die letzte offene Entscheidung und die danach noch wartende Fortsetzung
belegen. Den gezielten Prüflauf mit Quellstand und Ergebnis für LION-08
sichern. Die Erwartung bleibt in allen fünf Fällen bei fünf Credits.
Auf dem Ausgangsstand müssen zwei Fälle daran scheitern und drei bestehen.
Beide fehlerhaften Verläufe waren bereits deterministisch wiederholbar.
Den dauerhaften Regressionstest zusammen mit der Stapelkorrektur integrieren.

**Eigene Nachstellung vor dem Umbau.** Auf `ddbf5eda24` mit der
[Testvorbereitung](../../../packages/engine/src/test-fixtures/paid-stress-test.ts)
und Node 24.22.3 über `node --import tsx` geprüft. Alle drei Ausgangszustände
waren gültig. Für jede Zeile aus `paidStressTestFixture` mit
`apply` das Event ausspielen und mit `applyChoice` die Option `draw` nehmen.
Bei aktiver 541 beide Antworten unabhängig auf denselben Zustand anwenden.
Bei zwei Apotheken danach jeweils `decline` wählen. Jeder Verlauf hatte genau
einen Wurf mit Ergebnis 1. Vor der Korp-Antwort standen Ziehbelohnung,
Credit-Umleitung und Effektfolge offen. Der Runner hatte null Credits.

| Apotheken und 541 | Letzte Antwort | Auszahlung und Zustand | Endhash des Prüflaufs |
| --- | --- | --- | --- |
| 1, aktiv | Korp `redirect_0` | 0 statt 5, ungültig | `ff5e8aab` |
| 1, aktiv | Korp `redirect_1` | 0 statt 5, ungültig | `eace29d4` |
| 1, inaktiv | Runner `draw` | 5, gültig | `8fd1a99e` |
| 2, aktiv | Nach `redirect_0` Runner `decline` | 5, gültig | `0f8b74e0` |
| 2, aktiv | Nach `redirect_1` Runner `decline` | 5, gültig | `2982bc8f` |

Die Prüfung auf fünf Credits schlug zweimal fehl (Exitcode 1).
In beiden Fällen blieb `pendingOnPlayDamageContinuation` ohne Auswahl
zurück. `validateGameState` beanstandete die fehlende Schadenswahl oder
Belohnung, obwohl der Runner schon acht Aktionen erhielt. Die Korp erhielt
je nach Wahl einen Credit im Pool oder zwei auf 541. Alle fünf Replays ab
dem vorbereiteten Zustand lieferten denselben jeweiligen Endhash. Die
Hashwerte dienen hier nur der Zuordnung des Ausgangslaufs.

### LION-01b – Gegnerische Kartenkennung

Die [gewichtete Zugplanauswahl](../../../packages/engine/src/game/randomized-turn-plan-selection.ts)
kopiert interne Aktionen in ihre Antwort. Bei einer gezielt gestellten,
akzeptierten Anfrage während einer ICE-Begegnung unterschied sich
`payload.iceId` für zwei identische gegnerische Kopien. Runner-Sicht,
nummerierte Angebote und Anfrage waren gleich. Belegt ist die Abweichung
direkt und in der [Simulation](../../../packages/ai/src/simulation/engine-selection.ts).
Der [Worker](../../../apps/server/src/ai-decision-worker-pool.ts) wurde im
Review nur im Code verfolgt. Eine solche Anfrage der freien KI-Strategie
oder eine Anzeige im Browser ist nicht belegt.

**Aufgabe in Teil 1.** Die Rückfrage überschreitet die Grenze zwischen
Engine und KI unabhängig davon, wie die Engine Fortsetzungen speichert.
In der Engine den zulässigen Anlass und die benötigten
Antwortdaten festlegen. Kandidaten an das gültige Angebot der handelnden
Seite binden. Die physische Kopie bleibt intern. Erneute Prüfung bei der
Ausführung, gewichtete Auswahl und deterministisches Replay erhalten.

**Abnahme.** In der [Aardvark-Stellung](../../../packages/engine/src/index-tests/releases/mechanic-package-smokes-v197-v199.test.ts)
mit `v199-aardvark` vor dem Run die Kopien von 491 zwischen Fort und F&E
[tauschen](../../../packages/engine/src/test-fixtures/hidden-information-twin.ts).
Bei `run.encounter_ice` die Angebote `pump_breaker` und `continue_run`
verwenden. Direkt, im Worker und in der Simulation die vollständigen Antworten
beider Stellungen vergleichen. Zulässige Anfragen müssen dieselben erlaubten
Daten liefern, unzulässige gleich abgelehnt werden. Als Positivkontrolle
eine [reguläre Zugplanauswahl](../../../packages/ai/src/plans/runner-central-access-variation.ts)
einschließlich Ausführung und Replay prüfen.

**Befund und Korrektur im Arbeitszweig.** Vor der Änderung auf `6faa9be797`
zeigte der [Zwillingstest](../../../apps/server/src/ai-turn-plan-quote.native.test.ts)
die unterschiedliche Kopie in `payload.iceId` und `sourceIceRef` über alle
drei Wege. Ein geskripteter Worker stellte die Anfrage über den tatsächlichen
Antwortkanal des Pools. Der Test belegt die erreichbare Auskunft.
Die freie Strategie hat diesen Sonderfall im Test nicht angefordert.

Die [neue Antwort](../ai/controller-contract.md#gewichtete-zugplanauswahl)
bestätigt die gebundenen Kandidaten. Interne Aktionen bleiben beim
Ausführen in der Engine. Die Begegnung wird in beiden Stellungen gleich
abgelehnt. Die [reguläre Runner-Variation](../../../packages/ai/src/runner/central-pressure/central-access-variation.native.test.ts)
erreichte beide Zentralen mit korrektem Folgeplan und Replay. Auch
Korp-Bluff, Aktionsbeleg, Scheduler und die erneute Prüfung vor der Ziehung
wurden gezielt geprüft. Das v2-Format ändert den Zufallskontext. Für ältere
v1-Aufträge ist kein Replay-Adapter vorgesehen.

### LION-02 – Vertrag festlegen

Der [Spielervertrag](player-contract.md) führt die gemeinsamen Anforderungen.
Die Engine verantwortet Projektion, zulässige Antworten und Ausführung.
Server und Simulation binden die Rückfragen an den Sitz (03), der
Webclient die Bedienung an das aktualisierte Angebot (04). Die getrennten
Nachweise laufen in der [Abnahme](#lion-05--kapselung-abnehmen) zusammen.

Den [Controllervertrag](../ai/controller-contract.md) und die
[Paketgrenzen](../test-tiers-and-package-boundaries-2026-07-10.md#abhängigkeitsrichtung)
mit LION-01 abgleichen. Je Eingabe und Rückfrage festlegen, welche Seite
sie wann erhalten darf. Für dieselbe Seite müssen Wissen und regelkonforme
Wahlmöglichkeiten beim Wechsel des Spielers erhalten bleiben. Texte,
technische Angebotsnummern und lokal berechnete Bewertungen dürfen abweichen.

Am Beispiel der [Fortbereinigung](../../../packages/ai/src/corp/hand-management/fort-capacity-cleanup.ts)
den fachlichen Anlass der Entscheidung von der internen Rückkehr trennen.
Quelle, geleistete Zahlung und Fort können für den Spieler wichtig sein.
Die [KI-Aufbereitung](../../../packages/ai/src/input-dto/choice-continuation.ts)
liest heute auch `nextEffectIndex` und `creditGainOrdinal`. Eine Änderung
der internen Schrittzählung darf die zulässige Wahl nicht verändern.
Falsche Quellen und veraltete Angebote müssen weiter abgewiesen werden.

Den Rückweg von `LegalActions` über Ziele und Choices zur `PlayerAction`
festhalten. Für die bestehenden von der Engine geprüften Zufallsauswahlen
die Bindung an erlaubte Alternativen und Replay gesondert nachweisen.
Jede Abweichung erhält einen Verantwortlichen und einen prüfbaren Sollzustand.

### LION-03 – Grenze zur KI durchsetzen

Für jeden Befund aus LION-01 die Aufbereitung auf der zuständigen Seite
kapseln. Der Planer darf weder den echten `GameState` noch private Ereignisse,
Seed, Zustandshashes oder interne Fortsetzungen lesen. Dasselbe gilt für
Regelabfragen und Simulationen. An zwei für den Spieler ununterscheidbaren
Stellungen prüfen, ob auch nach Rückfragen dasselbe zulässige Wissen vorliegt.
LION-01b deckt die gewichtete Auswahl ab. Die übrigen Rückfragen aus
LION-01 auf denselben Grundsatz prüfen. Vorschauen
müssen an unbekannter Information, ausstehendem Zufall oder offener Reaktion
die Grenze des berechenbaren Ergebnisses erkennen lassen. Privilegierte lokale
Analyse und Diagnose getrennt halten. Für bereits korrekt getrennte Pfade
genügt der belegte Befund.

### LION-04 – Anzeige und Eingabe im Webclient trennen

Die [gemeinsame Aktionsdarstellung](../ui/ui-structure-guide.md#kartenaktionsmenüs)
und das [Spielangebot](../../../packages/shared/src/match-offer-contracts.ts)
abgleichen. Die Anzeige muss ohne aktiven menschlichen Spieler funktionieren.
Die Bedienung bindet eine Auswahl an das aktuelle Angebot. Nur die Engine
bestimmt die Legalität. Nach Wiederverbindung und Undo müssen Brett, Chronik
und Eingaberecht wieder zusammenpassen. Veraltete Angebote und Eingaben der
falschen Seite müssen ohne Zustandsänderung scheitern.

**Ergebnis im Arbeitszweig.** Die [Bedienung](../../../apps/web/features/match-session/human-action.ts)
bindet den angezeigten Stand vor dem Versand an die noch aktive Sitzung.
Die [Anzeige beider Hände](../../../apps/web/features/game-board/playable-hand-highlight.test.tsx)
funktioniert ohne Aktion. Eine sichtbare [Abwurffrage](../../../apps/web/features/actions/hand-discard-choice.test.tsx)
ohne Auflösungsaktion erzeugt keine wählbaren Karten. Auch die Vormerkungen
für Feldwahl, Dialog und [ICE-Reparatur](../../../apps/web/features/actions/ice-counter-repair-selection.test.tsx)
gelten nur für das aktuelle Angebot. Reine Statusänderungen des Gegners
lassen es bestehen. [Sitzungswechsel und wiederkehrende Nummern](../../../apps/web/features/match-session/human-action.test.ts)
wurden mit den [Transportfällen](../../../apps/web/features/match-session/match-transport-connection.test.ts)
geprüft. Der [Matchdienst](../../../apps/server/src/multiplayer.test.ts)
verweigert fremde und alte Eingaben ohne Änderung der Sicht und MatchVersion.

### LION-05 – Kapselung abnehmen

Identische Ausgangsstellungen auf beiden Seiten über die menschliche
Bedienung, die interne KI-Schnittstelle und einen einfachen Testspieler ohne
Engine-Interna durchlaufen. Bei gleicher Fenstersteuerung Wissen und legale
Alternativen vergleichen. Bei gleichzeitigen Angeboten die Auswahl des
KI-Sitzes durch den Server gesondert vom Angebot beider Seiten prüfen.
Beim Vorrücken auch die Zahlungsquellen der Einzelschritte vergleichen.
Vorgegebene gleiche Entscheidungen müssen dieselben
Kosten, Ziele, öffentlichen Folgen und nächsten Angebote ergeben. Ein Wechsel
des Spielers mitten in einer laufenden Partie gehört nicht zur Abnahme.

| Gesonderter Vergleich | Erwartetes Ergebnis |
| --- | --- |
| [Verstärkter Fensterhalt](hidden-information-architecture.md#persönlicher-fensterhalt) beim Menschen | Zusätzliche reine Passentscheidung, neutrale Warteansicht beim Gegner, korrekte Wiederholung. Die KI erhält diesen persönlichen Halt nicht. |
| [Unterstützung einer Zahlung, Korp-Gebot und gleichzeitige Angebote](../../../packages/engine/src/game/legal-actions.ts) | Pro Seite sind alle jeweils zulässigen Aktionen verfügbar. Eine offene Auswahl allein bestimmt weder die handelnde Seite noch sämtliche Alternativen. |
| Private Auswahl, unzulässige Antwort und Wiederverbindung | Nur die berechtigte Seite sieht die Wahl. Ablehnung lässt den Zustand unverändert. Nach Wiederverbindung gilt das aktuelle Angebot. |
| [Undo mit wiederkehrender StateVersion](../live-match/README.md#spielupdates-und-aktionsbindung) | Eingabe aus dem alten Verlauf scheitert an der MatchVersion. Die neue gültige Eingabe bleibt ausführbar. |

Den abgeschlossenen Nachweis aus LION-01b für die gewichtete Auswahl
übernehmen. Die Fälle und erwarteten fachlichen Ergebnisse für Teil 2
erhalten. Der offene Auszahlungsfehler aus LION-01a betrifft die interne
Regelauflösung und hindert die Abnahme der Spielergrenze nicht.

Teil 1 ist abgeschlossen, wenn die Spieler austauschbar sind, alle relevanten
Zugriffe erklärt oder korrigiert wurden und weder Anzeige noch Spieler die
interne Fortsetzung steuern. Offene Verletzungen mit Bezug zum Umbau bleiben
in der Tabelle sichtbar und verhindern den Start von Teil 2.

**Abnahme im Arbeitszweig.** Der [Vergleich](../../../tests/project-lion/player-contract.test.ts)
spielt mit der numerischen Webeingabe, dem echten KI-Eingabeformat mit
vorgegebener Entscheidung und einem [Testspieler](../../../tests/project-lion/scripted-player.ts).
Jeder wählt aus seinem eigenen Angebot nach Typ, Quelle, Ziel und Variante.
Die [Prüfung](../../../tests/project-lion/players.ts) vergleicht sichtbare
Spieldaten, Handlungsalternativen und die Bindung der Antworten. Sie spielt
jeden Schritt erneut ab und prüft Hash und beide Folgesichten. Bei der
Aufteilung eines gebündelten Vorrückens entstehen mehr Versionen und
Ereignisse. Hier zählen die vier Kombinationen beider Zusatzquellen,
Zahlungen, Marker, öffentliche Ergebnisse und Folgeangebote. Der persönliche
Fensterhalt führt nach dem Pass zurück zum regulären Zugriff.

Der [Serververgleich](../../../apps/server/src/multiplayer.test.ts) umfasst
Wiederverbindung in der privaten Wahl und nach Undo die wiederkehrende Nummer
mit altem sowie neuem Übermittlungsschlüssel. Die [Sitzwahl](../../../apps/server/src/current-side-offers.native.test.ts)
wird unabhängig von den Aktionen beider Sitze geprüft. Für die gewichtete
Rückfrage gilt der Nachweis aus LION-01b. Die Fälle prüfen die Austauschbarkeit
bei vorgegebener Entscheidung. Die Spielstärke der KI ist keine Testgröße.

## Teil 2 – Ausführungsstapel innerhalb der Engine

### LION-06 – Abläufe einordnen

Am Ausgangsstand enthält [GameState](../../../packages/shared/src/game-state.ts)
50 optionale `pending…`-Felder auf oberster Ebene. Elf tragen den Namenszusatz
`Continuation`. Die Zahl ist eine Suchhilfe. Für die Migration entscheidet,
wie ein Vorgang unterbrochen und fortgesetzt wird.

Die in LION-01 erfassten Rückkehrwege um [RunState](../../../packages/shared/src/run-state.ts),
Auswahlfenster, Zahlungen, Reaktionen und verzögerte Effekte ergänzen. Je Fall Erzeuger,
Auflöser, Reihenfolge, erlaubte Verschachtelung, Abbruch und Restaufgabe
festhalten. Das Ergebnis begründet für jeden Vorgang eine der Zuordnungen.

| Verhalten | Ziel |
| --- | --- |
| Ein innerer Vorgang muss enden, bevor sein unterbrochener Aufrufer weiterläuft | Typisierter Stapel |
| Mehrere Karten werden in vorgegebener Reihenfolge abgearbeitet | Geordnete Liste, etwa die [Zugriffsfolge](access-runtime-architecture.md) |
| Ein Run oder Zug wechselt regelgebunden zwischen Phasen | [Run](run-runtime-architecture.md) oder [Zug](turn-runtime-architecture.md) als Zustandsautomat |
| Ein Effekt gilt bis zu einem späteren Zeitpunkt oder dauerhaft | Fachlicher Spielzustand mit eigener Gültigkeitsdauer |

**Ergebnis.** Die [Einordnung](project-lion-ablaeufe.md) deckt alle 50 Namen
genau einmal ab. 21 reine Listen, neun Phasen und ein Zähler bleiben als
solche sinnvoll. Zwölf Felder halten eine Rückkehr und sieben kombinieren
sie mit einer Liste oder Phase. Das sind 19 mögliche Rückwege, einschließlich
der drei Felder für die Piloten. Ergänzend sind die vier `pending…`-Felder
des Runs, die Serverliste einer Run-Folge und weitere Wartezustände erfasst.

### LION-07 – Gemeinsame Stapeloperationen festlegen

Nur tatsächlich unterbrochene Vorgänge brauchen einen gespeicherten
Stapeleintrag. Er enthält typisierte, serialisierbare Daten zu Ursprung,
gebundenen Zielen, geleisteten Zahlungen, Zwischenergebnis und nächstem
Schritt. Der innerste Vorgang kehrt zuerst zurück. Die Fachmodule bestimmen
die Reihenfolge gleichrangiger Reaktionen, erlaubte Eingaben und Siegzeitpunkte.

Eine gemeinsame Stelle führt fällige Schritte bis zur nächsten notwendigen
Entscheidung oder zum Spielende aus. Für jede angenommene Spieleraktion gilt
weiterhin [ein Versionsschritt mit einem Ereignis](../../../packages/engine/src/game/apply-action.ts).
Eine ungültige Bindung führt zu einer strukturierten Ablehnung ohne Übernahme
des Arbeitszustands. Bei entfernten Quellen, ungültigen Zielen und Abbruch
festlegen, welche abhängigen Schritte entfallen und welche Belege erhalten bleiben.

| Zustand beim Zugriffsschaden | Aufgabe der Engine |
| --- | --- |
| Schaden entschieden | Tatsächliches Ergebnis genau einmal verbuchen. |
| Reaktion oder Belohnung offen | Den Folgeeffekt zurückhalten und alle regelkonformen Eingaben zulassen. |
| Letzte Reaktion beendet | Das Ergebnis an den wartenden Vorgang zurückgeben und genau einmal am nächsten Schritt fortsetzen. |
| Spielende durch Schaden | Schadensbeleg erhalten, keine entfallenen Effekte starten. |

**Ergebnis.** [Typen, Rückkehr und Abbruch](execution-stack.md) sind
festgelegt und isoliert geprüft. Nur bei einem offenen Schadensresultat am
obersten Eintrag wird nach Spielende noch dessen Beleg abgeschlossen. Die
Fachmodule werden in den beiden folgenden Schritten nacheinander angebunden.

### LION-08 – Pilot mit dem Bezahlten Stresstest

**Hier wird der Auszahlungsfehler behoben.** Die fünf Prüffälle aus
[LION-01a](#lion-01a--fehlende-auszahlung) vor dem Umbau mit unverändertem
Soll wiederholen. Die ursprüngliche Effektfolge wartet auf den Abschluss
der Schadensreaktionen. Die Nachtapotheke wartet ihrerseits auf das Ende
des Ziehens einschließlich der Korp-Entscheidung. Der Stapel gibt jedes
Ergebnis an den unmittelbar wartenden Vorgang zurück. Nach der letzten
Reaktion führt der bestehende Regelcode den nächsten Effekt des Stresstests
aus. Es gibt weder eine Sonderzahlung für Karte 730 noch einen zusätzlichen
Rückruf aus der Korp-Auswahl.

**Abnahme.** Beide bisherigen Fehlerfälle und alle drei Kontrollen müssen
mit denselben Erwartungen bestehen. Schaden und Ziehung erfolgen je einmal,
mit einem Wurf je auslösender Quelle und Ziehung. Der Runner erhält genau
einmal fünf Credits nach der letzten Reaktion und vor der nächsten freien
Aktion. Keine Fortsetzung bleibt offen. Den Endzustand im Test gezielt
validieren. An jeder offenen Entscheidung Angebote beider Seiten, Kosten,
Chronik und Zufallsverbrauch vergleichen. Ungültige Antworten, Speichern,
Laden, Wiederaufnahme und Replay prüfen.

Der [Reißleinen-Test](../../../packages/engine/src/index-tests/maintenance-window/not-my-address.test.ts)
belegt das Run-Ende **ohne Ziehen**. Das [verschachtelte Ziehen bei Tag-Vermeidung](../../../tests/maintenance-window/repair-reactive-group/runner-engine.test.ts)
verwendet eine [veränderte Testkarte](../../../tests/maintenance-window/repair-reactive-group/avoidance-draw-fixture.ts).
Es dient als zusätzliche Tiefenprüfung für zwei unterbrochene Ziehvorgänge.

**Ergebnis im Arbeitszweig.** Auf `379b50a51d` ergab der
[unveränderte Vergleich](../../../packages/engine/src/index-tests/mechanics/paid-stress-test-return.test.ts)
zweimal null statt fünf Credits. Die drei Kontrollen zahlten korrekt. Nach
der Anbindung liefert derselbe Sollvergleich fünfmal genau eine Auszahlung
am Ende der Reaktion. Auch die gespeicherten Zwischenstände und Replays
stimmen. Die beiden Korp-Antworten stammen aus derselben Ausgangsstellung.

Der [gemeinsame Rückweg](../../../packages/engine/src/game/choices/advance-execution.ts)
führt die abgeschlossene Ziehung über die geordnete Liste der Quellen zum
folgenden Effekt der bezahlten Karte. Die Korp-Wahl kennt den Stresstest
nicht. Die [Chronik](../../../apps/web/app/paid-stress-test-presentation.test.tsx)
belegt den Wurf, die Korp-Verteilung und die fünf Runner-Credits aus beiden
Sichten in DE, EN und FR. Bei einer falschen Ziehnummer, veränderter Anzahl
oder doppeltem Rückweg wird die Antwort abgelehnt.

Die Gegenproben aus dem Review sichern zwei angrenzende Fenster. Nach dem
Verzicht auf einen vollständigen Ersatz darf [Shield](../../../packages/engine/src/index-tests/mechanics/paid-stress-test.test.ts)
weiterhin Schaden verhindern. Die unabhängige [Reaktion nach Fleischschaden](../../../packages/engine/src/index-tests/mechanics/field-operations-budget.test.ts)
bleibt auch beim letzten bezahlten Effekt bedienbar. Die
[Schadensauflösung](damage-runtime-architecture.md#geordnete-on-play-effekte)
hält die Reihenfolge fest. Die [Kostenmessung](../../../tests/project-lion/measure-pilots.ts)
lief vor dem Umbau und wird mit dem zweiten Piloten wiederholt.

### LION-09 – TRAP und Entscheidung über den Umfang

Beim [Zugriff auf TRAP](../../../packages/engine/src/index-tests/mechanics/maintenance-window-first-damage.test.ts)
ist der Schaden bereits verbucht, während die Nachtapotheke noch zum Ziehen
einlädt. Der Tag folgt erst nach Ziehen oder Verzicht. Mit und ohne
[Präventionsfenster](damage-runtime-architecture.md) prüfen. Bei Flatline
muss der Schadensbeleg bestehen bleiben, der Tag entfällt. Bei fortgesetztem
Run bleiben weitere Zugriffe in ihrer ursprünglichen Reihenfolge.

**Pilotbilanz.** Vor und nach der Umstellung die bereits korrekt ausgeführten
Kontrollfälle und dieselbe Korp-Entscheidung mit vielen Vorschauen unter
vergleichbaren Bedingungen messen. Die beiden Fehlerfälle getrennt bewerten,
weil der alte Ablauf vor der Auszahlung abbrach. Geprüfte Stände, Eingaben,
Wiederholungen, Größe der gespeicherten Zustände, Kopierzeit und Übergänge
pro Sekunde festhalten.
Auflisten, welche verteilten Entscheidungen über die Rückkehr entfallen sind,
welche fachlich nötig bleiben und welche neuen Sonderfälle entstanden sind.

**Ergebnis.** Die [Pilotbilanz](project-lion-piloten.md) dokumentiert
Rückkehrstellen, Gegenproben und Messwerte. Auf [TRAP im R&D-Mehrfachzugriff](../../../packages/engine/src/index-tests/mechanics/trap-damage-return.test.ts)
folgt bei fortgesetztem Run die zweite Karte in derselben Reihenfolge.
Die [Zugriffsauflösung](access-runtime-architecture.md) unterscheidet
Verzicht, vollständige Prävention, Ersatz, Erstschadenbelohnung und Flatline.
Falsche Preise und ein Wechsel der Aktivierungsvariante scheitern vor
dem Verbrauch des Fensters. Eine Tag-Vermeidung erhält auch nach dem
Ziehfenster die ursprüngliche Quelle. Die Chronik unterscheidet das
Vermeiden eines Tags von seinem späteren Entfernen. Die Korp-Vorschau
erzeugt am Abbruchpunkt vor dem Schaden keine Spielerentscheidung.

### LION-10 – Umfang festlegen und gezielt umstellen

**Entscheidung am Stand `1e707ae69d`.** Ein weiterer Aufrufer hat einen
nachgewiesen verlorenen Rückweg. Der Treffer von
[Schlaghund](../../../packages/cards/src/specs/originalset-v1/onr_v1_339_schlaghund.card-spec.ts)
verpflichtet die Korp, genau die auslösende Karte zu trashen, sofern das
Spiel noch läuft. In einer gültigen Stellung mit sechs Tags, drei Handkarten
und Emergency Self-Construct 234 (`lion-schlaghund`, Start
`fnv1a:06f1406d`) endet der Ersatz am Stand `fnv1a:60d43192` mit der
Karte im Fort und freien Korp-Aktionen. Der Verzicht endet bei
`fnv1a:33578322` mit einer Flatline und einem verwaisten Auftrag. Die
Schadensentscheidung selbst ist in beiden Fällen abgeschlossen.
In einer [zweiten Stellung](../../../packages/engine/src/test-fixtures/schlaghund-damage.ts)
mit zehn Handkarten bleibt nach der eigenständigen Reaktion von 199 der
Auftrag sowohl bei Nutzung als auch bei Verzicht liegen. Die
[Abgrenzung](project-lion-ablaeufe.md#umfang-nach-den-piloten) begründet,
welche weiteren Rückwege und Reihenfolgen unverändert bleiben.

| Ablauf | Abgelöstes Feld | Ziel und Vergleichsfälle |
| --- | --- | --- |
| Schlaghund nach einem Treffer | `pendingDamageFollowup` | `trash_damage_source` wartet auf die letzte Reaktion. Bei Ersatz, Prävention, Ziehen und Verzicht die Quelle genau einmal durch die Korp trashen. Bei Spielende nur den Auftrag verwerfen. Direktauflösung und Fehlwurf bleiben unverändert. |

Nur weitere Abläufe mit belegter Rückkehr zum Aufrufer auswählen, wenn die
Piloten den Spielervertrag und die Regelergebnisse erhalten, verteilte
Rückkehrlogik vereinfachen und die gemessenen Kosten vertretbar sind.
Bei unklarem Nutzen die Begrenzung auf die bewährten Abläufe begründen
und festhalten, welche weiteren Mechaniken unverändert bleiben. Die
Auszahlungskorrektur aus LION-08 bleibt erhalten. Auch diese Entscheidung
ermöglicht den Abschluss in LION-11.

Für jede weitere Umstellung den betroffenen Ablauf, die abzulösenden Felder
und die gezielten Vergleichsfälle einzeln in der Tabelle führen. Jeder
umgestellte Ablauf hat genau eine zuständige Fortsetzung.

**Ergebnis.** Die
[Vergleichsfälle](../../../packages/engine/src/index-tests/mechanics/schlaghund-damage-return.test.ts)
belegen die einmalige Rückkehr nach Ersatz, Teilprävention, Erstschaden
und der verdeckten Runner-Reaktion. Direkter Treffer, Fehlwurf und Spielende
sind getrennt geprüft. Bei Poppy erhält der Runner keinen Bonus für das
Trashing durch die Korp. Archive Storage Service löst bei der Korp-Karte
einmal aus. Die Korp wirft bei aktiver Karte 199 zwei zufällige HQ-Karten ab.
Die [Chronik](../../../apps/web/app/chronicle-schlaghund.test.ts) nennt bei
Verzicht die verdeckte Ressource nicht.

Der [dritte Aufrufer](execution-stack.md#schlaghund-nach-einem-treffer)
ersetzt drei verteilte Rückfragen. Beschädigte Bindungen an Karte,
Schadenspaket oder Abschluss bei Spielende werden abgelehnt. Der Abgleich
mit LION-06 ergibt 47 verbleibende Felder mit Präfix `pending`, darunter
neun mit Suffix `Continuation`. Für die übrigen Gruppen gilt die
[begründete Begrenzung](project-lion-ablaeufe.md#umfang-nach-den-piloten).

### LION-11 – Gesamtprojekt abnehmen

Die Vergleichsfälle aus LION-05 mit unverändertem Spielervertrag erneut
prüfen. Interne Einträge, Tiefe und Reihenfolge bleiben den Spielern verborgen.
Zusätzlich [Persistenz](../maintenance/action-persistence-contract.md), Undo,
Wiederaufnahme, Zufallsfolge und Replay an unterbrochenen Abläufen belegen.
Innerhalb desselben Stands muss das Replay denselben StateHash liefern.
Über unterschiedliche Zustandsmodelle hinweg zählen die fachlichen Ergebnisse.

Die [Testregeln](../../runbooks/testing.md) gelten für alle Schritte.
Gezielt die betroffenen Pfade prüfen und das Ergebnis beim jeweiligen Schritt
vermerken. Beim Abschluss die gültigen Regeln in den führenden Verträgen
festhalten und den Verweis auf Project Lion zum abschließenden Stand führen.

**Ergebnis der Spielervergleiche.** Die drei Dateien des Vergleichs aus
[LION-05](#lion-05--kapselung-abnehmen) sind seit `7a3c5a6d94` unverändert.
Nach dem Umbau bestehen dieselben neun fachlichen Vergleiche, 24 Engine-Fälle
zu Angeboten, Fensterhalt und Vorrücken sowie drei Serverfälle zu Sitzwahl,
privater Wiederverbindung und Undo mit wiederkehrender Aktionsnummer.
Beide [Worker-Fälle](../../../apps/server/src/ai-turn-plan-quote.native.test.ts)
aus LION-01b bestehen weiterhin. Alle fünf Ausgangsverläufe des Stresstests
zahlen fünf Credits und enden ohne offene Frage oder wartenden Eintrag.

**Nacharbeit aus dem Abschlussreview.** Die
[neun Gegenproben](../../../tests/project-lion/hidden-damage-options.test.ts)
prüfen die Angaben für beide Seiten, die KI und das Spieler-Replay.

- Vor der Korrektur unterschieden sich die öffentlichen Belege zum Ersatz
  durch eine oder zwei Möglichkeiten, je nachdem, ob Karte 290 auf der
  Hand war. Die Zahl der möglichen Präventionen und der Tag-Vermeidung
  verriet ebenfalls eine verdeckte Ressource. Die private Wahl behält
  alle Optionen. Für die eigene Korp-Zahlung zählen nur offene Quellen
  der aktuellen Stufe, unabhängig von der persönlichen Einstellung.
- Der [verstärkte Halt](hidden-information-architecture.md#persönlicher-fensterhalt)
  wechselte bei sonst gleicher Stellung je nach Handinhalt zwischen
  Ersatz und Prävention. Jetzt bestimmt der öffentliche Anlass auch den
  reinen Verzicht auf Ersatz. Damit kann vor der Prävention eine weitere
  Passentscheidung anstehen. Bei einer verdeckten Ressource erhalten beide
  Vergleichsstellungen dieselbe Reihenfolge der geschützten Halte bis zur
  Korp-Zahlung, der späteren Prävention oder dem Tag. Vor der Korrektur
  verrieten diese drei Abläufe die frühere Antwortmöglichkeit. `off` und
  `normal` behalten ihr bisheriges Verhalten. Tatsächliche Aufdeckungen
  bleiben sichtbar.
- Bei einem Tausch zweier ICE-Kopien von 469 unterschied sich die
  öffentliche `originalEventId` im Schaden. Die [Kennung des Pakets](damage-runtime-architecture.md#nicht-offensichtliche-verträge)
  bindet jetzt an die Eröffnungsversion. Die physische Kopie bleibt in
  der internen Schadenszuordnung. Vom Ersatzfenster bis zur Auflösung
  stimmen die Ausgaben für den Runner in beiden Stellungen überein.

**Unterbrochene Partien.** Der [Integrationstest](../../../tests/project-lion/stack-persistence.test.ts)
setzt für jede der drei Stellungen ein eigenes SQLite-Spiel auf. Er beginnt
mit dem vorbereiteten Brett als Anfangszustand. Ab dort wird jede Aktion
aus dem aktuellen Angebot über den Matchdienst eingereicht. Der Test
schließt den Speicher, öffnet ihn neu und verbindet beide Sitze wieder.

| Ablauf | Nachweis bei Wiederaufnahme |
| --- | --- |
| Bezahlter Stresstest | Undo über den verdeckten Schaden ist gesperrt. Die zulässige Rücknahme der späteren Korp-Entscheidung stellt beide Stapeleinträge, die offene Frage und alle bisherigen Zufallsziehungen wieder her. Ein Credit im Pool oder zwei auf der Investmentgesellschaft, jeweils genau fünf beim Runner. |
| TRAP | Nach dem Laden wartet die bezahlte Karte auf die Ziehentscheidung. Die Korp zahlt einmal vier Credits. Der Runner erhält einen Tag. Nach Verzicht auf Trashing steht die zweite Zugriffskarte an der richtigen Position. |
| Schlaghund | Der Wurf liegt vor der Unterbrechung. Nach dem Laden ersetzt der Runner den Schaden. Die Quelle landet genau einmal im Archiv. Es gibt keinen zweiten Wurf. |

In allen drei Fällen stimmen Wiederholung ab dem Anfangszustand, StateHash,
Zufallszähler und Ziehungsbelege mit dem gespeicherten Stand überein. Beide
Spielersichten bleiben über erneutes Öffnen gleich. Aktionen, Bootstrap,
Wiederverbindung, Spieler-Replay, KI-Eingaben und Undo geben in den geprüften
Stellungen keine Stapelstruktur aus. Für diese Fragen mit bereits sichtbaren
Fakten wurden beide Spielersichten, nummerierten Webangebote und KI-Eingaben
zusätzlich mit denen einer Kopie ohne `executionStack` verglichen. Alle
stimmten überein. Die Kopie diente ausschließlich zur Prüfung der Ausgabe.

**Technische Prüfungen.** Die Typprüfungen für Shared, Engine, KI, Server,
Web und die Vergleichsdateien sind grün. Bestanden sind die Prüfungen
für Engine-Struktur, Zugriff auf Auswahlquellen, Credit-Zuwachs und
Paketgrenzen sowie für KI-Hinweise, KI-Struktur und generische Zugriffe
auf Kartenkennungen. Der Abgleich mit der Bestandsaufnahme bestätigt
47 verbleibende Felder und die drei in LION-10 benannten Ablösungen.
Ein erneuter Messlauf bestätigte für alle acht Zeilen aus LION-09 die
Ausgangsstände, Speichergrößen und fachlichen Ergebnisse einschließlich
der Korp-Auswahl. Die Laufzeiten schwanken weiterhin.

**Gültige Verträge.** Der [Spielervertrag](player-contract.md) beschreibt
die Kapselung. Die Engine besitzt den [Stapel](execution-stack.md) und
speichert ihn gemäß [Persistenzvertrag](../maintenance/action-persistence-contract.md#unterbrochene-aktionen).
Die [Messungen](project-lion-piloten.md) und der
[Umfang](project-lion-ablaeufe.md#umfang-nach-den-piloten) begründen die drei
umgestellten Aufrufer. Gleichrangige Listen, Phasen und eigenständige
Reaktionen behalten ihre fachliche Reihenfolge. Ältere Spielstände mit
abgelösten Fortsetzungen und frühere v1-Zugplanauswahlen wurden nicht
migriert. Die Nachweise betreffen denselben Engine-Stand. Ein Gesamtlauf
oder eine Übernahme nach `main` war nicht Teil der Prüfung.

### Nachprüfung vor der Übernahme

Die beiden unabhängigen Fachreviews und die gemeinsame Rückgabe vom
26.12.2026 beziehen sich auf `ca3d403c32`. Der frühere Teststand konnte
die falsche Schadensfolge reproduzierbar wiederholen. Erst der Vergleich
der tatsächlich angebotenen Antworten zeigte den Regelverstoß. Für die
Nachprüfung zählt deshalb auch, wer zu welchem Zeitpunkt handeln darf.

| Befund | Korrektur und Gegenprobe |
| --- | --- |
| Fehlende manuelle Abwehr | Nach Cybertech-Pass bei neun oder Erhöhung bei zehn Handkarten rettet ein Kühlschrankmarker den Runner. Verzicht führt jeweils zur Flatline. Auch bei mehreren verfügbaren Korp-Markern gibt es nur eine Erhöhung und bei Überleben genau ein Trashing. [Schlaghund](../../../packages/engine/src/index-tests/mechanics/schlaghund-damage-return.test.ts) |
| Erkennbare Nachreaktion | Bei verstärktem Runner-Halt und verdeckter Ressource eröffnet überlebter Fleischschaden mit Kartenverlust die Nachreaktion. Mit 199 oder 198 bleiben Brett, Angebote, KI-Eingaben und Replay der Korp bis zum gemeinsamen Pass gleich. Der Einsatz von 199 zeigt die echte Folge. [Verdeckte Antworten](../../../tests/project-lion/hidden-damage-options.test.ts) |
| Zusatzangaben zum Angebot | Native und nummerierte Einreichung lehnen zusätzliche Ziele und Auswahlen vor der Ausführung ab. Die normale Credit-Aktion bleibt legal. Bei einem Run darf die Eingabe das bereits gebundene Fort bestätigen. Die Engine besitzt ihre bestätigten Angaben unabhängig vom Eingabeobjekt. [Spieleraktionen](../../../tests/project-lion/action-submission.test.ts) |
| Beschädigte Momentaufnahme | Die Erstschadenfolge bindet den Aufrufer außerhalb des Stapels. Bei Verlust des Aufrufers oder des ganzen Stapels vor oder nach der Ziehung scheitern Prüfung und Antwort. Eigenständige Ziehungen nach ICE-Schaden bleiben zulässig. [Bezahlter Stresstest](../../../packages/engine/src/index-tests/mechanics/paid-stress-test-return.test.ts) |
| Fehlende Schadenshöhe | Die Kurzchronik zeigt neben Wurf und Tags das tatsächliche Ergebnis. Direkter Treffer, Verzicht auf Nachreaktion und Verzicht auf Prävention ergeben jeweils genau eine Schadensangabe. Der [Rendertest](../../../apps/web/app/chronicle-schlaghund-render.test.tsx) prüft beide Seiten in DE, EN und FR, jeweils live und im Replay sowie kurz und mit Regeln. |

**Nacharbeit aus den drei unabhängigen Prüfungen.** Eine Teilabwehr
öffnete die bereits abgerechnete Zahlung für Vollkörper-Konversion erneut.
Im Gegenbeispiel zahlte die Korp drei Credits. Nach einem Schutzmarker
blieben zwei Schadenspunkte bei einer Handkarte. Die erneute Zahlung mit
null verfügbaren Credits verhinderte fälschlich beide Punkte. Jetzt endet
die Partie korrekt. Bei ausreichend Handkarten kann der Runner weitere
Marker einsetzen. Der erste reine Präventionspass nach Cybertech bleibt
im verstärkten Halt erhalten. Die Chronik nennt beim Pass nur die Quellen
der gerade beantworteten Stufe.

Bei der Einreichung führten alternative Listennamen zu unterschiedlichen
Ergebnissen. Außerdem konnte eine spätere Änderung des ursprünglichen
Eingabeobjekts die Aufzeichnung verfälschen. Die vier zulässigen Formen
führen nun zur gleichen ICE-Zahlung. Selbst wenn der Einreicher anschließend Ziel,
Optionsliste oder Betrag ändert, bleiben Ereignis und Replay unverändert. Die Nachprüfung hat alle fünf Befunde freigegeben.

**Prüfgrenzen.** Das Speicherproblem trat in absichtlich beschädigten
Kopien auf. Ein Verlust bei regulärer Speicherung wurde nicht beobachtet.
Laufende Erstschadenfolgen ohne die neue Rückkehrbindung werden abgewiesen.
Die [erneute Pilotmessung](project-lion-piloten.md#nachprüfung-der-rückkehrbindung)
belegt den Platzbedarf. Die Chronik wurde als HTML ohne Browser und
CSS geprüft. Für `off` und `normal` bleibt ein echter Reaktionshalt
beobachtbar. Bei der KI enthält `observedTurnPlanAction` weiterhin die
ausgewählten Zahlungsquellen ohne die einzelnen Beträge. Die Beträge sind
im privaten Engine-Beleg und im Replay erhalten. Eine Auswirkung auf eine
reguläre KI-Entscheidung ist in diesen Prüfungen nicht belegt.

**Nachweise für den Arbeitszweig.** Die vier Fachcommits sind
`c0f5a34c60` für Eingaben, `69b3bea88d` für Schaden und verdeckte Reaktionen,
`137515a159` für die Rückkehrbindung und `4ef1842277` für die Chronik.
Alle 296 gezielt ausgewählten Tests sind bestanden. Dazu gehören 234
Engine-Fälle, 33 paketübergreifende Vergleiche einschließlich dreier
SQLite-Wiederaufnahmen, fünf Server-, 17 KI- und sieben Webfälle.
Wiederholungen derselben Tests sind nicht mitgezählt. Die Typprüfungen für
Shared, Engine, KI, Server, Web und die betroffenen paketübergreifenden
Vergleiche sind bestanden. Das gilt auch für die Prüfungen zu
Engine-Struktur, Auswahlquellen, Paketgrenzen, Credit-Zuwachs, KI-Hinweisen
und den drei Sprachkatalogen. Die Nachprüfung endete vor der lokalen Übernahme.

### Lokale Übernahme

Am 26.12.2026 wurde `codex/project-lion` bis `fa5f422bcd` mit dem lokalen
`main` auf `480c0ea16b` konfliktfrei zusammengeführt. Auf `main` hatte sich
seit der Abzweigung geändert, welche Kartenkennung die Spielseiten bei
einer [Zähleränderung innerhalb eines Effekts](../../../packages/engine/src/game/events/public-card-bindings.ts)
sehen. Deshalb wurde dieser Pfad zusammen mit den Lion-Ereignissen geprüft.

Alle 48 gezielten Tests am gemeinsamen Stand bestanden.

- 18 Engine-Tests prüften die öffentlichen Ereignisse und die Kartenkennungen
  bei [Gravekeeper](../../../packages/engine/src/index-tests/mechanics/rip-gravekeeper.test.ts).
- 14 paketübergreifende Tests prüften [verdeckte Reaktionen](../../../tests/project-lion/hidden-damage-options.test.ts)
  sowie die [Wiederaufnahme aus SQLite](../../../tests/project-lion/stack-persistence.test.ts)
  für Bezahlten Stresstest, TRAP und Schlaghund. Nach Rücknahme und erneuter
  Entscheidung wurden die fünf Credits pro Verlauf genau einmal ausgezahlt.
- 16 Webtests prüften die Chronik für beide Seiten bei Zähleränderungen
  und bei [Schlaghund](../../../apps/web/app/chronicle-schlaghund-render.test.tsx).

Für unveränderte Pfade gelten die Nachweise der Nachprüfung. Es gab keinen
Gesamtlauf.

### Verbliebene Felder im GameState

Nach LION-11 verblieben 47 Felder mit dem Präfix `pending`. Die
[Umfangsentscheidung](project-lion-ablaeufe.md#umfang-nach-den-piloten)
begründet die damalige Auswahl. Die [Zuordnung aller 47 Felder in Lion 2](project-lion-2.md#welche-daten-die-engine-behalten-muss)
ergänzt die ursprüngliche Einteilung. Auch Listen und Phasen können
Rückgaben enthalten. Ein Feld kann mehrere Varianten abdecken.

### In LION-12 behobener Befund zum Run-Beginn

Bei der Prüfung nach der Übernahme auf `e2368b0682` ließ sich mit Cerberus
oder Mastiff eine übersprungene Entscheidung der Nachtapotheke reproduzieren.
Dieser Ablauf lag außerhalb der drei umgestellten Aufrufer. Die
[Reproduktion und Gegenproben](project-lion-2.md#reproduktion-und-befunde)
sowie die [lokale Übernahme von LION-12](project-lion-2.md#lokale-übernahme)
führt Lion 2.
