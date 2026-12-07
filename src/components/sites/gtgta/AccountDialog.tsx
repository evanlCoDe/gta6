"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAccount } from "./AccountProvider";
import styles from "./AccountDialog.module.css";

const noticeDismissedKey = "grand-theft-gta.account-notice-dismissed";
const noticeSound = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/assets/ui/confirm.wav`;

export type AccountDialogView = "sign-in" | "register" | "forgot";

type AccountNoticeProps = {
  hidden?: boolean;
  onOpen: (view: AccountDialogView) => void;
};

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function passwordIssues(password: string) {
  return [
    password.length >= 8,
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];
}

function passwordIsStrong(password: string) {
  return passwordIssues(password).every(Boolean);
}

export function AccountNotice({ hidden, onOpen }: AccountNoticeProps) {
  const { mode, ready, user } = useAccount();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return typeof window !== "undefined" && window.localStorage.getItem(noticeDismissedKey) === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (hidden || !ready || user || dismissed) return;
    const sound = new Audio(noticeSound);
    sound.volume = 0.18;
    sound.play().catch(() => {});
  }, [hidden, ready, user, dismissed]);

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(noticeDismissedKey, "true");
    } catch {
      return;
    }
  }

  if (hidden || !ready || dismissed || user) return null;

  return (
    <aside className={styles.notice} aria-labelledby="account-notice-title">
      <div className={styles.noticeHeading}>
        <h2 id="account-notice-title">Save Your Progress</h2>
        <button type="button" className={styles.close} aria-label="Close notification" onClick={dismiss}>
          ×
        </button>
      </div>
      <p>Sign in or create an account to securely save your trial progress and continue playing across devices.</p>
      {mode === "local-demo" && (
        <p className={styles.localNotice}>
          Cloud sync isn&apos;t configured; account data stays in this browser.
        </p>
      )}
      <div className={styles.noticeActions}>
        <button type="button" className={styles.primaryButton} onClick={() => { dismiss(); onOpen("sign-in"); }}>
          Sign In
        </button>
        <button type="button" className={styles.secondaryButton} onClick={() => { dismiss(); onOpen("register"); }}>
          Create Account
        </button>
        <button type="button" className={styles.guestButton} onClick={dismiss}>
          Continue as Guest
        </button>
      </div>
    </aside>
  );
}

type AccountDialogProps = {
  view: AccountDialogView | null;
  onClose: () => void;
  onViewChange: (view: AccountDialogView) => void;
};

export function AccountDialog({ view, onClose, onViewChange }: AccountDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { mode, register, requestPasswordReset, resetDemoPassword, signIn } = useAccount();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const isRegistration = view === "register";
  const isDemoReset = view === "forgot" && mode === "local-demo";
  const issues = passwordIssues(password);

  useEffect(() => {
    if (!view || !dialog.current) return;
    if (!dialog.current.open) dialog.current.showModal();
  }, [view]);

  function close() {
    if (dialog.current?.open) dialog.current.close();
    setError("");
    setMessage("");
    setPassword("");
    setConfirmation("");
    onClose();
  }

  function changeView(nextView: AccountDialogView) {
    setError("");
    setMessage("");
    setPassword("");
    setConfirmation("");
    onViewChange(nextView);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!isValidEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }

    if (view === "forgot" && !isDemoReset) {
      setPending(true);
      try {
        await requestPasswordReset(email);
        setMessage("If the account exists, a password reset email has been sent.");
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Could not send the reset email.");
      } finally {
        setPending(false);
      }
      return;
    }

    if (view === "sign-in") {
      if (!password) {
        setError("Enter your password.");
        return;
      }
    } else {
      if (!passwordIsStrong(password)) {
        setError("Choose a password that meets all the strength requirements.");
        return;
      }
      if (password !== confirmation) {
        setError("Passwords do not match.");
        return;
      }
    }

    setPending(true);
    try {
      if (view === "register") await register(email, password);
      else if (isDemoReset) {
        await resetDemoPassword(email, password);
        setMessage("Local test password updated. Sign in with the new password.");
        setPassword("");
        setConfirmation("");
        return;
      } else await signIn(email, password);
      close();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not complete the request.");
    } finally {
      setPending(false);
    }
  }

  if (!view) return null;

  const title = view === "register"
    ? "Create Account"
    : view === "forgot"
      ? "Reset Password"
      : "Sign In";

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="account-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <button type="button" className={styles.close} aria-label="Close account panel" onClick={close}>×</button>
      <div className={styles.dialogContent}>
        <h2 id="account-dialog-title">{title}</h2>
        {mode === "local-demo" && (
          <p className={styles.helpText}>
            Account data stays in this browser until cloud services are configured. Use a unique password;
            emailed password recovery is unavailable.
          </p>
        )}
        {view === "forgot" && isDemoReset && (
          <p className={styles.helpText}>
            No recovery email is sent until email services are configured.
          </p>
        )}
        <form className={styles.form} onSubmit={submit}>
          <label>
            Email address
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {(view === "sign-in" || isRegistration || isDemoReset) && (
            <label>
              {isDemoReset ? "New password" : isRegistration ? "New password" : "Password"}
              <span className={styles.passwordField}>
                <input
                  type={showPassword ? "text" : "password"}
                  name={isRegistration || isDemoReset ? "new-password" : "current-password"}
                  autoComplete={isRegistration || isDemoReset ? "new-password" : "current-password"}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button type="button" onClick={() => setShowPassword((shown) => !shown)}>
                  {showPassword ? "Hide" : "Show"}
                </button>
              </span>
            </label>
          )}
          {(isRegistration || isDemoReset) && (
            <label>
              Confirm password
              <input
                type={showPassword ? "text" : "password"}
                name="confirm-password"
                autoComplete="new-password"
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </label>
          )}
          {(isRegistration || isDemoReset) && (
            <ul className={styles.passwordRequirements} aria-label="Password requirements">
              {["At least 8 characters", "A lowercase letter", "An uppercase letter", "A number", "A symbol"].map((item, index) => (
                <li key={item} data-met={issues[index] || undefined}>{item}</li>
              ))}
            </ul>
          )}
          {error && <p className={styles.error} role="alert">{error}</p>}
          {message && <p className={styles.success} role="status">{message}</p>}
          <button type="submit" className={styles.primaryButton} disabled={pending}>
            {pending
              ? "Please wait…"
              : view === "register"
                ? "Create Account"
                : isDemoReset
                  ? "Reset Password"
                  : view === "forgot"
                    ? "Send Reset Email"
                    : "Sign In"}
          </button>
        </form>

        {view !== "forgot" && (
          <>
            {view === "sign-in" && (
              <button type="button" className={styles.textButton} onClick={() => changeView("forgot")}>
                Forgot Password?
              </button>
            )}
            {view === "register" ? (
              <p className={styles.switchPrompt}>
              Already have an account? <button type="button" onClick={() => changeView("sign-in")}>Sign In</button>
              </p>
            ) : (
              <p className={styles.switchPrompt}>
              New here? <button type="button" onClick={() => changeView("register")}>Create Account</button>
              </p>
            )}
          </>
        )}
        {view === "forgot" && (
          <p className={styles.switchPrompt}>
            Remembered it? <button type="button" onClick={() => changeView("sign-in")}>Back to Sign In</button>
          </p>
        )}
      </div>
    </dialog>
  );
}
