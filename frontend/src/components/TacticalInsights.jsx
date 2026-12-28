const CATEGORY_LABELS = {
  progression: "Progression",
  reception_safety: "Reception Space",
  continuation: "Continuation",
  trade_off: "Trade-off",
};

function formatEvidenceValue(evidence) {
  if (evidence.value === null) {
    return "Unavailable";
  }

  if (typeof evidence.value === "number") {
    if (!Number.isFinite(evidence.value)) {
      return "Unavailable";
    }
    return evidence.unit
      ? `${evidence.value} ${evidence.unit}`
      : String(evidence.value);
  }

  return String(evidence.value);
}

function TacticalInsights({
  scenarioIndex,
  evaluationStatus,
  batchStatus,
  insightsStatus,
  insights,
  error,
  measurementLimitations,
}) {
  const titleId = `tactical-insights-title-${scenarioIndex}`;

  return (
    <section
      className="tactical-insights"
      aria-labelledby={titleId}
    >
      <div className="panel-section-heading">
        <h4 id={titleId}>
          Tactical Insights · Scenario {scenarioIndex + 1}
        </h4>
      </div>

      {evaluationStatus === "success" &&
        measurementLimitations.length > 0 && (
          <div className="tactical-insights-limitations">
            <h5>Measurement limitations</h5>
            <ul className="scenario-measurement-limitations">
              {measurementLimitations.map((limitation) => (
                <li key={limitation}>{limitation}</li>
              ))}
            </ul>
          </div>
        )}

      {evaluationStatus === "error" ? (
        <p className="tactical-insights-status" role="status">
          Insights are unavailable because this scenario evaluation failed.
        </p>
      ) : evaluationStatus !== "success" ? (
        <p className="tactical-insights-status" role="status">
          {batchStatus === "paused"
            ? "Insights are paused while the board is being dragged."
            : "Insights will be generated after the scenario evaluation batch finishes."}
        </p>
      ) : batchStatus === "paused" ? (
        <p className="tactical-insights-status" role="status">
          Insights generation is paused while the board is being dragged.
        </p>
      ) : insightsStatus === "loading" ? (
        <p className="tactical-insights-status" role="status">
          Generating insights for completed scenarios...
        </p>
      ) : insightsStatus === "paused" ? (
        <p className="tactical-insights-status" role="status">
          Insights generation is paused while the board is being dragged.
        </p>
      ) : insightsStatus === "error" ? (
        <p className="tactical-insights-error" role="alert">
          Tactical insights are unavailable: {error}
        </p>
      ) : insightsStatus === "unavailable" ? (
        <p className="tactical-insights-status" role="status">
          No scenario evaluations completed successfully, so insights could
          not be generated.
        </p>
      ) : insightsStatus === "ready" ? (
        insights.length === 0 ? (
          <p className="tactical-insights-status" role="status">
            No tactical insights were returned for this scenario.
          </p>
        ) : (
          <ul className="tactical-insights-list">
            {insights.map((insight, index) => (
              <li
                className={`tactical-insight${
                  insight.type === "insufficient_measurement_data"
                    ? " measurement-warning"
                    : ""
                }`}
                key={`${insight.type}-${index}`}
              >
                <div className="tactical-insight-heading">
                  <span className="tactical-insight-category">
                    {CATEGORY_LABELS[insight.category] ?? "Tactical Insight"}
                  </span>
                  {insight.type === "insufficient_measurement_data" && (
                    <span className="tactical-insight-warning-label">
                      Measurement limitation
                    </span>
                  )}
                </div>
                <h5>{insight.title}</h5>
                <p>{insight.description}</p>
                <dl className="tactical-insight-evidence">
                  {insight.evidence.map((evidence, evidenceIndex) => (
                    <div
                      className="tactical-insight-evidence-row"
                      key={`${evidence.metric}-${evidence.pass_index ?? "sequence"}-${evidenceIndex}`}
                    >
                      <dt>
                        {evidence.metric.replaceAll("_", " ")}
                        {evidence.pass_index !== null &&
                          evidence.pass_index !== undefined && (
                            <span className="tactical-insight-pass-index">
                              Reception {evidence.pass_index}
                            </span>
                          )}
                      </dt>
                      <dd>{formatEvidenceValue(evidence)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        )
      ) : (
        <p className="tactical-insights-status" role="status">
          Insights will be generated after the scenario evaluation batch finishes.
        </p>
      )}
    </section>
  );
}

export default TacticalInsights;
