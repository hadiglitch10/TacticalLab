from math import hypot

from .schemas import (
    PassingOptionResponse,
    PassingOptionsRequest,
    PassingOptionsResponse,
    PlayerInput,
    Position,
)


BLOCKER_DISTANCE_THRESHOLD = 25.0


def distance_to_passing_segment(
    start: Position,
    end: Position,
    defender: Position,
) -> float:
    dx = end.x - start.x
    dy = end.y - start.y
    length_squared = dx * dx + dy * dy

    if length_squared == 0:
        return float("inf")

    projection = (
        (defender.x - start.x) * dx + (defender.y - start.y) * dy
    ) / length_squared
    clamped_projection = max(0.0, min(1.0, projection))

    closest_x = start.x + clamped_projection * dx
    closest_y = start.y + clamped_projection * dy
    return hypot(defender.x - closest_x, defender.y - closest_y)


def _nearest_blocker(
    ball_position: Position,
    receiver: PlayerInput,
    defenders: list[PlayerInput],
) -> tuple[PlayerInput, float] | None:
    nearby_defenders = [
        (defender, distance)
        for defender in defenders
        if (
            distance := distance_to_passing_segment(
                ball_position, receiver, defender
            )
        )
        < BLOCKER_DISTANCE_THRESHOLD
    ]
    return min(nearby_defenders, key=lambda item: item[1], default=None)


def analyze_passing_options(
    request: PassingOptionsRequest,
    *,
    passer_number: int | None = None,
) -> PassingOptionsResponse:
    build_up_players = [
        player for player in request.players if player.team == "build-up"
    ]
    high_press_players = [
        player for player in request.players if player.team == "high-press"
    ]

    if passer_number is None:
        passer = min(
            build_up_players,
            key=lambda player: hypot(
                request.ball_position.x - player.x,
                request.ball_position.y - player.y,
            ),
            default=None,
        )
    else:
        passer = next(
            (
                player
                for player in build_up_players
                if player.number == passer_number
            ),
            None,
        )
        if passer is None:
            raise ValueError(
                f"Build-up player {passer_number} is not in the request."
            )

    passer_distance = (
        hypot(
            request.ball_position.x - passer.x,
            request.ball_position.y - passer.y,
        )
        if passer is not None
        else None
    )

    options = []
    for receiver in build_up_players:
        if receiver is passer:
            continue

        receiver_distance = hypot(
            request.ball_position.x - receiver.x,
            request.ball_position.y - receiver.y,
        )
        blocker = _nearest_blocker(
            request.ball_position,
            receiver,
            high_press_players,
        )
        blocker_player, blocker_distance = blocker or (None, None)

        options.append(
            PassingOptionResponse(
                receiver_number=receiver.number,
                receiver_distance=receiver_distance,
                lane_status=(
                    "Potentially Blocked" if blocker else "Open Lane"
                ),
                blocker_number=(
                    blocker_player.number if blocker_player is not None else None
                ),
                blocker_distance=blocker_distance,
            )
        )

    options.sort(key=lambda option: option.receiver_distance)
    return PassingOptionsResponse(
        passer=passer,
        passer_distance=passer_distance,
        passing_options=options,
    )
