// Full screen moments: line-ups, substitution, full time and champions
const Shows = (() => {
  const $ = id => document.getElementById(id);
  let timer, raf;
  function open(html, button, done, auto) {
    const box = $("show");
    box.innerHTML = html + `<button id="showgo">${button}</button>`; box.hidden = false;
    const end = () => { clearTimeout(timer); cancelAnimationFrame(raf); box.hidden = true; done(); };
    $("showgo").onclick = end;
    if (auto) timer = setTimeout(end, auto);
  }

  function lineups(left, right, done) {
    const spots = [[50,88],[12,66],[37,69],[63,69],[88,66],[22,43],[50,46],[78,43],[20,16],[50,12],[80,16]];
    const side = t => `<div><h3>${t.badge}${t.name}</h3><div class="mini">${t.names.map((n,i) =>
      `<span style="left:${spots[i][0]}%;top:${spots[i][1]}%"><i style="background:${t.kit}"></i>${n}</span>`).join("")}</div></div>`;
    open(`<div class="versus">${side(left)}${side(right)}</div>`, "Kick off", done);
  }

  function sub(note, done) {
    open(`<div class="subcard"><h3>SUBSTITUTION - ${note.team}</h3>
      <p class="in">\u25B2 IN <b>${note.in}</b></p><p class="out">\u25BC OUT <b>${note.out}</b></p></div>`, "Tap to skip", done, 3500);
  }

  function fullTime(d, done) {
    const events = side => d.events.filter(e => e.team === side).map(e => `<li>${e.icon} ${e.name} (${e.minute}')</li>`).join("");
    const rows = d.rows.map(([n,a,b]) => `<tr><td>${a}</td><th>${n}</th><td>${b}</td></tr>`).join("");
    open(`<header class="score"><span>${d.badges[0]}${d.names[0]}</span><b>${d.score[0]} - ${d.score[1]}</b><span>${d.names[1]}${d.badges[1]}</span></header>
      <p>${d.competition}</p>
      <div class="report"><ul>${events(0)}</ul><table>${rows}</table><ul>${events(1)}</ul></div>
      <p>Player of the match: <b>${d.star}</b></p>`, "Continue", done);
  }

  function champions(title, team, kit, done) {
    open(`<canvas id="party" width="780" height="300"></canvas><h3>${team} - ${title} WINNERS</h3>`, "Tap to skip", done);
    const g = $("party").getContext("2d");
    const dot = (x,y,r,c) => { g.fillStyle = c; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); };
    (function frame(t) {
      g.fillStyle = "#07080f"; g.fillRect(0,0,780,300);
      for (let i = 0; i < 600; i++) dot((i*97)%780, 150+(i*31)%90, 3, ["#f2b705","#c8372d","#ddd","#2f7fd1"][i%4]);
      g.fillStyle = "#1f7a45"; g.fillRect(0,240,780,60);
      g.strokeStyle = "#f2b705"; g.lineWidth = 36; g.beginPath(); g.arc(390,300,250,3.45,5.97); g.stroke();
      g.fillStyle = "#14100a"; g.font = "900 26px Impact, sans-serif"; g.textAlign = "center";
      [..."CHAMPIONS"].forEach((c,i) => { const a = -2.2+i*.165; g.save(); g.translate(390+Math.cos(a)*243, 300+Math.sin(a)*243); g.rotate(a+1.571); g.fillText(c,0,0); g.restore(); });
      for (let i = 0; i < 9; i++) {
        const x = 230+i*40, y = 262-Math.abs(Math.sin(t/220+i))*12, captain = i === 4;
        g.strokeStyle = captain ? "#1fb6c9" : kit; g.lineCap = "round";
        g.lineWidth = 16; g.beginPath(); g.moveTo(x,y-40); g.lineTo(x,y-18); g.stroke();
        g.lineWidth = 6; g.beginPath(); g.moveTo(x-7,y-42); g.lineTo(x-(captain ? 6 : 17),y-68); g.moveTo(x+7,y-42); g.lineTo(x+(captain ? 6 : 17),y-68); g.stroke();
        g.strokeStyle = "#222"; g.beginPath(); g.moveTo(x-4,y-14); g.lineTo(x-6,y+8); g.moveTo(x+4,y-14); g.lineTo(x+6,y+8); g.stroke();
        dot(x,y-55,8,"#6b3f24");
        if (captain) { g.fillStyle = "#ffd54a"; g.beginPath(); g.moveTo(x-14,y-96); g.lineTo(x+14,y-96); g.lineTo(x+5,y-76); g.lineTo(x-5,y-76); g.fill(); g.fillRect(x-3,y-76,6,7); g.fillRect(x-9,y-70,18,4); }
      }
      for (let i = 0; i < 160; i++) { g.fillStyle = ["#f2b705","#fff","#ff4a3d","#4ee07a"][i%4]; g.fillRect((i*137+Math.sin(t/300+i)*20)%780, (i*59+t*.09)%300, 4, 7); }
      raf = requestAnimationFrame(frame);
    })(0);
  }
  return {lineups, sub, fullTime, champions};
})();
