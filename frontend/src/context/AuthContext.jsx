import { createContext, useContext, useEffect, useState } from "react";
import { authApi } from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener("pulsewatch:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("pulsewatch:unauthorized", handleUnauthorized);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("pulsewatch_token");
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch((error) => {
        if (error?.status === 401 || error?.code === "UNAUTHORIZED") {
          localStorage.removeItem("pulsewatch_token");
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (body) => {
    const result = await authApi.login(body);
    localStorage.setItem("pulsewatch_token", result.token);
    setUser(result.user);
    return result;
  };

  const register = async (body) => {
    const result = await authApi.register(body);
    localStorage.setItem("pulsewatch_token", result.token);
    setUser(result.user);
    return result;
  };

  const logout = () => {
    localStorage.removeItem("pulsewatch_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
