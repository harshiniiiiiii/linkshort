import { httpClient } from "../utils/httpClient";

export async function registerUser({ name, email, password }) {
  const { data } = await httpClient.post("/api/auth/register", {
    name,
    email,
    password,
  });
  return data;
}

export async function loginUser({ email, password }) {
  const { data } = await httpClient.post("/api/auth/login", {
    email,
    password,
  });
  return data;
}

export async function logoutUser() {
  const { data } = await httpClient.post("/api/auth/logout");
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await httpClient.get("/api/auth/me");
  return data;
}
