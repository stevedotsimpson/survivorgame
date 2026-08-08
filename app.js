
const STORAGE_KEY = "tribalVoteGame_v1";
const BUILD_VERSION = "v3.3";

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
function saveState(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function loadState(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); }
  catch { return null; }
}
function esc(s=""){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m])); }
function activePlayers(){ return state.game.players.filter(p => p.status === "ACTIVE" || p.status === "FINALIST"); }
function jurors(){ return state.game.players.filter(p => p.status === "ELIMINATED").sort((a,b)=>(a.elimOrder||0)-(b.elimOrder||0)); }
function finalists(){ return state.game.players.filter(p => p.status === "FINALIST"); }
function player(id){ return state.game.players.find(p => p.id === id); }
function tribe(id){ return state.game.tribes.find(t => t.id === id); }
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
  return `${mainButton}<div class="brand"><div class="flame">🔥</div><h1>Tribal Vote</h1><p>${esc(sub || "Offline Survivor-style party voting")}</p></div>`;
}
function topbar(title){
  return `<div class="topbar"><div><div class="kicker">${esc(title)}</div></div></div>`;
}
function render(){
  if (!state.game) return renderSetup();
  if (state.screen === "dashboard") return renderDashboard();
  if (state.screen === "councilSetup") return renderCouncilSetup();
  if (state.screen === "councilConfirm") return renderCouncilConfirm();
  if (state.screen === "managePlayers") return renderManagePlayers();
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
  const oldCount = Number(document.querySelector("#tribeCount")?.value || 2);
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
    <footer>Everything stays on this device. • Build ${BUILD_VERSION}</footer>`;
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
  state.game = {name,hostPin:pin,phase:"PREMERGE",tribes,players,mergedTribeName:"Merged Tribe",councils:[],flow:{stage:1,puzzlePenaltyTribeIds:[],journeyIdolEarners:[],journey:null,pingPongWinnerId:null,houseCompetitorIds:[]},createdAt:Date.now()};
  state.current = null;
  state.screen = "dashboard";
  saveState(); render();
}

function renderDashboard(){
  const g = state.game;
  const active = activePlayers();
  const out = jurors();
  const totalPlayers = g.players.length;
  const phaseLabel = g.phase === "PREMERGE" ? "Pre-Merge" : g.phase === "MERGED" ? "Merged" : "Final Three";
  const flow=ensureFlow(), flowMeta=flowInfo();
  let roster = "";
  if(g.phase === "PREMERGE"){
    roster = `<div class="tribes">${g.tribes.map(t=>{
      const ps = active.filter(p=>p.status==="ACTIVE" && p.tribeId===t.id).sort(byName);
      return `<div class="card"><div class="kicker">Tribe</div><h3>${esc(t.name)}</h3>${ps.length?ps.map(p=>`<div class="player"><span>${esc(p.name)}</span><span class="badge">ACTIVE</span></div>`).join(""):`<div class="small">No active players.</div>`}</div>`;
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
      <div class="notice"><strong>Current game stage:</strong> ${flowStage()}. ${esc(flowMeta.name)} <span class="small">(${esc(flowMeta.type)})</span><br><button class="btn primary" style="margin-top:10px" onclick="openGameFlow()">Open Game Flow</button></div>
      <div class="actions">
        ${state.current
          ? `<button class="btn primary" onclick="resumeCurrentCouncil()">↩ Resume Current Council</button>
             <button class="btn danger" onclick="emergencyClearCurrentCouncil()">Emergency Clear Current Council</button>`
          : g.winnerId
            ? `<button class="btn primary" onclick="showHistory()">🏆 View Winner & Final Results</button>`
            : g.phase==="FINAL"
              ? `<button class="btn primary" onclick="beginFinalCouncil()">🏆 Begin Final Tribal Council</button>`
              : `<button class="btn primary" onclick="startCouncilSetup()">🔥 Start Tribal Council</button>`}
        ${g.phase==="PREMERGE" && !state.current ? `<button class="btn secondary" onclick="mergeTribes()">Merge Tribes</button>` : ""}
        ${!state.current && !g.winnerId ? `<button class="btn secondary" onclick="openManagePlayers()">Manage Players</button>` : ""}
        ${!state.current && !g.winnerId && g.phase!=="FINAL" ? `<button class="btn secondary" onclick="beginManualElimination()">Manually Eliminate Player</button>` : ""}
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
    <footer>Votes are stored only as anonymous totals. • Build ${BUILD_VERSION}</footer>`;
}

function startCouncilSetup(){
  if(state.game.phase==="FINAL") return;
  state.current = {mode:"elimination", eliminationCount:1, tribeId:null, tribeName:null, voterIds:[], targetIds:[], immunityIds:[], idolImmunityIds:[], votes:{}, voterIndex:0, justRecorded:false, stage:"setup", revealOrder:[], revealIndex:0, revealCounts:{}, announced:false, startedAt:Date.now()};
  state.screen = "councilSetup";
  saveState(); render();
}
function renderCouncilSetup(){
  const g=state.game, c=state.current;
  let tribeSelect="";
  if(g.phase==="PREMERGE"){
    const opts=g.tribes.map(t=>`<option value="${t.id}" ${c.tribeId===t.id?"selected":""}>${esc(t.name)}</option>`).join("");
    tribeSelect=`<label>Which tribe is going to Tribal Council?</label>
      <select id="councilTribe" onchange="setCouncilTribe(this.value)"><option value="">Choose tribe...</option>${opts}</select>`;
  } else {
    if(!c.tribeId){
      c.tribeId="MERGED"; c.tribeName=g.mergedTribeName;
      c.voterIds=activePlayers().filter(p=>p.status==="ACTIVE").map(p=>p.id);
      c.targetIds=[...c.voterIds]; saveState();
    }
  }
  const attendees=c.targetIds.map(player).filter(Boolean);
  const immunities=attendees.length?`<div class="checklist">${attendees.map(p=>`<label class="check"><input type="checkbox" value="${p.id}" ${c.immunityIds.includes(p.id)?"checked":""} onchange="toggleImmunity('${p.id}',this.checked)"> <span>${esc(p.name)}</span></label>`).join("")}</div>`:`<div class="small">Choose a tribe first.</div>`;
  const totalActive=state.game.players.filter(p=>p.status==="ACTIVE").length;
  const canDouble=attendees.length>=3 && totalActive>=5;
  const canTriple=attendees.length>=4 && totalActive>=6;
  app.innerHTML = header(g.name)+topbar("Tribal Council Setup")+`
    <div class="card">
      ${tribeSelect}
      <label>How many people are being voted out?</label>
      <select id="elimCount" onchange="setEliminationCount(Number(this.value))">
        <option value="1" ${(c.eliminationCount||1)===1?"selected":""}>1 person</option>
        <option value="2" ${(c.eliminationCount||1)===2?"selected":""} ${canDouble?"":"disabled"}>2 people</option>
        <option value="3" ${(c.eliminationCount||1)===3?"selected":""} ${canTriple?"":"disabled"}>3 people</option>
      </select>
      <div class="small" style="margin-top:6px">In a multi-elimination Tribal Council, every voter selects that many different names. Any elimination spot already settled is locked in; only unresolved spot(s) go to a revote. If the revote is still tied, all players still eligible for elimination draw physical rocks and the host records the result.</div>
      <label>Does anyone have immunity?</label>
      <div class="small" style="margin-bottom:8px">Leave everyone unchecked for no immunity. Immune players still appear on ballots, but votes against them will not count.</div>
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
  state.screen="dashboard";
  saveState(); render();
}
function setCouncilTribe(id){
  const t=tribe(id); if(!t) return;
  const ps=state.game.players.filter(p=>p.status==="ACTIVE" && p.tribeId===id);
  state.current.tribeId=id; state.current.tribeName=t.name;
  state.current.voterIds=ps.map(p=>p.id);
  state.current.targetIds=ps.map(p=>p.id);
  state.current.immunityIds=[];
  saveState(); render();
}
function toggleImmunity(id, checked){
  const arr=state.current.immunityIds;
  if(checked && !arr.includes(id)) arr.push(id);
  if(!checked) state.current.immunityIds=arr.filter(x=>x!==id);
  saveState();
}
function setEliminationCount(n){
  state.current.eliminationCount = [1,2,3].includes(n) ? n : 1;
  saveState(); render();
}
function validateCouncilForVoting(){
  const c=state.current;
  if(!c || c.voterIds.length<2) return "At least two voters are required.";
  const eliminationCount=c.eliminationCount||1;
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
  c.revote=null;
  c.stage="voting"; c.voterIndex=0; c.votes={}; c.justRecorded=false; c.ballotOpen=false; c.ballotOrder=[];
  ballotSelections=[];
  state.screen="vote"; saveState(); render();
}
function isRevote(c){ return c && c.voteRound==="REVOTE"; }
function roundVoterIds(c){ return isRevote(c) ? c.revote.voterIds : c.voterIds; }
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
  if(c.voterIndex>=voters.length){ state.screen="hostLock"; c.stage="hostlock"; saveState(); return render(); }
  const voter=player(voters[c.voterIndex]);
  if(!voter) return;
  if(!c.ballotOpen){
    const roundLabel=isRevote(c)?"Revote":(c.mode==="final"?"Final Tribal Council":"Voting Booth");
    const msg=c.justRecorded
      ? `<div class="kicker">Vote recorded</div><h2>Pass the device to <span style="color:var(--accent2)">${esc(voter.name)}</span>.</h2>`
      : `<div class="kicker">${roundLabel}</div><h2>${esc(voter.name)}, it is your turn to vote.</h2>`;
    app.innerHTML=header(g.name)+`<div class="handoff"><div class="card">${msg}
      <p class="small">Your ballot will appear only after you tap the button.</p>
      <button class="btn primary large" onclick="openBallot()">${esc(voter.name.toUpperCase())} IS READY</button>
    </div></div>`;
    return;
  }
  const selectionCount=roundSelectionCount(c);
  const eligibleTargetIds=roundTargetIds(c).filter(id=>c.mode==="final" || id!==voter.id);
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
    <div class="actions"><button class="btn primary large" ${ballotSelections.length===selectionCount?"":"disabled"} onclick="submitBallot()">Confirm ${selectionCount===1?"Vote":selectionCount+" Votes"}</button></div>
  </div>`;
}
function openBallot(){
  const c=state.current;
  const voters=roundVoterIds(c);
  const voter=player(voters[c.voterIndex]);
  ballotSelections=[];
  const eligible=roundTargetIds(c).filter(id=>c.mode==="final" || id!==voter?.id);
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
  if(ballotSelections.length!==required) return;
  const names=ballotSelections.map(id=>player(id)?.name||"?");
  const wording=c.mode==="final"
    ? `Vote for ${names[0]} to win?`
    : required>1
      ? `Cast votes for ${humanList(names)}?`
      : `Vote for ${names[0]}?`;
  if(!confirm(wording)) return;
  const votes=roundVotes(c);
  for(const id of ballotSelections) votes[id]=(votes[id]||0)+1;
  c.voterIndex++;
  c.ballotOpen=false;
  c.ballotOrder=[];
  c.justRecorded=true;
  ballotSelections=[];
  if(c.voterIndex>=roundVoterIds(c).length){
    c.stage="hostlock"; state.screen="hostLock";
  }
  saveState(); render();
}

function renderHostLock(){
  const c=state.current, g=state.game;
  app.innerHTML=header(g.name)+`<div class="handoff"><div class="card center">
    <div class="kicker">${c.mode==="final"?"Jury voting complete":isRevote(c)?"Revote complete":"Voting complete"}</div>
    <h2>Please return the device to the host.</h2>
    <p class="small">Results are locked.</p>
    <label>Host PIN</label>
    <input id="unlockPin" type="password" inputmode="numeric" maxlength="4" style="max-width:240px;margin:0 auto" />
    <div class="actions"><button class="btn primary large" onclick="unlockReveal()">Host Access</button></div>
  </div></div>`;
}
function unlockReveal(){
  const pin=document.getElementById("unlockPin").value;
  if(pin!==state.game.hostPin) return alert("Incorrect host PIN.");
  const c=state.current;
  // Immunity idols are played only after the original elimination vote,
  // before any results are read. They are not replayed on revotes or FTC.
  if(c.mode==="elimination" && !isRevote(c)){
    // Party rule: immunity idols are not valid when 3 or fewer players
    // are attending Tribal Council. In that case, skip the idol step.
    if(c.targetIds.length<=3){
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
  c.revealOrder=buildDramaticReveal(c);
  c.revealIndex=0; c.revealCounts={}; c.announced=false; c.stage="reveal";
  state.screen="reveal"; saveState(); render();
}
function toggleIdolImmunity(id, checked){
  const c=state.current;
  if(!c || c.mode!=="elimination" || isRevote(c)) return;
  c.idolImmunityIds=Array.isArray(c.idolImmunityIds)?c.idolImmunityIds:[];
  if(checked && !c.idolImmunityIds.includes(id)) c.idolImmunityIds.push(id);
  if(!checked) c.idolImmunityIds=c.idolImmunityIds.filter(x=>x!==id);
  saveState();
}
function renderIdolPlay(){
  const c=state.current, g=state.game;
  if(!c || c.mode!=="elimination" || isRevote(c)) return prepareReveal();
  if(c.targetIds.length<=3){
    c.idolImmunityIds=[];
    return prepareReveal();
  }
  const preImmune=new Set((c.immunityIds||[]).filter(id=>!(c.idolImmunityIds||[]).includes(id)));
  const selected=new Set(c.idolImmunityIds||[]);
  const attendees=c.targetIds.map(player).filter(Boolean);
  app.innerHTML=header(g.name)+topbar("Immunity Idols")+`
    <div class="card">
      <div class="kicker">Before the votes are read</div>
      <h2>Are any immunity idols being played?</h2>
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
        ${invalid?`<div class="immune-stamp">DOES NOT COUNT — ${(c.idolImmunityIds||[]).includes(lastP.id)?"IDOL":"IMMUNE"}</div>`:""}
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
      ${invalid?`<div class="immune-stamp">DOES NOT COUNT — ${(c.idolImmunityIds||[]).includes(lastId)?"IDOL":"IMMUNE"}</div>`:""}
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
    votes:{},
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
  const c=state.current;
  if(!c || !c.revote) return;
  // House rule: after a deadlocked revote, every attendee who is still eligible
  // for elimination draws PHYSICAL rocks. The app identifies the pool and the
  // host records the actual loser(s); the app never simulates the rock draw.
  const automatic=new Set([...(c.revote.automaticIds||[]),...(c.revote.lockedOnRevoteIds||[])]);
  const immune=new Set(c.immunityIds||[]);
  const pool=c.voterIds.filter(id=>!automatic.has(id) && !immune.has(id) && player(id)?.status==="ACTIVE");
  const slots=c.revote.secondTieSlots||c.revote.slotsLeft||1;
  c.rocks={poolIds:pool,slots,selectedIds:[]};
  c.stage="rocks"; state.screen="rocks"; saveState(); render();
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
  if(!confirm(`Confirm ${names.join(" and ")} ${names.length===1?"was":"were"} eliminated by the physical rock draw?`)) return;
  const finalIds=[...(c.revote.automaticIds||[]),...(c.revote.lockedOnRevoteIds||[]),...r.selectedIds];
  finalizeEliminations(finalIds,"Rocks");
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
  const immuneNames=(c.immunityIds||[]).map(id=>esc(player(id)?.name||"?")).join(", ");
  const selected=new Set(r.selectedIds||[]);
  const drawNames=r.poolIds.map(id=>esc(player(id)?.name||"?")).join(", ");
  app.innerHTML=header(g.name)+`<div class="reveal-wrap"><div class="card reveal-card center">
    <div class="kicker">Deadlocked Revote</div>
    <h2>We are going to rocks.</h2>
    ${lockedNames?`<div class="notice"><strong>Already eliminated tonight:</strong> ${lockedNames}</div>`:""}
    <div class="notice"><strong>Drawing physical rocks:</strong> ${drawNames}</div>
    ${immuneNames?`<div class="small"><strong>Safe / not drawing:</strong> ${immuneNames}</div>`:""}
    <p>Conduct the rock draw in person. Then select ${r.slots===1?"the player":"the "+r.slots+" players"} who drew the losing rock${r.slots===1?"":"s"}.</p>
    <div class="vote-grid">${r.poolIds.map(id=>`<button class="vote-btn ${selected.has(id)?"selected":""}" onclick="toggleRockSelection('${id}')">${selected.has(id)?"✓ ":""}${esc(player(id)?.name||"?")}</button>`).join("")}</div>
    <div class="notice">Selected ${(r.selectedIds||[]).length} of ${r.slots}</div>
    <button class="btn danger large" ${(r.selectedIds||[]).length===r.slots?"":"disabled"} onclick="confirmRockResult()">Confirm Rock Elimination${r.slots===1?"":"s"}</button>
  </div></div>`;
}

function escAttr(s=""){ return String(s).replace(/'/g,"&#39;").replace(/"/g,"&quot;"); }

function finalizeEliminations(loserIds, resolution="Vote"){
  const c=state.current, g=state.game;
  const raw={...c.votes}, effective=effectiveVoteCounts(c);
  const ordered=[...loserIds];
  let elimNo=jurors().length+1;
  for(const id of ordered){
    const loser=player(id);
    if(!loser || loser.status!=="ACTIVE") continue;
    loser.status="ELIMINATED"; loser.elimOrder=elimNo++;
  }
  g.councils.push({
    id:uid("tc"), number:g.councils.filter(x=>x.mode==="elimination").length+1,
    mode:"elimination", eliminationCount:ordered.length, tribeName:c.tribeName, attendeeIds:[...c.targetIds],
    immunityIds:[...c.immunityIds], idolImmunityIds:[...(c.idolImmunityIds||[])], rawCounts:raw, effectiveCounts:effective,
    revoteCounts:c.revote?{...c.revote.votes}:null,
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
  if(state.current || state.game.winnerId) return;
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
  const p=player(id);
  if(!p || p.status!=="ACTIVE") return;
  if(playerHasCompletedCouncilHistory(id)) return alert("This player has completed Tribal Council history and cannot be removed. Use a normal or manual elimination instead.");
  if(!confirm(`Remove ${p.name} from the game entirely? This is intended only for roster corrections.`)) return;
  state.game.players=state.game.players.filter(x=>x.id!==id);
  saveState(); render();
}
function addManagedPlayer(){
  const g=state.game;
  if(g.phase==="FINAL") return alert("Players cannot be added after the Final Three has been reached.");
  const name=(document.getElementById("newPlayerName")?.value||"").trim();
  if(!name) return alert("Enter a player name.");
  if(g.players.some(p=>p.name.toLowerCase()===name.toLowerCase())) return alert("Each player needs a unique name.");
  let tribeId=null;
  if(g.phase==="PREMERGE"){
    tribeId=document.getElementById("newPlayerTribe")?.value||g.tribes[0]?.id||null;
  }
  g.players.push({id:uid("p"),name,tribeId,status:"ACTIVE",elimOrder:null});
  saveState(); render();
}


function openGameFlow(){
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
  if(state.current || state.game.phase==="FINAL" || state.game.winnerId) return;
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
  if(state.game.phase!=="PREMERGE") return;
  const name=prompt("Name of the merged tribe:", state.game.mergedTribeName || "Merged Tribe");
  if(name===null) return;
  if(!confirm(`Merge all remaining players into "${name.trim()||"Merged Tribe"}"?`)) return;
  state.game.mergedTribeName=name.trim()||"Merged Tribe";
  state.game.phase="MERGED"; saveState(); render();
}

function beginFinalCouncil(){
  const fs=finalists(), js=jurors();
  if(fs.length!==3) return alert("Final Tribal Council requires exactly three finalists.");
  if(js.length<1) return alert("There are no jurors.");
  state.current={
    mode:"final", tribeId:"FINAL", tribeName:"Final Tribal Council",
    voterIds:js.map(p=>p.id), targetIds:fs.map(p=>p.id), immunityIds:[],
    votes:{}, voterIndex:0, justRecorded:false, ballotOpen:false, ballotOrder:[], stage:"voting",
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
    attendeeIds:fs.map(p=>p.id), jurorIds:[...c.voterIds], immunityIds:[],
    rawCounts:{...c.votes}, effectiveCounts:{...c.votes},
    winnerId, tieReason:reason, startedAt:c.startedAt, endedAt:Date.now()
  });
  g.winnerId=winnerId;
  state.current=null; state.screen="history"; saveState(); render();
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
  const overall=g.players.map(p=>({p,s:historicalStats(p.id)})).sort((a,b)=>a.p.name.localeCompare(b.p.name));
  app.innerHTML=header(g.name)+topbar("Game History")+`
    <div class="card">
      <h2>${g.winnerId?`🏆 Winner: ${esc(player(g.winnerId)?.name||"")}`:"Tribal Council History"}</h2>
      ${items||`<div class="small">No completed Tribal Councils yet.</div>`}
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
render();
