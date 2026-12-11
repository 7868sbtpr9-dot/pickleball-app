import { SKILLS } from "@pickleball/core";

export function GET(_request: Request, { id }: { id: string }) {
  const skill = SKILLS.find((s) => s.id === id);
  if (!skill) {
    return Response.json(
      { error: { code: "NOT_FOUND", message: `skill ${id} not found` } },
      { status: 404 },
    );
  }
  return Response.json(skill);
}
