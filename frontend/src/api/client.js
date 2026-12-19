import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 12000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("pulsewatch_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response.data.data,
  (error) => {
    const payload = error.response?.data?.error;
    if (error.response?.status === 401) {
      localStorage.removeItem("pulsewatch_token");
      window.dispatchEvent(new CustomEvent("pulsewatch:unauthorized"));
    }
    return Promise.reject({
      status: error.response?.status || 0,
      message:
        payload?.message ||
        (error.code === "ECONNABORTED" ? "Request timed out" : "Request failed"),
      code: payload?.code || "INTERNAL_ERROR",
      details: payload?.details,
    });
  },
);
