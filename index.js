require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// ============================================================
// SPORT KEYS TO SCAN
// ============================================================
const SPORT_KEYS = {
  all: [
    'soccer_epl',
    'soccer_uefa_champs_league',
    'soccer_finland_veikkausliiga',
    'basketball_nba',
    'basketball_euroleague',
    'tennis_atp_french_open',
    'tennis_wta_french_open',
    'icehockey_nhl',
    'icehockey_sweden_hockey_league'
  ],
  soccer: ['soccer_epl', 'soccer_uefa_champs_league', 'soccer_finland_veikkausliiga'],
  basketball: ['basketball_nba', 'basketball_euroleague'],
  tennis: ['tennis_atp_french_open', 'tennis_wta_french_open'],
  icehockey: ['icehockey_nhl', 'icehockey_sweden_hockey_league']
};

const BOOK_URLS = {
  'Unibet': 'https://unibet.com',
  'Betsson': 'https://betsson.com',
  'Pinnacle': 'https://pinnacle.com',
  'Coolbet': 'https://coolbet.com',
  'NordicBet': 'https://nordicbet.com',
  'DraftKings': 'https://draftkings.com',
  'FanDuel': 'https://fanduel.com',
  'BetMGM': 'https://betmgm.com',
  'Bet365': 'https://bet365.com',
  'William Hill': 'https://williamhill.com',
  'Ladbrokes': 'https://ladbrokes.com',
};

const SPORT_EMOJIS = {
  soccer: '⚽', basketball: '🏀', tennis: '🎾',
  icehockey: '🏒', americanfootball: '🏈', baseball: '⚾'
};

// ============================================================
// ARBITRAGE MATH
// ============================================================
function calculateArbitrage(odds, totalStake = 1000) {
  const impliedProbs = odds.map(o => 1 / o);
  const sumProbs = impliedProbs.reduce((a, b) => a + b, 0);

  if (sumProbs < 1.0) {
    const profitPct = ((1 - sumProbs) / sumProbs) * 100;
    const stakes = impliedProbs.map(p => Math.round((p / sumProbs) * totalStake));
    const totalReturn = Math.round(totalStake / sumProbs);
    return {
      isArb: true,
      profitPct: Math.round(profitPct * 100) / 100,
      stakes,
      totalReturn,
      sumProbs
    };
  }
  return { isArb: false };
}

// ============================================================
// PARSE ODDS API RESPONSE → FIND BEST ODDS PER OUTCOME
// ============================================================
function parseEvents(events) {
  const arbs = [];

  for (const event of events) {
    if (!event.bookmakers || event.bookmakers.length < 2) continue;

    // Build map: outcome name → best odds across all bookmakers
    const bestOdds = {};

    for (const bm of event.bookmakers) {
      const h2h = bm.markets?.find(m => m.key === 'h2h');
      if (!h2h) continue;

      for (const outcome of h2h.outcomes) {
        const name = outcome.name;
        if (!bestOdds[name] || outcome.price > bestOdds[name].odds) {
          bestOdds[name] = {
            book: bm.title,
            odds: outcome.price,
            url: BOOK_URLS[bm.title] || `https://www.google.com/search?q=${encodeURIComponent(bm.title)}`,
            lastUpdate: bm.last_update
          };
        }
      }
    }

    const outcomes = Object.entries(bestOdds);
    if (outcomes.length < 2) continue;

    // Filter out stale odds: skip if any bookmaker hasn't updated in 5+ minutes
    const now = Date.now();
    const stale = outcomes.some(([, v]) => {
      const age = now - new Date(v.lastUpdate).getTime();
      return age > 5 * 60 * 1000;
    });
    if (stale) continue;

    const allOdds = outcomes.map(([, v]) => v.odds);
    const result = calculateArbitrage(allOdds, 1000);

    if (!result.isArb) continue;

    // Skip suspicious arbs > 15% (likely bookmaker errors / palpable errors)
    if (result.profitPct > 15) continue;

    const sport = event.sport_key.split('_')[0];

    arbs.push({
      id: event.id,
      teams: `${event.home_team} vs ${event.away_team}`,
      sport,
      sportEmoji: SPORT_EMOJIS[sport] || '🏆',
      league: event.sport_title,
      commenceTime: event.commence_time,
      legs: outcomes.map(([name, v]) => ({
        book: v.book,
        url: v.url,
        outcome: name,
        odds: v.odds,
        lastUpdate: v.lastUpdate
      })),
      market: outcomes.length === 3 ? '1X2' : 'H2H',
      profitPct: result.profitPct,
      tier: result.profitPct >= 4 ? 'high' : result.profitPct >= 2 ? 'mid' : 'low'
    });
  }

  return arbs.sort((a, b) => b.profitPct - a.profitPct);
}

// ============================================================
// FETCH FROM THE ODDS API
// ============================================================
async function fetchSport(apiKey, sportKey, region) {
  const url = `https://api.the-odds-api.com/v4/sports/${sportKey}/odds/?apiKey=${apiKey}&regions=${region}&markets=h2h&oddsFormat=decimal&dateFormat=iso`;
  const res = await fetch(url);

  const remaining = res.headers.get('x-requests-remaining');
  const used = res.headers.get('x-requests-used');

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body}`);
  }

  const data = await res.json();
  return { data, remaining, used };
}

// ============================================================
// ROUTES
// ============================================================

// Health check
app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'ArbScan Backend', version: '1.0.0' });
});

// Main scan endpoint
// GET /api/scan?sport=all&region=eu&apiKey=YOUR_KEY
app.get('/api/scan', async (req, res) => {
  const { sport = 'all', region = 'eu', apiKey } = req.query;

  if (!apiKey) {
    return res.status(400).json({ error: 'apiKey on pakollinen parametri' });
  }

  const sportKeys = SPORT_KEYS[sport] || SPORT_KEYS.all;
  let allArbs = [];
  let totalScanned = 0;
  let creditsRemaining = null;
  let creditsUsed = null;
  const errors = [];

  for (const sportKey of sportKeys) {
    try {
      const { data, remaining, used } = await fetchSport(apiKey, sportKey, region);
      totalScanned += data.length;
      const arbs = parseEvents(data);
      allArbs = [...allArbs, ...arbs];
      if (remaining) creditsRemaining = remaining;
      if (used) creditsUsed = used;

      // Small delay to avoid rate limiting
      await new Promise(r => setTimeout(r, 150));
    } catch (err) {
      errors.push({ sport: sportKey, error: err.message });
      console.warn(`Skipped ${sportKey}:`, err.message);
    }
  }

  // Deduplicate by event id
  const seen = new Set();
  allArbs = allArbs.filter(a => {
    if (seen.has(a.id)) return false;
    seen.add(a.id);
    return true;
  });

  // Sort by profit
  allArbs.sort((a, b) => b.profitPct - a.profitPct);

  res.json({
    success: true,
    scannedAt: new Date().toISOString(),
    totalScanned,
    totalArbs: allArbs.length,
    creditsRemaining,
    creditsUsed,
    arbs: allArbs,
    errors: errors.length > 0 ? errors : undefined
  });
});

// Single sport endpoint
// GET /api/odds/:sport?region=eu&apiKey=YOUR_KEY
app.get('/api/odds/:sport', async (req, res) => {
  const { sport } = req.params;
  const { region = 'eu', apiKey } = req.query;

  if (!apiKey) {
    return res.status(400).json({ error: 'apiKey on pakollinen' });
  }

  try {
    const { data, remaining, used } = await fetchSport(apiKey, sport, region);
    const arbs = parseEvents(data);
    res.json({ arbs, creditsRemaining: remaining, creditsUsed: used });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// START
// ============================================================
app.listen(PORT, () => {
  console.log(`✅ ArbScan backend käynnissä portissa ${PORT}`);
});
