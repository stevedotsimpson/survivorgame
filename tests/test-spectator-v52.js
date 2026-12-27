const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
function element(){return {
 hidden:false,textContent:"",children:[],attrs:{},dataset:{},
 classList:{add(){},toggle(){}},
 append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=xs},
 setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]??null},removeAttribute(k){delete this.attrs[k]},addEventListener(k,fn){this['on'+k]=fn;}
};}
const elements={};const doc={body:element(),getElementById:id=>elements[id]||=element(),createElement:()=>element()};
const ctx=vm.createContext({document:doc,fetch:()=>new Promise(()=>{}),setTimeout(){},setInterval(){},console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../spectator.js'),'utf8'),ctx);
const show=p=>{ctx.p=p;vm.runInContext('render(p)',ctx);};
const src='./api/eagle-answer?v='+'a'.repeat(64);
show({title:'Eagle Eye',answerImage:src});assert(elements.answerImage.hidden);assert.equal(elements.answerImage.getAttribute('src'),null);
show({title:'Eagle Eye',layout:'eagle-answer',answerImage:src});assert(!elements.answerImage.hidden);assert.equal(elements.answerImage.getAttribute('src'),src);assert.equal(doc.body.dataset.layout,'eagle-answer');
elements.answerImage.onerror();assert.equal(elements.answerImage.getAttribute('src'),null);
show({title:'Eagle Eye',layout:'eagle-answer',answerImage:src});assert.equal(elements.answerImage.getAttribute('src'),src);
show({title:'Tribal Council'});assert(elements.answerImage.hidden);assert.equal(elements.answerImage.getAttribute('src'),null);
show({title:'Eagle Eye',layout:'eagle-answer',answerImage:'https://example.com/key.jpg'});assert(elements.answerImage.hidden);
console.log('PASS spectator image rendering, explicit layout gate, retry and cleanup');
