# TacticalLab
**AI-Assisted Football Tactical Scenario Simulator**

TacticalLab helps football analysts arrange tactical situations, inspect spatial relationships, and explore hypothetical passing scenarios.

## Completed MVP capabilities
- Interactive 2D tactical board with draggable players and ball
- Passing Analysis Engine
- Tactical Scenario Generation
- Scenario Evaluation Engine
- Scenario Comparison
- Tactical Insights Engine — Phase 1

Tactical Insights Phase 1 is deterministic and rule-based. It provides progression analysis, within-scenario reception-space comparisons, geometric continuation analysis, trade-off identification, and evidence-backed descriptions. Missing measurements are reported rather than inferred. It does not calculate an overall score, rank scenarios, or name a winner, and it makes no claims about actual pressure, safety, intention, pass success, or opponent movement. No LLM or ML is used for this phase.

## Architecture
- **Frontend:** React + Vite for the interactive workspace and SVG tactical board.
- **Backend:** Python + FastAPI for passing analysis, scenario generation and evaluation, and deterministic tactical insights.
- Tactical calculations remain separate from UI rendering; insights are based on evaluation data and are not AI-generated.

## Planned and future work
Visualization and explanation enhancements, natural-language tactical instructions, scenario persistence and export, and productization remain planned or future work. See the [product roadmap](docs/02_PRODUCT_ROADMAP.md) for status.

## Start here
1. `docs/01_PROJECT_VISION.md` — what we are building and why.
2. `docs/03_CURRENT_STATUS.md` — latest known implementation status.
3. `docs/02_PRODUCT_ROADMAP.md` — direction and phases.
4. `docs/08_GITHUB_COLLABORATION.md` — GitHub Project setup and team workflow.
5. `docs/05_DEVELOPMENT_GUIDELINES.md` — how we contribute changes.
6. `docs/07_BACKLOG.md` — starter tasks to turn into GitHub Issues.

This repository is the shared reference for product direction, architecture, status, and decisions. Update documentation after meaningful changes. Never mark planned work as implemented without verifying it.

## Principles
- Separate tactical calculations from UI rendering.
- Keep calculations transparent and explainable.
- Treat scenarios as hypothetical explorations, not predictions.
- Preserve working functionality and test changes.
