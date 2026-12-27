import unittest

from backend.analysis.schemas import ScenarioEvaluationRequest, ScenarioEvaluationResponse
from backend.main import app


class ScenarioEvaluationApiTests(unittest.TestCase):
    def test_evaluation_route_is_in_openapi(self):
        operation = app.openapi()["paths"]["/analyze/scenarios/evaluate"]["post"]

        self.assertEqual(
            operation["requestBody"]["content"]["application/json"]["schema"]["$ref"],
            "#/components/schemas/ScenarioEvaluationRequest",
        )
        self.assertEqual(
            operation["responses"]["200"]["content"]["application/json"]["schema"][
                "$ref"
            ],
            "#/components/schemas/ScenarioEvaluationResponse",
        )

    def test_endpoint_evaluates_scenario_without_changing_generation_contract(self):
        request = ScenarioEvaluationRequest.model_validate(
            {
                "scenario": {
                    "player_sequence": [1, 2],
                    "passes": [
                        {
                            "passer_number": 1,
                            "receiver_number": 2,
                            "receiver_distance": 40,
                            "lane_status": "Open Lane",
                        }
                    ],
                },
                "ball_position": {"x": 0, "y": 0},
                "players": [
                    {"number": 1, "team": "build-up", "x": 0, "y": 0},
                    {"number": 2, "team": "build-up", "x": 40, "y": 0},
                    {"number": 7, "team": "high-press", "x": 20, "y": 30},
                ],
                "attack_direction": "left-to-right",
            }
        )
        endpoint = next(
            route.endpoint
            for route in app.routes
            if getattr(route, "path", None) == "/analyze/scenarios/evaluate"
        )

        response = endpoint(request)

        self.assertIsInstance(response, ScenarioEvaluationResponse)
        self.assertEqual(response.progression.net_progression, 40)
        self.assertEqual(response.receptions[0].receiver_number, 2)
        self.assertIn(
            "/analyze/scenarios",
            app.openapi()["paths"],
        )
        self.assertEqual(
            app.openapi()["paths"]["/analyze/scenarios"]["post"]["responses"]["200"][
                "content"
            ]["application/json"]["schema"]["$ref"],
            "#/components/schemas/ScenarioResponse",
        )


if __name__ == "__main__":
    unittest.main()
