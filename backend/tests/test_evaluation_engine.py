import unittest

from backend.analysis.evaluation_engine import evaluate_scenario
from backend.analysis.schemas import (
    ScenarioEvaluationRequest,
    ScenarioEvaluationResponse,
)


def make_request(
    sequence,
    players,
    *,
    attack_direction="left-to-right",
    ball_position=None,
    passes=None,
):
    if ball_position is None:
        ball_position = {"x": 0, "y": 0}
    if passes is None:
        passes = [
            {
                "passer_number": passer_number,
                "receiver_number": receiver_number,
                "receiver_distance": 1,
                "lane_status": "Open Lane",
            }
            for passer_number, receiver_number in zip(sequence, sequence[1:])
        ]
    return ScenarioEvaluationRequest.model_validate(
        {
            "scenario": {
                "player_sequence": sequence,
                "passes": passes,
            },
            "ball_position": ball_position,
            "players": players,
            "attack_direction": attack_direction,
        }
    )


class ScenarioEvaluationEngineTests(unittest.TestCase):
    def test_progression_forward_backward_and_zero_movement(self):
        result = evaluate_scenario(
            make_request(
                [1, 2, 3, 4],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                    {"number": 3, "team": "build-up", "x": 5, "y": 0},
                    {"number": 4, "team": "build-up", "x": 5, "y": 0},
                ],
            )
        )

        self.assertEqual(
            result.progression.net_progression,
            5,
        )
        self.assertEqual(result.progression.total_forward_movement, 10)
        self.assertEqual(result.progression.total_backward_movement, 5)
        self.assertEqual(
            [reception.progression for reception in result.receptions],
            [10, -5, 0],
        )

    def test_attack_direction_reverses_progression_sign(self):
        result = evaluate_scenario(
            make_request(
                [1, 2],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                ],
                attack_direction="right-to-left",
            )
        )

        self.assertEqual(result.progression.net_progression, -10)
        self.assertEqual(result.progression.total_forward_movement, 0)
        self.assertEqual(result.progression.total_backward_movement, 10)

    def test_calculates_nearest_and_average_defender_distances(self):
        result = evaluate_scenario(
            make_request(
                [1, 2],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                    {"number": 5, "team": "high-press", "x": 13, "y": 0},
                    {"number": 6, "team": "high-press", "x": 10, "y": 4},
                ],
            )
        )

        reception = result.receptions[0]
        self.assertEqual(reception.defender_count, 2)
        self.assertEqual(reception.nearest_defender_distance, 3)
        self.assertEqual(reception.average_defender_distance, 3.5)

    def test_returns_null_safety_distances_without_defenders(self):
        result = evaluate_scenario(
            make_request(
                [1, 2],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                ],
            )
        )

        reception = result.receptions[0]
        self.assertEqual(reception.defender_count, 0)
        self.assertIsNone(reception.nearest_defender_distance)
        self.assertIsNone(reception.average_defender_distance)

    def test_returns_empty_continuation_when_no_unused_teammates_remain(self):
        result = evaluate_scenario(
            make_request(
                [1, 2],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                ],
            )
        )

        reception = result.receptions[0]
        self.assertEqual(reception.available_teammates, [])
        self.assertEqual(reception.passing_options, [])
        self.assertEqual(reception.usable_passing_options, [])

    def test_returns_lane_assessments_and_excludes_used_players(self):
        result = evaluate_scenario(
            make_request(
                [1, 2],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                    {"number": 3, "team": "build-up", "x": 100, "y": 0},
                    {"number": 4, "team": "build-up", "x": 0, "y": 100},
                    {"number": 9, "team": "high-press", "x": 50, "y": 0},
                ],
            )
        )

        reception = result.receptions[0]
        self.assertEqual(reception.available_teammates, [3, 4])
        self.assertEqual(
            [option.receiver_number for option in reception.passing_options],
            [3, 4],
        )
        self.assertEqual(
            [option.lane_status for option in reception.passing_options],
            ["Potentially Blocked", "Open Lane"],
        )
        self.assertEqual(reception.usable_passing_options, [4])

    def test_excludes_receiver_and_all_previously_used_players_each_reception(self):
        result = evaluate_scenario(
            make_request(
                [1, 2, 3],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 20, "y": 0},
                    {"number": 3, "team": "build-up", "x": 40, "y": 0},
                    {"number": 4, "team": "build-up", "x": 60, "y": 0},
                ],
            )
        )

        self.assertEqual(result.receptions[0].available_teammates, [3, 4])
        self.assertEqual(result.receptions[1].available_teammates, [4])

    def test_reports_all_receptions_and_json_safe_builtin_values(self):
        result = evaluate_scenario(
            make_request(
                [1, 2, 3],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                    {"number": 3, "team": "build-up", "x": 25, "y": 0},
                ],
            )
        )

        self.assertIsInstance(result, ScenarioEvaluationResponse)
        self.assertEqual(len(result.receptions), 2)
        self.assertEqual(
            result.model_dump(mode="json")["progression"]["net_progression"],
            25,
        )
        self.assertTrue(result.measurement_limitations)

    def test_zero_length_lane_is_not_reported_as_usable(self):
        result = evaluate_scenario(
            make_request(
                [1, 2],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                    {"number": 3, "team": "build-up", "x": 10, "y": 0},
                ],
            )
        )

        reception = result.receptions[0]
        self.assertEqual(reception.available_teammates, [3])
        self.assertEqual(reception.passing_options[0].lane_status, "Open Lane")
        self.assertEqual(reception.usable_passing_options, [])

    def test_continuation_uses_scenario_generation_zero_distance_epsilon(self):
        for distance, expected_usable in (
            (0.5e-6, False),
            (1e-6, False),
            (1.1e-6, True),
        ):
            with self.subTest(distance=distance):
                result = evaluate_scenario(
                    make_request(
                        [1, 2],
                        [
                            {"number": 1, "team": "build-up", "x": -10, "y": 0},
                            {"number": 2, "team": "build-up", "x": 0, "y": 0},
                            {
                                "number": 3,
                                "team": "build-up",
                                "x": distance,
                                "y": 0,
                            },
                        ],
                        ball_position={"x": -10, "y": 0},
                    )
                )

                usable_options = result.receptions[0].usable_passing_options
                self.assertEqual(usable_options == [3], expected_usable)

    def test_rejects_inconsistent_sequence_and_pass_details(self):
        with self.assertRaises(ValueError):
            make_request(
                [1, 2, 3],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                    {"number": 3, "team": "build-up", "x": 20, "y": 0},
                ],
                passes=[
                    {
                        "passer_number": 1,
                        "receiver_number": 3,
                        "receiver_distance": 1,
                        "lane_status": "Open Lane",
                    },
                    {
                        "passer_number": 3,
                        "receiver_number": 2,
                        "receiver_distance": 1,
                        "lane_status": "Open Lane",
                    },
                ],
            )

    def test_rejects_unknown_or_wrong_team_players_and_non_finite_values(self):
        players = [
            {"number": 1, "team": "build-up", "x": 0, "y": 0},
            {"number": 2, "team": "build-up", "x": 10, "y": 0},
        ]
        with self.assertRaises(ValueError):
            make_request([1, 7], players)
        with self.assertRaises(ValueError):
            make_request(
                [1, 7],
                [
                    *players,
                    {"number": 7, "team": "high-press", "x": 20, "y": 0},
                ],
            )

        with self.assertRaises(ValueError):
            make_request(
                [1, 2],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {
                        "number": 2,
                        "team": "build-up",
                        "x": float("inf"),
                        "y": 0,
                    },
                ],
            )

        invalid_payload = {
            "scenario": {
                "player_sequence": [1, 2],
                "passes": [
                    {
                        "passer_number": 1,
                        "receiver_number": 2,
                        "receiver_distance": float("nan"),
                        "lane_status": "Open Lane",
                    }
                ],
            },
            "ball_position": {"x": 0, "y": 0},
            "players": players,
            "attack_direction": "left-to-right",
        }
        with self.assertRaises(ValueError):
            ScenarioEvaluationRequest.model_validate(invalid_payload)

    def test_rejects_scenario_start_player_not_nearest_to_ball(self):
        with self.assertRaises(ValueError):
            make_request(
                [2, 1],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 20, "y": 0},
                ],
            )

    def test_rejects_blocker_reference_not_on_high_press_team(self):
        with self.assertRaises(ValueError):
            make_request(
                [1, 2],
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                    {"number": 5, "team": "high-press", "x": 5, "y": 5},
                ],
                passes=[
                    {
                        "passer_number": 1,
                        "receiver_number": 2,
                        "receiver_distance": 10,
                        "lane_status": "Potentially Blocked",
                        "blocker_number": 7,
                        "blocker_distance": 5,
                    }
                ],
            )


if __name__ == "__main__":
    unittest.main()
