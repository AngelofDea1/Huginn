export type GroupPlatform = "discord" | "telegram" | "web";
export type GroupPredictionStatus = "open" | "closed" | "resolved" | "cancelled";

export interface GroupPrediction {
  id: string;
  question: string;
  options: string[];
  platform: GroupPlatform;
  groupId: string;
  creatorId: string;
  status: GroupPredictionStatus;
  createdAt: number;
  closesAt: number;
  winningOptionIndex?: number;
  pools: number[];
}

export interface CreateGroupPredictionInput {
  id: string;
  question: string;
  options: string[];
  platform: GroupPlatform;
  groupId: string;
  creatorId: string;
  closesAt: number;
  now?: number;
}

export type BetEligibility =
  | { eligible: true }
  | { eligible: false; action: "redirect_to_link"; linkUrl: string; message: string };

const MAX_QUESTION_LENGTH = 200;
const MIN_QUESTION_LENGTH = 5;
const MAX_OPTIONS = 4;
const MIN_OPTIONS = 2;
const MAX_DURATION_MS = 365 * 24 * 60 * 60 * 1000;

export function createGroupPrediction(input: CreateGroupPredictionInput): GroupPrediction {
  const now = input.now ?? Date.now();
  const question = input.question.trim();
  if (question.length < MIN_QUESTION_LENGTH || question.length > MAX_QUESTION_LENGTH) {
    throw new Error(`Question must be between ${MIN_QUESTION_LENGTH} and ${MAX_QUESTION_LENGTH} characters.`);
  }

  const options = input.options.map((o) => o.trim()).filter(Boolean);
  if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) {
    throw new Error(`Prediction must have between ${MIN_OPTIONS} and ${MAX_OPTIONS} options.`);
  }

  const uniqueOptions = new Set(options.map((o) => o.toLowerCase()));
  if (uniqueOptions.size !== options.length) {
    throw new Error("Prediction options must be unique.");
  }

  if (!Number.isFinite(input.closesAt) || input.closesAt <= now) {
    throw new Error("Close time must be in the future.");
  }
  if (input.closesAt - now > MAX_DURATION_MS) {
    throw new Error("Close time cannot be more than 365 days in the future.");
  }

  if (!input.groupId.trim() || !input.creatorId.trim()) {
    throw new Error("Group ID and creator ID are required.");
  }

  return {
    id: input.id,
    question,
    options,
    platform: input.platform,
    groupId: input.groupId.trim(),
    creatorId: input.creatorId.trim(),
    status: "open",
    createdAt: now,
    closesAt: input.closesAt,
    pools: options.map(() => 0),
  };
}

export function resolveBetEligibility(hasLinkedWallet: boolean, linkUrl: string): BetEligibility {
  if (hasLinkedWallet) {
    return { eligible: true };
  }
  return {
    eligible: false,
    action: "redirect_to_link",
    linkUrl,
    message: "Link your Huginn wallet first to join and bet on this prediction.",
  };
}

export function placeGroupBet(
  prediction: GroupPrediction,
  optionIndex: number,
  amount: number,
  now: number = Date.now(),
): GroupPrediction {
  if (prediction.status !== "open" || now >= prediction.closesAt) {
    throw new Error("This prediction is closed for betting.");
  }
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= prediction.options.length) {
    throw new Error("Invalid prediction option.");
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Bet amount must be greater than zero.");
  }

  const pools = [...prediction.pools];
  pools[optionIndex] = (pools[optionIndex] ?? 0) + amount;
  return { ...prediction, pools };
}

export function resolveGroupPrediction(
  prediction: GroupPrediction,
  winningOptionIndex: number,
  actorId: string,
): GroupPrediction {
  if (actorId !== prediction.creatorId) {
    throw new Error("Only the prediction creator can resolve this market.");
  }
  if (prediction.status === "resolved" || prediction.status === "cancelled") {
    throw new Error("Prediction is already finalized.");
  }
  if (!Number.isInteger(winningOptionIndex) || winningOptionIndex < 0 || winningOptionIndex >= prediction.options.length) {
    throw new Error("Invalid winning option.");
  }

  return {
    ...prediction,
    status: "resolved",
    winningOptionIndex,
  };
}
