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
**Status: Not started; proposed work**
- Generate alternative hypothetical passing sequences
- Initial proposed depth: up to three passes
- Recalculate options at each hypothetical step
- Track lane status and blockers
- Avoid duplicate or invalid sequences
- Compare scenarios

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
