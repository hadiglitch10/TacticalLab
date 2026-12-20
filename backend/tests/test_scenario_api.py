import unittest

from backend.main import app
from backend.analysis.schemas import ScenarioRequest, ScenarioResponse


def make_request(ball_position, players):
    return ScenarioRequest.model_validate(
        {"ball_position": ball_position, "players": players}
    )


class ScenarioApiTests(unittest.TestCase):
    def test_scenario_route_is_in_openapi(self):
        operation = app.openapi()["paths"]["/analyze/scenarios"]["post"]

        self.assertEqual(
            operation["requestBody"]["content"]["application/json"]["schema"]["$ref"],
            "#/components/schemas/ScenarioRequest",
        )
        self.assertEqual(
            operation["responses"]["200"]["content"]["application/json"]["schema"][
                "$ref"
            ],
            "#/components/schemas/ScenarioResponse",
        )
        self.assertIn(
            "truncated",
            app.openapi()["components"]["schemas"]["ScenarioResponse"]["properties"],
        )

    def test_endpoint_returns_scenario_response(self):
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
            if getattr(route, "path", None) == "/analyze/scenarios"
        )

        response = endpoint(request)

        self.assertIsInstance(response, ScenarioResponse)
        self.assertEqual(response.scenarios[0].player_sequence, [1, 2])
        self.assertEqual(response.scenarios[0].passes[0].receiver_number, 2)
        self.assertFalse(response.truncated)

    def test_scenario_request_uses_existing_input_validation(self):
        with self.assertRaises(ValueError):
            make_request(
                {"x": 0, "y": 0},
                [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 1, "team": "build-up", "x": 20, "y": 0},
                ],
            )


if __name__ == "__main__":
    unittest.main()
