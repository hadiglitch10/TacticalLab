
function Player({ number, team, x, y, onPointerDown, receptionHighlight }) {
  const teamColor =
    team === "build-up" ? "#C7F36B" : "#4C9BFF";
  const textColor = team === "build-up" ? "#14200A" : "#07172B";
  const highlightStyles = {
    available: { stroke: "#F4C95D", strokeDasharray: "3 4" },
    usable: { stroke: "#D895FF" },
    receiver: { stroke: "#75E3F4" },
  };
  const highlightStyle = highlightStyles[receptionHighlight];

  return (
    <g
      className="player"
      onPointerDown={(event) => onPointerDown(event, number, team)}
      style={{ cursor: "grab", touchAction: "none" }}
    >
      {highlightStyle && (
        <circle
          cx={x}
          cy={y}
          r={receptionHighlight === "receiver" ? 25 : 24}
          fill="none"
          stroke={highlightStyle.stroke}
          strokeWidth={receptionHighlight === "receiver" ? 3 : 2.5}
          strokeDasharray={highlightStyle.strokeDasharray}
          pointerEvents="none"
        />
      )}
      <circle
        cx={x}
        cy={y}
        r="19"
        fill={teamColor}
        stroke={team === "build-up" ? "#E3FFAA" : "#A7D1FF"}
        strokeWidth="1.5"
      />

      <text
        x={x}
        y={y + 5}
        textAnchor="middle"
        fill={textColor}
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
