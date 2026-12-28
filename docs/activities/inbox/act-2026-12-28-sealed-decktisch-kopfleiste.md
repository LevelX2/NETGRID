---
activityId: act-2026-12-28-sealed-decktisch-kopfleiste
status: inbox
kind: fix
area: ui
priority: normal
primaryAgent: small-adjustments-agent
requiresImplementation: true
createdAt: 2026-12-28
startedAt:
completedAt:
branch:
releaseTarget:
blockedBy: []
resultArtifacts: []
checks: []
---

# Verdeckte Felder beim Scrollen am Sealed-Deck-Tisch prüfen

## Ziel

Den oberen Rand des Deck-Tischs bedienen können, ohne für verdeckte Felder zurückscrollen zu müssen.

## Kontext und Quellen

Beim Hochscrollen im Spieltest vom 28.12.2026 lag der obere Balken gelegentlich über Feldern. Ein kurzes Gegenscrollen machte sie wieder erreichbar. Welche Leiste und welche Scrollposition das auslösen, ist noch zu reproduzieren.

## Scope

Den Übergang zwischen Navigation, Sealed-Statusleiste und Deck-Tisch prüfen und die Ursache der Überdeckung beheben. Eingeklappte und ausgeklappte Steuerung berücksichtigen.

## Nicht im Scope

Keine generelle Neugestaltung der Navigation oder Änderung der Deckbauzeit.

## Akzeptanzkriterien

- [ ] Bei einem längeren Stapel nach unten und wieder hoch scrollen. Obere Bedienelemente und fokussierte Felder in Tisch und Bibliothek bleiben vollständig erreichbar.
- [ ] In Firefox mit unterschiedlicher Fensterhöhe, Zoom und umgebrochener Navigation sowie nach dem Umschalten der Steuerung prüfen.
- [ ] Die eingeklappte Ansicht nutzt weiterhin die freie Höhe. Die persönliche Tischansicht erhält keinen unnötigen oberen Abstand.

## Umsetzungshinweise

Die gemessenen Leistenhöhen in `SealedEditorStatus.tsx` und ihre Verwendung in `deck-editor.css` mit dem tatsächlich scrollenden Element abgleichen. Reproduktionsweg und betroffene Felder vor der Korrektur benennen.

## Ergebnisnotiz

Noch offen.
