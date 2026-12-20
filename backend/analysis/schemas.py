from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


TeamName = Literal["build-up", "high-press"]
LaneStatus = Literal["Open Lane", "Potentially Blocked"]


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
