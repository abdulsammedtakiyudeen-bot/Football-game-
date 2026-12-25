// Squad selection, league results and table
const $ = id => document.getElementById(id);
// lineup holds the 10 outfield players in formation order (defence to attack)
let lineup = [9,10,11,12,5,6,0,1,2,17];
let captain = null, chosen = null, keeper = PLAYERS.length-1;
lineup = lineup.filter(i => i !== keeper);
// Club badges are drawn from the club's colours and initials
const short = n => n.split(" ").map(w => w[0]).join("").slice(0,3).toUpperCase();
const SHAPES_B = ["M5 5H55V35Q50 55 30 66Q10 55 5 35Z", "M30 5a30 30 0 1 1-.1 0Z", "M30 2L58 34L30 66L2 34Z"];
function badge(club) {
  const initials = club === CLUBS[0] ? short(club.name) : club.abbr;
  const you = club === CLUBS[0], n = [...club.name].reduce((t,c) => t+c.charCodeAt(0), 0);
  const path = SHAPES_B[you ? SETTINGS.badge : n%3], colour = you ? SETTINGS.kit : club.kit;
  const stripes = ["M22 0h16v70H22Z", "M0 24h60v16H0Z", "M0 55L60 5v18L0 70Z"][n%3];
  const id = "b"+n+(you ? "y" : "");
  return `<svg class="crest" viewBox="0 0 60 70"><clipPath id="${id}"><path d="${path}"/></clipPath><path d="${path}" fill="${colour}"/><path d="${stripes}" fill="#fff5" clip-path="url(#${id})"/><path d="${path}" fill="none" stroke="#fff" stroke-width="3"/><text x="30" y="42" text-anchor="middle" font-size="18" font-weight="900" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke">${initials.replace(/[<>&]/g,"")}</text></svg>`;
}

function finish(mine, theirs) {
  const comp = Comps.today(), foe = Comps.opponent(comp), report = Match.report();
  const end = (won, a, b) => {
    Comps.play(mine, theirs, won);
    const scored = report.events.filter(e => e.icon === "\u26BD" && e.team === (mine >= theirs ? 0 : 1));
    const leave = () => {
      show("home");
      render(`Full time ${mine} - ${theirs}${won === undefined ? "" : ` (penalties ${a} - ${b})`}`);
      if (comp.winner === CLUBS[0].name) Shows.champions(comp.name.toUpperCase(), CLUBS[0].name, SETTINGS.kit, () => Music.play());
      Music.play();
    };
    Shows.fullTime({
      ...report, names:[CLUBS[0].name, foe.name], badges:[badge(CLUBS[0]), badge(foe)], score:[mine, theirs],
      competition:comp.name + (won === undefined ? "" : ` - penalties ${a} - ${b}`) + (comp.winner ? ` - champions: ${comp.winner}` : ""),
      star:scored[0]?.name.replace(" (pen)","") || PLAYERS[captain ?? keeper].name
    }, leave);
  };
  mine === theirs ? Pens.shootout(short(CLUBS[0].name), foe.abbr, end, foe.kit) : end();
}
Match.onSub = (note, done) => Shows.sub(note, done);

let viewing = 0;
function fixtures() {
  const c = Comps.list[viewing], name = i => c.clubs[i].name;
  $("tabs").innerHTML = "";
  Comps.list.forEach((x,i) => {
    const b = document.createElement("button"); b.textContent = x.name; b.setAttribute("aria-pressed", i === viewing);
    b.onclick = () => { viewing = i; fixtures(); }; $("tabs").appendChild(b);
  });
  let html = c.winner ? `<div class="champ">\u{1F3C6} ${c.winner} are champions</div>` : "";
  c.rounds.forEach((games,r) => {
    const you = games.find(f => f.a === 0 || f.b === 0);
    html += `<h3>${Comps.stage(c,r)}${you && you.day ? ` - Day ${you.day}` : ""}</h3>` + games.map(f =>
      `<p class="${f === you ? "you" : ""}"><span>${badge(c.clubs[f.a])}${name(f.a)}</span><b>${f.ga === undefined ? "v" : `${f.ga} - ${f.gb}`}</b><span>${name(f.b)}${badge(c.clubs[f.b])}</span></p>`
      + (f.pen != null ? `<small>${name(f.pen)} won on penalties</small>` : "")).join("");
  });
  $("games").innerHTML = html;
  $("table").innerHTML = c.cup ? "" : "<tr><th>Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr>" +
    Comps.sorted(c).map(t => `<tr class="${t.i === 0 ? "you" : ""}"><td>${t.club.name}</td><td>${t.p}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.gf-t.ga}</td><td>${t.pts}</td></tr>`).join("");
}

function card(i, extra = "") {
  const p = PLAYERS[i], b = document.createElement("button");
  b.className = "card " + extra;
  b.innerHTML = `<em>${overall(p)}<small>${p.role}</small></em><img src="${p.photo || faces[i]}" alt=""><b>${p.name}${i === captain ? " (C)" : ""}</b>`;
  return b;
}
function captains() {
  $("captains").innerHTML = "";
  PLAYERS.forEach((p,i) => {
    const b = card(i);
    b.onclick = () => {
      captain = i;
      if (!lineup.includes(i) && i !== keeper) {
        let at = lineup.findIndex(j => PLAYERS[j].role === p.role);
        lineup[at < 0 ? 0 : at] = i;
      }
      PLAYERS.forEach((q,j) => q.cap = j === i);
      render(); show("coach");
    };
    $("captains").appendChild(b);
  });
}
// Coach portraits: suit, tie and a different look for each
function coachFace(i) {
  const c = document.createElement("canvas"); c.width = c.height = 120;
  const g = c.getContext("2d");
  const skin = ["#8a5432","#6b3f24","#9c6640","#5a321c","#7a492b"][i];
  const oval = (x,y,rx,ry,col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x,y,rx,ry,0,0,7); g.fill(); };
  const poly = (col,...p) => { g.fillStyle = col; g.beginPath(); g.moveTo(p[0],p[1]); for (let k = 2; k < p.length; k += 2) g.lineTo(p[k],p[k+1]); g.fill(); };
  oval(60,128,50,40,["#1d2b4f","#2b2b2e","#14503a","#4a2230","#243b55"][i]);
  g.fillStyle = skin; g.fillRect(49,70,22,24);
  poly("#fff", 44,90, 60,120, 76,90, 68,86, 60,94, 52,86);
  poly(["#c8372d","#f2b705","#e8ece9","#2479d8","#f2b705"][i], 56,94, 64,94, 67,116, 60,122, 53,116);
  oval(32,54,6,9,skin); oval(88,54,6,9,skin); oval(60,53,28,33,skin);
  const hair = i === 3 ? "#9aa0a6" : "#140d08";
  if (i === 0) oval(60,28,27,12,hair);
  if (i === 1) { oval(36,38,7,13,hair); oval(84,38,7,13,hair); }         // bald on top
  if (i === 2 || i === 3) { oval(60,27,28,13,hair); oval(60,35,22,7,skin); }
  if (i === 4) for (let x = 36; x <= 84; x += 8) oval(x,27,6,8,hair);
  if (i === 1 || i === 3) { g.strokeStyle = hair; g.lineWidth = 9; g.beginPath(); g.arc(60,58,24,.45,2.7); g.stroke(); }
  for (const x of [49,71]) { oval(x,52,5,3.5,"#fff"); oval(x,52,2.6,2.6,"#140d08"); g.fillStyle = hair; g.fillRect(x-7,43,14,3); }
  if (i === 0 || i === 3) { g.strokeStyle = "#111"; g.lineWidth = 2; g.strokeRect(40,45,18,13); g.strokeRect(62,45,18,13); g.beginPath(); g.moveTo(58,50); g.lineTo(62,50); g.stroke(); }
  oval(60,63,6,4,"#0003"); oval(60,74,10,3,"#3d1c14");
  return c.toDataURL();
}
const coachFaces = COACHES.map((_,i) => coachFace(i));
function coaches() {
  $("coaches").innerHTML = "";
  COACHES.forEach((c,i) => {
    const b = document.createElement("button");
    b.className = "coach"; b.setAttribute("aria-pressed", SETTINGS.coach === i);
    b.innerHTML = `<img src="${coachFaces[i]}" alt=""><b>${c.name}</b><em>${c.style}</em><span>${c.info}</span>`;
    b.onclick = () => { SETTINGS.coach = i; SETTINGS.tactic = c.tactic ?? 1; coaches(); render(); show("home"); };
    $("coaches").appendChild(b);
  });
}
const SPOTS = {
  "4-3-3":[[12,50],[37,50.5],[63,50.5],[88,50],[22,26],[50,26.5],[78,26],[20,2],[50,1.5],[80,2]],
  "4-4-2":[[12,50],[37,50.5],[63,50.5],[88,50],[12,26],[37,26.5],[63,26.5],[88,26],[35,1.5],[65,1.5]]};
function tap(i) {
  if (chosen === null) chosen = i;
  else {
    const squad = [keeper, ...lineup], a = squad.indexOf(chosen), b = squad.indexOf(i);
    const benching = (a >= 0 && b < 0 && chosen === captain) || (b >= 0 && a < 0 && i === captain);
    if (!benching) { if (a >= 0) squad[a] = i; if (b >= 0) squad[b] = chosen; [keeper, ...lineup] = squad; }
    chosen = null;
  }
  team(); home(); keep();
}
function team() {
  $("formation").textContent = SETTINGS.formation;
  const field = $("field"), subs = $("subs");
  field.innerHTML = ""; subs.innerHTML = "";
  const goalie = card(keeper, "spot" + (chosen === keeper ? " chosen" : ""));
  goalie.style.left = "50%"; goalie.style.top = "75.5%";
  goalie.querySelector("small").textContent = "GK";
  goalie.onclick = () => tap(keeper); field.appendChild(goalie);
  lineup.forEach((i,slot) => {
    const b = card(i, "spot" + (chosen === i ? " chosen" : ""));
    b.style.left = SPOTS[SETTINGS.formation][slot][0]+"%"; b.style.top = SPOTS[SETTINGS.formation][slot][1]+"%";
    b.onclick = () => tap(i); field.appendChild(b);
  });
  PLAYERS.forEach((p,i) => {
    if (lineup.includes(i) || i === keeper) return;
    const b = card(i, chosen === i ? "chosen" : ""); b.onclick = () => tap(i); subs.appendChild(b);
  });
}

function home() {
  const me = CLUBS[0], comp = Comps.today(), cap = captain ?? 0, p = PLAYERS[cap];
  $("badge").innerHTML = badge(me); $("title").textContent = me.name;
  $("record").textContent = `${Comps.list.filter(c => c.winner === me.name).length} of 4 trophies won`;
  $("hero").innerHTML = `<em>${overall(p)}<small>${p.role}</small></em><img src="${p.photo || faces[cap]}" alt=""><b>${p.name}</b><span>Captain</span>`;
  const c = SETTINGS.coach;
  $("boss").innerHTML = c === null ? "Choose a coach" : `<img src="${coachFaces[c]}" alt=""><span><b>Coach ${COACHES[c].name}</b>${COACHES[c].style}</span>`;
  $("versus").innerHTML = comp ? `${badge(me)}<i>V</i>${badge(Comps.opponent(comp))}` : "\u{1F3C6}";
}

function show(id) {
  document.querySelectorAll(".screen").forEach(e => e.classList.toggle("on", e.id === id));
  $("match").style.display = id === "match" ? "block" : "none";
}

// Original cartoon portraits, drawn in code (one look per player)
function portrait(i) {
  const c = document.createElement("canvas"); c.width = c.height = 120;
  const g = c.getContext("2d");
  const skin = ["#6b3f24","#8a5432","#5a321c","#9c6640"][i%4];
  const oval = (x,y,rx,ry,col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x,y,rx,ry,0,0,7); g.fill(); };
  oval(60,126,46,36,SETTINGS.kit); oval(60,93,14,8,"#10261c");
  g.fillStyle = skin; g.fillRect(48,70,24,24);
  oval(31,54,7,10,skin); oval(89,54,7,10,skin);
  const style = i%4;
  if (style === 2) oval(60,38,38,30,"#140d08");          // afro
  oval(60,54,29,34,skin);
  if (style === 0) oval(60,29,28,13,"#140d08");          // low cut
  if (style === 1) for (let x = 36; x <= 84; x += 9.6) oval(x,27,6,11,"#140d08"); // twists
  if (style === 2) oval(60,25,27,9,"#140d08");
  if (style === 3) oval(60,20,16,15,"#140d08");          // high top
  if (i > 3 || i === 2) { g.strokeStyle = "#140d08"; g.lineWidth = 7; g.beginPath(); g.arc(60,59,25,.5,2.64); g.stroke(); }
  for (const x of [48,72]) { oval(x,52,6,4,"#fff"); oval(x,52,3,3,"#140d08"); g.fillStyle = "#140d08"; g.fillRect(x-8,43,16,3); }
  oval(60,64,6,4,"#0003"); oval(60,75,11,3.5,"#3d1c14");
  return c.toDataURL();
}
let faces = PLAYERS.map((_,i) => portrait(i));
const overall = p => p.ovr || Math.round((p.spd+p.sht+p.pas)/3);

function render(message = "Season 1") {
  $("result").textContent = message;
  team(); home(); fixtures();
  const comp = Comps.today();
  $("playtext").textContent = comp ? "Play match" : "New season";
  $("next").textContent = comp ? `Day ${Comps.day}: ${comp.name} v ${Comps.opponent(comp).name}` : "All competitions finished";
  $("rating").textContent = `Rating ${Math.round(lineup.reduce((n,i) => n+overall(PLAYERS[i]),0)/10)}`;
  $("place").textContent = "Fixtures and cups";
}

// Always landscape: rotate the whole game when the phone is upright
function orient() {
  const app = $("app");
  window.rotated = innerHeight > innerWidth;
  app.style.width = (rotated ? innerHeight : innerWidth) + "px";
  app.style.height = (rotated ? innerWidth : innerHeight) + "px";
  app.style.transform = rotated ? `translateX(${innerWidth}px) rotate(90deg)` : "none";
}
addEventListener("resize", orient);
orient();

// Ask the phone for full screen and a real landscape lock where it allows it
async function goWide() {
  try { await document.documentElement.requestFullscreen(); await screen.orientation.lock("landscape"); }
  catch (e) { /* not supported: the CSS rotation above still applies */ }
}
// Customise screen
const LEVELS = ["Easy","Normal","Hard"];
function options() {
  $("level").textContent = `Difficulty: ${LEVELS[SETTINGS.level]}`;
  $("minutes").textContent = `Match length: ${SETTINGS.minutes} minutes`;
  $("stadium").textContent = `Stadium: ${STADIUMS[SETTINGS.stadium].name}`;
  $("crest").textContent = `Badge: ${["Shield","Circle","Diamond"][SETTINGS.badge]}`;
  $("sound").textContent = `Sound: ${SETTINGS.sound ? "On" : "Off"}`;
  $("kits").innerHTML = "";
  for (const [name,c] of [["Gold","#f2b705"],["Red","#c8372d"],["Blue","#1f63c4"],["Green","#3ecf6a"],["White","#e8ece9"],["Purple","#6b3fa0"]]) {
    const b = document.createElement("button");
    b.style.background = c; b.setAttribute("aria-label", name); b.setAttribute("aria-pressed", SETTINGS.kit === c);
    b.onclick = () => { SETTINGS.kit = c; faces = PLAYERS.map((_,i) => portrait(i)); options(); render(); };
    $("kits").appendChild(b);
  }
}
$("level").onclick = () => { SETTINGS.level = (SETTINGS.level+1)%3; options(); };
$("minutes").onclick = () => { SETTINGS.minutes = SETTINGS.minutes >= 7 ? 3 : SETTINGS.minutes+2; options(); };
$("stadium").onclick = () => { SETTINGS.stadium = (SETTINGS.stadium+1)%STADIUMS.length; options(); };
$("crest").onclick = () => { SETTINGS.badge = (SETTINGS.badge+1)%3; options(); render(); };
$("sound").onclick = () => { SETTINGS.sound = !SETTINGS.sound; options(); };
$("club").oninput = e => { CLUBS[0].name = e.target.value.trim() || "My Club"; render(); };
options();

document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => show(b.dataset.go));

$("play").onclick = () => {
  const comp = Comps.today();
  if (!comp) { Comps.reset(); return render(); }
  const foe = Comps.opponent(comp), squad = [keeper, ...lineup].map(i => PLAYERS[i]);
  goWide();
  Shows.lineups(
    {name:CLUBS[0].name, badge:badge(CLUBS[0]), kit:SETTINGS.kit, names:squad.map(p => p.name.split(" ").pop())},
    {name:foe.name, badge:badge(foe), kit:foe.kit, names:foe.squad.slice(0,11)},
    () => {
      Music.stop(); show("match");
      Match.start(squad, foe, finish, () => { menu("HALF TIME"); $("menu").hidden = false; });
      used = new Set([keeper, ...lineup]);
    });
};
render();
captains();
coaches();
show("captain");

$("formation").onclick = () => { SETTINGS.formation = SETTINGS.formation === "4-3-3" ? "4-4-2" : "4-3-3"; team(); };
const TACTICS = ["Defensive","Balanced","Attacking"];
let used = new Set(), leaving = null;
function subScreen() {
  const left = Match.subsLeft();
  $("subtitle").textContent = `Substitutions left: ${left}. Tap who comes off, then who comes on.`;
  $("onpitch").innerHTML = ""; $("onbench").innerHTML = "";
  const add = (box, text, chosen, click) => {
    const b = document.createElement("button"); b.textContent = text; b.setAttribute("aria-pressed", chosen); b.onclick = click; box.appendChild(b);
  };
  Match.onPitch().forEach(p => add($("onpitch"), p.name + (p.yellow ? " \u{1F7E8}" : ""), leaving === p.slot, () => { leaving = p.slot; subScreen(); }));
  PLAYERS.forEach((p,i) => { if (!used.has(i)) add($("onbench"), `${p.name} (${p.role} ${overall(p)})`, false, () => {
    if (leaving === null || !Match.substitute(leaving, p)) return;
    used.add(i); leaving = null; subScreen(); menu($("mhead").textContent);
  }); });
}
$("msubs").onclick = () => { leaving = null; subScreen(); $("subsui").hidden = false; };
$("subsdone").onclick = () => $("subsui").hidden = true;
function menu(head = "PAUSED") {
  const m = Match.info(), t = Math.max(0, Math.ceil(m.time));
  $("mhead").textContent = head;
  $("resume").textContent = head === "HALF TIME" ? "Start second half" : "Resume";
  $("msubs").textContent = `Substitutions (${Match.subsLeft()} left)`;
  $("mscore").textContent = `${CLUBS[0].name}  ${m.score[0]} - ${m.score[1]}  ${m.foe}`;
  $("mtime").textContent = `${Math.round((1-t/(SETTINGS.minutes*60))*90)} minutes played`;
  $("mstats").innerHTML = m.rows.map(([n,x,y]) => `<tr><td>${x}</td><th>${n}</th><td>${y}</td></tr>`).join("");
  $("mtactic").textContent = `Tactic: ${TACTICS[SETTINGS.tactic]}`;
  $("msound").textContent = `Sound: ${SETTINGS.sound ? "On" : "Off"}`;
}
$("pause").onclick = () => { Match.pause(); menu(); $("menu").hidden = false; };
$("resume").onclick = () => { $("menu").hidden = true; Match.resume(); };
$("mtactic").onclick = () => { SETTINGS.tactic = (SETTINGS.tactic+1)%3; menu($("mhead").textContent); };
$("msound").onclick = () => { SETTINGS.sound = !SETTINGS.sound; options(); menu($("mhead").textContent); };
$("quit").onclick = () => { $("menu").hidden = true; Match.quit(); show("home"); Music.play(); };

// ---------- Auto save ----------
function keep() {
  Save.write({name:CLUBS[0].name, settings:SETTINGS, lineup, keeper, captain, comps:Comps.dump()});
}
const baseRender = render, baseOptions = options;
render = message => { baseRender(message); keep(); };
options = () => { baseOptions(); $("music").textContent = `Menu music: ${SETTINGS.music ? "On" : "Off"}`; $("real").textContent = `Clubs: ${SETTINGS.real ? "Real names" : "Original names"}`;
  $("weather").textContent = `Weather: ${["Clear","Rain","Fog"][SETTINGS.weather]}`; $("names").textContent = `Player names: ${SETTINGS.names ? "On" : "Off"}`;
  $("boots").textContent = `Boots: ${BOOTS[SETTINGS.boots][0]}`; $("ball").textContent = `Ball: ${BALLS[SETTINGS.ball][0]}`; $("talk").textContent = `Commentary: ${SETTINGS.talk ? "On" : "Off"}`;
  $("party").textContent = `Celebration: ${["Jump","Knee slide","Airplane"][SETTINGS.party]}`; keep(); };
$("names").onclick = () => { SETTINGS.names = !SETTINGS.names; options(); };
$("boots").onclick = () => { SETTINGS.boots = (SETTINGS.boots+1)%BOOTS.length; options(); };
$("ball").onclick = () => { SETTINGS.ball = (SETTINGS.ball+1)%BALLS.length; options(); };
$("real").onclick = () => { SETTINGS.real = !SETTINGS.real; useClubNames(SETTINGS.real); options(); render(); };
$("weather").onclick = () => { SETTINGS.weather = (SETTINGS.weather+1)%3; options(); };
$("music").onclick = () => { SETTINGS.music = !SETTINGS.music; options(); Music.play(); };
$("song").onclick = () => $("songfile").click();
$("songfile").onchange = e => { if (e.target.files[0]) { Music.choose(e.target.files[0]); $("song").textContent = "Song saved on this phone"; } };
$("talk").onclick = () => { SETTINGS.talk = !SETTINGS.talk; options(); };
$("party").onclick = () => { SETTINGS.party = (SETTINGS.party+1)%3; options(); };
$("fresh").onclick = () => {
  if ($("fresh").textContent !== "Tap again to erase") { $("fresh").textContent = "Tap again to erase"; return; }
  $("fresh").textContent = "Start a new career"; Comps.reset(); captain = null; SETTINGS.coach = null; render(); show("captain");
};
["level","minutes","stadium","crest","sound"].forEach(id => $(id).addEventListener("click", keep));
$("formation").addEventListener("click", keep);
$("club").addEventListener("input", keep);

Save.load().then(saved => {
  if (saved) {
    CLUBS[0].name = saved.name; $("club").value = saved.name;
    Object.assign(SETTINGS, saved.settings); useClubNames(SETTINGS.real); lineup = saved.lineup; captain = saved.captain; keeper = saved.keeper ?? keeper;
    if (lineup.includes(keeper)) lineup[lineup.indexOf(keeper)] = PLAYERS.findIndex((p,i) => i !== keeper && !lineup.includes(i));
    PLAYERS.forEach((p,i) => p.cap = i === captain);
    Comps.restore(saved.comps);
    faces = PLAYERS.map((_,i) => portrait(i)); captains(); coaches();
  }
  options(); render();
  if (saved && captain !== null) show(SETTINGS.coach === null ? "coach" : "home");
});
