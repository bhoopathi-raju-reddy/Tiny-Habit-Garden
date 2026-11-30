import type {
  GardenHabit,
  GardenHabitInput,
  GoalOutcome,
} from "../logic/types";

export type AccountUser = {
  id: string;
  email: string;
  emailVerified: boolean;
  guestImportedAt: string | null;
  firstVerifiedSignIn: boolean;
};

export type AccountHabit = GardenHabit;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly canResendVerification = false,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      credentials: "include",
      headers,
    });
  } catch {
    throw new ApiError(
      "The account server is not reachable. Your guest garden is still safe on this device.",
      0,
    );
  }
  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const body =
      typeof payload === "object" && payload !== null
        ? (payload as Record<string, unknown>)
        : {};
    const message =
      typeof body.message === "string"
        ? body.message
        : response.status >= 500
          ? `The account server returned an unexpected error (HTTP ${response.status}). Please try again.`
          : `The account server couldn't process that request (HTTP ${response.status}). Please check the details and try again.`;
    throw new ApiError(
      message,
      response.status,
      body.canResendVerification === true,
    );
  }

  return payload as T;
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export const accountApi = {
  getMe(): Promise<{ user: AccountUser }> {
    return request("/auth/me");
  },
  signup(email: string, password: string): Promise<{ message: string }> {
    return post("/auth/signup", { email, password });
  },
  login(
    email: string,
    password: string,
  ): Promise<{ user: AccountUser }> {
    return post("/auth/login", { email, password });
  },
  logout(): Promise<void> {
    return post("/auth/logout", {});
  },
  verifyEmail(token: string): Promise<{ message: string }> {
    return post("/auth/verification/confirm", { token });
  },
  resendVerification(email: string): Promise<{ message: string }> {
    return post("/auth/verification/resend", { email });
  },
  requestPasswordReset(email: string): Promise<{ message: string }> {
    return post("/auth/password/forgot", { email });
  },
  resetPassword(token: string, password: string): Promise<{ message: string }> {
    return post("/auth/password/reset", { token, password });
  },
  getHabits(): Promise<{ habits: AccountHabit[] }> {
    return request("/habits");
  },
  createHabit(
    habit: string | GardenHabitInput,
  ): Promise<{ habit: AccountHabit }> {
    return post("/habits", typeof habit === "string" ? { name: habit } : habit);
  },
  replantHabit(
    id: string,
    habit: GardenHabitInput,
  ): Promise<{ habit: AccountHabit }> {
    return post(`/habits/${encodeURIComponent(id)}/replant`, habit);
  },
  setGoalOutcome(
    id: string,
    outcome: Exclude<GoalOutcome, "pending">,
    note: string,
  ): Promise<{ habit: AccountHabit }> {
    return post(`/habits/${encodeURIComponent(id)}/outcome`, {
      outcome,
      note,
    });
  },
  renameHabit(id: string, name: string): Promise<{ habit: AccountHabit }> {
    return request(`/habits/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    });
  },
  deleteHabit(id: string): Promise<void> {
    return request(`/habits/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  archiveHabit(id: string): Promise<{ habit: AccountHabit }> {
    return post(`/habits/${encodeURIComponent(id)}/archive`, {});
  },
  restoreHabit(id: string): Promise<{ habit: AccountHabit }> {
    return post(`/habits/${encodeURIComponent(id)}/restore`, {});
  },
  setCompletion(id: string, date: string, complete: boolean): Promise<void> {
    const method = complete ? "PUT" : "DELETE";
    return request(
      `/habits/${encodeURIComponent(id)}/completions/${encodeURIComponent(date)}`,
      { method },
    );
  },
  importGuestGarden(
    habits: GardenHabit[],
    growthTotals: Record<string, number>,
  ): Promise<{ imported: boolean; reason?: string }> {
    return post("/habits/import", { habits, growthTotals });
  },
};
