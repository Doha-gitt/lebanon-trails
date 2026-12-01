import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { FormError, FormField, inputClass } from "../components/FormField";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Set by the Register page after a new account is created
  const registeredEmail = location.state?.registeredEmail;
  // Set by RequireAuth (or the join button) when a page needs an account first
  const from = location.state?.from;

  const [email, setEmail] = useState(registeredEmail ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChangeEmail = (e) => {
    if (error) setError("");
    setEmail(e.target.value);
  };

  const handleChangePassword = (e) => {
    if (error) setError("");
    setPassword(e.target.value);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Please enter both email and password.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from ?? "/trails", { replace: Boolean(from) });
    } catch (err) {
      setError(err.message); // the server's message, e.g. "Invalid email or password"
      setSubmitting(false);
    }
  };

  return (
    <div className="surface mx-auto mt-14 max-w-md p-8">
      <h1 className="display-md mb-7">Log in</h1>

      {registeredEmail && !error && (
        <p
          role="status"
          className="mb-5 border-l-2 border-olive bg-olive/10 px-4 py-3 text-sm dark:border-limestone"
        >
          Your account is ready. Log in with your new password.
        </p>
      )}
      {from && !registeredEmail && !error && (
        <p
          role="status"
          className="mb-5 rounded border border-olive/40 bg-olive/10 px-4 py-3"
        >
          Please log in to continue.
        </p>
      )}
      <FormError message={error} />

      <form onSubmit={handleLogin} noValidate className="space-y-4">
        <FormField id="login-email" label="Email address">
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={handleChangeEmail}
            className={inputClass}
            placeholder="user@example.com"
          />
        </FormField>
        <FormField id="login-password" label="Password">
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={handleChangePassword}
            className={inputClass}
          />
        </FormField>
        <button
          type="submit"
          disabled={submitting}
          className="btn btn-primary w-full"
        >
          {submitting ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm">
        Don't have an account?{" "}
        <Link
          to="/register"
          state={{ from }}
          className="font-semibold underline underline-offset-4"
        >
          Register here
        </Link>
      </p>
      <p className="mt-2 text-center text-sm opacity-75">
        Demo account: doha@example.com, password trails123
      </p>
    </div>
  );
}
