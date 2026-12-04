/* Academic Manager — project details from public, versioned GitHub JSON. */
(function () {
  'use strict';
  const section=document.getElementById('projects');
  if (!section) return;
  const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const dateText=value=>{if(!value)return 'Not provided';const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);if(m)return m[3]+'/'+m[2]+'/'+m[1];const ym=/^(\d{4})-(\d{2})$/.exec(value);if(ym){const months=['January','February','March','April','May','June','July','August','September','October','November','December'];return months[Number(ym[2])-1]+' '+ym[1]}return escapeHTML(value)};
  const empty=value=>value===null||value===undefined||String(value).trim()==='';
  const display=value=>empty(value)?'<em>Not documented</em>':escapeHTML(value);
  const statusPill=value=>'<span class="rp-pill '+(/Risk|Stalling/i.test(value)?'rp-alert':/Waiting/i.test(value)?'rp-wait':'')+'">'+escapeHTML(value)+'</span>';
  const phasePill=value=>'<span class="rp-pill">'+escapeHTML(value)+'</span>';
  const actionState=window.AcademicActions;
  const oldContent=section.innerHTML;
  let projects=[];
  let selectedId=null;
  let selectedPanel='snapshot';

  function panelContent(p,key){
    const s=p.snapshot||{}, profile=p.profile||{}, actions=p.actions||[], events=p.events||[];
    if(key==='snapshot'){
      return '<div class="rp-two"><div class="rp-field"><h4>Latest Results & Progress</h4><p>'+display(s.progress)+'</p></div><div class="rp-field"><h4>Issues & Open Questions</h4><p>'+display(s.issue)+'</p></div></div><div class="rp-field"><h4>Next Milestone</h4><p>'+display(s.milestone)+'</p>'+(s.dueDate?'<p class="rp-muted">Indicative deadline: '+dateText(s.dueDate)+'</p>':'')+'</div>';
    }
    if(key==='actions'){
      const renderActions=items=>'<div class="rp-todo">'+items.map(a=>{
        const state=actionState.state(a);
        return '<div class="rp-action rp-action-'+state.group+'"><span class="rp-action-symbol" aria-hidden="true">'+state.symbol+'</span><div><span class="rp-action-state">'+state.label+'</span><div>'+display(a.text)+'</div><small>Owner: '+display(a.owner)+(a.dueDate?' · Original target: '+dateText(a.dueDate):'')+(a.reportedAt?' · Reported: '+dateText(a.reportedAt):'')+'</small></div></div>';
      }).join('')+'</div>';
      const groups=[['active','To Do & In Progress'],['unverified','Status to Verify'],['paused','Paused'],['completed','Completed'],['superseded','Superseded']];
      return '<h4>Actions & Status</h4>'+(actions.length?groups.map(([key,label])=>{
        const items=actionState.group(actions,key);
        if(!items.length)return '';
        if(key==='completed'||key==='superseded'||key==='paused')return '<details class="rp-action-archive"><summary>'+label+' ('+items.length+')</summary>'+renderActions(items)+'</details>';
        return '<section class="rp-action-group"><h4>'+label+' ('+items.length+')</h4>'+renderActions(items)+'</section>';
      }).join(''):'<p>No actions recorded.</p>')+'<p class="rp-muted">Status to verify means completion has not been confirmed. These items are not counted as confirmed open tasks. Paused actions are excluded from current work but preserved for potential reactivation. Completed actions remain available in the collapsed history.</p>';
    }
    if(key==='history'){
      const sorted=[...events].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
      const renderEvent=e=>{
        const title=String(e.label||'Event');
        const generic=/^Last documented update$/i.test(title);
        const summary=e.summary?'<p class="rp-event-summary">'+escapeHTML(e.summary)+'</p>':'';
        const sourceLink=typeof e.sourceUrl==='string'&&/^https:\/\//.test(e.sourceUrl)?'<a class="rp-event-source" href="'+escapeHTML(e.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Open source ↗</a>':'';
        const fallback=!summary&&generic?'<p class="rp-muted">Historical summary not yet reconstructed.</p>':'';
        return '<article class="rp-history"><time class="rp-event-date">'+dateText(e.date)+'</time><h4>'+escapeHTML(title)+'</h4>'+summary+fallback+sourceLink+'</article>';
      };
      return '<h4>Documented Events</h4>'+(sorted.length?sorted.map(renderEvent).join(''):'<p>No events recorded yet.</p>')+'<p class="rp-muted">Month-only dates refer to document versions and may not correspond to the exact date of an underlying decision. Source references remain attached to the records.</p>';
    }
    return '<h4>Research Profile</h4><div class="rp-field"><h4>Research question</h4><p>'+display(profile.researchQuestion)+'</p></div><div class="rp-field"><h4>Scientific Contribution</h4><p>'+display(profile.contribution)+'</p></div><div class="rp-field"><h4>Methodology</h4><p>'+display(profile.methodology)+'</p></div><div class="rp-field"><h4>Main Findings</h4><p>'+display(profile.mainFindings)+'</p></div><p class="rp-muted">Research profiles are progressively completed using verifiable sources.</p>';
  }

  function renderDetail(id,panel='snapshot',scroll=false){
    const p=projects.find(x=>x.id===id);if(!p)return;
    selectedId=id;selectedPanel=panel;
    const s=p.snapshot||{};
    const tabs=[['snapshot','Status & Results'],['actions','Actions'],['history','Timeline'],['profile','Research Profile']];
    const html='<div class="rp-heading"><div><div class="rp-overline">Research Project</div><h3>'+escapeHTML(p.title)+'</h3><p>'+display(p.coauthors)+'</p></div><div class="rp-heading-tags">'+phasePill(s.stage)+statusPill(s.status)+'</div></div>'
      +'<div class="rp-info"><div><small>Scientific Stage</small><strong>'+display(s.stage)+'</strong></div><div><small>Operational Status</small><strong>'+display(s.status)+'</strong></div><div><small>Last Documented Update</small><strong>'+dateText(s.updatedAt)+'</strong></div></div>'
      +'<div class="rp-next"><strong>Next Action</strong><div>'+display(s.nextAction)+'</div><small>Owner: '+display(s.owner)+'</small></div>'
      +'<div class="rp-tabs" role="tablist" aria-label="Project sections">'+tabs.map(([key,name])=>'<button type="button" role="tab" aria-selected="'+String(panel===key)+'" data-rp-tab="'+key+'">'+name+'</button>').join('')+'</div>'
      +'<div class="rp-body" role="tabpanel">'+panelContent(p,panel)+'</div><div class="rp-source">Snapshot source: '+display(s.source)+'</div>';
    const detail=document.getElementById('rp-detail');
    detail.innerHTML=html;
    section.querySelectorAll('#rp-rows tr').forEach(row=>row.classList.toggle('rp-selected',row.dataset.rpId===id));
    section.querySelectorAll('.rp-mobile-card').forEach(card=>card.classList.toggle('rp-mobile-selected',card.dataset.rpOpen===id));
    detail.querySelectorAll('button[data-rp-tab]').forEach(button=>button.addEventListener('click',()=>renderDetail(id,button.dataset.rpTab,false)));
    if(scroll)detail.scrollIntoView({behavior:'smooth',block:'start'});
  }


  // One shared ordering for desktop table and mobile cards.
  const stageOrder=['Initial Ideas','Data Collection','Data Analyses','First Draft','Final Draft','Out for conference','Submitted (1st round)','Revision','Submitted as R&R','Accepted','Proofs','Online'];
  const statusOrder=['At Risk of Stalling','At Risk','Decision Pending','Waiting for Me','Waiting for Coauthors','Under Review','On Track'];
  const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  let sortKey='priority';
  let sortDirection='asc';

  function getOrderedProjects(){
    const sortNumber=(name,values)=>{const i=values.findIndex(x=>x.toLowerCase()===String(name||'').toLowerCase());return i<0?values.length:i;};
    const order=sortDirection==='asc'?1:-1;
    return projects.slice().sort((a,b)=>{
      const as=a.snapshot||{},bs=b.snapshot||{};
      let cmp=0;
      switch(sortKey){
        case 'title':cmp=collator.compare(a.title||'',b.title||'');break;
        case 'stage':cmp=sortNumber(as.stage,stageOrder)-sortNumber(bs.stage,stageOrder);break;
        case 'status':cmp=sortNumber(as.status,statusOrder)-sortNumber(bs.status,statusOrder);break;
        case 'updated':cmp=String(as.updatedAt||'').localeCompare(String(bs.updatedAt||''));break;
        default:cmp=(a.priority??999)-(b.priority??999);
      }
      return cmp*order||collator.compare(a.title||'',b.title||'');
    });
  }

  function sortProjects(key){
    if(sortKey===key)sortDirection=sortDirection==='asc'?'desc':'asc';
    else{sortKey=key;sortDirection=key==='updated'?'desc':'asc';}
    renderProjectLists();
  }

  function renderProjectLists(){
    const ordered=getOrderedProjects();
    const rows=document.getElementById('rp-rows');
    const cards=document.getElementById('rp-mobile-cards');
    if(!rows||!cards)return;
    rows.innerHTML=ordered.map(p=>{
      const s=p.snapshot||{};
      return '<tr data-rp-id="'+escapeHTML(p.id)+'" class="'+(selectedId===p.id?'rp-selected':'')+'"><td><button class="rp-project" type="button" data-rp-open="'+escapeHTML(p.id)+'">'+escapeHTML(p.title)+'</button><small class="rp-subtitle">'+display(p.coauthors)+'</small></td><td><span class="rp-stage">'+display(s.stage)+'</span></td><td>'+statusPill(s.status)+'</td><td class="rp-date">'+dateText(s.updatedAt)+'</td></tr>';
    }).join('');
    cards.innerHTML=ordered.map(p=>{
      const s=p.snapshot||{};
      return '<button type="button" class="rp-mobile-card'+(selectedId===p.id?' rp-mobile-selected':'')+'" data-rp-open="'+escapeHTML(p.id)+'"><span class="rp-mobile-title">'+escapeHTML(p.title)+'</span><span class="rp-mobile-authors">'+display(p.coauthors)+'</span><span class="rp-mobile-info"><span><small>Scientific Stage</small><strong>'+display(s.stage)+'</strong></span><span><small>Operational Status</small>'+statusPill(s.status)+'</span></span><span class="rp-mobile-date">Updated: '+dateText(s.updatedAt)+'</span></button>';
    }).join('');
    section.querySelectorAll('[data-rp-open]').forEach(button=>button.addEventListener('click',()=>renderDetail(button.dataset.rpOpen,'snapshot',true)));
    section.querySelectorAll('th[data-rp-sort-header]').forEach(th=>{
      const active=sortKey===th.dataset.rpSortHeader;
      th.setAttribute('aria-sort',active?(sortDirection==='asc'?'ascending':'descending'):'none');
      const symbol=th.querySelector('.rp-sort-indicator');
      if(symbol)symbol.textContent=active?(sortDirection==='asc'?'▲':'▼'):'↕';
    });
    const select=document.getElementById('rp-mobile-sort');
    if(select)select.value=sortKey;
    const dir=document.getElementById('rp-mobile-direction');
    if(dir){
      dir.textContent=sortDirection==='asc'?'↑ Ascending':'↓ Descending';
      dir.setAttribute('aria-label','Reverse sort direction; currently: '+(sortDirection==='asc'?'ascending':'descending'));
    }
  }

  function buildApp(){
    projects.sort((a,b)=>(a.priority??999)-(b.priority??999));
    const headings=[['title','Project'],['stage','Scientific Stage'],['status','Operational Status'],['updated','Last Updated']];
    section.innerHTML='<div class="rp-header"><div><div class="eyebrow">Portfolio / Current research</div><h2>Active Projects</h2><p>Select a project to review its status, tasks, timeline, and research profile.</p></div><small class="rp-count">'+projects.length+' projects · versioned on GitHub</small></div>'
      +'<div class="rp-sort-mobile"><label for="rp-mobile-sort">Sort by</label><div class="rp-sort-controls"><select id="rp-mobile-sort"><option value="priority">Working Priority</option>'+headings.map(([k,name])=>'<option value="'+k+'">'+name+'</option>').join('')+'</select><button type="button" id="rp-mobile-direction" aria-label="Reverse sort direction">↑ Ascending</button></div></div>'
      +'<div class="panel rp-list-panel"><div class="rp-table-wrap"><table class="rp-table"><thead><tr>'+headings.map(([k,name])=>'<th scope="col" data-rp-sort-header="'+k+'" aria-sort="none"><button class="rp-sort-head" type="button" data-rp-sort="'+k+'" aria-label="Sort by '+name+'">'+name+' <span class="rp-sort-indicator" aria-hidden="true">↕</span></button></th>').join('')+'</tr></thead><tbody id="rp-rows"></tbody></table></div><div class="rp-mobile-cards" id="rp-mobile-cards"></div></div>'
      +'<div class="panel rp-detail" id="rp-detail" aria-live="polite"></div>';
    section.querySelectorAll('[data-rp-sort]').forEach(button=>button.addEventListener('click',()=>sortProjects(button.dataset.rpSort)));
    document.getElementById('rp-mobile-sort').addEventListener('change',e=>{sortKey=e.target.value;sortDirection=sortKey==='updated'?'desc':'asc';renderProjectLists();});
    document.getElementById('rp-mobile-direction').addEventListener('click',()=>{sortDirection=sortDirection==='asc'?'desc':'asc';renderProjectLists();});
    renderProjectLists();
    renderDetail(projects[0].id,'snapshot',false);
    // Overview uses the same live source; its visual redesign remains a separate task.
    const overview=document.getElementById('overview-cards');
    if(overview){
      overview.innerHTML=projects.map(p=>{
        const s=p.snapshot||{};
        return '<div class="card" role="button" tabindex="0" data-project-id="'+escapeHTML(p.id)+'"><b>'+escapeHTML(p.title)+'</b><div class="meta">'+display(p.coauthors)+'</div><span class="pill">'+display(s.stage)+'</span>'+statusPill(s.status)+'</div>';
      }).join('');
      const openFromCard=(e,keyboard=false)=>{
        if(keyboard&&e.key!=='Enter'&&e.key!==' ')return;
        const card=e.target.closest('[data-project-id]');
        if(!card||!overview.contains(card))return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if(typeof show==='function')show('projects');
        renderDetail(card.dataset.projectId,'snapshot',true);
      };
      overview.addEventListener('click',e=>openFromCard(e,false),true);
      overview.addEventListener('keydown',e=>openFromCard(e,true),true);
    }
    if(window.location.hash==='#projects'&&typeof show==='function')show('projects');
  }

  fetch('./data/projects.json?refresh='+Date.now(),{cache:'no-store'})
    .then(response=>{if(!response.ok)throw Error('HTTP '+response.status);return response.json()})
    .then(payload=>{
      if(payload.schemaVersion!==1||!Array.isArray(payload.projects)||!payload.projects.length)throw Error('Invalid schema');
      for(const p of payload.projects){if(!p.id||!p.title||!p.snapshot||!p.snapshot.stage)throw Error('Incomplete project record')}
      projects=payload.projects;
      buildApp();
      const stamp=document.querySelector('#overview .top p');
      if(stamp)stamp.textContent=projects.length+' monitored projects · data updated from GitHub';
    })
    .catch(error=>{
      section.innerHTML=oldContent+'<div class="rp-error" role="alert">Current GitHub project data are unavailable. Please reload the page. Technical details: '+escapeHTML(error.message)+'</div>';
      const overview=document.getElementById('overview');
      if(overview)overview.insertAdjacentHTML('afterbegin','<p class="rp-error" role="alert">Warning: live project data could not be updated from GitHub. The cards below are an older snapshot.</p>');
    });
})();
