from math import hypot

from .passing_engine import analyze_passing_options
from .scenario_engine import ZERO_DISTANCE_EPSILON
from .schemas import (
    PassingOptionsRequest,
    Position,
    ProgressionEvaluation,
    ReceptionEvaluation,
    ScenarioEvaluationRequest,
    ScenarioEvaluationResponse,
)


MEASUREMENT_LIMITATIONS = [
    "Progression assumes a fixed attack direction along the pitch x-axis.",
    (
        "Reception distances are static geometric measurements, "
        "not pressure predictions."
    ),
    (
        "Passing lanes use static geometry; an open geometric lane "
        "does not guarantee a successful pass."
    ),
]


def evaluate_scenario(
    request: ScenarioEvaluationRequest,
) -> ScenarioEvaluationResponse:
    build_up_players = {
        player.number: player
        for player in request.players
        if player.team == "build-up"
    }
    defenders = [
        player for player in request.players if player.team == "high-press"
    ]
    receptions: list[ReceptionEvaluation] = []
    net_progression = 0.0
    total_forward_movement = 0.0
    total_backward_movement = 0.0

    for pass_index, scenario_pass in enumerate(
        request.scenario.passes,
        start=1,
    ):
        passer = build_up_players[scenario_pass.passer_number]
        receiver = build_up_players[scenario_pass.receiver_number]
        direction_multiplier = (
            1.0 if request.attack_direction == "left-to-right" else -1.0
        )
        progression = float((receiver.x - passer.x) * direction_multiplier)
        forward_movement = float(max(progression, 0.0))
        backward_movement = float(max(-progression, 0.0))
        net_progression = float(net_progression + progression)
        total_forward_movement = float(
            total_forward_movement + forward_movement
        )
        total_backward_movement = float(
            total_backward_movement + backward_movement
        )

        defender_distances = [
            hypot(receiver.x - defender.x, receiver.y - defender.y)
            for defender in defenders
        ]
        nearest_defender_distance = (
            float(min(defender_distances)) if defender_distances else None
        )
        average_defender_distance = (
            float(sum(defender_distances) / len(defender_distances))
            if defender_distances
            else None
        )

        used_player_numbers = set(
            request.scenario.player_sequence[: pass_index + 1]
        )
        available_teammates = [
            player.number
            for player in request.players
            if (
                player.team == "build-up"
                and player.number not in used_player_numbers
            )
        ]
        continuation_analysis = analyze_passing_options(
            PassingOptionsRequest(
                ball_position=Position(x=receiver.x, y=receiver.y),
                players=request.players,
            ),
            passer_number=receiver.number,
        )
        available_teammate_numbers = set(available_teammates)
        passing_options = [
            option
            for option in continuation_analysis.passing_options
            if option.receiver_number in available_teammate_numbers
        ]
        usable_passing_options = [
            option.receiver_number
            for option in passing_options
            if (
                option.lane_status == "Open Lane"
                and option.receiver_distance > ZERO_DISTANCE_EPSILON
            )
        ]

        receptions.append(
            ReceptionEvaluation(
                pass_index=pass_index,
                passer_number=int(passer.number),
                receiver_number=int(receiver.number),
                receiver_position=Position(
                    x=float(receiver.x),
                    y=float(receiver.y),
                ),
                progression=progression,
                forward_movement=forward_movement,
                backward_movement=backward_movement,
                defender_count=len(defender_distances),
                nearest_defender_distance=nearest_defender_distance,
                average_defender_distance=average_defender_distance,
                available_teammates=[
                    int(number) for number in available_teammates
                ],
                passing_options=passing_options,
                usable_passing_options=[
                    int(number) for number in usable_passing_options
                ],
            )
        )

    return ScenarioEvaluationResponse(
        progression=ProgressionEvaluation(
            net_progression=float(net_progression),
            total_forward_movement=float(total_forward_movement),
            total_backward_movement=float(total_backward_movement),
        ),
        receptions=receptions,
        measurement_limitations=list(MEASUREMENT_LIMITATIONS),
    )
