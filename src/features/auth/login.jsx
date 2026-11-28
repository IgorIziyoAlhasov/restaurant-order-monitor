"use client";
import { useState } from "react";
import { PreferencesControls } from "../../components/preferences-controls";
import { usePreferences } from "../../locales/preferences";

export function Login({ enabled, live }) {
  const { copy } = usePreferences();
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  async function login(credentials) {
    setPending(true);
    setError(false);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      if (!response.ok) throw new Error();
      window.location.replace("/");
    } catch {
      setError(true);
      setPending(false);
    }
  }
  return (
    <>
      <header className="site-header">
        <strong>{copy.title}</strong>
        <PreferencesControls />
      </header>
      <main>
        <h1>{copy.signIn}</h1>
        <p>
          {enabled ? copy.demoLogin : live ? copy.staffLogin : copy.unavailable}
        </p>
        {enabled && (
          <div className="preferences">
            <button disabled={pending} onClick={() => login({ id: "manager" })}>
              {copy.manager}
            </button>
            <button disabled={pending} onClick={() => login({ id: "kitchen" })}>
              {copy.kitchen}
            </button>
          </div>
        )}
        {live && (
          <form
            className="preferences"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              login({
                email: form.get("email"),
                password: form.get("password"),
              });
            }}
          >
            <label>
              {copy.email}
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
              />
            </label>
            <label>
              {copy.password}
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button disabled={pending}>{copy.signIn}</button>
          </form>
        )}
        {error && <p role="alert">{copy.authError}</p>}
      </main>
    </>
  );
}
