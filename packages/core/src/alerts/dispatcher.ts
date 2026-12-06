import type { WalletPreferences } from '../preferences.ts';

export type MatchEventType = 'goal' | 'red_card' | 'kickoff' | 'result';

export interface NormalizedMatchEvent {
  fixtureId: number;
  operatorId: string;
  type: MatchEventType;
  minute: number;
  player: string;
  homeTeam: string;
  awayTeam: string;
  summary: string;
}

export function eventDedupKey(event: NormalizedMatchEvent): string {
  return `${event.fixtureId}:${event.type}:${event.minute}:${event.player.trim().toLowerCase()}`;
}

export function isQuietHour(prefs: WalletPreferences, utcHour: number): boolean {
  if (!prefs.quietHours) return false;
  const { startHourUtc, endHourUtc } = prefs.quietHours;
  if (startHourUtc <= endHourUtc) {
    return utcHour >= startHourUtc && utcHour < endHourUtc;
  }
  return utcHour >= startHourUtc || utcHour < endHourUtc;
}

export function shouldNotifyUser(
  prefs: WalletPreferences,
  event: NormalizedMatchEvent,
  utcHour: number
): boolean {
  if (prefs.operatorAlerts[event.operatorId] === false) return false;
  if (isQuietHour(prefs, utcHour)) return false;

  const prefType =
    event.type === 'goal'
      ? 'goals'
      : event.type === 'red_card'
        ? 'red_cards'
        : event.type;
  if (!prefs.alertTypes.includes(prefType)) return false;

  if (prefs.favouriteTeams.length === 0) return true;
  const teams = prefs.favouriteTeams.map((t) => t.toLowerCase());
  return (
    teams.includes(event.homeTeam.toLowerCase()) ||
    teams.includes(event.awayTeam.toLowerCase())
  );
}

export class AlertDispatcher {
  private readonly seen = new Set<string>();

  dispatch(
    events: NormalizedMatchEvent[],
    subscribers: WalletPreferences[],
    utcHour: number
  ): Array<{ wallet: string; event: NormalizedMatchEvent }> {
    const deliveries: Array<{ wallet: string; event: NormalizedMatchEvent }> = [];
    for (const event of events) {
      const key = eventDedupKey(event);
      if (this.seen.has(key)) continue;
      if (this.seen.size >= 10_000) {
        const oldest = this.seen.values().next().value;
        if (oldest !== undefined) this.seen.delete(oldest);
      }
      this.seen.add(key);

      for (const prefs of subscribers) {
        if (shouldNotifyUser(prefs, event, utcHour)) {
          deliveries.push({ wallet: prefs.wallet, event });
        }
      }
    }
    return deliveries;
  }
}
