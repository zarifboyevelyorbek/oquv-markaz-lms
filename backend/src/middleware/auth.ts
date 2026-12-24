import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../env";
import { Role } from "../generated/prisma/client";
import { HttpError } from "../lib/httpError";
import { prisma } from "../lib/prisma";

export interface AuthUser {
  id: number;
  login: string;
  fullName: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const userCache = new Map<number, { user: AuthUser; isActive: boolean; expiresAt: number }>();

export function clearAuthCache(userId?: number) {
  if (userId !== undefined) userCache.delete(userId);
  else userCache.clear();
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next(new HttpError(401, "Avtorizatsiya talab qilinadi"));
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { userId: number };
    const cached = userCache.get(payload.userId);
    if (cached && cached.expiresAt > Date.now()) {
      if (!cached.isActive) {
        return next(new HttpError(401, "Foydalanuvchi faol emas yoki topilmadi"));
      }
      req.user = cached.user;
      return next();
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, login: true, fullName: true, role: true, isActive: true },
    });
    if (!user || !user.isActive) {
      userCache.delete(payload.userId);
      return next(new HttpError(401, "Foydalanuvchi faol emas yoki topilmadi"));
    }
    const authUser: AuthUser = {
      id: user.id,
      login: user.login,
      fullName: user.fullName,
      role: user.role,
    };
    userCache.set(user.id, { user: authUser, isActive: true, expiresAt: Date.now() + 30_000 });
    req.user = authUser;
    next();
  } catch {
    return next(new HttpError(401, "Token yaroqsiz yoki muddati tugagan"));
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new HttpError(401, "Avtorizatsiya talab qilinadi"));
    }
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, "Bu amal uchun ruxsatingiz yo'q"));
    }
    next();
  };
}
