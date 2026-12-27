from math import hypot, isfinite
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


TeamName = Literal["build-up", "high-press"]
LaneStatus = Literal["Open Lane", "Potentially Blocked"]
AttackDirection = Literal["left-to-right", "right-to-left"]


class Position(BaseModel):
    model_config = ConfigDict(extra="forbid")

    x: float = Field(allow_inf_nan=False)
    y: float = Field(allow_inf_nan=False)


class PlayerInput(Position):
    number: int = Field(gt=0)
    team: TeamName


class PassingOptionsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ball_position: Position
    players: list[PlayerInput]

    @model_validator(mode="after")
    def player_numbers_are_unique_per_team(self) -> "PassingOptionsRequest":
        identities = [(player.team, player.number) for player in self.players]
        if len(identities) != len(set(identities)):
            raise ValueError("Player numbers must be unique within each team.")
        return self


class PassingOptionResponse(BaseModel):
    receiver_number: int
    receiver_distance: float
    lane_status: LaneStatus
    blocker_number: int | None = None
    blocker_distance: float | None = None


class PassingOptionsResponse(BaseModel):
    passer: PlayerInput | None
    passer_distance: float | None
    passing_options: list[PassingOptionResponse]


class ScenarioRequest(PassingOptionsRequest):
    pass


class ScenarioPassResponse(PassingOptionResponse):
    passer_number: int


class PassingScenario(BaseModel):
    player_sequence: list[int]
    passes: list[ScenarioPassResponse]


class ScenarioResponse(BaseModel):
    scenarios: list[PassingScenario]
    truncated: bool = False


class ScenarioEvaluationRequest(PassingOptionsRequest):
    scenario: PassingScenario
    attack_direction: AttackDirection

    @model_validator(mode="after")
    def scenario_matches_player_positions(self) -> "ScenarioEvaluationRequest":
        sequence = self.scenario.player_sequence
        passes = self.scenario.passes

        if len(sequence) < 2 or len(sequence) != len(passes) + 1:
            raise ValueError(
                "A scenario must contain one more player than passes."
            )
        if any(number <= 0 for number in sequence):
            raise ValueError("Scenario player numbers must be positive.")
        if len(sequence) != len(set(sequence)):
            raise ValueError("A scenario cannot use a player more than once.")

        build_up_numbers = {
            player.number for player in self.players if player.team == "build-up"
        }
        high_press_numbers = {
            player.number for player in self.players if player.team == "high-press"
        }
        if any(number not in build_up_numbers for number in sequence):
            raise ValueError(
                "Every scenario player must be a build-up player on the board."
            )
        initial_passer = min(
            (
                player
                for player in self.players
                if player.team == "build-up"
            ),
            key=lambda player: hypot(
                self.ball_position.x - player.x,
                self.ball_position.y - player.y,
            ),
            default=None,
        )
        if initial_passer is None or sequence[0] != initial_passer.number:
            raise ValueError(
                "The scenario's first player must be nearest to the supplied ball."
            )

        for index, scenario_pass in enumerate(passes):
            if (
                scenario_pass.passer_number != sequence[index]
                or scenario_pass.receiver_number != sequence[index + 1]
            ):
                raise ValueError(
                    "Scenario passes must match adjacent players in the sequence."
                )
            if (
                not isfinite(scenario_pass.receiver_distance)
                or scenario_pass.receiver_distance < 0
            ):
                raise ValueError(
                    "Scenario pass distances must be finite and non-negative."
                )
            if scenario_pass.blocker_number is not None:
                if scenario_pass.blocker_number not in high_press_numbers:
                    raise ValueError(
                        "Every scenario blocker must be a high-press player."
                    )
                if (
                    scenario_pass.blocker_distance is None
                    or not isfinite(scenario_pass.blocker_distance)
                    or scenario_pass.blocker_distance < 0
                ):
                    raise ValueError(
                        "A blocker must have a finite, non-negative distance."
                    )
            elif scenario_pass.blocker_distance is not None:
                raise ValueError(
                    "A blocker distance requires a blocker player number."
                )

        return self


class ProgressionEvaluation(BaseModel):
    net_progression: float = Field(allow_inf_nan=False)
    total_forward_movement: float = Field(ge=0, allow_inf_nan=False)
    total_backward_movement: float = Field(ge=0, allow_inf_nan=False)


class ReceptionEvaluation(BaseModel):
    pass_index: int = Field(gt=0)
    passer_number: int
    receiver_number: int
    receiver_position: Position
    progression: float = Field(allow_inf_nan=False)
    forward_movement: float = Field(ge=0, allow_inf_nan=False)
    backward_movement: float = Field(ge=0, allow_inf_nan=False)
    defender_count: int = Field(ge=0)
    nearest_defender_distance: float | None = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )
    average_defender_distance: float | None = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )
    available_teammates: list[int]
    passing_options: list[PassingOptionResponse]
    usable_passing_options: list[int]


class ScenarioEvaluationResponse(BaseModel):
    progression: ProgressionEvaluation
    receptions: list[ReceptionEvaluation]
    measurement_limitations: list[str]
