import { Router } from "express";
import {
  createShortLink,
  deleteUserLink,
  generateLinkQr,
  getLinkAnalytics,
  listUserLinks,
} from "../services/linkService.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { linkCreationLimiter } from "../middleware/rateLimiter.js";
import { env } from "../config/env.js";

const router = Router();

router.post("/", linkCreationLimiter, async (req, res) => {
  const { url, slug, expiresIn, expiresAt } = req.body;
  const link = await createShortLink({
    url,
    customSlug: slug,
    expiresIn,
    expiresAt,
    ownerId: req.account?._id,
  });

  res.status(201).json({
    shortUrl: `${env.appUrl}/${link.shortCode}`,
    link,
  });
});

router.get("/", requireAuth, async (req, res) => {
  const links = await listUserLinks(req.account._id);
  res.status(200).json({ links });
});

router.get("/:code/qr", async (req, res) => {
  const format = req.query.format === "svg" ? "svg" : "dataurl";
  const result = await generateLinkQr(req.params.code, format);
  if (format === "svg") {
    res.setHeader("Content-Type", "image/svg+xml");
    return res.status(200).send(result.svg);
  }
  return res.status(200).json(result);
});

router.get("/:code/analytics", requireAuth, async (req, res) => {
  const analytics = await getLinkAnalytics(req.params.code, req.account._id);
  res.status(200).json(analytics);
});

router.delete("/:code", requireAuth, async (req, res) => {
  const result = await deleteUserLink(req.params.code, req.account._id);
  res.status(200).json(result);
});

export default router;
