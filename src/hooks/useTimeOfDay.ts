import { useEffect, useState } from "react";
import { GARDEN_RULES } from "../logic/constants";
import { getTimeOfDaySlot } from "../logic/gardenLogic";

export function useTimeOfDay(): ReturnType<typeof getTimeOfDaySlot> {
  const [timeOfDay, setTimeOfDay] = useState(getTimeOfDaySlot);

  useEffect(() => {
    function refresh() {
      setTimeOfDay(getTimeOfDaySlot());
    }

    const interval = window.setInterval(
      refresh,
      GARDEN_RULES.timeOfDay.refreshMilliseconds,
    );
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return timeOfDay;
}
