import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
// csurf import removed - using origin-based CSRF protection instead
import cookieParser from "cookie-parser";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { type User as SchemaUser } from "@shared/schema";
import { z } from "zod";

// Same rules as the sign-up form (client/src/pages/AuthPage.tsx).
const registerSchema = z.object({
  username: z.string().trim().min(3, "Username must be at least 3 characters").max(100),
  password: z.string().min(6, "Password must be at least 6 characters").max(200),
  email: z.string().trim().email("Please enter a valid email").max(320).optional().or(z.literal("")),
});
import {
  PORTFOLIO_DEMO_USERNAME,
  portfolioDemoProfile,
  seedPortfolioDemoData,
} from "./utils/portfolioDemo";

// SECURITY: Helper function to strip password from User objects before sending to client
function toPublicUser(user: SchemaUser): Omit<SchemaUser, 'password'> {
  const { password, ...publicUser } = user;
  return publicUser;
}

declare global {
  namespace Express {
    // Express.User must match the actual database schema exactly (see shared/schema.ts),
    // including which fields are nullable -- duplicating the shape by hand previously let
    // it drift out of sync and broke type-checking wherever a real user record was used.
    interface User extends SchemaUser {}
  }
}

const scryptAsync = promisify(scrypt);

function normalizeOrigin(value?: string | null): string | null {
  if (!value) return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  const candidates = trimmed.match(/^https?:\/\//i)
    ? [trimmed]
    : [`https://${trimmed}`, `http://${trimmed}`];

  for (const candidate of candidates) {
    try {
      return new URL(candidate).origin;
    } catch {
      // Try the next candidate.
    }
  }

  return null;
}

function getConfiguredAllowedOrigins() {
  const configuredValues = [
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",") : []),
    process.env.APP_URL,
    process.env.PUBLIC_URL,
    process.env.CLIENT_URL,
    process.env.RAILWAY_PUBLIC_DOMAIN,
    process.env.RAILWAY_STATIC_URL,
  ];

  const allowedOrigins = new Set<string>();

  for (const value of configuredValues) {
    const normalizedOrigin = normalizeOrigin(value);
    if (normalizedOrigin) {
      allowedOrigins.add(normalizedOrigin);
    }
  }

  return allowedOrigins;
}

function getRequestOrigin(req: any): string | null {
  const forwardedProto = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || req.get("host")?.trim();
  const protocol = forwardedProto || req.protocol;

  if (!host || !protocol) {
    return null;
  }

  return normalizeOrigin(`${protocol}://${host}`);
}

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  try {
    // Handle case if stored password doesn't have the expected format
    if (!stored || !stored.includes('.')) {
      return false;
    }
    
    const [hashed, salt] = stored.split(".");
    if (!hashed || !salt) {
      return false;
    }
    
    // Get the hash buffers
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    
    // SECURITY: Only use constant-time comparison, no fallbacks
    // Make sure we're comparing equal length buffers
    if (hashedBuf.length !== suppliedBuf.length) {
      return false;
    }
    
    // Use timing-safe comparison only - no fallback to prevent timing attacks
    return timingSafeEqual(hashedBuf, suppliedBuf);
  } catch (error) {
    // Don't log sensitive information
    return false;
  }
}

export function setupAuth(app: Express) {
  if (!process.env.SESSION_SECRET && process.env.NODE_ENV === "production") {
    // The fallback below is public in the repository, so anyone could forge a session.
    console.error("🚨 SECURITY: SESSION_SECRET is not set. Set it in the deployment environment.");
  }
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "nephra-health-security-2024", // Rotated secret
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
    name: "nephra_secure_session", // New name to invalidate old sessions
    rolling: true, // Force cookie reissue on each request
    cookie: {
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      httpOnly: true,
      secure: process.env.NODE_ENV === "production", // Secure in production
      sameSite: process.env.NODE_ENV === "production" ? 'strict' : 'lax'
    }
  };

  app.set("trust proxy", 1);
  
  // Add cookie parser (required for csurf)
  app.use(cookieParser());
  
  app.use(session(sessionSettings));
  
  // CRITICAL CSRF PROTECTION: Secure origin validation for mutating requests
  app.use((req: any, res: any, next: any) => {
    const method = req.method;
    
    // Apply CSRF protection to state-changing methods
    if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') {
      // Base allowed origins
      const allowedOrigins = new Set([
        'http://localhost:5000',
        'https://localhost:5000',
        'http://127.0.0.1:5000',
        'https://127.0.0.1:5000',
      ]);

      for (const configuredOrigin of getConfiguredAllowedOrigins()) {
        allowedOrigins.add(configuredOrigin);
      }

      const requestOrigin = getRequestOrigin(req);
      if (requestOrigin) {
        allowedOrigins.add(requestOrigin);
      }

      // Get the current origin to check
      const origin = normalizeOrigin(req.get('Origin'));

      // Fallback: allow by hostname match to handle reverse-proxy protocol differences
      // (e.g. Railway terminates TLS so internal protocol is http, but Origin is https)
      if (origin) {
        const serverHostname = (req.get("x-forwarded-host") || req.get("host") || "")
          .replace(/:\d+$/, '').trim();
        try {
          if (serverHostname && new URL(origin).hostname === serverHostname) {
            allowedOrigins.add(origin);
          }
        } catch {}
      }
      const referer = req.get('Referer');
      
      console.log(`🔍 CSRF Check: Method ${method}, Origin: ${origin}, Referer: ${referer}`);
      
      // SECURITY FIX: Enhanced Replit domain support for development environment
      if (process.env.NODE_ENV !== 'production') {
        // Add comprehensive Replit domain patterns
        if (origin) {
          // More comprehensive Replit domain matching
          if (origin.includes('replit.dev') || 
              origin.includes('repl.co') ||
              origin.includes('janeway.replit.dev') ||
              origin.includes('repl.it') ||
              origin.match(/https?:\/\/[a-f0-9-]+-[a-f0-9-]+\.[\w-]+\.replit(\.dev|\.co)/)) {
            allowedOrigins.add(origin);
            console.log(`✅ Added Replit origin: ${origin}`);
          }
        }
        
        // Also check referer for Replit patterns
        if (referer && !origin) {
          if (referer.includes('replit.dev') || 
              referer.includes('repl.co') ||
              referer.includes('janeway.replit.dev') ||
              referer.includes('repl.it')) {
            // Extract origin from referer
            try {
              const refererUrl = new URL(referer);
              const refererOrigin = refererUrl.origin;
              allowedOrigins.add(refererOrigin);
              console.log(`✅ Added Replit origin from referer: ${refererOrigin}`);
            } catch (e) {
              console.warn(`Could not parse referer as URL: ${referer}`);
            }
          }
        }
      }
      
      const allowedOriginsList = Array.from(allowedOrigins);
      console.log(`🔍 Final allowed origins: ${allowedOriginsList.join(', ')}`);
      
      // Check Origin header first (preferred)
      if (origin) {
        if (!allowedOrigins.has(origin)) {
          console.warn(`🚨 CSRF BLOCKED: Origin ${origin} not in allowed list`);
          return res.status(403).json({ error: 'CSRF: Invalid origin' });
        } else {
          console.log(`✅ Origin ${origin} allowed`);
        }
      } else if (referer) {
        // Fallback to Referer check if Origin not present
        const refererIsAllowed = allowedOriginsList.some(allowedOrigin => referer.startsWith(allowedOrigin));
        if (!refererIsAllowed) {
          console.warn(`🚨 CSRF BLOCKED: Invalid referer ${referer}`);
          return res.status(403).json({ error: 'CSRF: Invalid referer' });
        } else {
          console.log(`✅ Referer ${referer} allowed`);
        }
      } else {
        console.warn(`🚨 CSRF BLOCKED: No Origin or Referer header present`);
        return res.status(403).json({ error: 'CSRF: No origin header' });
      }
      
      // Require JSON content-type for API endpoints to block form CSRF (handle charset variations)
      // File uploads (PUT /api/objects/upload/:id) carry the file's own content type.
      // They still must pass the origin check above, and a cross-site PUT with a
      // non-simple content type can't be sent by a browser without a CORS preflight.
      const contentType = req.get('Content-Type');
      const isFileUpload = method === 'PUT' && /^\/api\/objects\/upload\/[0-9a-f-]{36}$/.test(req.path);
      if (req.path.startsWith('/api/') && !isFileUpload && (!contentType || !contentType.startsWith('application/json'))) {
        console.warn(`🚨 CSRF BLOCKED: Non-JSON content-type '${contentType}' on ${req.path}`);
        return res.status(403).json({ error: 'CSRF: JSON required' });
      }
      
      console.log(`✅ CSRF validation passed for ${method} ${req.path}`);
    }
    
    // Legacy cookie attribute fix (kept for completeness)
    if (req.session && req.session.cookie) {
      req.session.cookie.sameSite = process.env.NODE_ENV === "production" ? 'strict' : 'lax';
      req.session.cookie.secure = process.env.NODE_ENV === "production";
      req.session.cookie.httpOnly = true;
    }
    
    next();
  });
  
  // CSRF Protection Note: Token-based csurf is DISABLED
  // We use origin/referer-based CSRF protection above (lines 111-209) which is sufficient
  // for modern browsers when combined with JSON content-type requirements.
  // The origin-based approach is simpler and doesn't require token management on the frontend.
  
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        console.log(`Attempting login for username: ${username}`);
        const user = await storage.getUserByUsername(username);
        if (!user || !user.password) {
          // No local user found, or the account only has a Replit Auth identity
          // (Replit-only accounts have no password and can't use this login path).
          console.log(`User not found: ${username}`);
          return done(null, false, { message: "Invalid username or password" });
        }

        const passwordMatch = await comparePasswords(password, user.password);
        console.log(`Password match result for ${username}: ${passwordMatch}`);
        
        if (!passwordMatch) {
          return done(null, false, { message: "Invalid username or password" });
        }
        
        console.log(`Login successful for ${username}`);
        return done(null, user);
      } catch (err) {
        console.error("Authentication error:", err);
        return done(err);
      }
    }),
  );

  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (err) {
      done(err);
    }
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      // SECURITY: accept only the fields the sign-up form sends. Everything else
      // (id, authProvider, replitUserId, profile data) is ignored.
      const parsed = registerSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).send(parsed.error.issues[0]?.message ?? "Invalid registration details");
      }
      const { username, password, email } = parsed.data;

      const existingUser = await storage.getUserByUsername(username);
      if (existingUser) {
        return res.status(400).send("Username already exists");
      }

      const user = await storage.createUser({
        username,
        email: email || null,
        password: await hashPassword(password),
      });

      req.login(user, (err) => {
        if (err) return next(err);
        res.status(201).json(toPublicUser(user));
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ error: "Registration failed" });
    }
  });

  // Public portfolio demo login.
  app.post("/api/login-demo", async (req, res) => {
    try {
      let user = await storage.getUserByUsername(PORTFOLIO_DEMO_USERNAME);

      if (!user) {
        user = await storage.createUser({
          ...portfolioDemoProfile,
          password: await hashPassword(`demo-${randomBytes(12).toString("hex")}`),
        });
      } else {
        user = await storage.updateUser(user.id, portfolioDemoProfile) ?? user;

        if (!user.password || !user.password.includes(".")) {
          user = (await storage.updateUser(user.id, {
            password: await hashPassword(`demo-${randomBytes(12).toString("hex")}`),
          })) ?? user;
        }
      }

      if (!user) {
        throw new Error("Failed to provision the portfolio demo account");
      }

      await seedPortfolioDemoData(user.id);

      req.login(user, (loginErr) => {
        if (loginErr) {
          return res.status(500).json({ error: "Session creation failed", details: loginErr.message });
        }

        return res.status(200).json({
          ...toPublicUser(user),
          demoLogin: true,
        });
      });
    } catch (error) {
      console.error("Demo login error:", error);
      return res.status(500).json({ 
        error: "Demo login failed", 
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });
  
  // SECURITY: Removed login-test endpoint - it allowed passwordless authentication bypass
  
  // Regular login endpoint
  app.post("/api/login", (req, res, next) => {
    const { username, password } = req.body;
    console.log(`Login attempt for: ${username}`);
    
    passport.authenticate("local", (err: Error | null, user: SchemaUser | false, info: { message?: string } | undefined) => {
      if (err) {
        console.error("Login error:", err);
        return next(err);
      }
      
      if (!user) {
        console.log("Login failed:", info?.message || "Authentication failed");
        return res.status(401).json({ error: info?.message || "Invalid username or password" });
      }
      
      req.login(user, (loginErr) => {
        if (loginErr) {
          console.error("Session error:", loginErr);
          return next(loginErr);
        }
        
        console.log(`User logged in successfully: ${user.username}`);
        return res.status(200).json(toPublicUser(user));
      });
    })(req, res, next);
  });

  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: "Not authenticated" });
    res.json(toPublicUser(req.user));
  });
}
