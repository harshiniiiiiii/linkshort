import { Router } from "express";
import { COOKIE_OPTIONS, loginAccount, registerAccount } from "../services/authService.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { authLimiter } from "../middleware/rateLimiter.js";

const router = Router();

router.post("/register", authLimiter, async (req, res) => {
  const { name, email, password } = req.body;
  const { account, token } = await registerAccount({ name, email, password });
  res.cookie("sessionToken", token, COOKIE_OPTIONS);
  res.status(201).json({ user: account, token });
});

router.post("/login", authLimiter, async (req, res) => {
  const { email, password } = req.body;
  const { account, token } = await loginAccount({ email, password });
  res.cookie("sessionToken", token, COOKIE_OPTIONS);
  res.status(200).json({ user: account, token });
});

router.post("/logout", (_req, res) => {
  res.clearCookie("sessionToken", {
    httpOnly: true,
    sameSite: COOKIE_OPTIONS.sameSite,
    secure: COOKIE_OPTIONS.secure,
  });
  res.status(200).json({ message: "Signed out successfully" });
});

router.get("/me", requireAuth, (req, res) => {
  res.status(200).json({ user: req.account });
});

export default router;
