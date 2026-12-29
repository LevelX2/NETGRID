# Klang im Live-Spiel

Stand 29.12.2026

NETGRID spielt über Web Audio 36 Spielsignale aus 38 lokalen WAV-Dateien ab.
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
| Rez | `ice-rez`, `rez_card` | ICE fährt kräftig hoch, andere Karten kürzer und leiser. |
| Run und Encounter | `run-start`, `pump`, `break_subroutine` | Schnell wiederholte Verstärkungen werden stufenweise leiser und höher. Nach 1,2 Sekunden Pause beginnt die Folge neu. Weitergehen und Rez-Verzicht ohne Ergebnis bleiben still. |
| Run-Ausgang | `jack_out`, `run_stopped`, `run_success` | Freiwilliger Rückzug, erzwungenes Ende und Erfolg sind unterscheidbar. Ein Wechsel in den Zugriff kann auch beim letzten Pass hörbar werden. |
| Zugriff | `access` | Kurzer Scanner ohne Information über die Karte. |
| Agenda | `agenda-corp`, `agenda-runner` | Eigene Motive für Punkten und Stehlen. |
| Trash, Virusbereinigung | `trash`, `purge` | Wegschieben einer Karte oder digitaler Bereinigungseffekt. |
| Trace | `trace`, `trace_lock`, `trace_escape` | Corp-Gebot und bestätigtes Ergebnis. Tatsächlicher Tag-Gewinn und erzwungenes Run-Ende haben Vorrang. |
| Tags | `gain-tag`, `remove_tag` | Ortung beim Erhalt, sanftes Lösen beim Entfernen. |
| Schaden und Schutz | `damage-net`, `damage-meat`, `damage-core`, `shield`, `flatline` | Bis zu drei leiser werdende Treffer je Folge derselben Art. Vollständig verhinderter Schaden erhält bei bestätigter Verhinderung einen Schutzklang. Flatline beendet laufende Schadensimpulse. Bei gemischtem Schaden gilt die unten beschriebene Einschränkung. |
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
- Die [Optionen](../ui/options-defaults.md#audio) steuern vier
  [Gruppen](../../../apps/web/lib/audio-mix.ts). Bei 45 Prozent
  Gesamtlautstärke beginnen die drei Gruppen für Spielaktionen, Warnungen
  und Schaden sowie Beitritt, Spielbeginn, Züge und Ergebnis mit je
  100 Prozent, die Menümusik mit 40 Prozent. Die Regler wirken auch auf
  laufende Töne. Die lokale Speicherung verwendet `netgrid-s01-audio`.
  Die [WAV-Wiedergabe](../../../apps/web/lib/audio-assets.ts)
  begrenzt den Pegelfaktor pro Quelle auf 0,8. Die Summe ist dadurch
  nicht auf 0,8 begrenzt. Von acht laufenden oder bereits eingeplanten
  WAV-Quellen weicht bei Bedarf die älteste, unabhängig von ihrer Bedeutung.
- Das [Manifest](../../../apps/web/lib/audio-manifest.ts) führt Dateien,
  Faktoren und Mindestabstände. Das [Audio-Labor](../../../apps/web/app/audio-lab.tsx)
  ist über `?audioLab=1` erreichbar. Der Testmodus für synthetische
  Ersatzklänge steht nur bei Motiven mit dieser bestehenden Funktion zur
  Verfügung. Herkunft und Prüfsummen stehen im
  [Audionachweis](../../../apps/web/public/audio/netgrid/audio-provenance.json).

## Offene Fragen der Wiedergabe

- **Reihenfolge bei gemischtem Schaden.** `damageAudioCuesForEvent` liefert
  die Treffer in Spielreihenfolge. `useActionCueEvents` berechnet einen
  Versatz für die nächste Gruppe. [`playActionCueSound`](../../../apps/web/lib/audio.ts)
  reicht ihn nur für die kurzen Aktionsclips weiter. Im isolierten Firefox
  mit bereits geladenen Puffern starteten bei Hirnschaden, zweimal
  Netzwerkschaden und Fleischschaden die drei Arten gleichzeitig. Nur der
  zweite Netzwerktreffer folgte 140 ms später. Außerdem rechnet der Aufrufer bei
  Wiederholungen mit dem Ziehabstand von 84 ms, die WAV-Wiedergabe mit
  140 ms. Die [Fälle zur Rückzahlung am Run-Ende](../../../apps/web/features/chronicle/chronicle-run-credit-repayment.test.tsx)
  liefern die passenden Ereignisse. Zur Prüfung die geplanten Startzeiten
  der Quellen mit der Reihenfolge vergleichen, auch beim ersten Laden.
- **Erster Abruf und Spielende.** Der Webclient ruft
  `AudioAssetEngine.preloadImportant` derzeit nicht auf. Die erste
  Wiedergabe wartet auf Abruf und Dekodierung. Das [Ergebnis](../../../apps/web/app/page.tsx)
  wird unabhängig von Agenda und Flatline ausgelöst. Ob sich die Motive
  überlagern, hängt von der Zustellung und den bereits verfügbaren Puffern ab.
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
