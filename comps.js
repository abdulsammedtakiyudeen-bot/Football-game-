// Four competitions, one of your matches per day. Progress lives while the game is open.
const Comps = (() => {
  const [BAR, RMA, MCI, MUN, CHE, BET, ARS, LIV] = RIVAL_CLUBS;
  const DIVISION = [CLUBS[0], BET, ARS, LIV, MUN, CHE];
  const GLOBAL = [CLUBS[0], RMA, MCI, LIV, ARS, BAR, MUN, BET];
  const SILVER = [CLUBS[0], BET, CHE, MUN, ARS, LIV, MCI, BAR];
  const ROUND_ROBIN = [[[0,1],[2,5],[3,4]],[[0,2],[3,1],[4,5]],[[0,3],[4,2],[5,1]],[[0,4],[5,3],[1,2]],[[0,5],[1,4],[2,3]]];
  let list, day;

  function league(name, clubs) {
    return {name, clubs, cup:false, round:0, winner:null,
      rounds:ROUND_ROBIN.map(r => r.map(([a,b]) => ({a,b}))),
      stats:clubs.map(() => ({p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}))};
  }
  const cup = (name, clubs) => ({name, clubs, cup:true, round:0, winner:null, rounds:[[0,2,4,6].map(a => ({a, b:a+1}))]});

  function reset() {
    day = 1;
    list = [league("Super League", CLUBS), cup("Global Challenge Cup", GLOBAL), league("Divisions", DIVISION), cup("Silver Cup", SILVER)];
  }
  function today() {
    for (let i = 0; i < 4; i++) { const c = list[(day-1+i)%4]; if (!c.winner) return c; }
    return null;
  }
  const mine = c => c.rounds[c.round].find(f => f.a === 0 || f.b === 0);
  const opponent = c => { const f = mine(c); return c.clubs[f.a === 0 ? f.b : f.a]; };
  const goals = str => Math.floor(Math.random()*Math.random()*(str-55)/5);
  const sorted = c => c.clubs.map((club,i) => ({club, i, ...c.stats[i]}))
    .sort((x,y) => y.pts-x.pts || (y.gf-y.ga)-(x.gf-x.ga) || y.gf-x.gf);
  const stage = (c,r) => c.cup ? ["Quarter-finals","Semi-finals","Final"][r] : `Round ${r+1}`;

  function settle(c, f, ga, gb, pen) {
    if (ga === gb && pen === undefined) pen = Math.random() < .5 ? f.a : f.b;
    Object.assign(f, {ga, gb, pen:ga === gb ? pen : null});
    if (c.cup) return;
    for (const [i,x,y] of [[f.a,ga,gb],[f.b,gb,ga]]) {
      const t = c.stats[i]; t.p++; t.gf += x; t.ga += y;
      if (x > y) { t.w++; t.pts += 3; } else if (x < y) t.l++; else { t.d++; t.pts += pen === i ? 2 : 1; }
    }
  }
  const winnerOf = f => f.ga > f.gb ? f.a : f.gb > f.ga ? f.b : f.pen;

  function advance(c) {
    const games = c.rounds[c.round];
    games.filter(f => f.ga === undefined).forEach(f => settle(c, f, goals(c.clubs[f.a].str), goals(c.clubs[f.b].str)));
    if (!c.cup) { if (++c.round === c.rounds.length) c.winner = sorted(c)[0].club.name; return; }
    if (games.length === 1) { c.winner = c.clubs[winnerOf(games[0])].name; return; }
    const through = games.map(winnerOf), next = [];
    for (let i = 0; i < through.length; i += 2) next.push({a:through[i], b:through[i+1]});
    c.rounds.push(next); c.round++;
  }

  // penWon is true or false only when the match went to penalties
  function play(you, them, penWon) {
    const c = today(), f = mine(c), home = f.a === 0;
    settle(c, f, home ? you : them, home ? them : you, penWon === undefined ? undefined : penWon ? 0 : home ? f.b : f.a);
    f.day = day; advance(c);
    while (c.cup && !c.winner && !mine(c)) advance(c); // you are out: finish the cup
    day++;
  }

  const dump = () => ({day, list:list.map(({rounds, round, winner, stats}) => ({rounds, round, winner, stats}))});
  function restore(saved) { day = saved.day; saved.list.forEach((c,i) => Object.assign(list[i], c, c.stats ? {stats:c.stats} : {})); }

  reset();
  return {dump, restore, play, reset, today, opponent, sorted, stage, get list() { return list; }, get day() { return day; }};
})();
