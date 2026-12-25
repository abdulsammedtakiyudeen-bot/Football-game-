// Commentary: the phone's own voice, plus a caption for phones without one
const Talk = (() => {
  let text = "", until = 0;
  const pick = list => list[Math.floor(Math.random()*list.length)];
  const LINES = {
    kickoff:["And we are under way!","The referee blows, here we go."],
    shot:["He shoots!","What a strike!","Have a go!"],
    goal:["Goal! {n} has scored!","It's in! Brilliant from {n}!","{n} finds the net! What a goal!"],
    corner:["Corner kick.","A chance from the corner."],
    foul:["Oh, that is a bad tackle! Penalty!"],
    tackle:["Great tackle!","He wins it cleanly.","Down he goes!"],
    save:["What a save!","The keeper says no!"],
    half:["That is half time."],
    end:["That's full time."]
  };
  function say(kind, name = "") {
    if (!SETTINGS.talk) return;
    const important = kind === "goal" || kind === "foul" || kind === "end";
    if (!important && performance.now() < until) return;
    text = pick(LINES[kind]).replace("{n}", name || "the striker"); until = performance.now()+2800;
    try {
      if (!SETTINGS.sound) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = "en-GB"; u.rate = 1.1; u.pitch = kind === "goal" ? 1.3 : 1;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  return {say, caption: () => performance.now() < until ? text : "", stop() { until = 0; try { speechSynthesis.cancel(); } catch (e) {} }};
})();
