#!/usr/bin/env node
/*
 * Launchpad build script.
 * Holds the app data (APPS) and category tokens (CATS), reads template.html,
 * embeds each app's screenshot thumbnail as a base64 data URI, substitutes the
 * "__DATA_JSON__" placeholder, and writes index.html.
 *
 * To add app #N:
 *   1. Add one entry to APPS below (set `shipped` to the YYYY-MM-DD ship date).
 *   2. git push.  The GitHub Action screenshots the live URL, rebuilds, and commits.
 * Locally you can also just run:  node build.js   (uses whatever screenshots exist)
 *
 * `shipped` is a date, not a day count — build.js computes "Xd ago" at build time,
 * so the daily cron keeps every label correct without you touching anything.
 */
const fs = require('fs');
const path = require('path');

// ---- category color tokens (kept in sync with template.html CSS vars) ----
const CATS = {
  Personal:   { label: 'Personal',            accent: '#7c6cff' },
  Fun:        { label: 'Fun & experiments',    accent: '#f5a524' },
  Work:       { label: 'Work',                 accent: '#3b82f6' },
  New:        { label: 'New / uncategorised',  accent: '#8a8f98' },  // auto-added apps land here for triage
};

// ---- the data: one entry per shipped app ----
const APPS = [
  { slug:'splitlah',                  name:'SplitLah',                  cat:'Personal',   icon:'receipt',   url:'https://ncheewee.github.io/splitlah/',                   shipped:'2026-06-13', desc:'Split trip expenses with friends without the group-chat math. Add a trip, log who paid for what, and it settles up who owes who.' },
  { slug:'second-brain-manager',      name:'Second Brain Manager',      cat:'Personal',   icon:'idea',      url:'https://ncheewee.github.io/second-brain-manager/',       shipped:'2026-06-10', desc:'A frontend for browsing and editing entries in the personal Second Brain knowledge base.' },
  { slug:'sg-ev-tco-calculator',      name:'SG EV TCO Calculator',      cat:'Personal',   icon:'bolt',      url:'https://ncheewee.github.io/sg-ev-tco-calculator/',       shipped:'2026-06-22', desc:'Total cost of ownership calculator for EVs in Singapore — COE, road tax, and charging costs included.' },
  { slug:'sg-ev-decision-lab',        name:'SG EV Decision Lab',        cat:'Personal',   icon:'car',       url:'https://ncheewee.github.io/sg-ev-decision-lab/',         shipped:'2026-06-28', desc:'Singapore EV comparison, dealer checklist, and 10-year decision lab for the buy-vs-renew call.' },
  { slug:'inspectpro',                name:'InspectPro',                cat:'Work',       icon:'clipboard', url:'https://ncheewee.github.io/inspectPro/',                 shipped:'2026-06-13', desc:'Manage property inspection checklists end to end, from scheduling a walkthrough to filing the final report.' },
  { slug:'meteriq',                   name:'MeterIQ',                   cat:'Work',       icon:'gauge',     url:'https://ncheewee.github.io/MeterIQ/',                    shipped:'2026-05-23', desc:'Smart utility meter reader — capture a meter photo and log the reading without manual entry.' },
  { slug:'wc2026-predictor',          name:'WC2026 Prediction Net',     cat:'Fun',        icon:'ball',      url:'https://ncheewee.github.io/wc2026-predictor/',           shipped:'2026-06-28', desc:"World Cup 2026 predictor running Elo ratings through a Monte Carlo simulation to forecast each team's title odds." },
  { slug:'oracle-26',                 name:'Oracle 26',                 cat:'Fun',        icon:'trend',     url:'https://ncheewee.github.io/oracle-26/',                  shipped:'2026-06-28', desc:'A data-backed World Cup intelligence dashboard — live tournament odds, model readiness, and match-by-match forecasts.' },
  { slug:'enigma-print',              name:'Enigma Print',              cat:'Fun',        icon:'box',       url:'https://ncheewee.github.io/enigma-print/',               shipped:'2026-06-07', desc:'Companion mobile dashboard for a 3D-printed puzzle box.' },
  { slug:'lift-report',               name:'Lift Performance Reporting',cat:'Work',       icon:'building',  url:'https://ncheewee.github.io/lift-report/',                shipped:'2026-06-27', desc:'Monthly lift breakdown and mantrap reporting across the portfolio, with trend charts and AI-generated insights.' },
  { slug:'gpm-asset-performance-pane',name:'GPM Asset Performance Pane',cat:'Work',       icon:'tower',     url:'https://ncheewee.github.io/gpm-asset-performance-pane/',  shipped:'2026-06-08', desc:'Asset performance dashboard for the GPM portfolio.' },
  { slug:'japan-team-pulse-survey',   name:'Japan Team Pulse Survey',   cat:'Work',       icon:'message',   url:'https://ncheewee.github.io/japan-team-pulse-survey/',     shipped:'2026-04-04', desc:'Bilingual EN/JP pulse survey tool for the Japan team.' },
  { slug:'ippt-tracker',              name:'IPPT Tracker',              cat:'Personal',   icon:'run',       url:'https://ncheewee.github.io/ippt-tracker/',               shipped:'2026-06-29', desc:'Personal Singapore IPPT tracker with official scoring, live milestones, history and trends — no typing.' },
  { slug:'route7',                    name:'Route 7 Tour Portal',       cat:'Personal',   icon:'map',       url:'https://ncheewee.github.io/route7/',                     shipped:'2026-07-01', desc:'Tour portal for Taiwan’s Route 7 (Yilan → Taoyuan) — live road conditions, stops, and things to know for the drive.' },
  { slug:'inventory-tracker', name:'Inventory Tracker', cat:'New', icon:'sparkles', url:'https://ncheewee.github.io/inventory-tracker/', shipped:'2026-07-11', desc:'📦 Mobile-first inventory tracker: camera + Gemini OCR, Google Sheet backend, Telegram notifications, weekly reports' },
  { slug:'sg-car-recommender', name:'Sg Car Recommender', cat:'New', icon:'sparkles', url:'https://ncheewee.github.io/sg-car-recommender/', shipped:'2026-07-08', desc:'SG car buying recommender — 10-yr TCO + weighted scoring for the Nov 2026 COE decision. Neon-backed Launchpad app.' },
  { slug:'ncheewee.github.io', name:'Ncheewee.Github.Io', cat:'New', icon:'sparkles', url:'https://ncheewee.github.io/ncheewee.github.io/', shipped:'2026-07-17', desc:'Root site for ncheewee.github.io (hosts Digital Asset Links for SplitLah Android app)' },
  { slug:'crossborder-sg', name:'Crossborder Sg', cat:'New', icon:'sparkles', url:'https://ncheewee.github.io/crossborder-sg/', shipped:'2026-07-17', desc:'AI-assisted Singapore–Johor checkpoint recommendation mockup' },
  { slug:'leasekaki', name:'Leasekaki', cat:'New', icon:'sparkles', url:'https://ncheewee.github.io/leasekaki/', shipped:'2026-07-17', desc:'' },
  { slug:'eatwhat', name:'Eatwhat', cat:'New', icon:'sparkles', url:'https://ncheewee.github.io/eatwhat/', shipped:'2026-07-19', desc:'EatWhat — decide what to eat in 30 seconds' },
  { slug:'chemquest', name:'Chemquest', cat:'New', icon:'sparkles', url:'https://ncheewee.github.io/chemquest/', shipped:'2026-07-24', desc:'' },
  { slug:'morphmorph', name:'Morphmorph', cat:'New', icon:'sparkles', url:'https://ncheewee.github.io/morphmorph/', shipped:'2026-08-01', desc:'A generative virtual lifeform game where care, touch and time become its body.' },
  { slug:'2048',                      name:'2048',                      cat:'Fun',        icon:'game',      url:'https://ncheewee.github.io/2048/',                  shipped:'2026-10-05', desc:'Slide the tiles and merge the numbers. Install it once, then play with no connection.' },
  { slug:'ripe',                      name:'Ripe',                      cat:'Fun',        icon:'fruit',     url:'https://ncheewee.github.io/ripe/',                   shipped:'2026-10-05', desc:'Drop the fruit and merge two of a kind. Install it once, then play with no connection.' },
  { slug:'ten',                       name:'Ten',                       cat:'Fun',        icon:'ten',       url:'https://ncheewee.github.io/ten/',                    shipped:'2026-10-05', desc:'Slide the tiles. Pairs that add to 10 disappear. Install it once, then play with no connection.' },
  { slug:'todays-48',                 name:'2048 Challenge',            cat:'Fun',        icon:'today',     url:'https://ncheewee.github.io/todays-48/',              shipped:'2026-10-05', desc:'One 2048 board for everyone today. Sign in with Google and climb the board. Install it once, then the puzzle still plays with no connection.' },
  { slug:'trips', name:'Tripie v1', cat:'Personal', icon:'map', url:'https://ncheewee.github.io/trips/', shipped:'2026-10-15', desc:'Family trip itinerary with a timeline, accordion cards, photos and family voting.' },
  { slug:'tripie-v2', name:'Tripie v2', cat:'Personal', icon:'map', url:'https://ncheewee.github.io/tripie-v2/', shipped:'2026-12-12', desc:'Swipeable full-bleed photo deck of the family trip itinerary, one card per stop, with day tabs, in-between stop insertion, and likes and comments.' },
  { slug:'sg-chargers', name:'Chargers', cat:'Personal', icon:'bolt', url:'https://ncheewee.github.io/sg-chargers/', shipped:'2026-11-07', desc:'Public EV chargers in Singapore, nearest first, with the price and status LTA publishes. Find only — no account and no payment.' },
  { slug:'recall-tracker', name:'Recall Tracker', cat:'Personal', icon:'map', url:'https://recall-tracker.ncheewee.workers.dev/', shipped:'2026-11-14', desc:'Recall tracker for DH626 RSS Katong: live map of who has reported in, MC tagging and the roster.' },
  { slug:'knights-tour', name:'Knights Tour', cat:'New', icon:'sparkles', url:'https://ncheewee.github.io/knights-tour/', shipped:'2026-11-22', desc:'Knight\'s tour brute-force visualizer (The Devil\'s Plan)' },
  { slug:'rocky', name:'Rocky', cat:'Personal', icon:'car', url:'https://ncheewee.github.io/rocky-dashboard/', shipped:'2026-11-18', desc:'XPENG L03 charging & ownership dashboard.' },
  { slug:'capital958', name:'Capital958', cat:'New', icon:'sparkles', url:'https://ncheewee.github.io/capital958/', shipped:'2026-11-28', desc:'Capital 95.8FM one-tap radio with sleep timer' },
  { slug:'launchpad',                 name:'Launchpad',                 cat:'Personal',   icon:'rocket',    url:'https://ncheewee.github.io/launchpad/',                  shipped:'2026-06-28', desc:"The personal app store you're looking at right now — a living index of all 100 app ideas, one shipped tile at a time." },
];

// ---- helpers ----
function daysSince(shipped) {
  const ms = Date.now() - Date.parse(shipped + 'T00:00:00Z');
  return Math.max(0, Math.floor(ms / 86400000));
}
function relativeDays(days) {
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return days + 'd ago';
}
function fileToB64(p) {
  const ext = p.toLowerCase().endsWith('.png') ? 'png' : 'jpeg';
  return 'data:image/' + ext + ';base64,' + fs.readFileSync(p).toString('base64');
}
// Card/featured hero (base64-inlined). A custom cover (screenshots/custom/<file>)
// overrides the auto screenshot — use it for apps whose live page is a boring
// login/empty screen.
function heroFor(a) {
  if (a.cover) {
    const c = path.join(__dirname, 'screenshots', 'custom', a.cover);
    if (fs.existsSync(c)) return fileToB64(c);
    console.warn('  ! cover declared but missing for ' + a.slug + ': ' + a.cover);
  }
  const t = path.join(__dirname, 'screenshots', 'thumb', a.slug + '.jpg');
  if (fs.existsSync(t)) return fileToB64(t);
  console.warn('  ! no hero image yet for ' + a.slug + ' (the Action will capture it)');
  return '';
}
// Modal carousel images, as relative URLs (NOT base64 — keeps index.html small;
// loaded on demand when the preview opens). Order: cover, hero, extra frames.
function galleryFor(a) {
  const g = [];
  const push = rel => { if (fs.existsSync(path.join(__dirname, rel))) g.push(rel); };
  if (a.cover) push('screenshots/custom/' + a.cover);
  push('screenshots/thumb/' + a.slug + '.jpg');
  push('screenshots/thumb/' + a.slug + '-2.jpg');
  push('screenshots/thumb/' + a.slug + '-3.jpg');
  return g;
}

// In-app management: overrides.json holds category reassignments and the archive
// list. The Manage panel commits this file; the build applies it here.
function readOverrides() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'overrides.json'), 'utf8')); }
  catch { return { archived: [], category: {} }; }
}

function build() {
  const ov = readOverrides();
  const catOv = ov.category || {};
  const archivedSet = new Set((ov.archived || []).map(s => s.toLowerCase()));
  const data = APPS.map(a => {
    const days = daysSince(a.shipped);
    return { slug:a.slug, name:a.name, cat: catOv[a.slug] || a.cat, icon:a.icon, url:a.url,
             desc:a.desc, days, last:relativeDays(days),
             archived: archivedSet.has(a.slug.toLowerCase()),
             shot:heroFor(a), gallery:galleryFor(a) };
  });
  const template = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
  const html = template
    .replace('__DATA_JSON__', JSON.stringify(data))
    .replace('__OVERRIDES_JSON__', JSON.stringify(ov));
  fs.writeFileSync(path.join(__dirname, 'index.html'), html);
  const live = data.filter(a => !a.archived).length;
  console.log(`Built index.html — ${live} live apps (${data.length - live} archived), ${Math.round(live)}% of 100.`);
}

// Only build when run directly (so screenshots.js can require this for the app list
// without triggering a build).
if (require.main === module) build();

module.exports = { APPS, CATS, daysSince, relativeDays };
