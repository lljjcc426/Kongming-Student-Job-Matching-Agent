import { isGuestId } from "../identity/identityClient";
import type { GrowthPlan } from "./types";

const memoryEndpoint = () => import.meta.env.VITE_AGENT_MEMORY_API_URL || "/api/memory";

type GrowthResponse = {
  ok: boolean;
  error?: string;
  plan?: GrowthPlan | null;
};

const request = async (userId: string, payload: Record<string, unknown>) => {
  const response = await fetch(memoryEndpoint(), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ ...payload, userId }),
  });
  const data = await response.json().catch(() => ({})) as GrowthResponse;
  if (!response.ok || !data.ok) {
    throw new Error(data.error || "成长计划服务暂不可用。");
  }
  return data.plan ?? null;
};

export const loadGrowthPlan = (userId: string) => isGuestId(userId) ? Promise.resolve(null) : request(userId, { action: "load-growth" });
export const saveGrowthPlan = (userId: string, plan: GrowthPlan) => isGuestId(userId) ? Promise.resolve(plan) : request(userId, { action: "save-growth", plan });
