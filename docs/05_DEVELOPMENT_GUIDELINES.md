# Development Guidelines

Designed for contributors who have different and unpredictable free time.

## Before starting
1. Read the vision and current status.
2. Read relevant architecture notes.
3. Check the GitHub Project board and its linked issue.
4. Check whether someone is already working in the same area.
5. Pull the latest `main` before creating your branch.

## Pull-based workflow
Pick a task from **Ready** whenever you have time. There are no assigned schedules or fixed deadlines; do not promise a completion date.

When taking a task:
- Move it to In Progress.
- Assign yourself on the issue and leave a short comment saying what you plan to do.
- If you pause or cannot continue, leave a note and move it back to Ready (or Backlog if it needs more definition).
- When you open a pull request, move the issue to In Review and link the PR.
- After the PR is merged, close the issue and move it to Done.

## Git workflow
- Do not commit directly to `main`.
- Create a focused branch, e.g. `feature/scenario-generation`.
- Open a Pull Request into `main`.
- Explain what changed, why, and how it was tested.
- Ask a friend for review when available; no one needs to be online at the same time.
- Avoid overlapping edits without coordinating.

## Quality checks
From the repository root, run the checks relevant to your change:

```text
python -m pip install -r backend/requirements-test.txt
python -m unittest discover -s backend/tests -v
npm --prefix frontend run build
npm --prefix frontend run lint
```

For the backend, activate the repository-root virtual environment first (`.venv\Scripts\activate` in Windows Command Prompt or `.\.venv\Scripts\Activate.ps1` in PowerShell). Never claim tests passed unless they were run.

## Code principles
- Prefer small, focused changes.
- Preserve working functionality.
- Avoid unnecessary dependencies.
- Keep responsibilities clear.
- Test meaningful calculation changes.
- Handle invalid and empty inputs safely.
- Document thresholds and assumptions.
- Do not present geometric results as validated predictions.

## Async communication
Record in each issue or PR:
- What changed
- What remains unfinished
- How to test it
- Assumptions and decisions
- Blockers

No one needs to be online together. Leave enough context for the next person.
