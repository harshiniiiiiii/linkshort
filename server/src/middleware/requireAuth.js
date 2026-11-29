import { HttpError } from "./errorHandler.js";

/**
 * Ensures the request has an authenticated account attached.
 */
export function requireAuth(req, _res, next) {
  if (!req.account) {
    throw new HttpError(401, "Authentication required");
  }
  next();
}
