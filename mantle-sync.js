
(function(){
 var qs=new URLSearchParams(location.search);
 var code=(qs.get('code')||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 if(code.length<6){var a="abcdefghjkmnpqrstuvwxyz23456789";code="";for(var i=0;i<12;i++)code+=a[Math.floor(Math.random()*a.length)];qs.set('code',code);history.replaceState(null,'',location.pathname+'?'+qs.toString());}
 var BASE='https://mi-nuozi-lvji.vercel.app/api/trip?code='+code;
 var MANTLE='https://mantledb.sh/v2/lvji-'+code+'/';
 var mode='',lastActivity=Date.now(); /* mode: vercel|mantle,自动选能连上的后端,两边同一份数据 */
 var ready=false,lastHash='',remoteHash='',base=null,initial=null,saveTimer=null,saving=false,queued=false,polling=false,loading=false,dirtySince=0,LS='lvji-backup-'+code;
 var bar=document.createElement('div');
 bar.id='cloud-bar';bar.style.cssText='position:fixed;right:10px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:9999;background:#fff8ec;border:1px solid #f2c063;color:#7a4a00;border-radius:999px;padding:6px 8px;font:12px system-ui;box-shadow:0 4px 16px rgba(0,0,0,.15);display:flex;gap:6px;align-items:center;max-width:calc(100vw - 20px);flex-wrap:nowrap;box-sizing:border-box';
 bar.innerHTML='<span id="cloud-status">☁️ 连接中…</span><b>'+code+'</b><button id="cloud-copy" style="border:0;background:#f59e0b;color:#fff;border-radius:999px;padding:7px 10px;white-space:nowrap">复制分享链接</button><button id="cloud-join" style="border:0;background:#fff;color:#b45309;border-radius:999px;padding:7px 10px;white-space:nowrap">输邀请码</button><button id="cloud-hide" aria-label="隐藏分享弹窗" title="隐藏" style="border:0;background:transparent;color:#7a4a00;border-radius:50%;width:32px;height:32px;flex:none;font-size:18px;line-height:1">×</button>';
 document.body.appendChild(bar);
 var mini=document.createElement('button');mini.id='cloud-mini';mini.textContent='☁️';mini.title='分享/同步';mini.setAttribute('aria-label','显示分享弹窗');mini.style.cssText='position:fixed;right:12px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:9999;width:44px;height:44px;border-radius:50%;border:1px solid #f2c063;background:#fff8ec;box-shadow:0 4px 16px rgba(0,0,0,.15);display:none;font-size:20px';document.body.appendChild(mini);
 var cst=document.createElement('style');cst.textContent='main{padding-bottom:calc(168px + env(safe-area-inset-bottom,0px))!important}#cloud-status{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}@media(max-width:560px){#cloud-bar{left:10px;right:10px;justify-content:space-between}#cloud-bar b{display:none}#cloud-copy,#cloud-join{padding:7px 8px!important}}@media(min-width:860px){main{padding-bottom:84px!important}#cloud-bar,#cloud-mini{bottom:18px!important}}';document.head.appendChild(cst);
 document.getElementById('cloud-hide').onclick=function(){bar.style.display='none';mini.style.display='block';try{sessionStorage.setItem('cloud-bar-hidden','1')}catch(e){}};
 mini.onclick=function(){bar.style.display='flex';mini.style.display='none';try{sessionStorage.removeItem('cloud-bar-hidden')}catch(e){}};
 try{if(sessionStorage.getItem('cloud-bar-hidden')){bar.style.display='none';mini.style.display='block'}}catch(e){}
 function status(t){var e=document.getElementById('cloud-status');if(e)e.textContent=t}
 function backup(){try{if(stateHash()!==lastHash)localStorage.setItem(LS,JSON.stringify({t:Date.now(),base:base,data:S}))}catch(e){}}
 function clearBackup(h){try{var b=JSON.parse(localStorage.getItem(LS)||'null');if(b&&hash(JSON.stringify(b.data))===h)localStorage.removeItem(LS)}catch(e){}}
 function readBackup(){try{var b=JSON.parse(localStorage.getItem(LS)||'null');return b&&b.data?b:null}catch(e){return null}}
 function captureFocus(){var ae=document.activeElement;if(!ae||!ae.classList||!ae.classList.contains('celledit'))return null;return{kind:ae.dataset.cellkind,id:ae.dataset.id,who:ae.dataset.who,val:ae.value,start:ae.selectionStart,end:ae.selectionEnd,dirty:stateHash()!==lastHash}}
 function restoreFocus(f){if(!f)return;var el=document.querySelector('textarea.celledit[data-cellkind="'+f.kind+'"][data-id="'+f.id+'"][data-who="'+f.who+'"]');if(!el)return;if(f.dirty&&el.value!==f.val)el.value=f.val;el.focus();try{el.setSelectionRange(f.start,f.end)}catch(e){}}
 document.getElementById('cloud-copy').onclick=function(){var link=location.origin+location.pathname+'?code='+code;if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(link).then(function(){status('☁️ 链接已复制，发给同伴')},function(){prompt('复制分享链接',link)});else prompt('复制分享链接',link)};
 document.getElementById('cloud-join').onclick=function(){var c=prompt('输入同伴的邀请码（链接里 code= 后面那串）');if(!c)return;var m=c.match(/code=([A-Za-z0-9]+)/);c=(m?m[1]:c).toLowerCase().replace(/[^a-z0-9]/g,'');if(c.length>=6)location.search='?code='+c};
 function clone(x){return JSON.parse(JSON.stringify(x))}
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
 function fetchJson(url,method,body,timeout){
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
   },function(e){if(timer)clearTimeout(timer);throw e});
 }
 function vercelApi(method,body){return fetchJson(BASE,method,body,6000)}
 async function mantleApi(method,body){
   if(method==='GET'){
     for(var attempt=0;attempt<2;attempt++){
       var meta=await fetchJson(MANTLE+'meta','GET',null,10000);
       if(!meta||!meta.chunks)return null;
       var prefix=meta.rev?('r'+meta.rev+'c'):'c',parts=[];
       for(var i=0;i<meta.chunks;i++){var c=await fetchJson(MANTLE+prefix+i,'GET',null,10000);if(!c||typeof c.d!=='string')throw new Error('chunk missing');parts.push(c.d)}
       var payload=parts.join('');
       try{var str=await unpack(payload);if(hash(str)===meta.hash)return {updated:meta.updated,hash:meta.hash,payload:payload}}
       catch(e){if(/parse-unsupported/.test(String(e&&e.message)))return {updated:meta.updated,hash:meta.hash,payload:payload}}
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
     try{var str=await unpack(payload);if(str.length<220000)payload='raw:'+b64(new TextEncoder().encode(str).buffer)}catch(e){}
   }
   /* 固定键覆盖写,避免 Mantle 条目上限被 rev 新键打满 */
   var chunks=[];for(var j=0;j<payload.length;j+=58000)chunks.push(payload.slice(j,j+58000));
   if(!chunks.length)chunks.push('');
   for(var k=0;k<chunks.length;k++)await fetchJson(MANTLE+'c'+k,'POST',{d:chunks[k]},10000);
   var now=Date.now();
   await fetchJson(MANTLE+'meta','POST',{updated:now,chunks:chunks.length,hash:body.hash,rev:''},10000);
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
   return {meta:{hash:rec.hash,updated:rec.updated},data:data};
 }
 function markSynced(meta,snapStr){
   if(snapStr){base=JSON.parse(snapStr);lastHash=hash(snapStr)}else{base=clone(S);lastHash=stateHash()}
   remoteHash=(meta&&meta.hash)||lastHash;dirtySince=0;clearBackup(lastHash);
 }
 async function reconcileRemote(meta){
   var remote=await loadRemote();
   if(!remote)return false;
   var local=clone(S),clean=stateHash()===lastHash;
   var merged=clean?remote.data:merge3(base||initial||{},local,remote.data);
   var foc=captureFocus();setState(merged);origRender();restoreFocus(foc);
   if(stateHash()===(remote.meta.hash||'')){markSynced(remote.meta);status('☁️ 已同步同伴修改 · '+S.trips.length+'个计划')}
   else{base=clone(remote.data);lastHash=remote.meta.hash||hash(JSON.stringify(remote.data));remoteHash=lastHash;status('☁️ 已合并双方修改，保存中…');schedule()}
   return true;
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
     await api('POST',{hash:h,payload:payload,baseHash:remoteHash||''});
     markSynced({hash:h},str);status('☁️ 已自动保存 · '+S.trips.length+'个计划');if(stateHash()!==h)schedule(200);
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
 async function initialLoad(){
   if(loading||ready)return;loading=true;status('☁️ 正在读取同伴计划…');
   try{
     var remote=await loadRemote();
     if(remote){
       var bk=readBackup(),localChanged=stateHash()!==hash(JSON.stringify(initial));
       var data=localChanged?merge3(initial,clone(S),remote.data):remote.data;
       if(bk&&hash(JSON.stringify(bk.data))!==(remote.meta.hash||''))data=merge3(bk.base||remote.data,bk.data,data);
       setState(data);origRender();
       ready=true;
       if(stateHash()===(remote.meta.hash||'')){markSynced(remote.meta);status('☁️ 已同步 · '+S.trips.length+'个计划')}
       else{base=clone(remote.data);lastHash=remote.meta.hash||'';remoteHash=lastHash;schedule()}
     }else{
       ready=true;var bk2=readBackup();if(bk2){setState(bk2.data);origRender()}base=clone(initial);lastHash='';remoteHash='';status('☁️ 新计划，自动保存中');schedule();
     }
   }catch(e){
     /* Never save local empty state over remote when the first read fails. */
     ready=false;var why=/parse|JSON|bad data|atob/i.test(String((e&&e.message)||e))?'数据解析':'网络连不上服务器';status('☁️ 读取失败（'+why+'），重试中…');setTimeout(initialLoad,5000);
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
 function pollLoop(){var idle=Date.now()-lastActivity>900000;setTimeout(function(){poll().then(pollLoop,pollLoop)},document.hidden?30000:(idle?20000:(mode==='mantle'?5000:3000)))}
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
