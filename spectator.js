"use strict";
const el=id=>document.getElementById(id);let snapshot=null,last=null;
function text(id,value){el(id).textContent=value||"";}
function node(tag,content,cls){const n=document.createElement(tag);if(content!=null)n.textContent=String(content);if(cls)n.className=cls;return n;}
function render(p){
 document.body.dataset.layout=p.layout||"";
 const answer=el("answerImage");
 const show=p.layout==="eagle-answer"&&typeof p.answerImage==="string"&&/^\.\/api\/eagle-answer\?v=[0-9a-f]{64}$/.test(p.answerImage);
 answer.hidden=!show;
 if(show){
  if(answer.getAttribute("src")!==p.answerImage)answer.setAttribute("src",p.answerImage);
 }else answer.removeAttribute("src");
 text("title",p.title);text("hero",p.hero);text("message",p.message);text("counts",p.active===undefined?"":p.active+" active · "+p.jury+" jury");text("details",(p.detail||[]).join(" · "));
 const scores=el("scores");scores.replaceChildren(...(p.scores||[]).map(x=>{const n=node("div");n.append(node("span",x.name),node("strong",x.score));return n;}));
 const tiles=el("tiles");tiles.replaceChildren(...(p.tiles||[]).map(x=>{const n=node("div");if(["0","1","2","3","back"].includes(x.tone))n.dataset.tone=x.tone;if(/[♥♦]/.test(x.text))n.classList.add("red-suit");n.append(node("strong",x.label),node("span",x.text),...(x.lines||[]).map(v=>node("div",v,"line")));return n;}));
 const roster=el("roster");roster.replaceChildren(...(p.roster||[]).map(x=>{const n=node("div");n.append(node("strong",x.name+" · "+x.members.length),...x.members.map(v=>node("span",v)));return n;}));
}
function tick(){const t=snapshot?.timer,e=el("timer");e.hidden=!t;if(!t)return;const n=t.deadline?Math.max(0,Math.ceil((t.deadline-Date.now())/1000)):Math.max(0,t.remaining||0);e.textContent=String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");e.classList.toggle("warn",n<=5);}
async function poll(){try{const response=await fetch("./api/public",{cache:"no-store"});if(!response.ok)throw Error();const p=await response.json();const serialized=JSON.stringify(p);if(serialized!==last){snapshot=p;last=serialized;render(p);}const stale=p.updatedAt && Date.now()-p.updatedAt>10000;text("status",stale?"Host disconnected — waiting":"Live");el("status").classList.toggle("offline",!!stale);tick();}catch{text("status","Disconnected — reconnecting");el("status").classList.add("offline");}finally{setTimeout(poll,750);}}
// Retry a transient image fetch on the next snapshot heartbeat.
el("answerImage").addEventListener("error",()=>el("answerImage").removeAttribute("src"));
poll();setInterval(tick,200);
