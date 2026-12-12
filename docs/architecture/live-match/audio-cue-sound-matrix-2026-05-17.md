# Klang im Live-Spiel

Stand 12.12.2026

NETGRID spielt lokale WAV-Dateien über Web Audio ab. Der Ausbauton und
kurze Auswahlbestätigungen entstehen direkt im Browser. Die Zuordnung gilt
für beide Spielseiten. Audio verändert weder Spielzustand noch Replay.

## Aktionen und Folgen

| Spielmoment | Klang | Verhalten |
| --- | --- | --- |
| Spielbeginn, Zugbeginn | `match-start`, `corp-turn`, `runner-turn` | Der Wechsel in die Zugphase bestimmt das Motiv. `end_turn` hat keinen zusätzlichen Klick. |
| Ziehen, Pflichtziehen | `draw` | Drei abwechselnde Papiergeräusche. Bis zu fünf Impulse im Abstand von 84 ms, mit abnehmendem Pegel. |
| Credits nehmen | `credit` | Ein Münzklang je Gewinnereignis, unabhängig vom Betrag. |
| Creditverlust | `credit_loss` | Absteigende Töne für öffentlich aufgelöste positive `lose_credits`. Normale Kosten und Reservierungen bleiben still. |
| Installation | `install_hidden`, `install_known` | Mechanisches Einrasten nach bestätigter Installation. Verdeckte Slots haben ein gemeinsames Motiv. Eine offene Installation klingt heller aus. |
| Ausbauen | `advance` | Gedämpfter Kontakt und warme Durterz, auch bei verdeckter Karte. |
| Event oder Operation | `play` | Kartenkontakt. Öffentliche Zieh- und Geldfolgen beginnen mit einem Versatz von 140 ms und werden nacheinander angesetzt. |
| Fähigkeit, Reparatur | `ability`, `repair` | Bei Fähigkeiten haben konkrete Folgen wie Ziehen oder ein Run Vorrang vor dem Aktivierungsimpuls. |
| Rez | `ice-rez`, `rez_card` | ICE fährt kräftig hoch, andere Karten kürzer und leiser. |
| Run und Encounter | `run-start`, `pump`, `break_subroutine` | Schnell wiederholte Verstärkungen werden stufenweise leiser und höher. Nach 1,2 Sekunden Pause beginnt die Folge neu. Weitergehen und Rez-Verzicht ohne Ergebnis bleiben still. |
| Run-Ausgang | `jack_out`, `run_stopped`, `run_success` | Freiwilliger Rückzug, erzwungenes Ende und Erfolg sind unterscheidbar. Ein Wechsel in den Zugriff kann auch beim letzten Pass hörbar werden. |
| Zugriff | `access` | Kurzer Scanner ohne Information über die Karte. |
| Agenda | `agenda-corp`, `agenda-runner` | Eigene Motive für Punkten und Stehlen. |
| Trash, Virusbereinigung | `trash`, `purge` | Wegschieben einer Karte oder digitaler Bereinigungseffekt. |
| Trace | `trace`, `trace_lock`, `trace_escape` | Corp-Gebot und bestätigtes Ergebnis. Tatsächlicher Tag-Gewinn und erzwungenes Run-Ende haben Vorrang. |
| Tags | `gain-tag`, `remove_tag` | Ortung beim Erhalt, sanftes Lösen beim Entfernen. |
| Schaden und Schutz | `damage-net`, `damage-meat`, `damage-core`, `shield`, `flatline` | Bis zu drei leiser werdende Treffer. Vollständig verhinderter Schaden erhält bei bestätigter Verhinderung einen Schutzklang. Flatline beendet laufende Schadensimpulse. |
| Auswahl | `choice` | Dezente Bestätigung, sofern keine spezifische Folge zu hören ist. |
| Ergebnis | `game-won`, `game-lost`, synthetischer Gleichstand | Ergebnis aus der Sicht des Spielers, bei abgeschlossener Serie das Serienergebnis. |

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
- In den Optionen greifen Stummschaltung, Gesamtlautstärke und die
  drei Gruppen Spielaktionen, Warnungen und Schaden sowie Spielbeginn,
  Züge und Ergebnis. Die [Gruppen](../../../apps/web/lib/audio-mix.ts)
  beginnen bei 100 Prozent der eingestellten Gesamtlautstärke. Die lokale
  Speicherung verwendet `netgrid-s01-audio`. Die Gruppen wirken auch auf
  laufende Töne. Die WAV-Wiedergabe begrenzt den Masterpegel auf 0,8
  und die Anzahl gleichzeitiger Quellen auf acht.
- Das [Manifest](../../../apps/web/lib/audio-manifest.ts) führt Dateien,
  Faktoren und Mindestabstände. Das [Audio-Labor](../../../apps/web/app/audio-lab.tsx)
  ist über `?audioLab=1` erreichbar. Der Testmodus für synthetische
  Ersatzklänge steht nur bei Motiven mit dieser bestehenden Funktion zur
  Verfügung. Herkunft und Prüfsummen stehen im
  [Audionachweis](../../../apps/web/public/audio/netgrid/audio-provenance.json).

## Hörprüfung

Mit unveränderter Gesamtlautstärke jeweils mehrere Karten ziehen, Credits
nehmen, verdeckt und offen installieren sowie ausbauen. Bei einer
Installation mit Speicherwahl Abbruch und Abschluss getrennt prüfen.
Für den Run-Vergleich eignen sich die öffentlichen Ereignisse 155 bis 171
aus `packages/engine/src/test-fixtures/meta586/bizarre-unrezzed-g15-d354.json`.
Die Folge enthält vier Verstärkungen, zwei gebrochene Subroutinen, den
Übergang zum Zugriff und einen Scan. Die Impulse zeitlich wie beim Spielen
verteilen. Zum Vergleich die visuellen Hinweise ausschalten und jede
Lautstärkegruppe einzeln stummschalten.
