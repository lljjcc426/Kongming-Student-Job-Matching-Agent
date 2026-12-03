export const AGENT_USER_ID_STORAGE_KEY = "kongming.agent-memory.user-id.v1";
const IDENTITY_STORAGE_KEY = "kongming.identity.account.v2";

const identityEndpoint = () => import.meta.env.VITE_AGENT_MEMORY_API_URL || "/api/memory";

export type AppIdentity = {
  userId: string;
  nickname: string;
  registered: boolean;
  authenticated: boolean;
  hasPassword: boolean;
  accountKind: "user" | "demo";
  role: "user" | "admin";
  createdAt?: string;
  updatedAt?: string;
  sessionExpiresAt?: string;
};

type IdentityResponse = {
  ok: boolean;
  authenticated?: boolean;
  error?: string;
  identity?: AppIdentity;
  recoveryCode?: string;
};

export const isGuestId = (userId: string) => userId.startsWith("km_guest_");

export const getCachedIdentity = (): AppIdentity => {
  // Remove obsolete browser identity hints and drafts left by earlier guest sessions.
  localStorage.removeItem(AGENT_USER_ID_STORAGE_KEY);
  localStorage.removeItem(IDENTITY_STORAGE_KEY);
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("kongming-tex-project:km_guest_") || key === "kongming-tex-project:guest") localStorage.removeItem(key);
  }
  return { userId: "", nickname: "", registered: false, authenticated: false, hasPassword: false, accountKind: "user", role: "user" };
};

const requestIdentity = async (payload: Record<string, unknown>, requireIdentity = true) => {
  const response = await fetch(identityEndpoint(), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({})) as IdentityResponse;
  if (!response.ok || !data.ok || (requireIdentity && !data.identity)) {
    throw new Error(data.error || "账户服务暂不可用。");
  }
  return data;
};

export const loadAuthStatus = async () => {
  const data = await requestIdentity({ action: "auth-status" });
  return data.identity!;
};

export const registerAccount = async (nickname: string, password: string) => {
  const data = await requestIdentity({ action: "register", nickname, password });
  return {
    identity: data.identity!,
    recoveryCode: data.recoveryCode || "",
  };
};

export const loginAccount = async (nickname: string, password: string) => {
  const data = await requestIdentity({ action: "login", nickname, password });
  return data.identity!;
};

export const recoverAccount = async (
  nickname: string,
  recoveryCode: string,
  password: string,
) => {
  const data = await requestIdentity({ action: "recover-account", nickname, recoveryCode, password });
  return data.identity!;
};

export const loginDemoAccount = async () => {
  const data = await requestIdentity({ action: "login-demo" });
  return data.identity!;
};

export const logoutAccount = async () => {
  await requestIdentity({ action: "logout" }, false);
  return getCachedIdentity();
};
