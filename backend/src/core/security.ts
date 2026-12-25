import crypto from "node:crypto";

export function hashPassword(password: string, salt = crypto.randomBytes(16).toString("hex")): string {
  const digest = crypto.pbkdf2Sync(password, salt, 120_000, 32, "sha256").toString("hex");
  return `${salt}$${digest}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, digest] = stored.split("$");
  if (!salt || !digest) return false;
  const candidate = crypto.pbkdf2Sync(password, salt, 120_000, 32, "sha256").toString("hex");
  return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(digest));
}

export function createToken(
  username: string,
  role: string,
  secret: string,
  ttlSeconds = 8 * 3600,
): string {
  const payload = { sub: username, role, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const raw = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(raw).digest("hex");
  return `${raw}.${signature}`;
}

export function parseToken(token: string, secret: string): { sub: string; role: string; exp: number } {
  const [raw, signature] = token.split(".");
  if (!raw || !signature) throw new Error("invalid token");
  const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    throw new Error("invalid token");
  }
  const payload = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as {
    sub: string;
    role: string;
    exp: number;
  };
  if (payload.exp < Math.floor(Date.now() / 1000)) throw new Error("token expired");
  return payload;
}
