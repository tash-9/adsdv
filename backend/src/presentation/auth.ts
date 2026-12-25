import { NextFunction, Request, Response } from "express";
import { parseToken } from "../core/security";
import { Container } from "../composition/container";

export interface AuthedRequest extends Request {
  user?: { sub: string; role: string };
  container?: Container;
}

export function requireUser(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.header("authorization");
  if (!header || !header.toLowerCase().startsWith("bearer ")) {
    res.status(401).json({ detail: "missing token" });
    return;
  }
  try {
    req.user = parseToken(header.slice(7), req.container!.config.tokenSecret);
    next();
  } catch (error) {
    res.status(401).json({ detail: error instanceof Error ? error.message : "invalid token" });
  }
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (req.user?.role !== "admin") {
    res.status(403).json({ detail: "admin role required" });
    return;
  }
  next();
}
