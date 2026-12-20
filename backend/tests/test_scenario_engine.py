import unittest
from unittest.mock import patch

from backend.analysis.scenario_engine import generate_scenarios
from backend.analysis.schemas import ScenarioRequest


def make_request(ball_position, players):
    return ScenarioRequest.model_validate(
        {"ball_position": ball_position, "players": players}
    )


class ScenarioEngineTests(unittest.TestCase):
    def test_includes_existing_lane_and_blocker_analysis(self):
        result = generate_scenarios(
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 100, "y": 0},
                    {"number": 5, "team": "high-press", "x": 50, "y": 8},
                ],
            )
        )

        self.assertEqual(len(result.scenarios), 1)
        self.assertFalse(result.truncated)
        scenario_pass = result.scenarios[0].passes[0]
        self.assertEqual(scenario_pass.passer_number, 1)
        self.assertEqual(scenario_pass.receiver_number, 2)
        self.assertEqual(scenario_pass.lane_status, "Potentially Blocked")
        self.assertEqual(scenario_pass.blocker_number, 5)
        self.assertEqual(scenario_pass.blocker_distance, 8)

    def test_generates_deterministic_sequences_without_repeats_up_to_depth_three(self):
        request = make_request(
            {"x": 0, "y": 0},
            [
                {"number": 1, "team": "build-up", "x": 0, "y": 0},
                {"number": 2, "team": "build-up", "x": 30, "y": 0},
                {"number": 3, "team": "build-up", "x": 60, "y": 0},
                {"number": 4, "team": "build-up", "x": 90, "y": 0},
                {"number": 5, "team": "build-up", "x": 120, "y": 0},
            ],
        )

        result = generate_scenarios(request)

        self.assertGreater(len(result.scenarios), 1)
        self.assertFalse(result.truncated)
        self.assertEqual(result, generate_scenarios(request))
        for scenario in result.scenarios:
            self.assertLessEqual(len(scenario.passes), 3)
            self.assertEqual(len(scenario.player_sequence), len(scenario.passes) + 1)
            self.assertEqual(
                len(scenario.player_sequence),
                len(set(scenario.player_sequence)),
            )
        self.assertTrue(
            any(len(scenario.passes) == 3 for scenario in result.scenarios)
        )

    def test_uses_selected_receiver_as_passer_when_positions_overlap(self):
        result = generate_scenarios(
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 20, "y": 0},
                    {"number": 2, "team": "build-up", "x": 20, "y": 0},
                    {"number": 3, "team": "build-up", "x": 40, "y": 0},
                    {"number": 4, "team": "build-up", "x": 0, "y": 0},
                ],
            )
        )

        scenario = next(
            scenario
            for scenario in result.scenarios
            if scenario.player_sequence == [4, 2, 3]
        )
        self.assertEqual(
            [scenario_pass.passer_number for scenario_pass in scenario.passes],
            [4, 2],
        )

    def test_excludes_coincident_receiver_even_with_defender_at_same_position(self):
        result = generate_scenarios(
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 0, "y": 0},
                    {"number": 9, "team": "high-press", "x": 0, "y": 0},
                ],
            )
        )

        self.assertEqual(result.scenarios, [])
        self.assertFalse(result.truncated)

    def test_excludes_effectively_zero_player_distances(self):
        result = generate_scenarios(
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {
                        "number": 2,
                        "team": "build-up",
                        "x": 0.5e-6,
                        "y": 0,
                    },
                    {
                        "number": 3,
                        "team": "build-up",
                        "x": 2e-6,
                        "y": 0,
                    },
                    {"number": 4, "team": "build-up", "x": 10, "y": 0},
                ],
            )
        )

        first_receivers = {
            scenario.player_sequence[1]
            for scenario in result.scenarios
            if len(scenario.player_sequence) > 1
            and scenario.player_sequence[0] == 1
        }
        self.assertNotIn(2, first_receivers)
        self.assertIn(3, first_receivers)

    def test_excludes_overlapping_passer_and_receiver_when_ball_is_elsewhere(self):
        result = generate_scenarios(
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 10, "y": 0},
                    {"number": 2, "team": "build-up", "x": 10, "y": 0},
                    {"number": 3, "team": "build-up", "x": 30, "y": 0},
                ],
            )
        )

        first_receivers = {
            scenario.player_sequence[1]
            for scenario in result.scenarios
            if len(scenario.player_sequence) > 1
            and scenario.player_sequence[0] == 1
        }
        self.assertNotIn(2, first_receivers)
        self.assertIn(3, first_receivers)

    def test_reports_not_truncated_when_exactly_at_limit(self):
        request = make_request(
            {"x": 0, "y": 0},
            [
                {"number": 1, "team": "build-up", "x": 0, "y": 0},
                {"number": 2, "team": "build-up", "x": 20, "y": 0},
                {"number": 3, "team": "build-up", "x": 40, "y": 0},
                {"number": 4, "team": "build-up", "x": 60, "y": 0},
            ],
        )

        with patch("backend.analysis.scenario_engine.MAX_SCENARIOS", 15):
            result = generate_scenarios(request)

        self.assertEqual(len(result.scenarios), 15)
        self.assertFalse(result.truncated)

    def test_stops_at_max_scenarios_and_marks_truncated_when_more_exist(self):
        request = make_request(
            {"x": 0, "y": 0},
            [
                {
                    "number": number,
                    "team": "build-up",
                    "x": number * 10,
                    "y": 0,
                }
                for number in range(1, 12)
            ],
        )

        result = generate_scenarios(request)

        self.assertEqual(len(result.scenarios), 200)
        self.assertTrue(result.truncated)

    def test_returns_no_scenarios_without_build_up_players(self):
        result = generate_scenarios(
            make_request(
                {"x": 0, "y": 0},
                [{"number": 1, "team": "high-press", "x": 50, "y": 0}],
            )
        )

        self.assertEqual(result.scenarios, [])
        self.assertFalse(result.truncated)


if __name__ == "__main__":
    unittest.main()
