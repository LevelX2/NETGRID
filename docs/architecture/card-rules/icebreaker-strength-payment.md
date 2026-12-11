# Icebreaker: Stärkevergleich und eigene Stealth-Vorräte

Die CardSpec bindet den Vergleich pro Brechfähigkeit: ohne Parameter gilt
mindestens die ICE-Stärke, `strengthRequirement: equal` verlangt exakt
dieselbe effektive Stärke, `ignore` verzichtet auf diesen Vergleich.
Matcher, Anzahl, Creditpreis und zusätzliche Zustandskosten sind unabhängige
Parameter. Einzelbruch, Gruppenbruch und bezahlte Fortsetzung verwenden
`ability-engine/icebreaker-strength-requirement.ts`. Die normale
`applyAction`-Revalidierung prüft das aktuelle Angebot vor jeder Zahlung.

`increase_strength.amount` ist ein vorzeichenbehafteter ganzzahliger
Modifikator ungleich null. Mehrere Fähigkeiten bleiben getrennte kanonische
Angebote. Begegnungs-, Run- und Zugdauer sind unabhängige Parameter.
`game/state/temporary-breaker-strength.ts` besitzt die gemeinsame Runableitung
für Ausführung und PlayerView. Negative Beiträge werden nicht vor der
Addition entfernt. Begegnungswechsel erhalten Run- und Zugbeiträge;
die jeweiligen Grenzen entfernen nur die zugehörigen Beiträge. Permanente
Stärkemarker bleiben unabhängig bestehen.

## Zahlung und Ersetzung

`icebreakerCreditSourceRestriction: stealth` lässt ausschließlich berechtigte
Stealth-Quellen zu. `requireSelfBreakerForIcebreakerUse` bindet den Vorrat an
die physische eigene Quelle, auch bei mehreren Exemplaren. Die Einschränkung
betrifft die Benutzung, nicht die Installation. Nicht-Noisy-Quellen und
eigener Vorrat können gemeinsam dieselbe Zahlung finanzieren.

`restrictedHostedCreditSource.refresh.mode: replace_spent_credits`
ersetzt nur tatsächlich bezahlte Credits beim nächsten Runner-Zugbeginn.
`capacity` beschreibt die deklarierte Reserve; die Erstbefüllung bleibt
ein unabhängiger Lifecycle-Effekt. Anders als `refill_to_capacity_if_used`
setzt dieser Modus den Vorrat nicht auf eine Kapazität zurück.

Der Zahlungsowner `game/run/run-duration-payment.ts` erfasst echte Zahlungen
in `CardInstance.hostedCreditsSpentSinceRefresh`. Erzwungene Stealth-Verluste
verwenden denselben Counter-Mutationsowner über `loseHostedPaymentCredits`
und erzeugen keinen Ersatzanspruch. Externe Zahlungen verändern den eigenen
Beleg nicht. Zugbeginn addiert den Beleg genau einmal zum Restvorrat und
löscht ihn. Verlassen der Installation verwirft Vorrat und Beleg.

Die öffentliche Poolquote trägt den Modus und `pendingReplacement` durch
PlayerView, KI-DTO und Rigbindung. Der aktuelle Run darf diesen künftigen
Ersatz nicht ausgeben. Nur der explizite Horizont `next_runner_turn` addiert
den belegten Betrag; ein fehlender oder ungültiger Beleg scheitert sichtbar.

## Quellenverbrauch beim Brechen

`icebreakerAbilities[].additionalCost` bindet bei Brechfähigkeiten
`enter_maintenance` oder `trash_source`, jeweils mit `amount: 1`.
Preis, Anzahl, Matcher und Stärkevergleich bleiben unabhängig.
`game/run/breaker-source-cost.ts` bindet den konkreten physischen Träger
in Einzel- und Gruppenangeboten, prüft die Zahlung und verwendet den normalen
Wartungs- beziehungsweise Zonenowner. Creditkosten werden vollständig
bezahlt, bevor die Quelle abschaltet oder den installierten Bereich verlässt.
Ein ungültiger oder unbezahlbarer Aufruf verändert den Zustand nicht.

Die bezahlte Wirkung bleibt an ihr ursprüngliches Angebot gebunden.
Eine unterbrochene Fortsetzung bezahlt nicht erneut und verlangt weder die
bereits getrashte Quelle noch ihren früheren Stärke- oder Kostenbeitrag.
Der Zahlungsbeleg bindet den Quellenverbrauch; gewählte Untertypen bleiben
für die Fortsetzung erhalten. Andere Kopien bleiben unabhängig nutzbar.
Trash verwendet dieselben Hosting-, MU- und Zonenregeln wie anderer
installierter Programmtrash; eine spätere Neuinstallation ist kein
zusätzlich eingeschränkter Sonderfall.

Für aktuelle Selbsttrash-Brechaktionen liefert
`game/view/runner-breaker-source-cost-quote.ts` eine
`runnerRunActionQuote` mit Action, Fähigkeit, Quelle, Run, Preis und
StateVersion. Der gemeinsame native Projektionsowner führt vollständige
Kosten, Wirkung und Checkpoint aus. Erst danach wird das ganze sichtbare
Brett neu abgeleitet: Rig einschließlich gehosteter Programme, relative ICE,
dynamische Subroutinen, Handkapazität und alle verbleibenden Kreditpools.
`encounterAfter` bindet das tatsächlich übrige Subroutinenpaket.
Offene Zahlungs-/Reaktionsauswahlen, neue private Information und nicht
abgeschlossene Übergänge ergeben `complete: false` ohne Nachherzahlen.
Die nummerierte Spielerpräsentation entfernt diese private Planungsvorschau.

`runner.convert_run_window` verwendet dieselben Fakten für vollständige
Begegnungskosten, Zugriffspfad, Reserve und Vergleich mit wiederverwendbaren
Alternativen. Der Zugplan übernimmt den tatsächlichen liquiden Zahlungsanteil
und die veränderte Handkapazität. Eine statische Breakerquote darf den
verbrauchten Träger nicht mehrfach oder auf späteren ICE einsetzen; ohne
nativen Nachherbeleg ist dieser Verbrauch kein exakt bepreister Zukunftspfad.
Mechanische Coverage und Wiederverwendbarkeit sind getrennte Aussagen.
Öffentliche Brechergebnisse nennen Quelle, Ziel, Subroutinen und tatsächlichen
Selbsttrash in DE/EN/FR; gemeinsame Aktionslabels benennen den Zusatzpreis
ohne Wiederholung des Kartennamens.

## Installationsvorschau für Vorratsquellen

`runnerInitialPoolInstallQuote` bindet eine aktuelle reguläre Installation an
Quelle, Optionen, Kosten und StateVersion. Der native Mutationsowner
`projectLegalActionForQuote` bezahlt und installiert auf einer Kopie.
`visibleRunnerRunContinuationBoard` leitet anschließend das gesamte Brett
neu ab, einschließlich anderer Programme, relativer ICE, Subroutinen,
Handkapazität und verbleibender Mittel. Zufall, neue verdeckte Information
oder offene Auswahl liefern `complete: false` ohne Nachherzahlen.
Die nummerierte Spielerpräsentation entfernt diese private Planungsvorschau.

`runner.rig_and_coverage` übernimmt diese gebundenen Fakten über
`projectRunnerRigForKnownPath` für Vorbereitung, dringliche Remote-Deckung
und Vergleich vorhandener Alternativen. Die Kosten bleiben beim bestehenden
Installations-/Finanzierungsowner. Ein fehlender aktueller Installationsbeleg
rechtfertigt keine erfundene Anfangsreserve. Die Pfadbewertung liest die
zugehörigen Stealth-Pools; liquide Credits ersetzen sie nicht.
`runner-initial-pool-install-quote.test.ts` vergleicht das ganze native
Nachherbrett und prüft unbekannte Ergebnisse; der native KI-Fall führt den
Installationskopf, den nachfolgenden Run, Bruch und Agendadiebstahl bis zum
Spielgewinn aus und verwirft veraltete Quellen-, Preis- und Optionsbindungen.

## Umsetzungs- und Prüfplan der gemeinsamen Pfade

| Aufrufpfad                                                        | Owner und Nachweis                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Angebot, Einzel- und Gruppenbruch                                 | `encounter-actions.ts`, `card-runtime-deps-hosts.ts`; exakte Gleichheit mit niedrigerem und höherem Gegenfall, Preise null und abweichender Betrag.                                                                                                       |
| Positive/negative Anpassung und bezahlte Fortsetzung              | `runner-breaker-action-execution.ts`; signierte Beträge in allen drei Dauern, bestehende bezahlte Fortsetzung ohne zweite Zahlung.                                                                                                                        |
| Installationsladung, Zahlung, Verlust, Zugbeginn und Zonenwechsel | Bestehende Lifecycle-, Zahlungs-, Startzug- und Zonenowner; Verbrauch 0/1/2, mehrere Kopien, externer Stealth-Anteil, Verlust ohne Zahlung und Neuinstallation.                                                                                           |
| KI                                                                | `runner.convert_run_window` bewertet die aktuellen Engine-Quotes über die vorhandenen Pump-, Kosten- und Restpfadowner. Vorzeichen und exakter Vergleich bleiben bis zur nativen Ausführung erhalten. Corp-Schutz verwendet dieselbe Stärkezahlschätzung. |
| Präsentation                                                      | Kanonisches Angebot und öffentliches Pump-Ergebnis tragen Betrag, Preis und Dauer. Der vorhandene Stärke-Ergebnisowner veröffentlicht das Ende runlanger Beiträge. DE/EN/FR verwenden dieselben Fakten für beide Sichten.                                 |

Der Quellenkostenpfad ergänzt diesen Plan:

| Aufrufpfad                            | Vertrag, Owner und Nachweis                                                                                                                                                                                                                              |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CardSpec und Generat                  | Geschlossene Kostenunion in `definition-modifier-contracts.ts`, positiver Validator, kanonische Fähigkeit und generierte KI-Hints.                                                                                                                       |
| Einzel-/Gruppenangebot und Ausführung | `breaker-source-cost.ts`, `encounter-actions.ts`, `runner-breaker-action-execution.ts` und `card-runtime-deps-hosts.ts`; unabhängige Preise 0/3, Mengen 1/2 und Vergleiche `ignore/equal`, Zahlungsgrenzen, mehrere Kopien und Replay.                   |
| Bezahlte Fortsetzung                  | Derselbe Ausführungsowner; Unterbrechung nach Credits und Selbsttrash, genau ein Quellenverbrauch und erfolgreicher späterer Bruch.                                                                                                                      |
| Frisches Nachherbrett                 | `runner-breaker-source-cost-quote.ts`; Hosting-Kaskade und dynamisches inneres ICE werden mit der tatsächlichen nativen Anwendung verglichen.                                                                                                            |
| Nativer KI-Kopf                       | `runner.convert_run_window` mit bestehender Zugriffspfad- und Reservebewertung; bezahlter Bruch, gemischte Run-/Poolzahlung, erhaltener dynamischer Restpfad sowie Verzicht bei günstigerem wiederverwendbarem Breaker oder unüberwindbarem innerem ICE. |
| Präsentation                          | Native und nummerierte Angebote sowie echte einfache/ausführliche Chronik für beide Seiten in DE/EN/FR, einschließlich freier und abweichender Preise.                                                                                                   |

Diese Nachweise liegen in `dummy-plug.test.ts`,
`dummy-plug.native.test.ts`, `dummy-plug-chronicle.test.tsx` und
`runner-breaker-action-execution.test.ts`; die CardSpec-Validierung prüft
auch ungültige Quellenkosten.

Die regulär entdeckten Szenarien heißen `looking-glass.test.ts`,
`looking-glass.native.test.ts` und `looking-glass-chronicle.test.tsx`.
Sie prüfen native Anwendung und Replay, die bezahlte Fortsetzung ergänzt
`runner-breaker-action-execution.test.ts`. Die gemischte Zahlung verwendet
den vorhandenen Nicht-Noisy-Stealth-Owner mit Cloak. TENEBRUM™ Runabout ist
in diesem Quellstand noch nicht regulär registriert; seine spätere Kartenproduktion
muss den eigenen runbegrenzten Lade-/Rückgabepfad zusätzlich kombinieren.
