import type { MapDef } from '../schema';
import { Painter } from './paint';
const p=new Painter(18,14,'.').border('#');
p.rect(5,3,7,4,'#').rect(11,9,12,10,'#');
// 앞쪽의 넓은 관찰 단은 낮게 두고, 왼쪽 계단으로 올라요.
const hp=new Painter(18,14,'0');
hp.rect(5,10,9,11,'2').set(5,9,'1');
export const lab: MapDef={
 id:'lab',name:'인식의 연구소',chapter:'ch5',theme:'lab',rows:p.rows(),legend:{'.':'lab','#':'labwall'},spawn:{x:2,y:11},checkpoint:{map:'lab',at:{x:2,y:11}},
 heights:hp.rows(),
 objects:[
  {id:'chest-observation',type:'chest',at:{x:9,y:11},reward:{coins:8,items:[{id:'apple',qty:1}]}},
  {id:'sign-observation',type:'sign',at:{x:7,y:11},text:'서로 다른 표본을 살펴봐요.\n닮은 점과 다른 점을 찾아요.'},
  {id:'researcher',type:'npc',at:{x:8,y:8},npc:'researcher',missions:['ch5-p1-m1','ch5-p1-m2', 'ch5-p1-x1','ch5-p2-m1','ch5-p2-m2', 'ch5-p2-x1','ch5-p3-m1','ch5-p3-x1'],talk:['표본은 살펴볼 예시를 말해요.\n여러 종류를 고르게 모아 봐요.', '불빛 아래 돌과 그늘 속 돌이에요.\n같은 돌인데 색이 달라 보이죠?', '저는 헷갈린 표본도 남겨 둬요.\n내일 다시 살펴보고 싶거든요.']},
  {id:'slime-a',type:'mob',at:{x:13,y:5},mob:'shapeSlime',wander:1},
  {id:'slime-b',type:'mob',at:{x:14,y:10},mob:'shapeSlime',wander:1},
  {id:'chest-lab',type:'chest',at:{x:2,y:3},reward:{xp:12,coins:25,items:[{id:'apple',qty:2}]}},
  {id:'scope',type:'prop',at:{x:9,y:7},sprite:'prop-microscope',solid:true},
  {id:'jar',type:'prop',at:{x:4,y:5},sprite:'prop-jar',frame:1,solid:true},
  {id:'sign-start',type:'sign',at:{x:3,y:11},text:'연구원 여울과 모델을 학습해요.\n새 표본으로 시험도 해 봐요.'},
  {id:'sign-door',type:'sign',at:{x:15,y:2},text:'학습 칩과 내 모델을 얻으면\n안쪽 표본실 문이 열려요.'},
  {id:'to-village',type:'portal',at:{x:1,y:11},to:{map:'village',at:{x:15,y:19}},label:'코딩 마을'},
  {id:'to-labdeep',type:'portal',at:{x:16,y:2},to:{map:'labdeep',at:{x:2,y:8}},label:'변신 표본실',open:{mission:'ch5-p3-m1'},lockedText:'여울과 모델을 학습하고 시험하면\n안쪽 문이 열려요.',sprite:'prop-gate'},
 ],
};
