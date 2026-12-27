const vm=require("node:vm"),fs=require("node:fs"),assert=require("node:assert/strict");
const app={innerHTML:""};let values={},stored=null,pin="2468",alerts=[];
const ctx=vm.createContext({document:{getElementById:id=>id==="app"?app:values[id]||null,querySelector:()=>null},navigator:{},localStorage:{getItem:()=>stored,setItem:(k,v)=>stored=v},alert:m=>alerts.push(m),prompt:()=>pin,confirm:()=>true,console});
vm.runInContext(fs.readFileSync(require("node:path").join(__dirname,"../app.js"),"utf8"),ctx);
const run=s=>vm.runInContext(s,ctx),data=()=>JSON.parse(run("JSON.stringify(state)")),eq=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b);
function seed(n){run(`state=(()=>{let i=0;const tribes=[0,1,2].map(i=>({id:"t"+i,name:"Tribe "+i}));const players=Array.from({length:${n}},(_,j)=>({id:"p"+j,name:"Player "+j,tribeId:"t"+j%3,status:"ACTIVE",elimOrder:null}));return {game:{name:"Test",hostPin:"2468",phase:"PREMERGE",tribes,players,startingPlayerCount:${n},startingTribeCount:3,councils:[],tribeChanges:[],tribalRound:null,modernFlow:createModernFlow(),mergedTribeName:"Merge"},current:null,screen:"flow"};})();saveState();render()`);}
function transition(){let t=run("tribeTransitionStatus()");if(t==="merge"){pin="Merge";run("mergeTribes()");pin="2468";}else if(t)run(`openTribeTransition('${t}');applyTribeTransition()`);assert.equal(run("tribeTransitionStatus()"),null);}
function check(stage,n){assert.equal(run("modernFlow().stage"),stage);assert.equal(run("activePlayers().length"),n);assert(run("modernGuard()"));}
function council(){run('startModernCouncil()');assert.equal(data().screen,"councilSetup");assert.equal(run("validateCouncilForVoting()"),null);run('(()=>{let c=state.current,id=c.targetIds.find(id=>!c.immunityIds.includes(id));c.votes={[id]:1};finalizeEliminations([id])})()');}
function resolveRank(){let l=data().game.modernFlow.draft.locked;assert(l,"missing locked ranking");l.tied.slice(0,l.slots).forEach(id=>run(`toggleModernTie('${id}')`));run("commitModernRanking()");}
function pendingCouncils(){const p=data().game.modernFlow.pending;if(!p)return;for(let i=0;i<p.tribeIds.length;i++){council();if(i<p.tribeIds.length-1)assert.equal(run("tribeTransitionStatus()"),null);}}
function score(stage){if(stage===0)run("startBattlefrontFromLobby()");const cfg=JSON.parse(run("JSON.stringify(modernScoreConfig())"));for(const [i,r] of cfg.rows.entries())for(let j=0;j<cfg.cols.length;j++){const v=stage===1?i+1:stage===6?j===0?i+5:0:i+1;run(`setModernScore('${r.id}',${j},'${v}')`);}run("lockModernScores()");resolveRank();}
const tables={16:[16,16,15,15,14,13,13,12,11],17:[17,17,16,16,15,14,13,12,11],18:[18,18,17,16,15,14,13,12,11],19:[19,19,18,17,15,14,13,12,11],20:[20,20,19,18,16,14,13,12,11],21:[21,21,20,18,16,14,13,12,11],22:[22,22,20,18,16,14,13,12,11],23:[23,23,21,19,17,15,13,12,11]};
for(let n=16;n<=23;n++){
 seed(n);
 for(let stage=0;stage<8;stage++){transition();check(stage,tables[n][stage]);if(stage===7)eq(run("activeTribeSizes().map(x=>x.count)"),[6,6]);score(stage);pendingCouncils();assert.equal(run("activePlayers().length"),tables[n][stage+1]);}
 transition();check(8,11);assert.equal(data().game.phase,"MERGED");
 for(let i=0;i<5;i++){
  run("beginMinorityRound()");let order=data().game.modernFlow.draft.minorityControl.order;
  for(let j=0;j<order.length;j++)run(`chooseMinority('${j===0?"C":j<=4?"B":"A"}');confirmMinorityChoice()`);
  assert.equal(data().game.modernFlow.draft.minorityControl.phase,"locked");
  const pub=JSON.parse(run("JSON.stringify(publicSnapshot())"));assert.equal(pub.tiles.length,0);
  run("revealMinorityRound()");if(i<4)run("nextMinorityRound()");
 }
 run("lockMinorityRanking()");resolveRank();council();check(9,10);
 let ids=JSON.parse(run("JSON.stringify(modernActive().map(p=>p.id))"));ids.forEach((id,i)=>run(`chooseClockPartner(${Math.floor(i/2)},${i%2},'${id}')`));run("lockClockPairs()");
 for(let i=0;i<5;i++){run(`selectClockWinner(${i},clockPairs()[${i}].ids[0])`);assert.equal(run("activePlayers().length"),9-i);}
 check(10,5);
 run("modernActive().slice(1).forEach(p=>togglePingOut(p.id));finishModernPing(modernActive()[0].id)");council();check(11,4);
 let eligible=JSON.parse(run("JSON.stringify(modernActive().filter(p=>p.id!==modernFlow().pingWinnerId).map(p=>p.id))"));values.modernJenga1={value:eligible[0]};values.modernJenga2={value:eligible[1]};run("lockModernDuelists()");values.modernJengaLoser={value:eligible[1]};run("finishModernFinalStand()");check(12,3);
 assert.equal(run("jurors().length"),n-3);run("beginFinalCouncil()");const w=data().current.targetIds[0];run(`state.current.votes={'${w}':${n-3}};finalizeWinner('${w}','Jury vote')`);assert.equal(data().game.winnerId,w);
 assert.equal(data().game.modernFlow.records.length,12);console.log("PASS full",n,"player event, jury",n-3);
}
// Live controllers, actual hidden key, score integrity.
seed(16);run("delete modernFlow().scheduleVersion;saveState();render();startBattlefrontFromLobby()");
const allocs={t0:[8,0,6,2,7,1,6],t1:[3,7,6,5,2,6,1],t2:[5,3,3,8,4,0,7]};
for(const [id,arr] of Object.entries(allocs))arr.forEach((v,i)=>run(`setBattlefrontAllocation('${id}',${i},'${v}')`));
run("lockBattlefrontAllocations();beginBattlefrontReveal()");assert(!run("JSON.stringify(publicSnapshot())").includes('"lines":["Tribe'));
for(let i=0;i<21;i++)run("revealBattlefrontCup()");
run("finishBattlefrontRound()");assert.equal(run("bfState().round"),2);assert.equal(run("bfState().n"),3);
const tie={t0:[10,0,0],t1:[0,10,0],t2:[0,0,10]}; // use outright win instead
for(const [id,arr] of Object.entries({t0:[4,3,3],t1:[10,0,0],t2:[10,0,0]}))arr.forEach((v,i)=>run(`setBattlefrontAllocation('${id}',${i},'${v}')`));
run("lockBattlefrontAllocations();beginBattlefrontReveal()");for(let i=0;i<9;i++)run("revealBattlefrontCup()");run("finishBattlefrontRound()");resolveRank();assert.equal(run("modernFlow().advantageTribeId"),"t0");
run("generateRecallKeys()");assert.equal(run("new Set(Object.values(modernDraft().recallKeys).map(x=>x.join())).size"),3);score(1);assert(run("modernFlow().recallWinnerId"));assert.equal(run("modernTimer().duration"),315);score(2);assert(run("modernFlow().towerWinnerId"));
run("generateHiddenKey();beginHiddenGame()");
let key=JSON.parse(run("JSON.stringify(modernDraft().hiddenKey)"));
assert(!run("JSON.stringify(publicSnapshot())").includes(key.join(",")));
run(`startHiddenAttempt();chooseHiddenCard('${key[0]}');placeHidden(0);chooseHiddenCard('${key[2]}');placeHidden(1);validateHidden()`);assert.equal(run("hiddenState().phase"),"guess");run("identifyHidden(1)");assert.equal(run("Object.keys(hiddenState().matches).length"),0);
run(`startHiddenAttempt();chooseHiddenCard('${key[0]}');placeHidden(0);chooseHiddenCard('${key[2]}');placeHidden(1);validateHidden();identifyHidden(0)`);assert.equal(run("Object.keys(hiddenState().matches).length"),1);
for(let i=1;i<15;i+=2){run(`startHiddenAttempt();chooseHiddenCard('${key[i]}');placeHidden(${i});chooseHiddenCard('${key[i+1]}');placeHidden(${i+1});validateHidden()`);}
assert.equal(run("Object.keys(hiddenState().matches).length"),16);assert.equal(run("Object.values(hiddenScores()).reduce((a,b)=>a+b,0)"),16);run("finishHiddenGame()");resolveRank();pendingCouncils();
for(let i=0;i<5;i++){for(let j=0;j<3;j++)run(`setModernScore('t${j}',${i},'${j}')`);run("nextThinkRound()");}run("lockModernScores()");resolveRank();pendingCouncils();transition();
run("startMindRound();mindMatch();startMindRound();mindNoMatch();mindMatch();finishMindGame()");resolveRank();pendingCouncils();check(6,13);
console.log("PASS live Battlefront tiebreak, Recall layouts, advantage rounds, Hidden Match wrong/right and last card, Think Different and Mind Meld");
// Exact balancing after Eagle Eye regardless of ordinary three-player threshold.
seed(20);
run('modernFlow().stage=7;state.game.tribes=state.game.tribes.slice(0,2);state.game.players.forEach((p,i)=>{p.status=i<12?"ACTIVE":"ELIMINATED";p.tribeId=i<7?"t0":"t1"});render()');
assert.equal(run("tribeTransitionStatus()"),"reshuffle");transition();check(7,12);eq(run("activeTribeSizes().map(x=>x.count)"),[6,6]);
run('for(let i=0;i<12;i++)shuffleShot();setModernScore("t0",0,"12");setModernScore("t1",0,"13");scoreShuffleRound();for(let i=0;i<12;i++)shuffleShot();setModernScore("t0",1,"16");setModernScore("t1",1,"14");scoreShuffleRound();lockModernScores()');resolveRank();pendingCouncils();transition();check(8,11);
// Real private ballots; no voter mapping, reload during first of two councils.
seed(23);score(0);score(1);
run('startModernCouncil();beginVoting();confirmBeginVoting()');
const c=data().current,target=c.targetIds[0],other=c.targetIds[1];
for(const voter of c.voterIds)run(`openBallot();toggleVoteSelection('${voter===target?other:target}');submitBallot()`);
assert.equal(data().screen,"hostLock");assert(!run("JSON.stringify(publicSnapshot())").includes('"revealOrder"'));values.unlockPin={value:"2468"};run("unlockReveal()");if(data().screen==="idolPlay")run("clearIdolsAndReveal()");
for(let i=0;i<c.voterIds.length;i++)run("revealNext()");
assert.equal(run("determineEliminations(state.current).ids[0]"),target);
run(`finalizeEliminations(['${target}'],"Vote");state=loadState();render()`);assert.equal(run("tribeTransitionStatus()"),null);council();check(2,21);
console.log("PASS forced 7–5 rebalancing, live Shuffle, real private ballot/reveal, reload and separate council");

// v5.1 regressions: PIN-authorized skips/restores, identity privacy, correct
// revote progress and pool, early/time-based finish, awards and public review.
seed(23);
assert.equal(run("publicSnapshot().title"),"Meet the Tribes");
run("startBattlefrontFromLobby()");
assert.equal(run("publicSnapshot().title"),"Battlefront");
assert(run("publicSnapshot().detail.includes('Advantage Challenge — no elimination')"));
score(0);score(1);run("startModernCouncil();beginVoting();confirmBeginVoting()");
let original=JSON.parse(run("JSON.stringify(state.current.voterIds)")),skipped=original[0],voter=original[1],voteTarget=original[2];
pin="1111";run("skipVoter()");assert.equal(run("roundVoterIds(state.current).length"),original.length);
pin="2468";run("skipVoter()");assert.equal(run("roundVoterIds(state.current).length"),original.length-1);assert.equal(run("nextRoundVoter(state.current)"),voter);
run(`openBallot();toggleVoteSelection('${voteTarget}');submitBallot()`);eq(run("votingProgress(state.current)"),{cast:1,total:original.length-1});
run(`restoreSkippedVoter('${skipped}')`);assert.equal(run("nextRoundVoter(state.current)"),skipped);eq(run("votingProgress(state.current)"),{cast:1,total:original.length});
run("skipVoter()");assert(run("publicSnapshot().detail[0].startsWith('1 / ')"));
assert(!run("JSON.stringify(publicSnapshot())").includes("ballots"));
run("state=loadState();render()");assert.equal(run("roundVoterIds(state.current).length"),original.length-1);
while(run("Boolean(nextRoundVoter(state.current))"))run(`(()=>{const id=nextRoundVoter(state.current);openBallot();toggleVoteSelection(id==='${voteTarget}'?'${voter}':'${voteTarget}');submitBallot()})()`);
assert.equal(data().screen,"hostLock");values.unlockPin={value:"2468"};run("unlockReveal()");if(data().screen==="idolPlay")run("clearIdolsAndReveal()");run("while(state.current.revealIndex<state.current.revealOrder.length)revealNext()");
run(`finalizeEliminations(['${voteTarget}'],'Vote')`);assert.equal(run("state.game.voteAwards.stats['"+voter+"'].successful"),1);assert(!run("Object.hasOwn(state.game.councils.at(-1),'ballots')"));
assert(!run("JSON.stringify(publicSnapshot())").includes("ballots"));

// Explicitly force a tied revote. Include an immune attendee, skipped voter
// remains an eligible target and is not confused with the pool of voters.
seed(16);run(`state.game.modernFlow=null;state.game.phase="MERGED";state.game.players.forEach((p,i)=>{p.status=i<5?"ACTIVE":"ELIMINATED";p.elimOrder=i<5?null:i-4});
state.current={mode:"elimination",eliminationCount:1,tribeName:"Merge",tribeId:"MERGED",voterIds:["p0","p1","p2","p3","p4"],targetIds:["p0","p1","p2","p3","p4"],immunityIds:["p4"],idolImmunityIds:[],votes:{p0:2,p1:2},voterIndex:4,stage:"reveal",voteRound:"INITIAL",skippedIds:["p3"]};startRevote()`);
assert.equal(run("publicSnapshot().detail[0]"),"0 / 3 submitted");
run("skipVoter()");assert.equal(run("publicSnapshot().detail[0]"),"0 / 2 submitted");
run("openBallot();toggleVoteSelection('p0');submitBallot();openBallot();toggleVoteSelection('p1');submitBallot()");assert.equal(run("publicSnapshot().detail[0]"),"2 / 2 submitted");
run("unlockReveal();revealNext();revealNext();beginRocks()");
eq(run("state.current.rocks.poolIds"),["p2","p3"]);assert(!run("state.current.rocks.poolIds.includes('p4')"));
assert(run("publicSnapshot().detail[0].includes('Player 2')"));
run("state.current.targetIds=['p0','p1','p4'];state.current.voterIds=['p0','p1','p4'];beginRocks()");assert(run("state.current.rocks.fallback"));eq(run("state.current.rocks.poolIds"),["p0","p1"]);
run("state.current.targetIds=['p0','p1','p2','p4'];state.current.voterIds=['p0','p1','p2','p4'];beginRocks()");eq(run("state.current.rocks.selectedIds"),["p2"]);
assert(run("idolsAllowed({...state.current,voteRound:'INITIAL',targetIds:['p0','p1','p2','p3','p4']})"));
run("player('p3').status='ELIMINATED'");assert(!run("idolsAllowed({...state.current,voteRound:'INITIAL'})"));

// Hidden Match counts exactly one submitted pair, no tentative card exposed.
seed(16);score(0);score(1);pendingCouncils();transition();score(2);run("generateHiddenKey();beginHiddenGame()");
assert.equal(run("publicSnapshot().layout"),"hidden");assert.equal(run("publicSnapshot().tiles.length"),16);
assert(run("publicSnapshot().tiles.every(x=>x.text==='?')"));assert(run("hiddenState().gameDeadline-Date.now()<=900000"));
const hk=JSON.parse(run("JSON.stringify(modernDraft().hiddenKey)")),ht=run("hiddenActive()");
run(`startHiddenAttempt();chooseHiddenCard('${hk[0]}');placeHidden(0)`);assert.equal(run("publicSnapshot().tiles[0].text"),"?");
run(`chooseHiddenCard('${hk[1]}');placeHidden(1);validateHidden()`);assert.equal(run("hiddenState().guesses['"+ht+"']"),1);assert.equal(run("publicSnapshot().tiles[0].text"),hk[0]);
run("startHiddenAttempt();hiddenState().gameDeadline=Date.now()-1;updateDedicatedTimers()");assert(run("hiddenState().ended"));assert.equal(run("modernDraft().locked.rows.reduce((n,x)=>n+x.total,0)"),2);assert(run("publicSnapshot().tiles.every(x=>x.text!=='?')"));resolveRank();pendingCouncils();

// Think Different static key and aliases; no answer contents on public payload.
assert.equal(run("canonicalThink(0,'England')"),"United Kingdom");assert.equal(run("canonicalThink(0,'Scotland')"),"United Kingdom");assert.equal(run("canonicalThink(0,'Holy See')"),"Vatican City");assert.equal(run("canonicalThink(0,'Türkiye')"),null);assert.equal(run("canonicalThink(0,'Vatican')"),"Vatican City");assert.equal(run("THINK_KEYS[0].answers.length"),44);
assert.equal(run("canonicalThink(1,'fridge')"),"Refrigerator");assert.equal(run("canonicalThink(3,'VW')"),"Volkswagen");assert.equal(run("canonicalThink(4,'PEI')"),"Prince Edward Island");
assert(!run("JSON.stringify(publicSnapshot())").includes("Vatican City"));assert(run("publicSnapshot().detail.includes(THINK_KEYS[0].authority)"));

// Minority skip adjusts both denominator and final points, restore with PIN.
seed(16);
run(`modernFlow().stage=8;state.game.phase="MERGED";state.game.players.slice(11).forEach((p,i)=>{p.status="ELIMINATED";p.elimOrder=i+1});beginMinorityRound()`);
let minorityId=run("minorityState().order[0]");pin="1234";run("skipMinorityPlayer()");assert.equal(run("Object.keys(minorityDraft()[0]).length"),0);
pin="2468";run("skipMinorityPlayer()");assert.equal(run("publicSnapshot().hero"),"0 / 10 submitted");
run(`restoreMinorityPlayer('${minorityId}');skipMinorityPlayer()`);assert.equal(run("minorityDraft()[0]['"+minorityId+"']"),"SKIP");
for(let k=0;k<10;k++)run(`chooseMinority('${k===0?"A":"B"}');confirmMinorityChoice()`);
run("revealMinorityRound()");assert.equal(run("scoreMinority(minorityDraft()[0],modernActive().map(p=>p.id)).points['"+minorityId+"']"),0);assert.equal(run("scoreMinority(minorityDraft()[0],modernActive().map(p=>p.id)).counts.A"),1);

// Jury skip, private vote history and review. Test real result counters and
// awards for an actual recorded ballot fixture (no individual ballots on TV).
seed(16);run(`state.game.modernFlow.stage=12;state.game.phase="FINAL";state.game.players.forEach((p,i)=>{p.status=i<3?"FINALIST":"ELIMINATED";p.elimOrder=i<3?null:i-2});
state.game.councils=[{mode:"elimination",attendeeIds:["p0","p1","p2","p3"],eliminatedIds:["p3"],rawCounts:{p3:3,p1:1},effectiveCounts:{p3:3,p1:1},resolution:"Vote"}];state.game.voteAwards={councils:1,stats:{p0:{successful:1,streak:1,currentStreak:1,opposition:0},p1:{successful:1,streak:1,currentStreak:1,opposition:0},p2:{successful:1,streak:1,currentStreak:1,opposition:0}}};beginFinalCouncil()`);
const jurySkip=run("nextRoundVoter(state.current)");run("skipVoter()");assert.equal(run("publicSnapshot().detail[0]"),"0 / 12 submitted");
while(run("Boolean(nextRoundVoter(state.current))"))run("openBallot();toggleVoteSelection('p0');submitBallot()");
run("unlockReveal();while(state.current.revealIndex<state.current.revealOrder.length)revealNext();finalizeWinner('p0','Jury vote')");
assert.equal(run("publicSnapshot().title"),"Winner");assert.equal(run("state.game.councils.at(-1).jurorIds.length"),12);
assert.equal(run("state.screen"),"review");assert.equal(run("calculateReview().stats.find(a=>a.id==='p0').successful"),1);
assert(run("calculateReview().awards.some(a=>a.title==='The Mastermind')"));
assert(run("calculateReview().awards.some(a=>a.title==='The Early Bird'&&a.winners.includes('Player 3'))"));
assert(!run("calculateReview().awards.some(a=>a.title==='The Bridesmaid')"));
run("moveReview(1)");assert.equal(run("publicSnapshot().title"),"The Early Bird");run("setReviewProfile('p0')");assert.equal(run("publicSnapshot().title"),"Player profile");assert(!run("JSON.stringify(publicSnapshot())").includes("ballots"));
run("showHistory()");assert(app.innerHTML.includes("Game History"));run("openReview();state=loadState();render()");assert.equal(run("publicSnapshot().title"),"Player profile");
console.log("PASS v5.1 lobby, PIN skip/restore, revote counter, rock eligibility/fallback, immunity, Hidden Match deadline and card privacy, Think Different authorities/aliases, Minority skips, jury skip, awards and persisted player review");

// v5.2: upload once on the lobby, keep the configured photo private during
// all gameplay and calculated standings, and only show it on a deliberate
// post-confirmation reveal. The existing v5.1 draft image also works.
const fixture="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=";
seed(16);
assert(app.innerHTML.includes("Prepare Eagle Eye"));
ctx.FileReader=class{readAsDataURL(){this.result=fixture;this.onload();}};
run("loadEagleKey({target:{files:[{type:'image/png',size:68}]}})");
assert.equal(run("eagleKey()"),fixture);
assert(!run("JSON.stringify(publicSnapshot())").includes("data:image"));
run("toggleEagleReveal()");assert(!run("modernDraft().eagleReveal"));
score(0);score(1);pendingCouncils();transition();score(2);
for(let stage=3;stage<=5;stage++){transition();score(stage);pendingCouncils();}
transition();check(6,13);
assert.equal(run("eagleKey()"),fixture);
assert(!run("JSON.stringify(publicSnapshot())").includes(fixture));
const cfg6=JSON.parse(run("JSON.stringify(modernScoreConfig())"));
for(const [i,r] of cfg6.rows.entries()){run(`setModernScore('${r.id}',0,'${8+i}');setModernScore('${r.id}',1,'0')`);}
run("lockModernScores();toggleEagleReveal()");
assert(!run("publicSnapshot().answerImage"));
assert(!app.innerHTML.includes("Reveal Answer Key on TV"));
resolveRank();
assert(app.innerHTML.includes("Reveal Answer Key on TV"));
assert(!run("publicSnapshot().answerImage"));
run("toggleEagleReveal()");
assert.equal(run("publicSnapshot().layout"),"eagle-answer");
assert.equal(run("publicSnapshot().answerImage"),fixture);
assert(app.innerHTML.includes("Hide Answer Key on TV"));
run("state=loadState();render()");
assert.equal(run("publicSnapshot().answerImage"),fixture);
run("toggleEagleReveal()");
assert(!run("publicSnapshot().answerImage"));
run("toggleEagleReveal();correctModernResult()");
assert(!run("publicSnapshot().answerImage"));
assert(!run("modernDraft().eagleReveal"));
assert.equal(run("eagleKey()"),fixture);
run("lockModernScores()");resolveRank();run("toggleEagleReveal();startModernCouncil()");
assert(!run("publicSnapshot().answerImage"));
assert.equal(run("publicSnapshot().title"),"Tribal Council");
assert(!run("modernDraft().eagleReveal"));
run("(()=>{let c=state.current,id=c.targetIds[0];c.votes={[id]:1};finalizeEliminations([id])})()");
assert.equal(run("modernFlow().stage"),7);
assert(!run("publicSnapshot().answerImage"));

// No-image path does not force a reveal or block council.
seed(18);for(let stage=0;stage<7;stage++){transition();score(stage);if(stage<6)pendingCouncils();}
assert(app.innerHTML.includes("No image loaded"));run("toggleEagleReveal()");
assert(!run("publicSnapshot().answerImage"));
run("loadEagleKey({target:{files:[{type:'image/png',size:68}]}})");
assert.equal(run("eagleKey()"),fixture);assert(!run("publicSnapshot().answerImage"));run("toggleEagleReveal()");
assert.equal(run("publicSnapshot().answerImage"),fixture);
pendingCouncils();assert.equal(run("modernFlow().stage"),7);

// Skips preserve every scheduled elimination and award no downstream bonus.
for(let n=16;n<=23;n++){
 seed(n);run("startBattlefrontFromLobby()");
 for(let stage=0;stage<8;stage++){
  transition();check(stage,tables[n][stage]);
  if(run("isAdvantageStage()")){
   assert(app.innerHTML.includes("Skip Advantage Challenge"));
   const before=run("modernFlow().stage");
   pin="1111";run("skipAdvantageChallenge()");assert.equal(run("modernFlow().stage"),before);
   pin="2468";run("skipAdvantageChallenge()");assert.equal(run("modernFlow().stage"),before+1);
   assert(run("modernFlow().records[modernFlow().records.length-1].skipped"));
   assert.equal(run(`modernFlow()[ADVANTAGES[${stage}].field]`),null);
  }else{
   assert(!app.innerHTML.includes("Skip Advantage Challenge"));
   run("skipAdvantageChallenge()");assert.equal(run("modernFlow().stage"),stage);score(stage);pendingCouncils();
  }
  assert.equal(run("activePlayers().length"),tables[n][stage+1]);
 }
 transition();check(8,11);
}
console.log("PASS Eagle Eye preload/preview privacy, confirmed reveal/hide/reload/correction, council clearing, no-image fallback, and PIN-protected advantage skips for all 16–23 start counts");

// v5.3: live Mind Meld (not just manual scores) awards the correct team
// without a council; the next stage has the winner-specific 100s timer.
function reachMind(n){
 seed(n);
 for(let stage=0;stage<5;stage++){
  transition();check(stage,tables[n][stage]);score(stage);pendingCouncils();
 }
 transition();check(5,tables[n][5]);
}
reachMind(16);
eq(run("activeTribeSizes().map(t=>t.count).sort()"),[6,7]);
assert.equal(run("modernCouncilCount()"),0);
assert(run("publicSnapshot().detail.includes('Advantage Challenge — no elimination')"));
run("startMindRound();mindMatch();startMindRound();mindNoMatch();mindMatch()");
assert.equal(run("mindState().phase"),"done");const mindWinner=run("mindState().winner");
run("finishMindGame()");
assert(run("modernDraft().locked.selectWinner"));resolveRank();check(6,13);
assert.equal(run("modernFlow().mindWinnerId"),mindWinner);
assert.equal(run("modernFlow().pending"),null);
assert.equal(run("modernFlow().records.at(-1).advantage"),"10-second Eagle Eye head start");
assert.equal(run("modernTimer().duration"),100);
assert(run("publicSnapshot().detail[0].includes('Other tribe joins at 1:30')"));
assert(run("publicSnapshot().message.includes('100 seconds for the head-start tribe')"));
assert(app.innerHTML.includes('1:40 timer')&&app.innerHTML.includes('1:30'));
run("setModernTimerDuration(90)");assert.equal(run("modernTimer().duration"),100);
run("toggleModernTimer()");assert(run("modernTimer().deadline-Date.now()<=100000"));
run("modernTimer().deadline=Date.now()+90000");assert.equal(run("timerSeconds(modernTimer())"),90);
run("resetModernTimer();state=loadState();render()");assert.equal(run("modernTimer().duration"),100);
score(6);pendingCouncils();transition();check(7,12);eq(run("activeTribeSizes().map(t=>t.count)"),[6,6]);

// Optional skipping and a tied manual result have the correct consequences.
reachMind(16);run("skipAdvantageChallenge()");check(6,13);
assert.equal(run("modernFlow().mindWinnerId"),null);assert.equal(run("modernTimer().duration"),90);
reachMind(16);run("setManualChallenge('manualMind');state.game.tribes.forEach(t=>setModernScore(t.id,0,'1'));lockModernScores()");
assert(run("modernDraft().locked.selectWinner"));assert.equal(run("modernDraft().locked.slots"),1);resolveRank();
assert.equal(run("modernTimer().duration"),100);
reachMind(17);score(5);assert.equal(run("modernCouncilCount()"),1);pendingCouncils();transition();check(6,13);
assert.equal(run("modernTimer().duration"),90);assert(!run("modernFlow().mindWinnerId"));

// v5.2 saved schedules remain intact after a refresh. No accidental
// schedule change after a completed round or after resuming a saved game.
seed(16);run("delete modernFlow().scheduleVersion;scoreDraft();saveState();render()");score(0);score(1);score(2);
assert.equal(run("activePlayers().length"),16);assert.equal(run("currentPartyPlan().consolidateAt"),14);
run("state=loadState();render()");assert.equal(run("modernExpectedCount()"),16);
console.log("PASS v5.3 revised advantage timing, 7–6 consolidation, real Mind Meld winner, manual tie, skip and 90s fallback, locked timer, TV instructions, legacy schedule");
