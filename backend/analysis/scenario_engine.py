from math import hypot

from .passing_engine import analyze_passing_options
from .schemas import (
    PassingOptionsRequest,
    PassingOptionsResponse,
    PassingScenario,
    Position,
    ScenarioPassResponse,
    ScenarioRequest,
    ScenarioResponse,
)


ZERO_DISTANCE_EPSILON = 1e-6
MAX_SCENARIO_DEPTH = 3
MAX_SCENARIOS = 200


def generate_scenarios(request: ScenarioRequest) -> ScenarioResponse:
    initial_analysis = analyze_passing_options(request)
    if initial_analysis.passer is None:
        return ScenarioResponse(scenarios=[], truncated=False)

    build_up_players = {
        player.number: player
        for player in request.players
        if player.team == "build-up"
    }
    scenarios: list[PassingScenario] = []
    truncated = False

    def explore(
        analysis: PassingOptionsResponse,
        passer_number: int,
        used_player_numbers: frozenset[int],
        player_sequence: list[int],
        passes: list[ScenarioPassResponse],
    ) -> None:
        nonlocal truncated

        for option in analysis.passing_options:
            receiver_number = option.receiver_number
            if receiver_number in used_player_numbers:
                continue

            receiver = build_up_players[receiver_number]
            passer = build_up_players[passer_number]
            passer_distance = hypot(receiver.x - passer.x, receiver.y - passer.y)
            if (
                passer_distance <= ZERO_DISTANCE_EPSILON
                or option.receiver_distance <= ZERO_DISTANCE_EPSILON
            ):
                continue

            if len(scenarios) == MAX_SCENARIOS:
                truncated = True
                return

            next_player_sequence = [*player_sequence, receiver_number]
            next_passes = [
                *passes,
                ScenarioPassResponse(
                    passer_number=passer_number,
                    receiver_number=option.receiver_number,
                    receiver_distance=option.receiver_distance,
                    lane_status=option.lane_status,
                    blocker_number=option.blocker_number,
                    blocker_distance=option.blocker_distance,
                ),
            ]
            scenarios.append(
                PassingScenario(
                    player_sequence=next_player_sequence,
                    passes=next_passes,
                )
            )

            if len(next_passes) == MAX_SCENARIO_DEPTH:
                continue

            next_request = PassingOptionsRequest(
                ball_position=Position(x=receiver.x, y=receiver.y),
                players=request.players,
            )
            next_analysis = analyze_passing_options(
                next_request,
                passer_number=receiver_number,
            )
            explore(
                next_analysis,
                receiver_number,
                used_player_numbers | {receiver_number},
                next_player_sequence,
                next_passes,
            )
            if truncated:
                return

    explore(
        initial_analysis,
        initial_analysis.passer.number,
        frozenset({initial_analysis.passer.number}),
        [initial_analysis.passer.number],
        [],
    )
    return ScenarioResponse(scenarios=scenarios, truncated=truncated)
