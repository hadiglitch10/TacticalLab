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

## Architecture rules
- Keep reusable calculations in backend modules.
- Keep API contracts explicit with Pydantic.
- Avoid duplicate frontend/backend calculation implementations.
- Add tests for calculation changes and API validation.
- Document intentional API contract changes.
