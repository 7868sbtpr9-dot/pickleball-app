export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function assertClientEventId(value: unknown): string {
  if (typeof value !== "string" || value.length < 8 || value.length > 100) {
    throw new AppError(400, "CLIENT_EVENT_ID_REQUIRED", "请提供有效的 X-Client-Event-Id");
  }
  return value;
}
