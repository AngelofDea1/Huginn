export type AlertType = 'goals' | 'red_cards' | 'kickoff' | 'result';

export interface QuietHours {
  startHourUtc: number;
  endHourUtc: number;
}

export interface WalletPreferences {
  wallet: string;
  favouriteTeams: string[];
  alertTypes: AlertType[];
  quietHours: QuietHours | null;
  language: string;
  operatorAlerts: Record<string, boolean>;
}

const VALID_ALERT_TYPES = new Set<AlertType>(['goals', 'red_cards', 'kickoff', 'result']);

export function validatePreferences(prefs: WalletPreferences): WalletPreferences {
  if (!prefs.wallet.trim()) throw new Error('Wallet address is required');

  for (const alertType of prefs.alertTypes) {
    if (!VALID_ALERT_TYPES.has(alertType)) {
      throw new Error(`Unsupported alert type: ${alertType}`);
    }
  }

  if (prefs.quietHours) {
    const { startHourUtc, endHourUtc } = prefs.quietHours;
    if (
      !Number.isInteger(startHourUtc) ||
      !Number.isInteger(endHourUtc) ||
      startHourUtc < 0 ||
      startHourUtc > 23 ||
      endHourUtc < 0 ||
      endHourUtc > 23
    ) {
      throw new Error('Quiet hours must be integer UTC hours between 0 and 23');
    }
  }

  return {
    ...prefs,
    favouriteTeams: prefs.favouriteTeams.map((t) => t.trim()).filter(Boolean),
    language: prefs.language.trim() || 'en',
  };
}
