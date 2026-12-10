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

Die regulär entdeckten Szenarien heißen `looking-glass.test.ts`,
`looking-glass.native.test.ts` und `looking-glass-chronicle.test.tsx`.
Sie prüfen native Anwendung und Replay, die bezahlte Fortsetzung ergänzt
`runner-breaker-action-execution.test.ts`. Die gemischte Zahlung verwendet
den vorhandenen Nicht-Noisy-Stealth-Owner mit Cloak. TENEBRUM™ Runabout ist
in diesem Quellstand noch nicht regulär registriert; seine spätere Kartenproduktion
muss den eigenen runbegrenzten Lade-/Rückgabepfad zusätzlich kombinieren.
