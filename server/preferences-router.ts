import { Router } from "express";
import { ZodError } from "zod";
import { updatePreferencesSchema } from "@shared/schema";
import { storage } from "./storage";
import { requireAuth } from "./auth-guards";

// /api/me/preferences — display preferences for the signed-in user only.
const router = Router();
router.use(requireAuth);

router.put("/", async (req, res) => {
  try {
    const prefs = updatePreferencesSchema.parse(req.body ?? {});
    const user = await storage.updateUser(req.user!.id, prefs);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ energyMode: user.energyMode ?? "standard" });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({ error: "Invalid preferences" });
    }
    console.error("Error saving preferences:", error);
    res.status(500).json({ error: "Could not save preferences" });
  }
});

export default router;
