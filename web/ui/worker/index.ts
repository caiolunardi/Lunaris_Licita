// Worker EXCLUSIVO do laboratório F0; não importa R7 nem acessa D1/R2/Drive.
const response = (body: unknown, status: number, method: string) =>
  new Response(method === "HEAD" ? null : JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });

export default {
  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    const method = request.method.toUpperCase();
    if (method !== "GET" && method !== "HEAD") return response({ error: "method_not_allowed" }, 405, method);
    if (path === "/health") return response({ status: "ok", phase: "f0_visual_only", connected: false }, 200, method);
    return response({ error: "not_found" }, 404, method);
  }
};
