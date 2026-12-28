import unittest

from pydantic import ValidationError

from backend.analysis.insight_schemas import (
    ScenarioInsightEvaluation,
    ScenarioInsightsRequest,
)
from backend.analysis.insights_engine import (
    generate_batch_scenario_insights,
    generate_scenario_insights,
)
from backend.analysis.schemas import (
    PassingOptionResponse,
    ProgressionEvaluation,
    ReceptionEvaluation,
    ScenarioEvaluationResponse,
)


def make_reception(
    pass_index,
    *,
    forward=0,
    backward=0,
    defender_count=0,
    nearest_distance=None,
    available_teammates=None,
    usable_options=None,
):
    return ReceptionEvaluation(
        pass_index=pass_index,
        passer_number=pass_index,
        receiver_number=pass_index + 1,
        receiver_position={"x": pass_index * 10, "y": 0},
        progression=forward - backward,
        forward_movement=forward,
        backward_movement=backward,
        defender_count=defender_count,
        nearest_defender_distance=nearest_distance,
        average_defender_distance=None,
        available_teammates=available_teammates or [],
        passing_options=[
            PassingOptionResponse(
                receiver_number=number,
                receiver_distance=1,
                lane_status="Open Lane",
            )
            for number in usable_options or []
        ],
        usable_passing_options=usable_options or [],
    )


def make_evaluation(
    receptions=None,
    *,
    net=0,
    forward=0,
    backward=0,
):
    if receptions is None:
        receptions = [
            make_reception(1, forward=forward, backward=backward)
        ]
    return ScenarioEvaluationResponse(
        progression=ProgressionEvaluation(
            net_progression=net,
            total_forward_movement=forward,
            total_backward_movement=backward,
        ),
        receptions=receptions,
        measurement_limitations=[],
    )


def insights_of_type(insights, insight_type):
    return [item for item in insights if item.type == insight_type]


class ScenarioInsightsEngineTests(unittest.TestCase):
    def test_classifies_positive_negative_and_exact_zero_progression(self):
        cases = (
            (3, "positive_net_progression"),
            (1e-10, "positive_net_progression"),
            (-3, "negative_net_progression"),
            (-1e-10, "negative_net_progression"),
            (0, "zero_net_progression"),
        )
        for net, expected_type in cases:
            with self.subTest(net=net):
                insights = generate_scenario_insights(
                    make_evaluation(net=net, forward=max(net, 0), backward=max(-net, 0))
                )
                progression = insights_of_type(insights, expected_type)
                self.assertEqual(len(progression), 1)
                self.assertTrue(progression[0].evidence)
                if net == 1e-10:
                    self.assertIn("1e-10 units", progression[0].description)

    def test_reports_mixed_forward_and_backward_movement_with_zero_net(self):
        insights = generate_scenario_insights(
            make_evaluation(
                [
                    make_reception(1, forward=15),
                    make_reception(2, backward=15),
                ],
                net=0,
                forward=15,
                backward=15,
            )
        )

        self.assertEqual(
            len(insights_of_type(insights, "zero_net_progression")),
            1,
        )
        mixed = insights_of_type(insights, "mixed_forward_backward_movement")
        self.assertEqual(len(mixed), 1)
        self.assertEqual(
            {item.metric for item in mixed[0].evidence},
            {"total_forward_movement", "total_backward_movement"},
        )

    def test_no_defenders_produces_insufficient_measurement_evidence(self):
        insights = generate_scenario_insights(make_evaluation())
        safety = insights_of_type(insights, "insufficient_measurement_data")

        self.assertEqual(len(safety), 1)
        evidence = safety[0].evidence
        self.assertIn(
            ("measurement_coverage", "0 of 1 receptions", None),
            [(item.metric, item.value, item.pass_index) for item in evidence],
        )
        self.assertIn(
            ("nearest_defender_distance", None, 1),
            [(item.metric, item.value, item.pass_index) for item in evidence],
        )
        self.assertIn(
            ("defender_count", 0, 1),
            [(item.metric, item.value, item.pass_index) for item in evidence],
        )

    def test_non_finite_nearest_defender_measurement_is_rejected(self):
        with self.assertRaises(ValidationError):
            make_reception(
                1,
                defender_count=1,
                nearest_distance=float("inf"),
            )
        with self.assertRaises(ValidationError):
            make_reception(
                1,
                defender_count=1,
                nearest_distance=float("nan"),
            )

    def test_partial_coverage_reports_missing_passes_and_omits_extrema(self):
        evaluation = make_evaluation(
            [
                make_reception(
                    1,
                    forward=5,
                    defender_count=2,
                    nearest_distance=40,
                ),
                make_reception(
                    2,
                    defender_count=0,
                    nearest_distance=None,
                ),
                make_reception(
                    3,
                    defender_count=1,
                    nearest_distance=15,
                ),
            ],
            net=5,
            forward=5,
        )

        insights = generate_scenario_insights(evaluation)
        safety = insights_of_type(insights, "insufficient_measurement_data")

        self.assertEqual(len(safety), 1)
        self.assertIn(
            ("measurement_coverage", "2 of 3 receptions", None),
            [(item.metric, item.value, item.pass_index) for item in safety[0].evidence],
        )
        missing_indexes = {
            item.pass_index
            for item in safety[0].evidence
            if item.metric == "nearest_defender_distance" and item.value is None
        }
        self.assertEqual(missing_indexes, {2})
        self.assertFalse(
            insights_of_type(insights, "greatest_measured_geometric_space")
        )
        self.assertFalse(
            insights_of_type(insights, "least_measured_geometric_space")
        )
        self.assertFalse(
            insights_of_type(
                insights,
                "forward_progression_at_least_measured_space",
            )
        )

    def test_complete_coverage_identifies_greatest_and_least_with_evidence(self):
        insights = generate_scenario_insights(
            make_evaluation(
                [
                    make_reception(
                        1,
                        forward=10,
                        defender_count=2,
                        nearest_distance=40,
                    ),
                    make_reception(
                        2,
                        forward=5,
                        defender_count=1,
                        nearest_distance=15,
                    ),
                ],
                net=15,
                forward=15,
            )
        )

        greatest = insights_of_type(
            insights,
            "greatest_measured_geometric_space",
        )
        least = insights_of_type(insights, "least_measured_geometric_space")
        self.assertEqual(len(greatest), 1)
        self.assertEqual(len(least), 1)
        for insight in (greatest[0], least[0]):
            self.assertEqual(
                {
                    (item.pass_index, item.value)
                    for item in insight.evidence
                    if item.metric == "nearest_defender_distance"
                },
                {(1, 40), (2, 15)},
            )

    def test_one_reception_does_not_produce_relative_space_extrema(self):
        insights = generate_scenario_insights(
            make_evaluation(
                [
                    make_reception(
                        1,
                        defender_count=1,
                        nearest_distance=25,
                    )
                ]
            )
        )

        self.assertFalse(
            insights_of_type(insights, "greatest_measured_geometric_space")
        )
        self.assertFalse(
            insights_of_type(insights, "least_measured_geometric_space")
        )
        self.assertFalse(insights_of_type(insights, "tied_geometric_space"))

    def test_equal_distances_produce_one_tie_insight(self):
        insights = generate_scenario_insights(
            make_evaluation(
                [
                    make_reception(1, defender_count=1, nearest_distance=20),
                    make_reception(2, defender_count=2, nearest_distance=20),
                ]
            )
        )

        self.assertEqual(len(insights_of_type(insights, "tied_geometric_space")), 1)
        self.assertFalse(
            insights_of_type(insights, "greatest_measured_geometric_space")
        )
        self.assertFalse(
            insights_of_type(insights, "least_measured_geometric_space")
        )

    def test_continuation_categories_are_per_reception_and_evidence_based(self):
        insights = generate_scenario_insights(
            make_evaluation(
                [
                    make_reception(
                        1,
                        available_teammates=[5],
                        usable_options=[],
                    ),
                    make_reception(
                        2,
                        available_teammates=[5, 6],
                        usable_options=[5],
                    ),
                    make_reception(
                        3,
                        available_teammates=[5, 6, 7],
                        usable_options=[5, 6],
                    ),
                ]
            )
        )

        expected = (
            ("no_usable_geometric_continuation", 1, 0),
            ("limited_geometric_continuation", 2, 1),
            ("multiple_geometric_continuation_options", 3, 2),
        )
        for insight_type, pass_index, usable_count in expected:
            with self.subTest(insight_type=insight_type):
                matches = insights_of_type(insights, insight_type)
                self.assertEqual(len(matches), 1)
                option_evidence = next(
                    item
                    for item in matches[0].evidence
                    if item.metric == "usable_passing_option_count"
                )
                self.assertEqual(option_evidence.pass_index, pass_index)
                self.assertEqual(option_evidence.value, usable_count)

        no_options = insights_of_type(
            insights,
            "no_usable_geometric_continuation",
        )[0]
        self.assertIn("does not establish", no_options.description)

    def test_positive_progression_tradeoff_requires_exactly_one_usable_option(self):
        insights = generate_scenario_insights(
            make_evaluation(
                [
                    make_reception(
                        1,
                        forward=10,
                        available_teammates=[5, 6],
                        usable_options=[5],
                    ),
                    make_reception(
                        2,
                        available_teammates=[7],
                        usable_options=[],
                    ),
                ],
                net=10,
                forward=10,
            )
        )

        tradeoffs = insights_of_type(
            insights,
            "positive_progression_with_limited_continuation",
        )
        self.assertEqual(len(tradeoffs), 1)
        limited_indexes = {
            item.pass_index
            for item in tradeoffs[0].evidence
            if item.metric == "usable_passing_option_count"
        }
        self.assertEqual(limited_indexes, {1})

    def test_forward_movement_at_least_space_reception_requires_full_coverage(self):
        insights = generate_scenario_insights(
            make_evaluation(
                [
                    make_reception(
                        1,
                        forward=50,
                        defender_count=2,
                        nearest_distance=40,
                    ),
                    make_reception(
                        2,
                        forward=20,
                        defender_count=1,
                        nearest_distance=15,
                    ),
                ],
                net=70,
                forward=70,
            )
        )

        tradeoffs = insights_of_type(
            insights,
            "forward_progression_at_least_measured_space",
        )
        self.assertEqual(len(tradeoffs), 1)
        self.assertEqual(
            {
                item.pass_index
                for item in tradeoffs[0].evidence
                if item.metric == "forward_movement"
            },
            {2},
        )

    def test_batch_preserves_indexes_and_never_compares_scenarios(self):
        request = ScenarioInsightsRequest(
            evaluations=[
                ScenarioInsightEvaluation(
                    scenario_index=9,
                    evaluation=make_evaluation(
                        [
                            make_reception(
                                1,
                                forward=10,
                                defender_count=1,
                                nearest_distance=40,
                            ),
                            make_reception(
                                2,
                                defender_count=1,
                                nearest_distance=30,
                            ),
                        ],
                        net=10,
                        forward=10,
                    ),
                ),
                ScenarioInsightEvaluation(
                    scenario_index=2,
                    evaluation=make_evaluation(
                        [
                            make_reception(
                                1,
                                backward=10,
                                defender_count=1,
                                nearest_distance=10,
                            ),
                            make_reception(
                                2,
                                defender_count=1,
                                nearest_distance=5,
                            ),
                        ],
                        net=-10,
                        backward=10,
                    ),
                ),
            ]
        )

        response = generate_batch_scenario_insights(request)

        self.assertEqual(
            [group.scenario_index for group in response.scenarios],
            [9, 2],
        )
        self.assertEqual(
            {
                item.type
                for item in response.scenarios[0].insights
                if item.category == "reception_safety"
            },
            {
                "greatest_measured_geometric_space",
                "least_measured_geometric_space",
            },
        )
        self.assertEqual(
            {
                item.type
                for item in response.scenarios[1].insights
                if item.category == "reception_safety"
            },
            {
                "greatest_measured_geometric_space",
                "least_measured_geometric_space",
            },
        )
        self.assertIn(
            "positive_net_progression",
            {item.type for item in response.scenarios[0].insights},
        )
        self.assertIn(
            "negative_net_progression",
            {item.type for item in response.scenarios[1].insights},
        )

    def test_request_rejects_duplicate_indexes_and_empty_receptions(self):
        evaluation = make_evaluation()
        with self.assertRaises(ValidationError):
            ScenarioInsightsRequest(
                evaluations=[
                    ScenarioInsightEvaluation(
                        scenario_index=3,
                        evaluation=evaluation,
                    ),
                    ScenarioInsightEvaluation(
                        scenario_index=3,
                        evaluation=evaluation,
                    ),
                ]
            )

        with self.assertRaises(ValidationError):
            ScenarioInsightEvaluation(
                scenario_index=0,
                evaluation=make_evaluation(receptions=[]),
            )

        with self.assertRaises(ValidationError):
            ScenarioInsightEvaluation(
                scenario_index=-1,
                evaluation=evaluation,
            )

    def test_reception_with_defenders_and_null_distance_is_unmeasured(self):
        insights = generate_scenario_insights(
            make_evaluation(
                [
                    make_reception(
                        1,
                        defender_count=1,
                        nearest_distance=None,
                    )
                ]
            )
        )

        coverage = insights_of_type(insights, "insufficient_measurement_data")
        self.assertEqual(len(coverage), 1)
        self.assertIn("pass index 1", coverage[0].description)

    def test_zero_nearest_defender_distance_is_a_valid_measurement(self):
        insights = generate_scenario_insights(
            make_evaluation(
                [
                    make_reception(
                        1,
                        defender_count=1,
                        nearest_distance=0,
                    ),
                    make_reception(
                        2,
                        defender_count=1,
                        nearest_distance=5,
                    ),
                ]
            )
        )

        self.assertFalse(
            insights_of_type(insights, "insufficient_measurement_data")
        )
        least_space = insights_of_type(
            insights,
            "least_measured_geometric_space",
        )
        self.assertEqual(len(least_space), 1)
        self.assertIn(
            (1, 0),
            {
                (item.pass_index, item.value)
                for item in least_space[0].evidence
                if item.metric == "nearest_defender_distance"
            },
        )

    def test_valid_evaluation_preserves_existing_insight_types(self):
        insights = generate_scenario_insights(
            make_evaluation(net=10, forward=10)
        )

        self.assertEqual(
            {item.type for item in insights},
            {
                "positive_net_progression",
                "insufficient_measurement_data",
                "no_usable_geometric_continuation",
            },
        )

    def test_evaluation_rejects_contradictory_progression_totals(self):
        evaluation = make_evaluation(net=10, forward=10).model_dump()
        evaluation["progression"]["total_forward_movement"] = 9

        with self.assertRaises(ValidationError):
            ScenarioEvaluationResponse.model_validate(evaluation)

    def test_evaluation_preserves_ordered_float_aggregation_semantics(self):
        evaluation = make_evaluation(
            [
                make_reception(1, forward=1e16),
                make_reception(2, backward=1e16),
                make_reception(3, forward=1),
            ],
            net=1,
            forward=1e16,
            backward=1e16,
        )

        self.assertEqual(evaluation.progression.net_progression, 1)
        self.assertEqual(
            evaluation.progression.total_forward_movement
            - evaluation.progression.total_backward_movement,
            0,
        )

    def test_evaluation_rejects_reception_progression_mismatch(self):
        evaluation = make_evaluation(net=10, forward=10).model_dump()
        evaluation["receptions"][0]["progression"] = 9
        evaluation["receptions"][0]["forward_movement"] = 9

        with self.assertRaises(ValidationError):
            ScenarioEvaluationResponse.model_validate(evaluation)

    def test_evaluation_rejects_reception_movement_inconsistent_with_progression(self):
        evaluation = make_evaluation(net=10, forward=10).model_dump()
        evaluation["receptions"][0]["forward_movement"] = 9

        with self.assertRaises(ValidationError):
            ScenarioEvaluationResponse.model_validate(evaluation)

    def test_evaluation_rejects_duplicate_and_out_of_order_pass_indexes(self):
        duplicate_indexes = make_evaluation(
            [make_reception(1), make_reception(2)]
        ).model_dump()
        duplicate_indexes["receptions"][1]["pass_index"] = 1
        with self.assertRaises(ValidationError):
            ScenarioEvaluationResponse.model_validate(duplicate_indexes)

        out_of_order_indexes = make_evaluation(
            [make_reception(1), make_reception(2)]
        ).model_dump()
        out_of_order_indexes["receptions"][0]["pass_index"] = 2
        out_of_order_indexes["receptions"][1]["pass_index"] = 1
        with self.assertRaises(ValidationError):
            ScenarioEvaluationResponse.model_validate(out_of_order_indexes)

    def test_reception_rejects_usable_ids_missing_from_passing_options(self):
        reception = make_reception(
            1,
            available_teammates=[5],
            usable_options=[5],
        ).model_dump()
        reception["passing_options"] = []

        with self.assertRaises(ValidationError):
            ReceptionEvaluation.model_validate(reception)

    def test_reception_rejects_usable_ids_missing_from_available_teammates(self):
        reception = make_reception(
            1,
            available_teammates=[5],
            usable_options=[5],
        ).model_dump()
        reception["available_teammates"] = []

        with self.assertRaises(ValidationError):
            ReceptionEvaluation.model_validate(reception)

    def test_reception_rejects_duplicate_continuation_ids(self):
        reception = make_reception(
            1,
            available_teammates=[5],
            usable_options=[],
        ).model_dump()
        reception["available_teammates"] = [5, 5]
        with self.assertRaises(ValidationError):
            ReceptionEvaluation.model_validate(reception)

        reception = make_reception(
            1,
            available_teammates=[5],
            usable_options=[5],
        ).model_dump()
        reception["usable_passing_options"] = [5, 5]
        with self.assertRaises(ValidationError):
            ReceptionEvaluation.model_validate(reception)

        reception["usable_passing_options"] = [5]
        reception["passing_options"] *= 2
        with self.assertRaises(ValidationError):
            ReceptionEvaluation.model_validate(reception)


if __name__ == "__main__":
    unittest.main()
