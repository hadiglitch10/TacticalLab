import unittest

from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.analysis.insight_schemas import (
    ScenarioInsightEvaluation,
    ScenarioInsightsRequest,
    ScenarioInsightsResponse,
)
from backend.analysis.schemas import (
    ProgressionEvaluation,
    ReceptionEvaluation,
    ScenarioEvaluationResponse,
)
from backend.main import app


def make_evaluation():
    return ScenarioEvaluationResponse(
        progression=ProgressionEvaluation(
            net_progression=10,
            total_forward_movement=10,
            total_backward_movement=0,
        ),
        receptions=[
            ReceptionEvaluation(
                pass_index=1,
                passer_number=1,
                receiver_number=2,
                receiver_position={"x": 10, "y": 0},
                progression=10,
                forward_movement=10,
                backward_movement=0,
                defender_count=0,
                nearest_defender_distance=None,
                average_defender_distance=None,
                available_teammates=[],
                passing_options=[],
                usable_passing_options=[],
            )
        ],
        measurement_limitations=[],
    )


class ScenarioInsightsApiTests(unittest.TestCase):
    def test_insights_route_has_typed_request_and_response(self):
        operation = app.openapi()["paths"]["/analyze/scenarios/insights"]["post"]

        self.assertEqual(
            operation["requestBody"]["content"]["application/json"]["schema"]["$ref"],
            "#/components/schemas/ScenarioInsightsRequest",
        )
        self.assertEqual(
            operation["responses"]["200"]["content"]["application/json"]["schema"][
                "$ref"
            ],
            "#/components/schemas/ScenarioInsightsResponse",
        )

    def test_endpoint_returns_grouped_insights_and_preserves_index(self):
        request = ScenarioInsightsRequest(
            evaluations=[
                ScenarioInsightEvaluation(
                    scenario_index=14,
                    evaluation=make_evaluation(),
                )
            ]
        )
        endpoint = next(
            route.endpoint
            for route in app.routes
            if getattr(route, "path", None) == "/analyze/scenarios/insights"
        )

        response = endpoint(request)

        self.assertIsInstance(response, ScenarioInsightsResponse)
        self.assertEqual(len(response.scenarios), 1)
        self.assertEqual(response.scenarios[0].scenario_index, 14)
        insight_types = {
            insight.type for insight in response.scenarios[0].insights
        }
        self.assertIn("positive_net_progression", insight_types)
        self.assertIn("insufficient_measurement_data", insight_types)

    def test_schema_rejects_duplicate_indexes_and_invalid_measurements(self):
        evaluation = make_evaluation()
        with self.assertRaises(ValidationError):
            ScenarioInsightsRequest(
                evaluations=[
                    ScenarioInsightEvaluation(
                        scenario_index=1,
                        evaluation=evaluation,
                    ),
                    ScenarioInsightEvaluation(
                        scenario_index=1,
                        evaluation=evaluation,
                    ),
                ]
            )

        invalid_evaluation = evaluation.model_dump()
        invalid_evaluation["receptions"][0][
            "nearest_defender_distance"
        ] = float("nan")
        with self.assertRaises(ValidationError):
            ScenarioInsightsRequest.model_validate(
                {
                    "evaluations": [
                        {
                            "scenario_index": 0,
                            "evaluation": invalid_evaluation,
                        }
                    ]
                }
            )

    def test_http_endpoint_accepts_valid_request(self):
        client = TestClient(app)
        response = client.post(
            "/analyze/scenarios/insights",
            json={
                "evaluations": [
                    {
                        "scenario_index": 14,
                        "evaluation": make_evaluation().model_dump(mode="json"),
                    }
                ]
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["scenarios"][0]["scenario_index"], 14)

    def test_http_endpoint_rejects_cross_field_progression_mismatch(self):
        evaluation = make_evaluation().model_dump(mode="json")
        evaluation["progression"]["total_forward_movement"] = 9

        response = TestClient(app).post(
            "/analyze/scenarios/insights",
            json={
                "evaluations": [
                    {"scenario_index": 0, "evaluation": evaluation}
                ]
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_http_endpoint_rejects_duplicate_scenario_indexes(self):
        evaluation = make_evaluation().model_dump(mode="json")
        response = TestClient(app).post(
            "/analyze/scenarios/insights",
            json={
                "evaluations": [
                    {"scenario_index": 2, "evaluation": evaluation},
                    {"scenario_index": 2, "evaluation": evaluation},
                ]
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_http_endpoint_rejects_invalid_reception_indexes(self):
        evaluation = make_evaluation().model_dump(mode="json")
        evaluation["receptions"][0]["pass_index"] = 2

        response = TestClient(app).post(
            "/analyze/scenarios/insights",
            json={
                "evaluations": [
                    {"scenario_index": 0, "evaluation": evaluation}
                ]
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_existing_scenario_routes_remain_registered(self):
        paths = app.openapi()["paths"]
        self.assertIn("/analyze/scenarios", paths)
        self.assertIn("/analyze/scenarios/evaluate", paths)
        self.assertIn("/analyze/passing-options", paths)


if __name__ == "__main__":
    unittest.main()
