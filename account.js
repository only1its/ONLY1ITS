// Accounts and admin panel. Data comes from Supabase, or from memory in demo mode.
{
// Inside the admin site's User view, the site acts as if a visitor or a member opened it. Nothing is sent or counted
const peek=!window.ADMIN_PAGE&&self!==top&&/^(guest|member)$/.exec(new URLSearchParams(location.search).get('view'))?.[0]||'';
const {site,SITE_CONFIG:cfg}=window,live=!!(cfg.url&&cfg.key)&&!peek,$=i=>document.getElementById(i),page=!!window.ADMIN_PAGE,dlg=page?Object.assign($('acc'),{open:true,showModal(){},close(){}}):$('acc'),body=$('accBody');
// admin.html is the admins' own site. It shares this file, the public page only sends admins there
const toAdmin=()=>{location.href='admin.html'};
const LIB='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js',SRI='sha384-A97u3Qnt9GZHURO9YJZRe7VQgGUeFzcv6I1oIGnUTxQrCxnpQMwR0/G8F2zt9abZ';
const STATUS={soon:'Coming soon',available:'Available',sold_out:'Sold out'},NAMES={kick:'Kick',twitch:'Twitch',discord:'Discord',instagram:'Instagram',tiktok:'TikTok'};
const SONG={'audio/mpeg':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/ogg':'ogg','image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ok=({data,error})=>{if(error)throw error;return data};
let sb,user=null,view=page?'in':'door',tab='stats',range=1,editing=null,clipEd=null,songEd=null,recovering=false,asks=null,notes=null,noteKind='',people=null,find='',asking=false,twoNew=null;

// ----- Supabase
const kept=()=>{try{return Object.keys(localStorage).some(k=>/^sb-.*-auth-token$/.test(k))}catch{return false}}; // this browser remembers a member
// A merch picture of 500 KB becomes one of about 60 KB. If the browser cannot do it, the original goes up
const lighter=async file=>{try{const p=await createImageBitmap(file),k=Math.min(1,900/p.width),c=document.createElement('canvas');c.width=Math.round(p.width*k);c.height=Math.round(p.height*k);const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(p,0,0,c.width,c.height);
  const make=t=>new Promise(r=>c.toBlob(b=>r(b?.type===t?b:null),t,.9));const b=await make('image/webp')||(file.type==='image/jpeg'?await make('image/jpeg'):null);return b&&b.size<file.size?b:file}catch{return file}};
const real={
  async boot(){if(sb)return;
    if(!window.supabase)await new Promise((y,n)=>{const s=document.createElement('script');s.src=LIB;s.integrity=SRI;s.crossOrigin='anonymous';s.onload=y;s.onerror=()=>n(Error('Accounts could not load. Check your connection and try again.'));document.head.append(s)});
    sb=supabase.createClient(cfg.url,cfg.key);
    sb.auth.onAuthStateChange(e=>{if(e==='PASSWORD_RECOVERY'){recovering=true;setTimeout(()=>api.me().then(u=>{user=u;draw();open()}),0)}});
  },
  async me(){
    const {data:{session},error}=await sb.auth.getSession();if(!session){if(error&&kept())throw error;return null}const u=session.user;
    const [p,a]=await Promise.all([sb.from('profiles').select('username').eq('id',u.id).maybeSingle(),sb.from('admins').select('*').eq('user_id',u.id).maybeSingle()]);
    if(!ok(p)&&!ok(a)){await sb.auth.signOut({scope:'local'});return null} // the account was deleted
    // two: 'off' = password only, 'code' = the phone code is still missing, 'on' = signed in with both
    let two='off';if(a.data&&ok(await sb.auth.mfa.listFactors()).totp.length)two=ok(await sb.auth.mfa.getAuthenticatorAssuranceLevel()).currentLevel==='aal2'?'on':'code';
    return {id:u.id,email:u.email,username:p.data?.username||'viewer',admin:!!ok(a),owner:!!a.data?.owner,two,
      fill:!a.data&&!!u.app_metadata?.provider&&u.app_metadata.provider!=='email'&&!u.user_metadata?.terms,hint:u.user_metadata?.full_name||u.user_metadata?.name||''}}, // fill: came in with Google or Apple and has not given age and terms yet
  async code(code,id){id??=ok(await sb.auth.mfa.listFactors()).totp[0].id;ok(await sb.auth.mfa.challengeAndVerify({factorId:id,code}))},
  async twoStart(){for(const x of ok(await sb.auth.mfa.listFactors()).all)if(x.status!=='verified')ok(await sb.auth.mfa.unenroll({factorId:x.id}));
    const d=ok(await sb.auth.mfa.enroll({factorType:'totp',friendlyName:'Phone',issuer:'ONLY1ITS'}));return {id:d.id,secret:d.totp.secret,qr:'data:image/svg+xml,'+encodeURIComponent(d.totp.qr_code.replace(/^data:[^,]*,/,''))}},
  async twoOff(){for(const x of ok(await sb.auth.mfa.listFactors()).all)ok(await sb.auth.mfa.unenroll({factorId:x.id}));await sb.auth.refreshSession()},
  async signUp(email,password,username,agreed){return !!ok(await sb.auth.signUp({email,password,options:{data:{username,...agreed},emailRedirectTo:here()}})).session},
  async oauth(provider){ok(await sb.auth.signInWithOAuth({provider,options:{redirectTo:here()}}));await new Promise(r=>setTimeout(r,8000))}, // the browser leaves the page here
  async finish(username,agreed){ok(await sb.auth.updateUser({data:{username,...agreed}}));await this.rename(username)},
  async signIn(email,password){ok(await sb.auth.signInWithPassword({email,password}))},
  async signOut(){ok(await sb.auth.signOut({scope:'local'}))},
  // true or false, or null when the database gives no answer (too many questions)
  async exists(mail){try{const {data,error}=await sb.rpc('account_exists',{mail});return error?null:data}catch{return null}},
  async reset(email){ok(await sb.auth.resetPasswordForEmail(email,{redirectTo:here()}))},
  async password(password){ok(await sb.auth.updateUser({password}));await sb.auth.signOut({scope:'others'})}, // other devices have to sign in again
  async rename(username){if(!ok(await sb.from('profiles').update({username}).eq('id',user.id).select()).length)throw Error('Name not saved.')},
  async saveLink(key,url,handle){if(!ok(await sb.from('links').update({url,handle}).eq('key',key).select()).length)throw Error('Only an admin can change links.')},
  async saveProduct(id,row,file,old){
    let path;const box=sb.storage.from('products');
    if(file){file=await lighter(file);path=crypto.randomUUID()+'.'+{'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];ok(await box.upload(path,file,{contentType:file.type,cacheControl:'2592000'}));row={...row,image_path:path}}
    try{const q=id?sb.from('products').update(row).eq('id',id):sb.from('products').insert(row);if(!ok(await q.select()).length)throw Error('Only an admin can change merch.')}catch(e){if(path)await box.remove([path]);throw e}
    if(path&&old)await box.remove([old])},
  async drop(p){if(!ok(await sb.from('products').delete().eq('id',p.id).select()).length)throw Error('Only an admin can delete merch.');if(p.image_path)await sb.storage.from('products').remove([p.image_path])},
  async saveClip(id,row,file,poster,old){
    const box=sb.storage.from('clips'),up=[];
    try{
      if(file){const n=crypto.randomUUID(),video=n+(file.type==='video/webm'?'.webm':'.mp4');
        ok(await box.upload(video,file,{contentType:file.type}));up.push(video);ok(await box.upload(n+'.jpg',poster,{contentType:'image/jpeg'}));up.push(n+'.jpg');row={...row,video_path:video,poster_path:n+'.jpg'}}
      const q=id?sb.from('clips').update(row).eq('id',id):sb.from('clips').insert(row);if(!ok(await q.select()).length)throw Error('Only an admin can change clips.')
    }catch(e){if(up.length)await box.remove(up);throw e}
    if(file&&old)await clean(old)},
  async dropClip(c){if(!ok(await sb.from('clips').delete().eq('id',c.id).select()).length)throw Error('Only an admin can delete clips.');await clean(c)},
  async orderClips(list){for(const [i,c] of list.entries())if(c.position!==i+1&&!ok(await sb.from('clips').update({position:i+1}).eq('id',c.id).select()).length)throw Error('Only an admin can move clips.')},
  async saveSong(id,row,file,cover,old){
    const box=sb.storage.from('songs'),up=[];
    try{
      for(const [k,f] of [['audio_path',file],['cover_path',cover]])if(f){const n=crypto.randomUUID()+'.'+SONG[f.type];ok(await box.upload(n,f,{contentType:f.type==='audio/x-m4a'?'audio/mp4':f.type}));up.push(n);row={...row,[k]:n}}
      const q=id?sb.from('songs').update(row).eq('id',id):sb.from('songs').insert(row);if(!ok(await q.select()).length)throw Error('Only an admin can change songs.')
    }catch(e){if(up.length)await box.remove(up);throw e}
    await wipe([row.audio_path&&row.audio_path!==old?.audio_path&&old?.audio_path,cover&&old?.cover_path])},
  async dropSong(s){if(!ok(await sb.from('songs').delete().eq('id',s.id).select()).length)throw Error('Only an admin can delete songs.');await wipe([s.audio_path,s.cover_path])},
  async orderSongs(list){for(const [i,s] of list.entries())if(s.position!==i+1&&!ok(await sb.from('songs').update({position:i+1}).eq('id',s.id).select()).length)throw Error('Only an admin can move songs.')},
  async stats(days){return ok(await sb.rpc('admin_stats',{days}))},
  async admins(){return ok(await sb.rpc('admin_list'))},
  async people(){return ok(await sb.rpc('admin_members'))},
  async dropMember(who){ok(await sb.rpc('member_delete',{who}))},
  async addAdmin(mail){ok(await sb.rpc('admin_add',{mail}))},
  async dropAdmin(who){ok(await sb.rpc('admin_remove',{who}))},
  async myData(){return ok(await sb.rpc('my_data'))},
  async leave(){ok(await sb.rpc('my_account_delete'));await sb.auth.signOut({scope:'local'})},
  async sendNote(r){ok(await sb.rpc('feedback_send',r))},
  async notes(){return ok(await sb.from('feedback').select('*').order('at',{ascending:false}))},
  async doneNote(id,done){if(!ok(await sb.from('feedback').update({done}).eq('id',id).select()).length)throw Error('Only an admin can change feedback.')},
  async dropNote(id){if(!ok(await sb.from('feedback').delete().eq('id',id).select()).length)throw Error('Only an admin can delete feedback.')},
  async sendCollab(r){ok(await sb.rpc('collab_send',r))},
  async collabs(){return ok(await sb.from('collabs').select('*').order('at',{ascending:false}))},
  async doneCollab(id,done){if(!ok(await sb.from('collabs').update({done}).eq('id',id).select()).length)throw Error('Only an admin can change requests.')},
  async dropCollab(id){if(!ok(await sb.from('collabs').delete().eq('id',id).select()).length)throw Error('Only an admin can delete requests.')},
  // Without a sign-in the library is not loaded, so visitors ask with a plain request
  async poll(){if(sb)return ok(await sb.rpc('poll_now'));const r=await fetch(cfg.url+'/rest/v1/rpc/poll_now',{method:'POST',headers:{apikey:cfg.key,'content-type':'application/json'},body:'{}'});if(!r.ok)throw Error('The vote could not load.');return r.json()},
  async vote(poll,pick){return ok(await sb.rpc('poll_vote',{poll,pick}))},
  async polls(){return ok(await sb.rpc('poll_list'))},
  async addPoll(ask,answers){ok(await sb.rpc('poll_add',{ask,answers}))},
  async openPoll(poll,yes){ok(await sb.rpc('poll_open',{poll,yes}))},
  async dropPoll(poll){ok(await sb.rpc('poll_drop',{poll}))},
  refresh:()=>site.refresh()
};
// Files next to the site (videos/...) stay, only uploads are removed
const clean=async c=>{const f=[c.video_path,c.poster_path].filter(p=>p&&!p.startsWith('videos/'));if(f.length)await sb.storage.from('clips').remove(f)};
const wipe=async l=>{const f=l.filter(p=>p&&!/^(songs\/|https:)/.test(p));if(f.length)await sb.storage.from('songs').remove(f)};
const here=()=>page?new URL('./',location.href).href:location.origin+location.pathname;

// ----- Demo: lives in memory until the page reloads
let box=[],polled=[{id:'1',at:new Date().toISOString(),question:'What do we play tonight?',options:['Minecraft','GTA','Just chatting'],open:true,counts:[4,7,2],mine:null}];let mem=peek==='member'?{email:'member@example.com',username:'Member',admin:false}:null,inbox=[],team=[{id:'1',email:'admin@example.com',username:'Demo admin',owner:true}];const seenHere=[],opened=new Date().toISOString();
const demo={
  async boot(){},async me(){return mem&&{...mem}},
  async signUp(email,_,username){mem={email,username,admin:false};return true},
  async signIn(email){mem={email,username:email.split('@')[0].slice(0,24),admin:false}},
  async oauth(){mem={email:'member@example.com',username:'Member',admin:false}},async finish(n){mem.username=n},
  async signOut(){mem=null},async exists(){return null},async reset(){},async password(){},async rename(n){mem.username=n},
  async saveLink(k,url,handle){site.data.links=site.data.links.map(l=>l.key===k?{key:k,url,handle}:l)},
  async saveProduct(id,row,file){const p=site.data.products;if(file)row={...row,image_path:URL.createObjectURL(file)};id?Object.assign(p.find(x=>x.id===id),row):p.unshift({id:crypto.randomUUID(),...row})},
  async drop(p){site.data.products=site.data.products.filter(x=>x.id!==p.id)},
  async saveClip(id,row,file,poster){const c=site.data.clips;if(file)row={...row,video_path:URL.createObjectURL(file),poster_path:URL.createObjectURL(poster)};site.data.clips=id?c.map(x=>x.id===id?{...x,...row}:x):[...c,{id:crypto.randomUUID(),...row}]},
  async dropClip(c){site.data.clips=site.data.clips.filter(x=>x.id!==c.id)},
  async orderClips(list){site.data.clips=list.map((c,i)=>({...c,position:i+1}))},
  async saveSong(id,row,file,cover){const l=site.data.songs;if(file)row={...row,audio_path:URL.createObjectURL(file)};if(cover)row={...row,cover_path:URL.createObjectURL(cover)};site.data.songs=id?l.map(x=>x.id===id?{...x,...row}:x):[...l,{id:crypto.randomUUID(),...row}]},
  async dropSong(s){site.data.songs=site.data.songs.filter(x=>x.id!==s.id)},
  async orderSongs(list){site.data.songs=list.map((s,i)=>({...s,position:i+1}))},
  async stats(){ // this browser only, from what was really done since the page opened
    const count=l=>Object.values(l.reduce((o,e)=>{const k=e.kind+e.detail;(o[k]??={...e,n:0}).n++;return o},{})).sort((a,b)=>b.n-a.n),h=new Date().getHours(),d=new Date(),day=[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
    return {online_total:1,online:[{name:mem?.username,tag:VID.slice(0,4),device,section:site.place(),since:opened}],visitors:1,visits:1,actions:seenHere.filter(e=>!/visit|section/.test(e.kind)).length,accounts:0,
      series:Array.from({length:24},(_,i)=>({t:`${day}T${String(i).padStart(2,'0')}:00`,n:i===h?1:0})),top:count(seenHere.filter(e=>/clip|song|merch|order|link/.test(e.kind))).slice(0,8),sources:[{name:source,n:1}],feed:[...seenHere].reverse().slice(0,60),members_total:0,members:[]}},
  async admins(){return team},async people(){return {total:0,members:[]}},async dropMember(){},async myData(){return {email:mem.email,username:mem.username}},async leave(){mem=null},
  async addAdmin(email){if(team.some(a=>a.email===email))throw Error('This person is already an admin.');team=[...team,{id:crypto.randomUUID(),email,username:email.split('@')[0],owner:false}]},
  async dropAdmin(id){team=team.filter(a=>a.id!==id)},
  async sendNote(r){box=[{id:crypto.randomUUID(),at:new Date().toISOString(),user_id:mem?'1':null,name:mem?.username||r.who,kind:r.what,stars:r.rating,message:r.body,done:false},...box]},async notes(){return box},
  async doneNote(id,done){box=box.map(x=>x.id===id?{...x,done}:x)},async dropNote(id){box=box.filter(x=>x.id!==id)},
  async sendCollab(r){inbox=[{id:crypto.randomUUID(),at:new Date().toISOString(),name:r.who,kind:r.what,contact:r.reach,message:r.body,done:false},...inbox]},async collabs(){return inbox},
  async doneCollab(id,done){inbox=inbox.map(x=>x.id===id?{...x,done}:x)},async dropCollab(id){inbox=inbox.filter(x=>x.id!==id)},
  async poll(){const q=polled.find(x=>x.open)||polled[0];if(!q)return null;const mine=mem?q.mine:null;return {...q,mine,total:q.counts.reduce((s,n)=>s+n,0),counts:mine===null&&q.open?null:[...q.counts]}},
  async vote(id,n){const q=polled.find(x=>x.id===id);if(q.mine!==null)q.counts[q.mine]--;q.mine=n;q.counts[n]++;return this.poll()},
  async polls(){return polled},async addPoll(question,options){polled=[{id:crypto.randomUUID(),at:new Date().toISOString(),question,options,open:true,counts:options.map(()=>0),mine:null},...polled.map(x=>({...x,open:false}))]},
  async openPoll(id,yes){polled=polled.map(x=>({...x,open:x.id===id?yes:yes?false:x.open}))},async dropPoll(id){polled=polled.filter(x=>x.id!==id)},
  async refresh(){site.render()}
};
const api=live?real:demo;

// ----- Statistics: a random number stands for this browser. No name, email or IP is sent along
// Only after a yes in the privacy choices. The answer is asked again after 180 days
let choice=null;try{const c=JSON.parse(localStorage.getItem('o1-consent'));if(c?.v===1&&Date.now()-c.at<180*864e5)choice=!!c.stats}catch{}
let VID;try{if(choice)VID=localStorage.getItem('o1-id');else localStorage.removeItem('o1-id')}catch{}
const newId=()=>{VID=crypto.randomUUID();if(choice&&!page)try{localStorage.setItem('o1-id',VID)}catch{}};if(!/^[0-9a-f-]{36}$/.test(VID||''))newId();
const choose=yes=>{const was=choice;choice=yes;try{localStorage.setItem('o1-consent',JSON.stringify({v:1,stats:yes,at:Date.now()}));if(yes)localStorage.setItem('o1-id',VID);else localStorage.removeItem('o1-id')}catch{}
  if(yes){if(!was)record('visit')}else if(was){const v=VID;newId();fetch(cfg.url+'/rest/v1/rpc/track_forget',{method:'POST',keepalive:true,headers:{apikey:cfg.key,'content-type':'application/json'},body:JSON.stringify({v})}).catch(()=>{})}};
const device=/iPad|Tablet/i.test(navigator.userAgent)?'Tablet':/Mobi|Android/i.test(navigator.userAgent)?'Phone':'Computer';
let source='Direct';try{const from=new URL(document.referrer).hostname.replace(/^www\./,'');if(from!==location.hostname.replace(/^www\./,''))source=from}catch{}
const last={};
const record=async(k,d='')=>{if(page||live&&!choice)return;
  if(k!=='ping'){const key=k+d,t=Date.now();if(t-(last[key]||0)<5000)return;last[key]=t} // double taps count once
  if(!live){if(k!=='ping')seenHere.push({at:new Date().toISOString(),name:mem?.username,tag:VID.slice(0,4),kind:k,detail:k==='visit'?source:d});return}
  try{const s=sb&&(await sb.auth.getSession()).data.session;if(!choice)return;
    await fetch(cfg.url+'/rest/v1/rpc/track',{method:'POST',keepalive:true,headers:{apikey:cfg.key,'content-type':'application/json',...(s?{authorization:'Bearer '+s.access_token}:{})},body:JSON.stringify({v:VID,k,d,dev:device,src:source,sec:site.place()})})}catch{}};
const ping=()=>{if(live&&!document.hidden)record('ping')};

// ----- Views
const field=(id,label,attrs='',v='')=>`<label for="${id}">${label}<input id="${id}" value="${esc(v)}" ${attrs}></label>`;
const pw=(id,label,auto)=>`<div class="pass">${field(id,label,`type="password" autocomplete="${auto}" required minlength="${auto==='new-password'?10:8}"`)}<button type="button" class="eye" aria-label="Hold to show the password" title="Hold to show"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></div>`;
const mail=v=>field('f-email','Email','type="email" autocomplete="email" required',v);
const msg='<p id="msg" role="status"></p>';
const demoNote=live?'':peek?'<div class="note"><b>User view.</b> Nothing you do here is sent or saved.</div>':'<div class="note"><b>Demo mode.</b> Nothing is saved, so use made-up details. <button type="button" class="link" data-do="demoAdmin">Open the admin panel</button></div>';
// The ways in. Google and Apple show once they are switched on in Supabase. The last one used on this browser gets a badge
let ways={google:!live,apple:!live},waysAsked=!live;
const loadWays=()=>{if(waysAsked)return;waysAsked=true;fetch(cfg.url+'/auth/v1/settings',{headers:{apikey:cfg.key}}).then(r=>{if(!r.ok)throw 0;return r.json()}).then(s=>{ways={google:!!s.external?.google,apple:!!s.external?.apple};if(!user&&body.querySelector('.home')){const m=$('msg'),said=[m.textContent,m.className==='bad'];draw();say(...said)}}).catch(()=>{waysAsked=false})};
const lastWay=()=>{try{return localStorage.getItem('o1-last')}catch{}},keepWay=w=>{try{localStorage.setItem('o1-last',w)}catch{}};
const LOGO={google:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>',
  apple:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.960-1.040-2.040.027-3.910 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.090 1.013 1.454 2.208 3.090 3.792 3.039 1.520-.065 2.090-.987 3.935-.987 1.831 0 2.350.987 3.960.948 1.637-.026 2.676-1.480 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.220-4.857-.026-3.040 2.480-4.494 2.597-4.559-1.429-2.090-3.623-2.324-4.390-2.376-2-.156-3.675 1.090-4.610 1.090zM15.530 3.830c.843-1.012 1.400-2.427 1.245-3.830-1.207.052-2.662.805-3.532 1.818-.780.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>',
  email:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M3 5h18v14H3zM3 6l9 7 9-7"/></svg>'};
const wayBtn=(k,label)=>`<button type="button" class="way ${k}" data-do="way" data-way="${k}">${LOGO[k]}<span>Continue with ${label}</span>${lastWay()===k?'<small>Last used</small>':''}</button>`;
const legal='<p class="who fine"><a href="terms.html" target="_blank" rel="noopener">Terms of service</a><a href="privacy.html" target="_blank" rel="noopener">Privacy policy</a></p>';
const door=(html,home)=>`<div class="door${home?' home':''}"><div class="art" aria-hidden="true"></div><div class="way-in">${html}</div></div>`;
const others='<button type="button" class="link back" data-view="door">All ways to sign in</button>';
const TERMS='2026-12-30'; // the version people accept. Change it together with the date in terms.html
const codeField=()=>field('t-code','6-digit code from your authenticator app','inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required');
const codeForm=()=>`<h2>Enter your code</h2><p>Open the authenticator app on your phone and type the code for ONLY1ITS.</p><form id="code">${codeField()}<button class="btn">Continue</button>${msg}</form><p><button class="link" data-do="out">Sign out</button></p>`;
const twoView=()=>!live||!user.admin?'':twoNew?`<form id="twoAdd"><h3>Turn on the phone code</h3><p>1. Install an authenticator app, for example Google Authenticator.<br>2. In the app, scan this picture. On the same phone, copy the key instead.<br>3. Type the 6-digit code the app shows.</p><img src="${esc(twoNew.qr)}" alt="QR code for your authenticator app" width="190" height="190" style="background:#fff;padding:10px;border-radius:10px"><p class="who">Key: <b style="overflow-wrap:anywhere;user-select:all">${esc(twoNew.secret)}</b><br>Never share the picture or the key.</p>${codeField()}<div class="acts"><button class="btn">Turn on</button><button type="button" class="link" data-do="twoCancel">Cancel</button></div>${msg}</form>`
  :`<div class="list"><h3>Phone code</h3>${user.two==='on'?'<p>On. Signing in needs your password and a code from your phone.</p><div class="acts"><button class="link" data-do="twoOff">Turn off</button></div>':'<p>Off. Anyone who learns your password can open the admin site and see the members. With a phone code, the password alone is not enough.</p><div class="acts"><button class="btn" data-do="twoOn">Set up the phone code</button></div>'}</div>`;
// Age and terms, asked once for every new account, whatever the way in
const ageFields=()=>`${field('f-year','Year of birth','type="number" inputmode="numeric" autocomplete="bday-year" required min="1900" max="'+new Date().getFullYear()+'"')}<p class="who">We only check your age with it now. Your year of birth is not saved.</p>
    <label class="tick" id="parent" hidden><input type="checkbox" id="f-parent"><span>My parent or guardian knows about this account and agrees to it.</span></label>
    <label class="tick"><input type="checkbox" id="f-terms" required><span>I accept the <a href="terms.html" target="_blank" rel="noopener">terms of service</a> and I have read the <a href="privacy.html" target="_blank" rel="noopener">privacy policy</a>.</span></label>
    <p class="who">The admins of this site can see your email. Other visitors cannot.</p>`;
const nameField=v=>field('f-user','Username','autocomplete="nickname" required minlength="2" maxlength="24"',v);
const guest={
  door:()=>`${wish()?'<h2>Sign in to vote</h2><p>One vote per person, so you need an account. It is free, and your vote counts as soon as you are in.</p>':'<h2>Join ONLY1ITS</h2><p>Sign in or create an account. It is free, and you can use the site without one.</p>'}<div class="ways">${ways.google?wayBtn('google','Google'):''}${ways.apple?wayBtn('apple','Apple'):''}${wayBtn('email','email')}</div>${msg}${legal}`,
  in:()=>`${page?'':others}<h2>Sign in with email</h2><form id="signIn">${mail()}${pw('f-pass','Password','current-password')}<button class="btn">Sign in</button>${msg}</form><p><button class="link" data-view="lost">Forgot password</button> <button class="link" data-view="up">Create an account</button></p>${legal}`,
  up:()=>`${others}<h2>Create your account</h2><form id="signUp">${nameField()}${mail()}${pw('f-pass','Password, 10 characters or more','new-password')}${ageFields()}<button class="btn">Create account</button>${msg}</form><p><button class="link" data-view="in">I already have an account</button></p>`,
  lost:()=>`<h2>Reset your password</h2><form id="lost">${mail()}<button class="btn">Send reset link</button>${msg}</form><p><button class="link" data-view="in">Back to sign in</button>${page?'':' <button class="link" data-view="up">Create an account</button>'}</p>`
};
const fillForm=()=>`<h2>One last step</h2><p>You are signed in as ${esc(user.email)}. Finish your account to use it.</p><form id="finish">${nameField(user.username==='viewer'?user.hint.slice(0,24).trim():user.username)}${ageFields()}<button class="btn">Finish</button>${msg}</form><p><button class="link" data-do="undo">Cancel and delete this account</button></p>`;
const SIZES=['XS','S','M','L','XL','XXL'],COLORS={Black:'#111111',White:'#f5f5f5',Grey:'#8a8a8a',Red:'#c4161f',Burgundy:'#5e1220',Pink:'#f08bb4',Orange:'#ee7a1c',Yellow:'#f2c82e',Green:'#1f7a3f',Blue:'#2563d9',Navy:'#16213f',Purple:'#6b35b8',Brown:'#5f3d28',Beige:'#d9c6a5'};
const cut=s=>String(s||'').split(',').map(x=>x.trim()).filter(Boolean);
const colorsOf=p=>cut(p.colors).map(x=>x.split('|')).filter(([n,h])=>n&&/^#[0-9a-f]{6}$/.test(h));
const colorChip=(n,h,on)=>`<label class="chip"><input type="checkbox" name="p-color" value="${esc(n)}|${h}" ${on?'checked':''}><i style="background:${h}"></i>${esc(n)}</label>`;
const options=p=>{const s=cut(p.sizes),up=s.map(x=>x.toUpperCase()),c=colorsOf(p),own=c.filter(([n,h])=>COLORS[n]!==h);
  return `<fieldset><legend>Sizes</legend><div class="chips">${SIZES.map(x=>`<label class="chip"><input type="checkbox" name="p-size" value="${x}" ${up.includes(x)?'checked':''}>${x}</label>`).join('')}</div>${field('p-sizes','Other sizes, optional','maxlength="30" placeholder="3XL, One size"',s.filter(x=>!SIZES.includes(x.toUpperCase())).join(', '))}</fieldset>
  <fieldset><legend>Colors</legend><div class="chips" id="p-colors">${Object.entries(COLORS).map(([n,h])=>colorChip(n,h,c.some(x=>x[0]===n&&x[1]===h))).join('')}${own.map(([n,h])=>colorChip(n,h,true)).join('')}</div>
  <div class="own">${field('p-cname','Another color, optional','maxlength="20" placeholder="Mint"')}<label for="p-chex">Shade<input id="p-chex" type="color" value="#7fd1ae"></label><button type="button" class="btn alt" id="p-cadd">Add color</button></div></fieldset>
  <fieldset><legend>Sold out now</legend><p class="who">Tick what is finished. Visitors see it crossed out and cannot order it.</p><div class="chips" id="p-gone">${goneChips(s,c,cut(p.sold_out))}</div></fieldset>`};
// Which of the ticked sizes and colors are sold out
const goneChips=(sizes,colors,gone)=>[...sizes.map(n=>['size:'+n,n]),...colors.map(([n,h])=>['color:'+n,n,h])].map(([k,n,h])=>`<label class="chip out"><input type="checkbox" name="p-gone" value="${esc(k)}" ${gone.includes(k)?'checked':''}>${h?`<i style="background:${h}"></i>`:''}${esc(n)}</label>`).join('')||'<span class="who">Tick sizes or colors first.</span>';
const ticked=n=>[...document.querySelectorAll('[name='+n+']:checked')].map(x=>x.value),formSizes=()=>[...new Set([...ticked('p-size'),...cut(v('p-sizes'))])];
const drawGone=()=>{if($('p-gone'))$('p-gone').innerHTML=goneChips(formSizes(),ticked('p-color').map(x=>x.split('|')),ticked('p-gone'))};
const addColor=()=>{const n=v('p-cname').replace(/[|,<>"]/g,' ').replace(/\s+/g,' ').trim();if(!n)return false;
  const same=[...document.querySelectorAll('[name=p-color]')].find(x=>x.value.split('|')[0].toLowerCase()===n.toLowerCase());same?.closest('label').remove();
  $('p-colors').insertAdjacentHTML('beforeend',colorChip(n,$('p-chex').value.toLowerCase(),true));$('p-cname').value='';drawGone();return true};
const productForm=p=>`<form id="product"><h3>${p.id?'Edit '+esc(p.name):'Add a piece'}</h3>
  ${field('p-name','Name','required maxlength="60" placeholder="Black hoodie"',p.name)}
  <label for="p-desc">Description<textarea id="p-desc" rows="2" maxlength="300">${esc(p.description)}</textarea></label>
  ${field('p-price','Price in MAD','type="number" min="0" max="99999" step="0.01" inputmode="decimal"',p.price)}
  ${options(p)}
  <label for="p-status">Status<select id="p-status">${Object.entries(STATUS).map(([k,v])=>`<option value="${k}" ${k===p.status?'selected':''}>${v}</option>`).join('')}</select></label>
  ${field('p-buy','Order link, optional','type="url" maxlength="300" placeholder="https://"',p.buy_url)}
  <label for="p-img">Photo, JPG, PNG or WebP up to 5 MB<input id="p-img" type="file" accept="image/jpeg,image/png,image/webp"></label>
  <div class="acts"><button class="btn">${p.id?'Save changes':'Add to the site'}</button>${p.id?'<button type="button" class="link" data-do="cancel">Cancel</button>':''}</div>${msg}</form>`;
const sorted=()=>[...site.data.clips].sort((a,b)=>a.position-b.position);
const clipForm=c=>`<form id="clip"><h3>${c.id?'Edit '+esc(c.title):'Add a clip'}</h3>
  ${field('c-title','Title','required maxlength="40" placeholder="Best clutch"',c.title)}
  ${field('c-url','Link to the original, optional','type="url" maxlength="300" placeholder="https://www.tiktok.com/..."',c.url)}
  <label for="c-file">${c.id?'Replace the video, optional':'Video'}, MP4 or WebM up to 50 MB<input id="c-file" type="file" accept="video/mp4,video/webm" ${c.id?'':'required'}></label>
  <div class="acts"><button class="btn">${c.id?'Save changes':'Add clip'}</button>${c.id?'<button type="button" class="link" data-do="cancel">Cancel</button>':''}</div>${msg}</form>`;
// Opens the video in the browser: proves it plays, and gives the preview picture
const poster=f=>new Promise((y,n)=>{
  const x=document.createElement('video'),u=URL.createObjectURL(f),bad=()=>{clearTimeout(t);URL.revokeObjectURL(u);n(Error('This video does not play in the browser. Export it as MP4 (H.264) and try again.'))},t=setTimeout(bad,20000);
  x.muted=true;x.playsInline=true;x.preload='auto';x.onerror=bad;x.onloadeddata=()=>{x.onloadeddata=null;x.currentTime=Math.min(1,(x.duration||0)/2)};
  x.onseeked=()=>{if(!x.videoWidth)return bad();const c=document.createElement('canvas');c.width=480;c.height=Math.round(480*x.videoHeight/x.videoWidth);c.getContext('2d').drawImage(x,0,0,c.width,c.height);c.toBlob(b=>{if(!b)return bad();clearTimeout(t);URL.revokeObjectURL(u);y(b)},'image/jpeg',.82)};x.src=u});
const songsNow=()=>[...site.data.songs].sort((a,b)=>a.position-b.position);
// Any YouTube address becomes one clean form. A song inside a mix or playlist counts as that song
const tube=s=>{let u;try{u=new URL(/^https?:/.test(s)?s:'https://'+s)}catch{}const h=u?.hostname.replace(/^(www|m|music)\./,''),p=u?.pathname.split('/')||[],id=h==='youtu.be'?p[1]:h==='youtube.com'?u.searchParams.get('v')||(/^(shorts|live|embed)$/.test(p[1])?p[2]:''):'',l=h==='youtube.com'&&u.searchParams.get('list');
  if(/^[\w-]{11}$/.test(id||''))return 'https://www.youtube.com/watch?v='+id;if(l&&/^[\w-]+$/.test(l)&&!l.startsWith('RD'))return 'https://www.youtube.com/playlist?list='+l;throw Error('This is not a link to a YouTube song or playlist.')};
// "Artist - Title (Official Video)" from YouTube fills the empty boxes
const tubeName=async u=>{try{const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(u),{signal:AbortSignal.timeout(8000)});if(!r.ok)return{};const d=await r.json(),t=d.title.replace(/\s*[([][^)\]]*(official|video|audio|lyric|visuali[sz]er)[^)\]]*[)\]]/gi,'').trim()||d.title,i=t.indexOf(' - ');return i>0?{artist:t.slice(0,i),title:t.slice(i+3)}:{artist:d.author_name.replace(/ - Topic$|VEVO$/,''),title:t}}catch{return{}}};
const songForm=s=>`<form id="song"><h3>${s.id?'Edit '+esc(s.title):'Add a song'}</h3>
  ${field('s-link','YouTube link, opens on YouTube','type="url" maxlength="500" placeholder="https://www.youtube.com/watch?v=..."',site.yt(s.audio_path)?s.audio_path:'')}
  <div class="two">${field('s-title','Title, empty to take it from YouTube','maxlength="60"',s.title)}${field('s-artist','Artist, optional','maxlength="60"',s.artist)}</div>
  <label for="s-file">Or a song file you have the rights to, MP3, M4A or OGG up to 30 MB<input id="s-file" type="file" accept=".mp3,.m4a,.ogg,audio/mpeg,audio/mp4,audio/ogg"></label>
  <label for="s-cover">Cover, optional, JPG, PNG or WebP up to 5 MB<input id="s-cover" type="file" accept="image/jpeg,image/png,image/webp"></label>
  <div class="acts"><button class="btn">${s.id?'Save changes':'Add song'}</button>${s.id?'<button type="button" class="link" data-do="cancel">Cancel</button>':''}</div>${msg}</form>`;
// Opens the song in the browser: proves it plays, and gives its length
const songLength=f=>new Promise((y,n)=>{const a=new Audio(),u=URL.createObjectURL(f),end=g=>{clearTimeout(t);a.onerror=a.onloadedmetadata=null;URL.revokeObjectURL(u);g()},bad=()=>end(()=>n(Error('This song does not play in the browser. Export it as MP3 and try again.'))),t=setTimeout(bad,20000);
  a.preload='metadata';a.onerror=bad;a.onloadedmetadata=()=>end(()=>y(isFinite(a.duration)?Math.round(a.duration):0));a.src=u});
const PLACE={top:'the top of the page',clips:'Clips',songs:'Songs',play:'the live player',merch:'Merch',links:'Links'};
const DID={visit:d=>'came in'+(d&&d!=='Direct'?' from '+d:''),section:d=>'looked at '+d,clip:d=>'played the clip '+d,song:d=>'played the song '+d,game:d=>'finished '+d,merch:d=>'tried '+d,order:d=>'opened the order link for '+d,link:d=>'opened '+d,chat:()=>'opened the chat',logo:()=>'tapped the logo',login:()=>'signed in',joined:()=>'created an account'};
const TYPE={clip:'Clip',song:'Song',merch:'Merch',order:'Order link',link:'Link'};
const who=x=>`<b>${x.name?esc(x.name):'Visitor '+esc(x.tag).toUpperCase()}</b>`,num=n=>(+n).toLocaleString('en-US');
const clock=t=>{const d=new Date(t),now=new Date(),hm=d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});return d.toDateString()===now.toDateString()?hm:d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' '+hm};
const since=t=>{const m=Math.max(0,Math.floor((Date.now()-new Date(t))/6e4));return m<1?'just now':m<60?m+' min':Math.floor(m/60)+' h '+m%60+' min'};
const slot=(t,long)=>range===1?t.slice(11,16):new Date(t).toLocaleDateString('en-GB',long?{weekday:'short',day:'numeric',month:'short'}:{day:'numeric',month:'short'});
const rows=(l,f,none)=>l.length?`<ul class="rows">${l.map(f).join('')}</ul>`:`<p class="who">${none}</p>`;
const statsView=s=>{const S=s.series||[],top=Math.max(1,...S.map(x=>x.n)),people=n=>num(n)+(n===1?' visitor':' visitors');return `
  <section><div class="nowon"><strong>${num(s.online_total)}</strong><span>online now</span></div>${rows(s.online,x=>`<li><span>${who(x)}, ${esc(x.device.toLowerCase())}, on ${esc(PLACE[x.section]||'the site')}</span><span>${since(x.since)}</span></li>`,'Nobody is on the site right now.')}</section>
  <section><div class="tabs">${[[1,'Today'],[7,'7 days'],[30,'30 days']].map(([n,l])=>`<button class="tab" data-range="${n}" aria-pressed="${n===range}">${l}</button>`).join('')}</div>
    <div class="figs">${[['visitors','Visitors'],['visits','Visits'],['actions','Clicks and plays'],['accounts','New accounts']].map(([k,l])=>`<div><b>${num(s[k])}</b><span>${l}</span></div>`).join('')}</div></section>
  <section><h3>Visitors per ${range===1?'hour':'day'} <small>most: ${num(Math.max(0,...S.map(x=>x.n)))}</small></h3><div class="bars">${S.map(x=>`<button type="button" style="--h:${x.n?Math.max(2,x.n/top*100):0}%" aria-label="${slot(x.t,1)}: ${people(x.n)}"><span>${slot(x.t,1)}: ${people(x.n)}</span></button>`).join('')}</div>
    ${S.length?`<div class="axis"><span>${slot(S[0].t)}</span><span>${slot(S[S.length>>1].t)}</span><span>${slot(S.at(-1).t)}</span></div>`:''}<details ${tableOpen?'open':''}><summary>Show as a table</summary><table><tr><th>${range===1?'Hour':'Day'}</th><th>Visitors</th></tr>${S.filter(x=>x.n).map(x=>`<tr><td>${slot(x.t,1)}</td><td>${num(x.n)}</td></tr>`).join('')}</table></details></section>
  <div class="pair"><section><h3>Most used</h3>${rows(s.top,x=>`<li><span>${TYPE[x.kind]}: ${esc(x.detail)}</span><span>${num(x.n)}</span></li>`,'No clicks yet.')}</section>
  <section><h3>Where they come from</h3>${rows(s.sources,x=>`<li><span>${esc(x.name||'Direct')}</span><span>${num(x.n)}</span></li>`,'No visits yet.')}</section></div>
  <section><h3>Everything that happened <small>latest first</small></h3>${rows(s.feed,x=>`<li><span>${who(x)} ${esc((DID[x.kind]||(()=>x.kind))(x.detail))}</span><span>${clock(x.at)}</span></li>`,'Nothing yet.')}</section>
  <section><h3>Members <small>${num(s.members_total)} in total</small></h3>${rows(s.members,x=>`<li><span><b>${esc(x.name)}</b>, joined ${new Date(x.joined).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</span><span>${x.seen?'seen '+clock(x.seen):'not seen lately'}</span></li>`,live?'No accounts yet.':'Members show here once accounts are switched on.')}</section>`};
let tableOpen=false,asked=0;
const loadStats=async()=>{const n=++asked;try{const s=await api.stats(range);if(n!==asked||!$('stats'))return;const f=document.activeElement?.dataset?.range;$('stats').innerHTML=statsView(s);if(f)$('stats').querySelector(`[data-range="${f}"]`)?.focus({preventScroll:true})}
  catch(e){if(n===asked&&$('stats')&&!$('stats').querySelector('.figs'))$('stats').innerHTML=`<p class="bad">${/admin_stats|schema cache/.test(e.message||'')?'The statistics are not installed yet. Run setup.sql again in Supabase.':esc(e.message||'The statistics could not load.')}</p>`}};
setInterval(()=>{if(dlg.open&&!document.hidden&&user?.admin&&$('stats')&&!body.querySelector('.bars :focus'))loadStats()},15000);
body.addEventListener('toggle',e=>{if(e.target.closest('#stats'))tableOpen=e.target.open},true);
const loadAdmins=async()=>{try{const l=await api.admins();if(!$('admins'))return;$('admins').innerHTML=l.map(a=>`<li><span><b>${esc(a.username||'viewer')}</b><br>${esc(a.email)}</span>${a.owner?'<span>Owner</span>':`<button class="link" data-do="dropAdmin" data-id="${esc(a.id)}" aria-label="Remove ${esc(a.email)}">Remove</button>`}</li>`).join('')}
  catch(e){if($('admins'))$('admins').innerHTML=`<li class="bad">${esc(e.message||'The admins could not load.')}</li>`}};
// ----- Vote. A visitor who picks an answer signs in first, the answer waits in this tab for 15 minutes
let poll=null,pollFor,pollSaid='',voting=false;
const wish=()=>{try{const w=JSON.parse(sessionStorage.getItem('o1-vote'));return w&&Date.now()-w.at<9e5?w:null}catch{return null}},unwish=()=>{const w=wish();try{sessionStorage.removeItem('o1-vote')}catch{}return w};
const votes=n=>num(n)+(+n===1?' vote':' votes'),share=(n,all)=>all?Math.round(n/all*100):0;
const pollDraw=()=>{const q=poll,box=$('vote');if(!box)return;box.hidden=!q;if(!q)return;const at=document.activeElement?.dataset?.pick,rows=$('voteList');$('voteQ').textContent=q.question;
  // Rows stay in place when only the numbers change, so the bars can move
  if(rows.dataset.for!==q.id){rows.dataset.for=q.id;rows.innerHTML=q.options.map((t,i)=>`<button type="button" class="vote" data-pick="${i}"><i></i><span>${esc(t)}</span><small></small><b></b></button>`).join('')}
  [...rows.children].forEach((b,i)=>{const my=q.mine===i,s=q.counts?share(q.counts[i],q.total):0;b.disabled=!q.open;b.setAttribute('aria-pressed',my);b.style.setProperty('--w',s/100);b.children[2].textContent=my?'Your vote':'';b.children[3].textContent=q.counts?s+'%':''});
  if(at!==undefined&&document.activeElement===document.body)rows.children[at]?.focus({preventScroll:true});
  const note=pollSaid||(q.open?q.mine===null?user?'Choose an answer to see the result.':'Choose an answer. You need a free account to vote.':'Your vote is in. You can change it while the vote is open.':'This vote is closed.')+' '+votes(q.total)+'.';if($('voteNote').textContent!==note)$('voteNote').textContent=note};
const pollLoad=async()=>{const me=pollFor=user?.email;try{const q=await api.poll();if(voting||pollFor!==me)return;if(q?.id!==poll?.id)pollSaid='';poll=q;pollDraw()}catch{}};
const cast=async(id,n)=>{if(voting)return;voting=true;pollSaid='';try{poll=await api.vote(id,n)}catch(x){pollSaid=/closed|Choose|Sign in/.test(x.message||'')?x.message:'Your vote was not saved. Try again.'}
  voting=false;pollDraw();if(/closed/.test(pollSaid)){pollSaid='';pollLoad()}};
const pickVote=n=>{if(!poll?.open||voting||poll.mine===n)return;if(user&&!user.fill&&user.two!=='code')return cast(poll.id,n);
  try{sessionStorage.setItem('o1-vote',JSON.stringify({id:poll.id,n,at:Date.now()}))}catch{}asking=false;view='door';if(user||ready||!known){draw();open()}else{body.innerHTML='<p>One moment.</p>';open();start()}};
// The admin side
let pollRows=null;
const pollsView=()=>pollRows===null?'<p>Loading the votes.</p>':pollRows.map(q=>{const all=q.counts.reduce((s,n)=>s+n,0);return `<div class="ask ${q.open?'':'done'}"><div><b>${esc(q.question)}</b> <small>${clock(q.at)}, ${q.open?'open now':'closed'}, ${votes(all)}</small></div><p>${q.options.map((t,i)=>`${esc(t)}: <b>${share(q.counts[i],all)}%</b> (${num(q.counts[i])})`).join('<br>')}</p><div class="acts"><button class="link" data-do="openPoll" data-id="${esc(q.id)}">${q.open?'Close the vote':'Open again'}</button><button class="link" data-do="dropPoll" data-id="${esc(q.id)}">Delete</button></div></div>`}).join('')||'<p>No votes yet. Until you start one, the section is hidden on the site.</p>';
const loadPolls=async()=>{let bad='';try{pollRows=await api.polls()}catch(e){bad=/poll_list|schema cache/.test(e.message||'')?'Votes are not installed yet. Run votes.sql in Supabase.':e.message||'The votes could not load.'}if($('polls'))$('polls').innerHTML=bad?`<p class="bad">${esc(bad)}</p>`:pollsView()};
// ----- Collab requests: anyone sends one, only admins read them
const collabForm=()=>`<h2>Want to collab?</h2><form id="collabForm">${field('k-name','Your name or brand','autocomplete="name" required minlength="2" maxlength="60"',user?.username)}
  <label for="k-kind">You are a<select id="k-kind">${['Streamer','Creator','Brand','Other'].map(k=>`<option>${k}</option>`).join('')}</select></label>
  ${field('k-contact','Email or social account, to answer you','required minlength="3" maxlength="120" placeholder="name@example.com or @yourname on Instagram"',user?.email)}
  <label for="k-text">Your idea<textarea id="k-text" rows="5" required minlength="10" maxlength="1000"></textarea></label>
  <p class="who">Only the admins of this site can read this. It is deleted after 12 months. Under 16? Ask a parent before you send your contact. See the <a href="privacy.html" target="_blank" rel="noopener">privacy policy</a>.</p><button class="btn">Send request</button>${msg}</form>`;
// Copy, correction or deletion of data, for people without an account too
const dataForm=()=>`<h2>Your data</h2><p>${user&&!user.admin?'In your account you can download your data or delete everything right away. For anything else, write here.':'Have an account? Sign in to download your data or delete everything right away. No account? Write here.'}</p><form id="dataForm"><label for="d-kind">What do you want?<select id="d-kind">${['Delete my data','Send me a copy of my data','Correct my data','Another question about my data'].map(k=>`<option>${k}</option>`).join('')}</select></label>
  ${field('d-name','Your name','autocomplete="name" required minlength="2" maxlength="60"',user?.username)}${field('d-contact','Email or social account, to find your data and answer you','required minlength="3" maxlength="120"',user?.email)}
  <label for="d-text">Details, optional<textarea id="d-text" rows="3" maxlength="900"></textarea></label><p class="who">Only the admins of this site can read this. See the <a href="privacy.html" target="_blank" rel="noopener">privacy policy</a>.</p><button class="btn">Send request</button>${msg}</form>`;
const fresh=()=>(asks||[]).filter(x=>!x.done).length,askTab=()=>'Requests'+(fresh()?` (${fresh()})`:'');
const asksView=()=>asks===null?'<p>Loading the requests.</p>':[...asks].sort((a,b)=>a.done-b.done).map(x=>`<div class="ask ${x.done?'done':''}"><div><b>${esc(x.name)}</b> <small>${esc(x.kind)}, ${clock(x.at)}${x.done?', done':''}</small></div><p>${esc(x.message)}</p><div>Answer on: ${/^[^\s@<>"?&]+@[^\s@<>"?&]+\.[a-z]{2,}$/i.test(x.contact)?`<a href="mailto:${esc(x.contact)}">${esc(x.contact)}</a>`:`<b>${esc(x.contact)}</b>`}</div><div class="acts"><button class="link" data-do="doneAsk" data-id="${esc(x.id)}">${x.done?'Mark as new':'Mark as done'}</button><button class="link" data-do="dropAsk" data-id="${esc(x.id)}">Delete</button></div></div>`).join('')||'<p>No requests yet. They show here when someone uses the collab form or asks about their data.</p>';
const loadAsks=async()=>{let bad='';try{asks=await api.collabs()}catch(e){bad=/collabs|schema cache/.test(e.message||'')?'The collab requests are not installed yet. Run collabs.sql in Supabase.':e.message||'The requests could not load.'}
  const t=body.querySelector('[data-tab=collabs]');if(t)t.querySelector('span').textContent=askTab();if($('asks')){if(bad)$('asks').innerHTML=`<p class="bad">${esc(bad)}</p>`;else $('asks').innerHTML=asksView()}};
// ----- Feedback: opinions, ideas and problems. Anyone sends, only admins read
const ABOUTS={Opinion:'My opinion',Idea:'Something to add',Problem:'A problem'};
const star='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.500 7 .9-5.100 4.900 1.300 7L12 17.900 5.800 21.300l1.300-7L2 9.400l7-.9z"/></svg>';
const noteForm=()=>`<h2>What do you think?</h2><form id="noteForm"><label for="n-kind">This is about<select id="n-kind">${Object.entries(ABOUTS).map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label>
  <fieldset class="stars"><legend>Your rating of the site, optional</legend>${[1,2,3,4,5].map(n=>`<label><input type="radio" name="n-stars" value="${n}" aria-label="${n} of 5 stars">${star}</label>`).join('')}</fieldset>
  <label for="n-text">Your message<textarea id="n-text" rows="5" required minlength="3" maxlength="1000" placeholder="What you like, what is missing, what to add"></textarea></label>
  ${user?`<p class="who">Sent as ${esc(user.username)}. Only the admins of this site can read this. It is deleted after 12 months.</p>`:`${field('n-name','Your name, optional','autocomplete="nickname" maxlength="40"')}<p class="who">Only the admins of this site can read this. It is deleted after 12 months.</p>`}<button class="btn">Send</button>${msg}</form>`;
const noteTab=()=>{const n=(notes||[]).filter(x=>!x.done).length;return 'Feedback'+(n?` (${n})`:'')};
const notesView=()=>{if(notes===null)return '<p>Loading the feedback.</p>';if(!notes.length)return '<p>No feedback yet. It shows here when someone uses the form on the site.</p>';
  const rated=notes.filter(x=>x.stars),l=notes.filter(x=>!noteKind||x.kind===noteKind).sort((a,b)=>a.done-b.done);
  return `${rated.length?`<p><b>${(rated.reduce((s,x)=>s+x.stars,0)/rated.length).toFixed(1)} of 5 stars</b> <span class="who">from ${num(rated.length)} ${rated.length===1?'rating':'ratings'}</span></p>`:''}<div class="tabs">${[['','All'],['Opinion','Opinions'],['Idea','Ideas'],['Problem','Problems']].map(([k,t])=>`<button class="tab" data-kind="${k}" aria-pressed="${k===noteKind}">${t} ${num(k?notes.filter(x=>x.kind===k).length:notes.length)}</button>`).join('')}</div>`
  +(l.map(x=>`<div class="ask ${x.done?'done':''}"><div><b>${esc(x.name||'Visitor')}</b> <small>${x.user_id?'member, ':x.name?'visitor, ':''}${esc(x.kind.toLowerCase())}, ${clock(x.at)}${x.done?', done':''}</small></div>${x.stars?`<div role="img" aria-label="${x.stars} of 5 stars">${'★'.repeat(x.stars)+'☆'.repeat(5-x.stars)}</div>`:''}<p>${esc(x.message)}</p><div class="acts"><button class="link" data-do="doneNote" data-id="${esc(x.id)}">${x.done?'Mark as new':'Mark as done'}</button><button class="link" data-do="dropNote" data-id="${esc(x.id)}">Delete</button></div></div>`).join('')||'<p>Nothing of this kind yet.</p>')};
const loadNotes=async()=>{let bad='';try{notes=await api.notes()}catch(e){bad=/feedback|schema cache/.test(e.message||'')?'Feedback is not installed yet. Run feedback.sql in Supabase.':e.message||'The feedback could not load.'}
  const t=body.querySelector('[data-tab=feedback]');if(t)t.querySelector('span').textContent=noteTab();if($('notes'))$('notes').innerHTML=bad?`<p class="bad">${esc(bad)}</p>`:notesView()};
// ----- Members: names and emails, only for admins
const MAIL=/^[^\s@<>"?&]+@[^\s@<>"?&]+\.[a-z]{2,}$/i;
const peopleRows=()=>{const s=find.toLowerCase(),l=people.members.filter(x=>[x.name,x.email].some(t=>t.toLowerCase().includes(s)));
  return rows(l.slice(0,200),x=>`<li><span><b>${esc(x.name)}</b>${x.admin?' <small class="who">admin</small>':''}<br>${MAIL.test(x.email)?`<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>`:esc(x.email)}${x.confirmed?'':' <small class="who">not confirmed</small>'}</span><span class="right">joined ${clock(x.joined)}${x.seen?'<br>seen '+clock(x.seen):''}${user.admin&&x.id&&!x.admin?`<br><button class="link" data-do="dropMember" data-id="${esc(x.id)}" aria-label="Delete the account ${esc(x.email)}">Delete account</button>`:''}</span></li>`,find?'Nobody matches this search.':'No accounts yet.')+(l.length>200?`<p class="who">Showing 200 of ${num(l.length)}. Search to find the others.</p>`:'')};
const peopleView=()=>people===null?'<p>Loading the members.</p>':`<div class="list">${msg}${field('m-find','Search by name or email','type="search" autocomplete="off"',find)}<h3>Members <small class="who">${num(people.total)} in total</small></h3><div id="found">${peopleRows()}</div></div>`;
const loadPeople=async()=>{let bad='';try{people=await api.people()}catch(e){bad=/admin_members|schema cache/.test(e.message||'')?'The members page is not installed yet. Run members.sql in Supabase.':e.message||'The members could not load.'}
  const p=body.querySelector('.p-members');if(p&&document.activeElement?.id!=='m-find')p.innerHTML=bad?`<p class="bad">${esc(bad)}</p>`:peopleView()};
body.addEventListener('input',e=>{if(e.target.id==='f-year'){const a=new Date().getFullYear()-e.target.value-1;$('parent').hidden=!(a>=13&&a<16)}if(e.target.id==='m-find'){find=e.target.value.trim();$('found').innerHTML=peopleRows()}});
const panels={
  vote:()=>`<form id="pollForm"><h3>Start a vote</h3><p>It shows at the top of the site at once. If another vote is open, it closes.</p>${field('q-ask','Question','required minlength="3" maxlength="120" placeholder="What do we play tonight?"')}<label for="q-list">Answers, one per line, 2 to 6<textarea id="q-list" rows="5" required maxlength="400"></textarea></label><button class="btn">Start the vote</button>${msg}</form><div class="list"><h3>Votes</h3><div class="list" id="polls">${pollsView()}</div></div>`,
  members:()=>peopleView(),
  feedback:()=>`<div class="list">${msg}<div class="list" id="notes">${notesView()}</div></div>`,
  view:()=>`<div class="viewbar">${pick('Person',[['guest','Visitor'],['member','Member']],seeAs)}${pick('Screen',[['phone','Phone'],['computer','Computer']],screenAs)}<button class="link" data-do="again">Start again</button></div><div class="stage"><div><iframe id="userView" title="The site as other people see it" allow="autoplay; fullscreen"></iframe></div></div>`,
  collabs:()=>`<div class="list"><h3>Collab and data requests</h3>${msg}<div class="list" id="asks">${asksView()}</div></div>`,
  admins:()=>`<form id="admin"><h3>Add an admin</h3><p>An admin can add, change and delete merch, clips, songs and links, see the stats and the members with their email, and read feedback and collab requests. Only you can add or remove admins and delete accounts.</p>${field('a-mail','Email of their account on this site','type="email" autocomplete="off" required maxlength="254"')}<button class="btn">Add admin</button>${msg}</form><div class="list"><h3>Admins now</h3><ul class="rows" id="admins"><li>Loading the admins.</li></ul></div>`,
  stats:()=>'<div id="stats"><p>Loading the statistics.</p></div>',
  songs:()=>`${songForm(songEd||{})}<div class="list"><h3>Songs in order</h3>${songsNow().map((s,i)=>`<div class="line clipline">${site.songPic(s)?`<img src="${esc(site.songPic(s))}" alt="">`:'<span class="noimg">No cover</span>'}<div><b>${esc(s.title)}</b><br>${esc(s.artist)}${site.yt(s.audio_path)?`${s.artist?', ':''}YouTube`:''}</div><div class="acts">${i?`<button class="link" data-do="upSong" data-id="${esc(s.id)}">Move up</button>`:''}<button class="link" data-do="editSong" data-id="${esc(s.id)}">Edit</button><button class="link" data-do="dropSong" data-id="${esc(s.id)}">Delete</button></div></div>`).join('')||'<p>No songs yet. Until you add one, visitors see that songs are on the way.</p>'}</div>`,
  clips:()=>`${clipForm(clipEd||{})}<div class="list"><h3>Clips in order</h3>${sorted().map((c,i)=>`<div class="line clipline">${c.poster_path?`<img src="${esc(site.media(c.poster_path))}" alt="">`:'<span class="noimg">No picture</span>'}<b>${esc(c.title)}</b><div class="acts">${i?`<button class="link" data-do="upClip" data-id="${esc(c.id)}">Move up</button>`:''}<button class="link" data-do="editClip" data-id="${esc(c.id)}">Edit</button><button class="link" data-do="dropClip" data-id="${esc(c.id)}">Delete</button></div></div>`).join('')||'<p>No clips. The section is hidden until you add one.</p>'}</div>`,
  products:()=>`${productForm(editing||{status:'soon'})}<div class="list"><h3>On the site now</h3>${site.data.products.map(p=>`<div class="line">${p.image_path?`<img src="${esc(site.image(p))}" alt="">`:'<span class="noimg">No photo</span>'}<div><b>${esc(p.name)}</b><br>${esc(site.price(p))} ${STATUS[p.status]}${p.sizes?'<br><span class="who">'+esc(p.sizes)+'</span>':''}${colorsOf(p).length?'<br><span class="who">'+colorsOf(p).map(([n])=>esc(n)).join(', ')+'</span>':''}${p.sold_out?'<br><span class="who">Sold out: '+cut(p.sold_out).map(x=>esc(x.replace(/^\w+:/,''))).join(', ')+'</span>':''}</div><button class="link" data-do="edit" data-id="${esc(p.id)}">Edit</button><button class="link" data-do="drop" data-id="${esc(p.id)}">Delete</button></div>`).join('')||'<p>No merch yet. Until you add a piece, visitors see the design ideas.</p>'}</div>`,
  links:()=>`<form id="links-form"><h3>Channel links</h3>${site.data.links.map(l=>`<div class="two">${field('l-'+l.key,NAMES[l.key]+' link','type="url" required maxlength="300"',l.url)}${field('h-'+l.key,'Text shown','required maxlength="40"',l.handle)}</div>`).join('')}<button class="btn">Save links</button>${msg}</form>`,
  profile:()=>twoNew?twoView():twoView()+`<form id="rename"><h3>Your name</h3>${field('r-name','Username','required minlength="2" maxlength="24"',user.username)}<button class="btn">Save name</button>${msg}</form><form id="newPass"><h3>Change password</h3>${pw('n-pass','New password, 10 characters or more','new-password')}<button class="btn">Save password</button></form>${user.admin?'':`<div class="list"><h3>Your data</h3><p>Download everything the site keeps about you, or delete your account with your feedback and statistics. Deleting cannot be undone.</p><div class="acts"><button class="link" data-do="myData">Download my data</button><button class="link" data-do="leave">Delete my account</button></div></div>`}`
};
const ICON={vote:'M4 12l5 5L20 6M4 21h16',members:'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-5 3-7 7-7s7 2 7 7M16 3.500a4 4 0 010 7.500M18 14.500c2.500.8 4 2.800 4 6.500',feedback:'M3 4h18v13H11l-5 4v-4H3zM8 9h8M8 12.500h5',view:'M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',stats:'M4 20V11M10 20V4M16 20v-7M21 20H2',collabs:'M3 5h18v14H3zM3 6l9 7 9-7',products:'M8 3L3 6l2 5 2-1v11h10V10l2 1 2-5-5-3q-4 4-8 0z',clips:'M3 4h18v16H3zM10 8.500l6 3.500-6 3.500z',songs:'M9 18V5l11-2v13M9 18a3 3 0 11-3-3 3 3 0 013 3zM20 16a3 3 0 11-3-3 3 3 0 013 3z',links:'M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1',admins:'M12 2l8 3v6c0 6-4 9-8 11-4-2-8-5-8-11V5zM9 12l2 2 4-4',profile:'M12 12a4.500 4.500 0 100-9 4.500 4.500 0 000 9zM4 21c0-5 4-7 8-7s8 2 8 7'};
const ABOUT={vote:['Votes','Ask the viewers. Everyone sees the question, only members can answer. You see totals, never who chose what.'],members:['Members','Name and email of everyone with an account. Only admins see this, so keep it private.'],feedback:['Feedback','What users think, what is wrong and what they want added. Only admins see it.'],view:['User view','The site as other people see it. Your own account is left out, and nothing you do in it is sent or saved.'],stats:['Overview','Who is on the site and what they do. It updates by itself.'],collabs:['Requests','Collab ideas, and people asking about their data. Answer a data request within 30 days. Only admins see them.'],products:['Merch','Every piece here shows on the site as soon as you save it.'],clips:['Clips','Visitors see them in this order.'],songs:['Songs','Visitors see them in this order.'],links:['Links','Used everywhere on the site, also for live status and chat.'],admins:['Admins','Who can open this admin site.'],profile:['Your account','Your name and password.']};
const tabs=()=>({stats:'Overview',view:'User view',members:'Members',vote:'Votes',feedback:noteTab(),collabs:askTab(),products:'Merch',clips:'Clips',songs:'Songs',links:'Links',...(user.owner?{admins:'Admins'}:{}),profile:'Your account'});
const load=()=>{if(tab==='members')loadPeople();if(tab==='vote')loadPolls();if(tab==='view')showView();if(tab==='stats')loadStats();if(tab==='admins')loadAdmins();if(asks===null||tab==='collabs')loadAsks();if(notes===null||tab==='feedback')loadNotes()};
let seeAs='guest',screenAs=innerWidth<861?'phone':'computer';
const SCREEN={phone:[390,780],computer:[1280,800]};
// The frame keeps the real size of the screen it stands for and is scaled down to fit
const fitView=()=>{const f=$('userView');if(!f)return;const [w,h]=SCREEN[screenAs],k=Math.min(1,f.parentNode.parentNode.clientWidth/w);Object.assign(f.style,{width:w+'px',height:h+'px',transform:`scale(${k})`});Object.assign(f.parentNode.style,{width:w*k+'px',height:h*k+'px'})};
const showView=()=>{$('userView').contentWindow.location.replace(new URL('./?view='+seeAs,location.href));fitView()};
addEventListener('resize',fitView);
const pick=(name,l,now)=>`<div class="tabs" role="group" aria-label="${name}">${l.map(([k,t])=>`<button class="tab" data-${name==='Screen'?'screen':'see'}="${k}" aria-pressed="${k===now}">${t}</button>`).join('')}</div>`;
const brand='<a class="mark" href="./">ONLY<i>1</i>ITS</a>';
// The admin site: sign-in first, then a menu and one section at a time
const drawPage=()=>{
  dlg.classList.toggle('gate',!user?.admin);
  if(!user){if(view==='up')view='in';body.innerHTML=brand+demoNote+(view==='lost'?guest.lost():`<h2>Admin sign-in</h2><form id="signIn">${mail()}${pw('f-pass','Password','current-password')}<button class="btn">Sign in</button>${msg}</form><p><button class="link" data-view="lost">Forgot password</button> <a class="link" href="./">Back to the site</a></p>`);return}
  if(!user.admin){body.innerHTML=brand+`<h2>This account is not an admin</h2><p>You are signed in as ${esc(user.email)}. The owner of the site can make this account an admin.</p><div class="acts"><a class="btn" href="./">Go to the site</a><button class="link" data-do="out">Sign out</button></div>${msg}`;return}
  if(user.two==='code'){dlg.classList.add('gate');body.innerHTML=brand+codeForm();$('t-code').focus();return}
  const t=tabs(),nav=body.querySelector('nav')?.scrollLeft||0;if(!t[tab])tab='stats';
  body.innerHTML=`<aside><a class="mark" href="./">ONLY<i>1</i>ITS<small>Admin</small></a><nav aria-label="Admin sections">${Object.entries(t).map(([k,v])=>`<button data-tab="${k}" aria-pressed="${k===tab}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg><span>${v}</span></button>`).join('')}</nav><div class="me"><span><b>${esc(user.username)}</b><br>${esc(user.email)}<br></span><button class="link" data-do="out">Sign out</button></div></aside>
  <div class="work"><div class="top">${live?'':'<div class="note"><b>Demo mode.</b> Changes disappear when you reload.</div>'}${live&&user.two==='off'&&tab!=='profile'?'<div class="note"><b>Protect this account.</b> Only a password guards the members and the site. <button class="link" data-tab="profile">Set up the phone code</button></div>':''}<div><h1>${ABOUT[tab][0]}</h1><p>${ABOUT[tab][1]}</p></div><a class="btn alt" href="./" target="only1its-site">View the site</a></div><div class="panel p-${tab}">${panels[tab]()}</div></div>`;
  const n=body.querySelector('nav'),b=n.querySelector('[aria-pressed=true]');n.scrollLeft=nav;if(b.offsetLeft<n.scrollLeft||b.offsetLeft+b.offsetWidth>n.scrollLeft+n.clientWidth)n.scrollLeft=b.offsetLeft-20;load()};
const known=!peek&&kept();
// Has this browser been signed in before? Decides which form shows first
const been=()=>{try{return !!localStorage.getItem('o1-member')}catch{}};
const draw=()=>{
  if(page)return drawPage();
  $('accBtn').setAttribute('aria-label',user?.admin?'Open the admin site':user?'Account: '+user.username:'Sign in or create an account');$('accBtn').classList.toggle('in',!!user);
  if(pollFor!==user?.email)pollLoad();
  if(asking)return;
  if(!user){body.innerHTML=door(demoNote+guest[view](),view==='door');if(view==='door')loadWays();return}
  if(user.fill){body.innerHTML=door(fillForm());return}
  if(recovering&&user.two==='code'){body.innerHTML=codeForm();return}
  if(recovering){body.innerHTML=`<h2>Choose a new password</h2><form id="newPass">${pw('n-pass','New password, 10 characters or more','new-password')}<button class="btn">Save password</button>${msg}</form>`;return}
  if(user.admin){body.innerHTML=`<h2>Hi ${esc(user.username)}</h2><p>You are an admin. Merch, clips, songs, links and statistics are on the admin site.</p><div class="acts"><button class="btn" data-do="admin">Open the admin site</button><button class="link" data-do="out">Sign out</button></div>${msg}`;return}
  body.innerHTML=`${demoNote}<h2>Hi ${esc(user.username)}</h2><p class="who">${esc(user.email)} <button class="link" data-do="out">Sign out</button></p><div class="panel">${panels.profile()}</div>`;
};
const say=(t,bad)=>{let m=$('msg');if(m){m.textContent=t;m.className=bad?'bad':'good'}};
const open=()=>{if(!dlg.open){dlg.showModal();dlg.focus()}}; // not on the Close button, which would look pressed
const v=i=>$(i).value.trim();
const https=s=>{let u;try{u=new URL(s)}catch{}if(u?.protocol!=='https:'||/[\s"<>]/.test(s))throw Error('Links must start with https://');return s};

// Checks username, age and terms. Gives back what is kept: the terms version and the age group, never the year
const grown=()=>{if(v('f-user').length<2)throw Error('Choose a username of at least 2 characters.');const y=+v('f-year'),young=()=>Object.assign(Error('You need to be at least 13 to have an account. Everything else on the site is open to you.'),{young:true});let no;try{no=sessionStorage.getItem('o1-young')}catch{}if(no)throw young();
  const age=new Date().getFullYear()-y-1;if(!(y>=1900&&age>=-1))throw Error('Check your year of birth.');if(age<13){try{sessionStorage.setItem('o1-young','1')}catch{}throw young()}
  if(age<16&&!$('f-parent').checked){$('parent').hidden=false;$('f-parent').focus();throw Error('You need the agreement of your parent or guardian.')}if(!$('f-terms').checked)throw Error('Accept the terms to create an account.');
  return {terms:TERMS,age:age<16?'13 to 15, parent agreed':'16 or older'}};
let memTries={};const tries={get(){try{return JSON.parse(localStorage.getItem('o1-tries'))||{}}catch{return memTries}},set(t){memTries=t;try{t.at?localStorage.setItem('o1-tries',JSON.stringify(t)):localStorage.removeItem('o1-tries')}catch{}}};
const restLeft=()=>Math.max(0,Math.min(3600,Math.ceil(((+tries.get().until||0)-Date.now())/1000)||0));
const guarded=async work=>{if(restLeft())throw Error(REST);try{await work()}catch(x){
  if(!/invalid_credentials|mfa_verification_failed/.test(x.code)&&!/invalid (login credentials|totp)/i.test(x.message))throw x;
  const old=tries.get(),keep=Date.now()-(old.at||0)<864e5,t={n:(keep&&old.n||0)+1,level:keep&&old.level||0,at:Date.now()},code=/totp|mfa/i.test(x.code+x.message);
  if(t.n>=3){t.n=0;t.level++;t.until=Date.now()+Math.min(3600,30*2**(t.level-1))*1000}tries.set(t);
  throw Error(t.until?REST:(code?'Wrong code. ':'Wrong email or password. ')+(3-t.n===1?'1 try':3-t.n+' tries')+' left before a break.')}};
const REST='Too many wrong tries. Take a break. It gets longer each time.';
// The button counts down while the break lasts, also after the page was opened again
let resting=false;const rest=()=>{const b=body.querySelector('#signIn .btn,#code .btn'),s=restLeft();if(!b){resting=false;return}if(s){resting=true;b.dataset.label??=b.textContent;b.disabled=true;b.textContent='Wait '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if($('msg').textContent!==REST)say(REST,true)}else if(resting&&b.dataset.label){resting=false;b.disabled=false;b.textContent=b.dataset.label;say('You can try again now.')}};
setInterval(rest,250);
const submit={
  async signIn(){await guarded(()=>api.signIn(v('f-email'),$('f-pass').value));if(!page)keepWay('email');await enter(true);if(user?.two!=='code')tries.set({});if(!page&&user&&!user.admin)dlg.close();record('login')},
  async signUp(){const agreed=grown();
    const now=await api.signUp(v('f-email'),$('f-pass').value,v('f-user'),agreed);keepWay('email');if(now){await enter();if(user)dlg.close()}else{body.innerHTML=door('<h2>Check your email</h2><p>Open the link we sent you to finish creating your account. If you do not see it, look in spam.</p><p><button type="button" class="btn" data-view="in">Back to sign in</button></p>')}},
  async finish(){let agreed;try{agreed=grown()}catch(x){if(x.young){await api.leave();user=null;view='door';draw()}throw x}
    await api.finish(v('f-user'),agreed);user=await api.me();draw();const w=unwish();dlg.close();record('login');if(w)cast(w.id,w.n)},
  async code(){await guarded(()=>api.code(v('t-code').replace(/\s/g,'')));tries.set({});await enter()},
  async twoAdd(){await api.code(v('t-code').replace(/\s/g,''),twoNew.id);twoNew=null;user=await api.me();draw();say('The phone code is on. Other devices have to sign in again.')},
  async lost(){const mail=v('f-email'),has=await api.exists(mail);if(has===false)throw Error('This account does not exist. Check the email'+(page?'.':', or create an account.'));
    await api.reset(mail);say(!live&&!peek?'Demo: no email was sent.':has?'Account found. You will get an email with a reset link soon. Check your spam folder too.':'If this email has an account, a reset link is on its way.')},
  async rename(){const n=v('r-name');if(n.length<2)throw Error('Use at least 2 characters.');await api.rename(n);user.username=n;draw();say('Name saved.')},
  async newPass(){await api.password($('n-pass').value);const r=recovering;recovering=false;draw();if(r)history.replaceState(null,'',here());say(live||peek?'Password saved.':'Demo: password not changed.')},
  async product(){
    const f=$('p-img').files[0],buy=v('p-buy');if(!v('p-name'))throw Error('Give the piece a name.');
    if(f&&!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error('Use a JPG, PNG or WebP photo.');if(f&&f.size>5242880)throw Error('This photo is over 5 MB. Use a smaller one.');
    addColor();drawGone();const sizes=formSizes().join(', '),colors=ticked('p-color'),gone=ticked('p-gone');
    if(sizes.length>60)throw Error('Too many sizes. Keep the list shorter.');if(colors.length>10)throw Error('Choose 10 colors at most.');
    const row={name:v('p-name'),description:v('p-desc'),price:v('p-price')===''?null:+v('p-price'),sizes,status:$('p-status').value,buy_url:buy?https(buy):null},was=!!editing;
    if(colors.length||site.data.products.some(p=>'colors' in p))row.colors=colors.join(',');if(gone.length||site.data.products.some(p=>'sold_out' in p))row.sold_out=gone.join(',');
    if(row.status==='available'&&row.price===null)throw Error('Give the price. People must see it before they order.');
    try{await api.saveProduct(editing?.id,row,f,editing?.image_path)}catch(x){throw /'(colors|sold_out)' column|column .*(colors|sold_out)/.test(x.message)?Error('Colors are not installed yet. Run colors.sql in Supabase.'):x}editing=null;await api.refresh();draw();say(was?'Changes saved.':'Added. It is on the site now.')},
  async clip(){
    const f=$('c-file').files[0],url=v('c-url'),old=clipEd;if(!v('c-title'))throw Error('Give the clip a title.');if(!old&&!f)throw Error('Choose a video.');
    if(f&&!['video/mp4','video/webm'].includes(f.type))throw Error('Use an MP4 or WebM video.');if(f&&f.size>52428800)throw Error('This video is over 50 MB. Make it shorter or compress it.');
    const row={title:v('c-title'),url:url?https(url):null};if(!old)row.position=Math.max(0,...site.data.clips.map(c=>c.position))+1;
    let pic;if(f){say('Reading the video.');pic=await poster(f);say('Uploading. Keep this page open.')}
    await api.saveClip(old?.id,row,f,pic,old);clipEd=null;await api.refresh();draw();say(old?'Changes saved.':'Clip added. It is on the site now.')},
  async song(){
    const f=$('s-file').files[0],pic=$('s-cover').files[0],old=songEd,was=old&&site.yt(old.audio_path)?old.audio_path:'',link=v('s-link')?tube(v('s-link')):'';
    if(f&&link&&link!==was)throw Error('Use a YouTube link or a file, not both.');if(!f&&!link&&(!old||was))throw Error('Paste a YouTube link or choose a song file.');
    if(f&&!/^audio/.test(f.type)||f&&!SONG[f.type])throw Error('Use an MP3, M4A or OGG file.');if(f&&f.size>31457280)throw Error('This song is over 30 MB. Export it as MP3.');
    if(pic&&!['image/jpeg','image/png','image/webp'].includes(pic.type))throw Error('Use a JPG, PNG or WebP cover.');if(pic&&pic.size>5242880)throw Error('This cover is over 5 MB. Use a smaller one.');
    const row={title:v('s-title'),artist:v('s-artist')};if(link&&!f&&!row.title){say('Asking YouTube for the title.');const y=await tubeName(link);row.title=(y.title||'').slice(0,60);row.artist||=(y.artist||'').slice(0,60)}
    if(!row.title){$('s-title').focus();throw Error('Give the song a title.')}if(link&&!f&&link!==was){row.audio_path=link;row.duration=0}if(!old)row.position=Math.max(0,...site.data.songs.map(s=>s.position))+1;
    if(f){say('Reading the song.');row.duration=await songLength(f)}if(f||pic)say('Uploading. Keep this page open.');
    await api.saveSong(old?.id,row,f,pic,old);songEd=null;await api.refresh();draw();say(old?'Changes saved.':'Song added. It is on the site now.')},
  async pollForm(){const l=v('q-list').split('\n').map(x=>x.trim()).filter(Boolean),q=v('q-ask');if(q.length<3)throw Error('Write a question.');if(l.length<2||l.length>6)throw Error('Give 2 to 6 answers, one per line.');if(l.some(x=>x.length>60))throw Error('Keep every answer under 60 characters.');if(new Set(l.map(x=>x.toLowerCase())).size<l.length)throw Error('Two answers are the same.');
    await api.addPoll(q,l);pollRows=null;draw();say('The vote is on the site.')},
  async noteForm(){
    const r={what:$('n-kind').value,body:v('n-text'),rating:+body.querySelector('[name=n-stars]:checked')?.value||null,who:$('n-name')?v('n-name'):''};if(r.body.length<3)throw Error('Write your message.');
    await api.sendNote(r);body.innerHTML='<h2>Thank you</h2><p>Your message is with the admins of the site.</p><p><button type="button" class="btn" data-do="skip">Back to the site</button></p>';notes=null},
  async collabForm(){
    const r={who:v('k-name'),what:$('k-kind').value,reach:v('k-contact'),body:v('k-text')};if(r.who.length<2)throw Error('Write your name.');if(r.reach.length<3)throw Error('Write an email or a social account.');if(r.body.length<10)throw Error('Say a bit more about your idea.');
    await api.sendCollab(r);body.innerHTML='<h2>Request sent</h2><p>Thanks. If it fits, the answer comes on the contact you gave.</p><p><button type="button" class="btn" data-do="skip">Back to the site</button></p>';asks=null},
  async dataForm(){
    const r={who:v('d-name'),what:'Data request',reach:v('d-contact'),body:$('d-kind').value+'. '+v('d-text')};if(r.who.length<2)throw Error('Write your name.');if(r.reach.length<3)throw Error('Write an email or a social account.');
    await api.sendCollab(r);body.innerHTML='<h2>Request sent</h2><p>The answer comes on the contact you gave, within 30 days.</p><p><button type="button" class="btn" data-do="skip">Back to the site</button></p>';asks=null},
  async admin(){const m=v('a-mail');await api.addAdmin(m);$('a-mail').value='';await loadAdmins();say(m+' is an admin now. When they sign in on the site, the admin site opens.')},
  async 'links-form'(){
    const rows=site.data.links.map(l=>({key:l.key,url:https(v('l-'+l.key)),handle:v('h-'+l.key)}));if(rows.some(r=>!r.handle))throw Error('Fill in the text shown for every link.');
    for(const r of rows){const o=site.data.links.find(l=>l.key===r.key);if(o.url!==r.url||o.handle!==r.handle)await api.saveLink(r.key,r.url,r.handle)}
    await api.refresh();draw();say('Links saved. They are live on the site.')}
};
const enter=async fresh=>{user=await api.me();const w=user&&!page&&!user.fill?unwish():null;if(user&&!page)try{const w=sessionStorage.getItem('o1-way');if(w){sessionStorage.removeItem('o1-way');keepWay(w);fresh=true}}catch{}if(!page&&fresh&&user?.admin&&!recovering&&live)return toAdmin();if(page&&user?.admin){await site.refresh();tab=location.hash.slice(1)}editing=clipEd=songEd=null;if(user&&!peek)try{localStorage.setItem('o1-member','1')}catch{}draw();if(!page&&user?.fill&&!asking)open();if(w&&user?.two!=='code'){$('vote').scrollIntoView({block:'center'});cast(w.id,w.n)}};
body.addEventListener('change',e=>{if(/^p-(size|color)$/.test(e.target.name)||e.target.id==='p-sizes')drawGone()});
body.addEventListener('click',e=>{if(e.target.closest('#p-cadd')&&!addColor()){say('Write the name of the color first.',true);$('p-cname').focus()}});
body.addEventListener('submit',async e=>{e.preventDefault();hide();const b=e.target.querySelector('.btn');if(b.disabled)return;b.disabled=true;say('One moment.');try{try{await (ready??=api.boot())}catch(x){ready=null;throw x}await submit[e.target.id]()}catch(x){say(x.message||'Something went wrong. Try again.',true)}finally{b.disabled=false;rest()}});
body.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;const {view:w,tab:t,do:d,id,range:days,see,screen:size,kind}=b.dataset;
  if(kind!==undefined){noteKind=kind;$('notes').innerHTML=notesView();body.querySelector(`[data-kind="${kind}"]`)?.focus();return}
  if(see||size){b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));if(see){seeAs=see;showView()}else{screenAs=size;fitView()}return}
  if(d==='again'){showView();return}
  if(days){range=+days;$('stats').querySelectorAll('[data-range]').forEach(x=>x.setAttribute('aria-pressed',x===b));loadStats();return}
  if(w){view=w;draw()}else if(t){tab=t;twoNew=null;editing=clipEd=songEd=null;history.pushState(null,'','#'+t);draw();body.querySelector(`[data-tab=${t}]`).focus({preventScroll:true});scrollTo(0,0)}
  else if(d==='admin')toAdmin();
  else if(d==='retry')start();
  else if(d==='demoAdmin'){if(!page)return toAdmin();mem={email:'admin@example.com',username:'Demo admin',admin:true,owner:true};enter()}
  else if(d==='way'){const w=b.dataset.way;if(w==='email'){view=been()?'in':'up';draw();$(view==='in'?'f-email':'f-user').focus();return}
    body.querySelectorAll('.way').forEach(x=>x.disabled=true);say('One moment.');try{sessionStorage.setItem('o1-way',w)}catch{}
    try{try{await (ready??=api.boot())}catch(x){ready=null;throw x}await api.oauth(w);if(!live){await enter();if(user)dlg.close()}else if(!user)draw()}catch(x){draw();say(x.message,true)}}
  else if(d==='undo'){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete this account?';return}
    b.disabled=true;try{await api.leave();user=null;view='door';draw();say('The account is deleted.')}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='skip')dlg.close();
  else if(d==='twoOn'){b.disabled=true;try{twoNew=await api.twoStart();draw();$('t-code').focus()}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='twoCancel'){twoNew=null;draw()}
  else if(d==='twoOff'){
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Turn off and use only the password?';return}
    b.disabled=true;try{await api.twoOff();user=await api.me();draw();say('The phone code is off.')}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='cancel'){editing=clipEd=songEd=null;draw()}
  else if(d==='editClip'){clipEd=site.data.clips.find(c=>c.id===id);draw();$('c-title').focus()}
  else if(d==='upClip'){const l=sorted(),i=l.findIndex(c=>c.id===id);[l[i-1],l[i]]=[l[i],l[i-1]];body.querySelectorAll('[data-do=upClip]').forEach(x=>x.disabled=true);try{await api.orderClips(l);await api.refresh();draw();say('Order saved.')}catch(x){draw();say(x.message,true)}}
  else if(d==='dropClip'){
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete for good?';return}
    b.disabled=true;try{await api.dropClip(site.data.clips.find(c=>c.id===id));if(clipEd?.id===id)clipEd=null;await api.refresh();draw();say('Clip deleted.')}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='editSong'){songEd=site.data.songs.find(s=>s.id===id);draw();$('s-title').focus()}
  else if(d==='upSong'){const l=songsNow(),i=l.findIndex(s=>s.id===id);[l[i-1],l[i]]=[l[i],l[i-1]];body.querySelectorAll('[data-do=upSong]').forEach(x=>x.disabled=true);try{await api.orderSongs(l);await api.refresh();draw();say('Order saved.')}catch(x){draw();say(x.message,true)}}
  else if(d==='dropSong'){
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete for good?';return}
    b.disabled=true;try{await api.dropSong(site.data.songs.find(s=>s.id===id));if(songEd?.id===id)songEd=null;await api.refresh();draw();say('Song deleted.')}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='edit'){editing=site.data.products.find(p=>p.id===id);draw();$('p-name').focus()}
  else if(d==='drop'){ // second press confirms
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete for good?';return}
    b.disabled=true;try{await api.drop(site.data.products.find(p=>p.id===id));if(editing?.id===id)editing=null;await api.refresh();draw();say('Deleted.')}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='dropAdmin'){
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Remove this admin?';return}
    b.disabled=true;try{await api.dropAdmin(id);await loadAdmins();say('Admin removed.')}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='dropMember'){
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete for good?';b.removeAttribute('aria-label');return}
    const x=people.members.find(m=>m.id===id);b.disabled=true;try{await api.dropMember(id);people.members=people.members.filter(m=>m.id!==id);people.total--;const p=body.querySelector('.p-members');if(p)p.innerHTML=peopleView();say('The account '+x.email+' is deleted.')}catch(e){b.disabled=false;say(/member_delete|schema cache/.test(e.message||'')?'Deleting is not installed yet. Run delete-account.sql in Supabase.':e.message,true)}}
  else if(d==='myData'){b.disabled=true;try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(await api.myData(),null,2)],{type:'application/json'}));a.download='only1its-my-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);say('Your data is in your downloads.')}catch(x){say(x.message,true)}finally{b.disabled=false}}
  else if(d==='leave'){
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete my account for good?';return}
    b.disabled=true;try{await api.leave();user=null;view='door';try{localStorage.removeItem('o1-member');localStorage.removeItem('o1-last')}catch{}draw();body.innerHTML='<h2>Your account is deleted</h2><p>Your feedback and statistics went with it.</p><p><button type="button" class="btn" data-do="skip">Back to the site</button></p>'}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='doneAsk'){b.disabled=true;try{await api.doneCollab(id,!asks.find(x=>x.id===id).done);await loadAsks()}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='dropAsk'){
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete for good?';return}
    b.disabled=true;try{await api.dropCollab(id);await loadAsks();say('Request deleted.')}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='openPoll'){b.disabled=true;try{await api.openPoll(id,!pollRows.find(x=>x.id===id).open);await loadPolls()}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='dropPoll'){
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete for good?';return}
    b.disabled=true;try{await api.dropPoll(id);await loadPolls();say('Vote deleted.')}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='doneNote'){b.disabled=true;try{await api.doneNote(id,!notes.find(x=>x.id===id).done);await loadNotes()}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='dropNote'){
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete for good?';return}
    b.disabled=true;try{await api.dropNote(id);await loadNotes();say('Feedback deleted.')}catch(x){b.disabled=false;say(x.message,true)}}
  else if(d==='out'){try{await api.signOut();user=asks=notes=people=pollRows=twoNew=null;find='';view=page?'in':'door';draw()}catch(x){say(x.message,true)}}
});
// The eye shows the password only while it is held down, by finger, mouse or keyboard
const hide=()=>body.querySelectorAll('.pass').forEach(p=>{p.querySelector('input').type='password';p.classList.remove('seen')}),show=b=>{b.parentNode.querySelector('input').type='text';b.parentNode.classList.add('seen')},eye=e=>e.target.closest('.eye');
body.addEventListener('pointerdown',e=>{const b=eye(e);if(b&&e.button===0){try{b.setPointerCapture(e.pointerId)}catch{}show(b)}});
body.addEventListener('mousedown',e=>{if(eye(e))e.preventDefault()});body.addEventListener('contextmenu',e=>{if(eye(e))e.preventDefault()});
body.addEventListener('keydown',e=>{const b=eye(e);if(b&&(e.key===' '||e.key==='Enter')){e.preventDefault();show(b)}});body.addEventListener('focusout',e=>{if(eye(e))hide()});
for(const t of ['pointerup','pointercancel','keyup','blur'])addEventListener(t,hide);dlg.addEventListener('close',hide);
let ready;const start=()=>ready??=api.boot().then(enter).catch(e=>{ready=null;dlg.classList.toggle('gate',page);body.innerHTML='<h2>'+(page?'The admin site could not open':'Accounts')+'</h2><p></p><button class="btn" data-do="retry">Try again</button>';body.querySelector('p').textContent=e.message});
if(page){start();addEventListener('popstate',()=>{if(user?.admin){twoNew=null;tab=location.hash.slice(1);editing=clipEd=songEd=null;draw()}})}else{
$('accX').onclick=()=>dlg.close();
// A click outside the frame closes the window. Not while a message is being written
let downOut=false;const out=e=>{if(!dlg.open||asking||recovering||e.target!==dlg)return false;const r=dlg.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};
dlg.addEventListener('pointerdown',e=>{downOut=out(e)});dlg.addEventListener('click',e=>{if(downOut&&out(e))dlg.close();downOut=false});
// What ai.js may use: ask in the member's name, and open the account window. It never gets the member's key itself
window.o1Me={window:()=>$('accBtn').click(),async ask(b){if(peek)return{error:'off'};await ident;if(!user)return{error:'join'};
  const {data:{session:s}}=await sb.auth.getSession();if(!s)return{error:'join'};
  const r=await fetch(cfg.url+'/functions/v1/assistant',{method:'POST',headers:{Authorization:'Bearer '+s.access_token,apikey:cfg.key,'Content-Type':'application/json'},body:JSON.stringify(b)});return r.status===404?{error:'setup'}:r.json()}};
$('accBtn').onclick=()=>{doneAsking();const go=()=>{if(user?.admin&&!recovering){toAdmin();return true}};if(go())return;if(!ready)body.innerHTML='<p>One moment.</p>';open();start().then(go)};
$('noteBtn').onclick=()=>{asking=true;body.innerHTML=noteForm();open()};
$('collabBtn').onclick=()=>{asking=true;body.innerHTML=collabForm();open()};
const openData=()=>{asking=true;body.innerHTML=dataForm();open()};$('dataBtn').onclick=openData;
const doneAsking=()=>{if(asking){asking=false;if(ready)draw()}};dlg.addEventListener('close',()=>{if(!dlg.open){doneAsking();if((!user||user.fill)&&unwish()&&!user)draw()}});
// Returning members and email links load straight away
const ident=peek==='member'||live&&(known||/access_token|error_description/.test(location.hash))?start():Promise.resolve();
// Counting starts once we know if this is a member
ident.then(()=>record('visit'));
// A member whose connection drops is still a member: try again quietly, no sign-in window
const again=n=>{if(user||ready)return;ready=api.boot().then(()=>enter()).catch(()=>{ready=null;if(n<6)setTimeout(again,3000*2**n,n+1)})};
ident.then(()=>{if(live&&known&&!user&&!ready){setTimeout(again,2000,0);addEventListener('online',()=>again(0))}});
// Visitors without an account get the window on arrival, once per browser session
const arrive=()=>{
  let asked=false;if(!peek)try{asked=sessionStorage.getItem('o1-asked');sessionStorage.setItem('o1-asked','1')}catch{}
  if(asked||user||known&&kept()||recovering||dlg.open||$('accBtn').hidden||/access_token|error_description/.test(location.hash))return;
  view='door';draw();open()};
if(live&&!known)loadWays(); // ready before the window opens
// Privacy choices: statistics stay off until someone says yes. Both answers weigh the same, and the choice stays open to change
let from=null;const bar=$('consent'),askChoice=b=>{from=b;$('choiceNow').textContent=choice===null?'':choice?'Now: allowed.':'Now: not allowed.';bar.hidden=false;if(b)bar.focus()};
bar.onclick=e=>{const b=e.target.closest('[data-stats]');if(!b)return;choose(b.dataset.stats==='yes');bar.hidden=true;if(from){from.focus();from=null}else arrive()};
$('choicesBtn').onclick=()=>askChoice($('choicesBtn'));
const route=()=>{const h=location.hash;if(h==='#choices')askChoice($('choicesBtn'));else if(h==='#your-data')openData();else return;history.replaceState(null,'',location.pathname+location.search)};addEventListener('hashchange',route);
ident.then(()=>{route();
  // Google, Apple or an email link sent the visitor back with a problem
  if(!user&&/error(_description)?=/.test(location.hash+location.search)){let w;try{w=sessionStorage.getItem('o1-way');sessionStorage.removeItem('o1-way')}catch{}history.replaceState(null,'',location.pathname);view=w?'door':'in';draw();open();say(w?'That did not work, or it was cancelled. Try again or use another way.':'This link is no longer valid. Sign in, or ask for a new link.',true);return}
  if(user?.fill)return;if(live&&choice===null&&!navigator.globalPrivacyControl){if(bar.hidden)askChoice()}else arrive()});
addEventListener('o1',e=>ident.then(()=>record(...e.detail)));
// The vote: often while it is on the screen, rarely otherwise
$('voteList').onclick=e=>{const b=e.target.closest('[data-pick]');if(b)pickVote(+b.dataset.pick)};ident.then(pollLoad);
let pollAt=Date.now();setInterval(()=>{if(document.hidden)return;const r=$('vote').getBoundingClientRect(),near=!$('vote').hidden&&r.bottom>0&&r.top<innerHeight;if(Date.now()-pollAt>=(near?15000:90000)){pollAt=Date.now();pollLoad()}},5000);
setInterval(ping,30000);document.addEventListener('visibilitychange',ping);
}}
