# System Architecture

## Current high-level structure

```text
React + Vite frontend
  - Tactical board (SVG)
  - Player and ball interaction
  - Passing target selection
  - Analysis display
          |
          | HTTP / JSON
          v
FastAPI backend
  - API routes
  - Pydantic schemas
  - Analysis modules
      - Passing options engine
      - Scenario generation engine
```

## Responsibilities

### Frontend
Render the board, handle interactions, send positions to the backend, display results, and handle loading/errors.

### Backend
Validate requests, perform deterministic geometry calculations, and return structured results. Route handlers should delegate calculations to analysis modules.

### Planned AI layer
Interpret natural-language instructions and explain grounded engine results. It must not invent calculations or replace deterministic geometry.

## Passing-analysis flow
1. User moves the ball or a player.
2. Frontend waits briefly after movement before requesting analysis.
3. Frontend sends coordinates and players to FastAPI.
4. Backend validates input and calculates passing options.
5. Backend returns structured JSON.
6. Frontend displays the response.

## Scenario-generation flow
1. The caller sends the ball position and player positions to `POST /analyze/scenarios`.
2. The scenario engine uses passing-options analysis to find the initial passer and eligible receivers.
3. It explores receiver options depth-first, recalculating each pass from the previous receiver's unchanged position.
4. It excludes zero/effectively-zero distance passes and returns at most 200 sequences up to three passes long, without repeating a Build-up player. Each pass includes the existing lane and blocker analysis.
5. The response's `truncated` flag is true only if another valid sequence exists beyond the result limit.

The scenario endpoint is available in the backend; the frontend does not yet call it.

## Architecture rules
- Keep reusable calculations in backend modules.
- Keep API contracts explicit with Pydantic.
- Avoid duplicate frontend/backend calculation implementations.
- Add tests for calculation changes and API validation.
- Document intentional API contract changes.
