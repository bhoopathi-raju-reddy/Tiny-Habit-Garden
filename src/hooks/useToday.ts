import { useEffect, useState } from "react";
import { getTodayString } from "../logic/habits";

export function useToday(): string {
  const [today, setToday] = useState(getTodayString);

  useEffect(() => {
    let midnightTimer: number;

    function updateAndSchedule() {
      setToday(getTodayString());
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
      );
      midnightTimer = window.setTimeout(
        updateAndSchedule,
        Math.max(1000, nextMidnight.getTime() - now.getTime() + 50),
      );
    }

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") {
        setToday(getTodayString());
      }
    }

    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    );
    midnightTimer = window.setTimeout(
      updateAndSchedule,
      Math.max(1000, nextMidnight.getTime() - now.getTime() + 50),
    );
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.clearTimeout(midnightTimer);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  return today;
}
