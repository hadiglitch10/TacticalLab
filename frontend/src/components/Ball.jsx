
function Ball({ x, y, onPointerDown }) {
  return (
    <g
      className="ball"
      onPointerDown={onPointerDown}
      style={{ cursor: "grab", touchAction: "none" }}
    >
      <circle
        cx={x}
        cy={y}
        r="10"
        fill="white"
        stroke="#111827"
        strokeWidth="2"
      />
      <circle cx={x} cy={y} r="3" fill="#111827" />
    </g>
  );
}

export default Ball;
