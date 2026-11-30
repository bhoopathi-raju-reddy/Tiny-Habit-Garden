import { describe, expect, it } from "vitest";
import { GARDEN_RULES } from "../logic/constants";
import {
  buildGrowthTimelineCopy,
  buildPageRuleCopy,
  getDailyTip,
  getPageRuleNumbers,
} from "./ruleCopy";
import { SITE_CONTENT } from "./siteContent";

describe("page copy uses configurable rules", () => {
  it("reflects a changed minimum duration from the rules config", () => {
    const changedRules = {
      ...GARDEN_RULES,
      duration: {
        ...GARDEN_RULES.duration,
        minimumTimedDays: {
          ...GARDEN_RULES.duration.minimumTimedDays,
          medium: 31,
        },
      },
    };

    const copy = buildPageRuleCopy(getPageRuleNumbers(changedRules));
    expect(copy.mediumMinimum).toContain("31 calendar days");
  });

  it("builds growth stages and check-in counts from the rules config", () => {
    const timeline = buildGrowthTimelineCopy();
    expect(timeline.map(({ stage }) => stage)).toEqual(
      GARDEN_RULES.growth.ongoingCompletionStages.easy.map(
        ({ stage }) => stage,
      ),
    );
    expect(timeline[1]?.description).toContain(
      String(GARDEN_RULES.growth.ongoingCompletionStages.easy[1]?.completions),
    );
    expect(timeline[1]?.description).toContain("1 check-in.");
  });

  it("chooses a stable daily tip from the editable content list", () => {
    const tips = ["Pause and breathe.", "Pair it with a routine."];
    expect(getDailyTip("2026-11-30", tips)).toBe(getDailyTip("2026-11-30", tips));
    expect(tips).toContain(getDailyTip("2026-11-30", tips));
    expect(SITE_CONTENT.home.faq.items.length).toBeGreaterThan(0);
  });
});
