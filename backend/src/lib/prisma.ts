import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "../env";
import { PrismaClient } from "../generated/prisma/client";

function extractSchema(connectionString: string): string | undefined {
  try {
    const url = new URL(connectionString);
    return url.searchParams.get("schema") || undefined;
  } catch {
    return undefined;
  }
}

const schema = extractSchema(env.DATABASE_URL);
const adapter = new PrismaPg(
  { connectionString: env.DATABASE_URL },
  schema ? { schema } : undefined
);
export const prisma = new PrismaClient({ adapter });
