
import { useEffect, useRef, useState } from "react";
import Player from "./Player";
import Ball from "./Ball";
import TacticalInsights from "./TacticalInsights";

const PASSING_ANALYSIS_URL =
  "http://127.0.0.1:8000/analyze/passing-options";
const SCENARIO_ANALYSIS_URL =
  "http://127.0.0.1:8000/analyze/scenarios";
const SCENARIO_EVALUATION_URL =
  "http://127.0.0.1:8000/analyze/scenarios/evaluate";
const SCENARIO_INSIGHTS_URL =
  "http://127.0.0.1:8000/analyze/scenarios/insights";
const MAX_CONCURRENT_EVALUATIONS = 4;
const EVALUATION_REQUEST_CANCELLED = Symbol("evaluation-request-cancelled");
let activeEvaluationFetches = 0;
const evaluationFetchQueue = [];

function drainEvaluationFetchQueue() {
  while (
    activeEvaluationFetches < MAX_CONCURRENT_EVALUATIONS &&
    evaluationFetchQueue.length > 0
  ) {
    const waiter = evaluationFetchQueue.shift();
    waiter.signal.removeEventListener("abort", waiter.onAbort);
    if (waiter.signal.aborted) {
      waiter.resolve(null);
      continue;
    }

    activeEvaluationFetches += 1;
    let released = false;
    waiter.resolve(() => {
      if (released) {
        return;
      }
      released = true;
      activeEvaluationFetches -= 1;
      drainEvaluationFetchQueue();
    });
  }
}

function acquireEvaluationFetchSlot(signal) {
  if (signal.aborted) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const waiter = {
      signal,
      resolve,
      onAbort: null,
    };
    waiter.onAbort = () => {
      const queueIndex = evaluationFetchQueue.indexOf(waiter);
      if (queueIndex !== -1) {
        evaluationFetchQueue.splice(queueIndex, 1);
      }
      signal.removeEventListener("abort", waiter.onAbort);
      resolve(null);
      drainEvaluationFetchQueue();
    };
    signal.addEventListener("abort", waiter.onAbort, { once: true });
    evaluationFetchQueue.push(waiter);
    drainEvaluationFetchQueue();
  });
}

async function requestScenarioEvaluation(requestBody, signal) {
  const releaseSlot = await acquireEvaluationFetchSlot(signal);
  if (!releaseSlot) {
    return EVALUATION_REQUEST_CANCELLED;
  }

  try {
    if (signal.aborted) {
      return EVALUATION_REQUEST_CANCELLED;
    }

    const response = await fetch(SCENARIO_EVALUATION_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
      signal,
    });

    if (!response.ok) {
      throw new Error(
        `Scenario evaluation failed (HTTP ${response.status}).`
      );
    }

    return await response.json();
  } finally {
    releaseSlot();
  }
}

function summarizeScenarioEvaluation(evaluation) {
  const receptions = evaluation.receptions;
  const nearestDefenderDistances = receptions
    .map((reception) => reception.nearest_defender_distance)
    .filter((distance) => Number.isFinite(distance));

  return {
    netProgression: evaluation.progression.net_progression,
    totalForwardMovement: evaluation.progression.total_forward_movement,
    totalBackwardMovement: evaluation.progression.total_backward_movement,
    receptionCount: receptions.length,
    minimumNearestDefenderDistance:
      nearestDefenderDistances.length > 0
        ? Math.min(...nearestDefenderDistances)
        : null,
    averageNearestDefenderDistance:
      nearestDefenderDistances.length > 0
        ? nearestDefenderDistances.reduce(
            (total, distance) => total + distance,
            0
          ) / nearestDefenderDistances.length
        : null,
    measuredReceptionCount: nearestDefenderDistances.length,
    availableTeammateCount: receptions.reduce(
      (total, reception) => total + reception.available_teammates.length,
      0
    ),
    usablePassingOptionCount: receptions.reduce(
      (total, reception) => total + reception.usable_passing_options.length,
      0
    ),
    receptionsWithoutUsableOptions: receptions.filter(
      (reception) => reception.usable_passing_options.length === 0
    ).length,
  };
}

function formatScenarioMeasurement(value) {
  return Number.isFinite(value) ? `${value.toFixed(1)} units` : "Unavailable";
}

function getScenarioComparisonLabel(scenario, index) {
  const sequence = scenario.player_sequence
    .map((number) => `#${number}`)
    .join(" → ");
  return `Scenario ${index + 1} · ${sequence}`;
}

function ScenarioComparisonPanel({
  scenarios,
  evaluations,
  comparisonScenarioA,
  comparisonScenarioB,
  onComparisonScenarioAChange,
  onComparisonScenarioBChange,
}) {
  const hasTwoScenarios = scenarios.length >= 2;
  const scenarioA =
    comparisonScenarioA === null
      ? null
      : scenarios[comparisonScenarioA] ?? null;
  const scenarioB =
    comparisonScenarioB === null
      ? null
      : scenarios[comparisonScenarioB] ?? null;
  const evaluationA =
    comparisonScenarioA === null
      ? null
      : evaluations[comparisonScenarioA] ?? null;
  const evaluationB =
    comparisonScenarioB === null
      ? null
      : evaluations[comparisonScenarioB] ?? null;
  const metricsA =
    evaluationA?.status === "success"
      ? summarizeScenarioEvaluation(evaluationA.evaluation)
      : null;
  const metricsB =
    evaluationB?.status === "success"
      ? summarizeScenarioEvaluation(evaluationB.evaluation)
      : null;
  const canCompare = Boolean(scenarioA && scenarioB);

  function formatCell(evaluation, metrics, formatMetric) {
    if (!evaluation || evaluation.status === "pending") {
      return "Evaluating...";
    }
    if (evaluation.status !== "success" || !metrics) {
      return "Unavailable";
    }
    return formatMetric(metrics);
  }

  function getEvaluationStatus(evaluation) {
    if (!evaluation || evaluation.status === "pending") {
      return "Evaluating...";
    }
    if (evaluation.status === "error") {
      return `Unavailable: ${evaluation.error}`;
    }
    return "Complete";
  }

  return (
    <section
      className="scenario-comparison"
      aria-labelledby="scenario-comparison-title"
    >
      <div className="panel-section-heading">
        <h3 id="scenario-comparison-title">Scenario Comparison</h3>
      </div>
      <div className="scenario-comparison-selectors">
        <div className="scenario-comparison-control">
          <label htmlFor="scenario-comparison-a">Scenario A</label>
          <select
            id="scenario-comparison-a"
            value={comparisonScenarioA ?? ""}
            disabled={!hasTwoScenarios}
            onChange={(event) =>
              onComparisonScenarioAChange(
                event.target.value === "" ? null : Number(event.target.value)
              )
            }
          >
            <option value="">Select a scenario</option>
            {scenarios.map((scenario, index) => (
              <option
                key={index}
                value={index}
                disabled={index === comparisonScenarioB}
              >
                {getScenarioComparisonLabel(scenario, index)}
              </option>
            ))}
          </select>
        </div>
        <div className="scenario-comparison-control">
          <label htmlFor="scenario-comparison-b">Scenario B</label>
          <select
            id="scenario-comparison-b"
            value={comparisonScenarioB ?? ""}
            disabled={!hasTwoScenarios}
            onChange={(event) =>
              onComparisonScenarioBChange(
                event.target.value === "" ? null : Number(event.target.value)
              )
            }
          >
            <option value="">Select a scenario</option>
            {scenarios.map((scenario, index) => (
              <option
                key={index}
                value={index}
                disabled={index === comparisonScenarioA}
              >
                {getScenarioComparisonLabel(scenario, index)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!hasTwoScenarios ? (
        <p className="scenario-comparison-empty" role="status">
          Generate at least two scenarios to compare them.
        </p>
      ) : !canCompare ? (
        <p className="scenario-comparison-empty" role="status">
          Choose two different scenarios to see their comparison.
        </p>
      ) : (
        <>
          <div
            className="scenario-comparison-scroll"
            role="region"
            aria-label="Side-by-side scenario comparison"
            tabIndex="0"
          >
            <table className="scenario-comparison-table">
              <thead>
                <tr>
                  <th scope="col">Metric</th>
                  <th scope="col">
                    Scenario A
                    <span>
                      {getScenarioComparisonLabel(
                        scenarioA,
                        comparisonScenarioA
                      )}
                    </span>
                  </th>
                  <th scope="col">
                    Scenario B
                    <span>
                      {getScenarioComparisonLabel(
                        scenarioB,
                        comparisonScenarioB
                      )}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="scenario-comparison-status">
                  <th scope="row">Evaluation</th>
                  <td>{getEvaluationStatus(evaluationA)}</td>
                  <td>{getEvaluationStatus(evaluationB)}</td>
                </tr>
                <tr className="scenario-comparison-group">
                  <th scope="rowgroup" colSpan="3">
                    Progression
                  </th>
                </tr>
                <tr>
                  <th scope="row">Net progression</th>
                  <td>
                    {formatCell(evaluationA, metricsA, (metrics) =>
                      formatScenarioMeasurement(metrics.netProgression)
                    )}
                  </td>
                  <td>
                    {formatCell(evaluationB, metricsB, (metrics) =>
                      formatScenarioMeasurement(metrics.netProgression)
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Total forward movement</th>
                  <td>
                    {formatCell(evaluationA, metricsA, (metrics) =>
                      formatScenarioMeasurement(metrics.totalForwardMovement)
                    )}
                  </td>
                  <td>
                    {formatCell(evaluationB, metricsB, (metrics) =>
                      formatScenarioMeasurement(metrics.totalForwardMovement)
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Total backward movement</th>
                  <td>
                    {formatCell(evaluationA, metricsA, (metrics) =>
                      formatScenarioMeasurement(metrics.totalBackwardMovement)
                    )}
                  </td>
                  <td>
                    {formatCell(evaluationB, metricsB, (metrics) =>
                      formatScenarioMeasurement(metrics.totalBackwardMovement)
                    )}
                  </td>
                </tr>
                <tr className="scenario-comparison-group">
                  <th scope="rowgroup" colSpan="3">
                    Reception Safety
                  </th>
                </tr>
                <tr>
                  <th scope="row">Reception count</th>
                  <td>
                    {formatCell(evaluationA, metricsA, (metrics) =>
                      metrics.receptionCount
                    )}
                  </td>
                  <td>
                    {formatCell(evaluationB, metricsB, (metrics) =>
                      metrics.receptionCount
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Minimum nearest-defender distance</th>
                  <td>
                    {formatCell(evaluationA, metricsA, (metrics) =>
                      formatScenarioMeasurement(
                        metrics.minimumNearestDefenderDistance
                      )
                    )}
                  </td>
                  <td>
                    {formatCell(evaluationB, metricsB, (metrics) =>
                      formatScenarioMeasurement(
                        metrics.minimumNearestDefenderDistance
                      )
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Average nearest-defender distance</th>
                  <td>
                    {formatCell(evaluationA, metricsA, (metrics) =>
                      formatScenarioMeasurement(
                        metrics.averageNearestDefenderDistance
                      )
                    )}
                  </td>
                  <td>
                    {formatCell(evaluationB, metricsB, (metrics) =>
                      formatScenarioMeasurement(
                        metrics.averageNearestDefenderDistance
                      )
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Defender measurement coverage</th>
                  <td>
                    {formatCell(evaluationA, metricsA, (metrics) =>
                      `Measured for ${metrics.measuredReceptionCount} of ${metrics.receptionCount} receptions`
                    )}
                  </td>
                  <td>
                    {formatCell(evaluationB, metricsB, (metrics) =>
                      `Measured for ${metrics.measuredReceptionCount} of ${metrics.receptionCount} receptions`
                    )}
                  </td>
                </tr>
                <tr className="scenario-comparison-group">
                  <th scope="rowgroup" colSpan="3">
                    Continuation
                  </th>
                </tr>
                <tr>
                  <th scope="row">Available teammates across receptions</th>
                  <td>
                    {formatCell(evaluationA, metricsA, (metrics) =>
                      metrics.availableTeammateCount
                    )}
                  </td>
                  <td>
                    {formatCell(evaluationB, metricsB, (metrics) =>
                      metrics.availableTeammateCount
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Usable passing options across receptions</th>
                  <td>
                    {formatCell(evaluationA, metricsA, (metrics) =>
                      metrics.usablePassingOptionCount
                    )}
                  </td>
                  <td>
                    {formatCell(evaluationB, metricsB, (metrics) =>
                      metrics.usablePassingOptionCount
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Receptions with zero usable options</th>
                  <td>
                    {formatCell(evaluationA, metricsA, (metrics) =>
                      metrics.receptionsWithoutUsableOptions
                    )}
                  </td>
                  <td>
                    {formatCell(evaluationB, metricsB, (metrics) =>
                      metrics.receptionsWithoutUsableOptions
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="scenario-comparison-note">
            Defender distances are static geometric measurements, not pressure
            predictions. Open geometric lanes do not guarantee successful
            passes. Sequence totals are descriptive measurements, not
            probabilities of success.
          </p>
        </>
      )}
    </section>
  );
}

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
  const [scenarioEvaluations, setScenarioEvaluations] = useState([]);
  const [scenarioEvaluationStatus, setScenarioEvaluationStatus] =
    useState("idle");
  const [scenarioInsights, setScenarioInsights] = useState({
    status: "idle",
    byScenarioIndex: {},
    error: "",
  });
  const [attackDirection, setAttackDirection] = useState("left-to-right");
  const [selectedScenarioIndex, setSelectedScenarioIndex] = useState(null);
  const [selectedReceptionPassIndex, setSelectedReceptionPassIndex] =
    useState(null);
  const [comparisonScenarioA, setComparisonScenarioA] = useState(null);
  const [comparisonScenarioB, setComparisonScenarioB] = useState(null);

  // Dragging state
  const svgRef = useRef(null);
  const analysisRequestId = useRef(0);
  const scenarioRequestId = useRef(0);
  const scenarioRequestController = useRef(null);
  const scenarioEvaluationController = useRef(null);
  const scenarioEvaluationJob = useRef(null);
  const scenarioInsightsRequestId = useRef(0);
  const scenarioInsightsController = useRef(null);
  const boardDragging = useRef(false);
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

  function invalidateScenarioInsights() {
    scenarioInsightsRequestId.current += 1;
    scenarioInsightsController.current?.abort();
    scenarioInsightsController.current = null;
    setScenarioInsights({
      status: "idle",
      byScenarioIndex: {},
      error: "",
    });
  }

  function pauseScenarioInsightsForDrag() {
    const controller = scenarioInsightsController.current;
    if (!controller) {
      return;
    }

    scenarioInsightsRequestId.current += 1;
    controller.abort();
    scenarioInsightsController.current = null;
    if (scenarioEvaluationJob.current) {
      scenarioEvaluationJob.current.insightsRequested = false;
    }
    setScenarioInsights((current) =>
      current.status === "loading"
        ? {
            ...current,
            status: "paused",
          }
        : current
    );
  }

  function invalidateScenarioAnalysis() {
    scenarioRequestId.current += 1;
    scenarioRequestController.current?.abort();
    scenarioEvaluationController.current?.abort();
    invalidateScenarioInsights();
    scenarioRequestController.current = null;
    scenarioEvaluationController.current = null;
    scenarioEvaluationJob.current = null;
    setScenarioResult(null);
    setScenarioStatus("idle");
    setScenarioError("");
    setScenarioEvaluations([]);
    setScenarioEvaluationStatus("idle");
    setSelectedScenarioIndex(null);
    setSelectedReceptionPassIndex(null);
    setComparisonScenarioA(null);
    setComparisonScenarioB(null);
  }

  async function requestScenarioInsights(job) {
    if (
      job.insightsRequested ||
      boardDragging.current ||
      job.requestId !== scenarioRequestId.current ||
      scenarioEvaluationJob.current !== job
    ) {
      return;
    }

    job.insightsRequested = true;
    const completedEvaluations = job.evaluations.flatMap(
      (item, scenarioIndex) =>
        item.status === "success"
          ? [
              {
                scenarioIndex,
                evaluation: item.evaluation,
              },
            ]
          : []
    );

    if (completedEvaluations.length === 0) {
      setScenarioInsights({
        status: "unavailable",
        byScenarioIndex: {},
        error: "",
      });
      return;
    }

    scenarioInsightsController.current?.abort();
    const requestId = ++scenarioInsightsRequestId.current;
    const controller = new AbortController();
    scenarioInsightsController.current = controller;
    setScenarioInsights({
      status: "loading",
      byScenarioIndex: {},
      error: "",
    });

    try {
      const response = await fetch(SCENARIO_INSIGHTS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          evaluations: completedEvaluations.map(
            ({ scenarioIndex, evaluation }) => ({
              scenario_index: scenarioIndex,
              evaluation,
            })
          ),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(
          `Tactical insights request failed (HTTP ${response.status}).`
        );
      }

      const result = await response.json();
      if (
        controller.signal.aborted ||
        requestId !== scenarioInsightsRequestId.current ||
        job.requestId !== scenarioRequestId.current ||
        scenarioEvaluationJob.current !== job
      ) {
        return;
      }
      if (
        !Array.isArray(result?.scenarios) ||
        result.scenarios.some(
          (group) =>
            !Number.isInteger(group.scenario_index) ||
            !Array.isArray(group.insights)
        )
      ) {
        throw new Error("Tactical insights response was invalid.");
      }

      const requestedIndexes = new Set(
        completedEvaluations.map(({ scenarioIndex }) => scenarioIndex)
      );
      const byScenarioIndex = {};
      result.scenarios.forEach((group) => {
        if (requestedIndexes.has(group.scenario_index)) {
          byScenarioIndex[group.scenario_index] = group.insights;
        }
      });
      setScenarioInsights({
        status: "ready",
        byScenarioIndex,
        error: "",
      });
    } catch (error) {
      if (
        controller.signal.aborted ||
        requestId !== scenarioInsightsRequestId.current ||
        job.requestId !== scenarioRequestId.current ||
        scenarioEvaluationJob.current !== job
      ) {
        return;
      }

      setScenarioInsights({
        status: "error",
        byScenarioIndex: {},
        error:
          error instanceof Error
            ? error.message
            : "Unable to load tactical insights.",
      });
    } finally {
      if (scenarioInsightsController.current === controller) {
        scenarioInsightsController.current = null;
      }
    }
  }

  async function evaluateScenarios(job) {
    if (boardDragging.current) {
      setScenarioEvaluationStatus("paused");
      return;
    }

    if (job.requestId !== scenarioRequestId.current) {
      return;
    }

    scenarioEvaluationController.current?.abort();
    const controller = new AbortController();
    scenarioEvaluationController.current = controller;
    setScenarioEvaluationStatus("loading");

    let nextScenarioIndex = 0;
    async function evaluateNextScenario() {
      while (
        !controller.signal.aborted &&
        job.requestId === scenarioRequestId.current
      ) {
        const scenarioIndex = nextScenarioIndex;
        nextScenarioIndex += 1;
        if (scenarioIndex >= job.scenarios.length) {
          return;
        }
        if (job.evaluations[scenarioIndex].status !== "pending") {
          continue;
        }

        try {
          const evaluation = await requestScenarioEvaluation(
            {
              ...job.requestSnapshot,
              scenario: job.scenarios[scenarioIndex],
              attack_direction: job.attackDirection,
            },
            controller.signal
          );
          if (evaluation === EVALUATION_REQUEST_CANCELLED) {
            return;
          }

          if (
            controller.signal.aborted ||
            job.requestId !== scenarioRequestId.current
          ) {
            return;
          }

          job.evaluations[scenarioIndex] = {
            status: "success",
            evaluation,
            error: "",
          };
        } catch (error) {
          if (
            controller.signal.aborted ||
            job.requestId !== scenarioRequestId.current
          ) {
            return;
          }

          job.evaluations[scenarioIndex] = {
            status: "error",
            evaluation: null,
            error:
              error instanceof Error
                ? error.message
                : "Unable to evaluate this scenario.",
          };
        }

        setScenarioEvaluations([...job.evaluations]);
      }
    }

    try {
      const workerCount = Math.min(
        MAX_CONCURRENT_EVALUATIONS,
        job.scenarios.length
      );
      await Promise.all(
        Array.from({ length: workerCount }, () => evaluateNextScenario())
      );

      if (
        controller.signal.aborted ||
        job.requestId !== scenarioRequestId.current
      ) {
        return;
      }

      const failedCount = job.evaluations.filter(
        (item) => item.status === "error"
      ).length;
      setScenarioEvaluationStatus(
        failedCount === 0
          ? "ready"
          : failedCount === job.scenarios.length
            ? "error"
            : "partial"
      );
      void requestScenarioInsights(job);
    } finally {
      if (scenarioEvaluationController.current === controller) {
        scenarioEvaluationController.current = null;
      }
    }
  }

  function handleAttackDirectionChange(event) {
    const nextAttackDirection = event.target.value;
    setAttackDirection(nextAttackDirection);
    setSelectedReceptionPassIndex(null);
    invalidateScenarioInsights();

    const previousJob = scenarioEvaluationJob.current;
    if (!previousJob) {
      return;
    }

    scenarioEvaluationController.current?.abort();
    scenarioEvaluationController.current = null;
    const job = {
      ...previousJob,
      attackDirection: nextAttackDirection,
      insightsRequested: false,
      evaluations: previousJob.scenarios.map(() => ({
        status: "pending",
        evaluation: null,
        error: "",
      })),
    };
    scenarioEvaluationJob.current = job;
    setScenarioEvaluations(job.evaluations);
    if (boardDragging.current) {
      setScenarioEvaluationStatus("paused");
      return;
    }

    void evaluateScenarios(job);
  }

  async function generateScenarios() {
    if (boardDragging.current) {
      return;
    }

    const requestId = ++scenarioRequestId.current;
    scenarioRequestController.current?.abort();
    scenarioEvaluationController.current?.abort();
    invalidateScenarioInsights();
    scenarioEvaluationController.current = null;
    scenarioEvaluationJob.current = null;
    const controller = new AbortController();
    scenarioRequestController.current = controller;
    const requestSnapshot = {
      ball_position: { ...ballPosition },
      players: players.map((player) => ({ ...player })),
    };

    setScenarioResult(null);
    setSelectedScenarioIndex(null);
    setSelectedReceptionPassIndex(null);
    setComparisonScenarioA(null);
    setComparisonScenarioB(null);
    setScenarioError("");
    setScenarioStatus("loading");
    setScenarioEvaluations([]);
    setScenarioEvaluationStatus("idle");
    const attackDirectionSnapshot = attackDirection;
    let result;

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

      result = await response.json();
      if (
        controller.signal.aborted ||
        requestId !== scenarioRequestId.current
      ) {
        return;
      }
    } catch (error) {
      if (
        controller.signal.aborted ||
        requestId !== scenarioRequestId.current
      ) {
        return;
      }

      setScenarioResult(null);
      setScenarioStatus("error");
      setScenarioEvaluations([]);
      setScenarioEvaluationStatus("idle");
      setScenarioError(
        error instanceof Error
          ? error.message
          : "Unable to load scenarios."
      );
      return;
    } finally {
      if (requestId === scenarioRequestId.current) {
        scenarioRequestController.current = null;
      }
    }

    if (
      controller.signal.aborted ||
      requestId !== scenarioRequestId.current
    ) {
      return;
    }

    setScenarioResult(result);
    setScenarioStatus("ready");
    const job = {
      scenarios: result.scenarios,
      requestSnapshot,
      attackDirection: attackDirectionSnapshot,
      requestId,
      insightsRequested: false,
      evaluations: result.scenarios.map(() => ({
        status: "pending",
        evaluation: null,
        error: "",
      })),
    };
    scenarioEvaluationJob.current = job;
    setScenarioEvaluations(job.evaluations);
    if (result.scenarios.length > 0) {
      if (boardDragging.current) {
        setScenarioEvaluationStatus("paused");
      } else {
        await evaluateScenarios(job);
      }
    } else {
      setScenarioInsights({
        status: "unavailable",
        byScenarioIndex: {},
        error: "",
      });
    }
  }

  useEffect(
    () => () => {
      scenarioRequestId.current += 1;
      scenarioRequestController.current?.abort();
      scenarioEvaluationController.current?.abort();
      scenarioInsightsRequestId.current += 1;
      scenarioInsightsController.current?.abort();
    },
    []
  );

  // Start dragging a player
  function handlePlayerPointerDown(event, number, team) {
    if (isDraggingBall) return;

    boardDragging.current = true;
    pauseScenarioInsightsForDrag();
    if (scenarioEvaluationController.current) {
      scenarioEvaluationController.current.abort();
      scenarioEvaluationController.current = null;
      setScenarioEvaluationStatus("paused");
    }
    event.stopPropagation();

    const svg = event.currentTarget.ownerSVGElement;
    svg.setPointerCapture(event.pointerId);

    setDraggingPlayer({ number, team });
  }

  // Start dragging the ball
  function handleBallPointerDown(event) {
    boardDragging.current = true;
    pauseScenarioInsightsForDrag();
    if (scenarioEvaluationController.current) {
      scenarioEvaluationController.current.abort();
      scenarioEvaluationController.current = null;
      setScenarioEvaluationStatus("paused");
    }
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
    boardDragging.current = false;
    setDraggingPlayer(null);
    setIsDraggingBall(false);
    if (scenarioEvaluationJob.current) {
      void evaluateScenarios(scenarioEvaluationJob.current);
    }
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
const selectedScenarioEvaluation =
  selectedScenarioIndex === null
    ? null
    : scenarioEvaluations[selectedScenarioIndex] ?? null;
const selectedScenarioReceptions =
  selectedScenarioEvaluation?.status === "success"
    ? selectedScenarioEvaluation.evaluation.receptions
    : [];
const selectedScenarioPassCount = selectedScenario?.passes.length ?? 0;
const effectiveSelectedReceptionPassIndex =
  selectedScenarioPassCount > 0 &&
  Number.isInteger(selectedReceptionPassIndex) &&
  selectedReceptionPassIndex >= 1 &&
  selectedReceptionPassIndex <= selectedScenarioPassCount
    ? selectedReceptionPassIndex
    : selectedScenarioPassCount > 0
      ? 1
      : null;
const selectedReception =
  selectedScenarioReceptions.find(
    (reception) =>
      reception.pass_index === effectiveSelectedReceptionPassIndex
  ) ?? null;
const selectedScenarioInsights =
  selectedScenarioIndex === null
    ? []
    : scenarioInsights.byScenarioIndex[selectedScenarioIndex] ?? [];
const completedEvaluationCount = scenarioEvaluations.filter(
  (item) => item.status !== "pending"
).length;
const failedEvaluationCount = scenarioEvaluations.filter(
  (item) => item.status === "error"
).length;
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
const activeScenarioPass =
  selectedScenarioPasses.find(
    (pass) => pass.order === effectiveSelectedReceptionPassIndex
  ) ?? null;

function navigateScenarioPass(direction) {
  if (selectedScenarioPassCount === 0) {
    return;
  }

  const currentPassIndex = effectiveSelectedReceptionPassIndex ?? 1;
  const nextPassIndex = Math.min(
    selectedScenarioPassCount,
    Math.max(1, currentPassIndex + direction)
  );

  setSelectedReceptionPassIndex(nextPassIndex);
}

function selectScenario(index) {
  setSelectedScenarioIndex(index);
  setSelectedReceptionPassIndex(null);
}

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
  <div className="scenario-direction-control">
    <label htmlFor="scenario-attack-direction">Attack direction</label>
    <select
      id="scenario-attack-direction"
      value={attackDirection}
      disabled={scenarioStatus === "loading" || Boolean(draggingPlayer) || isDraggingBall}
      onChange={handleAttackDirectionChange}
    >
      <option value="left-to-right">Left to right</option>
      <option value="right-to-left">Right to left</option>
    </select>
  </div>
  <button
    type="button"
    className="scenario-generate-button"
    onClick={generateScenarios}
    disabled={
      scenarioStatus === "loading" ||
      Boolean(draggingPlayer) ||
      isDraggingBall
    }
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
      {scenarioEvaluationStatus === "loading" && (
        <p className="scenario-evaluation-status" role="status">
          Evaluated {completedEvaluationCount} of {scenarios.length} scenarios...
        </p>
      )}
      {scenarioEvaluationStatus === "paused" && (
        <p className="scenario-evaluation-status" role="status">
          Scenario evaluation will resume when board dragging stops.
        </p>
      )}
      {scenarioEvaluationStatus === "partial" && (
        <p className="scenario-evaluation-warning" role="status">
          Evaluation completed for {scenarios.length - failedEvaluationCount} of{" "}
          {scenarios.length} scenarios; {failedEvaluationCount} failed.
        </p>
      )}
      {scenarioEvaluationStatus === "error" && (
        <p className="scenario-error" role="alert">
          Evaluation failed for all {scenarios.length} scenarios. Select a
          scenario to see its error.
        </p>
      )}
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
              onClick={() => selectScenario(index)}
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
      <ScenarioComparisonPanel
        scenarios={scenarios}
        evaluations={scenarioEvaluations}
        comparisonScenarioA={comparisonScenarioA}
        comparisonScenarioB={comparisonScenarioB}
        onComparisonScenarioAChange={setComparisonScenarioA}
        onComparisonScenarioBChange={setComparisonScenarioB}
      />
      {selectedScenario && activeScenarioPass && (
        <section
          className="scenario-playback"
          aria-label="Static scenario playback controls"
        >
          <div className="scenario-playback-header">
            <div>
              <span className="scenario-playback-label">Sequence playback</span>
              <strong>
                Pass {effectiveSelectedReceptionPassIndex} of{" "}
                {selectedScenarioPassCount}
              </strong>
            </div>
            <span className="scenario-playback-route">
              #{activeScenarioPass.passer_number} → #
              {activeScenarioPass.receiver_number}
            </span>
          </div>
          <div className="scenario-playback-controls">
            <button
              type="button"
              className="scenario-playback-button"
              onClick={() => navigateScenarioPass(-1)}
              disabled={effectiveSelectedReceptionPassIndex <= 1}
            >
              Previous
            </button>
            <span aria-live="polite">
              Step {effectiveSelectedReceptionPassIndex} / {selectedScenarioPassCount}
            </span>
            <button
              type="button"
              className="scenario-playback-button"
              onClick={() => navigateScenarioPass(1)}
              disabled={
                effectiveSelectedReceptionPassIndex >= selectedScenarioPassCount
              }
            >
              Next
            </button>
          </div>
          <p className="scenario-playback-note">
            Purple marker: hypothetical sequence ball at the active receiver.
            White ball: original draggable board ball. Player positions stay fixed.
          </p>
        </section>
      )}
      {selectedScenario && (
        <>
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
          <section
            className="scenario-evaluation"
            aria-labelledby="scenario-evaluation-title"
          >
            <h4 id="scenario-evaluation-title">Scenario evaluation</h4>
            {scenarioEvaluationStatus === "loading" &&
              selectedScenarioEvaluation?.status === "pending" && (
                <p className="scenario-evaluation-status" role="status">
                  Evaluating this scenario...
                </p>
              )}
            {scenarioEvaluationStatus === "paused" && (
              <p className="scenario-evaluation-status" role="status">
                Evaluation paused while the board is being dragged.
              </p>
            )}
            {selectedScenarioEvaluation?.status === "error" && (
              <p className="scenario-error" role="alert">
                This scenario could not be evaluated:{" "}
                {selectedScenarioEvaluation.error}
              </p>
            )}
            {selectedScenarioEvaluation?.status === "success" && (
              <>
                <div className="scenario-evaluation-summary">
                  <div className="metric-row">
                    <span>Net progression</span>
                    <strong>
                      {selectedScenarioEvaluation.evaluation.progression.net_progression.toFixed(1)}{" "}
                      units
                    </strong>
                  </div>
                  <div className="metric-row">
                    <span>Forward movement</span>
                    <strong>
                      {selectedScenarioEvaluation.evaluation.progression.total_forward_movement.toFixed(1)}{" "}
                      units
                    </strong>
                  </div>
                  <div className="metric-row">
                    <span>Backward movement</span>
                    <strong>
                      {selectedScenarioEvaluation.evaluation.progression.total_backward_movement.toFixed(1)}{" "}
                      units
                    </strong>
                  </div>
                </div>
                {selectedReception && (
                  <div className="reception-focus-summary" aria-live="polite">
                    <strong>
                      Focus: Reception {selectedReception.pass_index} · Player #
                      {selectedReception.receiver_number}
                    </strong>
                    <span>
                      Distance magnitude:{" "}
                      {Number.isFinite(
                        selectedReception.nearest_defender_distance
                      )
                        ? `${selectedReception.nearest_defender_distance.toFixed(1)} units`
                        : "Unavailable; no distance ring is shown."}
                    </span>
                    <span>
                      The ring represents distance magnitude only; it does not
                      identify the nearest defender&apos;s location or direction.
                    </span>
                  </div>
                )}
                <ol className="scenario-reception-list" aria-label="Reception evaluations">
                  {selectedScenarioReceptions.map((reception) => {
                    const isFocused =
                      reception.pass_index ===
                      effectiveSelectedReceptionPassIndex;

                    return (
                      <li
                        key={`${reception.pass_index}-${reception.receiver_number}`}
                        className={isFocused ? "selected" : ""}
                      >
                        <button
                          type="button"
                          className="scenario-reception-focus"
                          aria-pressed={isFocused}
                          onClick={() =>
                            setSelectedReceptionPassIndex(reception.pass_index)
                          }
                        >
                          <strong>
                            Reception {reception.pass_index} · Player #
                            {reception.receiver_number}
                          </strong>
                          <span>{isFocused ? "Focused" : "Focus reception"}</span>
                        </button>
                        <span>
                          Receiver position: (
                          {reception.receiver_position.x.toFixed(1)},{" "}
                          {reception.receiver_position.y.toFixed(1)})
                        </span>
                        <span>
                          Progression: {reception.progression.toFixed(1)} units
                          {" · "}Forward: {reception.forward_movement.toFixed(1)}
                          {" · "}Backward: {reception.backward_movement.toFixed(1)}
                        </span>
                        <span>
                          Nearest defender:{" "}
                          {Number.isFinite(
                            reception.nearest_defender_distance
                          )
                            ? `${reception.nearest_defender_distance.toFixed(1)} units`
                            : "N/A"}
                          {" · "}Average:{" "}
                          {Number.isFinite(
                            reception.average_defender_distance
                          )
                            ? `${reception.average_defender_distance.toFixed(1)} units`
                            : "N/A"}
                          {" · "}Defenders measured: {reception.defender_count}
                        </span>
                        <span>
                          Available teammates:{" "}
                          {reception.available_teammates.length > 0
                            ? reception.available_teammates
                                .map((number) => `#${number}`)
                                .join(", ")
                            : "None"}
                        </span>
                        <span>
                          Geometrically usable options:{" "}
                          {reception.usable_passing_options.length > 0
                            ? reception.usable_passing_options
                                .map((number) => `#${number}`)
                                .join(", ")
                            : "None"}
                        </span>
                        {reception.passing_options.length > 0 && (
                          <ul className="scenario-continuation-list">
                            {reception.passing_options.map((option) => (
                              <li key={option.receiver_number}>
                                Player #{option.receiver_number}:{" "}
                                {option.lane_status}
                                {option.blocker_number !== null
                                  ? ` · Potential blocker: #${option.blocker_number}${
                                      option.blocker_distance === null
                                        ? ""
                                        : ` (${option.blocker_distance.toFixed(1)} units)`
                                    }`
                                  : ""}
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </section>
          <TacticalInsights
            scenarioIndex={selectedScenarioIndex}
            evaluationStatus={selectedScenarioEvaluation?.status ?? "pending"}
            batchStatus={scenarioEvaluationStatus}
            insightsStatus={scenarioInsights.status}
            insights={selectedScenarioInsights}
            error={scenarioInsights.error}
            measurementLimitations={
              selectedScenarioEvaluation?.status === "success"
                ? selectedScenarioEvaluation.evaluation.measurement_limitations
                : []
            }
          />
        </>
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
        {selectedReception && (
          <div className="reception-visualization-legend" aria-label="Reception visualization legend">
            <span>
              <i className="legend-ring receiver" />
              Selected receiver
            </span>
            <span>
              <i className="legend-ring available" />
              Available teammate
            </span>
            <span>
              <i className="legend-ring usable" />
              Geometrically usable option
            </span>
            <span>
              <i className="legend-ring distance" />
              Distance magnitude only
            </span>
          </div>
        )}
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
                const isActivePass =
                  pass.order === effectiveSelectedReceptionPassIndex;
                const color =
                  pass.lane_status === "Potentially Blocked"
                    ? "#F06464"
                    : "#C7F36B";
                const displayColor = isActivePass ? "#75E3F4" : color;
                const midpointX = (pass.startX + pass.endX) / 2;
                const midpointY = (pass.startY + pass.endY) / 2;

                return (
                  <g
                    key={`${pass.passer_number}-${pass.receiver_number}-${pass.order}`}
                    opacity={isActivePass ? 1 : 0.42}
                  >
                    <line
                      x1={pass.startX}
                      y1={pass.startY}
                      x2={pass.endX}
                      y2={pass.endY}
                      stroke={displayColor}
                      strokeWidth={isActivePass ? 6 : 3}
                      strokeDasharray="7 7"
                    />
                    <circle
                      cx={pass.endX}
                      cy={pass.endY}
                      r={isActivePass ? 26 : 22}
                      fill="none"
                      stroke={displayColor}
                      strokeWidth={isActivePass ? 4 : 2}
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
              receptionHighlight={
                selectedReception && player.team === "build-up"
                  ? player.number === selectedReception.receiver_number
                    ? "receiver"
                    : selectedReception.usable_passing_options.includes(
                          player.number
                        )
                      ? "usable"
                      : selectedReception.available_teammates.includes(
                            player.number
                          )
                        ? "available"
                        : null
                  : null
              }
              sequenceRole={
                activeScenarioPass && player.team === "build-up"
                  ? player.number === activeScenarioPass.passer_number
                    ? "passer"
                    : player.number === activeScenarioPass.receiver_number
                      ? "receiver"
                      : null
                  : null
              }
              receptionDistance={
                selectedReception &&
                player.team === "build-up" &&
                player.number === selectedReception.receiver_number
                  ? selectedReception.nearest_defender_distance
                  : null
              }
              onPointerDown={handlePlayerPointerDown}
            />
          ))}
          {activeScenarioPass && (
            <g
              className="sequence-ball-marker"
              transform={`translate(${activeScenarioPass.endX} ${activeScenarioPass.endY})`}
              pointerEvents="none"
              aria-hidden="true"
            >
              <circle
                r="32"
                fill="none"
                stroke="#D895FF"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
              <line
                x1="0"
                y1="0"
                x2="18"
                y2="-18"
                stroke="#D895FF"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <circle
                cx="23"
                cy="-23"
                r="7"
                fill="#101411"
                stroke="#D895FF"
                strokeWidth="2.5"
              />
              <circle cx="23" cy="-23" r="2.5" fill="#D895FF" />
              <text
                x="33"
                y="-27"
                fill="#D895FF"
                fontSize="9"
                fontWeight="700"
              >
                SEQ
              </text>
            </g>
          )}
        </svg>
        </div>
      </section>
    </div>
  );
}

export default FootballPitch;
