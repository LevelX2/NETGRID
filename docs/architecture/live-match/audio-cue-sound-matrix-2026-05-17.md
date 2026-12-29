# Klang im Live-Spiel

Stand 29.12.2026

NETGRID spielt über Web Audio 36 Spielsignale aus 39 lokalen WAV-Dateien ab.
Der Beitrittsruf, der Ausbauton, kurze Auswahlbestätigungen und der
Gleichstand entstehen direkt im Browser. Die Zuordnung gilt für beide
Spielseiten. Audio verändert weder Spielzustand noch Replay.

## Aktionen und Folgen

| Spielmoment | Klang | Verhalten |
| --- | --- | --- |
| Menü und Arbeitsbereiche | `beyond-the-firewall.ogg` | 48 Sekunden in Schleife nach der ersten Eingabe. Bei sichtbarem Spielbrett, Startlogo, Audio-Labor und ausgeblendetem Tab bleibt die Musik stumm. |
| Beitritt | `playLobbyJoined` | Zwei aufsteigende Tonpaare beim Wechsel vom Warten zur Startbereitschaft oder zum Countdown. |
| Spielbeginn, Zugbeginn | `match-start`, `corp-turn`, `runner-turn` | Der Wechsel in die Zugphase bestimmt das Motiv. `end_turn` hat keinen zusätzlichen Klick. |
| Ziehen, Pflichtziehen | `draw` | Drei abwechselnde Papiergeräusche. Bis zu fünf Impulse im Abstand von 84 ms, mit abnehmendem Pegel. |
| Credits nehmen | `credit` | Ein Münzklang je Gewinnereignis, unabhängig vom Betrag. |
| Creditverlust | `credit_loss` | Absteigende Töne für öffentlich aufgelöste positive `lose_credits`. Normale Kosten und Reservierungen bleiben still. |
| Installation | `install_hidden`, `install_known` | Mechanisches Einrasten nach bestätigter Installation. Verdeckte Slots haben ein gemeinsames Motiv. Eine offene Installation klingt heller aus. |
| Ausbauen | `advance` | Gedämpfter Kontakt und warme Durterz, auch bei verdeckter Karte. |
| Event oder Operation | `play` | Kartenkontakt. Öffentliche Zieh- und Geldfolgen beginnen mit einem Versatz von 140 ms und werden nacheinander angesetzt. |
| Fähigkeit, Reparatur | `ability`, `repair` | Bei Fähigkeiten haben konkrete Folgen wie Ziehen oder ein Run Vorrang vor dem Aktivierungsimpuls. |
| Rez | `ice-rez`, `rez_card` | Beim ICE schließt ein schwerer Riegel. Andere Karten klingen kürzer und leiser. |
| Run und Encounter | `run-start`, `pump`, `break_subroutine` | Ein Kontakt öffnet den Kanal. Schnelle Verstärkungen werden stufenweise leiser und höher. Beim Brechen wechseln sich zwei kurze Knackgeräusche ab. |
| Run-Ausgang | `jack_out`, `run_stopped`, `run_success` | Beim Rückzug sinkt der Ton ab. Beim erzwungenen Ende fällt ein Riegel ins Schloss. Ein aufsteigendes Motiv bestätigt den Erfolg, auch beim letzten Pass vor dem Zugriff. |
| Zugriff | `access` | Derselbe kurze Scan für jede Karte. |
| Agenda | `agenda-corp`, `agenda-runner` | Eigenes Motiv für das Punkten. Beim Diebstahl folgt auf den mechanischen Kontakt ein Akkord aus der Menümusik. |
| Trash, Virusbereinigung | `trash`, `purge` | Wegschieben einer Karte oder digitaler Bereinigungseffekt. |
| Trace | `trace`, `trace_lock`, `trace_escape` | Corp-Gebot und bestätigtes Ergebnis. Tatsächlicher Tag-Gewinn und erzwungenes Run-Ende haben Vorrang. |
| Tags | `gain-tag`, `remove_tag` | Ortung beim Erhalt, sanftes Lösen beim Entfernen. |
| Schaden und Schutz | `damage-net`, `damage-meat`, `damage-core`, `shield`, `flatline` | Bis zu drei leiser werdende Treffer je Folge derselben Art. Bestätigte vollständige Verhinderung löst einen Schutzklang aus. Flatline unterbricht den Run und seine Schadenstöne. |
| Auswahl | `choice` | Dezente Bestätigung, sofern keine spezifische Folge zu hören ist. |
| Ergebnis | `game-won`, `game-lost`, synthetischer Gleichstand | Ergebnis aus der Sicht des Spielers, bei abgeschlossener Serie das Serienergebnis. |

## Rhythmus eines Runs

Die neun Run-Signale sind unabhängig spielbar. Die Ereignisverarbeitung
löst sie unmittelbar nach Bestätigung aus. Pausen entstehen durch die
Entscheidungen der Spielenden. Ein Zahlungsfenster für den Run, einen
Breaker, den Rückzug oder den Agendadiebstahl bleibt bis zur Entscheidung
still. Weitergehen und Rez-Verzicht ohne Ergebnis bleiben ebenfalls still.
Nach 1,2 Sekunden Pause, einem neuen Run oder einer ICE-Aktivierung beginnt
die Tonhöhe der Verstärkungen wieder auf der ersten Stufe.

Die visuellen Hinweise dürfen mehrere Verstärkungen zusammenfassen oder
dem Zugriff Platz machen. Ihr Erscheinen spielt die zugehörigen Run-Töne
kein zweites Mal. Bei einer einzigen Meldung mit mehreren Folgen behält
Schaden Vorrang. Ein bestätigter Karteneffekt kann auch nach dem lokalen
Ausspielton einen Run eröffnen.

Bei rasch aufeinanderfolgenden Ereignissen lädt die
[WAV-Wiedergabe](../../../apps/web/lib/audio-assets.ts) die Dateien parallel
und plant die Einsätze in Spielreihenfolge. Die Abstände gelten für die
Anfänge der Töne. Ausklänge dürfen sich überlappen.

| Vorheriger Einsatz | Mindestabstand zum nächsten Einsatz in der Folge |
| --- | ---: |
| Run-Beginn, Rückzug oder erzwungenes Ende | 240 ms |
| ICE-Aktivierung | 220 ms |
| Verstärkung | 120 ms |
| Gebrochene Subroutine | 160 ms |
| Run-Erfolg | 180 ms |
| Zugriff oder einzelner Schadenstreffer, auch beim Wechsel der Schadensart | 140 ms |
| Agendadiebstahl oder Flatline vor Sieg oder Niederlage | 550 ms |

Eine Rücknahme mit ersetztem Verlauf, der Wechsel der Partie oder
Spielseite und das Ausschalten des Tons verwerfen die laufende Folge.
Für die Vorschau in den Optionen und im Audio-Labor gelten die
Wiederholsperren aus dem Manifest.

## Wiedergabe und Einstellungen

- [Aktionszuordnung](../../../apps/web/app/action-cues.ts) und
  [Ereignisverarbeitung](../../../apps/web/features/actions/useActionCueEvents.ts)
  verwenden die für die Spielseite freigegebenen Ereignisse. Verdeckte
  Kartentypen, Texte, Angebote und erwartete Kosten sind keine Klangquellen.
  Bei einer aufgeschobenen Installation bleibt der erste Schritt still.
  Die Bestätigung nach Speicherfreigabe löst das Einrasten aus. Abbruch
  und blockierte Installation lösen es nicht aus.
- [Lokale Bestätigungen](../../../apps/web/features/actions/local-action-sounds.ts)
  verwenden die Erfolgsquittung nur für Ausbau, Basiscredit und
  Ausspielen. Die Anzeige unterdrückt denselben Ton anhand von Seite,
  Zustandsversion und Aktion. Ein anderes Ergebnis bleibt hörbar.
  Ohne visuelle Hinweise übernimmt die Ereignisverarbeitung die Wiedergabe.
  Öffentliche positive Ressourceneffekte sind unabhängig von der Anzeige.
- Die [Optionen](../ui/options-defaults.md#audio) steuern vier
  [Gruppen](../../../apps/web/lib/audio-mix.ts). Bei 45 Prozent
  Gesamtlautstärke beginnen die drei Gruppen für Spielaktionen, Warnungen
  und Schaden sowie Beitritt, Spielbeginn, Züge und Ergebnis mit je
  100 Prozent, die Menümusik mit 40 Prozent. Die Regler wirken auch auf
  laufende Töne. Die lokale Speicherung verwendet `netgrid-s01-audio`.
  Der Pegelfaktor je WAV-Quelle ist auf 0,8 begrenzt. Für die Summe
  gilt diese Grenze nicht. Bei mehr als acht gleichzeitig klingenden
  WAV-Quellen weicht zuerst eine Verstärkung oder ein Ziehgeräusch,
  andernfalls die zuerst eingeplante, zu diesem Zeitpunkt hörbare Quelle.
- Das [Manifest](../../../apps/web/lib/audio-manifest.ts) führt Dateien,
  Faktoren und Mindestabstände. Das [Audio-Labor](../../../apps/web/app/audio-lab.tsx)
  ist über `?audioLab=1` erreichbar. Der Testmodus für synthetische
  Ersatzklänge steht nur bei Motiven mit dieser bestehenden Funktion zur
  Verfügung. Herkunft und Prüfsummen stehen im
  [Audionachweis](../../../apps/web/public/audio/netgrid/audio-provenance.json).

## Erstes Laden und Grenzen

- Mit dem [Spielbeginn](../../../apps/web/lib/audio.ts) lädt der Client
  bei eingeschaltetem Ton die im Manifest markierten Dateien vor. Dazu
  gehören alle Run-Signale. Fehlt beim Einsatz noch ein Puffer, wartet
  die Wiedergabe auf die Dekodierung. Die Spielaktionen bleiben verfügbar.
- **Tiefe Frequenzen.** Beim Spielstart liegen 99,94 Prozent und bei
  Hirnschaden (`damage-core`) 97,75 Prozent der Signalenergie unter 180 Hz. Grundlage
  sind die vollständigen 48-kHz-WAVs, die quadrierten Beträge der
  Fourierkoeffizienten je Kanal, über die Kanäle summiert. Das beschreibt
  die Dateien. Die Erkennbarkeit auf kleinen Lautsprechern ist offen.

## Hörprüfung

Mit unveränderter Gesamtlautstärke jeweils mehrere Karten ziehen, Credits
nehmen, verdeckt und offen installieren sowie ausbauen. Bei einer
Installation mit Speicherwahl Abbruch und Abschluss getrennt prüfen.
Für den Run-Vergleich eignen sich die öffentlichen Ereignisse 155 bis 172
aus `packages/engine/src/test-fixtures/meta586/bizarre-unrezzed-g15-d354.json`.
Auf Run-Beginn und ICE-Rez folgen vier Verstärkungen, zwei gebrochene
Subroutinen, der Übergang zum Zugriff, ein Scan und der Agendadiebstahl.
Die Zeitabstände beim Vergleich beider Fassungen gleich halten. Zusätzlich
eine gebündelte Zustellung im schnellen Bot-Spiel prüfen. Zum Vergleich
die visuellen Hinweise ausschalten und jede Lautstärkegruppe einzeln
stummschalten. Spielstart, Schadensarten, Flatline und den letzten
Agendapunkt auf Kopfhörern und kleinen Lautsprechern vergleichen.

Mit der aktuellen Engine lässt sich die Folge durch einen Run auf F&E
mit Jackhammer gegen Fire Wall (457) und das bereits aktive innere ICE
(449) nachstellen. Oben auf F&E liegt Project Venice (65).
Nach dem äußeren ICE den Rückzug wählen oder in einem
eigenen Durchlauf dessen Subroutine auslösen. Für gemischten Schaden
die [Rückzahlung am Run-Ende](../../../apps/web/features/chronicle/chronicle-run-credit-repayment.test.tsx)
prüfen. Bei Hirnschaden, zweimal Netzwerkschaden und Fleischschaden
liegen die vier Einsätze bei 0, 140, 280 und 420 ms. Das gilt auch
beim ersten Laden.
