// Penalties seen from behind the taker. Tap inside the goal to shoot or to dive.
const Pens = (() => {
  const $ = id => document.getElementById(id);
  const W = 780, H = 360, G = {x:240, y:105, w:300, h:110};
  let raf, dots = null;
  function dot(g,x,y,r,c) { g.fillStyle = c; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
  function man(g,x,y,s,shirt,number,tilt = 0) {
    g.save(); g.translate(x,y); g.rotate(tilt); g.scale(s,s); g.lineCap = "round";
    const limb = (c,w,a,b,d,e) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a,b); g.lineTo(d,e); g.stroke(); };
    limb("#6b3f24",7,-7,-30,-11,-2); limb("#6b3f24",7,7,-30,11,-2); limb("#111",8,-11,-2,-13,0); limb("#111",8,11,-2,13,0);
    limb("#10261c",22,0,-32,0,-38); limb(shirt,24,0,-44,0,-62); limb(shirt,8,-10,-62,-22,-42); limb(shirt,8,10,-62,22,-42);
    dot(g,0,-84,11,"#6b3f24"); dot(g,0,-89,10,"#140d08");
    g.fillStyle = "#10261c"; g.font = "900 18px sans-serif"; g.textAlign = "center"; g.fillText(number,0,-46);
    g.restore();
  }
  function scene(g, s) {
    const look = STADIUMS[SETTINGS.stadium];
    g.fillStyle = "#141a26"; g.fillRect(0,0,W,H);
    for (let i = 0; i < 1100; i++) dot(g, (i*97)%W, 20+(i*53)%118, 4, look.crowd[(i*7)%look.crowd.length]);
    g.fillStyle = look.ad; g.fillRect(0,142,W,36); g.fillStyle = look.ink; g.font = "italic 900 18px sans-serif"; g.textAlign = "center";
    for (let x = 100; x < W; x += 290) g.fillText("TAKI'S SOCCER 2027", x, 167);
    for (let i = 0; i < 8; i++) { g.fillStyle = i%2 ? "#247f3c" : "#2e9447"; g.fillRect(0,178+i*23,W,23); }
    g.strokeStyle = "#ffffff66"; g.lineWidth = 1;
    for (let x = G.x; x <= G.x+G.w; x += 12) { g.beginPath(); g.moveTo(x,G.y); g.lineTo(x,G.y+G.h); g.stroke(); }
    for (let y = G.y; y <= G.y+G.h; y += 12) { g.beginPath(); g.moveTo(G.x,y); g.lineTo(G.x+G.w,y); g.stroke(); }
    g.strokeStyle = "#fff"; g.lineWidth = 6; g.strokeRect(G.x,G.y,G.w,G.h);
    g.lineWidth = 3; g.beginPath(); g.moveTo(0,G.y+G.h); g.lineTo(W,G.y+G.h); g.stroke(); dot(g,W/2,296,4,"#fff");
    man(g, s.keeper.x, s.keeper.y, .95, "#1fb6c9", 1, s.keeper.tilt);
    man(g, s.taker.x, s.taker.y, 1.5, s.mine ? SETTINGS.kit : s.kit, s.number);
    dot(g, s.ball.x, s.ball.y, s.ball.r, "#fff"); dot(g, s.ball.x, s.ball.y, s.ball.r*.4, "#111");
    g.fillStyle = "#08111fee"; g.fillRect(170,6,440,30); g.fillStyle = "#fff"; g.font = "bold 15px sans-serif"; g.fillText(s.title,W/2,26);
    if (dots) { g.fillStyle = "#08111fee"; g.fillRect(260,37,260,22); }
    if (dots) dots.forEach((list,side) => {
      for (let i = 0; i < Math.max(5,list.length); i++) dot(g, side ? 420+i*18 : 360-i*18, 48, 7, list[i] === undefined ? "#ffffff44" : list[i] ? "#4ee07a" : "#ff4a3d");
    });
    g.font = "bold 16px sans-serif"; g.fillStyle = "#fff"; g.strokeStyle = "#000b"; g.lineWidth = 4; g.strokeText(s.msg,W/2,345); g.fillText(s.msg,W/2,345);
  }

  function kick(isMine, title, done, kit = "#c8372d") {
    const box = $("pens"), cv = $("pcanvas"), g = cv.getContext("2d");
    box.hidden = false; cancelAnimationFrame(raf);
    const s = {mine:isMine, kit, number:isMine ? 10 : 9, title, msg:isMine ? "Tap inside the goal to shoot" : "Tap where your keeper should dive",
      keeper:{x:390, y:214, tilt:0}, taker:{x:330, y:356}, ball:{x:390, y:296, r:10}};
    scene(g,s);
    cv.onclick = e => {
      // offsetX and offsetY already follow the CSS rotation of the screen
      const px = e.offsetX*W/cv.clientWidth, py = e.offsetY*H/cv.clientHeight;
      if (px < G.x || px > G.x+G.w || py < G.y || py > G.y+G.h) return;
      cv.onclick = null;
      const pick = () => ({x:G.x+40+Math.random()*(G.w-80), y:G.y+20+Math.random()*(G.h-35)});
      const shot = isMine ? {x:px, y:py} : pick(), dive = isMine ? pick() : {x:px, y:py};
      const saved = Math.abs(shot.x-dive.x) < 75 && Math.abs(shot.y-dive.y) < 65 && Math.random() < .85;
      const start = performance.now();
      (function step(now) {
        const t = Math.max(0, Math.min(1, (now-start)/650)), run = Math.min(1, t*2.2), fly = Math.max(0, (t-.3)/.7);
        s.taker = {x:330+run*42, y:356-run*30};
        const end = saved ? {x:dive.x, y:dive.y} : shot;
        s.ball = {x:390+(end.x-390)*fly, y:296+(end.y-296)*fly, r:10-fly*4};
        s.keeper = {x:390+(dive.x-390)*fly, y:214+(dive.y+40-214)*fly, tilt:(dive.x-390)/150*1.1*fly};
        if (t === 1) s.msg = saved ? "SAVED!" : "GOAL!";
        scene(g,s);
        if (t < 1) raf = requestAnimationFrame(step);
        else { saved ? Sound.whistle() : Sound.roar(); setTimeout(() => done(!saved), 1200); }
      })(start);
    };
  }
  const close = () => $("pens").hidden = true;

  function shootout(me, foe, done, kit) {
    let a = 0, b = 0, n = 0;
    dots = [[],[]];
    (function next() {
      const yours = n%2 === 0;
      kick(yours, `${me}  ${a} - ${b}  ${foe}`, goal => {
        dots[yours ? 0 : 1].push(goal);
        if (goal) yours ? a++ : b++;
        n++;
        const takenA = Math.ceil(n/2), takenB = Math.floor(n/2);
        const over = n <= 10 ? a > b+(5-takenB) || b > a+(5-takenA) : n%2 === 0 && a !== b;
        if (over) { close(); dots = null; done(a > b, a, b); } else next();
      }, kit);
    })();
  }
  return {kick, shootout, close};
})();
