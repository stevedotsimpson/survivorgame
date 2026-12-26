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
function score(stage){const cfg=JSON.parse(run("JSON.stringify(modernScoreConfig())"));for(const [i,r] of cfg.rows.entries())for(let j=0;j<cfg.cols.length;j++){const v=stage===1?i+1:stage===6?j===0?i+5:0:i+1;run(`setModernScore('${r.id}',${j},'${v}')`);}run("lockModernScores()");resolveRank();}
const tables={16:[16,16,16,16,15,14,13,12,11],17:[17,17,17,16,15,14,13,12,11],18:[18,18,17,16,15,14,13,12,11],19:[19,19,18,17,15,14,13,12,11],20:[20,20,19,18,16,14,13,12,11],21:[21,21,20,18,16,14,13,12,11],22:[22,22,20,18,16,14,13,12,11],23:[23,23,21,19,17,15,13,12,11]};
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
 for(let i=0;i<5;i++)run(`setClockTime(${i},0,"10.00");setClockTime(${i},1,"9.80")`);
 run('setClockTime(0,0,"9.90");setClockTime(0,1,"10.10");lockClockReadings()');
 assert(!run("JSON.stringify(publicSnapshot())").includes("9.90"));
 run("announceClockTwist();scoreClockPair(0)");assert.equal(data().game.modernFlow.draft.pairs[0].rematches.length,1);
 run('setClockTime(0,0,"10.00");setClockTime(0,1,"9.80")');
 for(let i=0;i<5;i++)run(`scoreClockPair(${i})`);
 run("finishClockDuels()");check(10,5);
 run("modernActive().slice(1).forEach(p=>togglePingOut(p.id));finishModernPing(modernActive()[0].id)");council();check(11,4);
 let eligible=JSON.parse(run("JSON.stringify(modernActive().filter(p=>p.id!==modernFlow().pingWinnerId).map(p=>p.id))"));values.modernJenga1={value:eligible[0]};values.modernJenga2={value:eligible[1]};run("lockModernDuelists()");values.modernJengaLoser={value:eligible[1]};run("finishModernFinalStand()");check(12,3);
 assert.equal(run("jurors().length"),n-3);run("beginFinalCouncil()");const w=data().current.targetIds[0];run(`state.current.votes={'${w}':${n-3}};finalizeWinner('${w}','Jury vote')`);assert.equal(data().game.winnerId,w);
 assert.equal(data().game.modernFlow.records.length,12);console.log("PASS full",n,"player event, jury",n-3);
}
// Live controllers, actual hidden key, score integrity.
seed(16);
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
