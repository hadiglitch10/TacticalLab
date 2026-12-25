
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
        fill="#F4F7F0"
        stroke="#101511"
        strokeWidth="2.5"
      />
      <circle cx={x} cy={y} r="3" fill="#101511" />
    </g>
  );
}

export default Ball;
