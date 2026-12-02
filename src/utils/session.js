export function getStoredSession() {
  const token =
    localStorage.getItem("de_access_token") ||
    sessionStorage.getItem("de_access_token");
  const rawUser =
    localStorage.getItem("de_user") ||
    sessionStorage.getItem("de_user");

  let user = null;
  try {
    user = rawUser ? JSON.parse(rawUser) : null;
  } catch {
    user = null;
  }

  return { token, user };
}

export function clearStoredSession() {
  [localStorage, sessionStorage].forEach((storage) => {
    storage.removeItem("de_access_token");
    storage.removeItem("de_user");
  });
}
