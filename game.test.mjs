import {humeurs,reactions,tirage} from './src/lib/repliques.ts';
import {strict as assert} from 'node:assert';
import {transitions,pace,stages,records} from './src/lib/game.ts';
const april=day=>new Date(2026,3,day);
const at=(day,left)=>pace(april(day),1000,left).level;
assert.equal(at(1,1000),9);
assert.equal(at(4,1000),11);
assert.equal(at(4,900),9);
assert.equal(at(4,800),7);
assert.equal(at(30,-1),0);
assert.equal(at(30,1000),19);
assert.equal(at(1,975),8);
assert.equal(at(1,1025),10);
assert.equal(at(1,976),9);
assert.equal(pace(april(1),0,0).level,9);
assert.equal(pace(april(1),1000,0,true).level,9);
for(let i=0;i<stages.length;i++)assert.equal(at(1,1000+(i-9)*50),i);
for(const [y,m] of [[2026,1],[2028,1],[2026,3],[2026,4]]){
  const n=new Date(y,m+1,0).getDate();
  for(let i=1;i<=n;i++)assert.equal(pace(new Date(y,m,i),1000,1000*(n-i+1)/n).level,9);
}
let calls=0;
const lucky=()=>{calls++;return .00999};
const move=amount=>({id:String(amount),amount});
assert.deepEqual(transitions(april(1),1000,1000,[],lucky),[]);
assert.deepEqual(transitions(april(1),1000,999,[move(1)],lucky),[]);
assert.deepEqual(transitions(april(4),1000,1000,[],lucky),[]);
assert.equal(calls,0);
assert.deepEqual(transitions(april(1),1000,700,[move(300)],lucky),[{level:3,shiny:true}]);
assert.equal(calls,1);
assert.deepEqual(transitions(april(1),1000,800,[move(-100)],()=>.01),[{level:5,shiny:false}]);
assert.deepEqual(transitions(april(1),1000,1000,[move(-100),move(100)],lucky),[{level:7,shiny:true},{level:9,shiny:true}]);
assert.equal(calls,3);
assert.deepEqual([5,15,25,30].map(day=>pace(new Date(2026,3,day),1000,500).mood),[-2,0,2,2]);
assert.equal(pace(new Date(2028,1,1),1000,1000).remaining,29);
assert.equal(pace(new Date(2028,1,29),1000,-10).daily,0);
assert.equal(pace(new Date(2026,11,20),1000,342.5).daily,28.54);
const months=['2025-11','2025-12','2026-01','2026-02'].map(ym=>({ym,budget:100}));
const entries=[-5,106,-3].map(amount=>({amount,ym:'2025-11',at:'2025-11-29'}));
const result=records(months,entries,'2026-02-20');
assert.deepEqual(result.map(r=>r.left),[100,100,2]);
assert.deepEqual(result.map(r=>r.ym),['2026-01','2025-12','2025-11']);
assert.equal(records(months,entries,'2025-11-30').length,0);
assert.equal(humeurs.length,5);
for(const groupe of humeurs)assert.equal(groupe.length,20);
const groupes=[...humeurs,...Object.values(reactions)];
assert.equal(new Set(groupes.flat()).size,124);
for(const groupe of groupes){
  const next=tirage(groupe,()=>0.5);
  let previous;
  for(let i=0;i<5;i++){
    const cycle=Array.from({length:groupe.length},next);
    assert.deepEqual(new Set(cycle),new Set(groupe));
    assert.notEqual(cycle[0],previous);
    previous=cycle.at(-1);
  }
}
console.log('Tests OK');
