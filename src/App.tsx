import { useCallback, useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  HashRouter,
  Navigate,
  useLocation,
  useRoutes,
} from "react-router-dom";
import AccountPanel, { type AccountPage } from "./components/AccountPanel";
import EmptyState from "./components/EmptyState";
import ExpandedHabitTable from "./components/ExpandedHabitTable";
import ExpandedPaneDialog from "./components/ExpandedPaneDialog";
import Garden from "./components/Garden";
import HabitCard from "./components/HabitCard";
import HabitForm from "./components/HabitForm";
import Header from "./components/Header";
import MilestoneSummary from "./components/MilestoneSummary";
import WeeklySummary from "./components/WeeklySummary";
import { accountApi, ApiError, type AccountUser } from "./api/accountApi";
import { useAccountHabits } from "./hooks/useAccountHabits";
import { calculateStreak, isCompletedOn } from "./logic/habits";
import { evaluateHabitStatus } from "./logic/gardenLogic";
import { useHabits } from "./hooks/useHabits";
import type { HabitActionResult } from "./hooks/useHabits";
import type { GardenHabitInput } from "./logic/types";
import { useToday } from "./hooks/useToday";
import { useTimeOfDay } from "./hooks/useTimeOfDay";
import SiteNavigation, {
  DashboardPagesMenu,
} from "./components/SiteNavigation";
import SiteFooter from "./components/SiteFooter";
import { usePageTransitionNavigate } from "./components/TransitionLink";
import RouteEffects from "./components/RouteEffects";
import NotFoundPage from "./pages/NotFoundPage";
import GardenPage from "./pages/GardenPage";
import HabitsPage from "./pages/HabitsPage";
import AboutPage from "./pages/AboutPage";
import HowItWorksPage from "./pages/HowItWorksPage";
import HomePage from "./pages/HomePage";
import PlantsPage from "./pages/PlantsPage";
import { IS_STATIC_MODE } from "./utils/buildMode";

type AppPage = "garden" | AccountPage;
type ExpandedPane = "garden" | "tasks";

function getPagePath(page: AppPage): string {
  if (page === "garden") return "/app";
  if (page === "signup") return "/signup";
  if (page === "forgot") return "/forgot";
  if (page === "verify") return "/verify";
  if (page === "reset") return "/reset";
  return "/login";
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Please sign in before using account features.";
    }
    if (error.status === 429) {
      return "Please wait a few minutes and try again.";
    }
  }
  return error instanceof Error
    ? error.message
    : "We couldn't save that change just now. Please try again.";
}

function RoutedApp() {
  const [announcement, setAnnouncement] = useState("");
  const [notice, setNotice] = useState("");
  const [addHabitOpen, setAddHabitOpen] = useState(false);
  const [expandedPane, setExpandedPane] = useState<ExpandedPane | null>(null);
  const [accountUser, setAccountUser] = useState<AccountUser | null>(null);
  const [authLoading, setAuthLoading] = useState(!IS_STATIC_MODE);
  const [authIssue, setAuthIssue] = useState("");
  const [importError, setImportError] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const importAttemptedFor = useRef<string | null>(null);
  const today = useToday();
  const timeOfDay = useTimeOfDay();
  const location = useLocation();
  const routerNavigate = usePageTransitionNavigate();
  const isDashboardPage = location.pathname === "/app";
  const hasSiteFooter = ["/", "/how-it-works", "/about", "/plants"].includes(
    location.pathname,
  );
  const guestGarden = useHabits();
  const accountGarden = useAccountHabits(accountUser?.id ?? null);
  const habits = accountUser ? accountGarden.habits : guestGarden.habits;
  const activeHabits = habits.filter(
    (habit) =>
      !habit.archivedAt &&
      evaluateHabitStatus(habit, today).status === "active",
  );
  const activeSavingsExists = activeHabits.some(
    (habit) => habit.kind === "savings",
  );
  const taskSections = [
    {
      id: "easy",
      title: "Easy",
      items: activeHabits.filter(
        (habit) => habit.kind === "habit" && habit.difficulty === "easy",
      ),
    },
    {
      id: "medium",
      title: "Medium",
      items: activeHabits.filter(
        (habit) => habit.kind === "habit" && habit.difficulty === "medium",
      ),
    },
    {
      id: "hard",
      title: "Hard",
      items: activeHabits.filter(
        (habit) => habit.kind === "habit" && habit.difficulty === "hard",
      ),
    },
    {
      id: "savings",
      title: "Savings",
      items: activeHabits.filter((habit) => habit.kind === "savings"),
    },
  ];
  const expandedPaneTrigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (addHabitOpen) {
      requestAnimationFrame(() => {
        document.getElementById("habit-name")?.focus();
      });
    }
  }, [addHabitOpen]);

  useEffect(() => {
    if (!expandedPane) {
      if (isDashboardPage) expandedPaneTrigger.current?.focus();
      expandedPaneTrigger.current = null;
    }
  }, [expandedPane, isDashboardPage]);

  useEffect(() => {
    if (!isDashboardPage) setExpandedPane(null);
  }, [isDashboardPage]);

  useEffect(() => {
    if (IS_STATIC_MODE) return;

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

  const navigate = useCallback((nextPage: AppPage, nextNotice = "") => {
    routerNavigate(getPagePath(nextPage));
    setNotice(nextNotice);
  }, [routerNavigate]);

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
    const habit = habits.find((item) => item.id === habitId);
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

  async function handleToggleHabitDate(habitId: string, date: string): Promise<void> {
    if (accountUser) {
      await accountGarden.toggleCompletionDate(habitId, date);
    } else {
      guestGarden.toggleCompletionDate(habitId, date);
    }
  }

  async function handleAddHabit(
    input: GardenHabitInput,
  ): Promise<HabitActionResult> {
    const result = await (accountUser
      ? accountGarden.addHabit(input)
      : guestGarden.addHabit(input));
    if (!result.error) setAddHabitOpen(false);
    return result;
  }

  function handleArchiveHabit(id: string): Promise<HabitActionResult> | HabitActionResult {
    return accountUser
      ? accountGarden.archiveHabit(id)
      : guestGarden.archiveHabit(id);
  }

  function handleRestoreHabit(id: string): Promise<HabitActionResult> | HabitActionResult {
    return accountUser
      ? accountGarden.restoreHabit(id)
      : guestGarden.restoreHabit(id);
  }

  function openExpandedPane(
    pane: ExpandedPane,
    trigger: HTMLButtonElement,
  ) {
    expandedPaneTrigger.current = trigger;
    setExpandedPane(pane);
  }

  function closeExpandedPane() {
    setExpandedPane(null);
  }

  function focusHabitInput() {
    setExpandedPane(null);
    if (!isDashboardPage) routerNavigate("/app");
    setAddHabitOpen(true);
  }

  function loadExampleHabits() {
    if (accountUser) {
      void accountGarden.loadExamples();
    } else {
      guestGarden.loadExamples();
    }
  }

  const token = new URLSearchParams(location.search).get("token") ?? "";
  const accountControl = IS_STATIC_MODE ? (
    <span className="accounts-coming-soon" role="note">
      Accounts are coming soon
    </span>
  ) : accountUser ? (
    <details className="account-menu">
      <summary aria-label={`Account menu for ${accountUser.email}`}>
        Account
      </summary>
      <div className="account-menu-popover">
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
    </details>
  ) : (
    <button
      className="button button-soft"
      type="button"
      onClick={() => navigate("login")}
    >
      Sign in
    </button>
  );

  function renderAccountPage(accountPage: AccountPage) {
    return (
      <AccountPanel
        page={accountPage}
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
    );
  }

  function renderAccountRoute(accountPage: AccountPage) {
    return IS_STATIC_MODE
      ? <Navigate to="/" replace />
      : renderAccountPage(accountPage);
  }

  const route = useRoutes([
    {
      path: "/",
      element: <HomePage habits={habits} today={today} />,
    },
    { path: "/app", element: null },
    {
      path: "/garden",
      element: (
        <GardenPage
          habits={habits}
          today={today}
          timeOfDay={timeOfDay}
          storageOwnerId={accountUser?.id ?? null}
          onPlantFirstHabit={focusHabitInput}
          onToggleToday={handleToggleToday}
          onArchive={handleArchiveHabit}
          onRestore={handleRestoreHabit}
        />
      ),
    },
    {
      path: "/habits",
      element: (
        <HabitsPage
          habits={activeHabits}
          exportHabits={habits}
          today={today}
          onPlantFirstHabit={focusHabitInput}
          onTryExamples={loadExampleHabits}
          onToggleToday={handleToggleToday}
          onRename={(habitId, name) =>
            accountUser
              ? accountGarden.renameHabit(habitId, name)
              : guestGarden.renameHabit(habitId, name)
          }
          onDelete={handleDelete}
        />
      ),
    },
    { path: "/plants", element: <PlantsPage /> },
    { path: "/how-it-works", element: <HowItWorksPage /> },
    { path: "/about", element: <AboutPage /> },
    { path: "/login", element: renderAccountRoute("login") },
    { path: "/signup", element: renderAccountRoute("signup") },
    { path: "/forgot", element: renderAccountRoute("forgot") },
    { path: "/forgot-password", element: renderAccountRoute("forgot") },
    { path: "/verify", element: renderAccountRoute("verify") },
    { path: "/reset", element: renderAccountRoute("reset") },
    { path: "/reset-password", element: renderAccountRoute("reset") },
    { path: "*", element: <NotFoundPage /> },
  ]);

  return (
    <div
      className={`app-shell ${isDashboardPage ? "app-shell-dashboard" : "app-shell-pages"}`}
      data-page={isDashboardPage ? "garden" : location.pathname.slice(1) || "home"}
      data-time-of-day={timeOfDay}
    >
      <RouteEffects />
      <a
        className="skip-link"
        href="#page-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("page-content")?.focus();
        }}
      >
        Skip to content
      </a>
      {isDashboardPage ? (
        <Header
          today={today}
          accountControl={accountControl}
          navigationControl={<DashboardPagesMenu />}
        />
      ) : (
        <SiteNavigation accountControl={accountControl} />
      )}
      {isDashboardPage ? authLoading ? (
        <main className="garden-loading" id="page-content" tabIndex={-1} role="status">
          <h1 className="sr-only" id="page-title" tabIndex={-1}>
            Quick Dashboard
          </h1>
          Opening your garden…
        </main>
      ) : accountUser && accountGarden.isLoading ? (
        <main className="garden-loading" id="page-content" tabIndex={-1} role="status">
          <h1 className="sr-only" id="page-title" tabIndex={-1}>
            Quick Dashboard
          </h1>
          Bringing your garden together…
        </main>
      ) : (
        <>
          <div className="add-habit-area">
            {addHabitOpen ? (
              <HabitForm
                onAdd={handleAddHabit}
                onCancel={() => setAddHabitOpen(false)}
                savingsExists={activeSavingsExists}
              />
            ) : (
              <button
                className="add-habit-collapsed"
                type="button"
                onClick={() => setAddHabitOpen(true)}
              >
                <span className="add-habit-plus" aria-hidden="true">
                  +
                </span>
                <span>What small habit do you want to grow?</span>
                <span className="add-habit-action">Add a habit</span>
              </button>
            )}
          </div>
          <main className="dashboard-main" id="page-content" tabIndex={-1}>
            {(authIssue ||
              importError ||
              (accountUser
                ? accountGarden.error
                : guestGarden.storageIssue?.message)) && (
              <div className="storage-note" role="status">
                <span>
                  {importError ||
                    (accountUser
                      ? accountGarden.error
                      : guestGarden.storageIssue?.message) ||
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
            <div className="dashboard-grid">
              <section className="dashboard-pane task-pane">
                <div className="pane-header">
                  <div>
                    <p className="eyebrow">Small steps, gathered here</p>
                    <h1 id="page-title" tabIndex={-1}>
                      Your tiny habits
                    </h1>
                  </div>
                  <button
                    className="pane-expand-button"
                    type="button"
                    aria-label="Expand task list to full screen"
                    onClick={(event) =>
                      openExpandedPane("tasks", event.currentTarget)
                    }
                  >
                    Expand
                  </button>
                </div>
                <div className="task-list-scroll">
                  {activeHabits.length === 0 ? (
                    <EmptyState
                      onPlantFirstHabit={focusHabitInput}
                      onTryExamples={loadExampleHabits}
                    />
                  ) : (
                    taskSections.map(({ id, title, items }) => {
                      return (
                        <section
                          className="task-difficulty-section"
                          aria-label={
                            id === "savings"
                              ? "Savings goals"
                              : `${title} habits`
                          }
                          key={id}
                        >
                          <h3 className="task-difficulty-heading">
                            {title}
                            <span>{items.length}</span>
                          </h3>
                          {items.length === 0 ? (
                            <p className="task-group-empty">
                              <span role="status">
                                {id === "savings"
                                  ? "No savings rose yet."
                                  : `No ${id} habits yet.`}
                              </span>
                            </p>
                          ) : (
                            <div className="task-habit-list">
                              {items.map((habit) => (
                                <HabitCard
                                  key={habit.id}
                                  habit={habit}
                                  today={today}
                                  streak={calculateStreak(habit, today)}
                                  onToggleToday={() =>
                                    handleToggleToday(habit.id)
                                  }
                                  onRename={(name) =>
                                    accountUser
                                      ? accountGarden.renameHabit(
                                          habit.id,
                                          name,
                                        )
                                      : guestGarden.renameHabit(habit.id, name)
                                  }
                                  onDelete={() =>
                                    handleDelete(habit.id, habit.name)
                                  }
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
                                      ? accountGarden.replantHabit(
                                          habit.id,
                                          input,
                                        )
                                      : guestGarden.replantHabit(
                                          habit.id,
                                          input,
                                        )
                                  }
                                  onPause={() =>
                                    accountUser
                                      ? accountGarden.pauseHabit(habit.id)
                                      : guestGarden.pauseHabit(habit.id)
                                  }
                                  onResume={() =>
                                    accountUser
                                      ? accountGarden.resumeHabit(habit.id)
                                      : guestGarden.resumeHabit(habit.id)
                                  }
                                  onTogglePastDay={(date) =>
                                    handleToggleHabitDate(habit.id, date)
                                  }
                                />
                              ))}
                            </div>
                          )}
                        </section>
                      );
                    })
                  )}
                </div>
              </section>
              <div className="dashboard-pane garden-pane">
                <Garden
                  habits={habits}
                  today={today}
                  timeOfDay={timeOfDay}
                  storageOwnerId={accountUser?.id ?? null}
                  onPlantFirstHabit={focusHabitInput}
                  onToggleToday={handleToggleToday}
                  onExpand={(trigger) =>
                    openExpandedPane("garden", trigger)
                  }
                />
                <WeeklySummary habits={activeHabits} today={today} />
                <MilestoneSummary
                  habits={activeHabits}
                  today={today}
                  onSeeAll={(trigger) => openExpandedPane("tasks", trigger)}
                />
              </div>
            </div>
          </main>
          {expandedPane === "garden" && (
            <ExpandedPaneDialog
              title="Your garden"
              openFullPageHref="/garden"
              onClose={closeExpandedPane}
            >
              <div className="expanded-garden">
                <Garden
                  habits={habits}
                  today={today}
                  timeOfDay={timeOfDay}
                  storageOwnerId={accountUser?.id ?? null}
                  onPlantFirstHabit={focusHabitInput}
                  onToggleToday={handleToggleToday}
                  allowMapView
                  fullScreen
                  onArchive={handleArchiveHabit}
                  onRestore={handleRestoreHabit}
                />
              </div>
            </ExpandedPaneDialog>
          )}
          {expandedPane === "tasks" && (
            <ExpandedPaneDialog
              title="All garden tasks"
              openFullPageHref="/habits"
              onClose={closeExpandedPane}
            >
              <ExpandedHabitTable
                habits={activeHabits}
                today={today}
                onPlantFirstHabit={focusHabitInput}
                onTryExamples={loadExampleHabits}
                onToggleToday={handleToggleToday}
                onRename={(habitId, name) =>
                  accountUser
                    ? accountGarden.renameHabit(habitId, name)
                    : guestGarden.renameHabit(habitId, name)
                }
                onDelete={handleDelete}
              />
            </ExpandedPaneDialog>
          )}
        </>
      ) : (
        <>
          {route}
          {hasSiteFooter && <SiteFooter />}
        </>
      )}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <div className="garden-transition-overlay" aria-hidden="true">
        <span className="garden-transition-sprout" />
      </div>
    </div>
  );
}

export default function App() {
  const Router = IS_STATIC_MODE ? HashRouter : BrowserRouter;

  return (
    <Router>
      <RoutedApp />
    </Router>
  );
}
