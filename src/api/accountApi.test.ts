import { afterEach, describe, expect, it, vi } from "vitest";
import { accountApi, ApiError } from "./accountApi";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("accountApi error responses", () => {
  it("explains an unreadable server error with its status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("<html>Bad Gateway</html>", {
          status: 502,
          headers: { "Content-Type": "text/html" },
        }),
      ),
    );

    await expect(accountApi.createHabit("Drink water")).rejects.toMatchObject({
      message:
        "The account server returned an unexpected error (HTTP 502). Please try again.",
      status: 502,
    } satisfies Partial<ApiError>);
  });
});
