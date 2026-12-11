import { SKILLS } from "@pickleball/core";

export function GET(request: Request) {
  const categoryId = new URL(request.url).searchParams.get("category") ?? undefined;
  const data = categoryId ? SKILLS.filter((s) => s.categoryId === categoryId) : SKILLS;
  return Response.json(data);
}
