import { Router } from "express";
import { ZodError } from "zod";
import { createOpenLoopSchema, updateOpenLoopSchema } from "@shared/schema";
import { storage } from "./storage";
import { requireAuth } from "./auth-guards";

// /api/open-loops — the signed-in user's open loops. The user id always comes
// from the session, and storage scopes every query to that user, so another
// user's loop is indistinguishable from a missing one (404).

const router = Router();
router.use(requireAuth);

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function badRequest(res: any, error: unknown) {
  if (error instanceof ZodError) {
    return res.status(400).json({ error: "Invalid open loop", details: error.issues.map((i) => i.message) });
  }
  throw error;
}

router.get("/", async (req, res) => {
  try {
    res.json(await storage.getOpenLoops(req.user!.id));
  } catch (error) {
    console.error("Error listing open loops:", error);
    res.status(500).json({ error: "Could not load open loops" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { userId: _ignored, ...body } = req.body ?? {};
    const data = createOpenLoopSchema.parse(body);
    res.status(201).json(await storage.createOpenLoop(req.user!.id, data));
  } catch (error) {
    try {
      return badRequest(res, error);
    } catch {
      console.error("Error creating open loop:", error);
      res.status(500).json({ error: "Could not save open loop" });
    }
  }
});

router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "Open loop not found" });
  try {
    const patch = updateOpenLoopSchema.parse(req.body ?? {});
    const updated = await storage.updateOpenLoop(req.user!.id, id, patch);
    if (!updated) return res.status(404).json({ error: "Open loop not found" });
    res.json(updated);
  } catch (error) {
    try {
      return badRequest(res, error);
    } catch {
      console.error("Error updating open loop:", error);
      res.status(500).json({ error: "Could not update open loop" });
    }
  }
});

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: "Open loop not found" });
  try {
    const ok = await storage.deleteOpenLoop(req.user!.id, id);
    if (!ok) return res.status(404).json({ error: "Open loop not found" });
    res.status(204).end();
  } catch (error) {
    console.error("Error deleting open loop:", error);
    res.status(500).json({ error: "Could not delete open loop" });
  }
});

export default router;
