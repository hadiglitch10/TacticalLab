
function Player({
  number,
  team,
  x,
  y,
  onPointerDown,
  receptionHighlight,
  receptionDistance,
  sequenceRole,
}) {
  const teamColor =
    team === "build-up" ? "#C7F36B" : "#4C9BFF";
  const textColor = team === "build-up" ? "#14200A" : "#07172B";
  const highlightStyles = {
    available: { stroke: "#F4C95D", strokeDasharray: "3 4" },
    usable: { stroke: "#D895FF" },
    receiver: { stroke: "#75E3F4" },
  };
  const sequenceStyles = {
    passer: { stroke: "#F4C95D", strokeDasharray: "4 3" },
    receiver: { stroke: "#75E3F4" },
  };
  const highlightStyle = highlightStyles[receptionHighlight];
  const sequenceStyle = sequenceStyles[sequenceRole];

  return (
    <g
      className="player"
      onPointerDown={(event) => onPointerDown(event, number, team)}
      style={{ cursor: "grab", touchAction: "none" }}
    >
      {sequenceStyle && (
        <circle
          cx={x}
          cy={y}
          r={sequenceRole === "receiver" ? 30 : 31}
          fill="none"
          stroke={sequenceStyle.stroke}
          strokeWidth="2.5"
          strokeDasharray={sequenceStyle.strokeDasharray}
          pointerEvents="none"
        />
      )}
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

      {Number.isFinite(receptionDistance) && receptionDistance > 0 && (
        <circle
          cx={x}
          cy={y}
          r={receptionDistance}
          fill="none"
          stroke="#F4E58A"
          strokeWidth="2"
          opacity="0.9"
          pointerEvents="none"
        />
      )}
      {receptionDistance === 0 && (
        <circle
          cx={x}
          cy={y}
          r="4"
          fill="#F4E58A"
          stroke="#14200A"
          strokeWidth="1"
          pointerEvents="none"
        />
      )}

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
