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

## Sichere oder zufällige externe Stärkeunterstützung

`runnerRunStrengthBoost` bindet eine aktive eigene installierte Quelle und
einen aktiven eigenen installierten Icebreaker während einer ICE-Begegnung.
Der Targetfilter umfasst gehostete Programme und verlangt keine passende
ICE-Sorte; die normale Brechfähigkeit behält ihren Matcher und Stärkevergleich.
`amount`, `duration: current_run | current_encounter` und die optionale
`dieAlternative` (W6, Erfolgsschwelle, Betrag) sind unabhängige Parameter.
`cost` trägt die vollständige Union aus Tappen und Selbsttrash; bei Selbsttrash
dürfen weder Quelle noch abhängige gehostete Programme Ziel sein.

Quelle, Ziel und Modus stehen bereits im kanonischen Angebot fest.
Beide Modi teilen die physische Quellenbegrenzung pro Run. Auch ein Wurf ohne
Bonus verbraucht sie. Der sichere Modus verbraucht keinen Zufall; der Würfelmodus
zieht genau einmal über den normalen RNG-Owner mit Run, Quelle und Ziel im
RandomPurpose. Ein verhindertes Selbsttrash bezahlt die Wirkung nicht.
Bezahlte Fortsetzungen bewahren Betrag, Dauer, Modus und Würfelparameter.

`game/run/runner-strength-boost.ts` besitzt die deterministische Wirkung,
einschließlich Nutzungsbeleg. Ausführung und bedingte Nachherquotes rufen
denselben Owner auf. Begegnungsstärke verwendet
`temporary-breaker-strength.ts`; der gewöhnliche Begegnungsabschluss entfernt
sie, während die Quellenbegrenzung bis Runende bleibt. Mehrere Kopien addieren
ihre Beiträge. Der gemeinsame öffentliche Stärke-Ergebnisowner veröffentlicht
das Ende der Begegnungsbeiträge mit Quelle und Empfänger.

`runnerStrengthBoostQuote` bindet die ausdrückliche Annahme eines gewählten
Ergebnisses an Action, StateVersion, Run, Quelle, Ziel, Modus und Dauer.
`visibleRunnerRunContinuationBoard` leitet für jedes mögliche Ergebnis das
gesamte Brett neu ab; es werden weder der Seed vorausgelesen noch künftige
LegalActions erzeugt. Unterbrechbare Quellenkosten ergeben vor ihrer
Auflösung `complete: false` ohne Nachherzahlen. Die nummerierte Darstellung
entfernt die private Quote.

Die Bewertung bleibt in `runner.convert_run_window`. Vollständige aktuelle
Begegnungszahlungen, Ressourcenpools und Restpfad stammen aus den bestehenden
Kosten- und Pfadownern. Ein Wurf muss auch bei Misserfolg den gebundenen
Fortsetzungspfad finanzieren; der sichere Modus darf einen zuvor unbezahlbaren
Pfad ermöglichen. Ohne früheren KI-Runvertrag braucht der aktuelle Run einen
vollständig sichtbaren, finanzierten Restpfad. Nutzen und Variantenvergleich
verwenden dieselbe Begegnungsökonomie wie Pumpen und Brechen. Ohne aktuelle
Ersparnis bleibt die Nutzung erhalten. Ein Wurf setzt eine öffentliche
Beobachtungsgrenze, nach der ausschließlich die neuen nativen Angebote gelten.
Die begrenzte Vorbereitung gehört zu `runner.develop_board_and_hand`; ihr
späterer Nutzwert ist kein aktuelles Guthaben.

Der gemeinsame Umsetzungs- und Prüfplan umfasst:

| Pfad                          | Vertrag, Owner und Nachweis                                                                                                                                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CardSpec, Register, Hints     | Geschlossener `runnerRunStrengthBoost`-Vertrag; sichere und Würfelbeträge, Schwellen 1/4/6, beide Dauern und unabhängige Quellenkosten; generierte Fähigkeiten und mechanische Planning-Projektion.                                         |
| Angebot, Wirkung, Fortsetzung | `card-implementation-run-actions.ts`, `trigger-ability-execution.ts`, `runner-strength-boost.ts`: beide Modi, Tappen/Selbsttrash, direkte und verhinderbare Zahlung, Replay sowie keine doppelte Zahlung oder Ziehung.                      |
| Nutzungsgrenze und Ableitung  | Alle W6-Seiten, Misserfolg, Stapelung, Begegnungs-/Runende, erneute Begegnung, neuer Run, aktive gehostete und nicht passende Breaker; vollständige Nachherboards gegen native Ausführung.                                                  |
| KI                            | `run-window-strength-alternatives.ts` verwendet die bestehenden Kosten-/Restpfadowner; native Installation, sicherer Bonus, Wurf, Verzicht, knappe Finanzierung, anschließende Pumps/Breaks sowie positive DTO-Bindung und Driftgegenfälle. |
| Präsentation                  | Native und nummerierte Menüs, Ziel und Modi mit abweichenden Parametern; tatsächliche einfache/ausführliche Chronik in DE/EN/FR aus beiden Sichten, alle Würfelergebnisse und Ablauf der Stärke.                                            |

Die Szenarien heißen `uncalibrated-test-adapter.test.ts`,
`uncalibrated-test-adapter.native.test.ts` und
`uncalibrated-test-adapter-presentation.test.tsx`. Die vorhandenen
Lockjaw-Szenarien prüfen den bisherigen Selbsttrash-/Runpfad mit.

## Installationsvorschau für Vorratsquellen

`runnerInitialPoolInstallQuote` bindet eine aktuelle reguläre Installation an
Quelle, Optionen, Kosten und StateVersion. Der native Mutationsowner
`projectLegalActionForQuote` bezahlt und installiert auf einer Kopie.
`visibleRunnerRunContinuationBoard` leitet anschließend das gesamte Brett
neu ab, einschließlich anderer Programme, relativer ICE, Subroutinen,
Handkapazität und verbleibender Mittel. Zufall, neue verdeckte Information
oder offene Auswahl liefern `complete: false` ohne Nachherzahlen.
Die nummerierte Spielerpräsentation entfernt diese private Planungsvorschau.
Die gleiche Quote umfasst Cyberpunk-Ressourcen, deren tatsächlich bezahlte
Installation die Crew eines angebotenen Hits verändert. Auch dabei wird das
gesamte Nachherbrett nativ neu abgeleitet; eine bloße Untertypübereinstimmung
begründet keinen zusätzlichen Zugriff.

Die Handentwicklung verwendet diese Fakten für unmittelbar nutzbare
Runvorbereitung. Ein injizierter Runanalyse-Dienst prüft den bisherigen und
den bezahlten Nachherpfad über den bestehenden Runbewerter. Der
[Aufbauowner](../ai/runner-plan-contracts.md#5-runnerdevelop_board_and_hand)
besitzt die Installation; Central besitzt weiterhin die frisch geprüfte
spätere Runentscheidung. Credits und MU bleiben bezahlt, der Handbestand und
die verbleibenden Aktionen werden für die Vorschau angepasst.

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
den vorhandenen Nicht-Noisy-Stealth-Owner mit Cloak. Für TENEBRUM™ Runabout
sichern `tenebrum-runabout.test.ts`, `tenebrum-runabout.native.test.ts` und
`tenebrum-chronicle.test.tsx` den eigenen runbegrenzten Lade- und Rückgabepfad.
