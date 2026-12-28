# Product Roadmap

This is a direction, not a deadline-based commitment.

## Phase 1 — Interactive Tactical Board
**Status: Completed**
- SVG pitch
- 22 draggable players
- Draggable ball
- Initial 4-3-3 vs 4-4-2 setup

## Phase 2 — Tactical Analysis Engine
**Status: Completed**
- Nearest Build-up player to the ball is selected as passer
- Passing-lane geometry
- Potential blocker detection (distances below 25 pitch-coordinate units)
- Passing options and manual receiver selection
- FastAPI `POST /analyze/passing-options` endpoint
- Backend tests

## Phase 3 — Tactical Scenario Engine
**Status: Completed**
- Generate deterministic passing sequences up to three passes deep
- Recalculate options at each step using static player positions
- Prevent repeating Build-up players within a sequence
- Exclude zero/effectively-zero distance passes
- Return pass details, lane status, and potential blockers
- Limit responses to 200 scenarios and report when more are available
- FastAPI `POST /analyze/scenarios` endpoint
- Backend engine and API tests
- Scenario evaluation using a fixed attack direction and static geometry
- Scenario Explorer and side-by-side Scenario Comparison

## Tactical Insights Engine — Phase 1
**Status: Completed**
- Deterministic, rule-based progression, reception-space, continuation, and trade-off insights
- Reception-space comparisons are scoped to one scenario; sequence-wide extrema require complete measurement coverage
- Continuation insights use usable geometric passing options and do not predict pass success
- Insights include supporting evidence and relevant reception/pass indexes; unavailable measurements are identified
- No overall score, ranking, winner, or claims about actual pressure, safety, intention, pass success, or opponent movement
- No LLM or ML is used in this phase

## Phase 4 — AI Integration
**Status: Planned**
- Parse natural-language tactical instructions into structured inputs
- Use Gemini structured output
- Explain results using actual engine outputs
- Keep AI separate from deterministic calculations

## Phase 5 — Analyst Experience
**Status: Planned**
- Save and reload scenarios
- Export analysis
- Scenario workspace
- Further visualization and explanation work

## Phase 6 — Productization
**Status: Future exploration**
- Accounts, database, deployment, and SaaS workflows

Revisit priorities as the team learns. Do not imply delivery dates.
