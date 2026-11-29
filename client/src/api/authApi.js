import { httpClient, setAuthToken } from "../utils/httpClient";

export async function registerUser({ name, email, password }) {
  const { data } = await httpClient.post("/api/auth/register", {
    name,
    email,
    password,
  });
  if (data.token) setAuthToken(data.token);
  return data;
}

export async function loginUser({ email, password }) {
  const { data } = await httpClient.post("/api/auth/login", {
    email,
    password,
  });
  if (data.token) setAuthToken(data.token);
  return data;
}

export async function logoutUser() {
  try {
    const { data } = await httpClient.post("/api/auth/logout");
    return data;
  } finally {
    setAuthToken(null);
  }
}

export async function fetchCurrentUser() {
  const { data } = await httpClient.get("/api/auth/me");
  return data;
}
