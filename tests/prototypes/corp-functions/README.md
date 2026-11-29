# Drei wartungsfreie Corp-Funktionen

Dieser isolierte Datenbatch auf `ade896b4d` implementiert die unveränderten
kanonischen Quellen als normale experimentelle AST-CardSpecs:

| ID  | Studioquelle  | DE / EN                            | Mechanik                                                                                                                         |
| --- | ------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 635 | `card:mw-c09` | Verbundwall / Composite Wall       | Rez 5, Stärke 3, Wall; zwei getrennte Run-Ende-Subroutinen                                                                       |
| 636 | `card:mw-c10` | Drehkreuz / Turnstile              | Rez 1, Stärke 2, Code Gate; zweimal ein Creditverlust bis null, ohne Zahlungswahl oder Run-Ende                                  |
| 637 | `card:mw-c17` | Leitungsbörse / Bandwidth Exchange | Node, Rez 4, Trash 3; ein allgemeiner Credit am eigenen Corp-Zugbeginn bei aktiver gerezzter Installation, ohne endlichen Vorrat |

Die Quellen unter `packages/cards/src/experimental/corp-functions/` bleiben
außerhalb der normalen Discovery. Der unveränderte generische Enginepfad
besitzt Regeln, Kosten, Subroutinen und Lifecycle. Es gibt keine neue Wartung,
keinen neuen Marker und keine produktive KI-Verhaltensänderung. Die acht
bisherigen Prototypen und ihre Quellen bleiben unverändert.

`adapter.ts` wählt ausschließlich für den lokalen Vitest-Prozess die echten
experimentellen Quellen aus. Die lokale Capability- und Forschungszulassung
verwendet dieselbe angenommene Brücke wie 627/628. Der native Hintcompiler,
Definitionen, DEEN-Projektion, PublicCardView, PlayerView und LegalActions
laufen durch ihre normalen Owner. Öffentliche Discovery-, Support- und
Deckbibliotheksdaten bleiben unverändert.

Das lokale Quellenpaket heißt eindeutig
`data/local/corp-function-prototypes/corp-635-637-source-package.json`.
Es enthält die drei vollständigen Originalrevisionen einschließlich exakter
DE/EN-Regeltexte, DesignNotes, Header, JSON-Verweise und neun Fachpässe.
SHA256: `788ed17a50a9aeee8717b8520b6b41fdbf8cdf1e189a8d7be729c932375a2810`.
Die separat gebundene Datei `corp-635-637-current-canonical-control.json`
bestätigt dieselben vollständigen Revisionen bei aktuellem Setstand 6.
Der ursprüngliche 54ec-AgentInput bleibt als Revision 5 dokumentiert;
keine Quelle wird zurückdatiert und keine neue globale Freigabe abgeleitet.

Die fokussierten Tests verwenden echte Engineaktionen mit mechanischen
Testdecks. Sie prüfen normale ICE-Installation und Rez, exakte Stärke,
zwei getrennte Subroutinen, Teil- und Vollbruch, Kreditverlust bis null,
Timing und aktuelle Kostenvalidierung. Die Assetfälle umfassen Rez ohne
Sofortertrag, Corp-/Runner-Zugbeginn, vierzehn Auszahlungen ohne Vorrat,
mehrere Kopien mit echter privater Reihenfolgewahl, ungültige Choices,
HQ/Archives/Runner-Score-Gegenfälle, Aus- und Wiedereinbau sowie tatsächlichen
Zugriff und Trashing für drei Credits. Ereignisse werden nativ erneut
abgespielt und StateHashes verglichen. Hidden-Info- und eigene
Workspace-Auflösungsgegenfälle sind enthalten.

Die KI konsumiert aktuelle echte Quotes. `corp.defend_servers` entscheidet
im nativen Rezfenster: im geprüften Zustand für Rez des Verbundwalls und
gegen Rez des Drehkreuzes. Der Test erzwingt keine Rezentscheidung. Beide
Subroutinen erscheinen getrennt als ETR beziehungsweise Credit-Tax in den
nativen Hints; die Engine-Continuation benennt das tatsächliche Run-Ende.
Für Leitungsbörse erkennt der Compiler Lifecycle/Gain-Credits und die echten
Installations-/Rezkosten. Eine tatsächliche Übernahme ihrer unbegrenzten
passiven Economy durch den KI-Owner ist hier nicht belegt: Die geprüften
Entscheidungen wählen Defense-Draw beziehungsweise einen Economy-Geldklick.
Die Implementierung verändert dafür weder Planung noch Bewertung.

Mit Node 24 im eigenen Worktree:

```powershell
corepack pnpm exec vitest run tests/prototypes/corp-functions --maxWorkers=1
corepack pnpm exec tsc -p tests/prototypes/corp-functions/tsconfig.json --noEmit
```

Die Quellenprüfung benötigt das lokal gebundene Drei-Karten-Paket und die
aktuelle Read-only-Kontrolle aus dem Reviewarchiv. Eigenständige legale
45er-Decklisten, Spiele und neue ActorCaptures sind eine spätere gesondert
beauftragte Stufe. Es gibt keine erfundenen Native-UI-Receipts und keine
Pool-, Support- oder Balancefreigabe. Die setweiten offenen Befunde bleiben
offen.
