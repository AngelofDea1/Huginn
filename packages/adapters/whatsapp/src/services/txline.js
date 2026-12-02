import axios from 'axios';
import { log } from '../utils/logger.js';
import { getValidToken, refreshToken } from './auth.js';

const BASE_URL = process.env.TXLINE_BASE_URL || 'https://txline.txodds.com/api';

const EVENT_TYPES = new Map([
  ['goal', 'goal'],
  ['kickoff', 'kickoff'],
  ['kickoff_team', 'kickoff'],
  ['halftime_finalised', 'halftime'],
  ['fulltime_finalised', 'fulltime'],
  ['red_card', 'red_card'],
  ['yellow_card', 'yellow_card'],
  ['penalty_goal', 'penalty_goal'],
  ['penalty_outcome', 'penalty_outcome'],
  ['var', 'var'],
  ['additional_time', 'added_time'],
  ['added_time', 'added_time'],
]);

export function buildEvents(updates) {
  if (!Array.isArray(updates)) return [];

  return updates.flatMap((update) => {
    const type = EVENT_TYPES.get(update?.Action);
    if (!type) return [];

    return [{
      type,
      seq: Number.isSafeInteger(update.Seq) ? update.Seq : null,
      minute: Number.isFinite(update.Clock?.Seconds)
        ? Math.floor(update.Clock.Seconds / 60)
        : (Number.isFinite(update.Elapsed) ? update.Elapsed : null),
      data: update.Data ?? {},
      phase: update.Phase ?? null,
    }];
  });
}

export function resolveLiveStatus(fixture) {
  if (!fixture || typeof fixture !== 'object') return 'NS';

  const kickoff = Date.parse(fixture.StartTime ?? fixture.kickoff_time ?? '');
  if (Number.isFinite(kickoff) && kickoff > Date.now()) return 'NS';

  const status = String(fixture.Status ?? fixture.status ?? '').toUpperCase();
  const phase = Number(fixture.Phase);
  if (phase === 5 || ['FT', 'FINISHED', 'FULL_TIME'].includes(status)) return 'FT';
  if (phase === 3 || ['HT', 'HALF_TIME', 'HALFTIME'].includes(status)) return 'HT';
  if (
    fixture.GameState === 'live'
    || fixture.GameState === 2
    || fixture.GameState === 3
    || status === 'LIVE'
  ) {
    return 'LIVE';
  }
  return 'NS';
}

export function shouldSurfaceLiveMatch(candidateStatus, previousStatus) {
  return ['LIVE', 'HT'].includes(candidateStatus) && candidateStatus === previousStatus;
}

// Create an axios instance for TXLine requests
const txlineClient = axios.create({ baseURL: BASE_URL, timeout: 10000 });

txlineClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    // If it's a 401 and we haven't already retried
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      log.warn('txline', 'Received 401 Unauthorized. Refreshing token...');
      try {
        const newToken = await refreshToken();
        originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
        return txlineClient(originalRequest);
      } catch (err) {
        log.error('txline', `Token refresh failed: ${err.message}`);
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  }
);

async function getHeaders() {
  const token = await getValidToken();
  return {
    'Authorization': `Bearer ${token}`,
    'X-Api-Token': process.env.TXLINE_API_KEY,
    'Content-Type': 'application/json'
  };
}

export async function getAllFixtures() {
  try {
    const headers = await getHeaders();
    const { data } = await txlineClient.get('/fixtures/snapshot', { headers });
    let fixtures = [];
    if (data && Array.isArray(data)) {
      fixtures = data.map(m => {
        const home_score = m.Score?.Participant1?.Total?.Goals || 0;
        const away_score = m.Score?.Participant2?.Total?.Goals || 0;
        const minute = m.Clock?.Seconds ? Math.floor(m.Clock.Seconds / 60) : 0;
        return {
          id: m.FixtureId,
          home_team: { name: m.Participant1 },
          away_team: { name: m.Participant2 },
          home_score,
          away_score,
          minute,
          kickoff_time: m.StartTime ? new Date(m.StartTime).toISOString() : new Date().toISOString(),
          status: resolveLiveStatus(m)
        };
      });
    }
    return fixtures;
  } catch (err) {
    log.error('Error fetching fixtures:', err.message);
    return [];
  }
}

export async function searchMatch(query) {
  const all = await getAllFixtures();
  const q = query.toLowerCase();
  return all.filter(m => 
    m.status !== 'FT' &&
    (m.home_team?.name?.toLowerCase().includes(q) || 
     m.away_team?.name?.toLowerCase().includes(q))
  ).sort((a, b) => new Date(a.kickoff_time) - new Date(b.kickoff_time));
}

function parseScore(update) {
  if (!update || !update.Score) return { home: 0, away: 0 };
  return {
    home: update.Score.Participant1?.Total?.Goals || 0,
    away: update.Score.Participant2?.Total?.Goals || 0
  };
}

export async function getMatchDetail(matchId) {
  try {
    const headers = await getHeaders();
    const { data } = await txlineClient.get(`/scores/snapshot/${matchId}`, { headers });
    if (!data || data.length === 0) return null;

    const events = Array.isArray(data) ? data : [data];
    if (events.length === 0) return null;

    let latestWithScore = events[events.length - 1];
    for (let i = events.length - 1; i >= 0; i--) {
      if (events[i].Score) {
        latestWithScore = events[i];
        break;
      }
    }

    const score = parseScore(latestWithScore);
    const latest = events[events.length - 1];
    const minute = latest.Clock?.Seconds ? Math.floor(latest.Clock.Seconds / 60) : (latest.Elapsed || 0);

    const status = resolveLiveStatus(latest);

    return {
      id: matchId,
      home_score: score.home,
      away_score: score.away,
      minute,
      status,
      events: events.sort((a, b) => (a.Seq || 0) - (b.Seq || 0)).map(d => ({ action: d.Action, seq: d.Seq, data: d.Data, phase: d.Phase })),
      _raw: latest
    };
  } catch (err) {
    log.error(`Error fetching match detail for ${matchId}:`, err.message);
    return null;
  }
}

export async function getLiveMatches() {
  const all = await getAllFixtures();
  return all.filter(m => m.status === 'LIVE' || m.status === 'HT');
}

export async function getUpcomingMatches(hoursAhead = 6) {
  const all = await getAllFixtures();
  const now = Date.now();
  const cutoff = now + (hoursAhead * 60 * 60 * 1000);
  return all.filter(m => {
    const kick = new Date(m.kickoff_time).getTime();
    return kick > now && kick < cutoff;
  }).sort((a, b) => new Date(a.kickoff_time) - new Date(b.kickoff_time));
}

export async function getFixtureSchedule() {
  const all = await getAllFixtures();
  const now = Date.now();
  return all.filter(m => new Date(m.kickoff_time).getTime() > now)
            .sort((a, b) => new Date(a.kickoff_time) - new Date(b.kickoff_time));
}

export async function getMatchOdds(matchId) {
  try {
    const headers = await getHeaders();
    const { data } = await txlineClient.get(`/odds/snapshot/${matchId}`, { headers });
    if (!data || data.length === 0) return null;
    return Array.isArray(data) ? data[data.length - 1] : data;
  } catch (err) {
    log.error(`Error fetching match odds for ${matchId}:`, err.message);
    return null;
  }
}

export function formatOdds(oddsObj) {
  if (!oddsObj) return '';
  return `Home: ${oddsObj.home || '-'}, Draw: ${oddsObj.draw || '-'}, Away: ${oddsObj.away || '-'}`;
}

export function detectOddsShift(oldOdds, newOdds) {
  if (!oldOdds || !newOdds) return null;
  const shift = Math.abs((newOdds.home || 0) - (oldOdds.home || 0));
  if (shift > 0.5) {
    return `Significant odds shift detected: Home odds changed by ${shift.toFixed(2)}`;
  }
  return null;
}
