from math import isfinite
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .schemas import ScenarioEvaluationResponse


InsightCategory = Literal[
    "progression",
    "reception_safety",
    "continuation",
    "trade_off",
]
InsightType = Literal[
    "positive_net_progression",
    "negative_net_progression",
    "zero_net_progression",
    "mixed_forward_backward_movement",
    "insufficient_measurement_data",
    "greatest_measured_geometric_space",
    "least_measured_geometric_space",
    "tied_geometric_space",
    "no_usable_geometric_continuation",
    "limited_geometric_continuation",
    "multiple_geometric_continuation_options",
    "positive_progression_with_limited_continuation",
    "forward_progression_at_least_measured_space",
]


class ScenarioInsightEvaluation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scenario_index: int = Field(ge=0)
    evaluation: ScenarioEvaluationResponse

    @model_validator(mode="after")
    def evaluation_contains_receptions(self) -> "ScenarioInsightEvaluation":
        if not self.evaluation.receptions:
            raise ValueError("An evaluation must contain at least one reception.")
        return self


class ScenarioInsightsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    evaluations: list[ScenarioInsightEvaluation] = Field(
        min_length=1,
        max_length=200,
    )

    @model_validator(mode="after")
    def scenario_indexes_are_unique(self) -> "ScenarioInsightsRequest":
        indexes = [item.scenario_index for item in self.evaluations]
        if len(indexes) != len(set(indexes)):
            raise ValueError("Scenario indexes must be unique.")
        return self


class InsightEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid")

    metric: str = Field(min_length=1)
    value: int | float | str | None
    unit: str | None = None
    pass_index: int | None = Field(default=None, gt=0)

    @field_validator("value")
    @classmethod
    def numeric_values_are_finite(
        cls,
        value: int | float | str | None,
    ) -> int | float | str | None:
        if isinstance(value, float) and not isfinite(value):
            raise ValueError("Evidence values must be finite.")
        return value


class TacticalInsight(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: InsightCategory
    type: InsightType
    title: str = Field(min_length=1)
    description: str = Field(min_length=1)
    evidence: list[InsightEvidence] = Field(min_length=1)


class ScenarioInsightGroup(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scenario_index: int = Field(ge=0)
    insights: list[TacticalInsight]


class ScenarioInsightsResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scenarios: list[ScenarioInsightGroup]
