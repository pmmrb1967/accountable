import { Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSession } from "../auth/session";
import { CANT_SIGN_IN, SignInError } from "../auth/types";
import { Field } from "../components/forms/Field";
import "../styles/sign-in.css";

/** Shown in place of every page until someone signs in (spec R63, R64, R70). */
export function SignIn() {
  const { signIn, ended, mode } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (problem) {
      setError(problem instanceof SignInError ? problem.message : CANT_SIGN_IN);
      setBusy(false);
    }
  }

  return (
    <main className="sign-in-page">
      <section className="sign-in-panel" aria-labelledby="sign-in-title">
        <div className="brand">
          <span className="brand-mark">
            <Check size={16} strokeWidth={3} aria-hidden />
          </span>
          Accountable
        </div>
        <h1 id="sign-in-title" className="sign-in-title">
          Sign in
        </h1>
        {ended && !error && (
          <p className="sign-in-ended" role="status">
            Your session ended. Sign in again.
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <form className="sign-in-form" onSubmit={submit} noValidate>
          <Field id="sign-in-email" label="Email">
            <input
              id="sign-in-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field id="sign-in-password" label="Password">
            <input
              id="sign-in-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <button
            type="submit"
            className="btn btn-primary sign-in-submit"
            disabled={busy}
          >
            Sign in
          </button>
        </form>
        <p className="sign-in-note">
          No account? Ask whoever runs Accountable to add you.
        </p>
        {mode === "local" && (
          <p className="sign-in-note">
            Local sign-in. Use sam@accountable.example with the password
            accountable.
          </p>
        )}
      </section>
    </main>
  );
}
