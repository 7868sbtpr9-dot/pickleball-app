import { CATEGORIES } from "@pickleball/core";

export function GET() {
  return Response.json([...CATEGORIES].sort((a, b) => a.sortOrder - b.sortOrder));
}
