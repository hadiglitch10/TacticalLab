# Decision Log

Add meaningful decisions at the top. Include date, decision, reason, and consequences.

## 2026-12 — Tactical Insights Engine Phase 1
**Decision:** Generate deterministic, rule-based, evidence-backed insights from completed scenario evaluations. Analyze each scenario independently; reception-space comparisons never cross scenario boundaries, and sequence-wide extrema require complete reception measurement coverage. Continuation findings use usable geometric options and do not imply pass success. Do not assign an overall score, rank, or winner.

**Reason:** Keep insights reproducible, traceable to evaluation evidence, and appropriately limited by the available measurements.

**Consequences:** Missing measurements are called out instead of being inferred. The insights do not claim actual pressure, safety, intention, pass success, or opponent movement. No LLM or ML is used in Phase 1.

## 2026-12 — AI separate from deterministic analysis
**Decision:** Backend code performs spatial calculations; the future AI layer interprets instructions and explains grounded results.

**Reason:** Calculations should be reproducible and testable.

## 2026-12 — FastAPI backend for analysis
**Decision:** Passing-option calculations live in the Python backend.

**Reason:** Separate UI responsibilities from analysis logic and make calculations reusable.

## 2026-12 — React + SVG tactical board
**Decision:** React handles interaction and SVG renders the board.

**Reason:** Supports an interactive 2D tactical view.

## 2026-12 — Initial scenario
**Decision:** Start with Build-up 4-3-3 against High Press 4-4-2.

**Reason:** Keep the MVP focused.

## 2026-12 — Geometric blocker threshold
**Decision:** Current passing-lane blocker check uses 25 pitch-coordinate units.

**Reason:** Existing MVP heuristic.

**Limitation:** Not a validated football standard; revisit if coordinates or method change.
