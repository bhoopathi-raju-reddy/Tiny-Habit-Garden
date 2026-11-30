import { GARDEN_RULES } from "../logic/constants";
import {
  addLocalDays,
  calculateSavingsPetals,
  getNextMilestone,
} from "../logic/gardenLogic";
import type { GardenHabit } from "../logic/types";
import type { CSSProperties } from "react";

type SavingsRoseProps = {
  habit: GardenHabit;
  today: string;
  compact?: boolean;
};

const PETAL_COLORS = ["#d87482", "#e58b93", "#c95d73", "#efabb0"];

function RoseArt({
  petals,
  falling,
}: {
  petals: number;
  falling: boolean;
}) {
  return (
    <svg
      className="savings-rose-art"
      viewBox="0 0 80 88"
      role="img"
      aria-label={`A savings rose under a glass dome with ${petals} of ${GARDEN_RULES.savings.maximumPetals} petals`}
      shapeRendering="crispEdges"
    >
      <path
        d="M12 67V43a28 28 0 0 1 56 0v24Z"
        fill="#d9eee8"
        fillOpacity=".42"
        stroke="#83a99b"
        strokeWidth="2"
      />
      {Array.from({ length: petals }, (_, index) => {
        const ring = Math.floor(index / 12);
        const angle = ((index % 12) * 30 + ring * 15) * (Math.PI / 180);
        const radius = 4 + ring * 3.4;
        const x = 40 + Math.cos(angle) * radius;
        const y = 39 + Math.sin(angle) * radius * 0.72;
        return (
          <rect
            key={`petal-${index}`}
            x={x - 1.5}
            y={y - 2.5}
            width="4"
            height="6"
            fill={PETAL_COLORS[index % PETAL_COLORS.length]}
            transform={`rotate(${(index % 12) * 30} ${x} ${y})`}
          />
        );
      })}
      <rect x="38" y="46" width="4" height="20" fill="#47753e" />
      <rect x="29" y="54" width="9" height="4" fill="#669657" />
      <rect x="25" y="51" width="7" height="4" fill="#47753e" />
      <rect x="42" y="57" width="9" height="4" fill="#669657" />
      <rect x="48" y="54" width="6" height="4" fill="#47753e" />
      <rect x="12" y="66" width="56" height="5" fill="#86a996" />
      <rect x="17" y="71" width="46" height="5" fill="#6f927c" />
      {falling && (
        <rect
          className="savings-rose-falling-petal"
          x="47"
          y="48"
          width="4"
          height="6"
          fill={PETAL_COLORS[0]}
          style={{
            "--ornament-fall-duration": `${GARDEN_RULES.visualEffects.fallAnimationMilliseconds}ms`,
          } as CSSProperties}
        />
      )}
    </svg>
  );
}

export default function SavingsRose({
  habit,
  today,
  compact = false,
}: SavingsRoseProps) {
  const state = calculateSavingsPetals(habit, today);
  const fellYesterday =
    state.lastPetalDropDate === addLocalDays(today, -1);
  const art = (
    <RoseArt petals={state.petals} falling={fellYesterday} />
  );

  if (compact) return art;

  return (
    <div className="savings-rose-summary">
      {art}
      <div>
        <strong>
          Petals: {state.petals}/{GARDEN_RULES.savings.maximumPetals}
        </strong>
        <p>{getNextMilestone(habit, today)}</p>
        <p>
          Total saved: ₹
          {new Intl.NumberFormat("en-IN").format(state.totalSaved)}
        </p>
      </div>
    </div>
  );
}
