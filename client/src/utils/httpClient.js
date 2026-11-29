import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "";

export const httpClient = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 10000,
});

httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message || error.message || "Request failed";
    return Promise.reject(new Error(message));
  }
);
