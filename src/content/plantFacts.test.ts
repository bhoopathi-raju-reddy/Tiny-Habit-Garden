import { describe, expect, it } from "vitest";
import { PLANT_FACTS } from "./plantFacts";
import { PLANT_SPECIES } from "../logic/constants";

describe("plant facts", () => {
  it("provides complete, readable facts for every configured species", () => {
    expect(Object.keys(PLANT_FACTS).sort()).toEqual(
      PLANT_SPECIES.map((species) => species.id).sort(),
    );

    for (const species of PLANT_SPECIES) {
      const facts = PLANT_FACTS[species.id];

      expect(facts.commonName).toBeTruthy();
      expect(facts.scientificName).toBeTruthy();
      expect(facts.familyOrType).toBeTruthy();
      expect(facts.origin).toBeTruthy();
      expect(facts.description.split(/(?<=[.!?])\s+/)).toHaveLength(2);
      expect(facts.didYouKnow.length).toBeGreaterThanOrEqual(3);
      expect(facts.didYouKnow.length).toBeLessThanOrEqual(4);
      expect(facts.care.sun).toBeTruthy();
      expect(facts.care.water).toBeTruthy();
      expect(facts.care.maturity).toBeTruthy();
      expect(facts.habitFit.toLowerCase()).toContain(species.difficulty);
    }
  });
});
