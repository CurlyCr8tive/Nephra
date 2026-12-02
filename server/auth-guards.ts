import type { Request, Response, NextFunction } from "express";

// Shared request guards for routes that touch a user's health data.

/** The signed-in user's id, or null after sending 401. */
export function requireUserId(req: Request, res: Response): number | null {
  if (!req.isAuthenticated || !req.isAuthenticated() || !req.user?.id) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }
  return req.user.id;
}

/** Middleware: reject signed-out requests. */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (requireUserId(req, res) === null) return;
  next();
}

/**
 * Middleware: if the request body names a userId, it must be the signed-in user.
 * Use after requireAuth. Prevents reading or writing another user's records by
 * putting their id in the body.
 */
export function enforceBodyUserId(req: Request, res: Response, next: NextFunction) {
  const raw = req.body?.userId;
  if (raw !== undefined && raw !== null && raw !== "") {
    if (Number(raw) !== req.user?.id) {
      console.warn(`🚨 SECURITY: user ${req.user?.id} sent userId ${raw} in request body`);
      return res.status(403).json({ error: "Access denied" });
    }
  }
  next();
}

/**
 * Middleware: only users listed in ADMIN_USER_IDS (comma-separated numeric ids)
 * may continue. With the variable unset, nobody is an admin.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = requireUserId(req, res);
  if (userId === null) return;
  const admins = (process.env.ADMIN_USER_IDS || "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  if (!admins.includes(userId)) {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}
