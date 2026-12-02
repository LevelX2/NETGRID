---
activityId: act-2026-12-02-card-menu-escape
status: inbox
kind: fix
area: ui
priority: low
primaryAgent: small-adjustments-agent
requiresImplementation: true
createdAt: 2026-12-02
startedAt:
completedAt:
branch:
releaseTarget:
blockedBy: []
resultArtifacts: []
checks: []
---

# Kartenaktionsmenü mit Escape schließen

## Ziel

Escape schließt das aktuelle Kartenaktionsmenü und setzt den Fokus auf den
zugehörigen Auslöser zurück.

## Kontext und Quellen

Der frühere Fachreview vom 18.10.2026 beschrieb dies als verbliebenen kleinen
UI-Befund bei Loan from Chiba, 390 × 844 Pixeln und aktivem Runnerzug.
Am 02.12.2026 verwendet `CardActionsPopover.tsx` weiterhin `popover="manual"`
ohne Escape-Handler oder Schließcallback. `CardView.tsx` bindet die Sichtbarkeit
an den von außen gelieferten Auswahlzustand. Den aktuellen vollständigen
Schließpfad vor der Umsetzung im Browser verifizieren.

- `apps/web/features/cards/CardActionsPopover.tsx`
- `apps/web/features/cards/CardView.tsx`
- `apps/web/app/page.tsx`: `selectActionCard` und Auswahlzustand
- `docs/architecture/ui/ui-structure-guide.md#kartenaktionsmenüs`

## Scope und Akzeptanz

- Escape am Auslöser und innerhalb des Menüs schließt nur dieses Menü.
- Der Fokus kehrt zum passenden Auslöser zurück.
- Es wird keine PlayerAction gesendet und kein erforderliches Choice- oder
  Run-Fenster verworfen; Klick, Tab und Touch bleiben nutzbar.
- Ein fokussierter Interaktionstest sichert den tatsächlich verwendeten Pfad.
- Falls der Befund bereits behoben ist, den Nachweis führen und das Paket
  ohne zusätzlichen Verhaltenspatch abschließen.

## Nicht im Scope

Redesign, Regel- oder KI-Änderungen und pauschales Schließen anderer Overlays.

## Ergebnisnotiz

Noch offen. Der alte ausführliche Reviewbericht wird für diese Aufgabe nicht benötigt.
