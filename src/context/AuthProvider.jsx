import { useEffect, useState } from "react";
import { api, clearToken, getToken, setToken } from "../api/client";
import { AuthContext } from "./AuthContext";

// Keeps the logged-in user in React state. The login token is saved in
// localStorage (by setToken), so the user stays logged in after a refresh.
export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  // If a token is saved, we must ask the server who it belongs to before showing the app
  const [loading, setLoading] = useState(Boolean(getToken()));

  useEffect(() => {
    if (!getToken()) return;
    api("/api/auth/me")
      .then(setCurrentUser)
      .catch(() => clearToken()) // expired or invalid token: treat as logged out
      .finally(() => setLoading(false));
  }, []);

  // Throws an Error with the server's message if it fails (e.g. "Invalid email or password").
  async function login(email, password) {
    const data = await api("/api/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setToken(data.token);
    setCurrentUser(data.user);
  }

  // Throws an Error if it fails (e.g. "Email already registered").
  // The user is NOT logged in afterwards; the Register page sends them to Login.
  async function register({ name, email, password }) {
    await api("/api/auth/register", {
      method: "POST",
      body: { name, email, password },
    });
  }

  function logout() {
    clearToken();
    setCurrentUser(null);
  }

  // Wait for the "who am I?" check so protected pages don't flash "please log in" on refresh
  if (loading) return null;

  return (
    <AuthContext.Provider value={{ currentUser, login, logout, register }}>
      {children}
    </AuthContext.Provider>
  );
}
