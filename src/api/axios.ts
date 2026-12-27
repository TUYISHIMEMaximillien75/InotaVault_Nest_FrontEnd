import axios from "axios";
import { clearAuth } from "../utils/auth";
import { recordSarahApiError } from "../utils/sarahContext";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token && token !== "undefined" && token !== "null") {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    recordSarahApiError(error);
    if (error?.response?.status === 401) {
      clearAuth();
      const path = window.location.pathname;
      if (path.startsWith("/dashboard") || path === "/upload") {
        window.location.replace("/login");
      }
    }
    return Promise.reject(error);
  }
);

export default api;
