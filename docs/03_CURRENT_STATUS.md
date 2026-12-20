# Current Project Status

**Last reviewed:** 2026-12-20

**Current focus:** The passing-options and multi-pass scenario API baselines are implemented. The frontend does not yet use the scenario endpoint.

> Update after meaningful merges. The GitHub Project tracks task progress; this page tracks verified repository status. If a status is uncertain, mark it unverified.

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

### Backend
- Python + FastAPI
- Pydantic request/response models
- `GET /health` health endpoint
- `POST /analyze/passing-options` endpoint
- Passing engine selects the Build-up player nearest the ball as passer and returns other Build-up players as receivers, sorted by distance from the ball
- For each receiver, the engine reports lane status and, when present, the nearest High-press player less than 25 coordinate units from the passing segment
- `POST /analyze/scenarios` endpoint generates deterministic passing sequences up to three passes deep, returns at most 200, and reports whether additional valid sequences were omitted
- Scenario generation keeps player positions static, prevents repeating Build-up players within a sequence, excludes passes where the passer-receiver or ball-receiver distance is at most 1e-6 coordinate units, and reuses passing lane and blocker analysis for each pass

### Last verified checks (2026-12-20)
- Backend: 20 tests passed with `python -m unittest discover -s backend/tests -v`.
- Frontend: `npm --prefix frontend run build` passed.
- Frontend: `npm --prefix frontend run lint` passed.

Rerun checks after pulling or changing code.

## Current work
The backend scenario-generation MVP is implemented. The frontend currently exposes passing-options analysis only; scenario selection, display, and comparison are not integrated.

## Assumptions and limitations
- Nearest Build-up player to the ball is treated as passer.
- Passing analysis is geometric.
- Blocker threshold is 25 pitch-coordinate units.
- Coordinates are not calibrated to real-world metres.
- An open lane does not guarantee pass completion.
- No validated pass-success probability is calculated.
- Player and defender positions remain static throughout generated sequences.
- Scenario generation does not score or rank sequences.
- The response is capped at 200 scenarios; `truncated` indicates additional valid results.

## Next verification
- [ ] Re-run the listed checks after code changes and update the verified-check date.
- [ ] Decide whether to integrate scenario generation into the frontend.
- [ ] Consider scenario ranking only after agreeing on meaningful, explainable criteria.
