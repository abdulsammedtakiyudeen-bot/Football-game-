// 11-a-side match. x runs goal to goal (you attack right), y runs from far to near touchline
const PW = 1850, PH = 1320, PACE = .87, GW = 160, BAR = 62;
const Match = (() => {
  const cv = document.getElementById("pitch"), ctx = cv.getContext("2d");
  const $ = id => document.getElementById(id);
  const SHAPES = { // formation as fractions of the pitch: keeper, then defence to attack
    "4-3-3":[[.025,.5],[.22,.13],[.17,.37],[.17,.63],[.22,.87],[.4,.28],[.35,.5],[.4,.72],[.57,.16],[.6,.5],[.57,.84]],
    "4-4-2":[[.025,.5],[.22,.13],[.17,.37],[.17,.63],[.22,.87],[.43,.13],[.37,.38],[.37,.62],[.43,.87],[.6,.38],[.6,.62]]};
  const NUM = [1,2,4,5,3,8,6,10,7,9,11];
  const LEVEL = [{speed:.88,think:.8},{speed:.96,think:1.6},{speed:1.03,think:3}];
  const input = {x:0, y:0, sprint:false};
  let events = [], subCall, half, halfCall, subNote, subsUsed, rivalSubbed, foul = null, booked = null, penalty = null, drain, pressing = false, paused = false, stats, set = null, men, ball, score, time, clock, foe, me, done, raf, last, pause, cheer, charge, stamina, lv, scorer, keeperHold;
  const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
  const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
  const near = (list, to) => list.reduce((a,b) => dist(a,to) <= dist(b,to) ? a : b);

  function kickoff(team) {
    // Only the two kickoff players stand at the centre; the other side waits outside the circle
    men.forEach(m => {
      let x = Math.min(m.hx*.8, PW/2-(m.team === team ? 90 : 210));
      Object.assign(m, {x:m.team ? PW-x : x, y:m.hy, vx:0, vy:0, cool:0, busy:0, pose:"", face:m.team ? -1 : 1});
    });
    const side = team ? 1 : -1;
    const taker = men.find(m => m.team === team && m.cap) || men.find(m => m.team === team && m.slot === 9) || men.find(m => m.team === team && m.slot);
    const partner = men.filter(m => m.team === team && m.slot && m !== taker).sort((a,b) => b.fx-a.fx)[0];
    Object.assign(taker, {x:PW/2+side*12, y:PH/2});
    Object.assign(partner, {x:PW/2+side*45, y:PH/2+75});
    ball = {x:PW/2, y:PH/2, z:0, vx:0, vy:0, vz:0, owner:taker, last:team};
    set = {type:"Kickoff", team, taker, partner, t:0};
    if (!team) me = taker;
    pause = 1; charge = null; keeperHold = 0; Sound.whistle(); Talk.say("kickoff");
  }

  function rival(name, s, slot) {
    const star = STARS.includes(name) ? 6 : 0;
    return {name, spd:s-5+(slot*7)%9+star, sht:s-6+(slot*5)%9+star, pas:s-6+(slot*3)%9+star};
  }
  function start(squad, opponent, onEnd, onHalf) {
    foe = opponent; done = onEnd; lv = LEVEL[SETTINGS.level];
    score = [0,0]; time = SETTINGS.minutes*60; clock = 0; cheer = 0; stamina = 1; men = []; me = null; scorer = null;
    const coach = COACHES[SETTINGS.coach] || {}, SHAPE = SHAPES[SETTINGS.formation];
    const xi = squad.map(p => ({...p, pas:p.pas+(coach.pas || 0), sht:p.sht+(coach.sht || 0)}));
    drain = .22*(coach.stamina || 1); pressing = false; paused = false; penalty = null; foul = null; booked = null; half = 1; subNote = null; subsUsed = 0; rivalSubbed = false; halfCall = onHalf; ref.x = PW/2-160; ref.y = PH/2+160;
    stats = {hold:[0,0], shots:[0,0], corners:[0,0], fouls:[0,0], offsides:[0,0], cards:[0,0]}; events = [];
    for (let team = 0; team < 2; team++) SHAPE.forEach(([fx,fy], slot) => {
      const s = foe.str;
      const p = team === 0 ? xi[slot]
        : rival(foe.squad[slot], s, slot);
      men.push({...p, team, slot, fx, fy, hx:fx*PW, hy:fy*PH, run:Math.random()*6});
    });
    cam.u = PW/2; cam.v = PH/2; release(); fit(); Sound.start();
    kickoff(0);
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }

  // ---------- Ball actions ----------
  function strike(m, tx, ty, speed, lift, pose = "kick") {
    const dx = tx-ball.x, dy = ty-ball.y, d = Math.hypot(dx,dy) || 1;
    Object.assign(ball, {owner:null, vx:dx/d*speed, vy:dy/d*speed, vz:lift, last:m.team, cross:null, to:null, offside:null});
    m.cool = .4; m.busy = .25; m.pose = pose; m.face = dx < 0 ? -1 : 1;
    Sound.kick(speed/900);
  }
  const mates = m => men.filter(o => o.team === m.team && o !== m && o.slot);
  const foes = m => men.filter(o => o.team !== m.team);
  function pass(m, through) {
    const ax = m === me && Math.hypot(input.x,input.y) > .2 ? input.x : m.face, ay = m === me ? input.y : 0;
    const fwd = m.team ? -1 : 1;
    const rank = o => {
      const d = dist(o,m) || 1, open = Math.min(120, dist(near(foes(m), o), o));
      return (offside(o) ? -2 : 0) + ((o.x-m.x)*ax + (o.y-m.y)*ay)/d/(Math.hypot(ax,ay)||1)*2 + open/120
        - Math.abs(d-(through ? 320 : 200))/400 + (through ? (o.x-m.x)*fwd/500 : 0);
    };
    const to = mates(m).sort((a,b) => rank(b)-rank(a))[0];
    const flagged = offside(to);
    const d = dist(to,m), lead = through ? 130 : 0, err = (100-m.pas)*d/600;
    const tx = to.x + to.vx*.35 + fwd*lead + (Math.random()-.5)*err;
    const ty = to.y + to.vy*.35 + (Math.random()-.5)*err;
    const long = d > 430;
    strike(m, tx, ty, clamp(Math.hypot(tx-m.x,ty-m.y)*1.25+170, 300, 760), long ? 170 : 0);
    ball.to = to; ball.sent = clock; to.cool = 0; ball.offside = flagged ? to : null;
    if (m.team === 0) me = to;
  }
  // Ahead of the ball and the second-last opponent, in their half
  function offside(o) {
    const fwd = o.team ? -1 : 1, last = men.filter(e => e.team !== o.team).map(e => e.x*fwd).sort((a,b) => b-a)[1];
    return o.x*fwd > last+25 && o.x*fwd > ball.x*fwd && (o.x-PW/2)*fwd > 0;
  }
  // Run onto the closest point of the ball's path
  function receive(m, speed, dt) {
    const v2 = ball.vx*ball.vx+ball.vy*ball.vy || 1;
    const t = clamp(((m.x-ball.x)*ball.vx+(m.y-ball.y)*ball.vy)/v2, .05, .8);
    goTo(m, ball.x+ball.vx*t, ball.y+ball.vy*t, speed*1.12, dt);
  }
  const receiving = m => !ball.owner && ball.to === m && clock-ball.sent < 2;
  function shoot(m, power) {
    stats.shots[m.team]++; Talk.say("shot");
    const gx = m.team ? -20 : PW+20;
    const err = (105-m.sht)*(.5+dist(m,{x:gx,y:PH/2})/450)*(.6+power);
    const aim = m === me ? input.y*GW*.42 : (Math.random()-.5)*GW*.75;
    strike(m, gx, PH/2 + aim + (Math.random()-.5)*err, 560+power*330+m.sht, 40+power*power*190);
  }
  function skill(m) {
    if (m.busy > 0) return;
    const side = input.y > .2 ? 1 : input.y < -.2 ? -1 : Math.random() < .5 ? 1 : -1;
    m.busy = .45; m.pose = "skill"; m.cool = 0; m.safe = .6;
    m.vx = m.face*150; m.vy = side*170;
  }
  function slide(m) {
    if (m.busy > 0) return;
    const d = dist(m,ball) || 1;
    m.busy = .85; m.pose = "slide"; m.judged = false; m.face = ball.x < m.x ? -1 : 1;
    m.vx = (ball.x-m.x)/d*250; m.vy = (ball.y-m.y)/d*250;
  }

  // ---------- Crosses and set pieces ----------
  const goalOf = team => team ? 0 : PW; // the goal this team attacks
  const inFinalThird = m => Math.abs(goalOf(m.team)-m.x) < 520;
  const canCross = m => inFinalThird(m) && Math.abs(m.y-PH/2) > 230;
  function loft(m, to, tx, ty) {
    const d = Math.hypot(tx-ball.x, ty-ball.y), t = clamp(d/520, .8, 1.7);
    strike(m, tx, ty, d*.1625/(1-Math.pow(.85,t)), 260*t);
    ball.cross = {team:m.team, to, x:tx, y:ty};
    if (m.team === 0 && to) me = to;
  }
  function cross(m) {
    const gx = goalOf(m.team), fwd = m.team ? -1 : 1;
    const tx = gx - fwd*(150+Math.random()*70);
    const ty = PH/2 + (m === me ? input.y*110 : 0) + (Math.random()-.5)*(150-m.pas);
    const to = near(mates(m), {x:tx, y:ty});
    loft(m, to, tx, ty);
  }
  function longBall(m) {
    const fwd = m.team ? -1 : 1;
    const list = mates(m).filter(o => (o.x-m.x)*fwd > 300);
    const to = near(list.length ? list : mates(m), {x:PW/2+fwd*120, y:PH/2+input.y*350});
    loft(m, to, to.x+fwd*40, to.y);
  }

  function out() {
    const wide = ball.y < -2 || ball.y > PH+2;
    const behind = (ball.x < -6 || ball.x > PW+6) && !(Math.abs(ball.y-PH/2) < GW/2 && ball.z < BAR);
    if (!wide && !behind) return;
    if (wide) return setPiece("Throw-in", 1-ball.last, clamp(ball.x,20,PW-20), ball.y < 0 ? 4 : PH-4);
    const defender = ball.x < 0 ? 0 : 1, lineX = ball.x < 0 ? 6 : PW-6;
    if (ball.last === defender) setPiece("Corner", 1-defender, lineX, ball.y < PH/2 ? 8 : PH-8);
    else setPiece("Goal kick", defender, defender ? PW-70 : 70, PH/2);
  }

  function setPiece(type, team, x, y) {
    const at = (m, mx, my) => Object.assign(m, {x:clamp(mx,8,PW-8), y:clamp(my,8,PH-8), vx:0, vy:0, busy:0, pose:"", cool:0});
    const field = t => men.filter(m => m.team === t && m.slot);
    const taker = type === "Goal kick" ? men.find(m => m.team === team && !m.slot) : near(field(team), {x,y});
    const inward = x < PW/2 ? 1 : -1;
    if (type === "Corner") {
      const spots = [[110,-70],[150,20],[95,85],[230,-10],[300,120]];
      field(team).filter(m => m !== taker).sort((a,b) => b.fx-a.fx).slice(0,5)
        .forEach((m,i) => at(m, x+inward*spots[i][0], PH/2+spots[i][1]));
      field(1-team).slice(0,7).forEach((m,i) => {
        const s = spots[i%5]; at(m, x+inward*(s[0]-28-(i > 4 ? 30 : 0)), PH/2+s[1]+(i > 4 ? 45 : 12));
      });
    } else if (type === "Goal kick") {
      men.forEach(m => { if (m.team !== team && m.slot && Math.abs(m.x-x) < 330) at(m, x+inward*(340+m.slot*8), m.y); });
    } else {
      field(team).filter(m => m !== taker).sort((a,b) => dist(a,{x,y})-dist(b,{x,y})).slice(0,2)
        .forEach((m,i) => at(m, x+(i ? -110 : 110), y+(y < PH/2 ? 1 : -1)*(90+i*50)));
    }
    if (type === "Free kick") men.forEach(m => {
      const d = dist(m,{x,y});
      if (m.team !== team && m.slot && d < 180) at(m, x+inward*190, m.y+(m.y < y ? -60 : 60));
    });
    const goalX = team ? 0 : PW, range = Math.hypot(goalX-x, PH/2-y);
    if (type === "Free kick" && range < 520) {
      const ux = (goalX-x)/range, uy = (PH/2-y)/range;
      field(1-team).sort((a,b) => dist(a,{x,y})-dist(b,{x,y})).slice(0,3)
        .forEach((m,i) => { at(m, x+ux*110-uy*(i-1)*20, y+uy*110+ux*(i-1)*20); m.face = -inward; });
    }
    at(taker, x, y); taker.x = x; taker.y = y; taker.face = inward;
    Object.assign(ball, {owner:taker, x, y, z:0, vx:0, vy:0, vz:0, cross:null, last:team});
    set = {type, team, taker, t:0}; charge = null; if (!team) me = taker;
    if (type === "Corner") { stats.corners[team]++; Talk.say("corner"); }
    Sound.whistle();
  }

  const inRange = m => Math.abs((m.team ? 0 : PW)-m.x) < 480;
  function take(id) {
    const m = set.taker, type = set.type, partner = set.partner;
    set = null; m.cool = 0; ball.owner = m;
    if (type === "Kickoff") {
      strike(m, partner.x, partner.y, 320, 0); ball.to = partner; ball.sent = clock; partner.cool = 0; m.cool = .8;
      if (!m.team) me = partner;
      return;
    }
    if (type === "Free kick" && id !== "pass" && inRange(m)) shoot(m, .7);
    else if (type === "Free kick" && id !== "pass") longBall(m);
    else if (id !== "pass" && type === "Corner") cross(m);
    else if (id !== "pass" && type === "Goal kick") longBall(m);
    else pass(m);
    ball.offside = null; m.cool = .8;
  }

  // ---------- Controls ----------
  const mine = () => ball && ball.owner === me;
  function press(id) {
    if (!ball || pause > 0 || cheer > 0 || foul || !me) return;
    if (set) { if (!set.team && (id === "pass" || id === "through" || id === "shoot")) take(id); return; }
    if (id === "pass") mine() ? pass(me) : (pressing = true);
    if (id === "through") mine() ? (canCross(me) ? cross(me) : pass(me,true)) : switchPlayer();
    if (id === "skill") mine() && skill(me);
    if (id === "shoot") mine() ? (charge = 0) : slide(me);
  }
  function lift(id) {
    if (id === "pass") pressing = false;
    if (id === "shoot" && charge !== null) { if (mine()) shoot(me, charge); charge = null; }
  }
  function switchPlayer() {
    const list = men.filter(m => !m.team && m.slot && m !== me);
    me = near(list, ball);
  }

  // ---------- Simulation ----------
  function drive(m, dx, dy, speed, dt) {
    const k = Math.min(1, dt*5.5); // momentum: players speed up and turn gradually
    m.vx += (dx*speed-m.vx)*k; m.vy += (dy*speed-m.vy)*k;
  }
  function goTo(m, tx, ty, speed, dt) {
    const dx = tx-m.x, dy = ty-m.y, d = Math.hypot(dx,dy);
    const s = d < 40 ? speed*d/40 : speed;
    drive(m, d > 4 ? dx/d : 0, d > 4 ? dy/d : 0, s, dt);
  }
  function think(m, chasers, dt) {
    const top = (80+m.spd*1.1)*PACE*(m.team ? lv.speed : .96), fwd = m.team ? -1 : 1;
    const own = m.team ? PW : 0;
    if (!m.slot) { // keeper
      const coming = !ball.owner && (ball.x-own)*ball.vx < 0 && Math.abs(ball.vx) > 260 && Math.abs(ball.x-own) < 330;
      if (ball.owner === m) { drive(m,0,0,0,dt); keeperHold += dt; if (keeperHold > .9) { keeperHold = 0; pass(m); } return; }
      if (coming) {
        const t = Math.abs((m.x-ball.x)/ball.vx), ty = ball.y+ball.vy*t;
        if (t < .32 && Math.abs(ty-m.y) > 22 && Math.abs(ty-PH/2) < GW) {
          m.busy = .6; m.pose = "dive"; m.face = ty < m.y ? -1 : 1; m.vx = 0; m.vy = m.face*200;
        } else goTo(m, own+fwd*30, clamp(ty, PH/2-GW/2, PH/2+GW/2), top, dt);
      } else goTo(m, own+fwd*35, clamp(PH/2+(ball.y-PH/2)*.35, PH/2-GW/2, PH/2+GW/2), top*.8, dt);
      return;
    }
    if (receiving(m)) return receive(m, top, dt);
    if (ball.cross && ball.cross.to === m && !ball.owner) return goTo(m, ball.cross.x, ball.cross.y, top*1.1, dt);
    if (ball.owner === m) {
      if (canCross(m) && m.cool <= 0 && Math.random() < dt*1.6) return cross(m);
      const goalX = m.team ? 0 : PW, range = Math.hypot(goalX-m.x, PH/2-m.y);
      const rival = near(foes(m), m), pressed = dist(rival,m) < 60;
      if (m.cool <= 0 && range < 360 && Math.random() < dt*3) return shoot(m, .2+Math.random()*.4);
      if (m.cool <= 0 && Math.random() < dt*(pressed ? lv.think : .25)) return pass(m, Math.random() < .3);
      let dx = goalX-m.x, dy = (PH/2-m.y)*.7; const d = Math.hypot(dx,dy) || 1;
      dx /= d; dy /= d;
      if (dist(rival,m) < 90 && (rival.x-m.x)*fwd > 0) dy += rival.y > m.y ? -.8 : .8;
      const n = Math.hypot(dx,dy);
      return drive(m, dx/n, dy/n, top*.9, dt);
    }
    if (chasers.includes(m) || m.press > 0) {
      goTo(m, ball.x+ball.vx*.25, ball.y+ball.vy*.25, top, dt);
      if (m.team && ball.owner && ball.owner.team === 0 && ball.owner.slot && dist(m,ball) < 40
          && Math.random() < dt*lv.think*.35) slide(m);
      return;
    }
    const attack = ball.owner && ball.owner.team === m.team;
    const base = m.team ? PW-m.hx : m.hx;
    const tx = clamp(base + (ball.x-PW/2)*.62 + (attack ? fwd*90 : 0) + (m.team ? 0 : (SETTINGS.tactic-1)*130), 60, PW-60);
    const ty = clamp(m.hy + (ball.y-PH/2)*.35, 40, PH-40);
    goTo(m, tx, ty, dist(m,{x:tx,y:ty}) > 150 ? top*.92 : top*.6, dt);
  }

  function update(dt) {
    clock += dt;
    if (cheer > 0) { // goal celebration
      cheer -= dt;
      const spot = {x:scorer.team ? 260 : PW-260, y:PH*.62};
      men.forEach(m => {
        m.busy -= dt; if (m.busy <= 0) m.pose = "";
        if (m === scorer) goTo(m, spot.x, spot.y, 210, dt);
        else if (m.team === scorer.team && m.slot) goTo(m, scorer.x+(m.slot%3-1)*45, scorer.y+(m.slot%2 ? 40 : -40), 190, dt);
        else drive(m,0,0,0,dt);
        move(m,dt);
      });
      flight(dt);
      if (cheer <= 0) kickoff(scorer.team ? 0 : 1);
      return;
    }
    if (pause > 0) { pause -= dt; return; }
    if (foul) {
      clock += 0; foul.t -= dt;
      men.forEach(m => { m.busy -= dt; if (m.busy <= 0) m.pose = ""; drive(m,0,0,0,dt); move(m,dt); });
      if (foul.t <= 0) {
        const f = foul; foul = null;
        if (f.off) { men = men.filter(m => m !== f.off); if (me === f.off) me = near(men.filter(m => !m.team && m.slot), ball); }
        if (f.inBox) penalty = f.victim; else setPiece("Free kick", f.team, f.x, f.y);
      }
      return;
    }
    if (set) {
      set.t += dt; ball.x = set.taker.x+set.taker.face*10; ball.y = set.taker.y;
      if (set.t > (set.team ? 1.8 : 8)) take(set.type === "Throw-in" ? "pass" : "through");
      return;
    }
    time -= dt;
    stats.hold[ball.last] += dt;
    const o = ball.owner;
    if (o && !o.team && o.slot) me = o;
    else if (!me || (clock > (me.lock || 0) && me.busy <= 0)) {
      const best = near(men.filter(m => !m.team && m.slot), ball);
      if (!me || dist(best,ball) < dist(me,ball)-60) { me = best; me.lock = clock+.8; }
    }
    const chasers = [];
    for (const t of [0,1]) {
      const list = men.filter(m => m.team === t && m.slot && m !== me).sort((a,b) => dist(a,ball)-dist(b,ball));
      if (t === 1 || !o || o.team) chasers.push(list[0]);
      if (t === 0 && pressing) chasers.push(list[0], list[1]);
      if (!o) chasers.push(list[1]);
    }
    const mag = Math.hypot(input.x,input.y), fast = input.sprint && stamina > .05 && mag > .15;
    stamina = clamp(stamina + dt*(fast ? -drain : .12), 0, 1);
    if (charge !== null) charge = Math.min(1, charge+dt*1.3);
    for (const m of men) {
      m.cool -= dt; m.safe = (m.safe || 0)-dt; m.press = (m.press || 0)-dt;
      if (m.busy > 0) {
        m.busy -= dt;
        if (m.pose === "slide") { m.vx *= 1-dt*2.5; m.vy *= 1-dt*2.5; }
        if (m.busy <= 0) { if (m.pose === "slide") m.cool = .35; m.pose = ""; }
      } else if (m === me) {
        const speed = (80+m.spd*1.1)*PACE;
        if (receiving(m)) receive(m, speed, dt);
        else if (pressing && ball.owner !== m) goTo(m, ball.x, ball.y, speed, dt);
        else if (mag > .15) drive(m, input.x/mag, input.y/mag, (80+m.spd*1.1)*PACE*Math.min(1,mag)*(fast ? 1.35 : 1), dt);
        else drive(m,0,0,0,dt);
      } else think(m, chasers, dt);
      move(m,dt);
      // A bad tackle on the carrier inside your own 18-yard box is a penalty
      const victim0 = ball.owner;
      if (m.pose === "slide" && !m.judged && victim0 && victim0.team !== m.team && victim0.slot && dist(m,victim0) < 24
) {
        m.judged = true;
        const inBox = Math.abs((m.team ? PW : 0)-victim0.x) < 270 && Math.abs(victim0.y-PH/2) < 300;
        if (Math.random() < (inBox ? .35 : .28)) {
          foul = {t:1.8, victim:victim0, inBox, x:victim0.x, y:victim0.y};
          victim0.pose = "trip"; victim0.busy = 1.6;
          m.yellow = (m.yellow || 0)+1;
          const red = m.yellow > 1 || Math.random() < .07;
          stats.fouls[m.team]++; stats.cards[m.team]++; events.push({team:m.team, icon:red ? "\u{1F7E5}" : "\u{1F7E8}", name:m.name, minute:minute()});
          booked = {name:m.name, red, until:clock+2.6}; foul.off = red ? m : null; foul.team = victim0.team;
          ball.owner = null; ball.vx = ball.vy = 0; charge = null; Sound.whistle(); if (inBox) Talk.say("foul");
        }
      }
      // Sliding tackle that reaches the ball wins it
      if (m.pose === "slide" && ball.owner && ball.owner.team !== m.team && ball.owner.slot
          && !(ball.owner.safe > 0) && dist(m,ball) < 24) {
        const victim = ball.owner; victim.cool = 1.5; victim.busy = 1.3; victim.pose = "trip"; Talk.say("tackle");
        strike(m, ball.x+m.vx, ball.y+m.vy, 180, 0, "slide"); m.busy = .2; m.cool = .2;
      }
    }
    // Keep bodies from overlapping
    for (let i = 0; i < men.length; i++) for (let j = i+1; j < men.length; j++) {
      const a = men[i], b = men[j], d = dist(a,b);
      if (d && d < 18) { const p = (18-d)/2/d, px = (b.x-a.x)*p, py = (b.y-a.y)*p; a.x -= px; a.y -= py; b.x += px; b.y += py; }
    }
    if (foul) return;
    if (ball.owner) dribble(dt); else flight(dt);
    if (ball.owner) ball.last = ball.owner.team;
    checkGoal();
    if (cheer <= 0) out();
    if (time <= 0) Sound.whistle();
  }
  function move(m, dt) {
    m.x = clamp(m.x+m.vx*dt, -10, PW+10); m.y = clamp(m.y+m.vy*dt, -5, PH+5);
    const v = Math.hypot(m.vx,m.vy);
    m.run += v*dt*.095;
    if (Math.abs(m.vx) > 25 && m.busy <= 0) m.face = m.vx < 0 ? -1 : 1;
  }
  function dribble(dt) {
    const o = ball.owner, v = Math.hypot(o.vx,o.vy);
    const reach = 13 + (v > 40 ? Math.abs(Math.sin(o.run*.5))*13 : 0);
    const dx = v > 20 ? o.vx/v : o.face, dy = v > 20 ? o.vy/v : 0;
    ball.x += (o.x+dx*reach-ball.x)*Math.min(1,dt*18);
    ball.y += (o.y+dy*reach-ball.y)*Math.min(1,dt*18);
    ball.z = 0; ball.vx = o.vx; ball.vy = o.vy;
    if (o.safe > 0 || !o.slot) return;
    const thief = foes(o).find(m => m.cool <= 0 && m.busy <= 0 && dist(m,ball) < 15);
    if (thief && Math.random() < dt*(o.team ? 4 : lv.think*1.3)) { o.cool = .7; ball.owner = thief; thief.cool = .3; }
  }
  function flight(dt) {
    ball.x += ball.vx*dt; ball.y += ball.vy*dt; ball.z += ball.vz*dt;
    if (ball.z > 0 || ball.vz > 0) ball.vz -= 520*dt;
    if (ball.z < 0) { ball.z = 0; ball.vz = ball.vz < -60 ? -ball.vz*.55 : 0; }
    const drag = Math.pow(ball.z > 1 ? .85 : .5, dt); ball.vx *= drag; ball.vy *= drag;
    if (ball.x < -40 || ball.x > PW+40) { ball.vx = 0; ball.vy *= .3; ball.x = clamp(ball.x,-40,PW+40); }
    if (cheer > 0) return;
    const c = ball.cross;
    if (c && ball.vz < 0 && ball.z > 10 && ball.z < 80 && Math.abs(goalOf(c.team)-ball.x) < 300) { // header or volley
      const h = men.find(m => m.team === c.team && m.slot && m.cool <= 0 && dist(m,ball) < 34);
      if (h && !men.some(k => !k.slot && dist(k,ball) < 30)) {
        h.face = c.team ? -1 : 1;
        strike(h, goalOf(c.team)+h.face*20, PH/2+(Math.random()-.5)*GW*1.3, 520+h.sht, -30);
        return;
      }
    }
    const reach = m => m.pose === "dive" ? 34 : !m.slot ? 24 : ball.to === m ? 32 : 17;
    const takers = men.filter(m => m.cool <= 0 && dist(m,ball) < reach(m) && ball.z < (m.slot ? 36 : 60));
    if (!takers.length) return;
    const m = near(takers, ball), speed = Math.hypot(ball.vx,ball.vy);
    if (!m.slot && speed > 620 && Math.random() < .4) { // parried
      Talk.say("save");
      ball.vx *= -.35; ball.vy = (Math.random()-.5)*520; ball.vz = 160; m.cool = .5; ball.last = m.team; ball.cross = null;
    } else if (ball.offside === m) {
      stats.offsides[m.team]++; foul = {t:1.6, offside:true, team:1-m.team, x:m.x, y:m.y}; ball.offside = null; ball.vx = ball.vy = 0; Sound.whistle();
    } else { ball.offside = null; ball.owner = m; ball.cross = null; ball.to = null; m.cool = .2; keeperHold = 0; }
  }
  const minute = () => Math.max(1, Math.min(90, Math.ceil((1-time/(SETTINGS.minutes*60))*90)));
  function checkGoal() {
    if (Math.abs(ball.y-PH/2) >= GW/2 || ball.z >= BAR || (ball.x >= -4 && ball.x <= PW+4)) return;
    const team = ball.x > PW/2 ? 0 : 1;
    score[team]++; ball.owner = null; charge = null; cheer = 7;
    scorer = near(men.filter(m => m.team === team && m.slot), ball);
    events.push({team, icon:"\u26BD", name:scorer.name, minute:minute()});
    scorer.busy = 0; scorer.pose = ""; Sound.roar(); Talk.say("goal", scorer.name || foe.name);
  }

  // ---------- TV camera and drawing ----------
  const cam = {u:PW/2, v:PH/2, zoom:1.15}, VH = 420;
  const crowd = Array.from({length:2400}, (_,i) => ({
    u:Math.random()*2300-200, row:i%9, c:["#f2b705","#c8372d","#e8ece9","#2f7fd1","#1d9a58"][i*7%5]}));
  let VW = 880;
  function fit() {
    const box = cv.parentElement;
    if (!box.clientHeight) return;
    VW = Math.round(VH*box.clientWidth/box.clientHeight); cv.width = VW; cv.height = VH;
  }
  addEventListener("resize", () => setTimeout(fit,100));
  function P(x,y,h = 0) {
    const d = Math.min(850, y-cam.v), s = 1100/(1100-d), k = s*cam.zoom; // never pass behind the camera
    return {x:VW/2+(x-cam.u)*k, y:235+d*k*.6-h*k, s:k};
  }
  function shape(pts, color, stroke) {
    ctx.beginPath(); pts.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
    if (stroke) { ctx.strokeStyle = color; ctx.lineWidth = stroke; ctx.stroke(); }
    else { ctx.closePath(); ctx.fillStyle = color; ctx.fill(); }
  }
  const rect = (a,b,c,d) => [P(a,b),P(c,b),P(c,d),P(a,d)];
  function oval(x,y,rx,ry,color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,7); ctx.fill(); }

  function stadium() {
    const top = P(0,-70).y, look = STADIUMS[SETTINGS.stadium];
    ctx.fillStyle = look.sky; ctx.fillRect(0,0,VW,VH);
    if (top > 0) {
      ctx.fillStyle = look.stand; ctx.fillRect(0,top-130,VW,130);
      crowd.forEach((c,i) => {
        const x = VW/2+(c.u-cam.u)*.95; if (x < -5 || x > VW+5) return;
        const jump = cheer > 0 ? Math.abs(Math.sin(clock*11+i))*6 : 0;
        oval(x, top-26-c.row*12-jump, 3.5, 4.5, look.crowd[i%look.crowd.length]);
      });
    }
    ctx.fillStyle = "#1c6b39"; ctx.fillRect(0,top,VW,VH-top);
    ctx.fillStyle = look.ad; ctx.fillRect(0,top-20,VW,20);
    ctx.fillStyle = look.ink; ctx.font = "italic 900 13px sans-serif"; ctx.textAlign = "center";
    for (let u = -200; u < 2200; u += 230) ctx.fillText(look.name.toUpperCase(), VW/2+(u-cam.u)*.95, top-6);
  }
  function pitch() {
    for (let i = 0; i < 14; i++) shape(rect(i*PW/14,0,(i+1)*PW/14,PH), i%2 ? "#27873f" : "#31994a");
    for (let j = 0; j < 8; j += 2) shape(rect(0,j*PH/8,PW,(j+1)*PH/8), "#ffffff12");
    const line = pts => shape(pts, "#ffffffcc", 2.5);
    const box = (a,b,c,d) => { const r = rect(a,b,c,d); line([...r,r[0]]); };
    const c = PH/2;
    box(0,0,PW,PH); line([P(PW/2,0),P(PW/2,PH)]);
    box(0,c-300,270,c+300); box(PW-270,c-300,PW,c+300); box(0,c-140,90,c+140); box(PW-90,c-140,PW,c+140);
    for (const x of [180,PW/2,PW-180]) { const p = P(x,c); oval(p.x,p.y,3.5*p.s,2*p.s,"#fff"); }
    for (const [x,y] of [[0,0],[PW,0],[0,PH],[PW,PH]]) { // corner arcs and flags
      shape([P(x,y),P(x,y,34)], "#eee", 2); shape([P(x,y,34),P(x+(x ? -16 : 16),y,29),P(x,y,23)], "#f2b705");
      const sx = x ? -1 : 1, sy = y ? -1 : 1;
      line(Array.from({length:9}, (_,i) => P(x+sx*Math.cos(i/8*1.571)*25, y+sy*Math.sin(i/8*1.571)*25)));
    }
    line(Array.from({length:41}, (_,i) => P(PW/2+Math.cos(i/40*6.283)*135, c+Math.sin(i/40*6.283)*135)));
  }
  function ends() {
    const look = STADIUMS[SETTINGS.stadium];
    for (const [x,out] of [[-135,-1],[PW+135,1]]) {
      const quad = (x1,h1,x2,h2,c) => shape([P(x1,-90,h1),P(x1,PH+90,h1),P(x2,PH+90,h2),P(x2,-90,h2)], c);
      quad(x,26,x+out*190,190,look.stand); quad(x,0,x,26,look.ad); quad(x+out*190,190,x+out*200,212,"#e8ece9");
      for (let row = 0; row < 9; row++) for (let i = 0; i < 58; i++) {
        const p = P(x+out*(14+row*20), -80+i*26+(row%2)*12, 40+row*17+(cheer > 0 ? Math.abs(Math.sin(clock*11+i))*6 : 0));
        if (p.x > -8 && p.x < VW+8 && p.y > -8 && p.y < VH+8) oval(p.x,p.y,4*p.s,5*p.s, look.crowd[(i*7+row)%look.crowd.length]);
      }
    }
  }
  function goal(x, back) {
    const a = PH/2-GW/2, b = PH/2+GW/2;
    for (let y = a; y <= b; y += 16) shape([P(x,y,BAR),P(back,y,44),P(back,y,0)], "#ffffff66", 1);
    for (let h = 0; h <= 44; h += 11) shape([P(back,a,h),P(back,b,h)], "#ffffff66", 1);
    shape([P(x,a),P(x,a,BAR),P(x,b,BAR),P(x,b)], "#fff", 4);
  }
  // Body on the grass: a sliding tackler on his side, or a fouled player falling and getting up
  function lying(m, path, skin, shirt, trim) {
    const head = (x,y) => { oval(x,y,5,5.8,skin); oval(x-1,y-3.5,5.4,3.4,"#140d08"); };
    if (m.pose === "slide") {
      const up = Math.max(0, 1-m.busy/.25); // rises at the end
      const hy = -6-up*10, sx = -11+up*7, sy = -15-up*14;
      path(shirt, 3, -18,-1, -30,-1);
      path(skin, 3.2, sx,sy, sx-8,sy+8, -18,-1);
      path(skin, 4.5, 0,hy, 8,hy-6+up*8); path(shirt, 4.2, 8,hy-6+up*8, 7,-2); path("#111", 4.5, 7,-2, 12,-2);
      path(shirt, 11, -2,hy-1, sx,sy);
      path(skin, 4.5, 0,hy, 12,-4); path(shirt, 4.2, 12,-4, 23,-3); path("#111", 4.5, 23,-3, 27,-6);
      path(trim, 6, 0,hy, 6,(hy-4)/2);
      head(sx-3,sy-9);
      return;
    }
    const age = 1.3-m.busy;
    const fall = Math.min(1, age/.35), up = Math.max(0, 1-m.busy/.35);
    const angle = (fall*fall-up)*1.45; // 0 standing, 1.45 flat on the grass
    ctx.translate(0,-3); ctx.rotate(Math.max(0, angle)); ctx.translate(0,3);
    const kick = Math.sin(age*14)*3*(1-up)*fall;
    path(skin, 4.5, 0,-20, -3-kick,-11); path(shirt, 4.2, -3-kick,-11, -2-kick*2,-1);
    path(skin, 4.5, 0,-20, 3,-10); path(shirt, 4.2, 3,-10, 1,0);
    path(shirt, 11, 0,-22, 0,-33); path(trim, 6, 0,-20, 0,-16);
    path(shirt, 4, 0,-33, 6,-39); path(skin, 3.2, 6,-39, 9,-48);
    head(0,-43);
  }

  function footballer(m) {
    const p = P(m.x,m.y), k = p.s;
    if (p.x < -60 || p.x > VW+60 || p.y < -20 || p.y > VH+80) return;
    const v = Math.hypot(m.vx,m.vy), gait = Math.min(1, v/105), ph = m.run;
    const shirt = !m.slot ? (m.team ? "#ff7a1a" : "#1fb6c9") : m.team ? foe.kit : SETTINGS.kit;
    const trim = shirt === "#e8ece9" || shirt === "#f2b705" || shirt === "#3ecf6a" ? "#10261c" : "#fff";
    const skin = ["#6b3f24","#8a5432","#5a321c","#9c6640"][(m.slot+m.team)%4];
    oval(p.x,p.y,12*k,4*k,"#0005");
    if (m === me) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(p.x,p.y,17*k,7*k,0,0,7); ctx.stroke(); }
    ctx.save(); ctx.translate(p.x,p.y); ctx.scale(k*m.face, k); ctx.lineCap = ctx.lineJoin = "round";
    if (m.pose === "dive") { ctx.translate(0,-16); ctx.rotate(1.35); ctx.translate(0,16); }
    const path = (c,w,...n) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(n[0],n[1]);
      for (let i = 2; i < n.length; i += 2) ctx.lineTo(n[i],n[i+1]); ctx.stroke(); };
    const bob = Math.abs(Math.cos(ph))*2.5*gait, hipY = -20-bob, lean = gait*5 + Math.max(0, v-190)*.05;
    const happy = cheer > 0 && m.team === scorer?.team;
    const party = happy && m === scorer && cheer < 5.6 ? SETTINGS.party : -1; // 0 jump, 1 knee slide, 2 airplane run
    if (party === 0) ctx.translate(0, -Math.abs(Math.sin(clock*7))*14);
    if (party === 1) ctx.translate(0, 9);
    function leg(offset, far) {
      let thigh = Math.sin(ph+offset)*1.05*gait, knee = (.3+Math.max(0,Math.cos(ph+offset))*1.6)*gait;
      if (m.pose === "kick" && !far) { thigh = 1.25; knee = .15; }
      if (m.pose === "skill") { thigh = Math.sin(m.busy*28+offset)*.9; knee = .5; }
      if (party === 1) { thigh = .15; knee = 1.7; }
      const kx = Math.sin(thigh)*10, ky = hipY+Math.cos(thigh)*10;
      const fx = kx+Math.sin(thigh-knee)*10, fy = ky+Math.cos(thigh-knee)*10;
      path(skin, 4.5, 0,hipY, kx,ky);
      path(shirt, 4.2, kx,ky, fx,fy);
      path(!m.team ? BOOTS[SETTINGS.boots][1] : far ? "#333" : "#111", 4.5, fx,fy, fx+5,fy);
      path(trim === "#fff" ? "#fff" : "#10261c", 6, 0,hipY, kx*.55,hipY+(ky-hipY)*.55);
    }
    function arm(offset) {
      const a = party === 2 ? (offset ? -1.6 : 1.6) : happy ? 2.7 + Math.sin(clock*9+offset)*.25 : Math.sin(ph+offset)*.9*gait + (m.pose === "dive" ? 2.8 : 0);
      const ex = lean+Math.sin(a)*8, ey = hipY-14+Math.cos(a)*8;
      path(shirt, 4, lean,hipY-14, ex,ey);
      path(skin, 3.2, ex,ey, ex+Math.sin(a+.8+gait*.8)*7, ey+Math.cos(a+.8+gait*.8)*7);
    }
    if (m.pose === "slide" || m.pose === "trip") {
      lying(m, path, skin, shirt, trim); ctx.restore(); return;
    }
    leg(Math.PI, true); arm(0);
    path(shirt, 11, lean*.2,hipY-2, lean,hipY-13);
    leg(0, false); arm(Math.PI);
    if (m.cap) path("#ff2d95", 4.6, lean+1,hipY-11, lean+4,hipY-10);
    oval(lean*1.25,hipY-23,5,5.8,skin); oval(lean*1.25-1,hipY-26.5,5.4,3.4,"#140d08");
    ctx.scale(m.face,1); ctx.fillStyle = trim; ctx.font = "bold 8px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(NUM[m.slot], lean*.6*m.face, hipY-6);
    ctx.restore();
    if (m !== me && SETTINGS.names) {
      ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.strokeStyle = "#000b"; ctx.lineWidth = 3;
      const label = m.team ? m.name : m.name.split(" ").pop();
      ctx.strokeText(label,p.x,p.y-52*k); ctx.fillStyle = m.team ? "#ffd0cc" : "#fff3b0"; ctx.fillText(label,p.x,p.y-52*k);
    }
    if (m === me) {
      ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center"; ctx.strokeStyle = "#000a"; ctx.lineWidth = 3; ctx.fillStyle = "#fff";
      ctx.strokeText(m.name,p.x,p.y-64*k); ctx.fillText(m.name,p.x,p.y-64*k);
      shape([{x:p.x-6,y:p.y-61*k},{x:p.x+6,y:p.y-61*k},{x:p.x,y:p.y-52*k}], "#4ee07a");
      if (charge !== null) { ctx.fillStyle = "#000a"; ctx.fillRect(p.x-25,p.y-56*k,50,6);
        ctx.fillStyle = charge > .75 ? "#ff4a3d" : "#ffd23f"; ctx.fillRect(p.x-25,p.y-56*k,50*charge,6); }
    }
  }
  function coach(x, happy) {
    const p = P(x,-35), k = p.s*1.25, i = SETTINGS.coach ?? 0;
    const suit = happy ? ["#1d2b4f","#2b2b2e","#14503a","#4a2230","#243b55"][i] : "#3a3f4a";
    const skin = happy ? ["#8a5432","#6b3f24","#9c6640","#5a321c","#7a492b"][i] : "#7a492b";
    const jump = Math.abs(Math.sin(clock*7))*9;
    oval(p.x,p.y,13*k,4*k,"#0006");
    ctx.save(); ctx.translate(p.x,p.y-jump*k); ctx.scale(k,k); ctx.lineCap = ctx.lineJoin = "round";
    const limb = (c,w,a,b,d,e,f,g) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a,b); ctx.lineTo(d,e); if (f !== undefined) ctx.lineTo(f,g); ctx.stroke(); };
    for (const s of [-1,1]) {
      limb("#15181f",6, s*3,-20, s*6,-10, s*5,0);
      const wave = Math.sin(clock*12+s)*3;
      limb(suit,5, s*5,-37, s*13,-41, s*14+wave,-53); oval(s*14+wave,-55,2.6,2.6,skin);
    }
    limb(suit,14, 0,-22, 0,-36); limb("#fff",3, 0,-38, 0,-31); limb("#c8372d",1.6, 0,-37, 0,-27);
    oval(0,-47,6,7,skin); oval(0,-52,6.2,3.6,i === 3 && happy ? "#9aa0a6" : "#140d08");
    oval(-2.2,-48,.9,.9,"#111"); oval(2.2,-48,.9,.9,"#111"); oval(0,-43.5,2.6,1.6,"#3d1c14");
    ctx.restore();
  }

  // Referee and linesmen: they follow play and signal
  const ref = {x:0, y:0, run:0};
  function official(x, y, run, arm, card) {
    const p = P(x,y), k = p.s;
    if (p.x < -50 || p.x > VW+50 || p.y < -20 || p.y > VH+80) return;
    oval(p.x,p.y,11*k,4*k,"#0005");
    ctx.save(); ctx.translate(p.x,p.y); ctx.scale(k,k); ctx.lineCap = "round";
    const limb = (c,w,a,b,d,e) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a,b); ctx.lineTo(d,e); ctx.stroke(); };
    const s = Math.sin(run)*6;
    limb("#111",4.5, -2,-19, -4+s,0); limb("#111",4.5, 2,-19, 4-s,0);
    limb("#111",12, 0,-20, 0,-21); limb("#d7f23a",11, 0,-23, 0,-33);
    limb("#d7f23a",4, -5,-33, -10,-23);
    const [ax,ay] = arm === "up" ? [8,-48] : arm === "point" ? [19,-33] : [10,-23];
    limb("#d7f23a",4, 5,-33, ax,ay);
    if (card) { ctx.fillStyle = card; ctx.fillRect(ax-3,ay-11,7,10); }
    oval(0,-40,5,5.8,"#8a5432"); oval(0,-44,5.4,3.2,"#140d08");
    ctx.restore();
  }
  function officials(dt) {
    const tx = clamp(ball.x-140, 80, PW-80), ty = clamp(ball.y+(ball.y < PH/2 ? 190 : -190), 80, PH-80);
    const aim = foul && !foul.offside ? {x:foul.x-55, y:foul.y+30} : {x:tx, y:ty};
    const dx = aim.x-ref.x, dy = aim.y-ref.y, d = Math.hypot(dx,dy);
    if (d > 8) { const step = Math.min(d, 170*dt); ref.x += dx/d*step; ref.y += dy/d*step; ref.run += step*.1; }
    const showing = booked && clock < booked.until;
    official(ref.x, ref.y, d > 8 ? ref.run : 0, showing ? "up" : set && set.t < 1.6 ? "point" : "", showing && (booked.red ? "#ff2d20" : "#ffd400"));
    const flag = foul?.offside || set && (set.type === "Throw-in" || set.type === "Corner");
    for (const [x,y] of [[clamp(ball.x, 40, PW/2), -20], [clamp(ball.x, PW/2, PW-40), PH+20]]) {
      official(x, y, x*.1, flag ? "up" : "point", false);
      const p = P(x,y), k = p.s, up = flag ? -52 : -34;
      shape([{x:p.x+(flag ? 8 : 19)*k, y:p.y+up*k}, {x:p.x+(flag ? 20 : 31)*k, y:p.y+(up-4)*k}, {x:p.x+(flag ? 10 : 21)*k, y:p.y+(up+8)*k}], "#ff4a3d");
    }
  }

  function football() {
    const g = P(ball.x,ball.y), p = P(ball.x,ball.y,ball.z), r = 5*p.s, a = (ball.x+ball.y)*.12;
    oval(g.x,g.y,r,r*.45,"#0006"); oval(p.x,p.y-r,r,r,BALLS[SETTINGS.ball][1]);
    oval(p.x+Math.cos(a)*r*.4, p.y-r+Math.sin(a)*r*.4, r*.35, r*.35, "#111");
  }
  function hud() {
    const L = VW/2-135;
    ctx.fillStyle = "#08111fdd"; ctx.fillRect(L,8,270,28);
    ctx.fillStyle = SETTINGS.kit; ctx.fillRect(L,8,6,28); ctx.fillStyle = foe.kit; ctx.fillRect(L+264,8,6,28);
    ctx.fillStyle = "#fff"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "left";
    const tag = n => n.slice(0,3).toUpperCase(), mineTag = tag(CLUBS[0].name);
    ctx.fillText(`${mineTag}  ${score[0]} - ${score[1]}  ${foe.abbr}`, L+16,27);
    const s = Math.max(0,Math.ceil(time));
    ctx.textAlign = "right"; const played = (SETTINGS.minutes*60-Math.max(0,time))/(SETTINGS.minutes*60)*5400;
    ctx.fillText(`${Math.floor(played/60)}:${String(Math.floor(played%60)).padStart(2,"0")}`,L+256,27);
    const rx = VW/2-60, ry = VH-82, q = 120/PW;
    ctx.fillStyle = "#08111f99"; ctx.fillRect(rx,ry,120,PH*q);
    men.forEach(m => oval(rx+m.x*q, ry+m.y*q, 2, 2, m === me ? "#fff" : m.team ? foe.kit : SETTINGS.kit));
    oval(rx+clamp(ball.x,0,PW)*q, ry+ball.y*q, 1.8, 1.8, "#7ff");
    ctx.fillStyle = "#0008"; ctx.fillRect(rx,ry-8,120,5); ctx.fillStyle = "#4ee07a"; ctx.fillRect(rx,ry-8,120*stamina,5);
    if (cheer > 0 && cheer >= 3) {
      ctx.textAlign = "center"; ctx.font = "italic 900 78px Impact, sans-serif"; ctx.lineWidth = 8;
      ctx.strokeStyle = "#08111f"; ctx.strokeText("GOAL!",VW/2,160); ctx.fillStyle = "#f2b705"; ctx.fillText("GOAL!",VW/2,160);
      ctx.font = "bold 18px sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(scorer.name || foe.name, VW/2,190);
    }
  }
  let labels = "";
  function buttons() {
    const next = set ? (set.team ? ",,," : "Pass,,," + (set.type === "Corner" ? "Cross" : set.type === "Goal kick" ? "Long" : set.type === "Kickoff" ? "" : set.type === "Free kick" ? (inRange(set.taker) ? "Shoot" : "Long") : "Throw"))
      : ball.owner === me ? `Pass,${canCross(me) ? "Cross" : "Through"},Skill,Shoot` : "Pressure,Switch,,Slide";
    if (next === labels) return;
    labels = next;
    ["pass","through","skill","shoot"].forEach((id,i) => { const t = next.split(",")[i]; const key = {pass:"B", through:"C", shoot:"A"}[id];
      $(id).innerHTML = key ? `<b>${key}</b><small>${t}</small>` : t; $(id).hidden = !t; });
  }
  function draw(dt) {
    const corner = set && set.type === "Corner";
    const closeUp = cheer > 0 && cheer < 3;
    const k = Math.min(1,dt*4);
    cam.zoom += ((corner ? .95 : 1.1)-cam.zoom)*k;
    const half = VW/2/cam.zoom;
    let want = scorer && cheer > 0 ? scorer : ball;
    if (corner) want = {x:ball.x+(ball.x < PW/2 ? 230 : -230), y:ball.y < PH/2 ? 445 : PH-240}; // show the box
    cam.u += (clamp(want.x, half-100, PW+100-half)-cam.u)*k;
    cam.v += (clamp(want.y, 200, PH-190)-cam.v)*k;
    if (closeUp) Object.assign(cam, {u:PW/2+(scorer.team ? 170 : -170), v:-15, zoom:1.8}); // TV cut to the bench
    stadium(); pitch(); ends(); goal(0,-45); goal(PW,PW+45);
    const bench = PW/2 + (scorer && scorer.team ? 170 : -170);
    if (closeUp) coach(bench, true);
    [...men, ball].sort((a,b) => a.y-b.y).forEach(o => o === ball ? football() : footballer(o));
    officials(dt);
    if (closeUp) {
      ctx.textAlign = "center"; ctx.font = "italic 900 24px Impact, sans-serif"; ctx.lineWidth = 5; ctx.strokeStyle = "#08111f";
      const who = scorer.team ? `${foe.name} coach` : `Coach ${COACHES[SETTINGS.coach]?.name || ""}`;
      ctx.strokeText(`${who} celebrates!`,VW/2,VH-30); ctx.fillStyle = "#fff"; ctx.fillText(`${who} celebrates!`,VW/2,VH-30);
    }
    if (SETTINGS.weather === 1) {
      ctx.fillStyle = "#1b2c4a33"; ctx.fillRect(0,0,VW,VH); ctx.strokeStyle = "#cfe4ff77"; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i < 130; i++) { const x = (i*97+clock*160)%VW, y = (i*53+clock*720)%VH; ctx.moveTo(x,y); ctx.lineTo(x-4,y+14); }
      ctx.stroke();
    } else if (SETTINGS.weather === 2) { ctx.fillStyle = "#e8eef655"; ctx.fillRect(0,0,VW,VH); }
    hud(); buttons();
    if (set && set.type === "Free kick" && !closeUp) {
      const yards = Math.round(Math.hypot((set.team ? 0 : PW)-set.taker.x, PH/2-set.taker.y)/PW*115);
      ctx.fillStyle = "#08111fdd"; ctx.fillRect(VW-150,48,140,40); ctx.textAlign = "center"; ctx.fillStyle = "#fff";
      ctx.font = "bold 16px sans-serif"; ctx.fillText(`${yards} YARDS`,VW-80,66); ctx.font = "11px sans-serif"; ctx.fillText("Distance to goal",VW-80,81);
    }
    if (booked && clock < booked.until) {
      ctx.textAlign = "center"; ctx.font = "italic 900 22px Impact, sans-serif"; ctx.lineWidth = 5; ctx.strokeStyle = "#08111f";
      const text = `${booked.red ? "RED" : "YELLOW"} CARD - ${booked.name}`;
      ctx.strokeText(text,VW/2,120); ctx.fillStyle = booked.red ? "#ff4a3d" : "#ffd400"; ctx.fillText(text,VW/2,120);
    }
    if (foul?.offside) {
      ctx.textAlign = "center"; ctx.font = "italic 900 34px Impact, sans-serif"; ctx.lineWidth = 6; ctx.strokeStyle = "#08111f";
      ctx.strokeText("OFFSIDE",VW/2,120); ctx.fillStyle = "#fff"; ctx.fillText("OFFSIDE",VW/2,120);
    }
    const words = Talk.caption();
    if (words && !closeUp) {
      ctx.textAlign = "center"; ctx.font = "bold 14px sans-serif"; ctx.lineWidth = 4; ctx.strokeStyle = "#000c";
      ctx.strokeText(words,VW/2,set ? 94 : 56); ctx.fillStyle = "#fff"; ctx.fillText(words,VW/2,set ? 94 : 56);
    }
    if (set) {
      ctx.textAlign = "center"; ctx.font = "italic 900 30px Impact, sans-serif"; ctx.lineWidth = 6; ctx.strokeStyle = "#08111f";
      const text = `${set.type.toUpperCase()} - ${set.team ? foe.name : "YOU"}`;
      ctx.strokeText(text,VW/2,68); ctx.fillStyle = "#f2b705"; ctx.fillText(text,VW/2,68);
    }
  }
  function takePenalty() {
    const taker = penalty, att = taker.team; penalty = null;
    release(); pressing = false; charge = null; Sound.whistle(); stats.shots[att]++;
    Pens.kick(att === 0, att === 0 ? `PENALTY! ${taker.name}` : `PENALTY to ${foe.name}`, goal => {
      if (goal) events.push({team:att, icon:"\u26BD", name:taker.name+" (pen)", minute:minute()});
      Pens.close();
      if (goal) { score[att]++; kickoff(1-att); } else setPiece("Goal kick", 1-att, att ? 70 : PW-70, PH/2);
      last = performance.now(); raf = requestAnimationFrame(loop);
    });
  }
  function loop(now) {
    const dt = clamp((now-last)/1000, 0, .033); last = now;
    if (subNote && subCall) {
      const note = subNote; subNote = null; release(); pressing = false; charge = null;
      return subCall(note, () => { last = performance.now(); raf = requestAnimationFrame(loop); });
    }
    update(dt); draw(dt);
    const total = SETTINGS.minutes*60;
    if (half === 1 && time <= total/2 && cheer <= 0 && !foul && !penalty) {
      half = 2; kickoff(1); paused = true; release(); pressing = false; charge = null; Sound.stop(); Talk.say("half");
      return halfCall();
    }
    if (!rivalSubbed && time < total*.25) {
      rivalSubbed = true;
      const out = men.find(m => m.team && m.slot === 10) || men.find(m => m.team && m.slot), name = foe.squad[11];
      if (out) { subNote = {team:foe.name, out:out.name, in:name, until:clock+3.5}; Object.assign(out, rival(name, foe.str, 10), {yellow:0}); }
    }
    if (penalty) return takePenalty();
    if (time <= 0) { Sound.stop(); Talk.say("end"); return done(score[0], score[1]); }
    raf = requestAnimationFrame(loop);
  }

  // Controls. Points are converted because the screen may be rotated by CSS
  const stick = $("stick"), knob = $("knob");
  let pid = null, origin;
  const local = e => window.rotated ? {x:e.clientY, y:innerWidth-e.clientX} : {x:e.clientX, y:e.clientY};
  function steer(e) {
    if (e.pointerId !== pid) return;
    const p = local(e); let x = (p.x-origin.x)/45, y = (p.y-origin.y)/45;
    const m = Math.hypot(x,y); if (m > 1) { x /= m; y /= m; }
    input.x = x; input.y = y; knob.style.transform = `translate(${x*33}px,${y*33}px)`;
  }
  function release(e) {
    if (e && e.pointerId !== pid) return;
    pid = null; input.x = input.y = 0; knob.style.transform = "";
  }
  stick.addEventListener("pointerdown", e => { pid = e.pointerId; stick.setPointerCapture(pid); origin = local(e); steer(e); });
  stick.addEventListener("pointermove", steer);
  stick.addEventListener("pointerup", release); stick.addEventListener("pointercancel", release);
  for (const id of ["pass","through","skill","shoot","sprint"]) {
    const b = $(id);
    b.addEventListener("pointerdown", e => { b.setPointerCapture(e.pointerId); id === "sprint" ? input.sprint = true : press(id); });
    for (const n of ["pointerup","pointercancel"]) b.addEventListener(n, () => id === "sprint" ? input.sprint = false : lift(id));
  }

  return {
    start,
    set onSub(fn) { subCall = fn; },
    report() {
      const total = stats.hold[0]+stats.hold[1] || 1, mine = Math.round(stats.hold[0]/total*100);
      return {events, rows:[["Possession",mine+"%",100-mine+"%"],["Shots",...stats.shots],["Corners",...stats.corners],["Fouls",...stats.fouls],["Cards",...stats.cards],["Offsides",...stats.offsides]]};
    },
    onPitch: () => men.filter(m => !m.team).map(m => ({slot:m.slot, name:m.name, yellow:m.yellow || 0})),
    subsLeft: () => 5-subsUsed,
    substitute(slot, player) {
      const m = men.find(m => !m.team && m.slot === slot);
      if (!m || subsUsed >= 5) return false;
      subsUsed++; subNote = {team:"YOUR TEAM", out:m.name, in:player.name, until:clock+3.5};
      Object.assign(m, {name:player.name, spd:player.spd, sht:player.sht, pas:player.pas, cap:!!player.cap, yellow:0});
      return true;
    },
    pause() { paused = true; cancelAnimationFrame(raf); release(); pressing = false; charge = null; Sound.stop(); },
    resume() { if (!paused) return; paused = false; Sound.start(); last = performance.now(); raf = requestAnimationFrame(loop); },
    quit() { paused = false; cancelAnimationFrame(raf); Sound.stop(); },
    info() {
      const total = stats.hold[0]+stats.hold[1] || 1, mine = Math.round(stats.hold[0]/total*100);
      return {score, time, foe:foe.name, rows:[["Possession",mine+"%",100-mine+"%"],["Shots",...stats.shots],["Corners",...stats.corners]]};
    }
  };
})();
