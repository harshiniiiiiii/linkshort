import jwt from "jsonwebtoken";
import Account from "../models/Account.js";
import { env } from "../config/env.js";

/**
 * Attaches the authenticated account to req.account if a valid session cookie exists.
 */
export async function attachSession(req, _res, next) {
  const token = req.cookies?.sessionToken;
  if (!token) return next();

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const account = await Account.findById(payload.sub);
    if (account) {
      req.account = account;
    }
  } catch {
    // Invalid or expired token; treat as unauthenticated
  }
  next();
}
