import unittest

from backend.analysis.passing_engine import analyze_passing_options
from backend.analysis.schemas import PassingOptionsRequest
from backend.main import app


def make_request(ball_position, players):
    return PassingOptionsRequest.model_validate(
        {"ball_position": ball_position, "players": players}
    )


class PassingOptionsEngineTests(unittest.TestCase):
    def test_api_endpoint_returns_analysis_response(self):
        request = make_request(
            {"x": 0, "y": 0},
            [
                {"number": 1, "team": "build-up", "x": 0, "y": 0},
                {"number": 2, "team": "build-up", "x": 40, "y": 0},
            ],
        )
        endpoint = next(
            route.endpoint
            for route in app.routes
            if getattr(route, "path", None) == "/analyze/passing-options"
        )

        response = endpoint(request)

        self.assertEqual(response.passer.number, 1)
        self.assertEqual(response.passing_options[0].receiver_number, 2)

    def test_selects_nearest_build_up_player_as_passer(self):
        result = analyze_passing_options(
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 20, "y": 0},
                    {"number": 2, "team": "build-up", "x": 80, "y": 0},
                ],
            )
        )

        self.assertEqual(result.passer.number, 1)
        self.assertEqual(result.passer_distance, 20)
        self.assertEqual(
            [option.receiver_number for option in result.passing_options],
            [2],
        )

    def test_calculates_receiver_distance_and_open_lane(self):
        result = analyze_passing_options(
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 100, "y": 0},
                    {"number": 3, "team": "high-press", "x": 50, "y": 40},
                ],
            )
        )

        option = result.passing_options[0]
        self.assertEqual(option.receiver_distance, 100)
        self.assertEqual(option.lane_status, "Open Lane")
        self.assertIsNone(option.blocker_number)
        self.assertIsNone(option.blocker_distance)

    def test_identifies_nearest_potential_blocker(self):
        result = analyze_passing_options(
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 100, "y": 0},
                    {"number": 5, "team": "high-press", "x": 50, "y": 8},
                    {"number": 6, "team": "high-press", "x": 50, "y": 15},
                ],
            )
        )

        option = result.passing_options[0]
        self.assertEqual(option.lane_status, "Potentially Blocked")
        self.assertEqual(option.blocker_number, 5)
        self.assertEqual(option.blocker_distance, 8)

    def test_sorts_multiple_receivers_by_distance(self):
        result = analyze_passing_options(
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 80, "y": 0},
                    {"number": 3, "team": "build-up", "x": 30, "y": 0},
                ],
            )
        )

        self.assertEqual(
            [option.receiver_number for option in result.passing_options],
            [3, 2],
        )
        self.assertEqual(
            [option.receiver_distance for option in result.passing_options],
            [30, 80],
        )

    def test_handles_empty_build_up_team(self):
        result = analyze_passing_options(
            make_request(
                {"x": 0, "y": 0},
                [{"number": 1, "team": "high-press", "x": 50, "y": 0}],
            )
        )

        self.assertIsNone(result.passer)
        self.assertIsNone(result.passer_distance)
        self.assertEqual(result.passing_options, [])

    def test_rejects_invalid_player_input(self):
        with self.assertRaises(ValueError):
            make_request(
                {"x": 0, "y": 0},
                [{"number": 1, "team": "unknown", "x": 10, "y": 0}],
            )

    def test_rejects_duplicate_team_player_numbers(self):
        with self.assertRaises(ValueError):
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 1, "team": "build-up", "x": 10, "y": 0},
                ],
            )


if __name__ == "__main__":
    unittest.main()
