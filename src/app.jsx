import React, { useEffect, useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import './app.css';

import { BrowserRouter, Routes, Route, NavLink, Navigate, Outlet } from "react-router-dom";
import { Login } from "./login/login.jsx";
import { Info } from "./about/about.jsx";
import { Complete } from "./completed/completed.jsx";
import { MyAssignments } from "./myassignments/myassignments.jsx";
import { Home } from "./home/home.jsx";
import { applyTheme, DEFAULT_THEME, normalizeTheme, ThemeSettings } from "./theme/theme.jsx";


export default function App() {
  const [username, setUsername] = useState("");
  const [authError, setAuthError] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [themeLoadError, setThemeLoadError] = useState("");

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    let ignore = false;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    async function loadCurrentUser() {
      try {
        const response = await fetch("/api/auth/me", { signal: controller.signal });
        if (!ignore && response.ok) {
          const user = await response.json();
          setUsername(user.username);
          localStorage.setItem("username", user.username);
        } else if (!ignore) {
          setUsername("");
          localStorage.removeItem("username");
        }
      } catch {
        if (!ignore) {
          setUsername("");
          setAuthError("Could not verify your login. Please refresh the page.");
        }
      } finally {
        clearTimeout(timeoutId);
        if (!ignore) {
          setAuthReady(true);
        }
      }
    }

    loadCurrentUser();
    return () => {
      ignore = true;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    if (!username) {
      setTheme(DEFAULT_THEME);
      setThemeLoadError("");
      return () => {
        ignore = true;
      };
    }

    async function loadTheme() {
      try {
        const response = await fetch("/api/preferences/theme");
        if (!response.ok) {
          throw new Error(
            response.status === 404
              ? "Theme settings are not available on the running backend. Restart or redeploy the service."
              : "Could not load your saved theme."
          );
        }
        const result = await response.json();
        if (!ignore) {
          setTheme(normalizeTheme(result.theme));
          setThemeLoadError("");
        }
      } catch (requestError) {
        if (!ignore) {
          setThemeLoadError(requestError.message || "Could not load your saved theme.");
        }
      }
    }

    loadTheme();
    return () => {
      ignore = true;
    };
  }, [username]);

  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error("Could not log out. Please try again.");
      }
      localStorage.removeItem("username");
      setUsername("");
      setAuthError("");
    } catch (error) {
      setAuthError(error.message);
    }
  }

  async function saveTheme(nextTheme) {
    const response = await fetch("/api/preferences/theme", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: nextTheme }),
    });
    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error("Theme settings are not available on the running backend. Restart or redeploy the service.");
    }
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Could not save your theme.");
    }
    if (!result.theme) {
      throw new Error("The server returned an invalid theme response.");
    }

    const savedTheme = normalizeTheme(result.theme);
    setTheme(savedTheme);
    setThemeLoadError("");
  }

  return (
    <BrowserRouter>
      <div className="body">
        <header className="site-header">
          <h1>StudyTrack<sup>&reg;</sup></h1>
          <nav className="header-nav" aria-label="Main navigation">
            <ul>
              {username && (
                <li>
                  <NavLink to="/home">Home</NavLink>
                </li>
              )}
              {!username && authReady && (
                <li><NavLink to="/login">Login</NavLink></li>
              )}
              {username && (
                <li>
                  <NavLink to="/myassignments">Calendar</NavLink>
                </li>
              )}
              {username && (
                <li>
                  <NavLink to="/completed">Completed Assignments</NavLink>
                </li>
              )}
              {username && (
                <li>
                  <NavLink to="/about">About</NavLink>
                </li>
              )}
              {username && (
                <li>
                  <NavLink
                    className="nav-theme-link"
                    to="/theme"
                    aria-label="Theme settings"
                    title="Theme settings"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path fillRule="evenodd" d="M10 1h4v3.2c.7.2 1.4.5 2 .8l2.3-2.3 3 3L19 8c.4.7.7 1.3.9 2H23v4h-3.1c-.2.7-.5 1.4-.9 2l2.3 2.3-3 3-2.3-2.3c-.6.4-1.3.7-2 .9V23h-4v-3.1c-.7-.2-1.4-.5-2-.9l-2.3 2.3-3-3L5 16c-.4-.6-.7-1.3-.9-2H1v-4h3.1c.2-.7.5-1.4.9-2L2.7 5.7l3-3L8 5c.6-.4 1.3-.7 2-.8V1Zm2 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
                    </svg>
                  </NavLink>
                </li>
              )}
              {username && (
                <li>
                  <button className="nav-logout" type="button" onClick={logout}>
                    Log out ({username})
                  </button>
                </li>
              )}
            </ul>
          </nav>
        </header>

        {authError && <p className="auth-alert" role="alert">{authError}</p>}

        <div className="app-content">
          <Routes>
            <Route path="/" element={<Navigate to={username ? "/home" : "/login"} replace />} />
            <Route path="/login" element={<Login onAuthenticated={setUsername} />} />
            <Route element={<RequireAuth isLoading={!authReady} isAuthenticated={Boolean(username)} />}>
              <Route path="/home" element={<Home username={username} />} />
              <Route path="/about" element={<Info />} />
              <Route path="/completed" element={<Complete username={username} />} />
              <Route path="/myassignments" element={<MyAssignments />} />
              <Route
                path="/theme"
                element={
                  <ThemeSettings
                    theme={theme}
                    loadError={themeLoadError}
                    onSave={saveTheme}
                  />
                }
              />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </div>

        <footer>
          <hr />
          <span className="text-reset">Author Name: Zach Maughan</span>
          <br />
          <a href="https://github.com/zmaughan26/studytrack-html">GitHub</a>
        </footer>
      </div>
    </BrowserRouter>
  );
}

function RequireAuth({ isLoading, isAuthenticated }) {
  if (isLoading) {
    return <main aria-live="polite">Checking your sign-in...</main>;
  }
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

function NotFound() {
    return (
        <main className="notfound-container">
            <div> 404: Return to sender. Address not found. </div>
        </main>
    );
}