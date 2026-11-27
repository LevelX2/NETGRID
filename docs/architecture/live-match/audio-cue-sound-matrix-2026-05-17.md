# Audio-Cue-Soundmatrix 2026-05-17

## Entscheidung

NETGRID nutzt lokale WAV-Assets gemäß `apps/web/lib/audio-manifest.ts` und synthetische Web-Audio-Sounds. Credits und Kartenziehen werden direkt mit Web Audio erzeugt; dafür sind keine externen Soundassets nötig. Audio bleibt lokal, optional und an die bestehende Lautstärkeregelung gebunden.

## Matrix

| Ereignisfamilie              | Action-/Event-Typen                                                                           | Soundart                  | Wirkung                                                                                          | Prioritaet |
| ---------------------------- | --------------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------ | ---------- |
| Zugwechsel                   | `end_turn`                                                                                    | `turn`                    | kurzer, tiefer Statuswechsel                                                                     | mittel     |
| Kartenziehen                 | `mandatory_draw`, `draw_card`, öffentliche aufgelöste `draw_cards`-Effekte                    | `draw`                    | kurzer Papier-Snap je tatsächlich gezogener Karte, höchstens fünf je Ereignis                    | hoch       |
| Credits                      | `gain_credit`, öffentliche aufgelöste `gain_credits`-Effekte                                  | `credit`                  | kurzes metallisches Münzklimpern, einmal je Ereignis                                             | hoch       |
| Installation verdeckt        | `install_card` redacted                                                                       | `install_hidden`          | gedeckter mechanischer Klick ohne Kartenhinweis                                                  | hoch       |
| Installation offen           | `install_card` public                                                                         | `install_known`           | kurzer technischer Klick                                                                         | mittel     |
| Karte ausbauen               | `advance_card` bei offenen und verdeckten Karten                                               | `advance`                 | gedämpftes Einrasten mit warm ausklingender Durterz                                              | mittel     |
| Karte spielen                | `play_event`, `play_operation`                                                                | `play`                    | zweistufiger Ausspiel-Akzent                                                                     | mittel     |
| Rez                          | `rez_ice`                                                                                     | `rez`                     | leises Power-up                                                                                  | hoch       |
| Run / Encounter              | `start_run`, `continue_run`, `decline_rez`, `pump_breaker`, `break_subroutine`                | `run`                     | kurzer Netzwerk-/Scanimpuls                                                                      | hoch       |
| Zugriff                      | `access_card`                                                                                 | `access`                  | einzelner Scan-Ping                                                                              | hoch       |
| Agenda                       | `score_agenda`, `steal_agenda`                                                                | `agenda`                  | heller, klarer Erfolgshinweis                                                                    | hoch       |
| Trash / Purge                | `trash_accessed_card`, `trash_resource`, `purge_virus_counters`                               | `trash`                   | kurzer dumpfer Abwurf                                                                            | mittel     |
| Tag erhalten                 | öffentliche Folgeevents mit positivem `tagsAdded` oder gleichwertigem öffentlichem Tag-Zähler | `gain_tag`                | unverwechselbarer Target-Lock-Alarm: drei hohe Ortungsimpulse und ein tiefer Lock-on-Abschluss   | hoch       |
| Damage                       | öffentliche, aufgelöste Damage-Impacts mit positivem `damageAmount`                           | `damage`                  | kurzer, abwärts gleitender Synth-Laserschuss; ein Impuls je tatsächlich erlittenem Schadenspunkt | hoch       |
| Tag entfernen                | `remove_tag`                                                                                  | `tag_or_damage`           | kurzer dunkler Statusakzent                                                                      | mittel     |
| Choice                       | `resolve_choice`                                                                              | `choice`                  | dezenter Interface-Klick                                                                         | niedrig    |
| Spielende                    | `game_end` und Result-Modal                                                                   | `game_end` / Result-Sound | klarer Abschluss                                                                                 | hoch       |

## Bewusst still oder generisch

- Sichtbar redigierte/hidden Aktionen bekommen nur generische Soundfamilien, z. B. `install_hidden`; kein Sound darf verdeckte Kartentypen, Kartennamen oder Zielinhalte verraten.
- Automatische Systemeffekte bleiben standardmaessig still, solange `includeAutomaticEffectCues` nicht aktiv ist.
- Ein tatsächlich erhaltener Runner-Tag und tatsächlich erlittener Schaden sind davon ausgenommen: Bei aktiviertem Audio erklingen `gain_tag` und `damage` auch dann, wenn visuelle Action-Cues deaktiviert sind. Mehrere gleichzeitig erhaltene Tags spielen das Tag-Motiv einmal; jeder Schadenspunkt erzeugt dagegen einen eigenen Damage-Impuls. Vollständig verhinderter Schaden bleibt still.
- Dasselbe gilt für öffentliche aufgelöste Credit- und Zieheffekte: `resourceEffectSounds` liest ausschließlich positive öffentliche `resolvedEffects` aus neu empfangenen Ereignissen, unabhängig von visuellen oder automatischen Action-Cues. Ausspielkosten, Angebotsmengen, Kartentexte und verdeckte Karteninhalte werden dafür nicht ausgewertet. Nullbeträge, private Effekte und nicht aufgelöste Angebote bleiben still.
- Der lokale Aktionston erklingt einmal bei der passenden Erfolgsquittung.
  Die Ereignisanzeige lässt diesen Primärton aus. Eine Karte mit Credit-
  und Zieheffekt spielt zusätzlich beide bestätigten Effektsounds.
  `gain_credit`, `draw_card` und `mandatory_draw` verwenden bereits den
  jeweiligen Primärton. Mehrere Effekte derselben Familie werden pro
  Ereignis zusammengefasst.
- Sehr haeufige Kleinstereignisse bleiben leise und kurz, damit KI-gegen-KI oder lange Runs nicht akustisch ueberladen.

## Naechste Kandidaten

- Falls spaeter Audio-Smokes oder reproduzierbare UI-Demos entstehen, sollte der Noise-Anteil im Draw-Snap seedbar gemacht werden.
- Falls lokale Assets gewuenscht sind, nur kurze selbst erzeugte oder eindeutig lizenzsichere Dateien versionieren.
