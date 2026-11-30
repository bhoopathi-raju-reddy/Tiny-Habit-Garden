import { useEffect, useRef, useState, type FormEvent } from "react";

export type AccountPage =
  | "login"
  | "signup"
  | "forgot"
  | "verify"
  | "reset";

type AccountPanelProps = {
  page: AccountPage;
  token: string;
  notice: string;
  onNavigate: (page: AccountPage, notice?: string) => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onSignup: (email: string, password: string) => Promise<string>;
  onForgot: (email: string) => Promise<string>;
  onResendVerification: (email: string) => Promise<string>;
  onVerify: (token: string) => Promise<void>;
  onResetPassword: (token: string, password: string) => Promise<void>;
};

const pageText: Record<
  AccountPage,
  { title: string; description: string }
> = {
  login: {
    title: "Welcome back",
    description: "Sign in to tend your garden on any of your devices.",
  },
  signup: {
    title: "Create your garden account",
    description: "Your garden can follow you from device to device.",
  },
  forgot: {
    title: "Find your way back",
    description: "We'll send a password reset link if an account is found.",
  },
  verify: {
    title: "Verify your email",
    description: "One quick step helps keep your garden safe.",
  },
  reset: {
    title: "Choose a new password",
    description: "A fresh password will help you get back to your garden.",
  },
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

function canResend(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "canResendVerification" in error &&
    error.canResendVerification === true
  );
}

export default function AccountPanel({
  page,
  token,
  notice,
  onNavigate,
  onLogin,
  onSignup,
  onForgot,
  onResendVerification,
  onVerify,
  onResetPassword,
}: AccountPanelProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState(notice);
  const [showResend, setShowResend] = useState(false);
  const [verificationComplete, setVerificationComplete] = useState(false);
  const verificationStartedFor = useRef<string | null>(null);

  useEffect(() => {
    setErrorMessage("");
    setStatusMessage(notice);
    setShowResend(false);
    setVerificationComplete(false);
  }, [page, notice]);

  async function handleVerify(): Promise<void> {
    if (!token) {
      setErrorMessage(
        "This verification link is incomplete. You can request another one from the sign-in page.",
      );
      return;
    }

    setBusy(true);
    setErrorMessage("");
    setVerificationComplete(false);
    try {
      await onVerify(token);
      setVerificationComplete(true);
      setStatusMessage("Your email is verified. You can sign in whenever you're ready.");
    } catch (error) {
      setVerificationComplete(false);
      setErrorMessage(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (page !== "verify" || verificationStartedFor.current === token) return;
    verificationStartedFor.current = token;
    void handleVerify();
  }, [page, token]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    setShowResend(false);

    try {
      if (page === "login") {
        await onLogin(email, password);
      } else if (page === "signup") {
        const result = await onSignup(email, password);
        setStatusMessage(result);
      } else if (page === "forgot") {
        const result = await onForgot(email);
        setStatusMessage(result);
      } else if (page === "reset") {
        await onResetPassword(token, password);
        onNavigate("login", "Your password has been updated. You can now sign in.");
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      if (canResend(error)) {
        setShowResend(true);
        setStatusMessage("You can request a fresh verification link below.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleResendVerification() {
    setBusy(true);
    setErrorMessage("");
    try {
      const result = await onResendVerification(email);
      setStatusMessage(result);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const text = pageText[page];
  const showEmail = page === "login" || page === "signup" || page === "forgot";
  const showPassword = page === "login" || page === "signup" || page === "reset";

  return (
    <main className="account-layout" id="page-content" tabIndex={-1}>
      <section className="account-panel panel" aria-labelledby="page-title">
        <p className="eyebrow">A little garden, wherever you go</p>
        <h1 id="page-title" tabIndex={-1}>
          {text.title}
        </h1>
        <p className="account-description">{text.description}</p>

        {(page === "login" ||
          page === "signup" ||
          page === "forgot" ||
          page === "reset") && (
          <form className="account-form" onSubmit={handleSubmit}>
            {showEmail && (
              <label>
                Email address
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
            )}
            {showPassword && (
              <label>
                {page === "reset" ? "New password" : "Password"}
                <input
                  type="password"
                  name="password"
                  autoComplete={
                    page === "login" ? "current-password" : "new-password"
                  }
                  minLength={10}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                {(page === "signup" || page === "reset") && (
                  <span className="account-help">
                    Choose 10 to 128 characters.
                  </span>
                )}
              </label>
            )}
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy
                ? "One moment…"
                : page === "login"
                  ? "Sign in"
                  : page === "signup"
                    ? "Create account"
                    : page === "forgot"
                      ? "Send reset link"
                      : "Save new password"}
            </button>
          </form>
        )}

        {page === "verify" && (busy || verificationComplete) && (
          <div className="verification-status" role="status" aria-live="polite">
            {busy
              ? "Checking your link…"
              : "Your garden is ready when you are."}
          </div>
        )}

        {errorMessage && (
          <p className="form-message form-message-error" role="alert">
            {errorMessage}
          </p>
        )}
        {statusMessage && (
          <p className="form-message account-status" role="status">
            {statusMessage}
          </p>
        )}

        {page === "login" && showResend && (
          <button
            className="text-button account-resend"
            type="button"
            disabled={busy || !email}
            onClick={() => void handleResendVerification()}
          >
            Resend verification email
          </button>
        )}

        <nav className="account-links" aria-label="Account options">
          {page === "login" && (
            <>
              <button
                className="text-button"
                type="button"
                onClick={() => onNavigate("forgot")}
              >
                Forgot password?
              </button>
              <span>New here?</span>
              <button
                className="text-button"
                type="button"
                onClick={() => onNavigate("signup")}
              >
                Create an account
              </button>
            </>
          )}
          {page === "signup" && (
            <>
              <span>Already have an account?</span>
              <button
                className="text-button"
                type="button"
                onClick={() => onNavigate("login")}
              >
                Sign in
              </button>
            </>
          )}
          {(page === "forgot" || page === "verify" || page === "reset") && (
            <button
              className="text-button"
              type="button"
              onClick={() => onNavigate("login")}
            >
              Back to sign in
            </button>
          )}
        </nav>
      </section>
    </main>
  );
}
