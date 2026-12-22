import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { HttpError } from "../lib/httpError";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      details: err.details,
    });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Ma'lumotlar noto'g'ri kiritilgan",
      details: err.issues,
    });
  }
  const prismaErr = err as { code?: string };
  if (prismaErr?.code === "P2002") {
    return res.status(409).json({ error: "Bunday ma'lumot allaqachon mavjud" });
  }
  if (prismaErr?.code === "P2025") {
    return res.status(404).json({ error: "So'ralgan yozuv topilmadi" });
  }
  if (prismaErr?.code === "P2003") {
    return res.status(400).json({ error: "Bog'langan ma'lumot topilmadi" });
  }
  console.error("Unhandled error:", err);
  return res.status(500).json({ error: "Serverda ichki xatolik yuz berdi" });
}
