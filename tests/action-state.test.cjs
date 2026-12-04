const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..','academic-manager');
const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'action-state.js'),'utf8'),context);
const state=context.window.AcademicActions;
test('unverified and missing status are uncertainty, not confirmed open tasks',()=>{
 for(const action of [{status:'unverified'},{},{status:'unexpected'}])assert.equal(state.state(action).group,'unverified');
 assert.equal(state.group([{status:'unverified'}],'active').length,0);
});
test('completed, paused and superseded actions are excluded from current work',()=>{
 const actions=['completed','paused','superseded','open','in_progress','blocked','unverified'].map(status=>({status}));
 assert.equal(state.current(actions).length,4);
 assert.equal(state.group(actions,'completed').length,1);
 assert.equal(state.group(actions,'paused').length,1);
 assert.equal(state.state({status:'paused'}).label,'Paused');
 assert.equal(state.group(actions,'active').length,3);
});
test('real portfolio uses identical action counts on Home and in project groups',()=>{
 const data=JSON.parse(fs.readFileSync(path.join(root,'data','projects.json'),'utf8'));
 const all=data.projects.flatMap(p=>p.actions);
 const projectCount=data.projects.reduce((n,p)=>n+state.current(p.actions).length,0);
 assert.equal(projectCount,state.current(all).length);
 assert.equal(all.length,['active','unverified','paused','completed','superseded'].reduce((n,g)=>n+state.group(all,g).length,0));
});
test('ESG minors task is paused, while data-access request remains current',()=>{
 const data=JSON.parse(fs.readFileSync(path.join(root,'data','projects.json'),'utf8'));
 const esg=data.projects.find(p=>p.id==='esg-retail-transactions');
 assert.ok(esg);
 const minors=esg.actions.find(a=>a.id==='esg-retail-transactions-a5');
 const access=esg.actions.find(a=>a.id==='esg-retail-transactions-a10');
 assert.ok(minors && access);
 assert.equal(minors.status,'paused');
 assert.equal(state.state(minors).group,'paused');
 assert.equal(state.group(esg.actions,'unverified').some(a=>a.id===minors.id),false);
 assert.equal(state.current(esg.actions).some(a=>a.id===minors.id),false);
 assert.equal(state.group(esg.actions,'paused').some(a=>a.id===minors.id),true);
 assert.equal(state.current(esg.actions).some(a=>a.id===access.id),true);
 assert.match(access.text,/internal data-access authorization request/);
});
test('Home highlights important project-level actions without duplicating unverified task lists',()=>{
 const nodes=new Map();
 const get=id=>{
   if(!nodes.has(id))nodes.set(id,{style:{},textContent:'',innerHTML:'',querySelectorAll:()=>[]});
   return nodes.get(id);
 };
 const window={AcademicActions:state};
 const document={getElementById:get};
 vm.runInNewContext(fs.readFileSync(path.join(root,'home-overview.js'),'utf8'),{window,document,Intl,Date});
 const data=JSON.parse(fs.readFileSync(path.join(root,'data','projects.json'),'utf8'));
 const p=data.projects.find(x=>x.id==='remote');
 p.snapshot.nextAction='<script>escaped project summary</script>';
 p.actions=[
   {text:'Completed sentinel',status:'completed'},
   {text:'Superseded sentinel',status:'superseded'},
   {text:'Unverified sentinel',status:'unverified'},
   {text:'Confirmed open',status:'open'}
 ];
 window.AcademicOverview.render(data,()=>{});
 const html=get('hm-matters').innerHTML;
 assert.ok(!html.includes('Completed sentinel'));
 assert.ok(!html.includes('Superseded sentinel'));
 assert.ok(!html.includes('Unverified sentinel'));
 assert.ok(!html.includes('Confirmed open'));
 assert.ok(html.includes('&lt;script&gt;escaped project summary&lt;/script&gt;'));
 assert.ok(!html.includes('<script>'));
 assert.ok(html.includes('data-open-project="remote"'));
 assert.ok(!html.includes('hm-actions'));
 assert.match(get('hm-action-count').textContent,/projects needing a decision/);
});
test('project Actions panel separates completed history and uncertainty',async()=>{
 const nodes=new Map();
 let clickActions;
 const get=id=>{
   if(!nodes.has(id))nodes.set(id,{
     style:{},innerHTML:'',textContent:'',value:'',
     addEventListener:()=>{},setAttribute:()=>{},scrollIntoView:()=>{},
     querySelectorAll:selector=>id==='rp-detail'&&selector==='button[data-rp-tab]'?[
       {dataset:{rpTab:'actions'},addEventListener:(_,cb)=>{clickActions=cb;}}
     ]:[]
   });
   return nodes.get(id);
 };
 const document={getElementById:get,querySelector:()=>null};
 const data=JSON.parse(fs.readFileSync(path.join(root,'data','projects.json'),'utf8'));
 const window={AcademicActions:state,location:{hash:'#projects'}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'projects.js'),'utf8'),{
   window,document,Intl,Date,fetch:async()=>({ok:true,json:async()=>data})
 });
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(clickActions);
 clickActions();
 const html=get('rp-detail').innerHTML;
 assert.match(html,/Status to Verify/);
 assert.match(html,/<details class="rp-action-archive"><summary>Completed/);
 assert.match(html,/Complete the figures and tables/);
 assert.ok(!html.includes('The status of individual tasks has not yet been verified.'));
});
test('compact Home milestones include only documented upcoming dates and real planning targets',()=>{
 const nodes=new Map();
 const get=id=>{
   if(!nodes.has(id))nodes.set(id,{style:{},textContent:'',innerHTML:'',querySelectorAll:()=>[]});
   return nodes.get(id);
 };
 const window={AcademicActions:state};
 vm.runInNewContext(fs.readFileSync(path.join(root,'home-overview.js'),'utf8'),{window,document:{getElementById:get},Intl,Date});
 const project=milestone=>({id:'example',title:'Example',actions:[],snapshot:{stage:'Data Analyses',milestone,dueDate:null}});
 for(const note of [
   'Future-paper topic decision pending; remains an option as of November 19, 2026.',
   'Initial review completed November 19, 2026; clarification pending.',
   'Data received November 19, 2026; next review date not confirmed.'
 ]){
   window.AcademicOverview.render({projects:[project(note)]},()=>{});
   assert.ok(get('hm-milestones').innerHTML.includes('No upcoming dated'));
   assert.ok(!get('hm-milestones').innerHTML.includes('19 Nov 2026'));
 }
 const meeting=project('Meeting scheduled for December 3, 2099. An earlier time requested on November 26, 2026 is unconfirmed.');
 window.AcademicOverview.render({projects:[meeting]},()=>{});
 assert.ok(get('hm-milestones').innerHTML.includes('3 Dec 2099'));
 assert.ok(!get('hm-milestones').innerHTML.includes('26 Nov 2026'));
 meeting.snapshot.dueDate='2000-11-19';
 window.AcademicOverview.render({projects:[meeting]},()=>{});
 assert.ok(get('hm-milestones').innerHTML.includes('No upcoming dated'));
 assert.ok(!get('hm-milestones').innerHTML.includes('19 Nov 2000'));
 const tentative=project('First draft targeted by end-2099 (indicative).');
 window.AcademicOverview.render({projects:[tentative]},()=>{});
 assert.ok(get('hm-milestones').innerHTML.includes('End 2099'));
 assert.ok(get('hm-milestones').innerHTML.includes('Indicative target'));
});


test('conference circulation counts as Writing, never journal Editorial; real journal submission remains Editorial',()=>{
 const data=JSON.parse(fs.readFileSync(path.join(root,'data','projects.json'),'utf8'));
 const remote=data.projects.find(p=>p.id==='remote');
 const brand=data.projects.find(p=>p.id==='brand');
 assert.ok(remote&&brand);
 const map=new Map();
 const get=id=>{
   if(!map.has(id))map.set(id,{style:{},textContent:'',innerHTML:'',querySelectorAll:()=>[]});
   return map.get(id);
 };
 const win={AcademicActions:state};
 vm.runInNewContext(fs.readFileSync(path.join(root,'home-overview.js'),'utf8'),{window:win,document:{getElementById:get},Intl,Date});
 win.AcademicOverview.render(data,()=>{});
 const markup=get('hm-pipeline').innerHTML;
 const categories=Array.from(markup.matchAll(/<span>([^<]+)<\/span><b>(\d+)<\/b>/g),m=>[m[1],Number(m[2])]);
 assert.equal(categories.find(x=>x[0]==='Writing')[1],2);
 assert.equal(categories.find(x=>x[0]==='Editorial')[1],1);
 const time={};
 vm.runInNewContext(fs.readFileSync(path.join(root,'pipeline-timeline.js'),'utf8'),{window:time,Intl,Date});
 const timelineNode={innerHTML:'',textContent:''},note={textContent:''};
 time.AcademicTimeline.render([remote],data.generatedAt,timelineNode,note);
 assert.ok(!timelineNode.innerHTML.includes('Editorial · 2026-11-18'));
 assert.ok(!timelineNode.innerHTML.includes('Editorial · 2026-11-18 to'));
 time.AcademicTimeline.render([brand],data.generatedAt,timelineNode,note);
 assert.ok(timelineNode.innerHTML.includes('Editorial'));
});
test('Home recognizes the explicitly published December 14 research follow-up and scheduled time',()=>{
 const nodes=new Map();
 const get=id=>{
   if(!nodes.has(id))nodes.set(id,{style:{},textContent:'',innerHTML:'',querySelectorAll:()=>[]});
   return nodes.get(id);
 };
 const win={AcademicActions:state};
 vm.runInNewContext(fs.readFileSync(path.join(root,'home-overview.js'),'utf8'),{window:win,document:{getElementById:get},Intl,Date});
 const data=JSON.parse(fs.readFileSync(path.join(root,'data','projects.json'),'utf8'));
 win.AcademicOverview.render(data,()=>{});
 const markup=get('hm-milestones').innerHTML;
 assert.ok(markup.includes('Neobrokers'));
 assert.ok(markup.includes('14 Dec 2026'));
 assert.ok(markup.includes('14:30'));
 assert.ok(!markup.includes('ESG &amp; Retail Trading')); // December 3 meeting is past.
});
