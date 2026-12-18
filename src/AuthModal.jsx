import React, { useEffect, useState } from "react";
import { authAPI } from "./api";
import { useAuth } from "./AuthContext";
import ZgenLogo from "./ZgenLogo";

export default function AuthModal() {
  const { authModalOpen, setAuthModalOpen, setSession } = useAuth();
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [bio, setBio] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setAuthModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authModalOpen, setAuthModalOpen]);

  if (!authModalOpen) return null;

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (mode === "login") {
        const res = await authAPI.login({ identifier, password });
        setSession(res.data.access_token, res.data.user);
      } else {
        const res = await authAPI.register({
          username,
          email,
          password,
          bio: bio.trim() || null,
        });
        setSession(res.data.access_token, res.data.user);
      }
      setIdentifier("");
      setUsername("");
      setEmail("");
      setPassword("");
      setBio("");
    } catch (err) {
      setError(err.response?.data?.detail || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => setAuthModalOpen(false)}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <div className="modal-brand-row">
              <ZgenLogo size={28} showWordmark />
            </div>
            <h3 id="auth-modal-title" className="modal-title">
              {mode === "login" ? "Welcome back" : "Create your zgen account"}
            </h3>
            <p className="modal-subtitle">
              Browse anytime. Sign in to publish posts, like, comment, or follow creators.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="modal-close-btn"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="modal-tab-group" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => switchMode("login")}
            className={`modal-tab-btn ${
              mode === "login" ? "modal-tab-btn-active" : ""
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            onClick={() => switchMode("register")}
            className={`modal-tab-btn ${
              mode === "register" ? "modal-tab-btn-active" : ""
            }`}
          >
            Sign Up
          </button>
        </div>

        {error && <div className="modal-error">{error}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          {mode === "login" ? (
            <div className="modal-field">
              <label className="modal-label" htmlFor="auth-identifier">
                Username or Email
              </label>
              <input
                id="auth-identifier"
                type="text"
                placeholder="e.g. aarav.sharma or you@example.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                className="modal-input"
              />
            </div>
          ) : (
            <>
              <div className="modal-field">
                <label className="modal-label" htmlFor="auth-username">
                  Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  placeholder="Choose a unique username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="modal-input"
                />
              </div>
              <div className="modal-field">
                <label className="modal-label" htmlFor="auth-email">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="modal-input"
                />
              </div>
              <div className="modal-field">
                <label className="modal-label" htmlFor="auth-bio">
                  Bio (optional)
                </label>
                <input
                  id="auth-bio"
                  type="text"
                  placeholder="Tell zgen what you share..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="modal-input"
                />
              </div>
            </>
          )}

          <div className="modal-field">
            <label className="modal-label" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="modal-input"
            />
          </div>

          <button type="submit" disabled={submitting} className="modal-submit-btn">
            {submitting ? (
              <span className="spinner" />
            ) : mode === "login" ? (
              "Sign In to zgen"
            ) : (
              "Join zgen"
            )}
          </button>
        </form>

        <div className="modal-footer-switch">
          {mode === "login" ? (
            <>
              New to zgen?{" "}
              <button
                type="button"
                onClick={() => switchMode("register")}
                className="modal-link-btn"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already on zgen?{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="modal-link-btn"
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
