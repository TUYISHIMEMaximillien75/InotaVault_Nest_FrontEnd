export const clearAuth = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("user_id");
};

export const isLoggedIn = (): boolean => {
  const token = localStorage.getItem("token");
  if (!token || token === "undefined" || token === "null") {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    clearAuth();
    return false;
  }

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    if (typeof payload?.exp === "number" && payload.exp * 1000 <= Date.now()) {
      clearAuth();
      return false;
    }
    return true;
  } catch {
    clearAuth();
    return false;
  }
};
