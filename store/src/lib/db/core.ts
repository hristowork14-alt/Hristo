/**
 * Database + file storage client for Neon.
 *
 * - Data: Neon's Data API (PostgREST-compatible) with the same query builder
 *   style the app already uses (`db.from("books").select(...)`).
 *   Every request carries a short-lived token signed with our private key; the
 *   database only trusts tokens whose public key we published (JWKS), and only
 *   the `service_role` token can read or write anything. Browsers never talk
 *   to the database directly.
 * - Files: Neon Object Storage (S3-compatible). Covers live in the public
 *   bucket; book PDFs, samples and personal watermarked copies stay private and
 *   are handed out through links that expire after a couple of minutes.
 *
 * This file has no "server-only" marker so the seed and admin scripts can use it.
 * App code should import from "@/lib/supabase/admin" instead.
 */
import { PostgrestClient } from "@supabase/postgrest-js";
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { SignJWT, importPKCS8, type CryptoKey } from "jose";
import type { Database } from "@/lib/database.types";

export type DbConfig = {
  dataApiUrl: string;
  jwtKid: string;
  jwtPrivateKey: string; // PEM, or base64 of a PEM
  jwtAudience: string;
  storageEndpoint: string;
  storageRegion: string;
  storageAccessKeyId: string;
  storageSecretAccessKey: string;
};

export function configFromEnv(e: NodeJS.ProcessEnv = process.env): DbConfig {
  const missing = [
    "NEON_DATA_API_URL",
    "DATA_API_JWT_KID",
    "DATA_API_JWT_PRIVATE_KEY",
    "NEON_STORAGE_ENDPOINT",
    "NEON_STORAGE_ACCESS_KEY_ID",
    "NEON_STORAGE_SECRET_ACCESS_KEY",
  ].filter((k) => !e[k]);
  if (missing.length) throw new Error(`Database is not configured. Missing: ${missing.join(", ")}`);
  return {
    dataApiUrl: e.NEON_DATA_API_URL!,
    jwtKid: e.DATA_API_JWT_KID!,
    jwtPrivateKey: e.DATA_API_JWT_PRIVATE_KEY!,
    jwtAudience: e.DATA_API_JWT_AUDIENCE ?? "novellum-data-api",
    storageEndpoint: e.NEON_STORAGE_ENDPOINT!,
    storageRegion: e.NEON_STORAGE_REGION ?? "us-east-1",
    storageAccessKeyId: e.NEON_STORAGE_ACCESS_KEY_ID!,
    storageSecretAccessKey: e.NEON_STORAGE_SECRET_ACCESS_KEY!,
  };
}

/* ── Service token ───────────────────────────────────────────────────── */

function makeTokenSource(cfg: DbConfig) {
  let keyPromise: Promise<CryptoKey> | null = null;
  let token: { value: string; exp: number } | null = null;
  const pem = cfg.jwtPrivateKey.includes("BEGIN") ? cfg.jwtPrivateKey : Buffer.from(cfg.jwtPrivateKey, "base64").toString("utf8");
  return async () => {
    const now = Math.floor(Date.now() / 1000);
    if (token && token.exp - 60 > now) return token.value;
    keyPromise ??= importPKCS8(pem.replace(/\\n/g, "\n"), "RS256");
    const exp = now + 15 * 60;
    const value = await new SignJWT({ role: "service_role" })
      .setProtectedHeader({ alg: "RS256", kid: cfg.jwtKid, typ: "JWT" })
      .setIssuedAt(now)
      .setExpirationTime(exp)
      .setAudience(cfg.jwtAudience)
      .setSubject("novellum-server")
      .sign(await keyPromise);
    token = { value, exp };
    return value;
  };
}

/* ── Storage ─────────────────────────────────────────────────────────── */

type StorageError = { message: string };
type Result<T> = { data: T; error: null } | { data: null; error: StorageError };

/** Logical folders the app uses, mapped onto the two real buckets. */
const BUCKETS: Record<string, { bucket: "public" | "private"; prefix: string }> = {
  covers: { bucket: "public", prefix: "covers/" },
  books: { bucket: "private", prefix: "books/" },
  samples: { bucket: "private", prefix: "samples/" },
  deliveries: { bucket: "private", prefix: "deliveries/" },
};

const fail = (e: unknown): { data: null; error: StorageError } => ({
  data: null,
  error: { message: e instanceof Error ? e.message : String(e) },
});

export function publicFileUrl(endpoint: string, logicalBucket: string, path: string) {
  const b = BUCKETS[logicalBucket];
  const key = `${b.prefix}${path}`.split("/").map(encodeURIComponent).join("/");
  return `${endpoint.replace(/\/$/, "")}/${b.bucket}/${key}`;
}

function makeStorage(cfg: DbConfig) {
  const s3 = new S3Client({
    endpoint: cfg.storageEndpoint,
    region: cfg.storageRegion,
    forcePathStyle: true,
    credentials: { accessKeyId: cfg.storageAccessKeyId, secretAccessKey: cfg.storageSecretAccessKey },
  });

  return {
    from(logical: keyof typeof BUCKETS | string) {
      const b = BUCKETS[logical];
      if (!b) throw new Error(`Unknown storage bucket "${logical}"`);
      const key = (p: string) => `${b.prefix}${p.replace(/^\/+/, "")}`;

      return {
        async download(path: string): Promise<Result<Blob>> {
          try {
            const out = await s3.send(new GetObjectCommand({ Bucket: b.bucket, Key: key(path) }));
            const bytes = await out.Body!.transformToByteArray();
            return { data: new Blob([bytes as BlobPart], { type: out.ContentType ?? "application/octet-stream" }), error: null };
          } catch (e) {
            return fail(e);
          }
        },

        async upload(
          path: string,
          body: Uint8Array | Buffer | Blob | ArrayBuffer,
          opts: { contentType?: string; upsert?: boolean; cacheControl?: string } = {},
        ): Promise<Result<{ path: string }>> {
          try {
            if (opts.upsert === false) {
              const exists = await s3
                .send(new HeadObjectCommand({ Bucket: b.bucket, Key: key(path) }))
                .then(() => true)
                .catch(() => false);
              if (exists) return fail(new Error("The resource already exists"));
            }
            const data =
              body instanceof Blob ? new Uint8Array(await body.arrayBuffer()) : body instanceof ArrayBuffer ? new Uint8Array(body) : body;
            await s3.send(
              new PutObjectCommand({
                Bucket: b.bucket,
                Key: key(path),
                Body: data,
                ContentType: opts.contentType,
                CacheControl: opts.cacheControl ? `max-age=${opts.cacheControl}` : undefined,
              }),
            );
            return { data: { path }, error: null };
          } catch (e) {
            return fail(e);
          }
        },

        async remove(paths: string[]): Promise<Result<{ name: string }[]>> {
          try {
            await Promise.all(paths.map((p) => s3.send(new DeleteObjectCommand({ Bucket: b.bucket, Key: key(p) }))));
            return { data: paths.map((name) => ({ name })), error: null };
          } catch (e) {
            return fail(e);
          }
        },

        async list(folder: string, opts: { limit?: number } = {}): Promise<Result<{ name: string }[]>> {
          try {
            const prefix = key(folder.replace(/\/?$/, "/"));
            const out = await s3.send(new ListObjectsV2Command({ Bucket: b.bucket, Prefix: prefix, MaxKeys: opts.limit ?? 100 }));
            return { data: (out.Contents ?? []).map((o) => ({ name: (o.Key ?? "").slice(prefix.length) })), error: null };
          } catch (e) {
            return fail(e);
          }
        },

        async createSignedUrl(path: string, expiresIn: number, opts: { download?: string } = {}): Promise<Result<{ signedUrl: string }>> {
          try {
            const signedUrl = await getSignedUrl(
              s3,
              new GetObjectCommand({
                Bucket: b.bucket,
                Key: key(path),
                ResponseContentDisposition: opts.download ? `attachment; filename="${opts.download.replace(/"/g, "")}"` : undefined,
              }),
              { expiresIn },
            );
            return { data: { signedUrl }, error: null };
          } catch (e) {
            return fail(e);
          }
        },

        /** One-time upload link for the browser (HTTP PUT, valid for 10 minutes). */
        async createSignedUploadUrl(path: string): Promise<Result<{ path: string; signedUrl: string }>> {
          try {
            const signedUrl = await getSignedUrl(s3, new PutObjectCommand({ Bucket: b.bucket, Key: key(path) }), { expiresIn: 600 });
            return { data: { path, signedUrl }, error: null };
          } catch (e) {
            return fail(e);
          }
        },

        getPublicUrl(path: string) {
          return { data: { publicUrl: publicFileUrl(cfg.storageEndpoint, logical, path) } };
        },
      };
    },
  };
}

/* ── Client ──────────────────────────────────────────────────────────── */

export function createDb(cfg: DbConfig) {
  const getToken = makeTokenSource(cfg);
  const authedFetch: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${await getToken()}`);
    return fetch(input, { ...init, headers, cache: "no-store" });
  };
  const rest = new PostgrestClient<Database>(cfg.dataApiUrl, { fetch: authedFetch });
  return {
    from: rest.from.bind(rest) as typeof rest.from,
    rpc: rest.rpc.bind(rest) as typeof rest.rpc,
    storage: makeStorage(cfg),
  };
}

export type Db = ReturnType<typeof createDb>;
