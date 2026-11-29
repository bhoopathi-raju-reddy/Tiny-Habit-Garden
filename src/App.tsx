import { useCallback, useEffect, useRef, useState } from "react";
import AccountPanel, { type AccountPage } from "./components/AccountPanel";
import EmptyState from "./components/EmptyState";
import Garden from "./components/Garden";
import HabitCard from "./components/HabitCard";
import HabitForm from "./components/HabitForm";
import Header from "./components/Header";
import MilestoneSummary from "./components/MilestoneSummary";
import WeeklySummary from "./components/WeeklySummary";
import { accountApi, ApiError, type AccountUser } from "./api/accountApi";
import { useAccountHabits } from "./hooks/useAccountHabits";
import { calculateStreak, isCompletedOn } from "./logic/habits";
import { useHabits } from "./hooks/useHabits";
import { useToday } from "./hooks/useToday";
import { useTimeOfDay } from "./hooks/useTimeOfDay";

type AppPage = "garden" | AccountPage;

function getPage(pathname: string): AppPage {
  if (pathname === "/signup") return "signup";
  if (pathname === "/forgot-password") return "forgot";
  if (pathname === "/verify") return "verify";
  if (pathname === "/reset-password") return "reset";
  if (pathname === "/login") return "login";
  return "garden";
}

function getPagePath(page: AppPage): string {
  if (page === "garden") return "/";
  if (page === "signup") return "/signup";
  if (page === "forgot") return "/forgot-password";
  if (page === "verify") return "/verify";
  if (page === "reset") return "/reset-password";
  return "/login";
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Your garden couldn't be synced. Please try again.";
}

export default function App() {
  const [announcement, setAnnouncement] = useState("");
  const [page, setPage] = useState<AppPage>(() => getPage(window.location.pathname));
  const [notice, setNotice] = useState("");
  const [accountUser, setAccountUser] = useState<AccountUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authIssue, setAuthIssue] = useState("");
  const [importError, setImportError] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const importAttemptedFor = useRef<string | null>(null);
  const today = useToday();
  const timeOfDay = useTimeOfDay();
  const guestGarden = useHabits();
  const accountGarden = useAccountHabits(accountUser?.id ?? null);

  useEffect(() => {
    let active = true;
    accountApi
      .getMe()
      .then(({ user }) => {
        if (active) setAccountUser(user);
      })
      .catch((error: unknown) => {
        if (active && (!(error instanceof ApiError) || error.status !== 401)) {
          setAuthIssue(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handlePopState() {
      setPage(getPage(window.location.pathname));
      setNotice("");
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback((nextPage: AppPage, nextNotice = "") => {
    window.history.pushState({}, "", getPagePath(nextPage));
    setPage(nextPage);
    setNotice(nextNotice);
  }, []);

  const attemptGuestImport = useCallback(async () => {
    if (
      !accountUser?.firstVerifiedSignIn ||
      accountUser.guestImportedAt ||
      guestGarden.habits.length === 0
    ) {
      return;
    }

    setIsImporting(true);
    setImportError("");
    try {
      const result = await accountApi.importGuestGarden(
        guestGarden.habits,
        guestGarden.growthTotals,
      );
      if (!result.imported && result.reason !== "already-imported") {
        throw new Error(
          result.reason === "garden-not-empty"
            ? "Your account garden already has habits, so the guest garden was left unchanged."
            : "Your guest garden could not be imported yet. It is still safe on this device.",
        );
      }

      const current = await accountApi.getMe();
      setAccountUser(current.user);
      await accountGarden.reload();
    } catch (error) {
      setImportError(getErrorMessage(error));
    } finally {
      setIsImporting(false);
    }
  }, [
    accountGarden.reload,
    accountUser,
    guestGarden.growthTotals,
    guestGarden.habits,
  ]);

  useEffect(() => {
    if (
      !accountUser?.firstVerifiedSignIn ||
      accountUser.guestImportedAt ||
      guestGarden.habits.length === 0 ||
      importAttemptedFor.current === accountUser.id
    ) {
      return;
    }

    importAttemptedFor.current = accountUser.id;
    void attemptGuestImport();
  }, [accountUser, attemptGuestImport, guestGarden.habits.length]);

  async function handleLogin(email: string, password: string): Promise<void> {
    const result = await accountApi.login(email, password);
    setAccountUser(result.user);
    setImportError("");
    setAuthIssue("");
    importAttemptedFor.current = null;
    navigate("garden");
  }

  async function handleSignup(
    email: string,
    password: string,
  ): Promise<string> {
    const result = await accountApi.signup(email, password);
    return result.message;
  }

  async function handleLogout(): Promise<void> {
    try {
      await accountApi.logout();
    } catch (error) {
      setAuthIssue(getErrorMessage(error));
    } finally {
      accountGarden.clear();
      setAccountUser(null);
      setImportError("");
      importAttemptedFor.current = null;
      navigate("garden");
    }
  }

  function handleDelete(id: string, name: string): void | Promise<void> {
    const confirmed = window.confirm(
      `Remove “${name}” from your garden? Its check-in history will be removed too.`,
    );
    if (!confirmed) return;
    return accountUser
      ? accountGarden.deleteHabit(id)
      : guestGarden.deleteHabit(id);
  }

  async function handleToggleToday(habitId: string): Promise<void> {
    const habit = (accountUser ? accountGarden.habits : guestGarden.habits).find(
      (item) => item.id === habitId,
    );
    if (!habit) return;
    const completing = !isCompletedOn(habit, today);

    try {
      if (accountUser) {
        await accountGarden.toggleToday(habitId);
      } else {
        guestGarden.toggleToday(habitId);
      }
      setAnnouncement(
        completing
          ? `${habit.name} completed for today. Lovely work.`
          : `${habit.name} marked as not done today.`,
      );
    } catch {
      setAnnouncement("That check-in couldn't be saved just now. Please try again.");
    }
  }

  function focusHabitInput() {
    document.getElementById("habit-name")?.focus();
  }

  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  const accountControl = accountUser ? (
    <div className="account-control">
      <span className="account-email" title={accountUser.email}>
        {accountUser.email}
      </span>
      <button
        className="button button-soft"
        type="button"
        disabled={isImporting}
        onClick={() => void handleLogout()}
      >
        Sign out
      </button>
    </div>
  ) : (
    <button
      className="button button-soft"
      type="button"
      onClick={() => navigate("login")}
    >
      Sign in or sync
    </button>
  );

  return (
    <div className="app-shell" data-time-of-day={timeOfDay}>
      <Header today={today} accountControl={accountControl} />
      {page !== "garden" ? (
        <AccountPanel
          page={page}
          token={token}
          notice={notice}
          onNavigate={(nextPage, nextNotice) =>
            navigate(nextPage, nextNotice)
          }
          onLogin={handleLogin}
          onSignup={handleSignup}
          onForgot={async (email) =>
            (await accountApi.requestPasswordReset(email)).message
          }
          onResendVerification={async (email) =>
            (await accountApi.resendVerification(email)).message
          }
          onVerify={async (verificationToken) => {
            await accountApi.verifyEmail(verificationToken);
          }}
          onResetPassword={async (resetToken, password) => {
            await accountApi.resetPassword(resetToken, password);
          }}
        />
      ) : authLoading ? (
        <main className="garden-loading" role="status">
          Opening your garden…
        </main>
      ) : accountUser && accountGarden.isLoading ? (
        <main className="garden-loading" role="status">
          Bringing your garden together…
        </main>
      ) : (
        <>
          {(authIssue ||
            importError ||
            (accountUser ? accountGarden.error : guestGarden.storageIssue?.message)) && (
            <div className="storage-note" role="status">
              <span>
                {importError ||
                  (accountUser ? accountGarden.error : guestGarden.storageIssue?.message) ||
                  authIssue}
              </span>
              {importError && accountUser?.firstVerifiedSignIn && (
                <button
                  className="text-button"
                  type="button"
                  disabled={isImporting}
                  onClick={() => void attemptGuestImport()}
                >
                  {isImporting ? "Importing…" : "Try importing again"}
                </button>
              )}
            </div>
          )}
          {accountUser && importError && guestGarden.habits.length > 0 && (
            <p className="account-guest-note">
              Your local guest garden is still saved on this device.
            </p>
          )}
          <main>
            {(accountUser ? accountGarden.habits : guestGarden.habits).length ===
            0 ? (
              <div className="empty-layout">
                <EmptyState
                  onPlantFirstHabit={focusHabitInput}
                  onTryExamples={() =>
                    accountUser
                      ? void accountGarden.loadExamples()
                      : guestGarden.loadExamples()
                  }
                />
                <HabitForm
                  onAdd={
                    accountUser
                      ? accountGarden.addHabit
                      : guestGarden.addHabit
                  }
                />
              </div>
            ) : (
              <>
                <div className="overview-grid">
                  <Garden
                    habits={
                      accountUser ? accountGarden.habits : guestGarden.habits
                    }
                    growthTotals={
                      accountUser
                        ? accountGarden.growthTotals
                        : guestGarden.growthTotals
                    }
                    today={today}
                  />
                  <WeeklySummary
                    habits={
                      accountUser ? accountGarden.habits : guestGarden.habits
                    }
                    today={today}
                  />
                  <MilestoneSummary
                    habits={
                      accountUser ? accountGarden.habits : guestGarden.habits
                    }
                    growthTotals={
                      accountUser
                        ? accountGarden.growthTotals
                        : guestGarden.growthTotals
                    }
                    today={today}
                  />
                </div>
                <div className="habit-section-heading">
                  <div>
                    <h2>Your tiny habits</h2>
                    <p>Every check-in is a little bit of care.</p>
                  </div>
                  <HabitForm
                    onAdd={
                      accountUser
                        ? accountGarden.addHabit
                        : guestGarden.addHabit
                    }
                  />
                </div>
                <section className="habit-grid" aria-label="Your habits">
                  {(accountUser
                    ? accountGarden.habits
                    : guestGarden.habits
                  ).map((habit) => (
                    <HabitCard
                      key={habit.id}
                      habit={habit}
                      growthTotal={
                        (accountUser
                          ? accountGarden.growthTotals
                          : guestGarden.growthTotals)[habit.id] ?? 0
                      }
                      today={today}
                      streak={calculateStreak(habit, today)}
                      onToggleToday={() => handleToggleToday(habit.id)}
                      onRename={(name) =>
                        accountUser
                          ? accountGarden.renameHabit(habit.id, name)
                          : guestGarden.renameHabit(habit.id, name)
                      }
                      onDelete={() => handleDelete(habit.id, habit.name)}
                      onSetGoalOutcome={(outcome, note) =>
                        accountUser
                          ? accountGarden.setGoalOutcome(
                              habit.id,
                              outcome,
                              note,
                            )
                          : guestGarden.setGoalOutcome(
                              habit.id,
                              outcome,
                              note,
                            )
                      }
                      onReplant={(input) =>
                        accountUser
                          ? accountGarden.replantHabit(habit.id, input)
                          : guestGarden.replantHabit(habit.id, input)
                      }
                    />
                  ))}
                </section>
                <p className="sr-only" aria-live="polite" aria-atomic="true">
                  {announcement}
                </p>
              </>
            )}
          </main>
        </>
      )}
    </div>
  );
}
