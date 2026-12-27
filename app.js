
const STORAGE_KEY = "tribalVoteGame_v1";
const BUILD_VERSION = "v5.4";
const TRIBE_IMBALANCE_LIMIT = 3;

let state = loadState() || {
  version: 1,
  game: null,
  screen: "setup",
  current: null
};

const app = document.getElementById("app");
let ballotSelections = [];

function uid(prefix="id"){ return prefix + "_" + Math.random().toString(36).slice(2,10); }
function shuffled(ids){
  const out=[...ids];
  for(let i=out.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
function saveState(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); if(typeof queuePublicUpdate==="function")queuePublicUpdate(); }
function loadState(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); }
  catch { return null; }
}
function esc(s=""){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m])); }
function activePlayers(){ return state.game.players.filter(p => p.status === "ACTIVE" || p.status === "FINALIST"); }
function jurors(){ return state.game.players.filter(p => p.status === "ELIMINATED").sort((a,b)=>(a.elimOrder||0)-(b.elimOrder||0)); }
function finalists(){ return state.game.players.filter(p => p.status === "FINALIST"); }
function player(id){ return state.game.players.find(p => p.id === id); }
function tribe(id){ return state.game.tribes.find(t => t.id === id) || (state.game.retiredTribes||[]).find(t=>t.id===id); }
function byName(a,b){ return a.name.localeCompare(b.name); }
function currentTargets(){
  if (!state.current) return [];
  return state.current.targetIds.map(player).filter(Boolean);
}
function ensureFlow(){
  if(!state.game.flow){
    state.game.flow={stage:1,puzzlePenaltyTribeIds:[],journeyIdolEarners:[],journey:null,pingPongWinnerId:null,houseCompetitorIds:[]};
  }
  return state.game.flow;
}
const FLOW_STAGES = {
  1:{name:"The Chosen",type:"Journey"},
  2:{name:"The Puzzle Challenge",type:"Tribe Challenge"},
  3:{name:"Every Drop Counts",type:"Tribe Challenge"},
  4:{name:"The Merge",type:"Game Transition"},
  5:{name:"Trust Box Challenge",type:"Elimination Challenge"},
  6:{name:"Ping Pong Pedestal",type:"Individual Immunity"},
  7:{name:"House of Cards",type:"Final Elimination Challenge"},
  8:{name:"Jury",type:"Final Tribal Council"}
};
function flowStage(){ return ensureFlow().stage||1; }
function flowInfo(){ return FLOW_STAGES[flowStage()]||FLOW_STAGES[8]; }
function flowActive(){ return state.game.players.filter(p=>p.status==="ACTIVE"||p.status==="FINALIST"); }
function tribeActivePlayers(tid){ return state.game.players.filter(p=>p.status==="ACTIVE" && p.tribeId===tid); }
function plannedPremergeEliminations(stage){
  const active=state.game.players.filter(p=>p.status==="ACTIVE").length;
  const needed=Math.max(0,active-10);
  if(stage===2){
    // Split the remaining pre-merge eliminations as evenly as possible,
    // putting the extra elimination at Puzzle when the number is odd.
    // This supports the planned 14-18 player starting range.
    return Math.max(0,Math.min(3,Math.ceil(needed/2)));
  }
  if(stage===3){
    // Recalculate from the live roster after Puzzle.
    return Math.max(0,Math.min(3,needed));
  }
  return 1;
}
function eliminationLabel(n){
  if(n===3) return "Triple elimination";
  if(n===2) return "Double elimination";
  if(n===1) return "Single elimination";
  return "No elimination";
}
function humanList(items){
  const a=(items||[]).filter(Boolean);
  if(a.length<=1) return a[0]||"";
  if(a.length===2) return `${a[0]} and ${a[1]}`;
  return `${a.slice(0,-1).join(", ")}, and ${a[a.length-1]}`;
}
function header(sub=""){
  const mainButton = state.game && state.screen!=="dashboard"
    ? `<div class="main-screen-bar"><button class="btn ghost" onclick="requestMainScreen()">← Main Screen</button></div>`
    : "";
  return `${mainButton}${state.game?.winnerId&&state.screen!=="review"?`<button class="btn primary" onclick="openReview()">Open Post-Game Review</button>`:""}<div class="brand"><div class="flame">🔥</div><h1>Tribal Vote</h1><p>${esc(sub || "Offline Survivor-style party voting")}</p></div>`;
}
function topbar(title){
  return `<div class="topbar"><div><div class="kicker">${esc(title)}</div></div></div>`;
}
function render(){
  if (!state.game) return renderSetup();
  if (oldGuidedGame()) return renderOldGuidedGame();
  if (state.screen === "review") return renderReview();
  if (state.screen === "minorityPick") return renderMinorityPick();
  if (state.screen === "dashboard") return renderDashboard();
  if (state.screen === "councilSetup") return renderCouncilSetup();
  if (state.screen === "councilConfirm") return renderCouncilConfirm();
  if (state.screen === "managePlayers") return renderManagePlayers();
  if (state.screen === "tribalRoundSetup") return renderTribalRoundSetup();
  if (state.screen === "tribeTransition") return renderTribeTransition();
  if (state.screen === "vote") return renderVote();
  if (state.screen === "hostLock") return renderHostLock();
  if (state.screen === "idolPlay") return renderIdolPlay();
  if (state.screen === "reveal") return renderReveal();
  if (state.screen === "history") return renderHistory();
  if (state.screen === "manualElim") return renderManualElim();
  if (state.screen === "rocks") return renderRocks();
  if (state.screen === "flow") return renderGameFlow();
  return renderDashboard();
}

function renderSetup(){
  const oldCount = Number(document.querySelector("#tribeCount")?.value || 3);
  app.innerHTML = header() + `
    <div class="card">
      <div class="kicker">New Game</div>
      <h2>Create your Survivor party</h2>
      <label>Game name</label>
      <input id="gameName" value="Survivor: Backyard" />
      <div class="row">
        <div>
          <label>Number of starting tribes</label>
          <select id="tribeCount" onchange="renderTribeInputs()">
            ${[1,2,3,4].map(n=>`<option ${n===oldCount?"selected":""}>${n}</option>`).join("")}
          </select>
        </div>
        <div>
          <label>4-digit host PIN</label>
          <input id="hostPin" inputmode="numeric" maxlength="4" placeholder="e.g. 2468" />
        </div>
      </div>
      <div id="tribeInputs"></div>
      <div class="notice">Enter one player name per line. Player names must be unique.</div>
      <button class="btn primary large" onclick="createGame()">Create Game</button>
    </div>
    <footer>Private ballots stay on this device; TV receives public updates. • Build ${BUILD_VERSION}</footer>`;
  renderTribeInputs();
}
function renderTribeInputs(){
  const count = Number(document.getElementById("tribeCount")?.value || 2);
  const box = document.getElementById("tribeInputs");
  if (!box) return;
  let html = "";
  for(let i=0;i<count;i++){
    html += `<div class="setup-tribe">
      <h3>Tribe ${i+1}</h3>
      <label>Tribe name</label>
      <input id="tribeName_${i}" value="${i===0?"Koru":i===1?"Tiki":"Tribe "+(i+1)}" />
      <label>Players</label>
      <textarea id="tribePlayers_${i}" placeholder="Alex&#10;Sarah&#10;Michael&#10;Emily"></textarea>
    </div>`;
  }
  box.innerHTML = html;
}
function createGame(){
  const name = document.getElementById("gameName").value.trim() || "Survivor Party";
  const pin = document.getElementById("hostPin").value.trim();
  if(!/^\d{4}$/.test(pin)) return alert("Please choose a 4-digit host PIN.");
  const count = Number(document.getElementById("tribeCount").value);
  const tribes = [], players = [], names = [];
  for(let i=0;i<count;i++){
    const tname = document.getElementById(`tribeName_${i}`).value.trim() || `Tribe ${i+1}`;
    const tid = uid("tribe");
    tribes.push({id:tid,name:tname});
    const plist = document.getElementById(`tribePlayers_${i}`).value.split(/\n|,/).map(x=>x.trim()).filter(Boolean);
    if(plist.length < 1) return alert(`Please add at least one player to ${tname}.`);
    for(const pname of plist){
      names.push(pname.toLowerCase());
      players.push({id:uid("p"),name:pname,tribeId:tid,status:"ACTIVE",elimOrder:null});
    }
  }
  if(new Set(names).size !== names.length) return alert("Each player needs a unique name.");
  if(players.length < 4) return alert("Please add at least four players.");
  state.game = {name,hostPin:pin,phase:"PREMERGE",tribes,players,mergedTribeName:"Merged Tribe",councils:[],startingPlayerCount:players.length,startingTribeCount:count,tribalRound:null,tribeChanges:[],flow:{stage:1,puzzlePenaltyTribeIds:[],journeyIdolEarners:[],journey:null,pingPongWinnerId:null,houseCompetitorIds:[]},createdAt:Date.now()};
  if(currentPartyPlan()) state.game.modernFlow=createModernFlow();
  state.current = null;
  state.screen = "dashboard";
  saveState(); render();
}

// Round-aware tribe balancing for the current party format.
// Active players are reallocated; player IDs, prior ballots and eliminations never change.
function currentPartyPlan(g=state.game){
  if(!g) return null;
  const start=g.startingPlayerCount ?? g.players.length;
  const tribesAtStart=g.startingTribeCount ?? (g.tribes.length+(g.retiredTribes||[]).length);
  if(tribesAtStart!==3 || !Number.isInteger(start) || start<14 || start>23) return null;
  const revised=g.modernFlow?.scheduleVersion>=53;
  const consolidateAt=start===14?12:start===15||start===23||(start===16&&revised)?13:14;
  return {start,consolidateAt,mergeAt:11};
}
function activeTribeSizes(g=state.game){
  return g.tribes.map(t=>({id:t.id,name:t.name,count:g.players.filter(p=>p.status==="ACTIVE" && p.tribeId===t.id).length}));
}
function tribeTransitionStatus(g=state.game){
  if(!g || g.phase!=="PREMERGE" || state.current || g.tribalRound || g.tribes.length<2) return null;
  const sizes=activeTribeSizes(g), active=sizes.reduce((sum,t)=>sum+t.count,0);
  const plan=currentPartyPlan(g);
  if(plan && active<=plan.mergeAt) return "merge";
  if(plan && g.tribes.length>2 && active<=plan.consolidateAt) return "consolidate";
  const gap=Math.max(...sizes.map(t=>t.count))-Math.min(...sizes.map(t=>t.count));
  if(plan && g.modernFlow && g.modernFlow.stage===7 && active===12 && sizes.length===2 && gap>0)return "reshuffle";
  return gap>=TRIBE_IMBALANCE_LIMIT && active>=g.tribes.length ? "reshuffle" : null;
}
function renderTribalRoundStatus(round,transition){
  const g=state.game;
  if(g.phase!=="PREMERGE" || g.tribes.length<2) return "";
  const sizes=activeTribeSizes(g);
  const summary=sizes.map(t=>esc(t.name)+": "+t.count).join(" • ");
  if(round){
    const n=round.completedTribeIds.length;
    return `<div class="notice"><strong>Tribal round in progress</strong><br>${n} of ${round.expectedCouncils} separate Tribal Councils completed.
      <div class="small">The imbalance check runs only after the final council. ${summary}</div>
      ${!state.current&&!g.modernFlow?`<button class="btn ghost" style="margin-top:10px" onclick="endTrackedRound()">${n?"End round early (host recovery)":"Cancel round setup"}</button>`:""}</div>`;
  }
  if(transition==="merge"){
    return `<div class="notice"><strong>It's time to merge!</strong><br>${summary}<br><button class="btn primary" style="margin-top:10px" onclick="mergeTribes()">Merge Tribes</button></div>`;
  }
  if(transition==="consolidate"){
    return `<div class="notice warning"><strong>Scheduled tribe swap</strong><br>${summary}<br>Consolidate into two new tribes before the next challenge. This takes precedence over reshuffling.
      <br><button class="btn primary" style="margin-top:10px" onclick="openTribeTransition('consolidate')">Consolidate to Two Tribes</button></div>`;
  }
  if(transition==="reshuffle"){
    return `<div class="notice warning"><strong>Tribe reshuffle required</strong><br>${summary}<br>${g.modernFlow?.stage===7?"Tribal Shuffle needs exactly six players per tribe.":"The largest tribe has at least three more active players than the smallest."}
      <br><button class="btn primary" style="margin-top:10px" onclick="openTribeTransition('reshuffle')">Reshuffle Tribes</button></div>`;
  }
  return `<div class="small" style="margin-top:12px">Tribes: ${summary}. A difference of three or more triggers a reshuffle after all councils in a challenge round.</div>`;
}
function renderTribalRoundSetup(){
  const g=state.game;
  if(g.phase!=="PREMERGE" || state.current || tribeTransitionStatus()){state.screen="dashboard";saveState();return render();}
  const max=Math.max(1,g.tribes.length-1);
  app.innerHTML=header(g.name)+topbar("Tribal Challenge Round")+`<div class="card">
    <h2>How many losing tribes attend Tribal Council?</h2>
    <p class="small">Each losing tribe holds its own council. Choose the number of councils before the first vote so tribes cannot be reshuffled midway through the round.</p>
    <div class="actions">${Array.from({length:max},(_,i)=>i+1).map(n=>`<button class="btn primary large" onclick="beginTrackedRound(${n})">${n} losing tribe${n===1?"":"s"} — ${n} separate council${n===1?"":"s"}</button>`).join("")}</div>
    <div class="actions"><button class="btn ghost" onclick="requestMainScreen()">Cancel</button></div>
  </div>`;
}
function beginTrackedRound(n){
  const g=state.game;
  if(g.phase!=="PREMERGE" || state.current || g.tribalRound || tribeTransitionStatus() || !Number.isInteger(n) || n<1 || n>=g.tribes.length) return;
  g.tribalRound={expectedCouncils:n,completedTribeIds:[],startedAt:Date.now()};
  createCouncilSetup();
}
function endTrackedRound(){
  const g=state.game, round=g.tribalRound;
  if(state.current || !round || g.modernFlow) return;
  if(round.completedTribeIds.length){
    if(prompt("Enter the host PIN to finish this round early:")!==g.hostPin) return;
    if(!confirm("End this round without completing the remaining council(s)? This is for host recovery only.")) return;
  }
  g.tribalRound=null; saveState();render();
}
function openTribeTransition(kind){
  const g=state.game, required=tribeTransitionStatus();
  if(!g || g.phase!=="PREMERGE" || g.tribalRound || state.current) return;
  if(kind==="reshuffle" && required!=="reshuffle")return;
  if(kind==="consolidate" && (g.tribes.length<=2 || (required && required!=="consolidate") || (g.modernFlow&&required!=="consolidate")))return;
  if(!["reshuffle","consolidate"].includes(kind))return;
  const pin=prompt("Enter the host PIN to change tribes:");
  if(pin===null) return;
  if(pin!==g.hostPin) return alert("Incorrect host PIN.");
  state.transitionKind=kind;
  state.screen="tribeTransition";saveState();render();
}
function renderTribeTransition(){
  const g=state.game, kind=state.transitionKind;
  if(!g || g.phase!=="PREMERGE" || g.tribalRound || state.current || !["reshuffle","consolidate"].includes(kind)){
    state.screen="dashboard";delete state.transitionKind;saveState();return render();
  }
  const sizes=activeTribeSizes(g), active=sizes.reduce((sum,t)=>sum+t.count,0);
  const count=kind==="consolidate"?2:g.tribes.length;
  const balanced=Array.from({length:count},(_,i)=>Math.floor(active/count)+(i<active%count?1:0));
  app.innerHTML=header(g.name)+topbar(kind==="consolidate"?"Tribe Swap":"Tribe Reshuffle")+`<div class="card">
    <h2>${kind==="consolidate"?"Two new tribes":"Redistribute the tribes"}</h2>
    <div class="statgrid"><div class="stat"><span class="small">Current tribe sizes</span><strong>${sizes.map(t=>t.count).join(" / ")}</strong></div>
    <div class="stat"><span class="small">New tribe sizes</span><strong>${balanced.join(" / ")}</strong></div></div>
    <p>All ${active} active players will be randomly reassigned. New tribes differ in size by at most one. Eliminated players and completed voting history are unchanged.</p>
    ${kind==="consolidate"?`<p class="small">The two continuing tribe names are ${esc(g.tribes[0].name)} and ${esc(g.tribes[1].name)}. Every active player is included in the random draw.</p>`:""}
    <button class="btn primary large" onclick="applyTribeTransition()">Confirm &amp; Randomly Assign Tribes</button>
    <button class="btn ghost" onclick="requestMainScreen()">Back</button>
  </div>`;
}
function snapshotTribes(g){
  return g.tribes.map(t=>({id:t.id,name:t.name,playerIds:g.players.filter(p=>p.status==="ACTIVE"&&p.tribeId===t.id).map(p=>p.id)}));
}
function applyTribeTransition(){
  const g=state.game, kind=state.transitionKind, required=tribeTransitionStatus();
  if(!g || g.phase!=="PREMERGE" || state.current || g.tribalRound || state.screen!=="tribeTransition") return;
  if(kind==="reshuffle" && required!=="reshuffle")return;
  if(kind==="consolidate" && (g.tribes.length<=2 || (required && required!=="consolidate") || (g.modernFlow&&required!=="consolidate")))return;
  if(!["reshuffle","consolidate"].includes(kind))return;
  const active=g.players.filter(p=>p.status==="ACTIVE");
  const count=kind==="consolidate"?2:g.tribes.length;
  if(active.length<count) return alert("Not enough active players to form these tribes.");
  g.startingPlayerCount ??= g.players.length;
  g.startingTribeCount ??= g.tribes.length+(g.retiredTribes||[]).length;
  const before=snapshotTribes(g);
  if(kind==="consolidate"){
    g.retiredTribes=[...(g.retiredTribes||[]),...g.tribes.slice(2)];
    g.tribes=g.tribes.slice(0,2);
  }
  const draw=shuffled(active);
  draw.forEach((p,i)=>p.tribeId=g.tribes[i%count].id);
  const after=snapshotTribes(g);
  (g.tribeChanges||=[]).push({kind,before,after,at:Date.now()});
  delete state.transitionKind;
  state.screen=g.modernFlow?"flow":"dashboard";saveState();render();
}

function renderDashboard(){
  const g = state.game;
  const active = activePlayers();
  const out = jurors();
  const totalPlayers = g.players.length;
  const phaseLabel = g.phase === "PREMERGE" ? "Pre-Merge" : g.phase === "MERGED" ? "Merged" : "Final Three";
  const flow=ensureFlow(), flowMeta=flowInfo();
  const tribalRound=g.tribalRound;
  const transition=tribeTransitionStatus();
  let roster = "";
  if(g.phase === "PREMERGE"){
    roster = `<div class="tribes">${g.tribes.map(t=>{
      const ps = active.filter(p=>p.status==="ACTIVE" && p.tribeId===t.id).sort(byName);
      return `<div class="card"><div class="kicker">Tribe</div><h3>${esc(t.name)} <span class="badge">${ps.length}</span></h3>${ps.length?ps.map(p=>`<div class="player"><span>${esc(p.name)}</span><span class="badge">ACTIVE</span></div>`).join(""):`<div class="small">No active players.</div>`}</div>`;
    }).join("")}</div>`;
  } else {
    roster = `<div class="card"><div class="kicker">${g.phase==="FINAL"?"Finalists":"Merged Tribe"}</div><h3>${esc(g.phase==="FINAL"?"Final Three":g.mergedTribeName)}</h3>
      ${active.sort(byName).map(p=>`<div class="player"><span>${esc(p.name)}</span><span class="badge">${p.status}</span></div>`).join("")}</div>`;
  }
  app.innerHTML = header(g.name) + `
    <div class="card">
      <div class="statgrid">
        <div class="stat"><span class="small">Phase</span><strong>${phaseLabel}</strong></div>
        <div class="stat"><span class="small">Players Left</span><strong>${active.length} of ${totalPlayers}</strong></div>
        <div class="stat"><span class="small">Jury / eliminated</span><strong>${out.length}</strong></div>
        <div class="stat"><span class="small">Tribal Councils</span><strong>${g.councils.filter(c=>c.mode==="elimination").length}</strong></div>
      </div>
      ${renderTribalRoundStatus(tribalRound,transition)}
      ${g.modernFlow? `<div class="notice"><strong>Current challenge:</strong> ${esc(modernGame().name)}<br><span class="small">Guided 14–23 player show run</span></div>` : currentPartyPlan(g) ? (canEnableModern(g)?`<div class="notice"><strong>Your attendance-based show run is ready.</strong><br><button class="btn primary" onclick="enableModernFlow()">Enable Guided Show Run</button></div>`:`<div class="small">This existing game has manual results already. The manual council controls remain available; the guided show run can be enabled on a fresh game.</div>`) :
      `<div class="notice"><strong>Legacy guided stage:</strong> ${flowStage()}. ${esc(flowMeta.name)} <span class="small">(${esc(flowMeta.type)})</span><br><button class="btn secondary" style="margin-top:10px" ${tribalRound||transition?"disabled":""} onclick="openGameFlow()">Open Legacy Game Flow</button></div>` }
      <div class="actions">
        ${state.current
          ? `<button class="btn primary" onclick="resumeCurrentCouncil()">↩ Resume Current Council</button>
             <button class="btn danger" onclick="emergencyClearCurrentCouncil()">Emergency Clear Current Council</button>`
          : g.winnerId
            ? `<button class="btn primary" onclick="showHistory()">🏆 View Winner & Final Results</button>`
            : g.modernFlow
              ? `<button class="btn primary" onclick="openModernFlow()">${g.modernFlow.stage===0?"Start Guided Show Run":"Continue Guided Show Run"}</button>`
            : g.phase==="FINAL"
              ? `<button class="btn primary" onclick="beginFinalCouncil()">🏆 Begin Final Tribal Council</button>`
              : `<button class="btn primary" ${transition?"disabled":""} onclick="startCouncilSetup()">🔥 ${tribalRound?"Next Tribal Council":"Start Tribal Council"}</button>`}
        ${g.phase==="PREMERGE" && !state.current && !tribalRound && !transition && !g.modernFlow ? `
          ${g.tribes.length>2?`<button class="btn secondary" onclick="openTribeTransition('consolidate')">Consolidate to Two Tribes</button>`:""}
          <button class="btn secondary" onclick="mergeTribes()">Merge Tribes</button>` : ""}
        ${!state.current && !g.winnerId && !tribalRound && (!g.modernFlow || g.modernFlow.stage===0) ? `<button class="btn secondary" onclick="openManagePlayers()">Manage Players</button>` : ""}
        ${!state.current && !g.winnerId && !tribalRound && !transition && g.phase!=="FINAL" && !g.modernFlow ? `<button class="btn secondary" onclick="beginManualElimination()">Manually Eliminate Player</button>` : ""}
        <button class="btn ghost" onclick="showHistory()">Game History</button>
        <button class="btn ghost" onclick="backupGame()">Backup Game</button>
        <label class="btn ghost" style="display:inline-flex;align-items:center;justify-content:center">Restore Game<input id="restoreFile" type="file" accept=".json,application/json" onchange="restoreGame(event)" style="display:none"></label>
      </div>
    </div>
    ${roster}
    <div class="card">
      <div class="kicker">Elimination Order</div>
      <h3>Jury</h3>
      ${out.length ? out.map(p=>`<div class="player"><span>${p.elimOrder}. ${esc(p.name)}</span><span class="badge out">JUROR</span></div>`).join("") : `<div class="small">No one has been eliminated yet.</div>`}
    </div>
    <div class="card">
      <div class="actions">
        <button class="btn danger" onclick="resetGame()">Start Over / Delete Game</button>
      </div>
    </div>
    <footer>Vote history uses anonymous totals; private award counters update automatically. • Build ${BUILD_VERSION}</footer>`;
}

function startCouncilSetup(){
  if(state.game.phase==="FINAL" || state.current) return;
  if(modernFlow()) return openModernFlow();
  if(tribeTransitionStatus()) return alert("Complete the required tribe transition first.");
  if(state.game.phase==="PREMERGE" && state.game.tribes.length>1 && !state.game.tribalRound){
    state.screen="tribalRoundSetup"; saveState(); render(); return;
  }
  createCouncilSetup();
}
function createCouncilSetup(){
  state.current = {mode:"elimination", eliminationCount:1, tribeId:null, tribeName:null, voterIds:[], targetIds:[], immunityIds:[], idolImmunityIds:[], votes:{}, voterIndex:0, justRecorded:false, stage:"setup", revealOrder:[], revealIndex:0, revealCounts:{}, announced:false, startedAt:Date.now()};
  state.screen = "councilSetup";
  saveState(); render();
}
function renderCouncilSetup(){
  const g=state.game, c=state.current;
  const guided=Number.isInteger(c.modernStage);
  let tribeSelect="";
  if(g.phase==="PREMERGE"){
    const opts=g.tribes.filter(t=>!g.tribalRound?.completedTribeIds.includes(t.id)).map(t=>`<option value="${t.id}" ${c.tribeId===t.id?"selected":""}>${esc(t.name)}</option>`).join("");
    tribeSelect=guided?`<div class="notice"><strong>Attending tribe:</strong> ${esc(c.tribeName)} (locked from challenge results)</div>`:`<label>Which tribe is going to Tribal Council?</label>
      <select id="councilTribe" onchange="setCouncilTribe(this.value)"><option value="">Choose tribe...</option>${opts}</select>`;
  } else {
    if(!c.tribeId){
      c.tribeId="MERGED"; c.tribeName=g.mergedTribeName;
      c.voterIds=activePlayers().filter(p=>p.status==="ACTIVE").map(p=>p.id);
      c.targetIds=[...c.voterIds]; saveState();
    }
  }
  const attendees=c.targetIds.map(player).filter(Boolean);
  const immunities=attendees.length?`<div class="checklist">${attendees.map(p=>`<label class="check"><input type="checkbox" value="${p.id}" ${c.immunityIds.includes(p.id)?"checked":""} ${guided?"disabled":""} onchange="toggleImmunity('${p.id}',this.checked)"> <span>${esc(p.name)}</span></label>`).join("")}</div>`:`<div class="small">Choose a tribe first.</div>`;
  const totalActive=state.game.players.filter(p=>p.status==="ACTIVE").length;
  const separateTribalCouncils=(g.tribalRound?.expectedCouncils||0)>1 || !!(g.tribalRound && currentPartyPlan(g));
  const canDouble=!guided&&!separateTribalCouncils && attendees.length>=3 && totalActive>=5;
  const canTriple=!guided&&!separateTribalCouncils && attendees.length>=4 && totalActive>=6;
  app.innerHTML = header(g.name)+topbar("Tribal Council Setup")+`
    <div class="card">
      ${g.tribalRound?`<div class="notice">Council ${g.tribalRound.completedTribeIds.length+1} of ${g.tribalRound.expectedCouncils} this round. ${separateTribalCouncils?"Each losing tribe votes out one player.":""}</div>`:""}
      ${tribeSelect}
      <label>How many people are being voted out?</label>
      <select id="elimCount" onchange="setEliminationCount(Number(this.value))">
        <option value="1" ${(c.eliminationCount||1)===1?"selected":""}>1 person</option>
        <option value="2" ${(c.eliminationCount||1)===2?"selected":""} ${canDouble?"":"disabled"}>2 people</option>
        <option value="3" ${(c.eliminationCount||1)===3?"selected":""} ${canTriple?"":"disabled"}>3 people</option>
      </select>
      <div class="small" style="margin-top:6px">In a multi-elimination Tribal Council, every voter selects that many different names. Any elimination spot already settled is locked in; only unresolved spot(s) go to a revote. If the revote is still tied, the tied and immune players are safe from rocks; the host records the physical draw result.</div>
      <label>Does anyone have immunity?</label>
      <div class="small" style="margin-bottom:8px">${guided?"Individual immunity is locked from the challenge result.":"Leave everyone unchecked for no immunity."} Players with individual immunity cannot receive votes. Hidden idol protection is applied after ballots are cast.</div>
      ${immunities}
      <div class="sep"></div>
      <div class="kicker">Automatic voter order</div>
      <div class="small">${attendees.length?attendees.map((p,i)=>`${i+1}. ${esc(p.name)}`).join(" &nbsp; • &nbsp; "):"Choose a tribe first."}</div>
      <div class="actions">
        <button class="btn ghost" onclick="cancelCouncilSetup()">Cancel Tribal Council</button>
        <button class="btn primary large" ${attendees.length<2?"disabled":""} onclick="beginVoting()">Begin Voting</button>
      </div>
    </div>`;
}
function cancelCouncilSetup(){
  const c=state.current;
  if(!c || c.stage!=="setup") return requestMainScreen();
  state.current=null;
  state.screen=c.modernStage!==undefined?"flow":"dashboard";
  saveState(); render();
}
function setCouncilTribe(id){
  if(Number.isInteger(state.current?.modernStage))return;
  const t=state.game.tribes.find(t=>t.id===id); if(!t || state.game.tribalRound?.completedTribeIds.includes(id)) return;
  const ps=state.game.players.filter(p=>p.status==="ACTIVE" && p.tribeId===id);
  state.current.tribeId=id; state.current.tribeName=t.name;
  state.current.voterIds=ps.map(p=>p.id);
  state.current.targetIds=ps.map(p=>p.id);
  state.current.immunityIds=[];
  saveState(); render();
}
function toggleImmunity(id, checked){
  if(Number.isInteger(state.current?.modernStage))return;
  const arr=state.current.immunityIds;
  if(checked && !arr.includes(id)) arr.push(id);
  if(!checked) state.current.immunityIds=arr.filter(x=>x!==id);
  saveState();
}
function setEliminationCount(n){
  state.current.eliminationCount = (Number.isInteger(state.current?.modernStage) || (state.game.tribalRound?.expectedCouncils||0)>1 || (state.game.tribalRound && currentPartyPlan())) ? 1 : ([1,2,3].includes(n) ? n : 1);
  saveState(); render();
}
function validateCouncilForVoting(){
  const c=state.current;
  if(!c || c.voterIds.length<2) return "At least two voters are required.";
  const eliminationCount=c.eliminationCount||1;
  if(Number.isInteger(c.modernStage)){
    const f=modernFlow(),p=f?.pending,expected=p?.immuneId?[p.immuneId]:[];
    if(!p||f.stage!==c.modernStage||p.tribeIds[p.completed.length]!==c.tribeId||eliminationCount!==1||JSON.stringify(c.immunityIds)!==JSON.stringify(expected))return "Guided council does not match the locked challenge result.";
  }
  if(state.game.tribalRound?.completedTribeIds.includes(c.tribeId)) return "That tribe has already attended its Tribal Council this round.";
  if(((state.game.tribalRound?.expectedCouncils||0)>1 || (state.game.tribalRound && currentPartyPlan())) && eliminationCount!==1) return "Each losing tribe eliminates one player in a multi-council round.";
  const eligibleCount=c.targetIds.length-c.immunityIds.length;
  if(c.mode==="elimination" && eligibleCount<=eliminationCount){
    return `There must be at least ${eliminationCount+1} non-immune players for this Tribal Council.`;
  }
  const totalActive=state.game.players.filter(p=>p.status==="ACTIVE").length;
  if(c.mode==="elimination" && totalActive-eliminationCount<3){
    return "That elimination would skip past the Final Three. Reduce the number of eliminations for this Tribal Council.";
  }
  return null;
}
function beginVoting(){
  const error=validateCouncilForVoting();
  if(error) return alert(error);
  state.current.stage="confirm";
  state.screen="councilConfirm";
  saveState(); render();
}
function renderCouncilConfirm(){
  const c=state.current, g=state.game;
  if(!c) return requestMainScreen();
  const voters=c.voterIds.map(player).filter(Boolean);
  const immune=c.immunityIds.map(player).filter(Boolean);
  const elimCount=c.eliminationCount||1;
  app.innerHTML=header(g.name)+topbar("Confirm Tribal Council")+`
    <div class="card">
      <div class="kicker">Final Check</div>
      <h2>Ready to begin Tribal Council?</h2>
      <div class="statgrid">
        <div class="stat"><span class="small">Tribe</span><strong>${esc(c.tribeName||"Merged Tribe")}</strong></div>
        <div class="stat"><span class="small">Voters</span><strong>${voters.length}</strong></div>
        <div class="stat"><span class="small">Elimination</span><strong>${elimCount===3?"Triple":elimCount===2?"Double":"Single"}</strong></div>
        <div class="stat"><span class="small">Immunity</span><strong>${immune.length?immune.map(p=>esc(p.name)).join(", "):"None"}</strong></div>
      </div>
      <div class="notice warning"><strong>Once voting begins, this Tribal Council is committed and cannot be normally cancelled.</strong></div>
      <div class="small"><strong>Voting order:</strong> ${voters.map((p,i)=>`${i+1}. ${esc(p.name)}`).join(" • ")}</div>
      <div class="actions">
        <button class="btn ghost" onclick="backToCouncilSetup()">Go Back</button>
        <button class="btn ghost" onclick="cancelCouncilSetup()">Cancel Tribal Council</button>
        <button class="btn primary large" onclick="confirmBeginVoting()">Begin Voting</button>
      </div>
    </div>`;
}
function backToCouncilSetup(){
  if(!state.current) return requestMainScreen();
  state.current.stage="setup";
  state.screen="councilSetup";
  saveState(); render();
}
function confirmBeginVoting(){
  const error=validateCouncilForVoting();
  if(error) return alert(error);
  const c=state.current;
  c.voteRound="INITIAL";
  c.revote=null;c.submittedIds=[];c.skippedIds=[];c.ballots={};c.ballotTrackingComplete=true;
  c.stage="voting"; c.voterIndex=0; c.votes={}; c.justRecorded=false; c.ballotOpen=false; c.ballotOrder=[];
  ballotSelections=[];
  state.screen="vote"; saveState(); render();
}
function isRevote(c){ return c && c.voteRound==="REVOTE"; }
function ballotRound(c){return isRevote(c)?c.revote:c;}
function originalRoundVoters(c){return ballotRound(c).voterIds||[];}
function roundVoterIds(c){const r=ballotRound(c);return originalRoundVoters(c).filter(id=>!(r.skippedIds||[]).includes(id));}
function submittedVoterIds(c){const r=ballotRound(c);return r.submittedIds||roundVoterIds(c).slice(0,Math.max(0,Number(c.voterIndex)||0));}
function nextRoundVoter(c){return roundVoterIds(c).find(id=>!submittedVoterIds(c).includes(id));}
function votingProgress(c){return {cast:submittedVoterIds(c).length,total:roundVoterIds(c).length};}
function initBallotTracking(c){const r=ballotRound(c);if(!r.submittedIds){r.submittedIds=[...submittedVoterIds(c)];r.ballots={};r.ballotTrackingComplete=r.submittedIds.length===0;}r.skippedIds||=[];}
function skipVoter(){
 const c=state.current;if(!c||c.stage!=="voting")return;
 const id=nextRoundVoter(c);if(!id)return;
 if(prompt("Host PIN to skip voter:")!==state.game.hostPin)return alert("Incorrect host PIN.");
 if(roundVoterIds(c).length<=1&&!submittedVoterIds(c).length)return alert("At least one ballot is needed. Wait for a voter to return.");
 if(!confirm("Skip "+player(id).name+" for this ballot only?"))return;
 initBallotTracking(c);ballotRound(c).skippedIds.push(id);c.ballotOpen=false;c.ballotOrder=[];ballotSelections=[];
 if(!nextRoundVoter(c)){c.stage="hostlock";state.screen="hostLock";}saveState();render();
}
function restoreSkippedVoter(id){
 const c=state.current;if(!c||!["voting","hostlock"].includes(c.stage)||!(ballotRound(c).skippedIds||[]).includes(id))return;
 if(prompt("Host PIN to restore voter:")!==state.game.hostPin)return alert("Incorrect host PIN.");
 ballotRound(c).skippedIds=ballotRound(c).skippedIds.filter(x=>x!==id);c.ballotOpen=false;c.ballotOrder=[];ballotSelections=[];c.stage="voting";state.screen="vote";saveState();render();
}
function skippedVoterControls(c){const ids=ballotRound(c).skippedIds||[];return ids.length?'<div class="small">Skipped this ballot:</div>'+ids.map(id=>`<button class="btn ghost" onclick="restoreSkippedVoter('${id}')">Restore ${esc(player(id)?.name||"voter")} (PIN)</button>`).join(""):"";}
function eligibleBallotIds(c,voterId){return roundTargetIds(c).filter(id=>(c.mode==="final"||id!==voterId)&&!roundImmunityIds(c).includes(id));}
function roundTargetIds(c){ return isRevote(c) ? c.revote.targetIds : c.targetIds; }
function roundVotes(c){ return isRevote(c) ? c.revote.votes : c.votes; }
function roundImmunityIds(c){ return isRevote(c) ? [] : (c.immunityIds||[]); }
function roundSelectionCount(c){
  if(c.mode==="final") return 1;
  if(isRevote(c)) return c.revote.slotsLeft;
  return c.eliminationCount||1;
}
function renderVote(){
  const c=state.current, g=state.game;
  if(!c) return goDashboard();
  const voters=roundVoterIds(c);
  if(!nextRoundVoter(c)){ state.screen="hostLock"; c.stage="hostlock"; saveState(); return render(); }
  const voter=player(nextRoundVoter(c));
  if(!voter) return;
  if(!c.ballotOpen){
    const roundLabel=isRevote(c)?"Revote":(c.mode==="final"?"Final Tribal Council":"Voting Booth");
    const msg=c.justRecorded
      ? `<div class="kicker">Vote recorded</div><h2>Pass the device to <span style="color:var(--accent2)">${esc(voter.name)}</span>.</h2>`
      : `<div class="kicker">${roundLabel}</div><h2>${esc(voter.name)}, it is your turn to vote.</h2>`;
    app.innerHTML=header(g.name)+`<div class="handoff"><div class="card">${msg}
      <p class="small">Your ballot will appear only after you tap the button.</p>
      <button class="btn primary large" onclick="openBallot()">${esc(voter.name.toUpperCase())} IS READY</button>
      <button class="btn ghost" onclick="skipVoter()">Skip voter (PIN)</button>
      ${skippedVoterControls(c)}
    </div></div>`;
    return;
  }
  const selectionCount=roundSelectionCount(c);
  const eligibleTargetIds=eligibleBallotIds(c,voter.id);
  const orderedIds=(Array.isArray(c.ballotOrder) && c.ballotOrder.length)
    ? c.ballotOrder.filter(id=>eligibleTargetIds.includes(id))
    : eligibleTargetIds;
  const targets=orderedIds.map(player).filter(Boolean);
  const selected=new Set(ballotSelections);
  const instruction=c.mode==="final"
    ? "Choose the finalist you want to win."
    : isRevote(c)
      ? `Choose ${selectionCount===1?"one tied player":selectionCount+" tied players"}.`
      : selectionCount>1
        ? `Choose ${selectionCount} different players. You cannot vote for yourself.`
        : "Choose one player. You cannot vote for yourself.";
  const kicker=c.mode==="final"?"Vote for the winner":isRevote(c)?"Revote":"Cast your vote";
  app.innerHTML=header(g.name)+`<div class="card center">
    <div class="kicker">${kicker}</div>
    <h2>${esc(voter.name)}</h2>
    <p>${instruction}</p>
    ${selectionCount>1?`<div class="notice">Selected ${ballotSelections.length} of ${selectionCount}</div>`:""}
    <div class="vote-grid">${targets.map(p=>`<button class="vote-btn ${selected.has(p.id)?"selected":""}" onclick="toggleVoteSelection('${p.id}')">${selected.has(p.id)?"✓ ":""}${esc(p.name)}</button>`).join("")}</div>
    <div class="actions"><button class="btn primary large" ${ballotSelections.length===selectionCount?"":"disabled"} onclick="submitBallot()">Confirm ${selectionCount===1?"Vote":selectionCount+" Votes"}</button></div><button class="btn ghost" onclick="skipVoter()">Skip voter (PIN)</button>
  </div>`;
}
function openBallot(){
  const c=state.current;
  const voters=roundVoterIds(c);
  const voter=player(nextRoundVoter(c));
  if(!voter)return;
  ballotSelections=[];
  const eligible=eligibleBallotIds(c,voter.id);
  c.ballotOrder=shuffled(eligible);
  c.ballotOpen=true;
  c.justRecorded=false;
  saveState();
  render();
}
function toggleVoteSelection(targetId){
  const c=state.current;
  const max=roundSelectionCount(c);
  if(ballotSelections.includes(targetId)) ballotSelections=ballotSelections.filter(x=>x!==targetId);
  else if(ballotSelections.length<max) ballotSelections.push(targetId);
  render();
}
function submitBallot(){
  const c=state.current;
  const required=roundSelectionCount(c);
  const voterId=nextRoundVoter(c);
  if(!voterId||!c.ballotOpen||ballotSelections.length!==required||new Set(ballotSelections).size!==required||ballotSelections.some(id=>!eligibleBallotIds(c,voterId).includes(id))) return;
  const names=ballotSelections.map(id=>player(id)?.name||"?");
  const wording=c.mode==="final"
    ? `Vote for ${names[0]} to win?`
    : required>1
      ? `Cast votes for ${humanList(names)}?`
      : `Vote for ${names[0]}?`;
  if(!confirm(wording)) return;
  const votes=roundVotes(c);
  initBallotTracking(c);const r=ballotRound(c);if(c.mode!=="final")r.ballots[voterId]=[...ballotSelections];r.submittedIds.push(voterId);
  for(const id of ballotSelections) votes[id]=(votes[id]||0)+1;
  c.voterIndex=r.submittedIds.length;
  c.ballotOpen=false;
  c.ballotOrder=[];
  c.justRecorded=true;
  ballotSelections=[];
  if(!nextRoundVoter(c)){
    c.stage="hostlock"; state.screen="hostLock";
  }
  saveState(); render();
}

function renderHostLock(){
  const c=state.current, g=state.game;
  app.innerHTML=header(g.name)+`<div class="handoff"><div class="card center">
    <div class="kicker">${c.mode==="final"?"Jury voting complete":isRevote(c)?"Revote complete":"Voting complete"}</div>
    <h2>Please return the device to the host.</h2>
    <p class="small">Results are locked.</p>${skippedVoterControls(c)}
    <label>Host PIN</label>
    <input id="unlockPin" type="password" inputmode="numeric" maxlength="4" style="max-width:240px;margin:0 auto" />
    <div class="actions"><button class="btn primary large" onclick="unlockReveal()">Host Access</button></div>
  </div></div>`;
}
function idolsAllowed(c){return !!c&&c.mode==="elimination"&&!isRevote(c)&&c.targetIds.length>3&&!(state.game.phase==="MERGED"&&activePlayers().length<=4);}
function unlockReveal(){
  const pin=document.getElementById("unlockPin").value;
  if(pin!==state.game.hostPin) return alert("Incorrect host PIN.");
  const c=state.current;
  // Immunity idols are played only after the original elimination vote,
  // before any results are read. They are not replayed on revotes or FTC.
  if(c.mode==="elimination" && !isRevote(c)){
    // Party rule: immunity idols are not valid when 3 or fewer players
    // are attending Tribal Council. In that case, skip the idol step.
    if(!idolsAllowed(c)){
      c.idolImmunityIds=[];
      prepareReveal();
      return;
    }
    c.idolImmunityIds=Array.isArray(c.idolImmunityIds)?c.idolImmunityIds:[];
    c.stage="idolPlay";
    state.screen="idolPlay";
    saveState(); render();
    return;
  }
  prepareReveal();
}
function prepareReveal(){
  const c=state.current;
  if(!Object.values(roundVotes(c)||{}).some(n=>n>0))return alert("No ballots have been cast. Restore a skipped voter before revealing.");
  c.revealOrder=buildDramaticReveal(c);
  c.revealIndex=0; c.revealCounts={}; c.announced=false; c.stage="reveal";
  state.screen="reveal"; saveState(); render();
}
function toggleIdolImmunity(id, checked){
  const c=state.current;
  if(!idolsAllowed(c)) return;
  c.idolImmunityIds=Array.isArray(c.idolImmunityIds)?c.idolImmunityIds:[];
  if(checked && !c.idolImmunityIds.includes(id)) c.idolImmunityIds.push(id);
  if(!checked) c.idolImmunityIds=c.idolImmunityIds.filter(x=>x!==id);
  saveState();
}
function renderIdolPlay(){
  const c=state.current, g=state.game;
  if(!c || c.mode!=="elimination" || isRevote(c)) return prepareReveal();
  if(!idolsAllowed(c)){
    c.idolImmunityIds=[];
    return prepareReveal();
  }
  const preImmune=new Set((c.immunityIds||[]).filter(id=>!(c.idolImmunityIds||[]).includes(id)));
  const selected=new Set(c.idolImmunityIds||[]);
  const attendees=c.targetIds.map(player).filter(Boolean);
  app.innerHTML=header(g.name)+topbar("Immunity Idols")+`
    <div class="card">
      <div class="kicker">Before the votes are read</div>
      <h2>Are any immunity idols being played?</h2>${state.game.phase==="MERGED"&&activePlayers().length===5?`<div class="notice warning">Final five: this is the last opportunity to play an idol. Unused idols expire after this council.</div>`:""}
      <p>Select the player or players protected by an idol. An idol may be played for someone else. Votes already cast against an idol-protected player will not count.</p>
      <div class="checklist">
        ${attendees.map(p=>{
          const already=preImmune.has(p.id);
          return `<label class="check ${already?"already-immune":""}">
            <input type="checkbox" value="${p.id}" ${selected.has(p.id)?"checked":""} ${already?"disabled":""}
              onchange="toggleIdolImmunity('${p.id}',this.checked)">
            <span>${esc(p.name)}${already?` <span class="badge immune">ALREADY IMMUNE</span>`:""}</span>
          </label>`;
        }).join("")}
      </div>
      <div class="notice">If no idol is being played, leave everyone unchecked and continue.</div>
      <div class="actions">
        <button class="btn ghost" onclick="clearIdolsAndReveal()">No Idols — Read Votes</button>
        <button class="btn primary large" onclick="confirmIdolsAndReveal()">Confirm Idol Play & Read Votes</button>
      </div>
    </div>`;
}
function clearIdolsAndReveal(){
  const c=state.current;
  c.idolImmunityIds=[];
  prepareReveal();
}
function confirmIdolsAndReveal(){
  const c=state.current;
  if(!idolsAllowed(c))return clearIdolsAndReveal();
  const idols=Array.isArray(c.idolImmunityIds)?c.idolImmunityIds:[];
  const preExisting=(c.immunityIds||[]).filter(id=>!idols.includes(id));
  const totalImmune=new Set([...preExisting,...idols]);
  const remainingEligible=c.targetIds.filter(id=>!totalImmune.has(id)).length;
  const needed=c.eliminationCount||1;
  if(remainingEligible<needed){
    return alert(`Too many players are protected to complete this ${needed===3?"triple ":needed===2?"double ":""}elimination. At least ${needed} player${needed===1?"":"s"} must remain eligible.`);
  }
  c.immunityIds=[...totalImmune];
  if(idols.length){
    const names=idols.map(id=>player(id)?.name||"?").join(", ");
    if(!confirm(`Confirm idol protection for: ${names}? Votes against ${idols.length===1?"this player":"these players"} will not count.`)) return;
  }
  prepareReveal();
}
function resultSize(c){ return c.mode==="final" ? 1 : roundSelectionCount(c); }
function resultCertain(rev, unread, c){
  const immunity=new Set(roundImmunityIds(c));
  const eligible=roundTargetIds(c).filter(id=>!immunity.has(id));
  const k=resultSize(c);
  if(eligible.length<=k) return null;
  const vals=eligible.map(id=>[id,rev[id]||0]).sort((a,b)=>b[1]-a[1]);
  const top=vals.slice(0,k);
  const outsiders=vals.slice(k);
  const minTop=Math.min(...top.map(x=>x[1]));
  const maxOutsider=Math.max(...outsiders.map(x=>x[1]+unread));
  return minTop>maxOutsider ? top.map(x=>x[0]) : null;
}
function buildDramaticReveal(c){
  const rem={...roundVotes(c)};
  const revealed={};
  const order=[];
  let total=Object.values(rem).reduce((a,b)=>a+b,0);
  const immunity=new Set(roundImmunityIds(c));
  const eligible=roundTargetIds(c).filter(id=>!immunity.has(id));
  while(total>0){
    const choices=Object.keys(rem).filter(id=>rem[id]>0);
    let scored=choices.map(id=>{
      const sim={...revealed};
      if(!immunity.has(id)) sim[id]=(sim[id]||0)+1;
      const causes=!!resultCertain(sim,total-1,c);
      const vals=eligible.map(x=>sim[x]||0).sort((a,b)=>b-a);
      const k=resultSize(c);
      const cutoffSpread=vals.length>k ? Math.abs((vals[k-1]||0)-(vals[k]||0)) : 0;
      const current=sim[id]||0;
      return {id,causes,cutoffSpread,current,jitter:Math.random()};
    });
    scored.sort((a,b)=> Number(a.causes)-Number(b.causes) || a.cutoffSpread-b.cutoffSpread || a.current-b.current || a.jitter-b.jitter);
    const pick=scored[0].id;
    order.push(pick);
    if(!immunity.has(pick)) revealed[pick]=(revealed[pick]||0)+1;
    rem[pick]--; total--;
  }
  return order;
}
function voteCounts(votes,targetIds,immunityIds=[]){
  const out={};
  const immunity=new Set(immunityIds||[]);
  for(const id of targetIds) out[id]=0;
  for(const [id,n] of Object.entries(votes||{})) out[id]=immunity.has(id)?0:n;
  return out;
}
function effectiveVoteCounts(c){ return voteCounts(c.votes,c.targetIds,c.immunityIds||[]); }
function currentRoundEffectiveCounts(c){ return voteCounts(roundVotes(c),roundTargetIds(c),roundImmunityIds(c)); }
function certaintyAfterReveal(c){
  const unread=c.revealOrder.length-c.revealIndex;
  return resultCertain(c.revealCounts,unread,c);
}
function cutoffDecision(counts, eligible, k){
  const sorted=eligible.map(id=>[id,counts[id]||0]).sort((a,b)=>b[1]-a[1] || player(a[0]).name.localeCompare(player(b[0]).name));
  const threshold=sorted[k-1][1];
  const automaticIds=sorted.filter(x=>x[1]>threshold).map(x=>x[0]);
  const tiedIds=sorted.filter(x=>x[1]===threshold).map(x=>x[0]);
  const slotsLeft=k-automaticIds.length;
  if(tiedIds.length===slotsLeft) return {resolved:true, ids:[...automaticIds,...tiedIds], counts};
  return {resolved:false, automaticIds, tiedIds, slotsLeft, counts};
}
function determineEliminations(c){
  const counts=effectiveVoteCounts(c);
  const eligible=c.targetIds.filter(id=>!(c.immunityIds||[]).includes(id));
  return cutoffDecision(counts,eligible,c.eliminationCount||1);
}
function determineRevote(c){
  const r=c.revote;
  const counts=voteCounts(r.votes,r.targetIds,[]);
  return cutoffDecision(counts,r.targetIds,r.slotsLeft);
}

function renderReveal(){
  const c=state.current, g=state.game;
  if(c.revealIndex===0){
    app.innerHTML=header(g.name)+`<div class="reveal-wrap"><div class="card reveal-card center">
      <div class="kicker">${c.mode==="final"?"Final Tribal Council":isRevote(c)?"Revote":"Tribal Council"}</div>
      <h2>${c.mode==="final"?"The jury has voted.":isRevote(c)?"The revote has been cast.":"The votes have been cast."}</h2>
      <p>${c.mode==="final"?"Tonight, you want to see your name written down.":"It is time to read the votes."}</p>
      <button class="btn primary large" onclick="revealNext()">Read the Votes</button>
    </div></div>`;
    return;
  }
  if(c.revealIndex<=c.revealOrder.length){
    const lastId=c.revealOrder[c.revealIndex-1];
    const p=player(lastId);
    const invalid=roundImmunityIds(c).includes(lastId);
    const certainty=certaintyAfterReveal(c);
    const remaining=c.revealOrder.length-c.revealIndex;
    const tallyHtml=Object.entries(c.revealCounts).filter(([,n])=>n>0).map(([id,n])=>`<span>${esc(player(id)?.name||"?")}: ${n}</span>`).join("");
    if(c.revealIndex===c.revealOrder.length){
      return renderRevealFinished(p,invalid,tallyHtml);
    }
    let announce="";
    if(certainty && !c.announced){
      c.announced=true; saveState();
      const names=certainty.map(id=>esc(player(id).name)).join(" and ");
      const k=resultSize(c);
      const label=c.mode==="final"
        ? "Winner is now mathematically certain"
        : isRevote(c)
          ? "Revote result is now mathematically certain"
          : k>1
            ? `All ${k} eliminations are now mathematically certain`
            : "The result is now mathematically certain";
      announce=`<div class="notice"><strong>${label}:</strong> ${names}</div>`;
    }
    app.innerHTML=header(g.name)+`<div class="reveal-wrap"><div class="reveal-card">
      <div class="paper center">
        <div class="kicker" style="color:#7c5a26">${c.revealIndex===1?"First vote":"Next vote"}</div>
        <div class="big-name">${esc(p.name)}</div>
        ${invalid?`<div class="immune-stamp">DOES NOT COUNT — ${(c.idolImmunityIds||[]).includes(lastId)?"IDOL":"IMMUNE"}</div>`:""}
      </div>
      <div class="tally">${tallyHtml||"<span>No effective votes yet</span>"}</div>
      ${announce}
      <div class="small center">${remaining} unread vote${remaining===1?"":"s"} remaining</div>
      <button class="btn primary large" onclick="revealNext()">Next Vote</button>
    </div></div>`;
  }
}
function revealNext(){
  const c=state.current;
  if(c.revealIndex>=c.revealOrder.length) return;
  const id=c.revealOrder[c.revealIndex];
  if(!roundImmunityIds(c).includes(id)) c.revealCounts[id]=(c.revealCounts[id]||0)+1;
  c.revealIndex++;
  saveState(); render();
}
function renderRevealFinished(lastP, invalid, tallyHtml){
  const c=state.current, g=state.game;
  let result="";
  if(c.mode==="elimination" && !isRevote(c)){
    const decision=determineEliminations(c);
    if(decision.resolved){
      const names=decision.ids.map(id=>esc(player(id).name));
      const phrase=names.length===1 ? `<strong>${names[0]}</strong>, the tribe has spoken.` : `<strong>${humanList(names)}</strong>, the tribe has spoken.`;
      result=`<div class="notice">${phrase}</div>
      <button class="btn primary large" onclick='finalizeEliminations(${JSON.stringify(decision.ids)},"Vote")'>End Tribal Council</button>`;
    } else {
      const tiedNames=decision.tiedIds.map(id=>esc(player(id).name)).join(", ");
      const lockedNames=decision.automaticIds.map(id=>esc(player(id).name));
      const lockedBlock=lockedNames.length===1
        ? `<div class="notice"><strong>First person eliminated tonight: ${lockedNames[0]}.</strong><br>${lockedNames[0]}, the tribe has spoken.</div>`
        : lockedNames.length>1
          ? `<div class="notice"><strong>Already eliminated tonight: ${humanList(lockedNames)}.</strong></div>`
          : "";
      const unresolvedLabel=decision.slotsLeft===1
        ? `The remaining elimination spot is tied.`
        : `${decision.slotsLeft} elimination spots remain unresolved.`;
      result=`${lockedBlock}
      <div class="notice warning"><strong>${unresolvedLabel}</strong> ${tiedNames} ${decision.tiedIds.length===1?"is":"are"} tied.</div>
      <div class="small">The revote will decide only the unresolved elimination spot${decision.slotsLeft===1?"":"s"}.</div>
      <button class="btn primary large" onclick="startRevote()">Begin Revote</button>`;
    }
  } else if(c.mode==="elimination" && isRevote(c)){
    const decision=determineRevote(c);
    if(decision.resolved){
      const finalIds=[...c.revote.automaticIds,...decision.ids];
      const names=finalIds.map(id=>esc(player(id).name));
      result=`<div class="notice"><strong>${humanList(names)}</strong>, the tribe has spoken.</div>
      <button class="btn primary large" onclick='finalizeEliminations(${JSON.stringify(finalIds)},"Revote")'>End Tribal Council</button>`;
    } else {
      c.revote.lockedOnRevoteIds=[...decision.automaticIds];
      c.revote.secondTieIds=decision.tiedIds;
      c.revote.secondTieSlots=decision.slotsLeft;
      saveState();
      const allLocked=[...(c.revote.automaticIds||[]),...(c.revote.lockedOnRevoteIds||[])];
      const lockedNames=humanList(allLocked.map(id=>esc(player(id)?.name||"?")));
      result=`${lockedNames?`<div class="notice"><strong>Already eliminated tonight: ${lockedNames}.</strong></div>`:""}
      <div class="notice warning"><strong>The revote is still tied.</strong> There is no third vote. It is time to draw rocks for the remaining elimination spot${decision.slotsLeft===1?"":"s"}.</div>
      <button class="btn danger large" onclick="beginRocks()">Set Up Rock Draw</button>`;
    }
  } else {
    const counts={...c.votes};
    const max=Math.max(...c.targetIds.map(id=>counts[id]||0));
    const leaders=c.targetIds.filter(id=>(counts[id]||0)===max);
    const decision=resolveFinalWinner(leaders);
    if(decision.winnerId){
      const w=player(decision.winnerId);
      const tieText=leaders.length>1?`<div class="small">Jury tie resolved by: ${esc(decision.reason)}</div>`:"";
      result=`<div class="notice"><strong>The winner of ${esc(g.name)} is ${esc(w.name)}! 🏆</strong>${tieText}</div>
      <button class="btn primary large" onclick="finalizeWinner('${w.id}','${escAttr(decision.reason)}')">Crown Winner</button>`;
    } else {
      result=`<div class="notice warning"><strong>The game remains tied.</strong> Historical tiebreakers are also tied. Use your manual tiebreak.</div>
      <div class="actions">${leaders.map(id=>`<button class="btn primary" onclick="finalizeWinner('${id}','Manual tiebreak')">Crown ${esc(player(id).name)}</button>`).join("")}</div>`;
    }
  }
  app.innerHTML=header(g.name)+`<div class="reveal-wrap"><div class="reveal-card">
    <div class="paper center">
      <div class="kicker" style="color:#7c5a26">Final vote</div>
      <div class="big-name">${esc(lastP.name)}</div>
      ${invalid?`<div class="immune-stamp">DOES NOT COUNT — ${(c.idolImmunityIds||[]).includes(lastP.id)?"IDOL":"IMMUNE"}</div>`:""}
    </div>
    <div class="tally">${tallyHtml}</div>
    ${result}
  </div></div>`;
}
function startRevote(){
  const c=state.current;
  const decision=determineEliminations(c);
  if(decision.resolved) return;
  const excluded=new Set([...decision.automaticIds,...decision.tiedIds]);
  const voters=c.voterIds.filter(id=>!excluded.has(id));
  c.revote={
    automaticIds:[...decision.automaticIds],
    targetIds:[...decision.tiedIds],
    tiedIds:[...decision.tiedIds],
    slotsLeft:decision.slotsLeft,
    voterIds:voters,
    votes:{},submittedIds:[],skippedIds:[],ballots:{},ballotTrackingComplete:true,
    lockedOnRevoteIds:[],
    secondTieIds:[],
    secondTieSlots:0
  };
  c.voteRound="REVOTE";
  c.voterIndex=0; c.ballotOpen=false; c.ballotOrder=[]; c.justRecorded=false; c.revealOrder=[]; c.revealIndex=0; c.revealCounts={}; c.announced=false;
  ballotSelections=[];
  if(voters.length===0){
    c.revote.secondTieIds=[...decision.tiedIds];
    c.revote.secondTieSlots=decision.slotsLeft;
    return beginRocks();
  }
  c.stage="voting"; state.screen="vote"; saveState(); render();
}
function beginRocks(){
 const c=state.current;if(!c||!c.revote)return;
 const locked=new Set([...(c.revote.automaticIds||[]),...(c.revote.lockedOnRevoteIds||[])]);
 const immune=new Set(c.immunityIds||[]);
 const tied=new Set(c.revote.secondTieIds?.length?c.revote.secondTieIds:c.revote.tiedIds);
 const slots=c.revote.secondTieSlots||c.revote.slotsLeft||1;
 const eligible=id=>!locked.has(id)&&!immune.has(id)&&player(id)?.status==="ACTIVE";
 const nonTied=c.targetIds.filter(id=>eligible(id)&&!tied.has(id));
 const forcedIds=nonTied.length<slots?nonTied:[];
 const fallback=nonTied.length<slots;
 const pool=fallback?[...tied].filter(eligible):nonTied;
 const drawSlots=slots-forcedIds.length;
 c.rocks={poolIds:pool,slots:drawSlots,selectedIds:pool.length===drawSlots?[...pool]:[],forcedIds,fallback,tiedIds:[...tied]};
 c.stage="rocks";state.screen="rocks";saveState();render();
}
function toggleRockSelection(id){
  const r=state.current?.rocks;
  if(!r || !r.poolIds.includes(id)) return;
  r.selectedIds=r.selectedIds||[];
  if(r.selectedIds.includes(id)) r.selectedIds=r.selectedIds.filter(x=>x!==id);
  else if(r.selectedIds.length<r.slots) r.selectedIds.push(id);
  saveState(); render();
}
function confirmRockResult(){
  const c=state.current, r=c?.rocks;
  if(!c || !r || (r.selectedIds||[]).length!==r.slots) return;
  const names=r.selectedIds.map(id=>player(id)?.name||"?");
  if(!confirm(`Confirm ${names.join(" and ")} ${names.length===1?"was":"were"} eliminated by the ${r.fallback?"fallback card draw":"physical rock draw"}?`)) return;
  const finalIds=[...(c.revote.automaticIds||[]),...(c.revote.lockedOnRevoteIds||[]),...(r.forcedIds||[]),...r.selectedIds];
  finalizeEliminations(finalIds,r.fallback?"Card draw":"Rocks");
}
function renderRocks(){
  const c=state.current, g=state.game, r=c?.rocks;
  if(!c || !r) return goDashboard();
  if(r.poolIds.length<r.slots){
    app.innerHTML=header(g.name)+topbar("Rocks")+`<div class="card"><div class="notice warning"><strong>Rock draw cannot be completed.</strong> The app has reached an unexpected rules state. Use Main Screen and the PIN-protected Emergency Clear Current Council option to recover without deleting the whole game.</div></div>`;
    return;
  }
  const lockedIds=[...(c.revote.automaticIds||[]),...(c.revote.lockedOnRevoteIds||[])];
  const lockedNames=lockedIds.map(id=>esc(player(id)?.name||"?")).join(" and ");
  const immuneNames=[...new Set([...(c.immunityIds||[]),...(r.fallback?[]:r.tiedIds||[])])].map(id=>esc(player(id)?.name||"?")).join(", ");
  const selected=new Set(r.selectedIds||[]);
  const drawNames=r.poolIds.map(id=>esc(player(id)?.name||"?")).join(", ");
  app.innerHTML=header(g.name)+`<div class="reveal-wrap"><div class="card reveal-card center">
    <div class="kicker">Deadlocked Revote</div>
    <h2>${r.fallback?"No sufficient rock-draw pool — draw cards":r.poolIds.length===r.slots?"Only eligible player(s) eliminated":"We are going to rocks."}</h2>
    ${lockedNames?`<div class="notice"><strong>Already eliminated tonight:</strong> ${lockedNames}</div>`:""}
    <div class="notice"><strong>${r.fallback?"Drawing cards (lowest rank loses)":r.poolIds.length===r.slots?"Automatically eliminated:":"Drawing physical rocks:"}</strong> ${drawNames}</div>${r.forcedIds?.length?`<div class="notice">Also automatically eliminated: ${r.forcedIds.map(id=>esc(player(id).name)).join(", ")}</div>`:""}
    ${immuneNames?`<div class="small"><strong>Safe / not drawing:</strong> ${immuneNames}</div>`:""}
    <p>${r.fallback?"Draw cards in person; Ace high, redraw tied ranks.":r.poolIds.length===r.slots?"No draw required. Confirm the result.":"Conduct the rock draw in person."} Then select ${r.slots===1?"the player":"the "+r.slots+" players"} who drew the losing rock${r.slots===1?"":"s"}.</p>
    <div class="vote-grid">${r.poolIds.map(id=>`<button class="vote-btn ${selected.has(id)?"selected":""}" onclick="toggleRockSelection('${id}')">${selected.has(id)?"✓ ":""}${esc(player(id)?.name||"?")}</button>`).join("")}</div>
    <div class="notice">Selected ${(r.selectedIds||[]).length} of ${r.slots}</div>
    <button class="btn danger large" ${(r.selectedIds||[]).length===r.slots?"":"disabled"} onclick="confirmRockResult()">Confirm Elimination${r.slots===1?"":"s"}</button>
  </div></div>`;
}

function escAttr(s=""){ return String(s).replace(/'/g,"&#39;").replace(/"/g,"&quot;"); }

// Convert transient per-voter selections to cumulative statistics at council
// completion, then discard the vote-to-person mapping from completed history.
function ballotTrackingValid(r){
 if(!r?.ballotTrackingComplete)return false;
 const reconstructed={};for(const votes of Object.values(r.ballots||{}))for(const id of votes)reconstructed[id]=(reconstructed[id]||0)+1;
 const tally=r.votes||{};return [...new Set([...Object.keys(tally),...Object.keys(reconstructed)])].every(id=>(tally[id]||0)===(reconstructed[id]||0));
}
function updateVoteAwards(c,ordered,resolution){
 const g=state.game,a=g.voteAwards||=( {councils:0,stats:{}} );
 if(!ballotTrackingValid(c)||(c.revote&&!ballotTrackingValid(c.revote)))return;
 const out=new Set(ordered),immune=new Set(c.immunityIds||[]);
 const voteOut=new Set(["Rocks","Card draw"].includes(resolution)?[...(c.revote?.automaticIds||[]),...(c.revote?.lockedOnRevoteIds||[])]:ordered);
 for(const id of c.targetIds){
  const p=a.stats[id]||=( {successful:0,opposition:0,streak:0,currentStreak:0} );
  const votes=[...(c.ballots?.[id]||[]),...(c.revote?.ballots?.[id]||[])];
  const hit=votes.some(x=>voteOut.has(x)&&!immune.has(x));
  if(hit){p.successful++;p.currentStreak++;p.streak=Math.max(p.streak,p.currentStreak);}
  else{p.currentStreak=0;if(votes.some(x=>!out.has(x)))p.opposition++;}
 }
 a.councils++;
}
function finalizeEliminations(loserIds, resolution="Vote"){
  const c=state.current, g=state.game;
  if(Number.isInteger(c?.modernStage)){
    const f=modernFlow(),p=f?.pending;
    if(!p||p.tribeIds[p.completed.length]!==c.tribeId||f.stage!==c.modernStage||loserIds.length!==1||!c.targetIds.includes(loserIds[0])||player(loserIds[0])?.status!=="ACTIVE"||c.immunityIds.includes(loserIds[0]))return alert("The elimination does not match this guided Tribal Council.");
  }
  const raw={...c.votes}, effective=effectiveVoteCounts(c);
  const ordered=[...loserIds];
  let elimNo=jurors().length+1;
  for(const id of ordered){
    const loser=player(id);
    if(!loser || loser.status!=="ACTIVE") continue;
    loser.status="ELIMINATED"; loser.elimOrder=elimNo++;
  }
  updateVoteAwards(c,ordered,resolution);
  g.councils.push({
    id:uid("tc"), number:g.councils.filter(x=>x.mode==="elimination").length+1,
    mode:"elimination", eliminationCount:ordered.length, tribeName:c.tribeName, attendeeIds:[...c.targetIds],
    immunityIds:[...c.immunityIds], idolImmunityIds:[...(c.idolImmunityIds||[])], rawCounts:raw, effectiveCounts:effective,
    revoteCounts:c.revote?{...c.revote.votes}:null,
    skippedIds:[...(c.skippedIds||[])],revoteSkippedIds:[...(c.revote?.skippedIds||[])],
    revoteAutomaticIds:[...(c.revote?.automaticIds||[])],revoteLockedIds:[...(c.revote?.lockedOnRevoteIds||[])],
    rockPoolIds:resolution==="Rocks"?[...(c.rocks?.poolIds||[])]:[],rockLoserIds:resolution==="Rocks"?[...(c.rocks?.selectedIds||[])]:[],
    modernStage:c.modernStage,
    revoteTargetIds:c.revote?[...c.revote.targetIds]:null,
    resolution,
    eliminatedId:ordered.length===1?ordered[0]:null, eliminatedIds:ordered,
    startedAt:c.startedAt, endedAt:Date.now()
  });
  const remaining=g.players.filter(p=>p.status==="ACTIVE");
  if(remaining.length===3){
    remaining.forEach(p=>p.status="FINALIST");
    g.phase="FINAL";
  }
  if(g.tribalRound && g.phase==="PREMERGE"){
    if(!g.tribalRound.completedTribeIds.includes(c.tribeId)) g.tribalRound.completedTribeIds.push(c.tribeId);
    if(g.tribalRound.completedTribeIds.length>=g.tribalRound.expectedCouncils) g.tribalRound=null;
  } else if(g.phase!=="PREMERGE") g.tribalRound=null;
  if(Number.isInteger(c.modernStage)) {finishModernCouncil(c,ordered);return;}
  if(c.flowAdvanceStage){
    ensureFlow().stage=c.flowAdvanceStage;
    state.current=null; state.screen="flow"; saveState(); render();
    return;
  }
  state.current=null; state.screen="dashboard"; saveState(); render();
}


function playerHasCompletedCouncilHistory(id){
  return state.game.councils.some(c =>
    (Array.isArray(c.attendeeIds) && c.attendeeIds.includes(id)) ||
    (Array.isArray(c.jurorIds) && c.jurorIds.includes(id))
  );
}
function openManagePlayers(){
  if(state.current || state.game.winnerId || state.game.tribalRound || (modernFlow() && modernFlow().stage>0)) return;
  const pin=prompt("Enter the host PIN to manage players:");
  if(pin===null) return;
  if(pin!==state.game.hostPin) return alert("Incorrect host PIN.");
  state.screen="managePlayers";
  saveState(); render();
}
function renderManagePlayers(){
  const g=state.game;
  if(g.winnerId) return requestMainScreen();
  const rows=g.players.slice().sort(byName).map(p=>{
    const participated=playerHasCompletedCouncilHistory(p.id);
    const isActive=p.status==="ACTIVE";
    const canRemove=isActive && !participated;
    const tribeOptions=g.tribes.map(t=>`<option value="${t.id}" ${p.tribeId===t.id?"selected":""}>${esc(t.name)}</option>`).join("");
    return `<div class="setup-tribe">
      <div class="row">
        <div>
          <label>Player name</label>
          <input id="rename_${p.id}" value="${esc(p.name)}" ${p.status==="ELIMINATED"?"":" "} />
        </div>
        <div>
          <label>Status</label>
          <div class="stat"><strong>${esc(p.status)}</strong></div>
        </div>
      </div>
      ${g.phase==="PREMERGE" && isActive ? `<label>Future tribe</label><select id="move_${p.id}">${tribeOptions}</select>` : ""}
      <div class="small">${participated?"Has completed Tribal Council history. Rename is allowed; removal is locked.":isActive?"Has no completed Tribal Council history yet.":"Historical player record."}</div>
      <div class="actions">
        <button class="btn secondary" onclick="savePlayerEdits('${p.id}')">Save Changes</button>
        ${canRemove?`<button class="btn danger" onclick="removeUnplayedPlayer('${p.id}')">Remove Player</button>`:""}
      </div>
    </div>`;
  }).join("");

  const addTribe=g.phase==="PREMERGE"
    ? `<label>Tribe</label><select id="newPlayerTribe">${g.tribes.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select>`
    : "";

  app.innerHTML=header(g.name)+topbar("Manage Players")+`
    <div class="card">
      <div class="kicker">Host Roster Tools</div>
      <h2>Manage Players</h2>
      <div class="notice">Use this for corrections. Renaming preserves all history because records follow the player, not the spelling of the name. Pre-merge tribe moves affect future Tribal Councils only.</div>
      ${rows}
    </div>
    ${g.phase!=="FINAL" ? `<div class="card">
      <div class="kicker">Add Player</div>
      <h3>Add a forgotten player</h3>
      <label>Name</label>
      <input id="newPlayerName" placeholder="Player name" />
      ${addTribe}
      <div class="actions"><button class="btn primary" onclick="addManagedPlayer()">Add Player</button></div>
    </div>` : `<div class="card"><div class="small">Players cannot be added after the Final Three has been reached.</div></div>`}
    <div class="actions"><button class="btn primary" onclick="requestMainScreen()">Done — Main Screen</button></div>`;
}
function savePlayerEdits(id){
  const p=player(id);
  if(!p) return;
  const input=document.getElementById(`rename_${id}`);
  const newName=(input?.value||"").trim();
  if(!newName) return alert("Player name cannot be blank.");
  const duplicate=state.game.players.some(x=>x.id!==id && x.name.toLowerCase()===newName.toLowerCase());
  if(duplicate) return alert("Each player needs a unique name.");
  p.name=newName;
  if(state.game.phase==="PREMERGE" && p.status==="ACTIVE"){
    const move=document.getElementById(`move_${id}`);
    if(move?.value) p.tribeId=move.value;
  }
  saveState(); render();
}
function removeUnplayedPlayer(id){
  if(modernFlow() && state.game.players.length<=14) return alert("The guided show run requires at least 14 players. Start a new manual game for a smaller group.");
  const p=player(id);
  if(!p || p.status!=="ACTIVE") return;
  if(playerHasCompletedCouncilHistory(id)) return alert("This player has completed Tribal Council history and cannot be removed. Use a normal or manual elimination instead.");
  if(!confirm(`Remove ${p.name} from the game entirely? This is intended only for roster corrections.`)) return;
  state.game.players=state.game.players.filter(x=>x.id!==id);
  if(modernFlow()){state.game.startingPlayerCount=state.game.players.length;modernFlow().scheduleVersion=54;modernFlow().draft={};}
  saveState(); render();
}
function addManagedPlayer(){
  const g=state.game;
  if(modernFlow() && g.players.length>=23) return alert("The guided show run supports a maximum of 23 players.");
  if(g.phase==="FINAL") return alert("Players cannot be added after the Final Three has been reached.");
  const name=(document.getElementById("newPlayerName")?.value||"").trim();
  if(!name) return alert("Enter a player name.");
  if(g.players.some(p=>p.name.toLowerCase()===name.toLowerCase())) return alert("Each player needs a unique name.");
  let tribeId=null;
  if(g.phase==="PREMERGE"){
    tribeId=document.getElementById("newPlayerTribe")?.value||g.tribes[0]?.id||null;
  }
  g.players.push({id:uid("p"),name,tribeId,status:"ACTIVE",elimOrder:null});
  if(modernFlow()){g.startingPlayerCount=g.players.length;modernFlow().scheduleVersion=54;modernFlow().draft={};}
  saveState(); render();
}


function openGameFlow(){
  if(modernFlow())return openModernFlow();
  if(currentPartyPlan()) return alert("Use the Tribal Council controls for the current 14–23 player show run.");
  if(state.game.tribalRound || tribeTransitionStatus()) return alert("Finish the tribal round or tribe transition first.");
  if(state.current){
    return alert("Finish or return from the current Tribal Council before changing the game-flow stage.");
  }
  ensureFlow();
  state.screen="flow";
  saveState(); render();
}
function flowIntro(title, text, rules=""){
  return `<div class="paper">
    <div class="kicker" style="color:#7c5a26">Host Introduction</div>
    <h2>${esc(title)}</h2>
    <p style="font-size:1.08rem;line-height:1.55">${text}</p>
    ${rules?`<div class="sep" style="background:rgba(40,25,10,.2)"></div><div style="font-size:.94rem;line-height:1.5"><strong>Host notes:</strong> ${rules}</div>`:""}
  </div>`;
}
function renderGameFlow(){
  if(modernFlow())return renderModernFlow();
  if(currentPartyPlan()){state.screen="dashboard";saveState();return render();}
  const g=state.game, f=ensureFlow(), stage=flowStage(), info=flowInfo();
  let body="";
  if(stage===1) body=renderFlowChosen();
  else if(stage===2) body=renderFlowPuzzle();
  else if(stage===3) body=renderFlowWater();
  else if(stage===4) body=renderFlowMerge();
  else if(stage===5) body=renderFlowTrust();
  else if(stage===6) body=renderFlowPingPong();
  else if(stage===7) body=renderFlowHouse();
  else body=renderFlowJury();
  app.innerHTML=header(g.name)+topbar(`Stage ${stage} — ${info.name}`)+body+
    `<div class="actions"><button class="btn ghost" onclick="requestMainScreen()">Return to Main Screen</button></div>
     <footer>Guided Party Flow • Build ${BUILD_VERSION}</footer>`;
}
function selectOptions(ps, selected="", placeholder="Choose player..."){
  return `<option value="">${esc(placeholder)}</option>`+ps.map(p=>`<option value="${p.id}" ${selected===p.id?"selected":""}>${esc(p.name)}</option>`).join("");
}
function renderFlowChosen(){
  const g=state.game, f=ensureFlow(), tribes=g.tribes;
  const intro=flowIntro("The Chosen",
    `Before the game truly begins, the youngest member of each tribe has been chosen for a journey. Each chosen player must decide whether to accept or refuse. If they accept, they will return with an immunity idol. If both chosen players refuse, both are eliminated. If only one refuses, that player returns to the game, but their tribe will face a consequence in the next challenge and the journey passes to the next-youngest member of that tribe.`,
    `Read only the introduction aloud. The app will reveal the private journey instructions and host-resolution steps after the accept/refuse decisions are recorded. Journey immunity idols remain usable only while 4 or more players are in the holder's tribe.`);
  if(!f.journey){
    return intro+`<div class="card">
      <h3>Record the two chosen players</h3>
      ${tribes.map((t,i)=>{
        const ps=tribeActivePlayers(t.id).sort(byName);
        return `<div class="setup-tribe">
          <div class="kicker">${esc(t.name)}</div>
          <label>Youngest player</label>
          <select id="chosen_${t.id}">${selectOptions(ps)}</select>
          <label>Did they accept the journey?</label>
          <select id="accept_${t.id}"><option value="yes">Yes</option><option value="no">No — tribe gets Puzzle penalty</option></select>
        </div>`;
      }).join("")}
      <button class="btn primary large" onclick="recordChosenDecisions()">Record Journey Decisions</button>
    </div>`;
  }
  const j=f.journey;
  const bothRefused=j.tribes.every(x=>!x.accepted);
  if(bothRefused){
    const names=j.tribes.map(x=>player(x.originalId)?.name||"?").join(" and ");
    return intro+`<div class="card">
      <div class="notice warning"><strong>Both chosen players refused.</strong> Under your rule, both are eliminated.</div>
      <p>${esc(names)}</p>
      <button class="btn danger large" onclick="resolveBothChosenRefused()">Confirm Both Eliminations</button>
      <button class="btn ghost large" onclick="resetChosenStage()">Correct Journey Setup</button>
    </div>`;
  }
  return intro+`<div class="card">
    <div class="kicker">Host Only — Do Not Read Aloud</div>
    <h3>Resolve The Chosen</h3>
    <div class="notice">For any tribe whose original chosen player refused, select the replacement player who ultimately completed the journey. That replacement receives the immunity idol. Then record who is holding each tribe's Unlucky Idol when the exchange period ends.</div>
    ${j.tribes.map(x=>{
      const t=tribe(x.tribeId), ps=tribeActivePlayers(x.tribeId).sort(byName);
      const actual=x.accepted?x.originalId:(x.actualTravelerId||"");
      return `<div class="setup-tribe">
        <div class="kicker">${esc(t?.name||"Tribe")}</div>
        <div><strong>Original chosen:</strong> ${esc(player(x.originalId)?.name||"?")} — ${x.accepted?"accepted":"refused"}</div>
        ${x.accepted?`<div class="small">Journey traveler / immunity-idol earner: ${esc(player(x.originalId)?.name||"?")}</div>`:
          `<label>Replacement journey traveler</label><select id="replacement_${x.tribeId}">${selectOptions(ps.filter(p=>p.id!==x.originalId),actual,"Choose replacement...")}</select>
           <div class="small">Puzzle penalty is active for this tribe.</div>`}
        <label>Who is holding this tribe's Unlucky Idol when time expires?</label>
        <select id="unlucky_${x.tribeId}">${selectOptions(ps,"","Choose eliminated player...")}</select>
      </div>`;
    }).join("")}
    <button class="btn danger large" onclick="resolveChosenStage()">Record Unlucky Idol Eliminations</button>
    <button class="btn ghost large" onclick="resetChosenStage()">Correct Journey Setup</button>
  </div>`;
}
function recordChosenDecisions(){
  const g=state.game, f=ensureFlow();
  const rows=[];
  for(const t of g.tribes){
    const originalId=document.getElementById(`chosen_${t.id}`)?.value;
    const accepted=document.getElementById(`accept_${t.id}`)?.value==="yes";
    if(!originalId) return alert(`Choose the youngest player for ${t.name}.`);
    rows.push({tribeId:t.id,originalId,accepted,actualTravelerId:accepted?originalId:null});
  }
  f.journey={tribes:rows};
  f.puzzlePenaltyTribeIds=rows.filter(x=>!x.accepted).map(x=>x.tribeId);
  saveState(); render();
}
function resetChosenStage(){
  const f=ensureFlow();
  f.journey=null; f.puzzlePenaltyTribeIds=[]; f.journeyIdolEarners=[];
  saveState(); render();
}
function eliminateFlowPlayers(ids, reason){
  const g=state.game;
  let n=jurors().length+1;
  for(const id of ids){
    const p=player(id);
    if(!p || p.status!=="ACTIVE") continue;
    p.status="ELIMINATED"; p.elimOrder=n++;
    g.councils.push({id:uid("manual"),mode:"manual",reason,eliminatedId:id,eliminatedIds:[id],endedAt:Date.now()});
  }
}
function resolveBothChosenRefused(){
  const f=ensureFlow(), ids=f.journey.tribes.map(x=>x.originalId);
  if(!confirm("Both chosen players will be eliminated immediately. Continue?")) return;
  eliminateFlowPlayers(ids,"The Chosen — both players refused");
  f.journeyIdolEarners=[];
  f.puzzlePenaltyTribeIds=[];
  f.stage=2;
  saveState(); render();
}
function resolveChosenStage(){
  const f=ensureFlow(), elimIds=[], earners=[];
  for(const x of f.journey.tribes){
    let traveler=x.originalId;
    if(!x.accepted){
      traveler=document.getElementById(`replacement_${x.tribeId}`)?.value;
      if(!traveler) return alert(`Choose the replacement journey traveler for ${tribe(x.tribeId)?.name||"the tribe"}.`);
      x.actualTravelerId=traveler;
    }
    earners.push(traveler);
    const unlucky=document.getElementById(`unlucky_${x.tribeId}`)?.value;
    if(!unlucky) return alert(`Choose the final Unlucky Idol holder for ${tribe(x.tribeId)?.name||"each tribe"}.`);
    elimIds.push(unlucky);
  }
  if(new Set(elimIds).size!==elimIds.length) return alert("The two Unlucky Idol eliminations must be different players.");
  const names=elimIds.map(id=>player(id)?.name||"?").join(" and ");
  if(!confirm(`Eliminate ${names} as the final Unlucky Idol holders?`)) return;
  eliminateFlowPlayers(elimIds,"The Chosen — Unlucky Idol");
  f.journeyIdolEarners=earners.filter(id=>!elimIds.includes(id));
  f.stage=2;
  saveState(); render();
}
function renderFlowPuzzle(){
  const g=state.game, f=ensureFlow();
  const penalties=(f.puzzlePenaltyTribeIds||[]).map(id=>tribe(id)?.name).filter(Boolean);
  const idolEarners=(f.journeyIdolEarners||[]).map(id=>player(id)?.name).filter(Boolean);
  const elimCount=plannedPremergeEliminations(2);
  const defaultLoser=g.tribes[0];
  const defaultPlayers=defaultLoser?tribeActivePlayers(defaultLoser.id).sort(byName):[];
  return flowIntro("The Puzzle Challenge",
    `Each tribe must assemble a 100-piece puzzle. The first tribe to complete its puzzle wins safety and avoids Tribal Council. If a tribe carries the journey penalty, it receives 200 mixed pieces — 100 pieces from each of two different puzzles — and still needs to complete only one puzzle. Each tribe has one puzzle piece marked “I.” If the tribe loses, the first member of that tribe who found and showed its “I” piece to the host before the challenge ended earns immunity at that Tribal Council.`,
    `${penalties.length?`Double-difficulty tribe${penalties.length>1?"s":""}: ${esc(penalties.join(", "))}.`:"No tribe currently has the double-difficulty penalty."} ${idolEarners.length?`Journey immunity idol holder${idolEarners.length>1?"s":""}: ${esc(idolEarners.join(", "))}.`:"No Journey immunity idols are active from The Chosen."} Planned result: ${eliminationLabel(elimCount)} so the game stays on pace for 10 players at the merge.`)+
    `<div class="card">
      <label>Which tribe lost?</label>
      <select id="puzzleLoser" onchange="updatePuzzleImmunityOptions()">${g.tribes.map((t,i)=>`<option value="${t.id}" ${i===0?"selected":""}>${esc(t.name)}</option>`).join("")}</select>
      <label>Who on the losing tribe found the “I” immunity piece first?</label>
      <select id="puzzleImm">
        <option value="">No one / no valid immunity piece</option>
        ${defaultPlayers.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join("")}
      </select>
      <div class="notice"><strong>${eliminationLabel(elimCount)}.</strong> The app calculated this from the current number of players so the merge remains targeted at 10.</div>
      <button class="btn primary large" onclick="finishPuzzleChallenge()">Record Result & Set Up Tribal Council</button>
    </div>`;
}
function updatePuzzleImmunityOptions(){
  const loserId=document.getElementById("puzzleLoser")?.value;
  const select=document.getElementById("puzzleImm");
  if(!select) return;
  const ps=tribeActivePlayers(loserId).sort(byName);
  select.innerHTML=`<option value="">No one / no valid immunity piece</option>`+
    ps.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join("");
}
function finishPuzzleChallenge(){
  const loserId=document.getElementById("puzzleLoser")?.value;
  const immId=document.getElementById("puzzleImm")?.value||null;
  const loser=tribe(loserId);
  if(!loser) return alert("Choose the tribe that lost the Puzzle Challenge.");
  if(immId && player(immId)?.tribeId!==loserId) return alert("Puzzle immunity must belong to a player on the losing tribe.");
  const elimCount=plannedPremergeEliminations(2);
  if(elimCount<1){
    ensureFlow().stage=3;
    saveState(); render();
    return;
  }
  startFlowCouncil(loserId,immId,3,"The Puzzle Challenge",elimCount);
}
function renderFlowWater(){
  const g=state.game;
  const elimCount=plannedPremergeEliminations(3);
  return flowIntro("Every Drop Counts",
    `One player at a time, each tribe uses only a spoon to carry water from the starting container to its tribe cup. After delivering a spoonful, the player returns and the next teammate goes. The first tribe to fill its cup wins safety. The losing tribe goes to Tribal Council.`,
    `Keep the relay moving continuously; dropped water does not count. Planned result: ${elimCount?eliminationLabel(elimCount):"no further elimination required"} to reach 10 players for the merge.`)+
    `<div class="card">
      <label>Which tribe lost?</label>
      <select id="waterLoser">${g.tribes.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select>
      ${elimCount?`<div class="notice"><strong>${eliminationLabel(elimCount)}.</strong> This is calculated from the number of players still in the game.</div>`:
        `<div class="notice"><strong>10 players are already left.</strong> No Tribal Council is required; continue to the merge.</div>`}
      <button class="btn primary large" onclick="finishWaterChallenge()">${elimCount?"Record Result & Set Up Tribal Council":"Continue to Merge"}</button>
    </div>`;
}
function finishWaterChallenge(){
  const elimCount=plannedPremergeEliminations(3);
  if(elimCount<1){
    ensureFlow().stage=4;
    saveState(); render();
    return;
  }
  const loserId=document.getElementById("waterLoser")?.value;
  const loser=tribe(loserId);
  if(!loser) return alert("Choose the tribe that lost Every Drop Counts.");
  startFlowCouncil(loserId,null,4,"Every Drop Counts",elimCount);
}
function startFlowCouncil(tribeId, immunityId, advanceStage, source, eliminationCount=1){
  const g=state.game;
  const merged=tribeId==="MERGED";
  const ps=merged ? g.players.filter(p=>p.status==="ACTIVE") : g.players.filter(p=>p.status==="ACTIVE"&&p.tribeId===tribeId);
  const t=merged?null:tribe(tribeId);
  state.current={
    mode:"elimination",eliminationCount,tribeId:merged?"MERGED":tribeId,
    tribeName:merged?g.mergedTribeName:(t?.name||"Tribe"),
    voterIds:ps.map(p=>p.id),targetIds:ps.map(p=>p.id),
    immunityIds:immunityId?[immunityId]:[],idolImmunityIds:[],votes:{},voterIndex:0,
    justRecorded:false,stage:"setup",revealOrder:[],revealIndex:0,revealCounts:{},
    announced:false,startedAt:Date.now(),flowAdvanceStage:advanceStage,flowSource:source
  };
  state.screen="councilSetup"; saveState(); render();
}
function renderFlowMerge(){
  const g=state.game, n=g.players.filter(p=>p.status==="ACTIVE").length;
  return flowIntro("The Merge",
    `The tribes are no more. Everyone still in the game now becomes part of one merged tribe. From this point forward, challenges are individual and everyone attends the same Tribal Council.`,
    `Your planned format targets 10 players at the merge. The guided pre-merge pacing supports a starting cast of 14 through 18 players. Current active players: ${n}.`)+
    `<div class="card"><label>Merged tribe name</label><input id="flowMergeName" value="${esc(g.mergedTribeName||"Merged Tribe")}">
    <button class="btn primary large" onclick="completeFlowMerge()">Merge the Tribes</button></div>`;
}
function completeFlowMerge(){
  const g=state.game, f=ensureFlow();
  const name=document.getElementById("flowMergeName")?.value.trim()||"Merged Tribe";
  if(!confirm(`Merge all remaining players into "${name}"?`)) return;
  g.mergedTribeName=name; g.phase="MERGED"; f.stage=5;
  saveState(); render();
}
function renderFlowTrust(){
  const n=state.game.players.filter(p=>p.status==="ACTIVE").length;
  const remaining=Math.max(0,n-5);
  return flowIntro("Trust Box Challenge",
    `Players compete in five head-to-head matchups. One player stands in front of each side of a box. They play rock-paper-scissors; the winner secretly looks inside and sees either a red or white ball, then tries to persuade the other player to take the box or leave it. If the box is red, the player who ends up with the box is eliminated. If it is white, the player who ends up with the box is safe and the other player is eliminated. Exactly one player from each matchup survives.`,
    `Record each elimination as its matchup finishes. The stage ends when 5 players remain.`)+
    `<div class="card center"><div class="stat"><span class="small">Players currently remaining</span><strong>${n}</strong></div>
      ${n>5?`<p>${remaining} more Trust Box elimination${remaining===1?"":"s"} needed.</p><button class="btn danger large" onclick="beginTrustBoxElimination()">Record Next Trust Box Elimination</button>`:
      `<div class="notice"><strong>Five players remain.</strong> Trust Box is complete.</div><button class="btn primary large" onclick="advanceTrustToPing()">Continue to Ping Pong Pedestal</button>`}
    </div>`;
}
function beginTrustBoxElimination(){
  state.flowManualStage=5;
  state.screen="manualElim";
  saveState(); render();
}
function advanceTrustToPing(){ ensureFlow().stage=6; saveState(); render(); }
function renderFlowPingPong(){
  const active=state.game.players.filter(p=>p.status==="ACTIVE").sort(byName);
  return flowIntro("Ping Pong Pedestal",
    `Each player balances a ping pong ball on a ping pong paddle while holding the paddle arm straight out to the side. If the ball falls, the paddle is lowered, or the arm is no longer held in position, that player is out. The last player remaining wins individual immunity.`,
    `After the challenge, all 5 players attend Tribal Council. The challenge winner cannot be eliminated at that vote.`)+
    `<div class="card"><label>Immunity winner</label><select id="pingWinner">${selectOptions(active,"","Choose winner...")}</select>
    <button class="btn primary large" onclick="finishPingPong()">Record Winner & Set Up Tribal Council</button></div>`;
}
function finishPingPong(){
  const id=document.getElementById("pingWinner")?.value;
  if(!id) return alert("Choose the Ping Pong Pedestal winner.");
  ensureFlow().pingPongWinnerId=id;
  startFlowCouncil("MERGED",id,7,"Ping Pong Pedestal",1);
}
function renderFlowHouse(){
  const f=ensureFlow(), active=state.game.players.filter(p=>p.status==="ACTIVE").sort(byName);
  const champ=player(f.pingPongWinnerId);
  const eligible=active.filter(p=>p.id!==f.pingPongWinnerId);
  return flowIntro("House of Cards",
    `The Ping Pong Pedestal immunity winner chooses two of the other three players to compete. Those two players have 5 minutes to build the tallest free-standing house of cards they can. When time expires, the taller stable structure wins and the other player is eliminated. The three remaining players become the finalists.`,
    `Recommended time: 5 minutes. If the measured height is tied, use a 60-second sudden-death extension. Ping Pong winner selecting the competitors: ${esc(champ?.name||"the immunity winner")}.`)+
    `<div class="card">
      <label>Competitor 1</label><select id="house1">${selectOptions(eligible)}</select>
      <label>Competitor 2</label><select id="house2">${selectOptions(eligible)}</select>
      <button class="btn secondary large" onclick="recordHouseCompetitors()">Lock In Competitors</button>
      ${f.houseCompetitorIds?.length===2?`<div class="sep"></div><div class="notice">Competitors: ${f.houseCompetitorIds.map(id=>esc(player(id)?.name||"?")).join(" vs. ")}</div>
      <label>Who lost House of Cards?</label><select id="houseLoser">${selectOptions(f.houseCompetitorIds.map(player).filter(Boolean))}</select>
      <button class="btn danger large" onclick="finishHouseOfCards()">Eliminate House of Cards Loser</button>`:""}
    </div>`;
}
function recordHouseCompetitors(){
  const a=document.getElementById("house1")?.value,b=document.getElementById("house2")?.value;
  if(!a||!b||a===b) return alert("Choose two different competitors.");
  ensureFlow().houseCompetitorIds=[a,b];
  saveState(); render();
}
function finishHouseOfCards(){
  const f=ensureFlow(), id=document.getElementById("houseLoser")?.value;
  if(!id || !f.houseCompetitorIds.includes(id)) return alert("Choose the House of Cards loser.");
  if(!confirm(`Eliminate ${player(id)?.name||"this player"} from House of Cards?`)) return;
  eliminateFlowPlayers([id],"House of Cards");
  const remaining=state.game.players.filter(p=>p.status==="ACTIVE");
  if(remaining.length===3){
    remaining.forEach(p=>p.status="FINALIST");
    state.game.phase="FINAL";
  }
  f.stage=8; saveState(); render();
}
function renderFlowJury(){
  const fs=finalists(), js=jurors();
  return flowIntro("Final Tribal Council — Jury",
    `The game is now in the hands of the jury. Every eliminated player becomes a juror, and the final three are no longer voting against one another. Each juror will privately vote for the finalist they want to win. Tonight, the finalists want to see their own name written down.`,
    `Jurors vote in elimination order. If the jury vote ties, the app uses your historical tiebreak rules: first, fewest prior Tribal Councils at which the finalist received an effective original-ballot vote; then fewest total effective original-ballot votes.`)+
    `<div class="card"><div class="statgrid"><div class="stat"><span class="small">Finalists</span><strong>${fs.length}</strong></div><div class="stat"><span class="small">Jurors</span><strong>${js.length}</strong></div></div>
    <button class="btn primary large" ${fs.length===3&&js.length?"":"disabled"} onclick="beginFinalCouncil()">Begin Final Tribal Council</button></div>`;
}

function beginManualElimination(){
  if(state.current || state.game.phase==="FINAL" || state.game.winnerId || state.game.tribalRound || tribeTransitionStatus() || modernFlow()) return;
  const pin=prompt("Enter the host PIN:");
  if(pin===null) return;
  if(pin!==state.game.hostPin) return alert("Incorrect host PIN.");
  state.screen="manualElim"; saveState(); render();
}
function manualEliminationTribeLabel(p){
  const g=state.game;
  if(g.phase==="MERGED") return g.mergedTribeName || "Merged Tribe";
  const t=tribe(p.tribeId);
  return t?.name || "Unassigned";
}
function renderManualElim(){
  const g=state.game;
  const ps=g.players.filter(p=>p.status==="ACTIVE").sort((a,b)=>{
    const ta=manualEliminationTribeLabel(a), tb=manualEliminationTribeLabel(b);
    return ta.localeCompare(tb) || a.name.localeCompare(b.name);
  });
  app.innerHTML=header(g.name)+topbar("Manual Elimination")+`
    <div class="card">
      <div class="kicker">Host Action</div>
      <h2>Manually eliminate a player</h2>
      ${state.flowManualStage===5?`<div class="notice warning">Trust Box result: select the player eliminated in the matchup that just finished. This records no Tribal Council votes.</div>`:`<div class="notice warning">This skips voting and immediately makes the selected player an eliminated juror. It does not add any votes to their historical tiebreak total.</div>`}
      <div class="small" style="margin-bottom:12px">Each player's current tribe is shown below their name so you can confirm the correct contestant before selecting them.</div>
      <div class="vote-grid">${ps.map(p=>`<button class="vote-btn" onclick="manualEliminate('${p.id}')"><span style="display:block">${esc(p.name)}</span><span style="display:block;font-size:.78rem;margin-top:6px;opacity:.72">${esc(manualEliminationTribeLabel(p))}</span></button>`).join("")}</div>
    </div>`;
}
function manualEliminate(id){
  const g=state.game, p=player(id);
  if(!p || p.status!=="ACTIVE") return;
  const tribeLabel=manualEliminationTribeLabel(p);
  if(!confirm(`Manually eliminate ${p.name} (${tribeLabel})?`)) return;
  p.status="ELIMINATED"; p.elimOrder=jurors().filter(j=>j.id!==p.id).length+1;
  g.councils.push({id:uid("manual"),mode:"manual",reason:state.flowManualStage===5?"Trust Box Challenge":"Manual Elimination",eliminatedId:id,eliminatedIds:[id],endedAt:Date.now()});
  const remaining=g.players.filter(x=>x.status==="ACTIVE");
  if(remaining.length===3){
    remaining.forEach(x=>x.status="FINALIST");
    g.phase="FINAL";
  }
  if(state.flowManualStage){
    const f=ensureFlow();
    if(state.flowManualStage===5 && remaining.length<=5) f.stage=6;
    state.flowManualStage=null;
    state.screen="flow"; saveState(); render();
    return;
  }
  state.screen="dashboard"; saveState(); render();
}

function mergeTribes(){
  if(state.game.phase!=="PREMERGE" || state.current || state.game.tribalRound || (modernFlow()&&tribeTransitionStatus()!=="merge")) return;
  const name=prompt("Name of the merged tribe:", state.game.mergedTribeName || "Merged Tribe");
  if(name===null) return;
  if(!confirm(`Merge all remaining players into "${name.trim()||"Merged Tribe"}"?`)) return;
  state.game.mergedTribeName=name.trim()||"Merged Tribe";
  state.game.phase="MERGED"; state.game.tribalRound=null; state.screen=modernFlow()?"flow":"dashboard"; saveState(); render();
}

function beginFinalCouncil(){
  if(modernFlow()?.schema===5&&modernFlow().stage!==12)return;
  const fs=finalists(), js=jurors();
  if(fs.length!==3) return alert("Final Tribal Council requires exactly three finalists.");
  if(js.length<1) return alert("There are no jurors.");
  state.current={
    mode:"final", tribeId:"FINAL", tribeName:"Final Tribal Council",
    voterIds:js.map(p=>p.id), targetIds:fs.map(p=>p.id), immunityIds:[],
    votes:{}, voterIndex:0, submittedIds:[],skippedIds:[],ballots:{},ballotTrackingComplete:true, justRecorded:false, ballotOpen:false, ballotOrder:[], stage:"voting",
    revealOrder:[], revealIndex:0, revealCounts:{}, announced:false, startedAt:Date.now()
  };
  state.screen="vote"; saveState(); render();
}
function historicalStats(pid){
  // Historical tiebreak stats intentionally use only the ORIGINAL ballot from
  // each Tribal Council. Revote ballots remain in council history, but do not
  // make a single Tribal Council count as repeated targeting.
  let total=0, councilsWithVotes=0;
  for(const c of state.game.councils.filter(x=>x.mode==="elimination")){
    const original=(c.effectiveCounts&&c.effectiveCounts[pid])||0;
    total+=original;
    if(original>0) councilsWithVotes++;
  }
  return {total,councilsWithVotes};
}
function resolveFinalWinner(leaders){
  if(leaders.length===1) return {winnerId:leaders[0],reason:"Jury vote"};
  const stats=leaders.map(id=>({id,...historicalStats(id)}));

  // First reward the finalist who was targeted at the fewest separate Tribal
  // Councils. This measures persistence of opposition rather than ballot volume.
  const minCouncils=Math.min(...stats.map(s=>s.councilsWithVotes));
  const a=stats.filter(s=>s.councilsWithVotes===minCouncils);
  if(a.length===1) return {winnerId:a[0].id,reason:"Fewest prior Tribal Councils with any effective votes received"};

  // If still tied, compare only effective votes from ORIGINAL ballots.
  const minTotal=Math.min(...a.map(s=>s.total));
  const b=a.filter(s=>s.total===minTotal);
  if(b.length===1) return {winnerId:b[0].id,reason:"Fewest effective original-ballot votes received in prior Tribal Councils"};
  return {winnerId:null,reason:"Manual tiebreak"};
}
function finalizeWinner(winnerId, reason){
  const c=state.current, g=state.game;
  const fs=finalists();
  g.councils.push({
    id:uid("ftc"), number:1, mode:"final", tribeName:"Final Tribal Council",
    attendeeIds:fs.map(p=>p.id), jurorIds:[...roundVoterIds(c)], skippedIds:[...(c.skippedIds||[])], immunityIds:[],
    rawCounts:{...c.votes}, effectiveCounts:{...c.votes},
    winnerId, tieReason:reason, startedAt:c.startedAt, endedAt:Date.now()
  });
  g.winnerId=winnerId;g.reviewIndex=0;
  state.current=null; state.screen="review"; saveState(); render();
}

function resumeCurrentCouncil(){
  const c=state.current;
  if(!c) return goDashboard();
  if(c.stage==="setup") state.screen="councilSetup";
  else if(c.stage==="confirm") state.screen="councilConfirm";
  else if(c.stage==="voting") state.screen="vote";
  else if(c.stage==="hostlock") state.screen="hostLock";
  else if(c.stage==="idolPlay") state.screen="idolPlay";
  else if(c.stage==="reveal") state.screen="reveal";
  else if(c.stage==="rocks") state.screen="rocks";
  else state.screen="dashboard";
  saveState(); render();
}
function showHistory(){ state.screen="history"; saveState(); render(); }
function renderHistory(){
  const g=state.game;
  const items=g.councils.map(c=>{
    if(c.mode==="elimination"){
      const loserIds=(c.eliminatedIds&&c.eliminatedIds.length)?c.eliminatedIds:(c.eliminatedId?[c.eliminatedId]:[]);
      const counts=Object.entries(c.effectiveCounts||{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
      return `<div class="history-item"><div class="kicker">Tribal Council ${c.number} — ${esc(c.tribeName||"")}</div>
        <h3>Eliminated: ${loserIds.map(id=>esc(player(id)?.name||"?")).join(" and ")}</h3>
        <div>${counts.map(([id,n])=>`${esc(player(id)?.name||"?")}: ${n}`).join(" &nbsp; • &nbsp; ") || "No effective votes"}</div>
        ${(c.idolImmunityIds&&c.idolImmunityIds.length)?`<div class="small" style="margin-top:6px">Idol protection: ${c.idolImmunityIds.map(id=>esc(player(id)?.name||"?")).join(", ")}</div>`:""}
        ${c.revoteCounts?`<div class="small" style="margin-top:6px">Revote: ${Object.entries(c.revoteCounts).filter(([,n])=>n>0).map(([id,n])=>`${esc(player(id)?.name||"?")}: ${n}`).join(" • ")}</div>`:""}
        ${c.resolution&&c.resolution!=="Vote"?`<div class="small">Resolved by: ${esc(c.resolution)}</div>`:""}
      </div>`;
    } else if(c.mode==="manual") {
      const loser=player(c.eliminatedId);
      return `<div class="history-item"><div class="kicker">Host Elimination</div>
        <h3>Eliminated: ${esc(loser?.name||"?")}</h3>
        <div class="small">Manual elimination — no Tribal Council votes were recorded.</div>
      </div>`;
    } else {
      const w=player(c.winnerId);
      const counts=Object.entries(c.rawCounts||{}).sort((a,b)=>b[1]-a[1]);
      return `<div class="history-item"><div class="kicker">Final Tribal Council</div>
        <h3>Winner: ${esc(w?.name||"?")} 🏆</h3>
        <div>${counts.map(([id,n])=>`${esc(player(id)?.name||"?")}: ${n}`).join(" &nbsp; • &nbsp; ")}</div>
        <div class="small">${esc(c.tieReason||"")}</div>
      </div>`;
    }
  }).join("");
  const challengeResults=(g.modernFlow?.records||[]).map(r=>`<div class="history-item"><h3>${esc(r.name)}</h3>
  ${r.scores?`<div class="small">${r.scores.map(x=>esc(x.name)+": "+x.total).join(" • ")}</div>`:""}
  ${r.winnerId?`<div>Winner: ${esc((r.stage<=7?tribe(r.winnerId):player(r.winnerId))?.name||"?")}</div>`:""}
  ${r.advantage?`<div class="small">Awarded: ${esc(r.advantage)}</div>`:""}
  ${r.skipped?`<div class="small">Skipped by host — no advantage awarded.</div>`:""}
  ${r.pairs?`<div class="small">${r.pairs.map(p=>p.ids.map(id=>esc(player(id)?.name||"?")).join(" vs. ")+" — "+esc(player(p.winnerId)?.name||"?")+" advances").join("<br>")}</div>`:""}
  ${r.eliminatedIds?.length?`<div>Eliminated: ${humanList(r.eliminatedIds.map(id=>esc(player(id)?.name||"?")))}</div>`:""}</div>`).join("");
  const changes=(g.tribeChanges||[]).map(c=>`<div class="history-item"><div class="kicker">${c.kind==="consolidate"?"Tribe consolidation":"Tribe reshuffle"}</div>
    <h3>${c.before.map(t=>t.playerIds.length).join(" / ")} → ${c.after.map(t=>t.playerIds.length).join(" / ")}</h3>
    <div class="small">${c.after.map(t=>`${esc(t.name)}: ${t.playerIds.map(id=>esc(player(id)?.name||"?")).join(", ")}`).join("<br>")}</div></div>`).join("");
  const overall=g.players.map(p=>({p,s:historicalStats(p.id)})).sort((a,b)=>a.p.name.localeCompare(b.p.name));
  app.innerHTML=header(g.name)+topbar("Game History")+`
    <div class="card">
      <h2>${g.winnerId?`🏆 Winner: ${esc(player(g.winnerId)?.name||"")}`:"Tribal Council History"}</h2>
      ${items||`<div class="small">No completed Tribal Councils yet.</div>`}
    </div>
    <div class="card">
      <div class="kicker">Guided challenge results</div>
      ${challengeResults||'<div class="small">No guided results yet.</div>'}
    </div>
    <div class="card">
      <div class="kicker">Tribe changes</div>
      ${changes||'<div class="small">No tribe changes yet.</div>'}
    </div>
    <div class="card">
      <div class="kicker">Historical Tiebreak Stats</div>
      <h3>Original-ballot targeting history</h3>
      ${overall.map(x=>`<div class="player"><span>${esc(x.p.name)}</span><span>${x.s.councilsWithVotes} targeted council${x.s.councilsWithVotes===1?"":"s"} • ${x.s.total} original effective vote${x.s.total===1?"":"s"}</span></div>`).join("")}
    </div>`;
}
function requestMainScreen(){
  if(!state.game) return;
  const c=state.current;
  if(c && (c.stage==="setup" || c.stage==="confirm")){
    if(!confirm("Cancel this pending Tribal Council and return to the Main Screen? No votes have been cast.")) return;
    state.current=null;
  } else if(c){
    const pin=prompt("Enter the host PIN to return to the Main Screen:");
    if(pin===null) return;
    if(pin!==state.game.hostPin) return alert("Incorrect host PIN.");
  }
  // Once voting has begun, returning to Main Screen preserves the current
  // Tribal Council so it can be resumed from the dashboard.
  state.screen="dashboard"; saveState(); render();
}
function goDashboard(){ requestMainScreen(); }
function emergencyClearCurrentCouncil(){
  const c=state.current;
  if(!c) return;
  const pin=prompt("Enter the host PIN for emergency recovery:");
  if(pin===null) return;
  if(pin!==state.game.hostPin) return alert("Incorrect host PIN.");
  const warning = c.stage==="setup"
    ? "Clear this pending Tribal Council and return to the normal Main Screen?"
    : "EMERGENCY RECOVERY ONLY: clear the current in-progress Tribal Council and discard its temporary votes/reveal state? This is not a normal game cancellation and should only be used if the app is stuck in a logic error.";
  if(!confirm(warning)) return;
  state.current=null;
  state.screen="dashboard";
  ballotSelections=[];
  saveState(); render();
}

function backupGame(){
  const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=(state.game.name||"survivor-game").replace(/[^a-z0-9]+/gi,"_").toLowerCase()+"_backup.json";
  a.click(); URL.revokeObjectURL(a.href);
}
function restoreGame(evt){
  const file=evt.target.files[0]; if(!file)return;
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const incoming=JSON.parse(reader.result);
      if(!incoming.game || !Array.isArray(incoming.game.players)) throw new Error();
      if(!confirm("Replace the current game with this backup?")) return;
      state=incoming; saveState(); render();
    }catch{ alert("That does not look like a valid Tribal Vote backup."); }
  };
  reader.readAsText(file);
}
function resetGame(){
  if(!confirm("Delete this entire game from the device? This cannot be undone unless you made a backup.")) return;
  localStorage.removeItem(STORAGE_KEY);
  state={version:1,game:null,screen:"setup",current:null};
  render();
}

if("serviceWorker" in navigator){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));
}
// Guided show run for the approved 14–23-player, three-tribe party.
const MODERN_GAMES = [
 {name:"Battlefront",seconds:180,type:"Advantage only",rules:"Each tribe privately allocates 30 chips across seven equal territories in three minutes. Write and lock all allocations, then place chips under the cups one tribe at a time without revealing others. Unique highest allocation wins a territory; tied highest is neutral. The most territories wins the Memory Advantage. No elimination."},
 {name:"Tribal Recall",seconds:10,type:"Tribal immunity",rules:"Three different face-down Ace–9 layouts. One active player per tribe at a time; reveal in ascending order until a mistake or completion. Reset all cards after a mistake. Inactive teammates cannot watch. When everyone finishes their attempt, allow ten seconds of verbal debrief, then rotate. Rank by completion."},
 {name:"Tower of Power",seconds:300,type:"Tribal immunity",rules:"Two equal wooden tower sets per tribe. Line up in fixed order. One block per person per turn; release it, then move to the back. Only the active builder touches blocks; everyone may talk. Once a block goes above table level, no new block may touch the table. New blocks may reinforce any level above the base. Restart or rebuild a collapse without stopping timer or rotation. Hands off at the buzzer; tallest freestanding tower wins."},
 {name:"Hidden Match",type:"Tribal immunity",rules:"15-minute overall limit. Confirmed matches count at timeout. One shared 4×4 layout of face-down cards; matching cards go directly on top. Everyone watches and hears feedback. Active tribe places two cards in 20 seconds. Both right: two points, continue. Neither right: return both, pass. One right: identify it; correct earns one point and continue, wrong returns both and passes. Matched cards stay. Final single card goes to the preceding match's tribe."},
 {name:"Think Different",seconds:45,type:"Tribal immunity",rules:"Five categories, up to five distinct answers per tribe in 45 seconds. Lock all lists privately before reading aloud. Answers shared by multiple tribes are cancelled; every remaining valid answer earns one point. Fewer than five answers is fine."},
 {name:"Mind Meld",type:"Tribal immunity",rules:"One shared word chain. Host supplies two unrelated words. Each tribe sends a rotating pair; think for five seconds then simultaneously say a connecting word, without discussion or signalling. Next tribe riffs on the preceding pair of words; do not repeat either. Exact match wins a point. Up to three rounds, two minutes each, rotate starting tribe. First to two wins; tied leaders play sudden death."},
 {name:"Eagle Eye",seconds:90,type:"Tribal immunity",rules:"Give each tribe the same two legal-size pictures, with ten differences. Work together; one marker circles differences on the modified image. 90 seconds; +1 correct, −1 incorrect. Raise your hand and put down the marker when finished; the other tribe plays until it finishes or time expires. Highest score wins; if tied, the first to submit wins (if neither finishes early, draw cards)."},
 {name:"Tribal Shuffle",type:"Tribal immunity",rules:"Two tribes of six. One poker chip per player per round, alternating tribes. Slide from the shooting line toward scoring zones 1–5; knock other chips freely. Off-table = 0; straddling a line = lower value. Score final positions only. Two rounds, reverse starting tribe, sum scores."},
 {name:"Minority Rules",type:"Individual immunity",rules:"Five rounds: privately select A, B or C at the tablet. Once everyone locks in, reveal together. The unique smallest non-empty group earns one point per player; tied smallest groups score zero. Twenty seconds of negotiation between rounds, no discussion during selections. Highest total wins immunity."},
 {name:"Against the Clock",type:"Direct elimination",rules:"Choose a partner in 30 seconds. Each player independently starts and stops a concealed stopwatch, trying to record exactly 10.00 seconds. Silent counting only; no watching the display or partner. The host checks each matchup immediately; closer to 10.00 seconds advances, the other player is eliminated. Replay an exact tie. No Tribal Council."},
 {name:"Ping Pong Pedestal",type:"Individual immunity",rules:"Five players balance a ping-pong ball on an extended paddle. One hand, no supporting arm, touching or bouncing the ball. Dropping it or lowering the arm eliminates you from the challenge only. Last remaining wins individual immunity; all five vote, but only the four non-immune players can receive votes. Last chance to play an idol."},
 {name:"Final Stand",type:"Final-four elimination",rules:"Ping Pong winner selects two of the other three for a shared wooden tower duel. The winner and unselected player are safe. Alternate turns, one hand, remove one eligible block and place on top. Whoever causes collapse is eliminated."},
 {name:"Final Tribal Council",type:"Jury vote",rules:"Three finalists give 60-second pitches in randomized order; no interruptions. Every eliminated player privately votes for a winner. Existing historical jury tiebreak rules apply."}
];
// Preserve v5.2 schedules for already saved games; fresh games use v5.3.
const LEGACY_MODERN_COUNCILS = {
 16:[0,0,0,1,1,1,1,1],17:[0,0,1,1,1,1,1,1],18:[0,1,1,1,1,1,1,1],19:[0,1,1,2,1,1,1,1],
 20:[0,1,1,2,2,1,1,1],21:[0,1,2,2,2,1,1,1],22:[0,2,2,2,2,1,1,1],23:[0,2,2,2,2,2,1,1]
};
const MODERN_COUNCILS = {...LEGACY_MODERN_COUNCILS,16:[0,1,0,1,1,0,1,1],17:[0,1,0,1,1,1,1,1],
 14:[0,1,0,1,null,null,0,1],15:[0,1,0,1,null,null,1,1]};
function councilSchedule(g=state.game){return (g?.modernFlow?.scheduleVersion>=53?MODERN_COUNCILS:LEGACY_MODERN_COUNCILS)[currentPartyPlan(g)?.start];}
function omittedModernStage(stage){return stage<8&&councilSchedule()?.[stage]===null;}
function modernChallengeStages(){return Array.from({length:12},(_,i)=>i).filter(i=>!omittedModernStage(i));}
const ADVANTAGES={0:{field:"advantageTribeId",name:"Memory Advantage"},1:{field:"recallWinnerId",name:"15-second Tower head start"},2:{field:"towerWinnerId",name:"Private Hidden Match clue"},5:{field:"mindWinnerId",name:"10-second Eagle Eye head start"},6:{field:"eagleWinnerId",name:"Last shot in both Tribal Shuffle rounds"}};
function isAdvantageStage(stage=modernFlow()?.stage){return !!ADVANTAGES[stage]&&councilSchedule()?.[stage]===0;}

const THINK_CATEGORIES=["European countries","Household appliances","Months of the year","Car brands","Canadian provinces and territories"];
function modernFlow(){return state.game?.modernFlow||null;}
function createModernFlow(){return {schema:5,scheduleVersion:54,stage:0,records:[],draft:{},pending:null,advantageTribeId:null,pingWinnerId:null};}
function canEnableModern(g=state.game){return !!currentPartyPlan(g)&&!g.modernFlow&&g.phase==="PREMERGE"&&!g.councils.length&&!g.tribalRound&&!state.current&&g.players.every(p=>p.status==="ACTIVE");}
function enableModernFlow(){if(!canEnableModern())return;state.game.modernFlow=createModernFlow();state.screen="flow";saveState();render();}
function modernGame(){return MODERN_GAMES[modernFlow()?.stage??0];}
function modernRules(){
 const rules=modernGame().rules;
 if(eagleHeadStart())return rules.replace("90 seconds;","100 seconds for the head-start tribe, 90 seconds for the other tribe;");
 if(modernFlow()?.stage===7&&shuffleAdvantageId())return rules.replace("reverse starting tribe","the Eagle Eye winner shoots second (and therefore last) in both rounds");
 return rules;
}
function modernActive(){return state.game.players.filter(p=>p.status==="ACTIVE");}
function modernCouncilCount(){return councilSchedule()?.[modernFlow()?.stage]??0;}
function modernExpectedCount(stage=modernFlow().stage){
 const initial=currentPartyPlan().start;
 if(stage<=8)return initial-councilSchedule().slice(0,stage).reduce((a,b)=>a+(b??0),0);
 return [null,null,null,null,null,null,null,12,11,10,5,4,3][stage];
}
function modernDraft(){const f=modernFlow();return (f.draft||={});}
function modernCommitRecord(extra){
 const f=modernFlow(),g=state.game;
 const membership=snapshotTribes(g);
 const rows=extra.scores||[],loss=new Set(extra.losingTribeIds||[]);
 let winningTribeIds=[];
 if(f.stage<=7){
  if(extra.winnerId)winningTribeIds=[extra.winnerId];
  else if(rows.length){const value=r=>r.rankValue??r.total,top=f.stage===1?Math.min(...rows.map(value)):Math.max(...rows.map(value));winningTribeIds=rows.filter(r=>value(r)===top&&!loss.has(r.id)).map(r=>r.id);}
 }
 f.records.push({stage:f.stage,name:modernGame().name,at:Date.now(),membership,winningTribeIds,...extra});
}
function modernAdvance(){const f=modernFlow();do{f.stage++;}while(omittedModernStage(f.stage));f.draft={};f.pending=null;state.current=null;state.screen="flow";saveState();render();}
function canSkipAdvantage(){
 const f=modernFlow();return !!f&&isAdvantageStage()&&modernGuard()&&(f.stage!==0||f.lobbyShown);
}
function skipAdvantageChallenge(){
 if(!canSkipAdvantage())return;
 if(prompt("Host PIN to skip this advantage challenge:")!==state.game.hostPin)return alert("Incorrect PIN.");
 if(!confirm("Skip "+modernGame().name+"? No advantage will be awarded and the elimination schedule stays the same."))return;
 const f=modernFlow();f[ADVANTAGES[f.stage].field]=null;
 modernCommitRecord({skipped:true});modernAdvance();
}
function modernGuard(){
 const f=modernFlow(),g=state.game;
 if(!f||state.current||f.pending||f.draft?.eagleReview||omittedModernStage(f.stage)||tribeTransitionStatus())return false;
 if(activePlayers().length!==(f.stage===9?10-(f.draft?.pairs||[]).filter(p=>p.loserId&&player(p.loserId)?.status==="ELIMINATED").length:modernExpectedCount()))return false;
 if(f.stage<=7 && g.phase!=="PREMERGE")return false;
 if(f.stage>=8 && f.stage<=11 && g.phase!=="MERGED")return false;
 if(f.stage>=12 && g.phase!=="FINAL")return false;
 const requiredTribes=f.stage<=4?3:f.stage===5?(currentPartyPlan().start===23?3:2):f.stage<=7?2:null;
 if(requiredTribes&&g.tribes.length!==requiredTribes)return false;
 return true;
}
function renderModernFlow(){
 const f=modernFlow(),g=state.game,stage=f.stage,game=modernGame(),challengeStages=modernChallengeStages();
 if(g.winnerId){state.screen="history";saveState();return render();}
 if(state.current){state.screen="dashboard";saveState();return render();}
 const transition=tribeTransitionStatus();
 let body="";
 if(stage===0&&!f.lobbyShown&&!f.pending&&!transition&&!f.records.length){
   body=renderTribeLobby();
 }else if(eagleAdvantageReview()){
   body=`<div class="card"><div class="kicker">Advantage result</div><h2>Eagle Eye</h2><div class="notice"><strong>${esc(tribe(f.eagleWinnerId).name)} wins!</strong> They shoot last in both rounds of Tribal Shuffle. No elimination.</div>${scoreBoard(f.draft.locked.rows)}${renderEagleRevealControls()}<button class="btn primary large" onclick="finishEagleAdvantage()">Continue to Tribal Shuffle</button><button class="btn ghost" onclick="correctEagleAdvantage()">Correct Result</button></div>`;
 }else if(f.pending){
   const p=f.pending, next=p.tribeIds[p.completed.length];
   body=`<div class="card"><h2>Tribal Council</h2><p>${esc(game.name)} results are locked. ${p.completed.length} of ${p.tribeIds.length} councils complete.</p>
     <div class="notice"><strong>Next:</strong> ${next==="MERGED"?esc(g.mergedTribeName):esc(tribe(next)?.name||"Tribe")}${p.immuneId?` — ${esc(player(p.immuneId)?.name||"")} immune`:""}</div>
     ${stage===6&&p.completed.length===0?renderEagleRevealControls():""}
     <button class="btn primary large" onclick="startModernCouncil()">Begin Next Tribal Council</button>
     ${p.completed.length===0?`<button class="btn ghost" onclick="correctModernResult()">Correct Result Before Voting</button>`:""}</div>`;
 }else if(transition){
   body=`<div class="card">${renderTribalRoundStatus(null,transition)}<p class="small">Complete this transition before starting ${esc(game.name)}. The challenge order is unchanged.</p></div>`;
 }else if(!modernGuard()){
   body=`<div class="card"><div class="notice warning"><strong>Host check required.</strong> The show run expects ${modernExpectedCount()} players and the scheduled tribe configuration at this stage; ${activePlayers().length} players are currently active. No result will be recorded until the roster and stage agree.</div><p>Return to the main screen, restore a backup if necessary, or use the host roster tools before any results are locked.</p></div>`;
 }else{
   body=`<div class="card"><div class="kicker">${esc(isAdvantageStage(stage)?"Advantage only":game.type)}</div><h2>${esc(game.name)}</h2><p>${esc(modernRules())}</p>${stage===1&&f.advantageTribeId?`<div class="notice"><strong>Memory Advantage:</strong> Privately show ${esc(tribe(f.advantageTribeId)?.name||"the winning tribe")} the Ace and 2 positions, then turn both cards face down before the start.</div>`:""}${stage<8?`<div class="notice"><strong>${modernCouncilCount()===0?"No elimination — advantage challenge":modernCouncilCount()+" losing tribe"+(modernCouncilCount()===1?"":"s")+" attend separate Tribal Councils"}</strong>${modernCouncilCount()===0?" — "+esc(advantageName(stage))+" for the winner.":"; one player eliminated per council."}</div>`:""}</div>`;
   if(stage===0&&!(f.scheduleVersion>=53)&&currentPartyPlan().start<=17)body+=`<div class="notice warning">This saved game uses the previous challenge schedule. Start a fresh game to use the revised v5.3 schedule.</div>`;
   if([0,1,2,4,6,10].includes(stage)||(stage===3&&modernDraft().manualHidden))body+=renderModernTimer(game);
   if(stage===0&&!modernDraft().locked)body+=`<details class="card"><summary>Prepare Eagle Eye answer key in advance</summary>${renderEagleKeySetup(true)}</details>`;
   if(stage===1)body+=renderRecallSetup();
   if(stage===2&&f.recallWinnerId)body+=`<div class="notice"><strong>Head start:</strong> ${esc(tribe(f.recallWinnerId).name)} begins 15 seconds earlier. Start the 5:15 timer; all other tribes join at 5:00.</div>`;
   if(stage===6&&f.mindWinnerId)body+=`<div class="notice"><strong>Head start:</strong> ${esc(tribe(f.mindWinnerId).name)} starts first when the 1:40 timer begins. The other tribe starts when the timer reaches 1:30. Both stop at zero (unless they finish early).</div>`;
   if(stage===7&&shuffleAdvantageId())body+=`<div class="notice"><strong>Last-shot advantage:</strong> ${esc(tribe(shuffleAdvantageId()).name)} shoots second in both rounds, taking the final shot each time.</div>`;
   if(stage<=7)body+=renderModernScores();
   else if(stage===8)body+=renderMinority();
   else if(stage===9)body+=renderClockDuels();
   else if(stage===10)body+=renderPingWinner();
   else if(stage===11)body+=renderFinalStand();
   else body+=renderModernJury();
   if(canSkipAdvantage())body+=`<div class="card"><button class="btn ghost" onclick="skipAdvantageChallenge()">Skip Advantage Challenge</button><p class="small">Optional host action. No advantage awarded and no player eliminated.</p></div>`;
 }
 app.innerHTML=header(g.name)+topbar("Guided Show Run")+`<div class="card"><div class="statgrid"><div class="stat"><span class="small">${stage===12?"Final event":"Challenge"}</span><strong>${stage===12?"Jury":(challengeStages.indexOf(stage)+1)+" / "+challengeStages.length}</strong></div><div class="stat"><span class="small">Players remaining</span><strong>${activePlayers().length}</strong></div><div class="stat"><span class="small">Stage</span><strong>${esc(stage===0&&!f.lobbyShown&&!f.records.length?"Meet the Tribes":game.name)}</strong></div></div><div class="show-progress"><div style="width:${stage===12?100:Math.min(100,challengeStages.indexOf(stage)/challengeStages.length*100)}%"></div></div></div>`+body+
 `<div class="actions"><button class="btn ghost" onclick="requestMainScreen()">Return to Main Screen</button><button class="btn ghost" onclick="showHistory()">Game History</button></div><footer>Guided Party Flow • Build ${BUILD_VERSION}</footer>`;
 updateModernTimerDisplay();
}
function modernScoreConfig(){
 const stage=modernFlow().stage,g=state.game,adv=modernCouncilCount()===0;
 if(stage===0)return {rows:g.tribes,cols:["Territories captured"],max:[7],min:[0],integer:true,higher:true,totalCap:7,selectWinner:true};
 if(stage===1)return {rows:g.tribes,cols:["Finish rank (1 = first)"],max:[g.tribes.length],min:[1],integer:true,higher:false,selectWinner:adv};
 if(stage===2)return {rows:g.tribes,cols:["Standing height (cm)"],max:[10000],min:[0],integer:false,higher:true,selectWinner:adv};
 if(stage===3)return {rows:g.tribes,cols:["Matched-card points"],max:[16],min:[0],integer:true,higher:true,totalCap:16};
 if(stage===4)return {rows:g.tribes,cols:THINK_CATEGORIES,max:[5,5,5,5,5],min:[0,0,0,0,0],integer:true,higher:true};
 if(stage===5)return {rows:g.tribes,cols:["Rounds won"],max:[3],min:[0],integer:true,higher:true,selectWinner:adv};
 if(stage===6)return {rows:g.tribes,cols:["Correct differences","Incorrect marks"],max:[10,10000],min:[0,0],integer:true,higher:true,eagle:true,selectWinner:adv};
 if(stage===7)return {rows:g.tribes,cols:["Round 1","Round 2"],max:[30,30],min:[0,0],integer:true,higher:true};
 throw new Error("Invalid score stage");
}
function scoreDraft(){const d=modernDraft();return (d.scores||={});}
function setModernScore(id,i,value){
 const f=modernFlow(),d=modernDraft(),conf=modernScoreConfig();
 if(f.pending||d.locked||!conf.rows.some(r=>r.id===id)||i<0||i>=conf.cols.length)return;
 (scoreDraft()[id]||=[])[i]=value;saveState();
}
function renderModernScores(){
 const conf=modernScoreConfig(),d=modernDraft(),data=scoreDraft(),stage=modernFlow().stage;
 if(d.locked)return renderModernRanking(d.locked, d.tiedChoice||[]);
 if(stage===0&&!d.battlefrontManual)return renderBattlefrontAllocations();
 if(stage===3&&!d.manualHidden)return renderHiddenGame();
 if(stage===4&&!d.manualThink)return renderThinkGame();
 if(stage===5&&!d.manualMind)return renderMindGame();
 if(stage===7&&!d.manualShuffle)return renderShuffleGame();
 return (stage===3?renderHiddenMatchKey():"")+`<div class="card"><h3>Record challenge results</h3>${stage===0?`<button class="btn ghost" onclick="switchBattlefrontMode(false)">Enter Full Territory Allocations Instead</button>`:""}${stage===4?"<p class='small'>Enter each tribe’s score after manually cancelling duplicate answers. Reset the 45-second timer for each new category.</p>":stage===3?"<p class='small'>Use the physical board; enter the final point total for each tribe.</p>":stage===7?"<p class='small'>Use six shots per tribe each round. Follow the starting order shown above; normally reverse which tribe shoots first, unless the Eagle Eye last-shot advantage was earned.</p>":""}
 ${conf.cols.map((col,i)=>`<div class="setup-tribe"><h3>${esc(col)}</h3>${stage===4?renderThinkKey(i):""}<div class="score-grid">${conf.rows.map(r=>`<label class="score-field">${esc(r.name)}<input type="number" inputmode="${conf.integer?"numeric":"decimal"}" min="${conf.min[i]}" max="${conf.max[i]}" step="${conf.integer?1:"any"}" value="${esc(data[r.id]?.[i]??"")}" oninput="setModernScore('${r.id}',${i},this.value)" aria-label="${esc(r.name+" "+col)}"></label>`).join("")}</div></div>`).join("")}
 ${stage===6?renderEagleTimes():""}<button class="btn primary large" onclick="lockModernScores()">Calculate Results</button></div>`;
}
function switchBattlefrontMode(manual){if(modernFlow()?.stage!==0||modernDraft().locked)return;modernDraft().battlefrontManual=!!manual;saveState();render();}
let hiddenKeyVisible=false;
const HIDDEN_DECK=["A","K","Q","J"].flatMap(rank=>["♠","♥","♦","♣"].map(suit=>rank+suit));
function renderHiddenMatchKey(){
 const d=modernDraft();
 return `<div class="card"><h3>Private host answer key</h3><p class="small">Use the four Aces, Kings, Queens and Jacks. Arrange the face-down cards in four rows of four; the numbers refer to positions, no printed grid needed. The key stays fixed for this game.</p>
 ${d.hiddenKey?`<button class="btn secondary" onclick="toggleHiddenKey()">${hiddenKeyVisible?"Hide Answer Key":"Show Host-Only Answer Key"}</button>${hiddenKeyVisible?`<div class="hidden-grid">${d.hiddenKey.map((c,i)=>`<div class="hidden-card"><span>${i+1}</span><strong style="color:${c.includes("♥")||c.includes("♦")?"#ad2424":"#211b12"}">${esc(c)}</strong></div>`).join("")}</div>`:""}`:`<button class="btn primary" onclick="generateHiddenKey()">Generate Random Key</button>`}
 ${d.hiddenKey&&hiddenKeyVisible&&modernFlow().towerWinnerId?`<div class="notice">Privately show ${esc(tribe(modernFlow().towerWinnerId).name)}: ${esc(d.hiddenKey[0])}, position 1. They may use the clue on any turn before another tribe matches it; normal rules apply.</div>`:""}
 <p class="small">Keep the key hidden from players. The host checks physical placements and records tribe point totals below.</p></div>`;
}
function generateHiddenKey(){
 if(modernFlow()?.stage!==3||modernDraft().hiddenKey||!modernGuard())return;
 modernDraft().hiddenKey=shuffled(HIDDEN_DECK);hiddenKeyVisible=true;saveState();render();
}
function toggleHiddenKey(){if(modernFlow()?.stage!==3)return;hiddenKeyVisible=!hiddenKeyVisible;render();}
function computeModernScores(conf,values){
 const totals=[];
 for(const r of conf.rows){
  const arr=conf.cols.map((_,i)=>{const raw=values[r.id]?.[i];return raw!==undefined&&raw!==null&&String(raw).trim()!==""?Number(raw):NaN;});
  if(arr.some((v,i)=>!Number.isFinite(v)||v<conf.min[i]||v>conf.max[i]||(conf.integer&&!Number.isInteger(v))))throw new Error("Enter a valid score for every player or tribe in every column.");
  const total=conf.eagle?arr[0]-arr[1]:arr.reduce((a,b)=>a+b,0);
  totals.push({id:r.id,name:r.name,total,values:arr});
 }
 if(conf.totalCap!==undefined&&totals.reduce((a,r)=>a+r.total,0)>conf.totalCap)throw new Error("Scores exceed the total points available for this challenge.");
 return totals;
}
function selectionForScores(rows,k,best,higher){
 const sign=(best===higher)?-1:1;
 const value=r=>r.rankValue??r.total;
 const sorted=[...rows].sort((a,b)=>sign*(value(a)-value(b)));
 const cutoff=value(sorted[k-1]);
 const fixed=sorted.filter(r=>sign*(value(r)-cutoff)<0).map(r=>r.id);
 const boundary=sorted.filter(r=>value(r)===cutoff).map(r=>r.id);
 const slots=k-fixed.length;
 return {rows:sorted,fixed:boundary.length===slots?[...fixed,...boundary]:fixed,tied:boundary.length>slots?boundary:[],slots:boundary.length>slots?slots:0,selectWinner:best};
}
function lockModernScores(){
 if(!modernGuard())return;
 const conf=modernScoreConfig();
 let rows;try{rows=computeModernScores(conf,scoreDraft());}catch(e){return alert(e.message);}
 lockModernRanking(rows,conf.selectWinner?1:modernCouncilCount(),!!conf.selectWinner,conf.higher);
}
function lockModernRanking(rows,k,best,higher){
 if(!modernGuard()||!k||k>rows.length)return;
 const d=modernDraft();d.locked=selectionForScores(rows,k,best,higher);d.tiedChoice=[];saveState();render();
}
function renderModernRanking(r,choice){
 const group=r.selectWinner?"winner":"losing tribe"+((r.fixed.length+r.slots)>1?"s":"");
 const territories=modernFlow().stage===0&&!modernDraft().battlefrontManual&&r.rows.every(x=>x.values.length===7)?Array.from({length:7},(_,i)=>{const max=Math.max(...r.rows.map(x=>x.values[i])),top=r.rows.filter(x=>x.values[i]===max);return "Territory "+(i+1)+": "+(top.length===1?top[0].name:"Unclaimed");}):[];
 return `<div class="card"><h3>Calculated standings</h3>${territories.length?`<div class="small">${territories.map(esc).join(" • ")}</div>`:""}${[...r.rows].sort((a,b)=>modernFlow().stage===1?a.total-b.total:b.total-a.total).map(x=>`<div class="player"><span>${esc(x.name)}</span><strong>${x.total}</strong></div>`).join("")}
 ${r.tied.length?`<div class="notice warning"><strong>Relevant tie:</strong> ${modernFlow().stage===6?"Use the observed finish order; if neither tribe submitted early, draw cards.":"Resolve the tied position in person (highest card wins immunity; lowest attends council, Ace high; redraw equal ranks)."} Then select exactly ${r.slots} of the tied contestant${r.tied.length===1?"":"s"} as the ${group}. Ties that do not affect immunity or elimination need not be broken.</div><div class="vote-grid">${r.tied.map(id=>`<button class="vote-btn ${choice.includes(id)?"selected":""}" onclick="toggleModernTie('${id}')">${esc(r.rows.find(x=>x.id===id).name)}</button>`).join("")}</div>`:""}
 <div class="notice"><strong>Result:</strong> ${humanList([...r.fixed,...choice].map(id=>esc(r.rows.find(x=>x.id===id)?.name||"?")))||"Awaiting tiebreak"}</div>
 <div class="actions"><button class="btn ghost" onclick="editModernScores()">Edit Results</button><button class="btn primary" ${choice.length!==r.slots?"disabled":""} onclick="commitModernRanking()">Confirm Result</button></div></div>`;
}
function toggleModernTie(id){const d=modernDraft(),r=d.locked;if(d.eagleReview||!r||!r.tied.includes(id))return;const c=d.tiedChoice||=[];if(c.includes(id))d.tiedChoice=c.filter(x=>x!==id);else if(c.length<r.slots)c.push(id);saveState();render();}
function editModernScores(){const d=modernDraft();if(d.eagleReview)return;delete d.locked;delete d.tiedChoice;saveState();render();}
function commitModernRanking(){
 if(!modernGuard())return;const f=modernFlow(),d=modernDraft(),r=d.locked;if(!r)return;
 const choice=d.tiedChoice||[];if(choice.length!==r.slots||new Set(choice).size!==choice.length||choice.some(x=>!r.tied.includes(x)))return;
 const ids=[...r.fixed,...choice];
 if(isAdvantageStage(f.stage)){
  if(ids.length!==1||!r.selectWinner||!state.game.tribes.some(t=>t.id===ids[0]))return alert("Invalid advantage winner.");
  f[ADVANTAGES[f.stage].field]=ids[0];modernCommitRecord({scores:r.rows,winnerId:ids[0],advantage:advantageName(f.stage),allocations:f.stage===0?d.battlefrontAllocations:undefined,battlefrontRounds:d.battlefrontRounds,mindHistory:f.stage===5?d.mind?.history:undefined,tiebreakIds:choice});
  if(f.stage===6){d.eagleReview=true;saveState();render();return;}
  modernAdvance();return;
 }
 if(f.stage<=7){
  if(ids.length!==modernCouncilCount()||ids.some(id=>!tribeActivePlayers(id).length))return alert("The recorded losing tribes are invalid.");
  modernCommitRecord({scores:r.rows,losingTribeIds:ids,tiebreakIds:choice,hiddenAnswerKey:f.stage===3?d.hiddenKey:undefined,mindHistory:f.stage===5?d.mind?.history:undefined,hiddenGuesses:f.stage===3?d.hiddenGame?.guesses:undefined});queueModernCouncils(ids,null);return;
 }
 modernCommitRecord({scores:r.rows,winnerId:ids[0],tiebreakIds:choice,choices:f.stage===8?d.minority:undefined});queueModernCouncils(["MERGED"],ids[0]);
}
function queueModernCouncils(ids,immuneId){
 const f=modernFlow(),g=state.game;
 f.pending={tribeIds:[...ids],completed:[],immuneId:immuneId||null};
 if(ids[0]!=="MERGED")g.tribalRound={expectedCouncils:ids.length,completedTribeIds:[],startedAt:Date.now()};
 saveState();render();
}
function correctModernResult(){
 const f=modernFlow(),g=state.game,p=f?.pending;
 if(!p||state.current||p.completed.length)return;
 if(prompt("Enter host PIN to correct the unvoted result:")!==g.hostPin)return;
 if(!confirm("Unlock this challenge result? No votes have been cast."))return;
 f.records.pop();f.pending=null;g.tribalRound=null;delete f.draft.locked;delete f.draft.tiedChoice;delete f.draft.eagleReveal;
 if(f.stage===10)f.pingWinnerId=null;
 saveState();render();
}
function startModernCouncil(){
 const f=modernFlow(),p=f?.pending,g=state.game;if(!p||state.current)return;
 const id=p.tribeIds[p.completed.length];if(!id)return;
 const ps=id==="MERGED"?modernActive():tribeActivePlayers(id),immuneId=p.immuneId;
 if(ps.length<2||immuneId&&!ps.some(x=>x.id===immuneId))return alert("Invalid Tribal Council roster. Restore a backup or correct the host setup.");
 delete f.draft.eagleReveal;
 state.current={mode:"elimination",eliminationCount:1,tribeId:id,tribeName:id==="MERGED"?g.mergedTribeName:tribe(id).name,voterIds:ps.map(x=>x.id),targetIds:ps.map(x=>x.id),immunityIds:immuneId?[immuneId]:[],idolImmunityIds:[],votes:{},voterIndex:0,justRecorded:false,stage:"setup",revealOrder:[],revealIndex:0,revealCounts:{},announced:false,startedAt:Date.now(),modernStage:f.stage,flowSource:modernGame().name};
 state.screen="councilSetup";saveState();render();
}
function finishModernCouncil(c,loserIds){
 const f=modernFlow(),g=state.game,p=f?.pending;
 if(!p||p.tribeIds[p.completed.length]!==c.tribeId||c.modernStage!==f.stage)throw new Error("Invalid guided council completion");
 p.completed.push(c.tribeId);
 const record=f.records[f.records.length-1];(record.eliminatedIds||=[]).push(...loserIds);
 state.current=null;
 if(p.completed.length===p.tribeIds.length){g.tribalRound=null;modernAdvance();}
 else{state.screen="flow";saveState();render();}
}
function minorityDraft(){const d=modernDraft();return (d.minority||=Array.from({length:5},()=>({})));}
function setMinorityChoice(round,id,value){
 const f=modernFlow(),d=modernDraft();if(f.stage!==8||d.locked||f.pending||round<0||round>4||!modernActive().some(p=>p.id===id)||!["","A","B","C"].includes(value))return;
 minorityDraft()[round][id]=value;saveState();
}
function scoreMinority(round,ids){
 if(!ids.every(id=>["A","B","C","SKIP"].includes(round[id])))return null;
 const counts={A:0,B:0,C:0};ids.forEach(id=>{if(round[id]!=="SKIP")counts[round[id]]++;});
 const nonempty=Object.keys(counts).filter(c=>counts[c]>0);
 const min=Math.min(...nonempty.map(c=>counts[c])),least=nonempty.filter(c=>counts[c]===min);
 return {counts,winning:least.length===1?least[0]:null,points:Object.fromEntries(ids.map(id=>[id,least.length===1&&round[id]===least[0]?1:0]))};
}
function showMinorityRound(i){if(i>=0&&i<5){modernDraft().minorityRound=i;saveState();render();}}
function checkMinorityRound(){const i=modernDraft().minorityRound||0;if(!scoreMinority(minorityDraft()[i],modernActive().map(p=>p.id)))return alert("Record all players’ revealed selections first.");saveState();render();}
function lockMinorityRanking(){
 if(!modernGuard())return;const ps=modernActive(),ids=ps.map(p=>p.id),rounds=minorityDraft().map(r=>scoreMinority(r,ids));if(rounds.some(r=>!r))return alert("All five rounds must have complete choices.");
 const rows=ps.map(p=>({id:p.id,name:p.name,total:rounds.reduce((sum,r)=>sum+r.points[p.id],0),values:rounds.map(r=>r.points[p.id])}));
 lockModernRanking(rows,1,true,true);
}
function clockPairs(){return modernDraft().pairs||[];}
function makeClockPairs(){
 if(!modernGuard()||modernFlow().stage!==9||clockPairs().length)return;
 const ids=shuffled(modernActive().map(p=>p.id));if(ids.length!==10)return;
 modernDraft().pairs=Array.from({length:5},(_,i)=>({ids:ids.slice(i*2,i*2+2),winnerId:null,loserId:null}));
 saveState();render();
}
function finishClockDuels(){
 if(modernFlow()?.stage!==9)return;const pairs=clockPairs();
 if(pairs.length!==5||!pairs.every(p=>p.winnerId&&p.loserId&&player(p.loserId)?.status==="ELIMINATED")||modernActive().length!==5)return;
 modernCommitRecord({pairs:pairs.map(p=>({ids:[...p.ids],winnerId:p.winnerId,loserId:p.loserId})),eliminatedIds:pairs.map(p=>p.loserId)});
 modernAdvance();
}
function renderFinalStand(){
 const f=modernFlow(),d=modernDraft(),eligible=modernActive().filter(p=>p.id!==f.pingWinnerId);
 return `<div class="card"><h3>${esc(player(f.pingWinnerId)?.name||"The Ping Pong winner")} chooses the duelists</h3>${d.duelIds?.length===2?`<div class="notice">${d.duelIds.map(id=>esc(player(id).name)).join(" vs. ")}<br>Safe: ${modernActive().filter(p=>!d.duelIds.includes(p.id)).map(p=>esc(p.name)).join(", ")}</div><label>Who collapsed the tower?</label><select id="modernJengaLoser">${selectOptions(d.duelIds.map(player),"","Choose loser…")}</select><button class="btn danger large" onclick="finishModernFinalStand()">Confirm Final Elimination</button><button class="btn ghost" onclick="correctModernDuelists()">Correct Competitors</button>`:`
 <label>Competitor 1</label><select id="modernJenga1">${selectOptions(eligible)}</select>
 <label>Competitor 2</label><select id="modernJenga2">${selectOptions(eligible)}</select>
 <button class="btn primary large" onclick="lockModernDuelists()">Lock In Competitors</button>`}</div>`;
}
function correctModernDuelists(){if(modernGuard()&&modernFlow().stage===11&&confirm("Unlock the duelists for correction?")){delete modernDraft().duelIds;saveState();render();}}
function lockModernDuelists(){
 if(!modernGuard()||modernFlow().stage!==11)return;const ids=[document.getElementById("modernJenga1")?.value,document.getElementById("modernJenga2")?.value];
 if(new Set(ids).size!==2||ids.some(id=>id===modernFlow().pingWinnerId||!modernActive().some(p=>p.id===id)))return alert("Choose two different eligible competitors.");
 modernDraft().duelIds=ids;saveState();render();
}
function finishModernFinalStand(){
 if(!modernGuard()||modernFlow().stage!==11)return;const id=document.getElementById("modernJengaLoser")?.value,d=modernDraft();if(!d.duelIds?.includes(id))return alert("Select the player who collapsed the tower.");
 if(!confirm("Eliminate "+player(id).name+"?"))return;
 modernCommitRecord({duelIds:d.duelIds,winnerId:d.duelIds.find(x=>x!==id),eliminatedIds:[id]});eliminateFlowPlayers([id],"Final Stand");modernActive().forEach(p=>p.status="FINALIST");state.game.phase="FINAL";modernAdvance();
}
function modernTimer(){return modernDraft().timer||=( {duration:defaultModernSeconds(),remaining:defaultModernSeconds(),deadline:null} );}
function timerSeconds(t){return t.deadline===null?t.remaining:Math.max(0,Math.ceil((t.deadline-Date.now())/1000));}
function renderModernTimer(){
 const t=modernTimer();return `<div class="card timer-card"><div class="timer-heading"><h3>Challenge timer</h3><span class="small">Optional host control</span></div><div id="modernTimerDisplay" class="timer-display">00:00</div><div class="score-grid"><label>Duration (seconds)<input id="modernTimerDuration" type="number" value="${t.duration}" min="0" max="7200" step="1" ${t.deadline!==null||eagleHeadStart()?"disabled":""} onchange="setModernTimerDuration(this.value)"></label></div><div class="actions"><button id="modernTimerToggle" class="btn primary" onclick="toggleModernTimer()">Start</button><button class="btn secondary" onclick="resetModernTimer()">Reset</button></div><div class="small">The timer never advances the game or eliminates a player automatically.</div></div>`;
}
function setModernTimerDuration(value){const t=modernTimer(),n=Number(value);if(eagleHeadStart()||!Number.isInteger(n)||n<0||n>7200||t.deadline!==null)return;Object.assign(t,{duration:n,remaining:n});saveState();updateModernTimerDisplay();}
function toggleModernTimer(){const t=modernTimer();if(t.deadline!==null){t.remaining=timerSeconds(t);t.deadline=null;}else if(t.remaining>0)t.deadline=Date.now()+t.remaining*1000;saveState();render();}
function resetModernTimer(){const t=modernTimer();t.remaining=t.duration;t.deadline=null;saveState();render();}
function updateModernTimerDisplay(){
 const el=document.getElementById("modernTimerDisplay");if(!el||!modernFlow())return;
 const t=modernTimer(),n=timerSeconds(t);
 if(n===0&&t.deadline!==null){t.deadline=null;t.remaining=0;saveState();}
 el.classList?.toggle("last-seconds",n<=5);
 el.textContent=String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
 const button=document.getElementById("modernTimerToggle"),input=document.getElementById("modernTimerDuration");
 if(button){button.textContent=t.deadline!==null?"Pause":"Start";button.disabled=t.deadline===null&&n===0;}
 if(input)input.disabled=t.deadline!==null||eagleHeadStart();
}

function openModernFlow(){hiddenKeyVisible=false;if(state.current)return resumeCurrentCouncil();if(!modernFlow())return;if(state.game.winnerId)return showHistory();state.screen="flow";saveState();render();}
if(typeof setInterval==="function")setInterval(updateModernTimerDisplay,250);


// v5 event-specific controllers. The original anonymous council engine above is unchanged.
function oldGuidedGame(){
 const g=state.game,f=g?.modernFlow;
 if(!f||f.schema===5||g.winnerId)return false;
 if(f.stage===0&&!f.records?.length&&!f.pending&&!state.current&&Object.keys(f.draft||{}).every(k=>k==="timer"||k==="scores"&&!Object.keys(f.draft.scores||{}).length)){f.schema=5;f.scheduleVersion=54;f.draft={};saveState();return false;}
 return true;
}
function renderOldGuidedGame(){
 app.innerHTML=header(state.game.name)+`<div class="card"><h2>Previous guided game detected</h2><p>This build changes the stage schedule. To protect your existing votes and results, back up this game and finish it using v4.0, or start a fresh v5 game.</p><button class="btn primary" onclick="backupGame()">Backup Game</button><button class="btn danger" onclick="resetGame()">Start Fresh Game</button></div><footer>Build ${BUILD_VERSION}</footer>`;
}
function advantageName(stage){return ADVANTAGES[stage]?.name||"";}
function eagleHeadStart(){return modernFlow()?.stage===6&&!!modernFlow().mindWinnerId;}
function defaultModernSeconds(){return modernFlow()?.stage===2&&modernFlow().recallWinnerId?315:eagleHeadStart()?100:modernFlow()?.stage===9?30:modernFlow()?.stage===3?900:modernGame().seconds||0;}
function tribeScoreRows(scores){return state.game.tribes.map(t=>({id:t.id,name:t.name,total:scores[t.id]||0,values:[scores[t.id]||0]}));}
function scoreBoard(rows){return `<div class="statgrid score-board">${rows.map((r,i)=>`<div class="stat tribe-stat" style="--tribe:${["#70aee9","#f0a05c","#7bcaa0"][Math.max(0,state.game.tribes.findIndex(t=>t.id===r.id))%3]}"><span>${esc(r.name)}</span><strong>${esc(r.total)}</strong></div>`).join("")}</div>`;}
// The private image is stored once in the current game's host state. A v5.1
// in-progress Eagle Eye draft remains readable until a replacement is loaded.
const EAGLE_KEY_LIMIT=1200000;
function validEagleKey(value){return typeof value==="string"&&/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)&&value.length<=Math.ceil(EAGLE_KEY_LIMIT/3)*4+32;}
function eagleKey(){const f=modernFlow(),key=f?.eagleKey??f?.draft?.eagleKey;return validEagleKey(key)?key:null;}
function renderEagleKeySetup(early=false){
 const key=eagleKey();
 return `<div class="setup-tribe"><h3>${early?"Prepare Eagle Eye (optional)":"Private answer key"}</h3><p class="small">${early?"Load the annotated answer image now so it is ready when Eagle Eye begins.":"Raise a hand to finish; collect the sheet. Note finishing order yourself."} The image is private until you choose to reveal it on the TV after confirming both scores. PNG/JPEG under 1.2 MB.</p><input type="file" accept="image/png,image/jpeg" onchange="loadEagleKey(event)">${key?`<div class="notice">Answer image loaded.</div><details><summary>Show private answer image</summary><img style="width:100%;height:auto" alt="Private Eagle Eye answer key" src="${esc(key)}"></details>`:"<p class='small'>No image loaded. You can still use a printed key.</p>"}</div>`;
}
function renderEagleTimes(){return renderEagleKeySetup();}
function canLoadEagleKey(){
 const f=modernFlow();if(!f||state.current||f.stage>6)return false;
 if(eagleAdvantageReview())return !f.draft.eagleReveal;
 if(f.pending)return f.stage===6&&f.pending.completed.length===0&&!f.draft.eagleReveal;
 return !f.draft?.locked;
}
function loadEagleKey(event){
 const file=event.target.files?.[0],f=modernFlow();if(!canLoadEagleKey()||!file)return;
 if(!["image/png","image/jpeg"].includes(file.type)||file.size>EAGLE_KEY_LIMIT)return alert("Choose a PNG or JPEG answer image under 1.2 MB.");
 const reader=new FileReader();reader.onerror=()=>alert("Could not read the image. Try again.");
 reader.onload=()=>{if(modernFlow()!==f||!canLoadEagleKey())return;
  if(!validEagleKey(reader.result))return alert("Invalid answer image.");
  const old=f.eagleKey,oldDraft=f.draft.eagleKey;f.eagleKey=reader.result;delete f.draft.eagleKey;
  try{saveState();}catch{if(old===undefined)delete f.eagleKey;else f.eagleKey=old;if(oldDraft!==undefined)f.draft.eagleKey=oldDraft;return alert("Not enough storage for the image. Use the printed key.");}render();
 };reader.readAsDataURL(file);
}
function eagleAdvantageReview(){
 const f=modernFlow();return !!(f?.stage===6&&isAdvantageStage(6)&&f.draft?.eagleReview&&f.draft.locked&&!state.current&&!f.pending&&f.eagleWinnerId&&f.records?.[f.records.length-1]?.stage===6);
}
function finishEagleAdvantage(){
 if(!eagleAdvantageReview())return;
 modernAdvance();
}
function correctEagleAdvantage(){
 if(!eagleAdvantageReview())return;
 if(prompt("Enter host PIN to correct the result:")!==state.game.hostPin)return alert("Incorrect PIN.");
 if(!confirm("Unlock the Eagle Eye result?"))return;
 const f=modernFlow(),d=modernDraft();f.records.pop();f.eagleWinnerId=null;
 delete d.eagleReview;delete d.eagleReveal;delete d.locked;delete d.tiedChoice;
 saveState();render();
}
function eagleRevealReady(){
 const f=modernFlow();return !!(f?.stage===6&&!state.current&&(eagleAdvantageReview()||f.pending?.completed.length===0)&&f.records?.[f.records.length-1]?.stage===6&&f.draft?.locked&&eagleKey());
}
function renderEagleRevealControls(){
 const key=eagleKey();
 return `<div class="setup-tribe"><h3>Eagle Eye answer reveal</h3>${key?`<p class="small">Both tribe scores are confirmed. When both sheets are collected, reveal the marked photo on the spectator TV. You can leave it up while explaining the differences.</p><button class="btn secondary large" onclick="toggleEagleReveal()">${modernDraft().eagleReveal?"Hide Answer Key on TV":"Reveal Answer Key on TV"}</button><details><summary>View answer key on host</summary><img style="width:100%;height:auto" alt="Eagle Eye answer key" src="${esc(key)}"></details>`:`<p class="small">No image loaded. Load it now to reveal on TV, or use your printed answer key.</p><input type="file" accept="image/png,image/jpeg" onchange="loadEagleKey(event)">`}</div>`;
}
function toggleEagleReveal(){
 if(!eagleRevealReady())return;
 const d=modernDraft();d.eagleReveal=!d.eagleReveal;saveState();render();
}
function renderRecallSetup(){
 const d=modernDraft(),f=modernFlow();
 return `<div class="card"><h3>Private card setup</h3><p>Arrange three different grids face down. After a round, start the 10-second debrief timer above; do not let waiting players observe.</p>${d.recallKeys?`<details><summary>Host-only layouts (tap to view)</summary>${state.game.tribes.map(t=>`<h3>${esc(t.name)}${f.advantageTribeId===t.id?" — Memory Advantage":""}</h3><div class="recall-grid">${d.recallKeys[t.id].map(c=>`<div class="hidden-card"><strong>${c}</strong></div>`).join("")}</div>`).join("")}</details>`:`<button class="btn primary" onclick="generateRecallKeys()">Generate three private layouts</button>`}</div>`;
}
function generateRecallKeys(){
 if(!modernGuard()||modernFlow().stage!==1||modernDraft().recallKeys)return;
 const seen=new Set(),keys={};for(const t of state.game.tribes){let k;do{k=shuffled(["A","2","3","4","5","6","7","8","9"]);}while(seen.has(k.join()));seen.add(k.join());keys[t.id]=k;}
 modernDraft().recallKeys=keys;saveState();render();
}

// Battlefront: complete allocations are locked before any public reveal.
function battlefrontResult(tribes,a,n=7,budget=30){
 const rows=tribes.map(t=>({id:t.id,name:t.name,total:0,values:Array.from({length:n},(_,i)=>{const v=a[t.id]?.[i];return v!==undefined&&v!==null&&String(v).trim()!==""?Number(v):NaN;})}));
 if(rows.some(r=>r.values.some(x=>!Number.isInteger(x)||x<0||x>budget)||r.values.reduce((sum,x)=>sum+x,0)!==budget))throw new Error("Each tribe must allocate exactly "+budget+" whole chips across "+n+" territories.");
 for(let i=0;i<n;i++){const high=Math.max(...rows.map(r=>r.values[i])),best=rows.filter(r=>r.values[i]===high);if(best.length===1)best[0].total++;}
 return rows;
}
function bfState(){const d=modernDraft();return d.bf||=( {ids:state.game.tribes.map(t=>t.id),n:7,budget:30,round:1,reveal:null} );}
function bfWinner(rows,i){const high=Math.max(...rows.map(r=>r.values[i])),top=rows.filter(r=>r.values[i]===high);return top.length===1?top[0].id:null;}
function bfOrder(rows,n){
 // Exhaustively search at most 7! permutations, maximizing the first point
 // at which a winner is mathematically guaranteed, then keeping scores close.
 const owners=Array.from({length:n},(_,i)=>bfWinner(rows,i));let best=null,bestMetric=-Infinity;
 function visit(order,left,scores,certainty,spread){
  if(!left.length){const metric=certainty*1000-spread;if(metric>bestMetric){bestMetric=metric;best=order;}return;}
  for(const i of left){
   const next={...scores};if(owners[i])next[owners[i]]=(next[owners[i]]||0)+1;
   const vals=rows.map(r=>next[r.id]||0).sort((a,b)=>b-a),remaining=left.length-1;
   const now=certainty===n+1&&vals[0]>vals[1]+remaining?order.length+1:certainty;
   visit([...order,i],left.filter(x=>x!==i),next,now,spread+vals[0]-vals[1]);
  }
 }
 visit([],Array.from({length:n},(_,i)=>i),{},n+1,0);return best;
}
function setBattlefrontAllocation(tid,i,value){
 const d=modernDraft(),b=bfState();if(modernFlow()?.stage!==0||d.locked||b.reveal||!b.ids.includes(tid)||i<0||i>=b.n)return;
 (d.battlefrontAllocations||={})[tid]??=[];d.battlefrontAllocations[tid][i]=value;saveState();
}
function renderBattlefrontAllocations(){
 const d=modernDraft(),b=bfState(),a=d.battlefrontAllocations||{},tribes=b.ids.map(tribe);
 if(b.reveal)return renderBattlefrontReveal();
 return `<div class="card"><h3>${b.round===1?"Private allocation lock":"Sudden-death round "+b.round}</h3><p>Enter the written allocations before anyone places chips. Each tribe has ${b.budget} chips for ${b.n} territories.</p><div class="score-grid">${tribes.map(t=>`<div class="setup-tribe"><h3>${esc(t.name)}</h3>${Array.from({length:b.n},(_,i)=>`<label class="score-field">Territory ${i+1}<input type="number" inputmode="numeric" min="0" max="${b.budget}" value="${esc(a[t.id]?.[i]??"")}" oninput="setBattlefrontAllocation('${t.id}',${i},this.value)"></label>`).join("")}</div>`).join("")}</div><button class="btn primary large" onclick="lockBattlefrontAllocations()">Lock Allocations</button>${b.round===1?`<button class="btn ghost" onclick="switchBattlefrontMode(true)">Manual scoring fallback</button>`:""}</div>`;
}
function lockBattlefrontAllocations(){
 if(!modernGuard()||modernFlow().stage!==0)return;const d=modernDraft(),b=bfState();if(b.reveal)return;
 try{
  const rows=battlefrontResult(b.ids.map(tribe),d.battlefrontAllocations||{},b.n,b.budget),order=bfOrder(rows,b.n);
  b.reveal={rows,order,index:0,cups:0,ready:false,scores:Object.fromEntries(rows.map(r=>[r.id,0]))};if(d.timer?.deadline){d.timer.remaining=timerSeconds(d.timer);d.timer.deadline=null;}
 }catch(e){return alert(e.message);}
 saveState();render();
}
function bfCupOrder(r,i){return [...r.rows].sort((a,b)=>a.values[i]-b.values[i]).map(x=>x.id);}
function bfVisibleTiles(b){
 const r=b.reveal;if(!r)return [];
 return Array.from({length:b.n},(_,i)=>{const j=r.order.indexOf(i),done=j<r.index,active=j===r.index;return {i,done,active,owner:done?bfWinner(r.rows,i):null,cups:done?bfCupOrder(r,i):active?bfCupOrder(r,i).slice(0,r.cups):[]};});
}
function renderBattlefrontReveal(){
 const b=bfState(),r=b.reveal,tiles=bfVisibleTiles(b),i=r.order[r.index],order=i===undefined?[]:bfCupOrder(r,i);
 if(!r.ready)return `<div class="card"><h3>Allocations locked</h3><p>Bring each tribe into the room separately to place their chips under the cups. No changes to written allocations.</p><button class="btn primary large" onclick="beginBattlefrontReveal()">All cups ready — Begin Reveal</button><button class="btn ghost" onclick="unlockBattlefront()">Correct locked entry before reveal</button></div>`;
 return `<div class="card"><h3>Territory reveal · Round ${b.round}</h3>${scoreBoard(r.rows.map(x=>({id:x.id,name:x.name,total:r.scores[x.id]})))}<div class="territory-grid">${tiles.map(t=>`<div class="territory ${t.done?"done":t.active?"current":""}"><strong>Territory ${t.i+1}</strong><span>${t.done?t.owner?esc(tribe(t.owner).name):"Neutral":t.active?"Revealing":"Unrevealed"}</span>${t.cups.map(id=>`<small>${esc(tribe(id).name)}: ${r.rows.find(x=>x.id===id).values[t.i]}</small>`).join("")}</div>`).join("")}</div>
 ${i===undefined?`<button class="btn primary large" onclick="finishBattlefrontRound()">Complete Round</button>`:`<div class="notice"><strong>Lift ${esc(tribe(order[r.cups]).name)}’s cup in territory ${i+1}</strong><br>Check the chip count, then reveal it.</div><button class="btn primary large" onclick="revealBattlefrontCup()">Reveal Cup</button>`}</div>`;
}
function beginBattlefrontReveal(){const r=bfState().reveal;if(r&&!r.ready){r.ready=true;saveState();render();}}
function unlockBattlefront(){const b=bfState();if(b.reveal&&!b.reveal.ready&&prompt("Host PIN to unlock:")===state.game.hostPin){b.reveal=null;saveState();render();}}
function revealBattlefrontCup(){
 if(!modernGuard()||modernFlow().stage!==0)return;const b=bfState(),r=b.reveal;if(!r?.ready||r.index>=b.n)return;
 const i=r.order[r.index];r.cups++;
 if(r.cups===r.rows.length){const owner=bfWinner(r.rows,i);if(owner)r.scores[owner]++;r.index++;r.cups=0;}
 saveState();render();
}
function finishBattlefrontRound(){
 if(!modernGuard()||modernFlow().stage!==0)return;const d=modernDraft(),b=bfState(),r=b.reveal;if(!r?.ready||r.index!==b.n)return;
 if(!(d.battlefrontRounds||=[]).some(x=>x.round===b.round))d.battlefrontRounds.push({rows:r.rows,order:r.order,round:b.round});
 const high=Math.max(...Object.values(r.scores)),top=b.ids.filter(id=>r.scores[id]===high);
 if(top.length>1){d.bf={ids:top,n:3,budget:10,round:b.round+1,reveal:null};d.battlefrontAllocations={};d.timer={duration:180,remaining:180,deadline:null};saveState();render();return;}
 lockModernRanking(r.rows,1,true,true);
}

// Hidden Match. Only the host sees the generated solution. Tentative placements
// never reveal which card is right until the tribe commits its identification.
function hiddenState(){
 const d=modernDraft();return d.hiddenGame||=( {ready:false,order:shuffled(state.game.tribes.map(t=>t.id)),turn:0,matches:{},placements:{},selected:null,phase:"setup",message:"",deadline:null,gameDeadline:null,guesses:{},ended:false} );
}
function hiddenScores(h=hiddenState()){const scores={};Object.values(h.matches).forEach(x=>scores[x.tribeId]=(scores[x.tribeId]||0)+1);return scores;}
function hiddenActive(h=hiddenState()){return h.order[h.turn%h.order.length];}
function cardText(c){return `<strong class="${/[♥♦]/.test(c)?"red-suit":""}">${esc(c)}</strong>`;}
function renderHiddenGame(){
 const d=modernDraft(),h=hiddenState(),key=d.hiddenKey;
 if(!key||!h.ready)return `<div class="card"><h3>Private host setup</h3><p>Arrange these cards face down in four rows, matching the diagram. Lay the duplicate cards face up beside them.</p>${key?`<div class="hidden-grid">${key.map((c,i)=>`<div class="hidden-card"><span>${i+1}</span>${cardText(c)}</div>`).join("")}</div>${modernFlow().towerWinnerId?`<div class="notice">Privately show ${esc(tribe(modernFlow().towerWinnerId).name)} one exact card and its position: ${esc(key[0])}, position 1. They may use the clue on any turn; if another tribe matches it first, the clue is lost. Normal two-card rules apply; no free point.</div>`:""}<button class="btn primary large" onclick="beginHiddenGame()">Setup complete — hide answer key</button>`:`<button class="btn primary" onclick="generateHiddenKey()">Generate private layout</button>`}<button class="btn ghost" onclick="setManualChallenge('manualHidden')">Manual scoring fallback</button></div>`;
 if(!h.gameDeadline&&!h.ended&&Object.keys(h.matches).length<16){h.gameDeadline=Date.now()+900000;h.guesses||={};saveState();}
 const total=Object.keys(h.matches).length,placed=Object.values(h.placements);
 return `<div class="card"><h3>${total===16?"All cards matched":esc(tribe(hiddenActive(h)).name)+"’s turn"}</h3>${scoreBoard(tribeScoreRows(hiddenScores(h)))}<div class="small">${state.game.tribes.map(t=>esc(t.name)+": "+(h.guesses?.[t.id]||0)+" guesses").join(" • ")}</div><div class="timer-display" id="hiddenOverallTimer">${formatClock(h.ended?0:h.gameDeadline?remainingDeadline(h.gameDeadline):900)}</div><div class="notice">${esc(h.message||"Ask the active tribe to make two physical placements.")} · ${16-total} points left</div>
 ${h.phase==="placing"||h.phase==="guess"?`<div class="timer-display" id="hiddenTimerDisplay">${remainingDeadline(h.deadline)}s</div>`:""}
 <div class="hidden-grid">${key.map((_,i)=>{const m=h.matches[i],p=h.placements[i];return `<button class="hidden-card ${m?"matched":p?"tentative":""}" ${m||!["placing","guess"].includes(h.phase)?"disabled":""} onclick="${h.phase==="guess"?"identifyHidden("+i+")":"placeHidden("+i+")"}"><span>${i+1}</span>${m?cardText(m.card):p?cardText(p):"?"}${m?`<small>${esc(tribe(m.tribeId).name)}</small>`:""}</button>`;}).join("")}</div>
 ${h.phase==="placing"?`<div class="card-pool">${HIDDEN_DECK.filter(c=>!Object.values(h.matches).some(x=>x.card===c)).map(c=>`<button class="hidden-card ${h.selected===c?"tentative":""}" ${placed.includes(c)?"disabled":""} onclick="chooseHiddenCard('${c}')">${cardText(c)}</button>`).join("")}</div><div class="actions"><button class="btn secondary" onclick="clearHiddenPlacements()">Clear placements</button><button class="btn primary" ${placed.length!==2?"disabled":""} onclick="validateHidden()">Validate two cards</button><button class="btn ghost" onclick="passHidden('Time expired — next tribe')">End turn / timeout</button></div>`:
 h.phase==="guess"?`<p>Ask which placement is correct; then tap that square.</p><button class="btn ghost" onclick="passHidden('Time expired — next tribe')">End turn / timeout</button>`:
 total===16?`<button class="btn primary large" onclick="finishHiddenGame()">Confirm match scores</button>`:`<button class="btn primary large" onclick="startHiddenAttempt()">Start 20-second attempt</button>`}
 ${!h.ended&&total<16?`<button class="btn danger" onclick="endHiddenMatch(true)">End Challenge — keep scores</button>`:""}<button class="btn ghost" onclick="undoHiddenAttempt()" ${!h.undo?"disabled":""}>Undo last finished attempt (host)</button></div>`;
}
function beginHiddenGame(){const h=hiddenState();if(!modernDraft().hiddenKey||h.ready)return;h.ready=true;h.phase="waiting";h.gameDeadline=Date.now()+900000;h.guesses={};h.ended=false;hiddenKeyVisible=false;saveState();render();}
function remainingDeadline(d){return d?Math.max(0,Math.ceil((d-Date.now())/1000)):0;}
function startHiddenAttempt(){const h=hiddenState();if(!h.ready||h.phase!=="waiting"||Object.keys(h.matches).length===16||!hiddenCanContinue(h))return;h.currentCounted=false;h.phase="placing";h.placements={};h.selected=null;h.deadline=Date.now()+20000;h.message="Place two cards";saveState();render();}
function chooseHiddenCard(c){const h=hiddenState();if(!hiddenCanContinue(h)||h.phase!=="placing"||!HIDDEN_DECK.includes(c)||Object.values(h.matches).some(x=>x.card===c)||Object.values(h.placements).includes(c))return;h.selected=c;saveState();render();}
function placeHidden(i){const h=hiddenState();if(!hiddenCanContinue(h)||h.phase!=="placing"||h.matches[i]||i<0||i>=16)return;if(h.placements[i]&&!h.selected){delete h.placements[i];}else if(h.selected&&(Object.keys(h.placements).length<2||h.placements[i])){h.placements[i]=h.selected;h.selected=null;}saveState();render();}
function clearHiddenPlacements(){const h=hiddenState();if(h.phase!=="placing")return;h.placements={};h.selected=null;saveState();render();}
function hiddenAttemptDone(correct,message,pass){
 const h=hiddenState(),key=modernDraft().hiddenKey,id=hiddenActive(h);
 h.undo={matches:JSON.parse(JSON.stringify(h.matches)),turn:h.turn,message:h.message,gameDeadline:h.gameDeadline,ended:false,guesses:{...(h.guesses||{})}};if(h.currentCounted)h.undo.guesses[id]=Math.max(0,(h.undo.guesses[id]||0)-1);
 for(const i of correct)h.matches[i]={card:key[i],tribeId:id};
 if(Object.keys(h.matches).length===15){const final=key.findIndex((_,i)=>!h.matches[i]);h.matches[final]={card:key[final],tribeId:id};message+=" Final card also awarded.";}
 h.message=message;h.placements={};h.selected=null;h.deadline=null;h.phase=Object.keys(h.matches).length===16?"done":"waiting";if(h.phase==="done"){h.ended=true;h.gameDeadline=null;}if(pass)h.turn++;saveState();render();
}
function validateHidden(){
 const h=hiddenState(),key=modernDraft().hiddenKey;if(!hiddenCanContinue(h)||h.phase!=="placing"||Object.keys(h.placements).length!==2)return;
 if(!h.currentCounted){const id=hiddenActive(h);h.guesses||={};h.guesses[id]=(h.guesses[id]||0)+1;h.currentCounted=true;}
 // Host may enter a physical placement just after the visible deadline. Host
 // decides whether the tribe placed in time; the timer does not auto-mutate.
 const correct=Object.keys(h.placements).filter(i=>key[i]===h.placements[i]);
 if(correct.length===1){h.phase="guess";h.deadline=Date.now()+20000;h.message="Exactly one is correct. Identify it.";saveState();render();}
 else hiddenAttemptDone(correct,correct.length===2?"Both correct — two points. Continue.":"Neither correct — next tribe.",!correct.length);
}
function identifyHidden(i){const h=hiddenState();if(!hiddenCanContinue(h)||h.phase!=="guess"||!h.placements[i])return;const yes=modernDraft().hiddenKey[i]===h.placements[i];hiddenAttemptDone(yes?[i]:[],yes?"Correct identification — one point. Continue.":"Wrong identification — return both. Next tribe.",!yes);}
function passHidden(message){const h=hiddenState();if(!["placing","guess"].includes(h.phase))return;hiddenAttemptDone([],message,true);}
function undoHiddenAttempt(){const h=hiddenState();if(!h.undo||modernDraft().locked||!["waiting","done"].includes(h.phase)||prompt("Host PIN:")!==state.game.hostPin||!confirm("Undo the entire last attempt; correct the physical cards too?"))return;Object.assign(h,h.undo,{phase:"waiting",placements:{},selected:null,deadline:null,undo:null});saveState();render();}
function finishHiddenGame(){const h=hiddenState();if(!h.ended&&Object.keys(h.matches).length!==16)return;h.ended=true;h.gameDeadline=null;lockModernRanking(tribeScoreRows(hiddenScores(h)),modernCouncilCount(),false,true);}
function formatClock(n){return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");}
function hiddenCanContinue(h){if(h.ended)return false;if(!h.gameDeadline)h.gameDeadline=Date.now()+900000;if(remainingDeadline(h.gameDeadline)===0){endHiddenMatch(false);return false;}return true;}
function endHiddenMatch(manual=false){
 if(modernFlow()?.stage!==3||!modernGuard()||modernDraft().locked)return;
 const h=hiddenState();if(!h.ready||h.ended)return;
 if(manual&&!confirm("End Hidden Match now? Only confirmed points count. Any unconfirmed physical placements score zero."))return;
 h.ended=true;h.phase="done";h.gameDeadline=null;h.deadline=null;h.placements={};h.selected=null;h.message=manual?"Ended by host — confirmed scores stand":"15 minutes expired — confirmed scores stand";h.undo=null;
 finishHiddenGame();
}
function setManualChallenge(field){if(!["manualHidden","manualThink","manualMind","manualShuffle"].includes(field)||prompt("Host PIN for manual fallback:")!==state.game.hostPin)return;modernDraft()[field]=true;saveState();render();}

// Think Different: host tallies the spoken lists, never types the answers.
function renderThinkGame(){
 const d=modernDraft(),i=d.thinkRound||0,rows=state.game.tribes,totals=rows.map(t=>({id:t.id,name:t.name,total:(scoreDraft()[t.id]||[]).slice(0,i).reduce((s,n)=>s+Number(n),0)}));
 if(i===5)return `<div class="card"><h3>Five rounds complete</h3>${scoreBoard(totals)}<button class="btn primary large" onclick="lockModernScores()">Calculate Results</button><button class="btn ghost" onclick="backThinkRound()">Correct last round</button></div>`;
 return `<div class="card"><div class="kicker">Round ${i+1} of 5</div><h2>${THINK_CATEGORIES[i]}</h2><p class="small">Authority: ${esc(THINK_KEYS[i].authority)}</p>${scoreBoard(totals)}${renderThinkKey(i)}<p>After all lists are revealed, enter the points earned by each tribe (0–5).</p><div class="score-grid">${rows.map(t=>`<label class="score-field">${esc(t.name)}<input type="number" min="0" max="5" step="1" inputmode="numeric" value="${esc(scoreDraft()[t.id]?.[i]??"")}" oninput="setModernScore('${t.id}',${i},this.value)"></label>`).join("")}</div><button class="btn primary large" onclick="nextThinkRound()">Lock round scores</button>${i?`<button class="btn ghost" onclick="backThinkRound()">Previous round — correct</button>`:""}</div>`;
}
function nextThinkRound(){const d=modernDraft(),i=d.thinkRound||0;if(i>=5)return;if(state.game.tribes.some(t=>{const v=scoreDraft()[t.id]?.[i];return String(v??"").trim()===""||!Number.isInteger(Number(v))||Number(v)<0||Number(v)>5;}))return alert("Enter a whole-number score from zero to five for each tribe.");d.thinkRound=i+1;d.timer={duration:45,remaining:45,deadline:null};saveState();render();}
function backThinkRound(){const d=modernDraft();if(d.thinkRound>0){d.thinkRound--;saveState();render();}}

// Mind Meld: hold a single word chain, with fair rotating starts.
const MIND_STARTERS=[["Cactus","Violin"],["Toaster","Penguin"],["Hammer","Cloud"],["Octopus","Carpet"],["Button","Volcano"],["Spoon","Zebra"],["Stapler","Waterfall"],["Kangaroo","Candle"],["Broom","Turtle"],["Helmet","Grapes"],["Ladder","Owl"],["Teapot","Glacier"],["Scissors","Hippo"],["Mailbox","Pineapple"],["Pencil","Whale"],["Carrot","Drum"],["Glove","Lighthouse"],["Kettle","Butterfly"],["Coconut","Ruler"],["Basket","Comet"]];
function mindState(){const d=modernDraft();return d.mind||=( {order:shuffled(state.game.tribes.map(t=>t.id)),bank:shuffled(MIND_STARTERS),scores:{},round:0,turn:0,phase:"ready",history:[],tie:false,attempt:0} );}
function mindLeaders(m){const high=Math.max(...m.order.map(id=>m.scores[id]||0));return m.order.filter(id=>(m.scores[id]||0)===high);}
function mindPlayers(m){return m.tie?m.tieIds:m.order;}
function mindCurrent(m){const ids=mindPlayers(m);return ids[m.turn%ids.length];}
function renderMindGame(){
 const m=mindState(),ids=mindPlayers(m);
 return `<div class="card"><h3>${m.tie?"Sudden death":"Mind Meld · Round "+Math.min(3,m.round+(m.phase==="ready"?1:0))}</h3>${scoreBoard(tribeScoreRows(m.scores))}
 ${m.phase==="ready"?`<p>Starting tribe: ${esc(tribe(ids[m.tie?0:m.round%ids.length]).name)}</p><button class="btn primary large" onclick="startMindRound()">Reveal starting words &amp; start round</button>`:
 m.phase==="playing"?`<div class="word-pair">${m.words.map(w=>`<div>${esc(w)}</div>`).join("")}</div><div class="notice">Current pair: ${esc(tribe(mindCurrent(m)).name)} · Attempt ${m.attempt+1}</div><div class="timer-display" id="mindTimerDisplay">${remainingDeadline(m.deadline)}s</div><div class="center small" id="mindAttemptDisplay">Think: ${remainingDeadline(m.attemptDeadline)}s</div><div class="actions"><button class="btn secondary" onclick="mindNoMatch()">No match — next tribe</button><button class="btn primary" onclick="mindMatch()">Exact match!</button><button class="btn ghost" onclick="mindTimeout()">Round timeout</button></div>`:
 m.phase==="done"?`<div class="notice">Winner determined.</div><button class="btn primary large" onclick="finishMindGame()">Lock result</button>`:
 `<div class="notice warning">Sudden death timed out. Resolve tied leaders by highest-card draw.</div><div class="vote-grid">${m.tieIds.map(id=>`<button class="vote-btn" onclick="mindCardWinner('${id}')">${esc(tribe(id).name)}</button>`).join("")}</div>`}
 <button class="btn ghost" onclick="setManualChallenge('manualMind')">Manual scoring fallback</button></div>`;
}
function startMindRound(){const m=mindState();if(m.phase!=="ready")return;if(!m.bank.length)m.bank=shuffled(MIND_STARTERS);m.words=m.bank.pop();m.turn=m.tie?0:m.round%m.order.length;if(!m.tie)m.round++;m.attempt=0;m.phase="playing";m.deadline=Date.now()+120000;m.attemptDeadline=Date.now()+5000;saveState();render();}
function mindNoMatch(){const m=mindState();if(m.phase!=="playing")return;if(remainingDeadline(m.deadline)===0)return mindTimeout();m.turn++;m.attempt++;m.attemptDeadline=Date.now()+5000;m.words=["Use the","spoken words"];saveState();render();}
function mindMatch(){const m=mindState();if(m.phase!=="playing")return;const id=mindCurrent(m);m.history.push({round:m.round,tie:m.tie,winnerId:id,attempts:m.attempt+1});if(m.tie){m.winner=id;m.phase="done";}else{m.scores[id]=(m.scores[id]||0)+1;endMindRegular(m);}saveState();render();}
function endMindRegular(m){const top=mindLeaders(m);if(top.length===1&&((m.scores[top[0]]||0)>=2||m.round>=3)){m.winner=top[0];m.phase="done";}else if(m.round>=3){m.tie=true;m.tieIds=shuffled(top);m.phase="ready";}else m.phase="ready";}
function mindTimeout(){const m=mindState();if(m.phase!=="playing")return;m.history.push({round:m.round,tie:m.tie,winnerId:null,attempts:m.attempt});if(m.tie)m.phase="card";else endMindRegular(m);saveState();render();}
function mindCardWinner(id){const m=mindState();if(m.phase!=="card"||!m.tieIds.includes(id))return;m.winner=id;m.phase="done";saveState();render();}
function finishMindGame(){const m=mindState();if(m.phase!=="done"||!m.winner)return;const rows=tribeScoreRows(m.scores);rows.forEach(r=>r.rankValue=r.total+(r.id===m.winner?0.5:0));const advantage=isAdvantageStage(5);lockModernRanking(rows,advantage?1:modernCouncilCount(),advantage,true);}

// Shuffle: every tribe member shoots exactly once before scores are entered.
function shuffleAdvantageId(){
 const id=modernFlow()?.eagleWinnerId;
 return id&&state.game.tribes.some(t=>t.id===id)?id:null;
}
function shuffleState(){
 const ids=state.game.tribes.map(t=>t.id),winner=shuffleAdvantageId();
 return modernDraft().shuffle||=( {order:winner?[ids.find(id=>id!==winner),winner]:shuffled(ids),round:0,shot:0} );
}
function shuffleCurrent(m){return m.order[(m.shot+(shuffleAdvantageId()?0:m.round))%2];}
function renderShuffleGame(){
 const d=modernDraft(),m=shuffleState(),p=shuffleCurrent(m);
 const totals=state.game.tribes.map(t=>({id:t.id,name:t.name,total:(scoreDraft()[t.id]||[]).slice(0,m.round).reduce((s,n)=>s+Number(n),0)}));
 if(m.round===2)return `<div class="card"><h3>Two rounds complete</h3>${scoreBoard(totals)}<button class="btn primary large" onclick="lockModernScores()">Calculate Results</button><button class="btn ghost" onclick="setManualChallenge('manualShuffle')">Correct totals</button></div>`;
 return `<div class="card"><h3>Round ${m.round+1} of 2</h3>${scoreBoard(totals)}${m.shot<12?`<div class="notice"><strong>${esc(tribe(p).name)} shoots</strong> · shot ${Math.floor(m.shot/2)+1} of 6 · ${12-m.shot} total shots remaining</div><button class="btn primary large" onclick="shuffleShot()">Shot completed</button><button class="btn ghost" onclick="undoShuffleShot()">Undo last shot counter</button>`:`<p>Enter final resting-position scores, then clear the table.</p><div class="score-grid">${state.game.tribes.map(t=>`<label>${esc(t.name)}<input type="number" min="0" max="30" value="${esc(scoreDraft()[t.id]?.[m.round]??"")}" oninput="setModernScore('${t.id}',${m.round},this.value)"></label>`).join("")}</div><button class="btn primary large" onclick="scoreShuffleRound()">Lock round scores</button>`}<button class="btn ghost" onclick="setManualChallenge('manualShuffle')">Manual scoring fallback</button></div>`;
}
function shuffleShot(){const m=shuffleState();if(m.round<2&&m.shot<12){m.shot++;saveState();render();}}
function undoShuffleShot(){const m=shuffleState();if(m.shot>0&&m.round<2){m.shot--;saveState();render();}}
function scoreShuffleRound(){const m=shuffleState();if(m.round>=2||m.shot!==12)return;if(state.game.tribes.some(t=>{const x=scoreDraft()[t.id]?.[m.round];return String(x??"").trim()===""||!Number.isInteger(Number(x))||Number(x)<0||Number(x)>30;}))return alert("Enter both scores from 0 to 30.");m.round++;m.shot=0;saveState();render();}

// Minority Rules: private station, separate from the anonymous council ballot.
let minoritySelection=null;
function minorityState(){const d=modernDraft();return d.minorityControl||=( {round:0,phase:"ready",order:[],revealed:0,deadline:null} );}
function minorityTotals(){const m=minorityState(),ps=modernActive(),ids=ps.map(p=>p.id);return ps.map(p=>({id:p.id,name:p.name,total:minorityDraft().slice(0,m.revealed).reduce((sum,r)=>sum+(scoreMinority(r,ids)?.points[p.id]||0),0)})).sort((a,b)=>b.total-a.total);}
function renderMinority(){
 const d=modernDraft(),m=minorityState();if(d.locked)return renderModernRanking(d.locked,d.tiedChoice||[]);
 const ps=modernActive(),choices=minorityDraft()[m.round],r=m.revealed>m.round?scoreMinority(choices,ps.map(p=>p.id)):null;
 return `<div class="card"><h3>Round ${m.round+1} of 5</h3>${m.phase==="ready"?`<p>Players approach the private tablet one at a time. No communication while selections are in progress.</p><button class="btn primary large" onclick="beginMinorityRound()">Begin private selections</button>`:
 m.phase==="picking"?`<div class="notice">${minorityProgress(choices,ps.map(p=>p.id))} submitted</div><button class="btn primary" onclick="resumeMinorityPick()">Resume private station</button>`:
 m.phase==="locked"?`<div class="notice">All selections locked. No results displayed yet. ${minorityProgress(choices,ps.map(p=>p.id))} submitted.</div><button class="btn primary large" onclick="revealMinorityRound()">Reveal groups &amp; scores</button>`:
 `<div class="statgrid">${["A","B","C"].map(c=>`<div class="stat"><strong>${c} • ${r.counts[c]}</strong>${ps.filter(p=>choices[p.id]===c).map(p=>`<div>${esc(p.name)}${r.winning===c?" +1":""}</div>`).join("")}</div>`).join("")}</div><div class="notice">${r.winning?"Group "+r.winning+" scores":"Smallest groups tied — no points"}</div>
 ${m.round===4?`<button class="btn primary large" onclick="lockMinorityRanking()">Calculate final standings</button>`:`<div class="timer-display" id="minorityTimerDisplay">${remainingDeadline(m.deadline)}s</div><p>Open negotiation; agreements are not binding.</p><button class="btn primary large" onclick="nextMinorityRound()">Next round</button>`}`}
 ${["picking","locked"].includes(m.phase)?minorityRestoreControls(choices):""}<h3>Scores after revealed rounds</h3>${minorityTotals().map(t=>`<div class="player"><span>${esc(t.name)}</span><strong>${t.total}</strong></div>`).join("")}</div>`;
}
function beginMinorityRound(){if(!modernGuard()||modernFlow().stage!==8)return;const m=minorityState();if(m.phase!=="ready")return;m.order=shuffled(modernActive().map(p=>p.id));m.phase="picking";minoritySelection=null;state.screen="minorityPick";saveState();render();}
function resumeMinorityPick(){if(minorityState().phase!=="picking")return;minoritySelection=null;state.screen="minorityPick";saveState();render();}
function renderMinorityPick(){
 const m=minorityState();if(m.phase!=="picking"){state.screen="flow";saveState();return render();}
 const choices=minorityDraft()[m.round],id=m.order.find(id=>!choices[id]);if(!id){m.phase="locked";state.screen="flow";saveState();return render();}
 app.innerHTML=`<div class="handoff"><div class="card"><div class="kicker">Private selection · Round ${m.round+1}</div><h2>${esc(player(id).name)}</h2><p>Choose A, B or C, then confirm. Keep your selection private.</p><div class="choice-grid">${["A","B","C"].map(c=>`<button class="vote-btn ${minoritySelection===c?"selected":""}" onclick="chooseMinority('${c}')">${c}</button>`).join("")}</div><button class="btn primary large" ${minoritySelection?"":"disabled"} onclick="confirmMinorityChoice()">Confirm selection</button><p class="small">${minorityProgress(choices,m.order)} submitted</p><button class="btn ghost" onclick="skipMinorityPlayer()">Skip player (PIN)</button><button class="btn ghost" onclick="exitMinorityStation()">Host controls (PIN)</button></div></div>`;
}
function chooseMinority(c){if(state.screen!=="minorityPick"||!["A","B","C"].includes(c))return;minoritySelection=c;render();}
function confirmMinorityChoice(){
 const m=minorityState();if(state.screen!=="minorityPick"||m.phase!=="picking"||!["A","B","C"].includes(minoritySelection))return;
 const choices=minorityDraft()[m.round],id=m.order.find(id=>!choices[id]);if(!id)return;
 choices[id]=minoritySelection;minoritySelection=null;if(Object.keys(choices).length===m.order.length)m.phase="locked";saveState();render();
}
function exitMinorityStation(){if(prompt("Host PIN:")!==state.game.hostPin)return;minoritySelection=null;state.screen="flow";saveState();render();}
function revealMinorityRound(){const m=minorityState();if(m.phase!=="locked"||!scoreMinority(minorityDraft()[m.round],modernActive().map(p=>p.id)))return;if(prompt("Host PIN to reveal:")!==state.game.hostPin)return;m.revealed=m.round+1;m.phase="revealed";m.deadline=m.round<4?Date.now()+20000:null;saveState();render();}
function nextMinorityRound(){const m=minorityState();if(m.phase!=="revealed"||m.round>=4)return;m.round++;m.phase="ready";m.order=[];m.deadline=null;saveState();render();}

// Against the Clock: self-selected pairs; select the physical winner immediately.
function clockState(){return modernDraft().clockControl||=( {locked:false,twist:false,index:0,pairDraft:{}} );}
function chooseClockPartner(i,j,id){const c=clockState();if(clockPairs().length||c.locked)return;c.pairDraft[i+"-"+j]=id;saveState();}
function lockClockPairs(){
 if(!modernGuard()||modernFlow().stage!==9||clockPairs().length)return;const c=clockState(),ids=Array.from({length:10},(_,i)=>c.pairDraft[Math.floor(i/2)+"-"+(i%2)]);
 if(new Set(ids).size!==10||ids.some(id=>!modernActive().some(p=>p.id===id)))return alert("Select all ten players exactly once.");
 modernDraft().pairs=Array.from({length:5},(_,i)=>({ids:ids.slice(i*2,i*2+2),winnerId:null,loserId:null}));saveState();render();
}
function renderClockDuels(){
 const c=clockState(),pairs=clockPairs(),ps=modernActive().sort(byName);
 if(!pairs.length)return `<div class="card"><h3>Record the five self-selected pairs</h3><p>Ask everyone to choose a partner. Lock all pairs before the first matchup.</p>${Array.from({length:5},(_,i)=>`<div class="setup-tribe"><h3>Pair ${i+1}</h3><div class="score-grid">${[0,1].map(j=>`<label>Player ${j+1}<select onchange="chooseClockPartner(${i},${j},this.value)">${selectOptions(ps,c.pairDraft[i+"-"+j]||"","Choose…")}</select></label>`).join("")}</div></div>`).join("")}<button class="btn primary large" onclick="lockClockPairs()">Lock pairings</button><button class="btn ghost" onclick="makeClockPairs()">Random fallback</button></div>`;
 const i=pairs.findIndex(p=>!p.loserId||player(p.loserId)?.status!=="ELIMINATED"),p=pairs[i];
 if(!p)return `<div class="card"><h3>All matchups complete</h3><button class="btn primary" onclick="finishClockDuels()">Continue</button></div>`;
 return `<div class="card"><h3>Match ${i+1} of 5</h3><h2>${p.ids.map(id=>esc(player(id).name)).join(" vs. ")}</h2><p>Check both physical stopwatches. Select the player closest to 10 seconds. For an exact tie, replay this pair.</p><div class="vote-grid">${p.ids.map(id=>`<button class="vote-btn" onclick="selectClockWinner(${i},'${id}')">${esc(player(id).name)} wins</button>`).join("")}</div></div><div class="card"><h3>Matchup results</h3>${i===0?`<button class="btn ghost" onclick="correctClockPairs()">Correct pairings (PIN)</button>`:""}${pairs.map(p=>`<div class="player"><span>${p.ids.map(id=>esc(player(id).name)).join(" vs. ")}</span>${p.loserId&&player(p.loserId)?.status==="ELIMINATED"?`<span class="badge out">${esc(player(p.loserId).name)} out</span>`:"Pending"}</div>`).join("")}</div>`;
}
// Simple endurance, as agreed pending any future progressive difficulty.
function renderPingWinner(){
 const d=modernDraft(),out=d.pingOut||[],remaining=modernActive().filter(p=>!out.includes(p.id));
 return `<div class="card"><h3>${remaining.length} still balancing</h3>${modernActive().map(p=>`<div class="player"><span>${esc(p.name)}</span><button class="btn ${out.includes(p.id)?"ghost":"secondary"}" onclick="togglePingOut('${p.id}')">${out.includes(p.id)?"Out · Undo":"Mark out"}</button></div>`).join("")}${remaining.length===1?`<div class="notice"><strong>${esc(remaining[0].name)} wins immunity</strong></div><button class="btn primary large" onclick="finishModernPing('${remaining[0].id}')">Confirm Immunity Winner</button>`:""}</div>`;
}
function togglePingOut(id){const d=modernDraft(),out=d.pingOut||=[];if(!modernActive().some(p=>p.id===id))return;if(out.includes(id))d.pingOut=out.filter(x=>x!==id);else if(out.length<modernActive().length-1)out.push(id);saveState();render();}
function finishModernPing(chosen){
 if(!modernGuard()||modernFlow().stage!==10)return;const id=chosen||document.getElementById("modernPing")?.value;
 if(!modernActive().some(p=>p.id===id))return alert("Choose the immunity winner.");
 modernFlow().pingWinnerId=id;modernCommitRecord({winnerId:id});queueModernCouncils(["MERGED"],id);
}
function pitchState(){return modernDraft().pitch||=( {order:shuffled(finalists().map(p=>p.id)),index:0,deadline:null} );}
function renderModernJury(){
 const p=pitchState(),done=p.index>=p.order.length;return `<div class="card"><h3>Finalist pitches</h3>${p.order.map((id,i)=>`<div class="player"><span>${i+1}. ${esc(player(id).name)}</span><span>${i<p.index?"Complete":i===p.index?"Next":"Waiting"}</span></div>`).join("")}
 ${done?`<button class="btn primary large" onclick="beginFinalCouncil()">Begin Final Tribal Council — ${jurors().length} jurors</button>`:`<div class="timer-display" id="pitchTimerDisplay">${p.deadline?remainingDeadline(p.deadline):60}s</div><button class="btn primary large" onclick="${p.deadline?"nextPitch()":"startPitch()"}">${p.deadline?"Finish pitch":"Start 60-second pitch"}</button>`}</div>`;
}
function startPitch(){const p=pitchState();if(p.index<p.order.length&&!p.deadline){p.deadline=Date.now()+60000;saveState();render();}}
function nextPitch(){const p=pitchState();if(p.index<p.order.length&&p.deadline){p.index++;p.deadline=null;saveState();render();}}
function updateDedicatedTimers(){
 const f=modernFlow();if(!f||f.schema!==5)return;const d=f.draft||{};
 if(f.stage===3&&d.hiddenGame?.ready&&!d.hiddenGame.ended&&!d.locked&&!f.pending){const h=d.hiddenGame,e=document.getElementById("hiddenOverallTimer");if(h.gameDeadline){const n=remainingDeadline(h.gameDeadline);if(e)e.textContent=formatClock(n);if(!n){endHiddenMatch(false);return;}}}
 for(const [id,deadline] of [["hiddenTimerDisplay",d.hiddenGame?.deadline],["mindTimerDisplay",d.mind?.deadline],["mindAttemptDisplay",d.mind?.attemptDeadline],["minorityTimerDisplay",d.minorityControl?.deadline],["pitchTimerDisplay",d.pitch?.deadline]]){
  const e=document.getElementById(id);if(e&&deadline){const n=remainingDeadline(deadline);e.textContent=(id==="mindAttemptDisplay"?"Think: ":"")+n+"s";e.classList?.toggle("last-seconds",n<=5);}
 }
}
if(typeof setInterval==="function")setInterval(updateDedicatedTimers,250);

// Optional same-origin LAN spectator. GitHub hosting works without this.
// Only these explicitly constructed public fields are sent; never serialize state.
function publicSnapshot(){
 const g=state.game;
 if(!g)return {title:"Tribal Vote",message:"Waiting for the host to start"};
 const f=g.modernFlow,d=f?.draft||{},stage=f?.stage,title=g.winnerId?"Winner":f?.schema===5?modernGame().name:g.name;
 const name=id=>player(id)?.name||"";
 const team=id=>tribe(id)?.name||"";
 const p={title,phase:g.phase,active:activePlayers().length,jury:jurors().length,roster:g.phase==="PREMERGE"?g.tribes.map(t=>({name:t.name,members:tribeActivePlayers(t.id).map(x=>x.name)})):[{name:g.phase==="FINAL"?"Finalists":g.mergedTribeName,members:activePlayers().map(x=>x.name)}],message:"",timer:null,scores:[],detail:[],tiles:[]};
 const timer=(deadline,remaining)=>({deadline:deadline||null,remaining:Math.max(0,Number(remaining)||0)});
 const addScores=rows=>p.scores=rows.map(r=>({name:r.name,score:r.total}));
 if(g.winnerId){return publicReview(p);}
 const c=state.current;
 if(c){
  p.title=c.mode==="final"?"Final Tribal Council":"Tribal Council";
  p.message=c.tribeName;
  if(c.stage==="reveal"){
   p.message=c.revealIndex?"Vote "+c.revealIndex+" of "+c.revealOrder.length:"The votes are in.";
   if(c.revealIndex){const id=c.revealOrder[c.revealIndex-1];p.hero=name(id);if(roundImmunityIds(c).includes(id))p.detail=["Does not count — immunity"];}
   p.scores=Object.entries(c.revealCounts||{}).map(([id,n])=>({name:name(id),score:n}));
  }else if(c.stage==="voting"){p.message="Private voting in progress";const v=votingProgress(c);p.detail=[v.cast+" / "+v.total+" submitted"];}
  else if(c.stage==="rocks"){p.message=c.rocks?.fallback?"Card-draw tiebreak":"Rock draw";p.detail=["Eligible: "+(c.rocks?.poolIds||[]).map(name).join(", "), "Safe: "+[...new Set([...(c.immunityIds||[]),...(c.rocks?.fallback?[]:c.rocks?.tiedIds||[])])].map(name).join(", ")];}
  else if(c.stage==="hostlock"){const v=votingProgress(c);p.detail=[v.cast+" / "+v.total+" submitted"];}
  else p.detail=["Follow the host’s instructions."];
  if(c.mode==="elimination"&&c.immunityIds?.length&&c.stage!=="reveal"&&c.stage!=="idolPlay"){const immune=c.immunityIds.filter(id=>!(c.idolImmunityIds||[]).includes(id));if(immune.length)p.detail.push(immune.map(name).join(", ")+" immune");}
  return p;
 }
 if(!f||f.schema!==5)return p;
 if(stage===6&&d.eagleReveal&&eagleRevealReady()){
  p.title="Eagle Eye";p.layout="eagle-answer";p.message="The ten differences";p.answerImage=eagleKey();p.roster=[];return p;
 }
 if(eagleAdvantageReview()){
  p.title="Eagle Eye";p.hero=team(f.eagleWinnerId)+" wins!";p.message="No elimination — last shot in both Tribal Shuffle rounds";addScores(d.locked.rows);return p;
 }
 if(f.pending){p.title="Tribal Council";p.message="Next: "+(f.pending.tribeIds[f.pending.completed.length]==="MERGED"?g.mergedTribeName:team(f.pending.tribeIds[f.pending.completed.length]));p.detail=f.pending.immuneId?[name(f.pending.immuneId)+" has immunity"]:[];if(d.locked)addScores(d.locked.rows);return p;}
 if(tribeTransitionStatus()){p.message=tribeTransitionStatus()==="merge"?"Time to merge!":"Tribes will be reassigned";return p;}
 if(stage===0&&!f.lobbyShown&&!f.records.length){p.title="Meet the Tribes";p.layout="lobby";p.message="Your starting tribes";return p;}
 p.message=modernRules();
 if(isAdvantageStage(stage))p.detail=["Advantage Challenge — no elimination"];
 if(stage===6&&f.mindWinnerId)p.detail=[team(f.mindWinnerId)+" starts at 1:40. Other tribe joins at 1:30. Both stop at 0:00."];
 if(d.timer&&([0,1,2,4,6,10].includes(stage)||stage===3&&d.manualHidden))p.timer=timer(d.timer.deadline,d.timer.remaining);
 if(stage===0&&d.bf?.reveal){
  const b=d.bf,r=b.reveal;p.message=r.ready?"Territory reveal":"Allocations locked — place chips under cups";addScores(r.rows.map(x=>({id:x.id,name:x.name,total:r.scores[x.id]})));
  if(r.ready){p.tiles=bfVisibleTiles(b).map(t=>({label:"Territory "+(t.i+1),text:t.done?t.owner?team(t.owner):"Neutral":t.active?"Revealing":"Unrevealed",lines:t.cups.map(id=>team(id)+": "+r.rows.find(x=>x.id===id).values[t.i])}));if(r.index<b.n)p.hero=team(bfCupOrder(r,r.order[r.index])[r.cups])+" — territory "+(r.order[r.index]+1);}
  }else if(stage===3&&d.hiddenGame?.ready){const h=d.hiddenGame;p.layout="hidden";p.message=h.ended?"Challenge complete":team(hiddenActive(h))+" · "+(16-Object.keys(h.matches).length)+" points remaining";p.detail=[h.message,...g.tribes.map(t=>t.name+": "+(h.guesses?.[t.id]||0)+" guesses")];addScores(tribeScoreRows(hiddenScores(h)));p.tiles=Array.from({length:16},(_,i)=>({label:String(i+1),text:h.matches[i]?.card||(h.ended?d.hiddenKey[i]:"?"),tone:h.matches[i]?String(g.tribes.findIndex(t=>t.id===h.matches[i].tribeId)):"back",lines:h.matches[i]?[team(h.matches[i].tribeId)]:[]}));p.timer=timer(h.gameDeadline,h.ended?0:900);}

 else if(stage===4){const i=d.thinkRound||0;p.hero=THINK_CATEGORIES[i]||"Five rounds complete";if(i<5)p.detail=[THINK_KEYS[i].authority];addScores(g.tribes.map(t=>({id:t.id,name:t.name,total:(d.scores?.[t.id]||[]).slice(0,i).reduce((a,b)=>a+Number(b),0)})));}
 else if(stage===5&&d.mind){const m=d.mind;addScores(tribeScoreRows(m.scores));p.message=(m.tie?"Sudden death":"Round "+Math.min(3,m.round||1));if(m.phase==="playing"){p.hero=team(mindCurrent(m));p.detail=[...p.detail,...(m.attempt===0?m.words:[])];p.timer=timer(m.deadline,0);}}
 else if(stage===7&&d.shuffle){const m=d.shuffle;p.message="Round "+Math.min(m.round+1,2)+" of 2";if(m.round<2&&m.shot<12)p.hero=team(shuffleCurrent(m))+" shoots";p.detail=[m.round===2?"Rounds completed":12-m.shot+" shots remaining"];if(shuffleAdvantageId())p.detail.push(team(shuffleAdvantageId())+" has the last shot in both rounds");addScores(g.tribes.map(t=>({name:t.name,total:(d.scores?.[t.id]||[]).slice(0,m.round).reduce((a,b)=>a+Number(b),0)})));}
 else if(stage===8&&d.minorityControl){const m=d.minorityControl,ps=modernActive(),choices=d.minority?.[m.round]||{};p.message="Round "+(m.round+1)+" of 5";addScores(minorityTotals());if(m.phase==="picking"||m.phase==="locked"){p.hero=minorityProgress(choices,ps.map(x=>x.id))+" submitted";}else if(m.phase==="revealed"){const r=scoreMinority(choices,ps.map(x=>x.id));p.tiles=["A","B","C"].map(c=>({label:c,text:String(r.counts[c])+" players",lines:ps.filter(x=>choices[x.id]===c).map(x=>x.name+(r.winning===c?" +1":""))}));p.hero=r.winning?"Group "+r.winning+" scores":"No points — tie";if(m.deadline)p.timer=timer(m.deadline,0);}}
 else if(stage===9){p.message=d.pairs?"Matchups — winner advances, loser is eliminated.":"Choose a partner before the first matchup.";if(d.pairs)p.tiles=d.pairs.map((x,i)=>({label:"Pair "+(i+1),text:x.ids.map(name).join(" vs. "),lines:x.loserId&&player(x.loserId)?.status==="ELIMINATED"?[name(x.winnerId)+" advances",name(x.loserId)+" eliminated"]:[]}));}
 else if(stage===10&&d.pingOut){p.hero=modernActive().filter(x=>!d.pingOut.includes(x.id)).length+" still balancing";p.detail=modernActive().filter(x=>!d.pingOut.includes(x.id)).map(x=>x.name);}
 else if(stage===11&&d.duelIds){p.hero=d.duelIds.map(name).join(" vs. ");p.detail=["Safe: "+modernActive().filter(x=>!d.duelIds.includes(x.id)).map(x=>x.name).join(", ")];}
 else if(stage===12&&d.pitch){const q=d.pitch;p.hero=q.index<q.order.length?name(q.order[q.index])+" — finalist pitch":"Pitches complete";if(q.deadline)p.timer=timer(q.deadline,0);}
 if(d.locked&&stage!==9){addScores(d.locked.rows);if(!d.locked.slots||(d.tiedChoice||[]).length===d.locked.slots)p.detail=[...p.detail,(d.locked.selectWinner?"Winner: ":"Council: ")+[...d.locked.fixed,...(d.tiedChoice||[])].map(id=>stage<8?team(id):name(id)).join(", ")];}
 return p;
}
let spectatorToken=null,spectatorBusy=false,spectatorPending=false;
if(typeof location!=="undefined"&&typeof sessionStorage!=="undefined"){
 try{let t=new URL(location.href).searchParams.get("host");if(t){sessionStorage.setItem("tribalSpectatorToken",t);history.replaceState(null,"",location.pathname);}spectatorToken=sessionStorage.getItem("tribalSpectatorToken");}catch{}
}
function queuePublicUpdate(){
 if(!spectatorToken||typeof fetch!=="function")return;
 spectatorPending=true;if(spectatorBusy)return;spectatorBusy=true;
 Promise.resolve().then(async()=>{try{while(spectatorPending){spectatorPending=false;const r=await fetch("./api/public",{method:"POST",headers:{"Content-Type":"application/json","X-Host-Token":spectatorToken},body:JSON.stringify(publicSnapshot()),cache:"no-store"});if(!r.ok)break;}}catch{}finally{spectatorBusy=false;}});
}
if(typeof setInterval==="function")setInterval(queuePublicUpdate,3000);
// v5.1 host-controlled lobby and round helpers.
function renderTribeLobby(){
 return `<div class="card"><div class="kicker">Opening reveal</div><h2>Meet the Tribes</h2><div class="statgrid">${state.game.tribes.map((t,i)=>`<div class="stat tribe-stat" style="--tribe:${["#70aee9","#f0a05c","#7bcaa0"][i%3]}"><h3>${esc(t.name)} · ${tribeActivePlayers(t.id).length}</h3>${tribeActivePlayers(t.id).map(p=>`<div>${esc(p.name)}</div>`).join("")}</div>`).join("")}</div><p>Leave the membership screen on the TV while everyone finds their tribe.</p>${currentPartyPlan().start<=15?`<div class="notice"><strong>Short show run:</strong> Think Different and Mind Meld are omitted for this attendance. ${isAdvantageStage(6)?"Eagle Eye is an advantage challenge.":"Eagle Eye is an elimination challenge."}</div>`:""}${renderEagleKeySetup(true)}<button class="btn primary large" onclick="startBattlefrontFromLobby()">Continue to Battlefront</button></div>`;
}
function startBattlefrontFromLobby(){const f=modernFlow();if(!f||f.stage!==0||f.records.length)return;f.lobbyShown=true;saveState();render();}
function minorityProgress(choices,ids){return ids.filter(id=>["A","B","C"].includes(choices[id])).length+" / "+ids.filter(id=>choices[id]!=="SKIP").length;}
function skipMinorityPlayer(){
 const m=minorityState(),choices=minorityDraft()[m.round],id=m.order.find(x=>!choices[x]);
 if(m.phase!=="picking"||state.screen!=="minorityPick"||!id)return;
 if(prompt("Host PIN to skip player:")!==state.game.hostPin)return alert("Incorrect host PIN.");
 if(!confirm("Skip "+player(id).name+" for this round only? They receive zero points."))return;
 choices[id]="SKIP";minoritySelection=null;saveState();render();
}
function minorityRestoreControls(choices){
 const ids=Object.keys(choices).filter(id=>choices[id]==="SKIP");
 return ids.length?'<div class="small">Skipped this round:</div>'+ids.map(id=>`<button class="btn ghost" onclick="restoreMinorityPlayer('${id}')">Restore ${esc(player(id).name)} (PIN)</button>`).join(""):"";
}
function restoreMinorityPlayer(id){
 const m=minorityState(),choices=minorityDraft()[m.round];if(!["picking","locked"].includes(m.phase)||choices[id]!=="SKIP")return;
 if(prompt("Host PIN to restore player:")!==state.game.hostPin)return alert("Incorrect host PIN.");
 delete choices[id];m.phase="picking";minoritySelection=null;state.screen="minorityPick";saveState();render();
}
function correctClockPairs(){if(modernFlow()?.stage!==9||clockPairs().some(p=>p.loserId&&player(p.loserId)?.status==="ELIMINATED"))return;if(prompt("Host PIN:")!==state.game.hostPin)return;if(!confirm("Unlock all pairings before the first result?"))return;delete modernDraft().pairs;modernDraft().clockControl={locked:false,pairDraft:{}};saveState();render();}
function selectClockWinner(i,id){
 if(!modernGuard()||modernFlow().stage!==9)return;
 const pairs=clockPairs(),next=pairs.findIndex(p=>!p.loserId||player(p.loserId)?.status!=="ELIMINATED"),p=pairs[i];
 if(i!==next||!p||!p.ids.includes(id)||p.ids.some(x=>player(x)?.status!=="ACTIVE"))return;
 const loser=p.ids.find(x=>x!==id);
 if(!confirm(player(id).name+" advances and "+player(loser).name+" is eliminated?"))return;
 p.winnerId=id;p.loserId=loser;delete p.times;delete p.rematches;
 eliminateFlowPlayers([loser],"Against the Clock");saveState();
 if(pairs.every(x=>x.loserId&&player(x.loserId)?.status==="ELIMINATED"))return finishClockDuels();
 render();
}

// Exact edition/closed-list rules chosen for this game; alternate names normalize
// to the same canonical answer. Keep the full lists on the private host only.
const THINK_KEYS=[
 {authority:"United Nations M49 (sovereign states in Europe; UK aliases grouped)",url:"https://unstats.un.org/unsd/methodology/m49/overview",note:"Russia counts. Türkiye, Cyprus, Georgia, Armenia and Azerbaijan are classified in Asia. Kosovo and dependent territories are not separate entries. Game allowance: UK constituent countries all count as ONE United Kingdom answer.",answers:[
 "Albania","Andorra","Austria","Belarus","Belgium","Bosnia and Herzegovina|Bosnia","Bulgaria","Croatia","Czechia|Czech Republic","Denmark","Estonia","Finland","France","Germany","Greece","Hungary","Iceland","Ireland|Republic of Ireland","Italy","Latvia","Liechtenstein","Lithuania","Luxembourg","Malta","Moldova|Republic of Moldova","Monaco","Montenegro","Netherlands|Holland","North Macedonia|Macedonia","Norway","Poland","Portugal","Romania","Russia|Russian Federation","San Marino","Serbia","Slovakia","Slovenia","Spain","Sweden","Switzerland","Ukraine","United Kingdom|UK|Great Britain|Britain|England|Scotland|Wales|Northern Ireland","Vatican City|Vatican|Holy See"]},
 {authority:"Statistics Canada NAPCS 2022: home appliances at retail (closed game list)",url:"https://www23.statcan.gc.ca/imdb/p3VD.pl?CLV=1&CPV=561315&CST=17022022&CVD=1385180&D=1&Function=getVD&MLV=4&TVD=1384502",note:"Only these listed appliance types count, not brands, parts or generic categories. Game allowances: vacuum cleaner counts as the central vacuum example; air fryer counts with portable ovens. Variants and synonyms count once.",answers:[
 "Air conditioner|AC|Room air conditioner","Air purifier","Blender","Bread maker|Bread machine","Can opener|Electric can opener","Clothes dryer|Dryer","Coffee grinder","Coffee maker|Coffee machine","Curling iron","Deep fryer","Dehumidifier","Dishwasher","Electric frying pan|Electric skillet|Electric cooking pan","Electric griddle|Cooking griddle","Electric knife","Electric razor|Shaver","Electric toothbrush","Epilator|Depilatory","Fan|Electric fan","Food mixer|Stand mixer|Hand mixer","Food processor","Food steamer|Steamer","Footcare appliance|Foot spa","Freezer","Garbage disposal|Garburator","Hair dryer|Blow dryer","Heating pad","Humidifier","Iron|Steam iron|Flat iron (clothes)","Kettle|Electric kettle","Microwave|Microwave oven","Oven|Convection oven|Wall oven","Portable oven|Toaster oven|Air fryer","Range hood|Extractor hood","Refrigerator|Fridge","Rug cleaner|Carpet cleaner|Floor polisher","Sewing machine","Space heater|Room heater","Stove|Range|Cooktop","Toaster","Vacuum cleaner|Vacuum|Central vacuum","Washing machine|Clothes washer|Washer","Waste compactor|Trash compactor","Water filter|Water purifier","Water softener"]},
 {authority:"Government of Canada Language Portal — 12 Gregorian calendar months",url:"https://our-languages.canada.ca/en/writing-tips-plus/abbreviations-days-and-months",note:"Recognizable standard abbreviations count as the same month.",answers:["January|Jan","February|Feb","March|Mar","April|Apr","May","June|Jun","July|Jul","August|Aug","September|Sep|Sept","October|Oct","November|Nov","December|Dec"]},
 {authority:"Natural Resources Canada — 2025 Fuel Consumption Guide, May 21, 2025 edition",url:"https://natural-resources.canada.ca/sites/admin/files/documents/2025-05/2025-FuelConsumptionGuide.pdf",note:"Makes listed in the vehicle tables, including electric vehicles. Brand names, not vehicle models or parent companies. A closed edition intentionally excludes some real makes not represented.",answers:["Acura","Alfa Romeo","Aston Martin","Audi","Bentley","BMW","Bugatti","Buick","Cadillac","Chevrolet|Chevy","Chrysler","Dodge","Ferrari","FIAT","Ford","Genesis","GMC","Honda","Hyundai","Infiniti","Jaguar","Jeep","Kia","Lamborghini","Land Rover","Lexus","Lincoln","Lucid","Mazda","Mercedes-Benz|Mercedes|Benz","MINI","Mitsubishi","Nissan","Polestar","Porsche","Ram","Rivian","Rolls-Royce|Rolls Royce","Subaru","Tesla","Toyota","VinFast","Volkswagen|VW","Volvo"]},
 {authority:"Government of Canada — Provinces and territories",url:"https://www.canada.ca/en/immigration-refugees-citizenship/services/settle-canada/provinces-territories.html",note:"Ten provinces and three territories. Common abbreviations count.",answers:["Alberta|AB","British Columbia|BC","Manitoba|MB","New Brunswick|NB","Newfoundland and Labrador|Newfoundland|NL","Northwest Territories|NWT|NT","Nova Scotia|NS","Nunavut|NU","Ontario|ON","Prince Edward Island|PEI|PE","Quebec|QC","Saskatchewan|SK","Yukon|Yukon Territory|YT"]}
];
function normalizeThink(x){return String(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");}
function canonicalThink(i,value){const v=normalizeThink(value);if(!v)return null;const entry=THINK_KEYS[i]?.answers.find(a=>a.split("|").some(k=>normalizeThink(k)===v));return entry?.split("|")[0]||null;}
function thinkAnswerRows(i,query=""){const q=normalizeThink(query);return THINK_KEYS[i].answers.filter(a=>!q||a.split("|").some(k=>normalizeThink(k).includes(q))).map(a=>{const [name,...aliases]=a.split("|");return `<div class="player"><span>${esc(name)}${aliases.length?`<small style="display:block">${esc(aliases.join(" · "))}</small>`:""}</span></div>`;}).join("")||'<p class="small">No match in the fixed answer list.</p>';}
function filterThinkKey(i,value){const box=document.getElementById("thinkKeyRows_"+i);if(box)box.innerHTML=thinkAnswerRows(i,value);}
function renderThinkKey(i){const k=THINK_KEYS[i];return `<details class="setup-tribe"><summary>Private host answer key (${k.answers.length} accepted entries)</summary><p class="small">${esc(k.note)} <a href="${esc(k.url)}" target="_blank" rel="noopener">Reference</a></p><input type="search" placeholder="Search accepted names or aliases" oninput="filterThinkKey(${i},this.value)"><div id="thinkKeyRows_${i}" style="max-height:320px;overflow:auto">${thinkAnswerRows(i)}</div></details>`;}


// Post-game awards. No private ballot-to-voter associations leave this device.
function calculateReview(){
 const g=state.game,ps=g.players,cs=g.councils.filter(c=>c.mode==="elimination"),records=g.modernFlow?.records||[];
 const final=g.councils.find(c=>c.mode==="final"),byId=Object.fromEntries(ps.map(p=>[p.id,{
 id:p.id,name:p.name,received:0,survived:0,successful:0,opposition:0,streak:0,currentStreak:0,escaped:0,houdini:0,
 individual:0,tribal:0,tribes:new Set(),idolNegated:0,rocksSurvived:0,eliminationVotes:0,losses:0,partnerWin:0
 }]));
 const tracked=cs.length>0&&g.voteAwards?.councils===cs.length;
 const tribeTracked=records.filter(r=>r.stage<=7).every(r=>Array.isArray(r.membership)&&Array.isArray(r.winningTribeIds))&&records.some(r=>r.stage<=7);
 for(const p of ps){if(p.tribeId)byId[p.id].tribes.add(p.tribeId);}
 for(const change of g.tribeChanges||[])for(const snapshot of [change.before,change.after])for(const t of snapshot||[])for(const id of t.playerIds||[])byId[id]?.tribes.add(t.id);
 const eliminated=c=>c.eliminatedIds||(c.eliminatedId?[c.eliminatedId]:[]);
 for(const c of cs){
  const out=new Set(eliminated(c));
  for(const id of c.attendeeIds||[]){
   const a=byId[id];if(!a)continue;
   const raw=(c.rawCounts?.[id]||0)+(c.revoteCounts?.[id]||0);
   const valid=(c.effectiveCounts?.[id]||0)+(c.revoteCounts?.[id]||0);
   a.received+=raw;
   if(out.has(id))a.eliminationVotes=raw;else{a.survived++;if(valid)a.escaped++;a.houdini=Math.max(a.houdini,raw);}
   if(c.idolImmunityIds?.includes(id))a.idolNegated+=c.rawCounts?.[id]||0;
   if(c.rockPoolIds?.includes(id)&&!out.has(id))a.rocksSurvived++;

  }
 }
 for(const r of records){
  if(r.stage<=7){for(const t of r.membership||[])for(const id of t.playerIds||[]){const a=byId[id];if(a){a.tribes.add(t.id);if(r.winningTribeIds?.includes(t.id))a.tribal++;if(r.losingTribeIds?.includes(t.id))a.losses++;}}}
  if([8,10,11].includes(r.stage)&&byId[r.winnerId])byId[r.winnerId].individual++;
  if(r.stage===9)for(const p of r.pairs||[])if(byId[p.winnerId]){byId[p.winnerId].individual++;byId[p.winnerId].partnerWin++;}
 }
 if(tracked)for(const [id,v] of Object.entries(g.voteAwards.stats||{}))if(byId[id])Object.assign(byId[id],v);
 const all=Object.values(byId),finalists=all.filter(a=>ps.find(p=>p.id===a.id)?.status==="FINALIST"),awards=[];
 function add(title,criterion,rows,value,mode="max",allowZero=false){
  if(!rows.length)return;const values=rows.map(value),best=mode==="min"?Math.min(...values):Math.max(...values);
  if(!allowZero&&best<=0)return;const winners=rows.filter(a=>value(a)===best);
  awards.push({title,criterion,value:best,winners:winners.map(a=>a.name)});
 }
 const first=cs.find(c=>eliminated(c).length);if(first){const ids=new Set(eliminated(first));awards.push({title:"The Early Bird",criterion:"First voted out — or eliminated at the same first council",value:"First out",winners:all.filter(a=>ids.has(a.id)).map(a=>a.name)});}
 add("The Target","Most votes received, including negated votes and revotes",all,a=>a.received);
 add("The Survivor","Most Tribal Councils attended and survived",all,a=>a.survived);
 if(tracked){
  add("The Mastermind","Most councils voting for someone ultimately voted out (once per council)",all,a=>a.successful);
  add("The Lone Wolf","Most councils voting against a player who survived (without a successful vote)",all,a=>a.opposition);
  add("The Hot Streak","Longest consecutive successful voting streak",all,a=>a.streak);
 }
 add("The Houdini","Most votes received at one council they survived",all,a=>a.houdini);
 add("The Escape Artist","Most councils survived after receiving an effective vote",all,a=>a.escaped);
 if(finalists.length){
  add("Under the Radar","Fewest votes received among finalists",finalists,a=>a.received,"min",true);
  const untouched=finalists.filter(a=>a.received===0);if(untouched.length)awards.push({title:"The Untouchable",criterion:"Reached the final three without receiving a vote",value:0,winners:untouched.map(a=>a.name)});
 }
 add("Challenge Beast","Most individual challenge or duel victories",all,a=>a.individual);
 if(tribeTracked){
  add("Tribal Warrior","Most tribal challenge victories",all,a=>a.tribal);
  add("The Winning Machine","Most combined tribal and individual victories",all,a=>a.tribal+a.individual);
  add("The Underdog","Most tribal challenge losses before reaching the merge",all.filter(a=>!ps.find(p=>p.id===a.id)?.elimOrder||ps.find(p=>p.id===a.id).elimOrder>ps.length-11),a=>a.losses);
 }
 add("The Nomad","Most different starting / reassigned tribes",all.filter(a=>a.tribes.size>1),a=>a.tribes.size);
 add("The Idol Magician","Most votes negated by an idol protecting this player",all,a=>a.idolNegated);
 add("Between a Rock and a Hard Place","Most physical rock draws survived",all,a=>a.rocksSurvived);
 add("The Blindsided","Most votes received at the council of elimination",all,a=>a.eliminationVotes);
 add("The Heartbreaker","Defeated their chosen partner in Against the Clock",all,a=>a.partnerWin);
 const winner=byId[g.winnerId],juryVotes=Object.values(final?.rawCounts||{}).reduce((a,b)=>a+b,0);
 if(winner&&juryVotes>0&&final.rawCounts?.[g.winnerId]===juryVotes)awards.push({title:"The Clean Sweep",criterion:"Received every jury vote cast",value:juryVotes,winners:[winner.name]});
 return {awards,stats:all,tracked,tribeTracked,final,juryVotes};
}
function ordinal(n){const m=n%100;return n+([11,12,13].includes(m)?"th":({1:"st",2:"nd",3:"rd"}[n%10]||"th"));}
function finalStandings(review){
 const g=state.game,counts=review.final?.rawCounts||{},finalists=g.players.filter(p=>p.status==="FINALIST").sort((a,b)=>(a.id===g.winnerId?-1:b.id===g.winnerId?1:(counts[b.id]||0)-(counts[a.id]||0)));
 const out=g.players.filter(p=>p.status==="ELIMINATED").sort((a,b)=>(b.elimOrder||0)-(a.elimOrder||0));
 return [...finalists.map((p,i)=>({name:p.name,score:i===0?"Champion":((counts[p.id]||0)===(counts[finalists[1]?.id]||0)? "2nd"+(finalists.slice(1).filter(x=>(counts[x.id]||0)===(counts[p.id]||0)).length>1?" (tie)":""):"3rd")+" · "+(counts[p.id]||0)+" jury votes"})),...out.map((p,i)=>({name:p.name,score:ordinal(i+finalists.length+1)+" · jury"}))];
}
function reviewSlides(){
 const g=state.game,r=calculateReview(),winner=player(g.winnerId),final=r.final;
 const slides=[{title:"Winner",hero:winner?.name||"",message:"Champion",scores:(final?.attendeeIds||[]).map(id=>({name:player(id)?.name||"",score:final.rawCounts?.[id]||0})),detail:final?.tieReason?[final.tieReason]:[],layout:"award"}];
 r.awards.forEach(a=>slides.push({title:a.title,hero:a.winners.length>3?a.winners.length+" joint winners":a.winners.join(" · "),message:a.criterion,scores:[],detail:[String(a.value)],layout:a.winners.length>3?"award-group":"award",tiles:a.winners.length>3?a.winners.map(n=>({label:"",text:n,lines:[]})):[]}));
 const cs=g.councils.filter(c=>c.mode==="elimination");
 slides.push({title:"Game recap",hero:g.name,message:"The journey to the final three",layout:"recap",scores:[
 {name:"Tribal Councils",score:cs.length},{name:"Votes cast",score:cs.reduce((s,c)=>s+Object.values(c.rawCounts||{}).reduce((a,b)=>a+b,0)+Object.values(c.revoteCounts||{}).reduce((a,b)=>a+b,0),0)},
 {name:"Revotes",score:cs.filter(c=>c.revoteCounts).length},{name:"Rock draws",score:cs.filter(c=>c.resolution==="Rocks").length},
 {name:"Idol protections",score:cs.reduce((n,c)=>n+(c.idolImmunityIds||[]).length,0)},{name:"Tribe swaps",score:(g.tribeChanges||[]).length}
 ],detail:[],tiles:[]});
 const changes=(g.tribeChanges||[]).map((c,i)=>({label:c.kind==="consolidate"?"Tribe consolidation":"Tribe reshuffle",text:c.before.map(t=>t.playerIds.length).join("–")+" → "+c.after.map(t=>t.playerIds.length).join("–"),lines:c.after.map(t=>t.name+": "+t.playerIds.length+" players")}));
 if(g.modernFlow?.records.some(x=>x.stage===8))changes.push({label:"Merge",text:"11 players",lines:[g.mergedTribeName]});
 for(let i=0;i<changes.length;i+=4)slides.push({title:"Tribe milestones",layout:"recap",tiles:changes.slice(i,i+4)});
 const events=(g.modernFlow?.records||[]).map(rec=>({label:rec.name,text:rec.skipped?"Skipped — no advantage":rec.winnerId?(player(rec.winnerId)?.name||tribe(rec.winnerId)?.name||""):(rec.winningTribeIds||[]).map(id=>tribe(id)?.name||"").join(", "),lines:rec.eliminatedIds?.length?["Out: "+rec.eliminatedIds.map(id=>player(id)?.name||"").join(", ")]:[]}));
 for(let i=0;i<events.length;i+=4)slides.push({title:"Challenge recap",hero:"",message:"Challenges "+(i+1)+"–"+Math.min(i+4,events.length),layout:"recap",tiles:events.slice(i,i+4)});
 const standing=finalStandings(r);
 for(let i=0;i<standing.length;i+=8)slides.push({title:"Final standings",message:(i+1)+"–"+Math.min(i+8,standing.length)+" of "+standing.length,layout:"standings",tiles:standing.slice(i,i+8).map(x=>({label:x.score,text:x.name,lines:[]}))});
 return slides;
}
function profileSlide(id){
 const r=calculateReview(),a=r.stats.find(x=>x.id===id);if(!a)return null;
 const scores=[{name:"Councils survived",score:a.survived},{name:"Votes received",score:a.received},{name:"Successful councils",score:r.tracked?a.successful:"—"},{name:"Individual victories",score:a.individual},{name:"Tribal victories",score:r.tribeTracked?a.tribal:"—"},{name:"Idol votes negated",score:a.idolNegated}];
 return {title:"Player profile",hero:a.name,message:r.awards.filter(x=>x.winners.includes(a.name)).map(x=>x.title).join(" · "),scores,layout:"recap",detail:[]};
}
function currentReviewSlide(){const g=state.game,slides=reviewSlides();return g.reviewProfileId?profileSlide(g.reviewProfileId)||slides[0]:slides[Math.max(0,Math.min(slides.length-1,g.reviewIndex||0))];}
function openReview(){if(!state.game?.winnerId)return;state.screen="review";saveState();render();}
function moveReview(dir){const g=state.game;if(!g?.winnerId)return;delete g.reviewProfileId;g.reviewIndex=Math.max(0,Math.min(reviewSlides().length-1,(g.reviewIndex||0)+dir));saveState();render();}
function setReviewProfile(id){const g=state.game;if(!g?.winnerId||id&&!player(id))return;if(id)g.reviewProfileId=id;else delete g.reviewProfileId;saveState();render();}
function renderReview(){
 const g=state.game;if(!g?.winnerId)return showHistory();
 const r=calculateReview(),slides=reviewSlides(),p=currentReviewSlide();
 app.innerHTML=header(g.name)+topbar("Post-game review")+ `<div class="card center"><div class="kicker">${g.reviewProfileId?"Player profile":(g.reviewIndex||0)+1+" / "+slides.length}</div><h2>${esc(p.title)}</h2><div class="big-name">${esc(p.hero||"")}</div><p>${esc(p.message||"")}</p>${(p.detail||[]).map(x=>`<div class="notice">${esc(x)}</div>`).join("")}<div class="statgrid">${(p.scores||[]).map(x=>`<div class="stat"><span>${esc(x.name)}</span><strong>${esc(x.score)}</strong></div>`).join("")}</div>${(p.tiles||[]).map(x=>`<div class="player"><span>${esc(x.label)}<br><strong>${esc(x.text)}</strong></span><small>${esc((x.lines||[]).join(" · "))}</small></div>`).join("")}<div class="actions"><button class="btn secondary" onclick="moveReview(-1)" ${!g.reviewProfileId&&(g.reviewIndex||0)===0?"disabled":""}>Previous</button><button class="btn primary large" onclick="moveReview(${g.reviewProfileId?0:1})" ${!g.reviewProfileId&&(g.reviewIndex||0)>=slides.length-1?"disabled":""}>${g.reviewProfileId?"Return to review":"Next screen"}</button></div></div><div class="card"><h3>Optional player profile</h3><select onchange="setReviewProfile(this.value)">${selectOptions(g.players.slice().sort(byName),g.reviewProfileId||"","Choose a player…")}</select>${!r.tracked?`<p class="small">This game started before private vote tracking was available. Vote-side awards are omitted rather than guessed.</p>`:""}<button class="btn ghost" onclick="showHistory()">Game history</button></div>`;
}
function publicReview(base){
 const g=state.game,p=currentReviewSlide();return {...base,title:p.title,hero:p.hero||"",message:p.message||"",detail:p.detail||[],scores:p.scores||[],tiles:p.tiles||[],layout:p.layout||"recap",roster:[],timer:null};
}

render();
queuePublicUpdate();
