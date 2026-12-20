# Current Project Status

**Last reviewed:** 2026-12-20

**Current focus:** The passing-options baseline is implemented. No active implementation task is recorded here; scenario generation is a possible next step, not work in progress.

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

### Last verified checks (2026-12-20)
- Backend: 8 tests passed with `python -m unittest discover -s backend/tests -v`.
- Frontend: `npm --prefix frontend run build` passed.
- Frontend: `npm --prefix frontend run lint` passed.

Rerun checks after pulling or changing code.

## Current work
No scenario engine or `POST /analyze/scenarios` endpoint exists in the current backend. Scenario generation remains a roadmap idea. Choose work from the GitHub Project when available; tasks have no fixed deadlines.

## Assumptions and limitations
- Nearest Build-up player to the ball is treated as passer.
- Passing analysis is geometric.
- Blocker threshold is 25 pitch-coordinate units.
- Coordinates are not calibrated to real-world metres.
- An open lane does not guarantee pass completion.
- No validated pass-success probability is calculated.
- Players do not yet move autonomously in the scenario model.

## Next verification
- [ ] Re-run the listed checks after code changes and update the verified-check date.
- [ ] If scenario generation is started, agree on its scope and API before updating this status or roadmap.
