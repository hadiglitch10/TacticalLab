
import { useEffect, useRef, useState } from "react";
import Player from "./Player";
import Ball from "./Ball";

const PASSING_ANALYSIS_URL =
  "http://127.0.0.1:8000/analyze/passing-options";
const SCENARIO_ANALYSIS_URL =
  "http://127.0.0.1:8000/analyze/scenarios";

function FootballPitch() {
  // Ball state
  const [ballPosition, setBallPosition] = useState({
    x: 525,
    y: 340,
  });

  const [isDraggingBall, setIsDraggingBall] = useState(false);

  // Players state
  const [players, setPlayers] = useState([
    // Team A - Build-up 4-3-3
    { number: 1, team: "build-up", x: 70, y: 340 },

    { number: 2, team: "build-up", x: 190, y: 110 },
    { number: 3, team: "build-up", x: 190, y: 265 },
    { number: 4, team: "build-up", x: 190, y: 415 },
    { number: 5, team: "build-up", x: 190, y: 570 },

    { number: 6, team: "build-up", x: 360, y: 200 },
    { number: 8, team: "build-up", x: 390, y: 340 },
    { number: 10, team: "build-up", x: 360, y: 480 },

    { number: 7, team: "build-up", x: 520, y: 150 },
    { number: 9, team: "build-up", x: 520, y: 340 },
    { number: 11, team: "build-up", x: 520, y: 530 },

    // Team B - High Press 4-4-2
    { number: 1, team: "high-press", x: 980, y: 340 },

    { number: 2, team: "high-press", x: 860, y: 110 },
    { number: 3, team: "high-press", x: 860, y: 265 },
    { number: 4, team: "high-press", x: 860, y: 415 },
    { number: 5, team: "high-press", x: 860, y: 570 },

    { number: 6, team: "high-press", x: 700, y: 110 },
    { number: 8, team: "high-press", x: 700, y: 265 },
    { number: 10, team: "high-press", x: 700, y: 415 },
    { number: 11, team: "high-press", x: 700, y: 570 },

    { number: 9, team: "high-press", x: 570, y: 265 },
    { number: 7, team: "high-press", x: 570, y: 415 },
  ]);

  const [selectedPassingTarget, setSelectedPassingTarget] =
    useState("auto");
  const [passingAnalysis, setPassingAnalysis] = useState(null);
  const [analysisStatus, setAnalysisStatus] = useState("loading");
  const [analysisError, setAnalysisError] = useState("");
  const [scenarioResult, setScenarioResult] = useState(null);
  const [scenarioStatus, setScenarioStatus] = useState("idle");
  const [scenarioError, setScenarioError] = useState("");
  const [selectedScenarioIndex, setSelectedScenarioIndex] = useState(null);

  // Dragging state
  const svgRef = useRef(null);
  const analysisRequestId = useRef(0);
  const scenarioRequestId = useRef(0);
  const scenarioRequestController = useRef(null);
  const selectedPassingTargetRef = useRef("auto");
  const [draggingPlayer, setDraggingPlayer] = useState(null);

  function selectPassingTarget(target) {
    selectedPassingTargetRef.current = target;
    setSelectedPassingTarget(target);
  }

  function invalidatePassingAnalysis() {
    analysisRequestId.current += 1;
    setPassingAnalysis(null);
    setAnalysisStatus("loading");
    setAnalysisError("");
  }

  function invalidateScenarioAnalysis() {
    scenarioRequestId.current += 1;
    scenarioRequestController.current?.abort();
    scenarioRequestController.current = null;
    setScenarioResult(null);
    setScenarioStatus("idle");
    setScenarioError("");
    setSelectedScenarioIndex(null);
  }

  async function generateScenarios() {
    const requestId = ++scenarioRequestId.current;
    scenarioRequestController.current?.abort();
    const controller = new AbortController();
    scenarioRequestController.current = controller;
    const requestSnapshot = {
      ball_position: { ...ballPosition },
      players: players.map((player) => ({ ...player })),
    };

    setScenarioResult(null);
    setSelectedScenarioIndex(null);
    setScenarioError("");
    setScenarioStatus("loading");

    try {
      const response = await fetch(SCENARIO_ANALYSIS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestSnapshot),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(
          `Scenario request failed (HTTP ${response.status}).`
        );
      }

      const result = await response.json();
      if (
        controller.signal.aborted ||
        requestId !== scenarioRequestId.current
      ) {
        return;
      }

      setScenarioResult(result);
      setScenarioStatus("ready");
    } catch (error) {
      if (
        controller.signal.aborted ||
        requestId !== scenarioRequestId.current
      ) {
        return;
      }

      setScenarioResult(null);
      setScenarioStatus("error");
      setScenarioError(
        error instanceof Error
          ? error.message
          : "Unable to load scenarios."
      );
    } finally {
      if (requestId === scenarioRequestId.current) {
        scenarioRequestController.current = null;
      }
    }
  }

  useEffect(
    () => () => {
      scenarioRequestId.current += 1;
      scenarioRequestController.current?.abort();
    },
    []
  );

  // Start dragging a player
  function handlePlayerPointerDown(event, number, team) {
    if (isDraggingBall) return;

    event.stopPropagation();

    const svg = event.currentTarget.ownerSVGElement;
    svg.setPointerCapture(event.pointerId);

    setDraggingPlayer({ number, team });
  }

  // Start dragging the ball
  function handleBallPointerDown(event) {
    event.stopPropagation();

    const svg = event.currentTarget.ownerSVGElement;
    svg.setPointerCapture(event.pointerId);

    setIsDraggingBall(true);
  }

  // Handle mouse movement
  function handlePointerMove(event) {
    if ((!draggingPlayer && !isDraggingBall) || !svgRef.current) {
      return;
    }

    const rect = svgRef.current.getBoundingClientRect();

    // Convert screen coordinates to SVG coordinates
    const x = ((event.clientX - rect.left) / rect.width) * 1050;
    const y = ((event.clientY - rect.top) / rect.height) * 680;

    // Keep objects inside the field
    const newX = Math.max(45, Math.min(1005, x));
    const newY = Math.max(45, Math.min(635, y));

    const newPosition = {
      x: newX,
      y: newY,
    };

    // Move ball
    if (isDraggingBall) {
      invalidatePassingAnalysis();
      invalidateScenarioAnalysis();
      setBallPosition(newPosition);

      return;
    }

    // Move player
    invalidatePassingAnalysis();
    invalidateScenarioAnalysis();
    const updatedPlayers = players.map((player) =>
      player.number === draggingPlayer.number &&
      player.team === draggingPlayer.team
        ? { ...player, x: newX, y: newY }
        : player
    );
    setPlayers(updatedPlayers);
  }

  // Stop dragging
  function handlePointerUp() {
    setDraggingPlayer(null);
    setIsDraggingBall(false);
  }

  useEffect(() => {
    const requestId = ++analysisRequestId.current;
    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const response = await fetch(PASSING_ANALYSIS_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ball_position: ballPosition,
            players,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Passing analysis request failed (HTTP ${response.status}).`
          );
        }

        const result = await response.json();
        if (
          controller.signal.aborted ||
          requestId !== analysisRequestId.current
        ) {
          return;
        }

        const selectedTargetIsEligible =
          selectedPassingTargetRef.current === "auto" ||
          result.passing_options.some(
            (option) =>
              String(option.receiver_number) ===
              selectedPassingTargetRef.current
          );

        if (!selectedTargetIsEligible) {
          selectPassingTarget("auto");
        }

        setPassingAnalysis(result);
        setAnalysisStatus("ready");
      } catch (error) {
        if (
          controller.signal.aborted ||
          requestId !== analysisRequestId.current
        ) {
          return;
        }

        setPassingAnalysis(null);
        setAnalysisStatus("error");
        setAnalysisError(
          error instanceof Error
            ? error.message
            : "Unable to load passing analysis."
        );
      }
    }, 350);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [ballPosition, players]);

  // Find nearest player to the ball

function getNearestPlayerByTeam(
  teamName,
  position = ballPosition
) {
  const teamPlayers = players.filter(
    (player) => player.team === teamName
  );

  if (teamPlayers.length === 0) return null;

  return teamPlayers.reduce((nearest, player) => {
    const distance = Math.hypot(
      position.x - player.x,
      position.y - player.y
    );

    if (!nearest || distance < nearest.distance) {
      return {
        ...player,
        distance,
      };
    }

    return nearest;
  }, null);
}

const nearestBuildUpPlayer = passingAnalysis?.passer
  ? {
      ...passingAnalysis.passer,
      distance: passingAnalysis.passer_distance,
    }
  : null;

const nearestPressPlayer =
  getNearestPlayerByTeam("high-press");

const passingOptions =
  analysisStatus === "ready" && passingAnalysis
    ? passingAnalysis.passing_options
        .map((option) => ({
          ...option,
          receiver: players.find(
            (player) =>
              player.team === "build-up" &&
              player.number === option.receiver_number
          ),
        }))
        .filter((option) => option.receiver)
    : [];

const eligiblePassingTargets = passingOptions.map(
  (option) => option.receiver
);

const effectiveSelectedPassingTarget =
  selectedPassingTarget === "auto" ||
  eligiblePassingTargets.some(
    (player) => String(player.number) === selectedPassingTarget
  )
    ? selectedPassingTarget
    : "auto";

const selectedPassingOption =
  effectiveSelectedPassingTarget === "auto"
    ? passingOptions[0] ?? null
    : passingOptions.find(
        (option) =>
          String(option.receiver.number) === effectiveSelectedPassingTarget
      ) ?? passingOptions[0] ?? null;
const passingTarget = selectedPassingOption?.receiver ?? null;

const scenarios = scenarioResult?.scenarios ?? [];
const selectedScenario =
  selectedScenarioIndex === null
    ? null
    : scenarios[selectedScenarioIndex] ?? null;
const selectedScenarioPasses =
  selectedScenario?.passes
    .map((pass, index) => {
      const receiver = players.find(
        (player) =>
          player.team === "build-up" &&
          player.number === pass.receiver_number
      );
      const previousReceiver =
        index === 0
          ? null
          : players.find(
              (player) =>
                player.team === "build-up" &&
                player.number ===
                  selectedScenario.passes[index - 1].receiver_number
            );

      if (!receiver || (index > 0 && !previousReceiver)) {
        return null;
      }

      return {
        ...pass,
        order: index + 1,
        startX: index === 0 ? ballPosition.x : previousReceiver.x,
        startY: index === 0 ? ballPosition.y : previousReceiver.y,
        endX: receiver.x,
        endY: receiver.y,
      };
    })
    .filter((pass) => pass !== null) ?? [];

const passingLaneBlocker =
  selectedPassingOption?.blocker_number !== null &&
  selectedPassingOption?.blocker_number !== undefined
    ? {
        number: selectedPassingOption.blocker_number,
        laneDistance: selectedPassingOption.blocker_distance,
      }
    : null;

const closestTeam =
  analysisStatus !== "ready"
    ? analysisStatus === "loading"
      ? "Analyzing..."
      : "N/A"
    : !nearestBuildUpPlayer
      ? "High Press"
      : !nearestPressPlayer
        ? "Build-up"
        : nearestBuildUpPlayer.distance < nearestPressPlayer.distance
          ? "Build-up"
          : "High Press";



const pressureDistance = nearestPressPlayer?.distance ?? null;

const pressureLevel =
  pressureDistance === null
    ? "No Data"
    : pressureDistance < 50
      ? "Close Pressure"
      : pressureDistance <= 100
        ? "Medium Pressure"
        : "Low Pressure";


  // Render
  return (
    <div className="tactical-workspace">
      <aside className="analysis-panel" id="passing-analysis" aria-labelledby="analysis-title">
  <div className="panel-heading">
    <div>
      <span className="eyebrow">LIVE READOUT</span>
      <h2 id="analysis-title">Passing Analysis</h2>
    </div>
    <span className={`analysis-indicator ${analysisStatus}`} aria-hidden="true" />
  </div>

  {nearestBuildUpPlayer && (
    <p className="proximity-row">
      Build-up: Player #{nearestBuildUpPlayer.number}
      {" — "}
      {nearestBuildUpPlayer.distance.toFixed(1)} units
    </p>
  )}

  {nearestPressPlayer && (
    <p className="proximity-row">
      High Press: Player #{nearestPressPlayer.number}
      {" — "}
      {nearestPressPlayer.distance.toFixed(1)} units
    </p>
  )}

  <div className="pressure-summary">
    <div className="metric-row">
      <span>Closest team</span>
      <strong>{closestTeam}</strong>
    </div>
    <div className="metric-row">
      <span>Pressure level</span>
      <strong>{pressureLevel}</strong>
    </div>
    <div className="metric-row">
      <span>Pressure distance</span>
      <strong>
        {pressureDistance !== null
          ? `${pressureDistance.toFixed(1)} units`
          : "N/A"}
      </strong>
    </div>
  </div>

  <div className="panel-section-heading">
    <h3>Selected passing lane</h3>
  </div>
  {analysisStatus === "loading" && (
    <p role="status">Analyzing passing options...</p>
  )}
  {analysisStatus === "error" && (
    <p className="passing-analysis-error" role="alert">
      Passing analysis unavailable: {analysisError}
    </p>
  )}

  <div className="passing-target-control">
    <label htmlFor="passing-target">Passing target</label>
    <select
      id="passing-target"
      value={effectiveSelectedPassingTarget}
      disabled={analysisStatus !== "ready"}
      onChange={(event) =>
        selectPassingTarget(event.target.value)
      }
    >
      <option value="auto">Automatic Selection</option>
      {eligiblePassingTargets.map((player) => (
        <option key={player.number} value={String(player.number)}>
          Player #{player.number}
        </option>
      ))}
    </select>
  </div>

  {analysisStatus === "ready" && passingTarget ? (
    <div className="selected-lane-summary">
      <div className="metric-row">
        <span>Target</span>
        <strong>Player #{passingTarget.number}</strong>
      </div>
      <div className="metric-row">
        <span>Lane status</span>
        <strong className={passingLaneBlocker ? "blocked-text" : "open-text"}>
          {selectedPassingOption.lane_status}
        </strong>
      </div>
      {passingLaneBlocker && (
        <div className="metric-row">
          <span>Potential blocker</span>
          <strong>
            #{passingLaneBlocker.number} · {passingLaneBlocker.laneDistance.toFixed(1)} units
          </strong>
        </div>
      )}
    </div>
  ) : analysisStatus === "ready" ? (
    <p className="empty-state">No passing target available.</p>
  ) : null}

  <div className="panel-section-heading options-heading">
    <h3>Passing options</h3>
    {analysisStatus === "ready" && (
      <span className="option-count">{passingOptions.length}</span>
    )}
  </div>
  <p className="passing-options-note">
    Geometric lane assessment only; an open lane does not guarantee a
    successful pass.
  </p>

  {analysisStatus === "ready" && passingOptions.length > 0 ? (
    <ul className="passing-options-list">
      {passingOptions.map((option) => {
        const {
          receiver,
          receiver_distance,
          lane_status,
          blocker_number,
          blocker_distance,
        } = option;
        const isSelected = receiver.number === passingTarget?.number;

        return (
          <li key={receiver.number}>
            <button
              type="button"
              className={`passing-option${isSelected ? " selected" : ""}`}
              aria-pressed={isSelected}
              onClick={() =>
                selectPassingTarget(String(receiver.number))
              }
            >
              <span className="passing-option-heading">
                <strong>Player #{receiver.number}</strong>
                <span
                  className={`passing-option-status ${
                    lane_status === "Potentially Blocked" ? "blocked" : "open"
                  }`}
                >
                  {lane_status}
                </span>
              </span>
              <span className="passing-option-details">
                Distance: {receiver_distance.toFixed(1)} units
                {blocker_number !== null
                  ? ` · Potential blocker: #${blocker_number} — ${blocker_distance.toFixed(1)} units`
                  : " · No nearby defender"}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  ) : analysisStatus === "ready" ? (
    <p className="empty-state">No eligible passing options available.</p>
  ) : null}

  <div className="panel-section-heading scenario-heading">
    <h3>Scenario Explorer</h3>
    {scenarioStatus === "ready" && (
      <span className="option-count">{scenarios.length}</span>
    )}
  </div>
  <p className="scenario-disclaimer">
    Hypothetical passing sequences based on static player positions; not match
    predictions.
  </p>
  <button
    type="button"
    className="scenario-generate-button"
    onClick={generateScenarios}
    disabled={scenarioStatus === "loading"}
  >
    {scenarioStatus === "loading" ? "Generating..." : "Generate scenarios"}
  </button>

  {scenarioStatus === "loading" && (
    <p className="empty-state" role="status">
      Generating scenarios for the current board...
    </p>
  )}
  {scenarioStatus === "error" && (
    <p className="scenario-error" role="alert">
      Scenario analysis unavailable: {scenarioError}
    </p>
  )}
  {scenarioStatus === "ready" && scenarios.length === 0 && (
    <p className="empty-state">
      No valid passing sequences found for these positions.
    </p>
  )}
  {scenarioStatus === "ready" && scenarios.length > 0 && (
    <>
      {scenarioResult.truncated && (
        <p className="scenario-truncated" role="status">
          Showing the first 200 scenarios. Additional valid scenarios were
          omitted.
        </p>
      )}
      <ul className="scenario-list">
        {scenarios.map((scenario, index) => (
          <li key={index}>
            <button
              type="button"
              className={`scenario-option${
                selectedScenarioIndex === index ? " selected" : ""
              }`}
              aria-pressed={selectedScenarioIndex === index}
              onClick={() => setSelectedScenarioIndex(index)}
            >
              <strong>
                Scenario {index + 1} · {scenario.passes.length}{" "}
                {scenario.passes.length === 1 ? "pass" : "passes"}
              </strong>
              <span>
                {scenario.player_sequence
                  .map((number) => `#${number}`)
                  .join(" → ")}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {selectedScenario && (
        <ol className="scenario-pass-list" aria-label="Selected scenario passes">
          {selectedScenario.passes.map((pass, index) => (
            <li key={`${pass.passer_number}-${pass.receiver_number}-${index}`}>
              <div className="scenario-pass-heading">
                <strong>Pass {index + 1}</strong>
                <span
                  className={`passing-option-status ${
                    pass.lane_status === "Potentially Blocked"
                      ? "blocked"
                      : "open"
                  }`}
                >
                  {pass.lane_status}
                </span>
              </div>
              <div className="scenario-pass-details">
                <span>Passer: #{pass.passer_number}</span>
                <span>Receiver: #{pass.receiver_number}</span>
                <span>Distance: {pass.receiver_distance.toFixed(1)} units</span>
                {pass.blocker_number !== null &&
                  pass.blocker_number !== undefined && (
                    <span>
                      Potential blocker: #{pass.blocker_number}
                      {pass.blocker_distance !== null &&
                      pass.blocker_distance !== undefined
                        ? ` · ${pass.blocker_distance.toFixed(1)} units`
                        : ""}
                    </span>
                  )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  )}

      </aside>

      <section className="pitch-column" id="tactical-board" aria-labelledby="pitch-title">
        <div className="pitch-heading">
          <div>
            <span className="eyebrow">MATCH SETUP</span>
            <h2 id="pitch-title">Build-up <span>vs</span> High Press</h2>
          </div>
          <p>Drag players and ball to explore the shape</p>
        </div>
        <div className="team-legend" aria-label="Team colors">
          <span><i className="legend-dot build-up" />Build-up</span>
          <span><i className="legend-dot high-press" />High Press</span>
          <span><i className="legend-line" />Selected lane</span>
          <span><i className="legend-line blocked" />Potentially blocked</span>
        </div>
        <div className="pitch-container">
        <svg
          ref={svgRef}
          viewBox="0 0 1050 680"
          className="football-pitch"
          xmlns="http://www.w3.org/2000/svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* Pitch background */}
          <rect
            x="0"
            y="0"
            width="1050"
            height="680"
            fill="#17382e"
          />

          {/* Field boundary */}
          <rect
            x="25"
            y="25"
            width="1000"
            height="630"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          {/* Halfway line */}
          <line
            x1="525"
            y1="25"
            x2="525"
            y2="655"
            stroke="white"
            strokeWidth="3"
          />

          {/* Center circle */}
          <circle
            cx="525"
            cy="340"
            r="95"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          {/* Center spot */}
          <circle
            cx="525"
            cy="340"
            r="5"
            fill="white"
          />

          {/* Left penalty area */}
          <rect
            x="25"
            y="170"
            width="165"
            height="340"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          {/* Left goal area */}
          <rect
            x="25"
            y="250"
            width="55"
            height="180"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          {/* Right penalty area */}
          <rect
            x="860"
            y="170"
            width="165"
            height="340"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          {/* Right goal area */}
          <rect
            x="970"
            y="250"
            width="55"
            height="180"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          {/* Penalty spots */}
          <circle cx="145" cy="340" r="5" fill="white" />
          <circle cx="905" cy="340" r="5" fill="white" />

          {/* Penalty arcs */}
          <path
            d="M 190 265 A 95 95 0 0 1 190 415"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          <path
            d="M 860 265 A 95 95 0 0 0 860 415"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          {/* Corner arcs */}
          <path
            d="M 25 45 Q 45 45 45 25"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          <path
            d="M 1005 25 Q 1005 45 1025 45"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          <path
            d="M 25 635 Q 45 635 45 655"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          <path
            d="M 1005 655 Q 1005 635 1025 635"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />

          {/* Passing Lane Visualization */}
          {passingTarget && (
            <g pointerEvents="none">
              <line
                x1={ballPosition.x}
                y1={ballPosition.y}
                x2={passingTarget.x}
                y2={passingTarget.y}
                stroke={passingLaneBlocker ? "#F06464" : "#C7F36B"}
                strokeWidth="5"
                strokeDasharray="12 8"
                opacity="0.95"
              />

              <circle
                cx={passingTarget.x}
                cy={passingTarget.y}
                r="25"
                fill="none"
                stroke={passingLaneBlocker ? "#F06464" : "#C7F36B"}
                strokeWidth="3"
                opacity="0.9"
              />
            </g>
          )}

          {selectedScenarioPasses.length > 0 && (
            <g pointerEvents="none" aria-hidden="true">
              {selectedScenarioPasses.map((pass) => {
                const color =
                  pass.lane_status === "Potentially Blocked"
                    ? "#F06464"
                    : "#C7F36B";
                const midpointX = (pass.startX + pass.endX) / 2;
                const midpointY = (pass.startY + pass.endY) / 2;

                return (
                  <g
                    key={`${pass.passer_number}-${pass.receiver_number}-${pass.order}`}
                  >
                    <line
                      x1={pass.startX}
                      y1={pass.startY}
                      x2={pass.endX}
                      y2={pass.endY}
                      stroke={color}
                      strokeWidth="4"
                      strokeDasharray="7 7"
                      opacity="0.95"
                    />
                    <circle
                      cx={pass.endX}
                      cy={pass.endY}
                      r="22"
                      fill="none"
                      stroke={color}
                      strokeWidth="3"
                    />
                    <circle
                      cx={midpointX}
                      cy={midpointY}
                      r="11"
                      fill="#101411"
                      stroke={color}
                      strokeWidth="1.5"
                    />
                    <text
                      x={midpointX}
                      y={midpointY + 4}
                      textAnchor="middle"
                      fill="#edf1ea"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {pass.order}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Ball */}
          <Ball
            x={ballPosition.x}
            y={ballPosition.y}
            onPointerDown={handleBallPointerDown}
          />

          {/* Players */}
          {players.map((player) => (
            <Player
              key={`${player.team}-${player.number}`}
              {...player}
              onPointerDown={handlePlayerPointerDown}
            />
          ))}
        </svg>
        </div>
      </section>
    </div>
  );
}

export default FootballPitch;
