import { AUTH_SESSION_COOKIE, runAgentMemoryRequest } from "./agentMemoryCore.js";

const setSecurityHeaders = (response) => {
  response.setHeader("Cache-Control", "no-store, private");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("X-Robots-Tag", "noindex, nofollow");
};

export const sessionTokenFrom = (request) => {
  const cookieHeader = request.headers?.cookie || "";
  for (const segment of cookieHeader.split(";")) {
    const [name, ...value] = segment.trim().split("=");
    if (name === AUTH_SESSION_COOKIE) return value.join("=");
  }
  return "";
};

const setSessionCookie = (request, response, result) => {
  if (!result.sessionToken && !result.clearSession) return;
  const forwardedProtocol = String(request.headers?.["x-forwarded-proto"] || "");
  const secure = forwardedProtocol === "https" || process.env.NODE_ENV === "production";
  const maxAge = result.clearSession ? 0 : 30 * 24 * 60 * 60;
  const lifetime = result.payload.identity?.accountKind === "demo" ? "" : `; Max-Age=${maxAge}`;
  const value = result.clearSession ? "" : encodeURIComponent(result.sessionToken);
  response.setHeader(
    "Set-Cookie",
    `${AUTH_SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax${lifetime}${secure ? "; Secure" : ""}`,
  );
};

export default async function handler(request, response) {
  setSecurityHeaders(response);
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  if (request.method !== "POST") {
    response.statusCode = 405;
    response.setHeader("Allow", "POST");
    response.end(JSON.stringify({ ok: false, error: "只支持 POST 请求。" }));
    return;
  }

  const result = await runAgentMemoryRequest(request.body || {}, {
    sessionToken: sessionTokenFrom(request),
  });
  if (response.locals && result.payload.identity?.authenticated) response.locals.account = result.payload.identity;
  setSessionCookie(request, response, result);
  response.statusCode = result.status;
  response.end(JSON.stringify(result.payload));
}
