# Product Roadmap

This is a direction, not a deadline-based commitment.

## Phase 1 — Interactive Tactical Board
**Status: Implemented baseline**
- SVG pitch
- 22 draggable players
- Draggable ball
- Initial 4-3-3 vs 4-4-2 setup

## Phase 2 — Tactical Analysis Engine
**Status: Passing-options baseline implemented**
- Nearest Build-up player to the ball is selected as passer
- Passing-lane geometry
- Potential blocker detection (distances below 25 pitch-coordinate units)
- Passing options and manual receiver selection
- FastAPI `POST /analyze/passing-options` endpoint
- Backend tests

## Phase 3 — Tactical Scenario Engine
**Status: MVP implemented**
- Generate deterministic passing sequences up to three passes deep
- Recalculate options at each step using static player positions
- Prevent repeating Build-up players within a sequence
- Exclude zero/effectively-zero distance passes
- Return pass details, lane status, and potential blockers
- Limit responses to 200 scenarios and report when more are available
- FastAPI `POST /analyze/scenarios` endpoint
- Backend engine and API tests

Scenario scoring, comparison, and frontend integration remain future work.

## Phase 4 — AI Integration
**Status: Planned**
- Parse natural-language tactical instructions into structured inputs
- Use Gemini structured output
- Explain results using actual engine outputs
- Keep AI separate from deterministic calculations

## Phase 5 — Analyst Experience
**Status: Planned**
- Save and reload scenarios
- Compare alternatives
- Export analysis
- Scenario workspace

## Phase 6 — Productization
**Status: Future exploration**
- Accounts, database, deployment, and SaaS workflows

Revisit priorities as the team learns. Do not imply delivery dates.
