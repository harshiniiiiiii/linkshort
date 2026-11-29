import jwt from "jsonwebtoken";
import Account from "../models/Account.js";
import { env } from "../config/env.js";
import { HttpError } from "../middleware/errorHandler.js";

const isHttps = env.appUrl.startsWith("https://");

export const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: isHttps ? "none" : "lax",
  secure: isHttps,
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

function issueToken(accountId) {
  return jwt.sign({ sub: accountId.toString() }, env.jwtSecret, {
    expiresIn: "7d",
  });
}

export async function registerAccount({ name, email, password }) {
  if (!name || !email || !password) {
    throw new HttpError(400, "Name, email, and password are required");
  }

  const existing = await Account.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new HttpError(409, "An account with this email already exists");
  }

  const account = await Account.create({
    name,
    email,
    passwordHash: password,
  });

  const token = issueToken(account._id);
  return { account, token };
}

export async function loginAccount({ email, password }) {
  if (!email || !password) {
    throw new HttpError(400, "Email and password are required");
  }

  const account = await Account.findOne({ email: email.toLowerCase() }).select("+passwordHash");
  if (!account) {
    throw new HttpError(401, "Invalid email or password");
  }

  const isValid = await account.verifyPassword(password);
  if (!isValid) {
    throw new HttpError(401, "Invalid email or password");
  }

  const token = issueToken(account._id);
  return { account, token };
}
