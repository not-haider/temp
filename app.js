const C=window.SURGQUEST_CONFIG||{};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const today=()=>new Date().toISOString().slice(0,10);
const total=S.reduce((a,s)=>a+s.t.length,0);
let sb,me=null,groups=[],gid=null,prog={},comps={},chs=[],rows=[],tab='home',open=-1,mode='in';
const grp=()=>groups.find(g=>g.id===gid);
const isAdmin=()=>!!grp()&&grp().admin_id===me.id;
const doneN=i=>S[i].t.filter((_,j)=>prog[i+'-'+j]).length;
const xp=()=>Object.keys(prog).length*10+Object.values(comps).reduce((a,c)=>a+c.xp,0);
const lvl=()=>LV.reduce((l,v,i)=>xp()>=v[0]?i:l,0);
const bar=(p,c)=>`<div class="bar"><i style="width:${p}%;background:${c}"></i></div>`;
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),2100)}
async function boot(){
 if(!C.url||C.url.includes('YOUR_')){$('#app').innerHTML='<h1>Almost there</h1><div class="card">Open <b>config.js</b> and paste your Supabase URL and anon key. Steps are in README.md.</div>';return}
 sb=supabase.createClient(C.url,C.anonKey);
 const {data}=await sb.auth.getSession();me=data.session?data.session.user:null;
 if(me)await load();render()}
async function load(){
 const [g,p,c]=await Promise.all([sb.from('members').select('groups(id,name,code,admin_id)').eq('user_id',me.id),sb.from('topic_progress').select('*').eq('user_id',me.id),sb.from('completions').select('*').eq('user_id',me.id)]);
 groups=(g.data||[]).map(x=>x.groups);prog={};(p.data||[]).forEach(r=>prog[r.topic_id]=r);comps={};(c.data||[]).forEach(r=>comps[r.challenge_id]=r);
 if(!groups.find(x=>x.id===gid))gid=groups.length?groups[0].id:null;
 chs=[];rows=[];
 if(gid){const [a,b]=await Promise.all([sb.from('challenges').select('*').eq('group_id',gid).order('deadline'),sb.rpc('leaderboard',{gid})]);chs=a.data||[];rows=b.data||[]}}
async function refresh(){const b4=lvl();await load();if(lvl()>b4)toast('Level up: '+LV[lvl()][1]);render()}
async function auth(){
 const e=$('#em').value.trim(),p=$('#pw').value;let r;
 if(mode==='up'){const n=$('#nm').value.trim();if(!n)return toast('Enter your name');
  r=await sb.auth.signUp({email:e,password:p,options:{data:{name:n}}});
  if(!r.error&&!r.data.session)return toast('Confirm your email, then log in')}
 else r=await sb.auth.signInWithPassword({email:e,password:p});
 if(r.error)return toast(r.error.message);
 me=r.data.user;await load();render()}
async function logout(){await sb.auth.signOut();me=null;groups=[];gid=null;render()}
async function newGroup(){const n=$('#gn').value.trim();if(!n)return toast('Enter a group name');
 const r=await sb.rpc('create_group',{n});if(r.error)return toast(r.error.message);gid=r.data.id;tab='home';await refresh()}
async function joinGroup(){const c=$('#gc').value.trim().toUpperCase();if(!c)return toast('Enter the group code');
 const r=await sb.rpc('join_group',{c});if(r.error)return toast(r.error.message);gid=r.data;tab='home';await refresh()}
async function pick(id){gid=id;await refresh()}
async function tog(i,j){const k=i+'-'+j;
 const r=prog[k]?await sb.from('topic_progress').delete().eq('user_id',me.id).eq('topic_id',k):await sb.from('topic_progress').insert({user_id:me.id,topic_id:k});
 if(r.error)return toast(r.error.message);if(!prog[k])toast('+10 XP');await refresh()}
async function note(k,v){await sb.from('topic_progress').update({notes:v}).eq('user_id',me.id).eq('topic_id',k)}
async function doCh(id){const r=await sb.rpc('complete_challenge',{cid:id});if(r.error)return toast(r.error.message);toast('+XP');await refresh()}
async function addCh(){const t=$('#ct').value.trim(),x=+$('#cx').value,d=$('#cd').value;
 if(!t||!(x>0)||!d)return toast('Add a title, XP and deadline');
 const r=await sb.from('challenges').insert({group_id:gid,title:t,descr:$('#cs').value.trim(),xp:x,deadline:d});
 if(r.error)return toast(r.error.message);await refresh()}
async function delCh(id){if(!confirm('Delete this challenge?'))return;await sb.from('challenges').delete().eq('id',id);await refresh()}
const AC=[['🩺','First Step','Complete 1 topic',()=>Object.keys(prog).length>=1],['📘','Getting Started','Complete 5 topics',()=>Object.keys(prog).length>=5],['🔥','Dedicated Student','Complete 20 topics',()=>Object.keys(prog).length>=20],['🏆','Challenge Champion','Complete 3 challenges',()=>Object.keys(comps).length>=3],['🔪','General Surgery Explorer','10 General Surgery topics',()=>doneN(0)>=10],['🦴','Orthopedics Enthusiast','10 Orthopedics topics',()=>doneN(1)>=10],['💧','Urology Specialist','All Urology topics',()=>doneN(2)===S[2].t.length],['⭐','Halfway There','50% of the blueprint',()=>Object.keys(prog).length>=total/2]];
function authV(){return `<div class="top"><span class="logo">SURGQUEST</span></div><h1>${mode==='up'?'Create your account':'Welcome back'}</h1><div class="card">${mode==='up'?'<input id="nm" placeholder="Your name">':''}<input id="em" type="email" placeholder="Email" autocomplete="email"><input id="pw" type="password" placeholder="Password (6+ characters)" autocomplete="current-password"><p><button class="btn" style="width:100%;margin-top:12px" onclick="auth()">${mode==='up'?'Sign up':'Log in'}</button></p><p style="text-align:center"><button class="btn gray" style="margin-top:10px" onclick="mode='${mode==='up'?'in':'up'}';render()">${mode==='up'?'I have an account':'New here? Sign up'}</button></p></div>`}
function groupsV(){return `<h1>Your study room</h1><p class="mu">Each group has its own admin, challenges and leaderboard.</p>
<div class="card"><b>Join a group</b><input id="gc" placeholder="Group code" maxlength="8"><button class="btn blue" style="margin-top:10px" onclick="joinGroup()">Join</button></div>
<div class="card"><b>Create a group (you become its admin)</b><input id="gn" placeholder="Group name, e.g. Surgery Batch 2026"><button class="btn" style="margin-top:10px" onclick="newGroup()">Create</button></div>`}
function homeV(){const n=Object.keys(prog).length,p=Math.round(n/total*100),l=lvl(),nx=LV[l+1],cur=LV[l][0],lp=nx?Math.round((xp()-cur)/(nx[0]-cur)*100):100;
 const act=chs.filter(c=>!comps[c.id]&&c.deadline>=today());
 return `<h1>${LV[l][1]}</h1><p class="mu">Level ${l+1} · ${xp()} XP${nx?' · '+(nx[0]-xp())+' to next level':''}</p>${bar(lp,'var(--p)')}
 <div class="card row"><div class="ring" style="background:conic-gradient(var(--g) ${p}%,var(--ln) 0)"><b>${p}%</b></div><div style="flex:1;min-width:160px"><b>Blueprint progress</b><p class="mu">${n} done · ${total-n} left</p></div></div>
 <h2>Open challenges</h2>${act.length?act.map(c=>`<div class="card"><b>${esc(c.title)}</b> <span class="pill" style="background:var(--o)">+${c.xp} XP</span><p class="mu">Due ${c.deadline}</p></div>`).join(''):'<p class="mu">Nothing open right now.</p>'}
 <h2>By specialty</h2>${S.map((s,i)=>`<div class="card"><div class="row"><span>${s.n}</span><span class="mu">${doneN(i)}/${s.t.length} · exam ${s.w}%</span></div>${bar(Math.round(doneN(i)/s.t.length*100),s.c)}</div>`).join('')}`}
function bpV(){if(open>=0){const s=S[open];let last='';
 return `<button class="btn gray" onclick="open=-1;render()">Back</button><h1 style="color:${s.c}">${s.n}</h1><p class="mu">${s.w}% of the exam · ${doneN(open)}/${s.t.length}</p>${bar(Math.round(doneN(open)/s.t.length*100),s.c)}
 <div class="card">${s.t.map((t,j)=>{const k=open+'-'+j,[g,tt]=t.includes(' › ')?t.split(' › '):['',t];let h='';if(g&&g!==last){h=`<h2 style="margin:${last?16:0}px 0 0;font-size:15px;color:${s.c}">${g}</h2>`;last=g}
 return h+`<div class="t"><input type="checkbox" ${prog[k]?'checked':''} onchange="tog(${open},${j})" aria-label="${esc(tt)}"><div style="flex:1"><div>${tt}</div>${prog[k]?`<span class="mu">Done ${prog[k].done_at} · +10 XP</span><textarea rows="1" placeholder="Notes" onchange="note('${k}',this.value)">${esc(prog[k].notes||'')}</textarea>`:''}</div></div>`}).join('')}</div>`}
 return `<h1>Surgical Blueprint</h1><p class="mu">Exam 2024-2025 · ${total} topics</p><div class="grid" style="margin-top:12px">${S.map((s,i)=>{const p=Math.round(doneN(i)/s.t.length*100);return `<div class="card" style="cursor:pointer;border-color:${s.c}" onclick="open=${i};render()"><b>${s.n}</b><p class="mu">Exam weight ${s.w}%</p><p class="mu">${doneN(i)}/${s.t.length} · ${p}%</p>${bar(p,s.c)}</div>`}).join('')}</div>`}
function chV(){
 const a=isAdmin()?`<div class="card"><b>New challenge (admin)</b><input id="ct" placeholder="Title"><input id="cs" placeholder="Description"><input id="cx" type="number" min="1" max="500" placeholder="XP reward"><input id="cd" type="date"><button class="btn" style="margin-top:10px" onclick="addCh()">Publish</button></div>`:'';
 const list=chs.slice().reverse().map(c=>{const d=comps[c.id],ex=!d&&c.deadline<today();return `<div class="card"><div class="row"><b>${esc(c.title)}</b><span class="pill" style="background:${d?'var(--g)':ex?'#aaa':'var(--b)'}">${d?'Completed':ex?'Expired':'Available'}</span></div><p class="mu">${esc(c.descr)}</p><p class="mu">+${c.xp} XP · due ${c.deadline}</p>${!d&&!ex?`<button class="btn" style="margin-top:8px" onclick="doCh('${c.id}')">Mark completed</button>`:''}${isAdmin()?`<button class="btn gray" style="margin:8px 0 0 8px" onclick="delCh('${c.id}')">Delete</button>`:''}</div>`}).join('');
 return `<h1>Challenges</h1><p class="mu">Set by your group admin. They never tick blueprint topics. XP is awarded once.</p>${a}${list||'<p class="mu">No challenges yet.</p>'}`}
function lbV(){const medal=['🥇','🥈','🥉'];
 return `<h1>${esc(grp().name)}</h1><p class="mu">Ranking inside this group only</p>${rows.map((r,i)=>`<div class="lb ${r.user_id===me.id?'me':''}"><span class="rk">${medal[i]||i+1}</span><div style="flex:1"><b>${esc(r.name)}${r.user_id===grp().admin_id?' ⭐':''}</b><p class="mu">${r.topics} topics · ${r.challenges} challenges</p></div><b>${r.xp} XP</b></div>`).join('')}`}
function acV(){return `<h1>Badges</h1><div class="grid" style="margin-top:12px">${AC.map(a=>{const u=a[3]();return `<div class="card badge ${u?'':'lock'}"><span>${a[0]}</span><b>${a[1]}</b><p class="mu">${a[2]}</p></div>`}).join('')}</div>`}
function profV(){const g=grp();return `<h1>Group</h1><div class="card"><b>${esc(g.name)}</b><p class="mu">Share this code with friends:</p><h1 style="margin:4px 0;letter-spacing:3px;color:var(--b)">${esc(g.code)}</h1><p class="mu">${isAdmin()?'You are the admin.':'Member'}</p></div>${groups.length>1?`<h2>Switch group</h2>${groups.map(x=>`<button class="btn ${x.id===gid?'blue':'gray'}" style="margin:0 8px 8px 0" onclick="pick('${x.id}')">${esc(x.name)}</button>`).join('')}`:''}<h2>Join or create another</h2>${groupsV().replace(/<h1>.*?<\/p>/,'')}<p style="margin-top:20px"><button class="btn red" onclick="logout()">Log out</button></p>`}
const T=[['home','🏠','Home',homeV],['bp','📋','Blueprint',bpV],['ch','⚡','Challenges',chV],['lb','🏅','Ranking',lbV],['ac','🎖️','Badges',acV],['gr','👥','Group',profV]];
function render(){
 const nav=$('#nav'),app=$('#app');
 if(!me){nav.innerHTML='';app.innerHTML=authV();return}
 if(!gid){nav.innerHTML='';app.innerHTML=`<div class="top"><span class="logo">SURGQUEST</span><button class="btn gray" onclick="logout()">Log out</button></div>`+groupsV();return}
 nav.innerHTML=T.map(t=>`<button class="${tab===t[0]?'on':''}" onclick="tab='${t[0]}';open=-1;render();scrollTo(0,0)"><b>${t[1]}</b>${t[2]}</button>`).join('');
 app.innerHTML=`<div class="top"><span class="logo">SURGQUEST</span><span class="mu">${esc(grp().name)}</span></div>`+T.find(t=>t[0]===tab)[3]()}
boot();
