export type Habit = {
  id: string;
  name: string;
  createdAt: string;
  completions: string[];
};

export type PlantStage = "Seed" | "Sprout" | "Leafy" | "Bloom";

export type WeeklySummary = {
  days: {
    date: string;
    completionCount: number;
  }[];
  totalCompletions: number;
  habitCount: number;
};
