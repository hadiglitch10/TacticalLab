
function Player({ number, team, x, y, onPointerDown }) {
  const teamColor =
    team === "build-up" ? "#F59E0B" : "#3B82F6";

  return (
    <g
      className="player"
      onPointerDown={(event) => onPointerDown(event, number, team)}
      style={{ cursor: "grab", touchAction: "none" }}
    >
      <circle
        cx={x}
        cy={y}
        r="19"
        fill={teamColor}
        stroke="white"
        strokeWidth="2"
      />

      <text
        x={x}
        y={y + 5}
        textAnchor="middle"
        fill="white"
        fontSize="14"
        fontWeight="bold"
        pointerEvents="none"
      >
        {number}
      </text>
    </g>
  );
}

export default Player;
