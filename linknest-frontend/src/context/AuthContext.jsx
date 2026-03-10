import { createContext, useEffect, useMemo, useState } from "react";
import { loginUser, registerUser } from "../services/api";
import { decodeJwtPayload, getToken, setToken } from "../utils/storage";

export const AuthContext = createContext(null);

function isTokenExpired(token) {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) {
    return false;
  }
  return Date.now() >= Number(payload.exp) * 1000;
}

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => {
    const storedToken = getToken();
    if (storedToken && isTokenExpired(storedToken)) {
      return null;
    }
    return storedToken;
  });

  useEffect(() => {
    if (token && isTokenExpired(token)) {
      setTokenState(null);
      return;
    }
    setToken(token);
  }, [token]);

  const user = useMemo(() => {
    const payload = decodeJwtPayload(token);
    if (!payload?.email && !payload?.sub) {
      return null;
    }
    return {
      email: payload.email || payload.sub,
      role: payload.role || "free",
      userId: payload.user_id || null,
    };
  }, [token]);

  const login = async (email, password) => {
    const response = await loginUser({ email, password });
    setTokenState(response.access_token);
    return response;
  };

  const register = async (email, username, password) => {
    return registerUser({ email, username, password });
  };

  const logout = () => {
    setTokenState(null);
  };

  const value = {
    token,
    user,
    isAuthenticated: Boolean(token),
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
