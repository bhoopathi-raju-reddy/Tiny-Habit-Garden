import { PLANT_SPECIES } from "../logic/constants";
import type {
  GrowthStage,
  PlantHealth,
  PlantSpeciesId,
} from "../logic/types";

type PlantProps = {
  stage: GrowthStage;
  species: PlantSpeciesId;
  health: PlantHealth;
  resting?: boolean;
};

const STAGE_LEVEL: Record<GrowthStage, number> = {
  Seed: 0,
  Sprout: 1,
  Leafy: 2,
  "Leafy plant": 2,
  "Young plant": 2,
  Sapling: 2,
  Shrub: 3,
  "Small tree": 3,
  "Young tree": 3,
  Bloom: 4,
  "Growing tree": 4,
  "Big tree": 4,
};

export default function Plant({
  stage,
  species: speciesId,
  health,
  resting = false,
}: PlantProps) {
  const species = PLANT_SPECIES.find((item) => item.id === speciesId);
  const plant = species ?? PLANT_SPECIES[0];
  const level = STAGE_LEVEL[stage];
  const isResting = resting || health === "withered";
  const leaf =
    health === "healthy"
      ? plant.colors.leaf
      : health === "thirsty"
        ? "#9aa577"
        : health === "wilting"
          ? "#a58b6d"
          : "#929486";
  const shade =
    health === "healthy"
      ? plant.colors.shade
      : health === "thirsty"
        ? "#778564"
        : health === "wilting"
          ? "#806f5d"
          : "#777b72";
  const flower = health === "healthy" ? plant.colors.flower : "#d4bd91";
  const condition =
    health === "withered"
      ? "resting"
      : [health === "healthy" ? "" : health, resting ? "resting" : ""]
          .filter(Boolean)
          .join(", ");
  const label = `${plant.name}, ${stage.toLowerCase()} stage plant${
    condition ? `, ${condition}` : ""
  }`;

  return (
    <svg
      className="plant-art"
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      data-species={plant.id}
      data-health={health}
    >
      <rect x="12" y="52" width="40" height="4" fill="#e9ddbd" />
      <rect x="20" y="47" width="24" height="5" fill="#d38a62" />
      <rect x="23" y="52" width="18" height="8" fill="#bf7353" />
      <rect x="27" y="58" width="10" height="2" fill="#a9634b" />

      {level === 0 && (
        <>
          <rect x="29" y="37" width="7" height="8" fill="#8d6940" />
          <rect x="30" y="35" width="4" height="3" fill="#c69a55" />
          <rect x="31" y="39" width="2" height="3" fill="#d8b979" />
        </>
      )}

      {level === 1 && (
        <>
          <rect x="30" y="36" width="4" height="12" fill={shade} />
          <rect x="25" y="36" width="6" height="4" fill={leaf} />
          <rect x="21" y="33" width="7" height="5" fill={leaf} />
          <rect x="34" y="32" width="7" height="4" fill={leaf} />
          <rect x="38" y="29" width="6" height="5" fill={leaf} />
        </>
      )}

      {level >= 2 && (
        <>
          {plant.art === "herb" && (
            <>
              <rect x="30" y="23" width="4" height="25" fill={shade} />
              <rect x="25" y="34" width="7" height="4" fill={leaf} />
              <rect x="20" y="31" width="8" height="6" fill={leaf} />
              <rect x="35" y="29" width="7" height="4" fill={leaf} />
              <rect x="39" y="25" width="8" height="6" fill={leaf} />
              {level >= 3 && (
                <>
                  <rect x="24" y="25" width="7" height="4" fill={leaf} />
                  <rect x="19" y="21" width="8" height="6" fill={leaf} />
                  <rect x="34" y="21" width="7" height="4" fill={leaf} />
                  <rect x="39" y="17" width="8" height="6" fill={leaf} />
                </>
              )}
              {level >= 4 && (
                <>
                  <rect x="27" y="16" width="6" height="5" fill={leaf} />
                  <rect x="31" y="11" width="7" height="7" fill={leaf} />
                  <rect x="31" y="8" width="4" height="4" fill={flower} />
                </>
              )}
            </>
          )}

          {plant.art === "flower" && (
            <>
              <rect x="30" y="24" width="4" height="24" fill={shade} />
              <rect x="25" y="37" width="7" height="4" fill={leaf} />
              <rect x="20" y="33" width="8" height="6" fill={leaf} />
              <rect x="34" y="32" width="7" height="4" fill={leaf} />
              <rect x="38" y="29" width="7" height="5" fill={leaf} />
              <rect x="29" y="20" width="6" height="5" fill={flower} />
              {level >= 3 && (
                <>
                  <rect x="25" y="15" width="6" height="6" fill={flower} />
                  <rect x="34" y="15" width="6" height="6" fill={flower} />
                  <rect x="30" y="11" width="6" height="6" fill={flower} />
                  <rect x="30" y="19" width="6" height="6" fill={flower} />
                  <rect x="30" y="16" width="6" height="5" fill="#e8b85d" />
                </>
              )}
              {level >= 4 && (
                <>
                  <rect x="18" y="26" width="4" height="4" fill={flower} />
                  <rect x="16" y="23" width="5" height="5" fill={flower} />
                  <rect x="40" y="23" width="4" height="4" fill={flower} />
                  <rect x="43" y="20" width="5" height="5" fill={flower} />
                </>
              )}
            </>
          )}

          {plant.art === "succulent" && (
            <>
              <rect x="28" y="34" width="8" height="14" fill={shade} />
              <rect x="20" y="37" width="24" height="7" fill={leaf} />
              <rect x="17" y="32" width="12" height="8" fill={leaf} />
              <rect x="35" y="32" width="12" height="8" fill={leaf} />
              <rect x="22" y="27" width="10" height="8" fill={shade} />
              <rect x="32" y="27" width="10" height="8" fill={shade} />
              <rect x="27" y="22" width="10" height="9" fill={leaf} />
              {level >= 3 && (
                <>
                  <rect x="14" y="35" width="7" height="6" fill={leaf} />
                  <rect x="43" y="35" width="7" height="6" fill={leaf} />
                </>
              )}
              {level >= 4 && (
                <>
                  <rect x="29" y="18" width="6" height="6" fill={flower} />
                  <rect x="31" y="14" width="3" height="5" fill={flower} />
                </>
              )}
            </>
          )}

          {plant.art === "chilli" && (
            <>
              <rect x="30" y="22" width="4" height="26" fill={shade} />
              <rect x="26" y="33" width="6" height="4" fill={leaf} />
              <rect x="20" y="29" width="9" height="6" fill={leaf} />
              <rect x="34" y="29" width="7" height="4" fill={leaf} />
              <rect x="39" y="25" width="8" height="6" fill={leaf} />
              {level >= 3 && (
                <>
                  <rect x="24" y="22" width="7" height="4" fill={leaf} />
                  <rect x="19" y="18" width="8" height="6" fill={leaf} />
                  <rect x="35" y="20" width="7" height="4" fill={leaf} />
                </>
              )}
              {level >= 4 && (
                <>
                  <rect x="24" y="38" width="4" height="8" fill="#da6652" />
                  <rect x="37" y="35" width="4" height="9" fill="#da6652" />
                  <rect x="29" y="14" width="6" height="7" fill={leaf} />
                </>
              )}
            </>
          )}

          {plant.art === "bush" && (
            <>
              <rect x="30" y="37" width="4" height="11" fill={shade} />
              <rect x="21" y="31" width="22" height="16" fill={leaf} />
              <rect x="17" y="28" width="13" height="13" fill={shade} />
              <rect x="34" y="26" width="13" height="15" fill={shade} />
              <rect x="24" y="23" width="16" height="12" fill={leaf} />
              {level >= 3 && (
                <>
                  <rect x="24" y="19" width="6" height="5" fill={flower} />
                  <rect x="39" y="20" width="6" height="5" fill={flower} />
                </>
              )}
              {level >= 4 && (
                <>
                  <rect x="30" y="15" width="6" height="5" fill={flower} />
                  <rect x="18" y="29" width="5" height="5" fill={flower} />
                  <rect x="42" y="31" width="5" height="5" fill={flower} />
                </>
              )}
            </>
          )}

          {plant.art === "citrus-tree" && (
            <>
              <rect x="29" y="31" width="7" height="18" fill="#986b46" />
              <rect x="20" y="28" width="24" height="13" fill={leaf} />
              <rect x="16" y="22" width="15" height="14" fill={shade} />
              <rect x="33" y="20" width="15" height="16" fill={shade} />
              <rect x="24" y="16" width="17" height="13" fill={leaf} />
              {level >= 3 && (
                <>
                  <rect x="13" y="27" width="7" height="7" fill={leaf} />
                  <rect x="44" y="25" width="7" height="8" fill={leaf} />
                </>
              )}
              {level >= 4 && (
                <>
                  <rect x="21" y="34" width="5" height="5" fill={flower} />
                  <rect x="41" y="31" width="5" height="5" fill={flower} />
                  <rect x="32" y="22" width="5" height="5" fill={flower} />
                </>
              )}
            </>
          )}

          {plant.art === "broad-tree" && (
            <>
              <rect x="28" y="31" width="9" height="18" fill="#916644" />
              <rect x="18" y="27" width="29" height="17" fill={leaf} />
              <rect x="14" y="20" width="18" height="15" fill={shade} />
              <rect x="33" y="19" width="17" height="16" fill={shade} />
              <rect x="23" y="13" width="19" height="15" fill={leaf} />
              {level >= 3 && (
                <>
                  <rect x="11" y="27" width="8" height="8" fill={leaf} />
                  <rect x="45" y="26" width="8" height="9" fill={leaf} />
                </>
              )}
              {level >= 4 && (
                <>
                  <rect x="21" y="34" width="5" height="5" fill={flower} />
                  <rect x="40" y="29" width="5" height="5" fill={flower} />
                  <rect x="33" y="17" width="5" height="5" fill={flower} />
                </>
              )}
            </>
          )}

          {plant.art === "banyan" && (
            <>
              <rect x="27" y="29" width="11" height="20" fill="#916644" />
              <rect x="16" y="28" width="32" height="16" fill={leaf} />
              <rect x="12" y="21" width="20" height="16" fill={shade} />
              <rect x="32" y="20" width="20" height="17" fill={shade} />
              <rect x="22" y="13" width="22" height="16" fill={leaf} />
              {level >= 3 && (
                <>
                  <rect x="20" y="41" width="3" height="8" fill="#a47a51" />
                  <rect x="43" y="39" width="3" height="10" fill="#a47a51" />
                </>
              )}
              {level >= 4 && (
                <>
                  <rect x="14" y="31" width="4" height="15" fill={leaf} />
                  <rect x="47" y="29" width="4" height="16" fill={leaf} />
                  <rect x="30" y="17" width="5" height="5" fill={flower} />
                </>
              )}
            </>
          )}

          {plant.art === "palm" && (
            <>
              <rect x="29" y="29" width="6" height="20" fill="#a77c51" />
              <rect x="27" y="34" width="10" height="3" fill="#896541" />
              <rect x="23" y="38" width="14" height="3" fill="#896541" />
              <rect x="18" y="24" width="14" height="4" fill={leaf} />
              <rect x="12" y="20" width="14" height="4" fill={shade} />
              <rect x="32" y="24" width="14" height="4" fill={leaf} />
              <rect x="39" y="20" width="13" height="4" fill={shade} />
              <rect x="26" y="18" width="12" height="5" fill={leaf} />
              {level >= 3 && (
                <>
                  <rect x="18" y="16" width="11" height="4" fill={leaf} />
                  <rect x="37" y="16" width="10" height="4" fill={leaf} />
                </>
              )}
              {level >= 4 && (
                <>
                  <rect x="28" y="12" width="8" height="5" fill={leaf} />
                  <rect x="31" y="8" width="4" height="6" fill={leaf} />
                </>
              )}
            </>
          )}
        </>
      )}

      {isResting && (
        <g aria-hidden="true">
          <rect x="47" y="14" width="5" height="3" fill="#8b9b84" />
          <rect x="45" y="17" width="4" height="3" fill="#8b9b84" />
          <rect x="49" y="20" width="5" height="3" fill="#8b9b84" />
        </g>
      )}
    </svg>
  );
}
