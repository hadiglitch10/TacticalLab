# TacticalLab — AI Onboarding & Contributor Guide

> **Purpose:** Give a new contributor and their AI assistant enough reliable context to understand TacticalLab, set up the development environment, run the project, and pick up a task without repeatedly asking the project owner for background.
>
> **Important:** This guide is a starting point, not a substitute for the current code. Always inspect the repository before making changes. If this guide conflicts with the code or the latest GitHub Issues, trust the current code and repository documentation, then report the discrepancy.

## 1. What is TacticalLab?

**TacticalLab** is an AI-assisted football tactical scenario exploration tool. It is intended to help football performance and tactical analysts explore possible solutions to tactical situations, beginning with:

**Build-up with a 4-3-3 against a 4-4-2 high press.**

The product direction is an interactive 2D football pitch where an analyst can position players and the ball, inspect passing options, generate possible passing sequences, and eventually use natural language to describe tactical instructions and receive grounded explanations.

### Product principles

- The analyst remains in control of the tactical setup.
- Geometry and deterministic football rules are calculated by the Python engine, not invented by an LLM.
- AI may later help interpret instructions, clarify intent, and explain engine results.
- Generated scenarios are **hypothetical explorations**, not match predictions or guarantees of pass success.
- Build a useful, testable MVP before adding complex AI or product features.

## 2. Current implementation status

This section reflects the latest reported implementation state on **20 December 2026**. Verify it against the current repository before relying on it.

### Frontend

- React + Vite application.
- Interactive SVG football pitch (`viewBox="0 0 1050 680"`).
- 22 draggable players: Build-up 4-3-3 and High Press 4-4-2.
- Draggable ball.
- Passing analysis panel showing the nearest Build-up passer, nearest pressing player, pressure level, passing options, lane status, and potential blocker.
- Passing options are requested from the FastAPI backend. Requests are debounced and stale responses are ignored; the board remains usable if the backend is unavailable.
- **Scenario results are not yet integrated into the frontend.**

### Backend

- Python + FastAPI.
- `GET /`, `GET /health`, `POST /analyze/passing-options`, and `POST /analyze/scenarios`.
- Existing passing analysis finds the Build-up player nearest the ball, evaluates eligible teammates, calculates receiver distance, and checks opposing players near the ball-to-receiver segment.
- Scenario engine uses deterministic depth-first search (DFS) to generate sequences of 1–3 passes.
- A player cannot be repeated within one sequence.
- The next passer is explicitly set to the previous receiver, including when player positions overlap.
- Player and defender positions remain static throughout a generated sequence.
- Scenario generation excludes a pass if passer-to-receiver distance or analyzed ball-to-receiver distance is `<= 1e-6` coordinate units.
- `MAX_SCENARIOS = 200`. The response includes `truncated`, which becomes true only if an additional valid scenario exists beyond the returned limit.
- Passing lane labels are `Open Lane` and `Potentially Blocked`.
- Lane/blocker analysis is geometric and is **not** a pass-success probability.

### Latest reported validation

- 20 backend tests passed.
- Frontend lint passed.
- Frontend production build passed.
- `git diff --check` passed.

Re-run these checks locally; do not assume another developer's test results guarantee the current checkout is healthy.

## 3. Technology stack

- **Frontend:** React, Vite, JavaScript/JSX, SVG, Motion (already installed in the project).
- **Backend:** Python, FastAPI, Uvicorn, Pydantic.
- **Analysis:** NumPy and Pandas are installed; use them only where they add value.
- **Tests:** Python `unittest` suite.
- **Version control and collaboration:** Git + GitHub Issues, Project Board, branches, and Pull Requests.

Do not add a new dependency or change the architecture without explaining why and getting agreement in the relevant Issue/PR.

## 4. Environment setup (Windows / PowerShell)

### Prerequisites

Install or verify:

- Git for Windows.
- Python (the original development environment used Python 3.14.6; check project compatibility before changing versions).
- Node.js and npm (original environment used Node 22.24.0 and npm 11.6.1).
- VS Code (recommended).

Check versions:

```powershell
python --version
git --version
node --version
npm --version
```

### Clone the repository

```powershell
cd D:\hadiCareer
 git clone https://github.com/hadiglitch10/TacticalLab.git
cd TacticalLab
```

If the repository already exists locally, do not clone over it. Use `git status` and `git pull` on the appropriate branch instead.

### Backend setup

From the repository root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
```

Install dependencies using the repository's dependency file if one exists (for example, `requirements.txt` or `pyproject.toml`). Inspect the repository first. If there is no dependency file, the known baseline packages are:

```powershell
.\.venv\Scripts\python.exe -m pip install fastapi "uvicorn[standard]" numpy pandas
```

Run the backend from the `backend` directory:

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --reload
```

Expected local URLs:

- API: `http://127.0.0.1:8000`
- Interactive API docs: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/health`

Keep this terminal open while using the backend.

### Frontend setup

Open a second PowerShell terminal:

```powershell
cd D:\hadiCareer\TacticalLab\frontend
npm install
npm run dev
```

Open the local URL printed by Vite (previously `http://localhost:5173/`). Keep this terminal open too.

### Run tests and checks

Backend tests (from the repository root):

```powershell
cd D:\hadiCareer\TacticalLab
.\backend\.venv\Scripts\python.exe -m unittest discover -s backend/tests -v
```

Frontend lint and build:

```powershell
cd D:\hadiCareer\TacticalLab\frontend
npm run lint
npm run build
```

Before committing, also run from the repository root:

```powershell
git diff --check
```

If the repository has updated scripts or dependency instructions, follow those instead of assuming the commands above are still current.

## 5. Project structure

The following is the known high-level structure. Inspect the actual repository for the complete and current file list.

```text
TacticalLab/
├── .github/                 # Issue and Pull Request templates
├── docs/                    # Vision, roadmap, status, architecture, guidelines, decisions, backlog
├── backend/
│   ├── main.py              # FastAPI application and routes
│   ├── analysis/
│   │   ├── passing_engine.py
│   │   ├── scenario_engine.py
│   │   └── schemas.py
│   └── tests/
│       ├── test_passing_engine.py
│       ├── test_scenario_engine.py
│       └── test_scenario_api.py
└── frontend/
    └── src/
        ├── components/
        │   ├── FootballPitch.jsx
        │   ├── Player.jsx
        │   └── Ball.jsx
        ├── App.jsx
        └── App.css
```

Some filenames or locations may have changed. Search the repository before editing.

## 6. How the current analysis works

### Passing-options flow

1. The frontend sends the ball position and player data to `POST /analyze/passing-options`.
2. The backend validates the request with Pydantic.
3. The passing engine selects the Build-up player nearest the ball as passer (unless an explicit internal passer is supplied).
4. It evaluates eligible Build-up teammates as receivers.
5. It calculates receiver distance and distance from opposing players to the pass segment.
6. It labels the lane `Open Lane` or `Potentially Blocked` and includes blocker information when applicable.
7. Options are sorted by receiver distance and returned to the frontend.

### Scenario-generation flow

1. `POST /analyze/scenarios` receives the initial ball position and player data.
2. The scenario engine calls the existing passing analysis.
3. Each eligible receiver creates a possible next pass.
4. DFS continues from the previous receiver's unchanged position, explicitly using that receiver as the next passer.
5. A player cannot appear twice in the same sequence.
6. Generation stops at three passes, when no eligible receiver remains, or when the 200-scenario cap is reached.
7. The response contains `scenarios` and `truncated`.

The engine explores geometric possibilities with static player positions. It does not simulate player movement, opponent reactions, timing, pressure evolution, or actual pass success.

## 7. Collaboration workflow

The GitHub repository is the source of truth for code and agreed project documentation. Use the GitHub Project Board to track work.

### Issue statuses

- **Backlog:** Useful idea or task, not ready to pick up yet.
- **Ready:** Clear enough for a contributor to start.
- **In Progress:** Someone is actively working on it.
- **In Review:** A Pull Request is open and awaiting review.
- **Done:** Merged and verified.

The team uses an asynchronous, pull-based workflow. Contributors choose a Ready task when they have time. Do not add artificial deadlines or assign work without agreement.

### Branch and Pull Request workflow

1. Sync the default branch before starting.
2. Pick a Ready Issue and assign it to yourself if appropriate.
3. Create a branch for that Issue; do not work directly on `main`.
4. Make a focused change related to the Issue.
5. Run relevant tests and checks.
6. Commit with a clear message.
7. Push the branch and open a Pull Request linked to the Issue.
8. Request review; address feedback.
9. Merge only after review and required checks.
10. Update the Issue and Project status.

Suggested branch names:

```text
feature/issue-7-scenario-ui
fix/issue-8-zero-distance-edge-case
docs/issue-9-api-reference
```

Suggested commit messages:

```text
feat: add scenario selection UI
fix: handle empty scenario results
test: cover scenario API validation
docs: document scenario endpoint
```

The `main` branch protection setup may still be pending. Until it is configured, follow the workflow manually and avoid direct commits to `main`.

## 8. Current known next tasks

Check GitHub Issues and the Project Board for the latest status before starting. The following are the next work areas based on the latest project state:

### Priority A — Frontend Scenario Integration

The backend scenario endpoint exists, but the frontend does not yet call or display it. The next major milestone is to:

- Add a clear action to generate scenarios from the current board state.
- Call `POST /analyze/scenarios` using the current ball and player positions.
- Handle loading, errors, empty results, and `truncated: true`.
- Display returned sequences in a selectable list.
- Visualize the selected sequence on the pitch without breaking existing passing analysis or drag interactions.
- Show pass order, passer, receiver, lane status, and blocker information.
- Keep the visualization grounded in the API response; do not invent extra tactical outcomes.

### Priority B — Scenario UI tests and UX

- Test loading, error, empty, and populated states.
- Test selecting a scenario and switching between scenarios.
- Test that existing board interactions and passing analysis continue to work.
- Keep the UI readable when many scenarios are returned.

### Priority C — API documentation

Document the actual implemented endpoints, request and response schemas, examples, and validation errors. Verify every example against the current FastAPI implementation.

### Priority D — Future improvements (not yet part of the MVP)

- Scenario scoring or ranking (requires agreed, explainable criteria).
- Player and defender movement.
- Time-aware or more realistic pressure modelling.
- Natural-language tactical instructions using an LLM.
- AI-generated explanations grounded in engine outputs.
- Persistence, user accounts, and productization.

Do not start future improvements just because they appear in this list. Pick a GitHub Issue that is Ready and agree on scope first.

## 9. Rules for AI coding assistants

Copy the following instructions into the AI assistant when beginning work:

1. First inspect the current repository, relevant docs, Git status, and the Issue being worked on. Do not assume this guide is perfectly up to date.
2. Summarize the relevant existing implementation before proposing changes.
3. Follow existing architecture and coding conventions. Avoid unrelated refactoring.
4. Do not invent files, endpoints, test results, dependencies, or completed features.
5. Keep the deterministic Python engine as the source of truth for geometry and scenario calculations. Do not let an LLM fabricate calculated distances, blockers, or scenario results.
6. Preserve existing API behavior unless the Issue explicitly approves a breaking change.
7. Add or update tests for behavior changes and edge cases.
8. Do not expose secrets, API keys, `.env` files, credentials, or personal data. Never commit secrets.
9. Do not modify unrelated files or silently expand scope.
10. Do not commit or push unless the contributor explicitly asks. Never push directly to `main`.
11. At the end, report changed files, design decisions, commands actually run, exact test results, limitations, and any manual steps still needed.
12. If requirements are ambiguous or a design decision affects the product, ask before implementing.

### Reusable prompt for a new task

```text
You are helping develop TacticalLab. Read `TacticalLab_AI_Onboarding.md` and inspect the current repository, relevant docs, and the GitHub Issue before making changes.

Treat the current code and latest repository documentation as authoritative if they differ from the onboarding guide. Do not invent implementation details or test results.

First summarize the existing behavior and propose a small implementation plan. Do not modify files until the plan is clear. Then implement only the agreed Issue, add relevant tests, run the appropriate checks, and report changed files, exact results, and remaining limitations. Preserve existing behavior and avoid unrelated refactoring. Do not commit or push unless explicitly asked.

Current Issue: [PASTE ISSUE NUMBER, TITLE, AND DESCRIPTION HERE]
```

## 10. Security and setup notes

- Never share GitHub passwords, tokens, or API keys with teammates or AI assistants.
- If Gemini or another external AI provider is added later, store its key in a local environment variable or ignored `.env` file, never in source control.
- Check `.gitignore` before creating local configuration files.
- Do not add a provider key until the team has agreed on the provider, use case, and handling of costs and data.
- Each contributor should use their own GitHub account.

## 11. Quick start checklist

- [ ] Clone the repository and inspect `README.md` and `docs/`.
- [ ] Create and activate/install the backend virtual environment.
- [ ] Install frontend dependencies.
- [ ] Run backend and frontend locally.
- [ ] Open `/docs` and check the API endpoints.
- [ ] Run backend tests, frontend lint, and frontend build.
- [ ] Read the current GitHub Project Board and choose a Ready Issue.
- [ ] Create a separate branch and follow the Pull Request workflow.

**Welcome to TacticalLab. Make small, testable changes, document decisions, and keep the tactical model honest.**
