import { Redis } from "@upstash/redis";
import type { GroupPrediction } from "@/lib/group-predictions";

const INDEX_KEY = "huginn:group_predictions:index";
const itemKey = (id: string) => `huginn:group_predictions:item:${id}`;

const memoryStore = new Map<string, GroupPrediction>();

function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export async function saveGroupPrediction(prediction: GroupPrediction): Promise<void> {
  const redis = getRedis();
  if (redis) {
    await redis.set(itemKey(prediction.id), JSON.stringify(prediction));
    await redis.zadd(INDEX_KEY, { score: prediction.createdAt, member: prediction.id });
    return;
  }
  memoryStore.set(prediction.id, prediction);
}

export async function getGroupPrediction(id: string): Promise<GroupPrediction | null> {
  const redis = getRedis();
  if (redis) {
    const raw = await redis.get<string | GroupPrediction>(itemKey(id));
    if (!raw) return null;
    return typeof raw === "string" ? (JSON.parse(raw) as GroupPrediction) : raw;
  }
  return memoryStore.get(id) ?? null;
}

export async function listGroupPredictions(limit = 25): Promise<GroupPrediction[]> {
  const redis = getRedis();
  if (redis) {
    const ids = await redis.zrange<string[]>(INDEX_KEY, 0, Math.max(0, limit - 1), { rev: true });
    if (!ids.length) return [];
    const items = await Promise.all(ids.map((id) => getGroupPrediction(id)));
    return items.filter((item): item is GroupPrediction => item !== null);
  }
  return Array.from(memoryStore.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}
