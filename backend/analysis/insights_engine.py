from math import isfinite

from .insight_schemas import (
    InsightEvidence,
    ScenarioInsightGroup,
    ScenarioInsightsRequest,
    ScenarioInsightsResponse,
    TacticalInsight,
)
from .schemas import ReceptionEvaluation, ScenarioEvaluationResponse


def _evidence(
    metric: str,
    value: int | float | str | None,
    *,
    unit: str | None = None,
    pass_index: int | None = None,
) -> InsightEvidence:
    return InsightEvidence(
        metric=metric,
        value=value,
        unit=unit,
        pass_index=pass_index,
    )


def _format_units(value: float) -> str:
    return f"{value:g} units"


def _is_measured_reception(reception: ReceptionEvaluation) -> bool:
    distance = reception.nearest_defender_distance
    return (
        reception.defender_count > 0
        and distance is not None
        and isfinite(distance)
    )


def _measurement_coverage_insight(
    receptions: list[ReceptionEvaluation],
    measured_receptions: list[ReceptionEvaluation],
) -> TacticalInsight:
    missing_receptions = [
        reception
        for reception in receptions
        if not _is_measured_reception(reception)
    ]
    missing_pass_indexes = ", ".join(
        str(reception.pass_index) for reception in missing_receptions
    )
    evidence = [
        _evidence(
            "measurement_coverage",
            f"{len(measured_receptions)} of {len(receptions)} receptions",
            unit="receptions",
        )
    ]
    for reception in missing_receptions:
        evidence.extend(
            [
                _evidence(
                    "defender_count",
                    reception.defender_count,
                    unit="players",
                    pass_index=reception.pass_index,
                ),
                _evidence(
                    "nearest_defender_distance",
                    reception.nearest_defender_distance,
                    unit="units",
                    pass_index=reception.pass_index,
                ),
            ]
        )

    return TacticalInsight(
        category="reception_safety",
        type="insufficient_measurement_data",
        title="Insufficient reception-space measurements",
        description=(
            "Nearest-defender measurements are unavailable for pass index "
            f"{missing_pass_indexes}. Sequence-wide greatest/least geometric "
            "space comparisons are omitted."
        ),
        evidence=evidence,
    )


def _space_measurements_evidence(
    receptions: list[ReceptionEvaluation],
) -> list[InsightEvidence]:
    return [
        _evidence(
            "nearest_defender_distance",
            reception.nearest_defender_distance,
            unit="units",
            pass_index=reception.pass_index,
        )
        for reception in receptions
    ]


def _reception_space_insights(
    receptions: list[ReceptionEvaluation],
) -> tuple[list[TacticalInsight], list[ReceptionEvaluation], bool]:
    measured_receptions = [
        reception
        for reception in receptions
        if _is_measured_reception(reception)
    ]
    if len(measured_receptions) != len(receptions):
        return (
            [_measurement_coverage_insight(receptions, measured_receptions)],
            [],
            False,
        )
    if len(receptions) < 2:
        return [], [], True

    distances = [
        reception.nearest_defender_distance
        for reception in receptions
    ]
    greatest_distance = max(distances)
    least_distance = min(distances)
    greatest_receptions = [
        reception
        for reception in receptions
        if reception.nearest_defender_distance == greatest_distance
    ]
    least_receptions = [
        reception
        for reception in receptions
        if reception.nearest_defender_distance == least_distance
    ]
    evidence = _space_measurements_evidence(receptions)

    if greatest_distance == least_distance:
        return (
            [
                TacticalInsight(
                    category="reception_safety",
                    type="tied_geometric_space",
                    title="Reception measurements are tied",
                    description=(
                        "All measured receptions share the same nearest-"
                        "defender distance; none has relatively more or less "
                        "geometric space."
                    ),
                    evidence=evidence,
                )
            ],
            least_receptions,
            True,
        )

    greatest_pass_indexes = ", ".join(
        str(reception.pass_index) for reception in greatest_receptions
    )
    least_pass_indexes = ", ".join(
        str(reception.pass_index) for reception in least_receptions
    )
    insights = [
        TacticalInsight(
            category="reception_safety",
            type="greatest_measured_geometric_space",
            title="Greatest measured geometric space",
            description=(
                f"Pass index {greatest_pass_indexes} has the greatest "
                "nearest-defender distance within this scenario. This is a "
                "static geometric comparison, not a safety or pressure "
                "prediction."
            ),
            evidence=evidence,
        ),
        TacticalInsight(
            category="reception_safety",
            type="least_measured_geometric_space",
            title="Least measured geometric space",
            description=(
                f"Pass index {least_pass_indexes} has the least "
                "nearest-defender distance within this scenario. This is a "
                "static geometric comparison, not a safety or pressure "
                "prediction."
            ),
            evidence=evidence,
        ),
    ]
    return insights, least_receptions, True


def generate_scenario_insights(
    evaluation: ScenarioEvaluationResponse,
) -> list[TacticalInsight]:
    if not evaluation.receptions:
        raise ValueError("An evaluation must contain at least one reception.")

    insights: list[TacticalInsight] = []
    progression = evaluation.progression

    if progression.net_progression > 0:
        progression_type = "positive_net_progression"
        progression_title = "Positive net progression"
        progression_description = (
            f"This scenario has {_format_units(progression.net_progression)} "
            "net progression."
        )
    elif progression.net_progression < 0:
        progression_type = "negative_net_progression"
        progression_title = "Negative net progression"
        progression_description = (
            f"This scenario has {_format_units(progression.net_progression)} "
            "net progression."
        )
    else:
        progression_type = "zero_net_progression"
        progression_title = "Zero net progression"
        progression_description = (
            "Net progression is exactly zero."
        )

    insights.append(
        TacticalInsight(
            category="progression",
            type=progression_type,
            title=progression_title,
            description=progression_description,
            evidence=[
                _evidence(
                    "net_progression",
                    progression.net_progression,
                    unit="units",
                ),
                _evidence(
                    "total_forward_movement",
                    progression.total_forward_movement,
                    unit="units",
                ),
                _evidence(
                    "total_backward_movement",
                    progression.total_backward_movement,
                    unit="units",
                ),
            ],
        )
    )

    if (
        progression.total_forward_movement > 0
        and progression.total_backward_movement > 0
    ):
        insights.append(
            TacticalInsight(
                category="progression",
                type="mixed_forward_backward_movement",
                title="Movement in both directions",
                description=(
                    "The sequence contains both forward and backward "
                    "movement."
                ),
                evidence=[
                    _evidence(
                        "total_forward_movement",
                        progression.total_forward_movement,
                        unit="units",
                    ),
                    _evidence(
                        "total_backward_movement",
                        progression.total_backward_movement,
                        unit="units",
                    ),
                ],
            )
        )

    receptions = evaluation.receptions
    safety_insights, least_space_receptions, has_complete_space_measurements = (
        _reception_space_insights(receptions)
    )
    insights.extend(safety_insights)

    limited_receptions: list[ReceptionEvaluation] = []
    for reception in receptions:
        usable_option_count = len(reception.usable_passing_options)
        available_teammate_count = len(reception.available_teammates)
        evidence = [
            _evidence(
                "available_teammate_count",
                available_teammate_count,
                unit="players",
                pass_index=reception.pass_index,
            ),
            _evidence(
                "usable_passing_option_count",
                usable_option_count,
                unit="options",
                pass_index=reception.pass_index,
            ),
        ]

        if usable_option_count == 0:
            insights.append(
                TacticalInsight(
                    category="continuation",
                    type="no_usable_geometric_continuation",
                    title=(
                        "No usable geometric continuation at pass index "
                        f"{reception.pass_index}"
                    ),
                    description=(
                        "No usable geometric continuation option was "
                        "identified. This does not establish that every "
                        "teammate's lane is blocked."
                    ),
                    evidence=evidence,
                )
            )
        elif usable_option_count == 1:
            limited_receptions.append(reception)
            insights.append(
                TacticalInsight(
                    category="continuation",
                    type="limited_geometric_continuation",
                    title=(
                        "Limited geometric continuation at pass index "
                        f"{reception.pass_index}"
                    ),
                    description=(
                        "One usable geometric continuation option was "
                        "identified; this does not predict pass success."
                    ),
                    evidence=evidence,
                )
            )
        else:
            insights.append(
                TacticalInsight(
                    category="continuation",
                    type="multiple_geometric_continuation_options",
                    title=(
                        "Multiple geometric continuation options at pass "
                        f"index {reception.pass_index}"
                    ),
                    description=(
                        f"{usable_option_count} usable geometric "
                        "continuation options were identified; this does "
                        "not predict pass success."
                    ),
                    evidence=evidence,
                )
            )

    if progression.net_progression > 0 and limited_receptions:
        evidence = [
            _evidence(
                "net_progression",
                progression.net_progression,
                unit="units",
            )
        ]
        for reception in limited_receptions:
            evidence.extend(
                [
                    _evidence(
                        "available_teammate_count",
                        len(reception.available_teammates),
                        unit="players",
                        pass_index=reception.pass_index,
                    ),
                    _evidence(
                        "usable_passing_option_count",
                        len(reception.usable_passing_options),
                        unit="options",
                        pass_index=reception.pass_index,
                    ),
                ]
            )
        pass_indexes = ", ".join(
            str(reception.pass_index) for reception in limited_receptions
        )
        insights.append(
            TacticalInsight(
                category="trade_off",
                type="positive_progression_with_limited_continuation",
                title="Positive progression with limited continuation",
                description=(
                    "Positive net progression co-occurs with exactly one "
                    "usable geometric continuation option at pass index "
                    f"{pass_indexes}."
                ),
                evidence=evidence,
            )
        )

    forward_at_least_space = [
        reception
        for reception in least_space_receptions
        if reception.forward_movement > 0
    ]
    if (
        has_complete_space_measurements
        and len(receptions) > 1
        and forward_at_least_space
    ):
        evidence = []
        for reception in forward_at_least_space:
            evidence.extend(
                [
                    _evidence(
                        "forward_movement",
                        reception.forward_movement,
                        unit="units",
                        pass_index=reception.pass_index,
                    ),
                    _evidence(
                        "nearest_defender_distance",
                        reception.nearest_defender_distance,
                        unit="units",
                        pass_index=reception.pass_index,
                    ),
                ]
            )
        pass_indexes = ", ".join(
            str(reception.pass_index) for reception in forward_at_least_space
        )
        insights.append(
            TacticalInsight(
                category="trade_off",
                type="forward_progression_at_least_measured_space",
                title="Forward movement at the least-space reception",
                description=(
                    "Forward movement occurred at pass index "
                    f"{pass_indexes}, which has the least measured geometric "
                    "space within this scenario. This is a relative static "
                    "measurement, not a pressure prediction."
                ),
                evidence=evidence,
            )
        )

    return insights


def generate_batch_scenario_insights(
    request: ScenarioInsightsRequest,
) -> ScenarioInsightsResponse:
    return ScenarioInsightsResponse(
        scenarios=[
            ScenarioInsightGroup(
                scenario_index=item.scenario_index,
                insights=generate_scenario_insights(item.evaluation),
            )
            for item in request.evaluations
        ]
    )
