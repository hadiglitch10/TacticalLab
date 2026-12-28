# Current Project Status

**Last reviewed:** 2026-12-28

**Current focus:** Tactical Insights Engine Phase 1 is complete and merged into `main`.

> Update after meaningful merges. The GitHub Project tracks task progress; this page tracks verified repository status. If a status is uncertain, mark it unverified.

## Merged work
- PR #12 — Tactical Insights Backend; commit `64487d0`
- PR #13 — Tactical Insights Frontend; commit `115084a`
- Main merge commit: `8246802`

## Implemented baseline

### Frontend
- React + Vite
- SVG football pitch
- 22 draggable players and draggable ball
- Initial Build-up 4-3-3 vs High Press 4-4-2
- Passing analysis display
- Manual passing-target selection
- Selectable passing-options list
- Passing-lane visualization
- Loading and error states for backend analysis
- Scenario Explorer with evaluation results
- Scenario Comparison
- Tactical Insights displayed for the selected scenario, including supporting evidence and measurement limitations

### Backend
- Python + FastAPI
- Pydantic request/response models
- `GET /health` health endpoint
- `POST /analyze/passing-options` endpoint
- Passing engine selects the Build-up player nearest the ball as passer and returns other Build-up players as receivers, sorted by distance from the ball
- For each receiver, the engine reports lane status and, when present, the nearest High-press player less than 25 coordinate units from the passing segment
- `POST /analyze/scenarios` endpoint generates deterministic passing sequences up to three passes deep, returns at most 200, and reports whether additional valid sequences were omitted
- Scenario generation keeps player positions static, prevents repeating Build-up players within a sequence, excludes passes where the passer-receiver or ball-receiver distance is at most 1e-6 coordinate units, and reuses passing lane and blocker analysis for each pass
- Scenario evaluation reports progression, reception measurements, and geometrically usable continuation options
- `POST /analyze/scenarios/insights` endpoint returns deterministic, evidence-backed insights for independently analyzed scenarios
- Reception-space extrema require complete measurement coverage within their scenario; missing measurements are identified
- Continuation and trade-off insights describe geometric options and do not predict pass success
- Insights do not provide an overall score, ranking, or winner, and make no claims about actual pressure, safety, intention, pass success, or opponent movement

### Last verified checks (2026-12-28)
- Backend: 68 tests passed with `python -m unittest discover -s backend/tests -v`.
- Frontend: `npm --prefix frontend run build` passed.
- Frontend: `npm --prefix frontend run lint` passed.
- Frontend interaction behavior has no automated browser or component tests yet.

Rerun checks after pulling or changing code.

## Current work
Tactical Insights Engine Phase 1 is complete. The deterministic engine and frontend integration were merged in PRs #12 and #13. Future visualization and explanation enhancements remain planned.

## Assumptions and limitations
- Nearest Build-up player to the ball is treated as passer.
- Passing analysis is geometric.
- Blocker threshold is 25 pitch-coordinate units.
- Coordinates are not calibrated to real-world metres.
- An open lane does not guarantee pass completion.
- No validated pass-success probability is calculated.
- Player and defender positions remain static throughout generated sequences.
- Scenario generation does not score or rank sequences.
- Tactical Insights Phase 1 is deterministic and rule-based; no LLM or ML is used.
- Reception-space conclusions are relative geometric comparisons, not actual safety or pressure assessments.
- Sequence-wide reception-space extrema are omitted when any reception measurement is unavailable.
- No automated frontend interaction tests currently cover cancellation, stale responses, or drag/resume behavior.
- The response is capped at 200 scenarios; `truncated` indicates additional valid results.

## Next verification
- [ ] Re-run the listed checks after code changes and update the verified-check date.
- [ ] Add automated frontend interaction tests for scenario evaluation and insights request lifecycle.
- [ ] Plan future visualization and explanation enhancements without presenting them as completed.
