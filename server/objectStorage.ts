// File storage backed by any S3-compatible bucket (Railway Buckets, Supabase
// Storage's S3 endpoint, Cloudflare R2, AWS S3, ...).
//
// Configuration (first match wins for each value):
//   bucket    S3_BUCKET            | BUCKET            | AWS_S3_BUCKET_NAME
//   endpoint  S3_ENDPOINT          | ENDPOINT          | AWS_ENDPOINT_URL
//   region    S3_REGION            | REGION            | AWS_REGION | AWS_DEFAULT_REGION | "auto"
//   key id    S3_ACCESS_KEY_ID     | ACCESS_KEY_ID     | AWS_ACCESS_KEY_ID
//   secret    S3_SECRET_ACCESS_KEY | SECRET_ACCESS_KEY | AWS_SECRET_ACCESS_KEY
// Railway's "Add to Service" button (AWS SDK style) sets the AWS_* names.
//   S3_FORCE_PATH_STYLE=false to use virtual-hosted URLs (default: path style,
//   which Supabase requires and Railway accepts).
//
// Uploads are proxied through the server, so the bucket never needs to be
// public or have CORS configured.
//
// Key layout:
//   uploads/<uuid>   user uploads, served at /objects/uploads/<uuid>
//   public/<path>    static public assets, served at /public-objects/<path>

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  CopyObjectCommand,
  NotFound,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import type { Response } from "express";
import { randomUUID } from "crypto";
import { Readable } from "stream";
import {
  ObjectAclPolicy,
  ObjectPermission,
  canAccessObject,
  parseAclPolicy,
  serializeAclPolicy,
} from "./objectAcl";

const UPLOAD_PREFIX = "uploads/";
const PUBLIC_PREFIX = "public/";
const UPLOAD_URL_PREFIX = "/api/objects/upload/";
const OBJECT_URL_PREFIX = "/objects/";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

function env(...names: string[]): string | undefined {
  for (const n of names) {
    const v = process.env[n]?.trim();
    if (v) return v;
  }
  return undefined;
}

interface StorageConfig {
  bucket: string;
  endpoint?: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

function readConfig(): StorageConfig | null {
  const bucket = env("S3_BUCKET", "BUCKET", "AWS_S3_BUCKET_NAME");
  const accessKeyId = env("S3_ACCESS_KEY_ID", "ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID");
  const secretAccessKey = env("S3_SECRET_ACCESS_KEY", "SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY");
  if (!bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    bucket,
    accessKeyId,
    secretAccessKey,
    endpoint: env("S3_ENDPOINT", "ENDPOINT", "AWS_ENDPOINT_URL"),
    region: env("S3_REGION", "REGION", "AWS_REGION", "AWS_DEFAULT_REGION") || "auto",
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
  };
}

export class ObjectNotFoundError extends Error {
  constructor() {
    super("Object not found");
    this.name = "ObjectNotFoundError";
    Object.setPrototypeOf(this, ObjectNotFoundError.prototype);
  }
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super(
      "File storage is not configured. Set BUCKET, ACCESS_KEY_ID, SECRET_ACCESS_KEY and ENDPOINT " +
        "(or the S3_* equivalents) to an S3-compatible bucket.",
    );
    this.name = "StorageNotConfiguredError";
    Object.setPrototypeOf(this, StorageNotConfiguredError.prototype);
  }
}

export interface StoredObject {
  key: string;
  contentType: string;
  size?: number;
  metadata: Record<string, string>;
  aclPolicy: ObjectAclPolicy | null;
}

let cached: { config: StorageConfig; client: S3Client } | null = null;

function getClient(): { config: StorageConfig; client: S3Client } {
  if (cached) return cached;
  const config = readConfig();
  if (!config) throw new StorageNotConfiguredError();
  const client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  cached = { config, client };
  return cached;
}

function isNotFound(err: unknown): boolean {
  if (err instanceof NotFound) return true;
  if (err instanceof S3ServiceException) {
    return err.$metadata?.httpStatusCode === 404 || err.name === "NoSuchKey" || err.name === "NotFound";
  }
  return false;
}

export function isStorageConfigured(): boolean {
  return readConfig() !== null;
}

export class ObjectStorageService {
  /** Reserve a new upload slot. The returned URL is a same-origin endpoint the client PUTs the file to. */
  createUploadURL(): string {
    getClient(); // fail fast if storage isn't configured
    return `${UPLOAD_URL_PREFIX}${randomUUID()}`;
  }

  /** Store an uploaded file. The uploader becomes its owner; it starts private. */
  async putUpload(uploadId: string, body: Buffer, contentType: string, ownerId: string): Promise<string> {
    if (!UUID_RE.test(uploadId)) throw new ObjectNotFoundError();
    const { config, client } = getClient();
    const key = `${UPLOAD_PREFIX}${uploadId}`;

    // Never let one user overwrite another user's file.
    const existing = await this.headKey(key);
    if (existing && existing.aclPolicy?.owner !== ownerId) {
      throw new ObjectNotFoundError();
    }

    await client.send(
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: key,
        Body: body,
        ContentType: contentType || "application/octet-stream",
        Metadata: serializeAclPolicy({ owner: ownerId, visibility: "private" }),
      }),
    );
    return `${OBJECT_URL_PREFIX}${key}`;
  }

  private async headKey(key: string): Promise<StoredObject | null> {
    const { config, client } = getClient();
    try {
      const head = await client.send(new HeadObjectCommand({ Bucket: config.bucket, Key: key }));
      const metadata = head.Metadata || {};
      return {
        key,
        contentType: head.ContentType || "application/octet-stream",
        size: head.ContentLength,
        metadata,
        aclPolicy: parseAclPolicy(metadata),
      };
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  /** Map "/objects/uploads/<id>" to its stored object. */
  async getObjectEntityFile(objectPath: string): Promise<StoredObject> {
    const key = this.objectPathToKey(objectPath);
    if (!key) throw new ObjectNotFoundError();
    const obj = await this.headKey(key);
    if (!obj) throw new ObjectNotFoundError();
    return obj;
  }

  async searchPublicObject(filePath: string): Promise<StoredObject | null> {
    const clean = filePath.replace(/^\/+/, "");
    if (!clean || clean.split("/").some((p) => p === ".." || p === ".")) return null;
    return this.headKey(`${PUBLIC_PREFIX}${clean}`);
  }

  async downloadObject(obj: StoredObject, res: Response, cacheTtlSec = 3600) {
    const { config, client } = getClient();
    try {
      const out = await client.send(new GetObjectCommand({ Bucket: config.bucket, Key: obj.key }));
      const isPublic = obj.key.startsWith(PUBLIC_PREFIX) || obj.aclPolicy?.visibility === "public";
      res.set({
        "Content-Type": out.ContentType || obj.contentType,
        "Cache-Control": `${isPublic ? "public" : "private"}, max-age=${cacheTtlSec}`,
        "X-Content-Type-Options": "nosniff",
      });
      if (out.ContentLength !== undefined) res.set("Content-Length", String(out.ContentLength));
      const stream = out.Body as Readable;
      stream.on("error", (err) => {
        console.error("Stream error:", err);
        if (!res.headersSent) res.status(500).json({ error: "Error streaming file" });
        else res.destroy(err);
      });
      stream.pipe(res);
    } catch (error) {
      if (isNotFound(error)) {
        if (!res.headersSent) res.status(404).json({ error: "File not found" });
        return;
      }
      console.error("Error downloading file:", error);
      if (!res.headersSent) res.status(500).json({ error: "Error downloading file" });
    }
  }

  /** Accepts the upload URL handed to the client or an /objects/ path; returns the /objects/ path. */
  normalizeObjectEntityPath(rawPath: string): string {
    if (rawPath.startsWith(UPLOAD_URL_PREFIX)) {
      return `${OBJECT_URL_PREFIX}${UPLOAD_PREFIX}${rawPath.slice(UPLOAD_URL_PREFIX.length)}`;
    }
    return rawPath;
  }

  private objectPathToKey(objectPath: string): string | null {
    if (!objectPath.startsWith(OBJECT_URL_PREFIX)) return null;
    const key = objectPath.slice(OBJECT_URL_PREFIX.length);
    if (!key.startsWith(UPLOAD_PREFIX)) return null;
    if (!UUID_RE.test(key.slice(UPLOAD_PREFIX.length))) return null;
    return key;
  }

  /**
   * Set an uploaded object's visibility. Only the object's owner may do this.
   * Returns the object's /objects/ path.
   */
  async trySetObjectEntityAclPolicy(rawPath: string, aclPolicy: ObjectAclPolicy): Promise<string> {
    const objectPath = this.normalizeObjectEntityPath(rawPath);
    const obj = await this.getObjectEntityFile(objectPath);
    if (obj.aclPolicy?.owner !== aclPolicy.owner) {
      // Hide existence of other users' files.
      throw new ObjectNotFoundError();
    }
    const { config, client } = getClient();
    await client.send(
      new CopyObjectCommand({
        Bucket: config.bucket,
        Key: obj.key,
        CopySource: `${config.bucket}/${obj.key}`,
        MetadataDirective: "REPLACE",
        ContentType: obj.contentType,
        Metadata: { ...obj.metadata, ...serializeAclPolicy(aclPolicy) },
      }),
    );
    return objectPath;
  }

  canAccessObjectEntity({
    userId,
    objectFile,
    requestedPermission,
  }: {
    userId?: string;
    objectFile: StoredObject;
    requestedPermission?: ObjectPermission;
  }): boolean {
    return canAccessObject({
      userId,
      aclPolicy: objectFile.aclPolicy,
      requestedPermission: requestedPermission ?? ObjectPermission.READ,
    });
  }
}
