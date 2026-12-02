import "dotenv/config";
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { runMigrations } from "./migrate";
import { storage } from "./storage";

const app = express();
// File uploads (PUT /api/objects/upload/:id) read the raw body themselves,
// so the JSON/form parsers must not consume it first.
const isRawUpload = (req: express.Request) => req.path.startsWith("/api/objects/upload/");
const jsonParser = express.json();
const formParser = express.urlencoded({ extended: false });
app.use((req, res, next) => (isRawUpload(req) ? next() : jsonParser(req, res, next)));
app.use((req, res, next) => (isRawUpload(req) ? next() : formParser(req, res, next)));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Apply any missing columns to the production database
  try {
    await runMigrations();
  } catch (err) {
    console.error("⚠️  Migration error (server will still start):", err);
  }

  // Seed transplant steps now that migrations have run.
  await storage.initializeDatabase();

  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Bind to Railway's assigned port in production and all interfaces
  // so the container is reachable from outside the process namespace.
  const port = Number(process.env.PORT) || 5000;
  const host = "0.0.0.0";

  server.listen(port, host, () => {
    log(`serving on ${host}:${port}`);
  });
})();
