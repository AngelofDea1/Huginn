import type { WalletPosition } from './connectors/types.ts';

export type ChatPlatform = 'telegram' | 'discord' | 'whatsapp';

export interface HuginnProfile {
  wallet: string;
  identities: Partial<Record<ChatPlatform, string>>;
  activeOperatorId: string;
}

export interface ChatContext {
  platform: ChatPlatform;
  chatId: string;
  isGroup: boolean;
  boundOperatorId?: string;
}

/** Resolves the active operator for a chat: group bindings override DM selection. */
export function resolveActiveOperator(
  profile: HuginnProfile,
  chat: ChatContext,
  defaultOperatorId = 'huginn-anchor'
): string {
  if (chat.isGroup) {
    return chat.boundOperatorId || defaultOperatorId;
  }
  return profile.activeOperatorId || defaultOperatorId;
}

/** Switches a user's active operator in DMs. */
export function switchActiveOperator(profile: HuginnProfile, operatorId: string): HuginnProfile {
  if (!operatorId.trim()) {
    throw new Error('Operator ID is required');
  }
  return { ...profile, activeOperatorId: operatorId.trim() };
}

/** Groups wallet positions by operator name for `/portfolio`. */
export function groupPortfolioByOperator(
  positions: WalletPosition[]
): Record<string, WalletPosition[]> {
  const grouped: Record<string, WalletPosition[]> = {};
  for (const pos of positions) {
    const key = pos.operatorName || pos.operatorId;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(pos);
  }
  return grouped;
}
