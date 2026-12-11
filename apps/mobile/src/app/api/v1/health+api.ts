// 同源 API 路由（Expo Router）：开发期在 8081 上提供 /api/v1/*，数据与后端共享 @pickleball/core。
// 生产环境由 apps/api（Fastify）提供同名端点，通过 EXPO_PUBLIC_API_URL 指向其绝对地址。
export function GET() {
  return Response.json({
    status: "ok",
    service: "pickleball-api",
    version: "0.1.0",
    timestamp: new Date().toISOString(),
  });
}
