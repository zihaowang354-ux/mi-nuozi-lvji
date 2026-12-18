
(function(){
 var qs=new URLSearchParams(location.search);
 function cleanCode(c){return String(c||'').toLowerCase().replace(/[^a-z0-9]/g,'')}
 function knownCodes(){
   var out=[],seen={};
   function add(c,titles,lastSeen){c=cleanCode(c);if(c.length<6||seen[c])return;seen[c]=1;out.push({code:c,titles:titles||[],lastSeen:lastSeen||0})}
   try{
     var saved=JSON.parse(localStorage.getItem('lvji-known-codes')||'[]');
     if(Array.isArray(saved))saved.forEach(function(x){if(x&&x.code)add(x.code,x.titles,x.lastSeen)});
     add(localStorage.getItem('lvji-last-code'));
     for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i)||'';var m=k.match(/^lvji-backup-([a-z0-9]{6,})$/);if(m)add(m[1])}
   }catch(e){}
   return out;
 }
 function rememberCode(c,titles){
   c=cleanCode(c);if(c.length<6)return;
   try{
     var list=knownCodes().filter(function(x){return x.code!==c});
     var old=null;knownCodes().forEach(function(x){if(x.code===c)old=x});
     list.unshift({code:c,titles:(titles&&titles.length?titles:(old?old.titles:[])),lastSeen:Date.now()});
     localStorage.setItem('lvji-known-codes',JSON.stringify(list.slice(0,30)));
     localStorage.setItem('lvji-last-code',c);
   }catch(e){}
 }
 var code=cleanCode(qs.get('code'));
 var codeFromUrl=code.length>=6,codeFresh=false;
 var standaloneMode=!!(navigator.standalone||(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches));
 if(code.length<6){
   var remembered=knownCodes();
   code=remembered.length?remembered[0].code:'';
   if(code.length<6){codeFresh=true;var a="abcdefghjkmnpqrstuvwxyz23456789";code="";for(var i=0;i<12;i++)code+=a[Math.floor(Math.random()*a.length)];}
   qs.set('code',code);history.replaceState(null,'',location.pathname+'?'+qs.toString());
 }
 rememberCode(code);
 try{
   var manifest={name:'咪和诺子旅记',short_name:'咪诺旅记',description:'和同伴一起排行程、账单、行李，云端同步',lang:'zh-CN',start_url:location.pathname+'?code='+code,scope:location.pathname.replace(/[^/]*$/,''),display:'standalone',orientation:'portrait',background_color:'#fff8ec',theme_color:'#f59e0b',icons:(/vercel\.app$/.test(location.hostname)?[{src:location.origin+location.pathname.replace(/[^/]*$/,'')+'icon-192.png',sizes:'192x192',type:'image/png'},{src:location.origin+location.pathname.replace(/[^/]*$/,'')+'icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}]:[{src:location.origin+location.pathname.replace(/[^/]*$/,'')+'icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}])};
   var mlink=document.querySelector('link[rel="manifest"]');
   if(mlink&&window.Blob&&URL.createObjectURL)mlink.href=URL.createObjectURL(new Blob([JSON.stringify(manifest)],{type:'application/manifest+json'}));
 }catch(e){}
 var BASE='https://mi-nuozi-lvji.vercel.app/api/trip?code='+code;
 var MANTLE='https://mantledb.sh/v2/lvji-'+code+'/';
 var mode='',lastActivity=Date.now(); /* mode: vercel|mantle,自动选能连上的后端,两边同一份数据 */
 var ready=false,lastHash='',remoteHash='',base=null,basePrev=null,basePrevHash='',initial=null,saveTimer=null,saving=false,queued=false,polling=false,loading=false,dirtySince=0,LS='lvji-backup-'+code;
 var bar=document.createElement('div');
 bar.id='cloud-bar';bar.style.cssText='position:fixed;right:10px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:9999;background:#fff8ec;border:1px solid #f2c063;color:#7a4a00;border-radius:999px;padding:6px 8px;font:12px system-ui;box-shadow:0 4px 16px rgba(0,0,0,.15);display:flex;gap:6px;align-items:center;max-width:calc(100vw - 20px);flex-wrap:nowrap;box-sizing:border-box';
 bar.innerHTML='<span id="cloud-status">☁️ 连接中…</span><button id="cloud-code" title="复制邀请码" style="border:0;background:#7c4a12;color:#fff;border-radius:999px;padding:7px 10px;min-height:44px;white-space:nowrap;font-weight:700">邀请码 '+code+'</button><button id="cloud-copy" style="border:0;background:#f59e0b;color:#fff;border-radius:999px;padding:7px 14px;min-height:44px;white-space:nowrap;font-weight:700">复制链接</button><button id="cloud-join" aria-label="填邀请码找回之前的计划" style="border:1.5px solid #7c4a12;background:#fff;color:#7c4a12;border-radius:999px;padding:7px 12px;min-height:44px;white-space:nowrap;font-weight:800">填邀请码</button><button id="cloud-hide" aria-label="隐藏分享弹窗" title="隐藏" style="border:0;background:transparent;color:#7a4a00;border-radius:50%;width:44px;height:44px;flex:none;font-size:18px;line-height:1">×</button>';
 document.body.appendChild(bar);
 var mini=document.createElement('button');mini.id='cloud-mini';mini.textContent='☁️';mini.title='分享/同步';mini.setAttribute('aria-label','显示分享弹窗');mini.style.cssText='position:fixed;right:12px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:9999;width:44px;height:44px;border-radius:50%;border:1px solid #f2c063;background:#fff8ec;box-shadow:0 4px 16px rgba(0,0,0,.15);display:none;font-size:20px';document.body.appendChild(mini);
 var cst=document.createElement('style');cst.textContent='main{padding-bottom:calc(176px + env(safe-area-inset-bottom,0px))!important}html{scroll-padding-bottom:calc(176px + env(safe-area-inset-bottom,0px))}#cloud-status{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}@media(max-width:560px){#cloud-bar{left:10px;right:10px;justify-content:space-between}#cloud-copy{padding:7px 10px!important}}@media(min-width:860px){main{padding-bottom:84px!important}#cloud-bar,#cloud-mini{bottom:18px!important}}';document.head.appendChild(cst);
 document.getElementById('cloud-hide').onclick=function(){bar.style.display='none';mini.style.display='block';try{sessionStorage.setItem('cloud-bar-hidden','1')}catch(e){}};
 mini.onclick=function(){bar.style.display='flex';mini.style.display='none';try{sessionStorage.removeItem('cloud-bar-hidden')}catch(e){}};
 try{if(sessionStorage.getItem('cloud-bar-hidden')){bar.style.display='none';mini.style.display='block'}}catch(e){}
 function status(t){var e=document.getElementById('cloud-status');if(e)e.textContent=t}
 function backup(){try{if(stateHash()!==lastHash)localStorage.setItem(LS,JSON.stringify({t:Date.now(),base:base,data:S}))}catch(e){}}
 function clearBackup(h){try{var b=JSON.parse(localStorage.getItem(LS)||'null');if(b&&hash(JSON.stringify(b.data))===h)localStorage.removeItem(LS)}catch(e){}}
 function readBackup(){try{var b=JSON.parse(localStorage.getItem(LS)||'null');return b&&b.data?b:null}catch(e){return null}}
 var renderDeferred=false;
 function editableFocused(){var ae=document.activeElement;return !!(ae&&(ae.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName||'')))}
 function renderWhenIdle(){if(window._imeComposing||editableFocused()){renderDeferred=true;return}renderDeferred=false;origRender()}
 document.addEventListener('focusout',function(){setTimeout(function(){if(renderDeferred&&!window._imeComposing&&!editableFocused()){renderDeferred=false;origRender()}},80)});
 function captureFocus(){var ae=document.activeElement;if(!ae||!ae.classList||!ae.classList.contains('celledit'))return null;return{kind:ae.dataset.cellkind,id:ae.dataset.id,who:ae.dataset.who,val:ae.value,start:ae.selectionStart,end:ae.selectionEnd,dirty:stateHash()!==lastHash}}
 function restoreFocus(f){if(!f)return;var el=document.querySelector('textarea.celledit[data-cellkind="'+f.kind+'"][data-id="'+f.id+'"][data-who="'+f.who+'"]');if(!el)return;if(f.dirty&&el.value!==f.val)el.value=f.val;el.focus();try{el.setSelectionRange(f.start,f.end)}catch(e){}}
 document.getElementById('cloud-code').onclick=function(){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(code).then(function(){status('☁️ 邀请码已复制 '+code)},function(){prompt('邀请码',code)});else prompt('邀请码',code)};
 document.getElementById('cloud-copy').onclick=function(){var link=location.origin+location.pathname+'?code='+code;if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(link).then(function(){status('☁️ 链接已复制，发给同伴')},function(){prompt('复制分享链接',link)});else prompt('复制分享链接',link)};
 function parseCodeInput(v){var m=String(v||'').match(/code=([A-Za-z0-9]+)/);return cleanCode(m?m[1]:v)}
 async function fetchOtherData(other){
   other=cleanCode(other);
   try{
     var rec=await fetchJson('https://mi-nuozi-lvji.vercel.app/api/trip?code='+other,'GET',null,10000);
     if(rec&&rec.data)return rec.data;
     if(rec&&rec.payload)return JSON.parse(await unpack(rec.payload));
   }catch(e){}
   var base='https://mantledb.sh/v2/lvji-'+other+'/';
   var meta=await fetchJson(base+'meta','GET',null,10000);
   if(!meta||!meta.chunks)return null;
   var prefix=chunkPrefix(meta.rev),parts=[];
   for(var i=0;i<meta.chunks;i++){var c=await fetchJson(base+prefix+i,'GET',null,10000);if(!c||typeof c.d!=='string')throw new Error('chunk missing');parts.push(c.d)}
   return JSON.parse(await unpack(parts.join('')));
 }
 async function mergeOther(other){
   other=cleanCode(other);
   if(other.length<6||other===code){status('☁️ 这就是当前计划');return}
   status('☁️ 正在找回之前的计划…');
   try{
     var data=await fetchOtherData(other);
     if(!data||!Array.isArray(data.trips)||!data.trips.length){status('☁️ 那个链接里没有计划');return}
     rememberCode(other,data.trips.map(function(t){return t.title||t.destination||'未命名计划'}));
     var added=0,idMap={};
     data.trips.forEach(function(t){
       var title=String(t.title||'');
       var exists=S.trips.some(function(x){return String(x.title||'')===title&&String(x.destination||'')===String(t.destination||'')&&String(x.startDate||'')===String(t.startDate||'')});
       if(title.indexOf('示例')>=0||exists)return;
       var nt=clone(t);nt.id=(typeof nid==='function'?nid():Date.now()*1000+added);idMap[t.id]=nt.id;S.trips.push(nt);added++;
     });
     if(!added){status('☁️ 之前的计划已经在当前列表里');return}
     Object.keys(data).forEach(function(k){
       if(k==='trips'||!Array.isArray(data[k]))return;
       if(!Array.isArray(S[k]))S[k]=[];
       data[k].forEach(function(x){
         if(!x||idMap[x.tripId]==null)return;
         var nx=clone(x);nx.tripId=idMap[x.tripId];nx.id=(typeof nid==='function'?nid():Date.now()*1000+Math.floor(Math.random()*1000));
         S[k].push(nx);
       });
     });
     if(typeof ui!=='undefined'){var firstAdded=S.trips[S.trips.length-added];if(firstAdded)ui.tripId=firstAdded.id}
     origRender();schedule(100);
     status('☁️ 已找回 '+added+' 个之前的计划，保存中…');
   }catch(e){status('☁️ 找回失败，检查链接或网络再试')}
 }
 function openRecovery(auto){
   var old=document.getElementById('cloud-recovery');if(old)old.remove();
   var list=knownCodes();
   var box=document.createElement('div');box.id='cloud-recovery';
   box.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(40,25,10,.45);display:flex;align-items:flex-end;justify-content:center;padding:12px;box-sizing:border-box';
   var rows=list.map(function(x){
     var titles=x.titles&&x.titles.length?x.titles.join('、'):'本机打开过的计划';
     var current=x.code===code?'（当前）':'';
     return '<div style="display:flex;gap:8px;align-items:center;padding:10px 0;border-bottom:1px solid #f3e2c7"><div style="flex:1;min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+titles.replace(/[<>&"]/g,'')+current+'</b><small style="color:#8a6d4f">'+x.code+'</small></div>'+(x.code===code?'':'<button data-recover-open="'+x.code+'" style="border:0;background:#fff;color:#b45309;border:1px solid #f2c063;border-radius:999px;padding:8px 10px">打开</button><button data-recover-merge="'+x.code+'" style="border:0;background:#f59e0b;color:#fff;border-radius:999px;padding:8px 10px">合并回来</button>')+'</div>';
   }).join('');
   box.innerHTML='<div style="background:#fff8ec;color:#33261a;width:100%;max-width:520px;max-height:82vh;overflow:auto;border-radius:22px;padding:18px;box-shadow:0 18px 50px rgba(0,0,0,.25)"><div style="display:flex;align-items:center;gap:10px"><h3 style="margin:0;flex:1">填邀请码，找回之前的计划</h3><button id="cloud-recovery-close" style="border:0;background:transparent;font-size:24px">×</button></div><p style="color:#7a6552;line-height:1.6">'+(auto?'桌面图标版和浏览器是分开的，邀请码没跟过来，所以这里先开了一个空计划——<b style="color:#7c4a12">之前编辑的数据都在云端，没丢</b>。把之前那条带邀请码的链接粘贴进来（或直接填邀请码），点「打开我的计划」就回去了，之后桌面版会记住。':'当前邀请码：<b style="color:#7c4a12">'+code+'</b>。之前做的计划在那条带邀请码的链接里，粘贴链接或直接填邀请码就能打开。本机打开过的也会列在下面。')+'</p>'+rows+'<input id="cloud-recovery-input" placeholder="粘贴之前的链接或邀请码" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" style="width:100%;box-sizing:border-box;margin-top:14px;padding:14px;border:1.5px solid #f2c063;border-radius:14px;background:#fff;font-size:16px;color:#33261a"><div style="display:flex;gap:8px;margin-top:10px"><button id="cloud-recovery-open-input" style="flex:1.4;border:0;background:#f59e0b;color:#fff;border-radius:999px;padding:13px;font-weight:800;font-size:15px">打开我的计划</button><button id="cloud-recovery-merge-input" style="flex:1;border:1px solid #f2c063;background:#fff;color:#b45309;border-radius:999px;padding:13px">合并到当前</button></div></div>';
   document.body.appendChild(box);
   document.getElementById('cloud-recovery-close').onclick=function(){box.remove()};
   box.onclick=function(e){if(e.target===box)box.remove()};
   box.querySelectorAll('[data-recover-open]').forEach(function(b){b.onclick=function(){location.search='?code='+b.dataset.recoverOpen}});
   box.querySelectorAll('[data-recover-merge]').forEach(function(b){b.onclick=function(){box.remove();mergeOther(b.dataset.recoverMerge)}});
   document.getElementById('cloud-recovery-open-input').onclick=function(){var inp=document.getElementById('cloud-recovery-input');var c=parseCodeInput(inp.value);if(c.length>=6){rememberCode(c);location.search='?code='+c}else{inp.style.borderColor='#dc2626';inp.placeholder='没识别到邀请码，再粘贴一次链接试试';inp.focus()}};
   document.getElementById('cloud-recovery-merge-input').onclick=function(){var c=parseCodeInput(document.getElementById('cloud-recovery-input').value);box.remove();mergeOther(c)};
 }
 document.getElementById('cloud-join').onclick=function(){openRecovery(false)};
 var _kc=knownCodes(),_titles=_kc.length?(_kc[0].titles||[]):[];
 var _exampleOnly=!_titles.length||_titles.every(function(t){return String(t).indexOf('示例')>=0});
 if(standaloneMode&&(codeFresh||(!codeFromUrl&&_exampleOnly)))setTimeout(function(){openRecovery(true)},600);
 function clone(x){return JSON.parse(JSON.stringify(x))}
 function chunkPrefix(rev){return rev?(rev.charAt(0)==='v'?rev+'c':'r'+rev+'c'):'c'}
 function hash(s){var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return h.toString(36)+'-'+s.length}
 function stateHash(){return hash(JSON.stringify(S))}
 function b64(buf){var u=new Uint8Array(buf),s='';for(var i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}
 function unb64(s){var bin=atob(s),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u}
 async function pack(str){
   if(window.CompressionStream){try{
     var cs=new CompressionStream('gzip');
     var buf=await new Response(new Blob([str]).stream().pipeThrough(cs)).arrayBuffer();
     return 'gz:'+b64(buf);
   }catch(e){}}
   return 'raw:'+b64(new TextEncoder().encode(str).buffer);
 }
 async function unpack(p){
   if(p.indexOf('gz:')===0){
     if(typeof DecompressionStream==='undefined')throw new Error('parse-unsupported');
    var ds=new DecompressionStream('gzip');
     return await new Response(new Blob([unb64(p.slice(3))]).stream().pipeThrough(ds)).text();
   }
   return new TextDecoder().decode(unb64(p.slice(4)));
 }
 function fetchJson(url,method,body,timeout,retried){
   var ctl=(typeof AbortController!=='undefined')?new AbortController():null;
   var timer=ctl?setTimeout(function(){ctl.abort()},timeout||10000):null;
   var opt={method:method||'GET',cache:'no-store'};
   if(ctl)opt.signal=ctl.signal;
   if(body){opt.headers={'Content-Type':'application/json'};opt.body=JSON.stringify(body)}
   return fetch(url,opt).then(function(r){
     if(timer)clearTimeout(timer);
     if(r.status===404)return null;
     if(r.status===409)return r.json().then(function(j){var e=new Error('conflict');e.conflict=j;throw e});
     if(!r.ok)throw new Error('http '+r.status);
     return r.json();
   },function(e){if(timer)clearTimeout(timer);if((!method||method==='GET')&&!retried)return new Promise(function(resolve){setTimeout(resolve,800)}).then(function(){return fetchJson(url,method,body,timeout,true)});throw e});
 }
 function vercelApi(method,body){return fetchJson(BASE,method,body,4500)}
 async function mantleApi(method,body){
   if(method==='GET'){
     for(var attempt=0;attempt<2;attempt++){
       var meta=await fetchJson(MANTLE+'meta','GET',null,10000);
       if(!meta||!meta.chunks)return null;
       var prefix=chunkPrefix(meta.rev),parts=[];
       for(var i=0;i<meta.chunks;i++){var c=await fetchJson(MANTLE+prefix+i,'GET',null,10000);if(!c||typeof c.d!=='string')throw new Error('chunk missing');parts.push(c.d)}
       var payload=parts.join('');
       try{var str=await unpack(payload);if(hash(str)===meta.hash)return {updated:meta.updated,hash:meta.hash,baseHash:meta.baseHash||'',payload:payload}}
       catch(e){if(/parse-unsupported/.test(String(e&&e.message)))return {updated:meta.updated,hash:meta.hash,baseHash:meta.baseHash||'',payload:payload}}
       /* 读到写一半的数据,重读一次 */
     }
     throw new Error('chunk mismatch');
   }
   var cur=await fetchJson(MANTLE+'meta','GET',null,10000);
   if(cur&&cur.hash&&cur.hash!==body.hash&&body.baseHash&&cur.hash!==body.baseHash){var e=new Error('conflict');e.conflict={hash:cur.hash,updated:cur.updated};throw e}
   if(cur&&cur.hash===body.hash)return {ok:true,hash:body.hash,updated:cur.updated};
   var payload=body.payload;
   /* 直连 Mantle 时尽量存 raw:,对方手机不用解压也能读 */
   if(payload.indexOf('gz:')===0&&typeof DecompressionStream!=='undefined'){
     try{var str=await unpack(payload);var raw='raw:'+b64(new TextEncoder().encode(str).buffer);if(raw.length<=38000)payload=raw}catch(e){}
   }
   /* 版本化分片键:双人同秒保存时,旧版写入不会盖掉当前版分片(固定键会串版损坏);
      写成功后删上一版分片,条目数不累积。 */
   var chunks=[];for(var j=0;j<payload.length;j+=40000)chunks.push(payload.slice(j,j+40000));
   if(!chunks.length)chunks.push('');
   var single=chunks.length===1;var rev=single?'':'v'+String(body.hash).replace(/[^a-z0-9]/gi,''),prefix=single?'c':chunkPrefix(rev);
   for(var k=0;k<chunks.length;k++)await fetchJson(MANTLE+prefix+k,'POST',{d:chunks[k]},10000);
   var now=Date.now();
   var recheck=await fetchJson(MANTLE+'meta','GET',null,10000);
   if(recheck&&recheck.hash&&recheck.hash!==body.hash&&body.baseHash&&recheck.hash!==body.baseHash){
     for(var d=0;d<chunks.length;d++)fetch(MANTLE+prefix+d,{method:'DELETE',mode:'no-cors'}).catch(function(){});
     var e2=new Error('conflict');e2.conflict={hash:recheck.hash,updated:recheck.updated};throw e2}
   await fetchJson(MANTLE+'meta','POST',{updated:now,chunks:chunks.length,hash:body.hash,baseHash:body.baseHash||'',rev:rev},10000);
   if(cur&&cur.rev!==rev){var oldPrefix=chunkPrefix(cur.rev);for(var d2=0;d2<(cur.chunks||0);d2++)fetch(MANTLE+oldPrefix+d2,{method:'DELETE',mode:'no-cors'}).catch(function(){});}
   var verify=await fetchJson(MANTLE+'meta','GET',null,10000);
   if(!verify||verify.hash!==body.hash||verify.chunks!==chunks.length){var e3=new Error('conflict');e3.conflict={hash:verify?verify.hash:'',updated:verify?verify.updated:0};throw e3}
   return {ok:true,hash:body.hash,updated:now};
 }
 async function api(method,body){
   if(!mode){
     try{var r=await vercelApi(method,body);mode='vercel';return r}
     catch(e){if(e&&e.conflict){mode='vercel';throw e}mode='mantle';return mantleApi(method,body)}
   }
   try{return await (mode==='vercel'?vercelApi(method,body):mantleApi(method,body))}
   catch(e){
     if(e&&e.conflict)throw e;
     var other=mode==='vercel'?'mantle':'vercel';
     var r2=await (other==='vercel'?vercelApi(method,body):mantleApi(method,body));
     mode=other;return r2;
   }
 }
 async function apiMeta(){
   if(mode==='mantle'){
     var meta=await fetchJson(MANTLE+'meta','GET',null,10000);
     return meta?{hash:meta.hash,updated:meta.updated}:null;
   }
   return api('GET');
 }
 function setState(data){
   var keepTrip=(typeof ui!=='undefined')?ui.tripId:null;
   Object.keys(S).forEach(function(k){S[k]=Array.isArray(data[k])?data[k]:[]});
   if(typeof ui!=='undefined'){
     var exists=S.trips.some(function(t){return t.id===keepTrip});
     ui.tripId=exists?keepTrip:(S.trips[0]?S.trips[0].id:null);
   }
 }
 function keyOf(x){return x&&x.id!=null?'id:'+x.id:'json:'+JSON.stringify(x)}
 function merge3(baseData,localData,remoteData){
   var out={},keys={};
   [baseData||{},localData||{},remoteData||{}].forEach(function(d){Object.keys(d).forEach(function(k){keys[k]=1})});
   Object.keys(keys).forEach(function(k){
     var b=Array.isArray((baseData||{})[k])?baseData[k]:[];
     var l=Array.isArray((localData||{})[k])?localData[k]:[];
     var r=Array.isArray((remoteData||{})[k])?remoteData[k]:[];
     var bMap={},bObj={},lMap={},result=[],pos={};
     b.forEach(function(x){bMap[keyOf(x)]=JSON.stringify(x);bObj[keyOf(x)]=x});
     l.forEach(function(x){lMap[keyOf(x)]=x});
     r.forEach(function(x){
       var key=keyOf(x);
       if(bMap[key]!=null&&!lMap[key])return; /* local deletion */
       pos[key]=result.length;result.push(clone(x));
     });
     l.forEach(function(x){
       var key=keyOf(x),sx=JSON.stringify(x);
       if(bMap[key]==null||bMap[key]!==sx){ /* local addition/change */
         if(pos[key]!=null&&bObj[key]){ /* field-level merge: both sides editing different fields (e.g. noteA vs noteB) keep both */
           var merged=clone(result[pos[key]]);
           Object.keys(x).forEach(function(f){if(JSON.stringify(x[f])!==JSON.stringify(bObj[key][f]))merged[f]=clone(x[f])});
           result[pos[key]]=merged;
         }
         else if(pos[key]!=null)result[pos[key]]=clone(x);
         else{pos[key]=result.length;result.push(clone(x))}
       }
     });
     out[k]=result;
   });
   return out;
 }
 async function loadRemote(){
   var rec=await api('GET');
   if(!rec||typeof rec.payload!=='string')return null;
   var data=rec.data&&typeof rec.data==='object'?rec.data:JSON.parse(await unpack(rec.payload));
   if(!data||typeof data!=='object')throw new Error('bad data');
   return {meta:{hash:rec.hash,updated:rec.updated,baseHash:rec.baseHash||''},data:data};
 }
 function markSynced(meta,snapStr){rememberCode(code,S.trips.map(function(t){return t.title||t.destination||'未命名计划'}));
   var newHash=snapStr?hash(snapStr):stateHash();
   if(lastHash&&lastHash!==newHash&&base){basePrev=clone(base);basePrevHash=lastHash}
   if(snapStr){base=JSON.parse(snapStr);lastHash=hash(snapStr)}else{base=clone(S);lastHash=stateHash()}
   remoteHash=(meta&&meta.hash)||lastHash;dirtySince=0;clearBackup(lastHash);
 }
 async function reconcileRemote(meta){
   var remote=await loadRemote();
   if(!remote)return false;
   var local=clone(S),clean=stateHash()===lastHash;
   /* 对方基于上一版写入(没看到我刚保存的版本)时,双方是从同一旧版分叉:
      用旧版做三方合并,两边修改都保留;对方基于我这版的正常修改则直接接受。 */
   var diverged=clean&&basePrev&&remote.meta.baseHash&&basePrevHash&&remote.meta.baseHash===basePrevHash&&remote.meta.hash!==remoteHash;
   var merged=diverged?merge3(basePrev,local,remote.data):(clean?remote.data:merge3(base||initial||{},local,remote.data));
   var foc=captureFocus();setState(merged);if(foc){origRender();restoreFocus(foc)}else renderWhenIdle();
   if(stateHash()===(remote.meta.hash||'')){markSynced(remote.meta);status('☁️ 已同步同伴修改 · '+S.trips.length+'个计划')}
   else{base=clone(remote.data);lastHash=remote.meta.hash||hash(JSON.stringify(remote.data));remoteHash=lastHash;status('☁️ 已合并双方修改，保存中…');schedule()}
   return true;
 }
 /* 双人同秒保存竞态:对方基于旧版的写入可能盖掉刚保存的版本(冲突检查与写入之间有窗口)。
    保存后延迟回读一次:云端不是刚写的版本时,用保存前的 base 做三方合并再存回,谁的修改都不丢。 */
 var verifyTimer=null;
 function verifyAfterSave(h,prevBase){
   clearTimeout(verifyTimer);
   verifyTimer=setTimeout(async function(){
     if(!ready||saving)return;
     try{
       var remote=await loadRemote();
       if(!remote||remote.meta.hash===h)return;
       if(remote.meta.hash===remoteHash&&stateHash()===lastHash)return;
       var merged=merge3(prevBase||base||{},clone(S),remote.data);
       var foc=captureFocus();setState(merged);if(foc){origRender();restoreFocus(foc)}else renderWhenIdle();
       if(stateHash()===(remote.meta.hash||'')){markSynced(remote.meta);status('☁️ 已同步同伴修改 · '+S.trips.length+'个计划')}
       else{base=clone(remote.data);lastHash=remote.meta.hash||'';remoteHash=lastHash;status('☁️ 已合并双方修改，保存中…');schedule(100)}
     }catch(e){}
   },900);
 }
 async function save(){
   if(!ready)return;
   if(saving){queued=true;return}
   if(stateHash()===lastHash)return;
   saving=true;status('☁️ 保存中…');
   try{
     var str=JSON.stringify(S),h=hash(str);
     if(h===lastHash){saving=false;return}
     var payload=await pack(str);
     if(payload.length>2400000){status('☁️ 照片太多存不下，先导出备份');saving=false;return}
     var prevBase=base?clone(base):null;
     await api('POST',{hash:h,payload:payload,baseHash:remoteHash||''});
     markSynced({hash:h},str);status('☁️ 已自动保存 · '+S.trips.length+'个计划');if(stateHash()!==h)schedule(200);
     verifyAfterSave(h,prevBase);
   }catch(e){
     if(e&&e.conflict){saving=false;try{await reconcileRemote()}catch(_){}if(stateHash()!==lastHash)schedule();return}
     status('☁️ 保存失败，自动重试中');setTimeout(schedule,5000);
   }
   saving=false;
   if(queued){queued=false;schedule()}
 }
 function schedule(delay){if(!ready)return;backup();var now=Date.now();if(!dirtySince)dirtySince=now;var wait=Math.min(delay==null?1000:delay,Math.max(0,3500-(now-dirtySince)));clearTimeout(saveTimer);saveTimer=setTimeout(save,wait)}
 var origRender=render;
 render=function(){origRender();schedule()};
 initial=clone(S);base=clone(S);lastHash=stateHash();
 var loadRetryMs=5000;
 async function initialLoad(){
   if(loading||ready)return;loading=true;status('☁️ 正在读取同伴计划…');
   try{
     var remote=await loadRemote();
     if(remote){
       var bk=readBackup(),localChanged=stateHash()!==hash(JSON.stringify(initial));
       var data=localChanged?merge3(initial,clone(S),remote.data):remote.data;
       if(bk&&hash(JSON.stringify(bk.data))!==(remote.meta.hash||''))data=merge3(bk.base||remote.data,bk.data,data);
       setState(data);renderWhenIdle();
       ready=true;loadRetryMs=5000;
       if(stateHash()===(remote.meta.hash||'')){markSynced(remote.meta);status('☁️ 已同步 · '+S.trips.length+'个计划')}
       else{base=clone(remote.data);lastHash=remote.meta.hash||'';remoteHash=lastHash;schedule()}
     }else{
       ready=true;loadRetryMs=5000;var bk2=readBackup();if(bk2){setState(bk2.data);renderWhenIdle()}base=clone(initial);lastHash='';remoteHash='';status('☁️ 新计划，自动保存中');schedule();
     }
   }catch(e){
     /* Never save local empty state over remote when the first read fails. */
     ready=false;var why=/parse|JSON|bad data|atob/i.test(String((e&&e.message)||e))?'数据解析':'网络连不上服务器';status('☁️ 读取失败（'+why+'），重试中…');setTimeout(initialLoad,loadRetryMs);loadRetryMs=Math.min(30000,loadRetryMs*2);
   }
   loading=false;
 }
 async function poll(){
   if(!ready||saving||polling)return;polling=true;
   try{
     var rec=await apiMeta();
     if(rec&&rec.hash&&rec.hash!==remoteHash){lastActivity=Date.now();
       await reconcileRemote();
     }else if(stateHash()!==lastHash&&Date.now()-dirtySince>700){
       save();
     }
   }catch(e){}
   polling=false;
 }
 function pollLoop(){var idle=Date.now()-lastActivity>900000;setTimeout(function(){poll().then(pollLoop,pollLoop)},document.hidden?60000:(idle?60000:(mode==='mantle'?20000:10000)))}
 initialLoad();
 pollLoop();
 document.addEventListener('input',function(){lastActivity=Date.now();backup();schedule(700)});
 document.addEventListener('change',function(){backup();schedule(300)});
 document.addEventListener('focusout',function(){backup();schedule(150);setTimeout(poll,400)});
 window.addEventListener('pagehide',function(){backup();if(ready&&stateHash()!==lastHash)save()});
 window.addEventListener('beforeunload',function(){backup()});
 window.addEventListener('focus',function(){lastActivity=Date.now();poll()});
 window.addEventListener('online',function(){ready?poll():initialLoad()});
 document.addEventListener('visibilitychange',function(){
   if(document.hidden){if(ready&&stateHash()!==lastHash)save()}
   else poll();
 });
})();
