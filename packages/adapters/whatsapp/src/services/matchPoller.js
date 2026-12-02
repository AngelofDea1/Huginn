import {
  generateGoalAlert, generateRedCardAlert,
  generateHalfTimeReport, generateFullTimeReport,
  generateKickoffAlert, generateStoppageTimeAlert, 
  generateYellowCardAlert, generatePenaltyAlert,
  generateVarAlert
} from './ai.js';
import { generateVoiceNote } from './tts.js';
import { processMatchPredictions } from '../handlers/predict.js';
import { notifyMatchGroups } from './whatsapp.js';
import {
  getMatchState, initMatchState, updateMatchState,
  getGroupsFollowingMatch
} from '../utils/store.js';
import {
  persistMatchScore, getSubscribersForTeams
} from '../utils/subscriptionStore.js';
import { log } from '../utils/logger.js';
import { sendPushNotification } from './pushNotify.js';
import { matchEventBus } from './matchEvents.js';
import { buildEvents, getAllFixtures, getMatchDetail } from './apiFootball.js';

let fixtureCache = new Map();
let pollInProgress = false;
let pollTimer = null;

const pollIntervalMs = Number(process.env.API_FOOTBALL_POLL_INTERVAL_MS || 30 * 60 * 1000);
if (!Number.isFinite(pollIntervalMs) || pollIntervalMs < 60_000) {
  throw new Error('API_FOOTBALL_POLL_INTERVAL_MS must be at least 60000');
}

/**
 * Initializes the API-Football polling pipeline.
 */
export async function initMatchPoller() {
  log.info('poller', `Initializing API-Football polling every ${Math.round(pollIntervalMs / 60000)} minutes.`);

  matchEventBus.on('score_update', async (evt) => {
    try {
      await processMatchEvent(evt);
    } catch (err) {
      log.error('poller', `Error processing score event: ${err.message}`);
    }
  });

  try {
    await pollProviderFixtures();
  } catch (err) {
    log.error('poller', `Initial API-Football poll failed: ${err.message}`);
  }
  if (!pollTimer) {
    pollTimer = setInterval(() => {
      pollProviderFixtures().catch((err) => {
        log.error('poller', `API-Football polling failed: ${err.message}`);
      });
    }, pollIntervalMs);
  }
}

async function pollProviderFixtures() {
  if (pollInProgress) return;
  pollInProgress = true;
  try {
    const fixtures = await getAllFixtures();
    fixtureCache = new Map(fixtures.map((fixture) => [String(fixture.id), fixture]));

    for (const fixture of fixtures) {
      const matchId = String(fixture.id);
      if (!getGroupsFollowingMatch(matchId).length) continue;

      let state = getMatchState(matchId);
      if (!state) {
        initMatchState(matchId, {
          homeScore: fixture.home_score,
          awayScore: fixture.away_score,
          status: fixture.status,
          seeded: true,
        });
        continue;
      }

      const previousHome = state.homeScore;
      const previousAway = state.awayScore;
      const previousStatus = state.status;
      const live = fixture.status === 'LIVE' || fixture.status === 'HT';

      let hasNewGoalEvent = false;
      if (live) {
        const detail = await getMatchDetail(matchId);
        const events = buildEvents(detail.events, fixture);
        for (const event of events) {
          if (event.Seq > (state.lastSeq ?? 0)) {
            if (event.Action === 'goal' || event.Action === 'penalty_outcome') {
              hasNewGoalEvent = true;
            }
            await processMatchEvent(event);
            state = getMatchState(matchId);
          }
        }
      }

      state = getMatchState(matchId);
      const hasNewGoal = previousHome !== fixture.home_score || previousAway !== fixture.away_score;
      if (hasNewGoal && !hasNewGoalEvent) {
        const participant = fixture.home_score > previousHome ? 1 : 2;
        await processMatchEvent({
          FixtureId: fixture.id,
          Action: 'goal',
          Data: { Participant: participant },
          Score: {
            Participant1: { Total: { Goals: fixture.home_score } },
            Participant2: { Total: { Goals: fixture.away_score } },
          },
          Clock: { Seconds: (fixture.minute || 0) * 60 },
          Phase: fixture.status === 'HT' ? 3 : 2,
        });
        state = getMatchState(matchId);
      }

      if (fixture.status === 'LIVE' && previousStatus === 'NS') {
        await processMatchEvent({
          FixtureId: fixture.id,
          Action: 'kickoff',
          Score: {
            Participant1: { Total: { Goals: fixture.home_score } },
            Participant2: { Total: { Goals: fixture.away_score } },
          },
          Clock: { Seconds: (fixture.minute || 0) * 60 },
          Phase: 2,
        });
      } else if (fixture.status === 'HT' && previousStatus !== 'HT') {
        await processMatchEvent({
          FixtureId: fixture.id,
          Action: 'halftime_finalised',
          Score: {
            Participant1: { Total: { Goals: fixture.home_score } },
            Participant2: { Total: { Goals: fixture.away_score } },
          },
          Phase: 3,
        });
      } else if (fixture.status === 'LIVE' && previousStatus === 'HT') {
        await processMatchEvent({
          FixtureId: fixture.id,
          Action: 'kickoff_team',
          Score: {
            Participant1: { Total: { Goals: fixture.home_score } },
            Participant2: { Total: { Goals: fixture.away_score } },
          },
          Phase: 4,
        });
      } else if (fixture.status === 'FT' && previousStatus !== 'FT') {
        await processMatchEvent({
          FixtureId: fixture.id,
          Score: {
            Participant1: { Total: { Goals: fixture.home_score } },
            Participant2: { Total: { Goals: fixture.away_score } },
          },
          Phase: 5,
        });
      }

      if (state && ['NS', 'LIVE', 'HT', 'FT'].includes(fixture.status)) {
        updateMatchState(matchId, {
          homeScore: fixture.home_score,
          awayScore: fixture.away_score,
          status: fixture.status,
        });
      }
    }
  } finally {
    pollInProgress = false;
  }
}

async function processMatchEvent(evt) {
  const matchId = String(evt.FixtureId);
  const groups = getGroupsFollowingMatch(matchId);
  if (!groups.length) return; // No one cares about this match right now

  let fixture = fixtureCache.get(matchId);
  // Fallback if not in cache (could be a new match)
  if (!fixture) {
    const all = await getAllFixtures();
    fixture = all.find(f => String(f.id) === matchId);
    if (fixture) fixtureCache.set(matchId, fixture);
  }

  const homeTeam = fixture?.home_team?.name || 'Home';
  const awayTeam = fixture?.away_team?.name || 'Away';
  
  let state = getMatchState(matchId);
  if (!state) {
    initMatchState(matchId, {
      homeScore: 0,
      awayScore: 0,
      status: 'NS',
      seeded: false,
      lastSeq: -1
    });
    state = getMatchState(matchId);
  }

  // Prevent processing old events
  if (evt.Seq <= state.lastSeq && evt.Seq !== undefined) return;
  
  const currentHome = evt.Score?.Participant1?.Total?.Goals ?? state.homeScore;
  const currentAway = evt.Score?.Participant2?.Total?.Goals ?? state.awayScore;
  const evtMinute = evt.Clock?.Seconds ? Math.floor(evt.Clock.Seconds / 60) : (evt.Elapsed || '');

  const updates = [];
  let alertMsg = null;

  // Match event alert dispatch
  if (evt.Action === 'kickoff' || evt.Action === 'kickoff_team') {
    const half = evt.Phase === 3 || evt.Phase === 4 ? '2H' : '1H';
    alertMsg = await generateKickoffAlert({ half, homeTeam, awayTeam, vibe: 'hype' });
    state.status = 'LIVE';
  } else if (evt.Action === 'goal') {
    const team = evt.Data?.Participant === 1 ? 'home' : 'away';
    alertMsg = await generateGoalAlert({
      team, homeTeam, awayTeam, minute: evtMinute,
      homeScore: currentHome, awayScore: currentAway, vibe: 'hype'
    });
  } else if (evt.Action === 'penalty_outcome') {
    const team = evt.Data?.Participant === 1 ? 'home' : 'away';
    alertMsg = await generatePenaltyAlert({
      outcome: evt.Data?.Outcome, team, homeTeam, awayTeam, minute: evtMinute,
      homeScore: currentHome, awayScore: currentAway, vibe: 'hype'
    });
  } else if (evt.Action === 'var') {
    alertMsg = await generateVarAlert({
      homeTeam, awayTeam, minute: evtMinute,
      homeScore: currentHome, awayScore: currentAway, vibe: 'hype'
    });
  } else if (evt.Action === 'yellow_card') {
    const team = evt.Data?.Participant === 1 ? 'home' : 'away';
    alertMsg = await generateYellowCardAlert({
      team, homeTeam, awayTeam, minute: evtMinute,
      homeScore: currentHome, awayScore: currentAway, vibe: 'hype'
    });
  } else if (evt.Action === 'red_card') {
    const team = evt.Data?.Participant === 1 ? 'home' : 'away';
    alertMsg = await generateRedCardAlert({
      team, homeTeam, awayTeam, minute: evtMinute,
      homeScore: currentHome, awayScore: currentAway, vibe: 'hype'
    });
  } else if (evt.Action === 'additional_time') {
    alertMsg = await generateStoppageTimeAlert({
      minutes: evt.Data?.Minutes || 0,
      homeTeam, awayTeam,
      homeScore: currentHome, awayScore: currentAway, vibe: 'hype'
    });
  } else if (evt.Action === 'halftime_finalised') {
    alertMsg = await generateHalfTimeReport({
      homeTeam, awayTeam, homeScore: currentHome, awayScore: currentAway, highlights: []
    }, 'balanced');
    state.status = 'HT';
  } else if (evt.Phase === 5 && state.status !== 'FT') { // Match Finished
    alertMsg = await generateFullTimeReport({
      homeTeam, awayTeam, homeScore: currentHome, awayScore: currentAway, highlights: []
    }, 'balanced');
    state.status = 'FT';
    processMatchPredictions(matchId, homeTeam, awayTeam, currentHome, currentAway).catch(e => log.error('poller', 'prediction error: ' + e.message));
  }

  if (alertMsg) updates.push(alertMsg);

  if (evt.Seq !== undefined) state.lastSeq = evt.Seq;
  state.homeScore = currentHome;
  state.awayScore = currentAway;

  updateMatchState(matchId, state);
  await persistMatchScore(matchId, state);

  // Dispatch all updates
  for (const text of updates) {
    const voiceGroups = groups.filter(g => g.voiceEnabled);
    const silentGroups = groups.filter(g => !g.voiceEnabled);

    if (voiceGroups.length > 0) {
      const audioPath = await generateVoiceNote(text);
      await notifyMatchGroups(voiceGroups, text, audioPath);
    }
    
    if (silentGroups.length > 0) {
      await notifyMatchGroups(silentGroups, text, null);
    }
    
    // Web Push
    const teamSubscribers = await getSubscribersForTeams([homeTeam, awayTeam]);
    const payload = {
      title: `${homeTeam} vs ${awayTeam}`,
      body: text,
      icon: '/icons/icon-192x192.png',
      url: '/live-chat'
    };
    for (const subStr of teamSubscribers) {
      try {
        const sub = JSON.parse(subStr);
        await sendPushNotification(sub, payload);
      } catch (e) {}
    }
  }
}


