import type { PlantStage } from "../logic/types";

type PlantProps = {
  stage: PlantStage;
  resting?: boolean;
};

export default function Plant({ stage, resting = false }: PlantProps) {
  const leafColor = resting ? "#829578" : "#6f9d5b";
  const darkLeafColor = resting ? "#6e8465" : "#4c7b49";
  const label = `${stage} stage plant${resting ? ", resting" : ""}`;

  return (
    <svg
      className="plant-art"
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect x="12" y="52" width="40" height="4" fill="#e9ddbd" />
      <rect x="20" y="47" width="24" height="5" fill="#d38a62" />
      <rect x="23" y="52" width="18" height="8" fill="#bf7353" />
      <rect x="27" y="58" width="10" height="2" fill="#a9634b" />

      {stage === "Seed" && (
        <>
          <rect x="29" y="37" width="7" height="8" fill="#8d6940" />
          <rect x="30" y="35" width="4" height="3" fill="#c69a55" />
          <rect x="31" y="39" width="2" height="3" fill="#d8b979" />
        </>
      )}

      {stage !== "Seed" && (
        <>
          <rect x="30" y="34" width="4" height="14" fill="#53844e" />
          <rect x="25" y="37" width="6" height="3" fill={leafColor} />
          <rect x="21" y="34" width="8" height="5" fill={leafColor} />
          <rect x="25" y="31" width="5" height="4" fill={darkLeafColor} />
          <rect x="33" y="33" width="6" height="3" fill={leafColor} />
          <rect x="36" y="29" width="8" height="5" fill={leafColor} />
          <rect x="35" y="27" width="5" height="4" fill={darkLeafColor} />
        </>
      )}

      {(stage === "Leafy" || stage === "Bloom") && (
        <>
          <rect x="20" y="27" width="5" height="3" fill={leafColor} />
          <rect x="16" y="23" width="8" height="5" fill={leafColor} />
          <rect x="20" y="21" width="5" height="4" fill={darkLeafColor} />
          <rect x="38" y="25" width="6" height="3" fill={leafColor} />
          <rect x="42" y="21" width="7" height="5" fill={leafColor} />
          <rect x="43" y="19" width="5" height="4" fill={darkLeafColor} />
          <rect x="26" y="26" width="5" height="3" fill={leafColor} />
          <rect x="24" y="22" width="6" height="5" fill={leafColor} />
        </>
      )}

      {stage === "Bloom" && (
        <>
          <rect x="27" y="12" width="5" height="5" fill="#f3c7b7" />
          <rect x="36" y="12" width="5" height="5" fill="#f3c7b7" />
          <rect x="31" y="8" width="6" height="5" fill="#f3c7b7" />
          <rect x="31" y="17" width="6" height="5" fill="#f3c7b7" />
          <rect x="31" y="13" width="6" height="5" fill="#e8b85d" />
        </>
      )}

      {resting && (
        <g aria-hidden="true">
          <rect x="47" y="14" width="5" height="3" fill="#8b9b84" />
          <rect x="45" y="17" width="4" height="3" fill="#8b9b84" />
          <rect x="49" y="20" width="5" height="3" fill="#8b9b84" />
        </g>
      )}
    </svg>
  );
}
