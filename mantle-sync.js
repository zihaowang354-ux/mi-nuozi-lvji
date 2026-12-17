(function(){
 var qs=new URLSearchParams(location.search);
 var code=(qs.get('code')||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 if(code.length<6){var a="abcdefghjkmnpqrstuvwxyz23456789";code="";for(var i=0;i<12;i++)code+=a[Math.floor(Math.random()*a.length)];qs.set('code',code);history.replaceState(null,'',location.pathname+'?'+qs.toString());}
 var NS='lvji-'+code, BASE='https://mantledb.sh/v2/'+NS+'/';
 var loaded=false,lastUpdated=0,saveTimer=null,lastHash='',chunkCache=[],saving=false,queued=false;
 var bar=document.createElement('div');
 bar.style.cssText='position:fixed;right:10px;bottom:92px;z-index:9999;background:#fff8ec;border:1px solid #f2c063;color:#7a4a00;border-radius:999px;padding:7px 10px;font:12px system-ui;box-shadow:0 4px 16px rgba(0,0,0,.15);display:flex;gap:6px;align-items:center;max-width:94vw;flex-wrap:wrap';
 bar.innerHTML='<span id="cloud-status">☁️ 连接中…</span><b>'+code+'</b><button id="cloud-copy" style="border:0;background:#f59e0b;color:#fff;border-radius:999px;padding:4px 9px">复制分享链接</button><button id="cloud-join" style="border:0;background:#fff;color:#b45309;border-radius:999px;padding:4px 9px">输邀请码</button>';
 document.body.appendChild(bar);
 function status(t){var e=document.getElementById('cloud-status');if(e)e.textContent=t}
 document.getElementById('cloud-copy').onclick=function(){var link=location.origin+location.pathname+'?code='+code;if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(link).then(function(){status('☁️ 链接已复制，发给诺子')},function(){prompt('复制分享链接',link)});else prompt('复制分享链接',link)};
 document.getElementById('cloud-join').onclick=function(){var c=prompt('输入同伴的邀请码（链接里 code= 后面那串）');if(!c)return;var m=c.match(/code=([A-Za-z0-9]+)/);c=(m?m[1]:c).toLowerCase().replace(/[^a-z0-9]/g,'');if(c.length>=6)location.search='?code='+c};
 function hash(s){var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return h.toString(36)+'-'+s.length}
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
     var ds=new DecompressionStream('gzip');
     return await new Response(new Blob([unb64(p.slice(3))]).stream().pipeThrough(ds)).text();
   }
   return new TextDecoder().decode(unb64(p.slice(4)));
 }
 function api(path,method,body){
   return fetch(BASE+path,{method:method||'GET',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}).then(function(r){
     if(r.status===404)return null;
     if(!r.ok)throw new Error('http '+r.status);
     return r.json();
   });
 }
 async function applyPayload(payload,updated,chunks){
   var data=JSON.parse(await unpack(payload));
   if(!data||typeof data!=='object')return;
   Object.keys(S).forEach(function(k){if(Array.isArray(data[k]))S[k]=data[k]});
   if(S.trips&&S.trips[0]&&typeof ui!=='undefined')ui.tripId=S.trips[0].id;
   lastUpdated=updated||lastUpdated;lastHash=hash(JSON.stringify(S));chunkCache=chunks||chunkCache;
   origRender();
 }
 async function loadRemote(){
   var meta=await api('meta');
   if(!meta||!meta.chunks)return null;
   var parts=[];
   for(var i=0;i<meta.chunks;i++){var c=await api('c'+i);if(!c||typeof c.d!=='string')throw new Error('chunk missing');parts.push(c.d)}
   return {meta:meta,payload:parts.join(''),chunks:parts};
 }
 async function save(){
   if(!loaded)return;
   if(saving){queued=true;return}
   var str=JSON.stringify(S),h=hash(str);
   if(h===lastHash)return;
   saving=true;status('☁️ 保存中…');
   try{
     var payload=await pack(str);
     if(payload.length>950000){status('☁️ 照片太多存不下，先导出备份');saving=false;return}
     var chunks=[];for(var i=0;i<payload.length;i+=40000)chunks.push(payload.slice(i,i+40000));
     for(var j=0;j<chunks.length;j++){
       if(chunkCache[j]!==chunks[j])await api('c'+j,'POST',{d:chunks[j]});
     }
     for(var k=chunks.length;k<chunkCache.length;k++){try{await api('c'+k,'DELETE')}catch(e){}}
     var now=Date.now();
     await api('meta','POST',{updated:now,chunks:chunks.length,hash:h});
     chunkCache=chunks;lastHash=h;lastUpdated=now;status('☁️ 已自动保存');
   }catch(e){status('☁️ 保存失败，稍后自动重试');setTimeout(schedule,8000)}
   saving=false;
   if(queued){queued=false;schedule()}
 }
 function schedule(){clearTimeout(saveTimer);saveTimer=setTimeout(save,900)}
 var origRender=render;
 render=function(){origRender();schedule()};
 loadRemote().then(async function(r){
   loaded=true;
   if(r){await applyPayload(r.payload,r.meta.updated,r.chunks);status('☁️ 已同步，改动自动保存')}
   else{status('☁️ 新计划，自动保存中');schedule()}
 }).catch(function(){loaded=true;status('☁️ 连接失败，恢复后自动保存');setTimeout(schedule,8000)});
 setInterval(function(){
   if(saving)return;
   var ae=document.activeElement;if(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName))return;
   api('meta').then(function(meta){
     if(meta&&meta.updated>lastUpdated&&meta.hash!==lastHash){
       loadRemote().then(function(r){if(r)return applyPayload(r.payload,r.meta.updated,r.chunks)}).then(function(){status('☁️ 已同步同伴修改')}).catch(function(){});
     }
   }).catch(function(){});
 },15000);
 document.addEventListener('visibilitychange',function(){if(document.hidden)save()});
})();
