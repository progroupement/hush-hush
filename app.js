// Hush-Hush — le mur de post-it, branché sur Supabase.
// Les textes de la page viennent de window.HH (écrit dans chaque page), la connexion de config.js.
{
const H=window.HH||{lang:"fr",s:{}},s=H.s,lang=H.lang;
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let ton="fun",flt="all",all=[],myReacts=store.get("hh-wow",[]),myReports=store.get("hh-rep",[]),busy=false;
const msg=$("msg"),send=$("send");
const setMsg=t=>{msg.textContent=t||""};
const setWall=t=>{$("notes").innerHTML=`<div class="empty">${esc(t)}</div>`};
const rot=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))|0;return ((Math.abs(h)%7)-3)*.9+"deg"};
const when=ts=>ts?new Date(ts).toLocaleDateString(s.loc,{day:"numeric",month:"short"}):"";
const pick=(n,k)=>lang==="en"&&n[k+"_en"]?n[k+"_en"]:n[k];

$("tons").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;ton=b.dataset.t;for(const x of $("tons").children)x.setAttribute("aria-pressed",x===b)});
$("flt").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;flt=b.dataset.f;for(const x of $("flt").children)x.setAttribute("aria-pressed",x===b);render()});
$("q").addEventListener("input",render);

function render(){
  const q=$("q").value.trim().toLowerCase();
  const list=all.filter(n=>(flt==="all"||n.ton===flt)&&(!q||String(n.metier).toLowerCase().includes(q)||String(n.metier_en||"").toLowerCase().includes(q)));
  $("exnote").hidden=!all.some(n=>n.is_example);
  if(!list.length){setWall(all.length?s.none:s.emptyWall);return}
  $("notes").innerHTML=list.map(n=>`<article class="note ${n.ton==="grave"?"grave":""}" style="--r:${rot(n.id)}">
    <div class="m">${esc(pick(n,"metier"))}</div><p>${esc(pick(n,"txt"))}</p>
    <div class="ft"><span>— ${esc(n.is_example?s.ex:(n.pseudo||s.anon))} · ${esc(when(n.created_at))}</span><span class="tag">${esc(n.is_example?s.ex:(n.ton==="grave"?s.grave:s.fun))}</span></div>
    <div class="acts"><button class="wow" data-id="${esc(n.id)}" aria-pressed="${myReacts.includes(n.id)}">${esc(s.wow)} <b>${Number(n.wow)||0}</b></button>
    ${n.is_example||myReports.includes(n.id)?"":`<button class="rep" data-id="${esc(n.id)}">${esc(s.report)}</button>`}</div></article>`).join("");
}

const cfg=window.HH_CONFIG||{};
const ready=cfg.url&&cfg.key&&!/VOTRE|YOUR/.test(cfg.url+cfg.key)&&window.supabase;
if(!ready){setMsg(s.notConn);setWall(s.notConnW)}
else{
  const sb=window.supabase.createClient(cfg.url,cfg.key);
  async function load(){
    const {data,error}=await sb.from("confessions").select("id,created_at,metier,metier_en,txt,txt_en,pseudo,ton,is_example,wow").order("created_at",{ascending:false}).limit(300);
    if(error){if(!all.length)setWall(s.err);return}
    all=data||[];render();
  }
  setWall(s.loading);load();send.disabled=false;
  setInterval(()=>{if(!document.hidden&&!busy)load()},60000);

  $("f").addEventListener("submit",async e=>{
    e.preventDefault();
    const metier=$("metier").value.trim(),txt=$("txt").value.trim(),pseudo=$("pseudo").value.trim();
    if(!metier||!txt){setMsg(s.miss);return}
    const last=store.get("hh-last",0);
    if(Date.now()-last<60000){setMsg(s.wait);return}
    send.disabled=true;setMsg(s.pin);
    const {error}=await sb.from("confessions").insert({metier,txt,pseudo,ton,lang});
    send.disabled=false;
    if(error){setMsg(s.err);return}
    store.set("hh-last",Date.now());$("txt").value="";setMsg(s.ok);
    await load();$("mur").scrollIntoView({behavior:"smooth"});
  });

  $("notes").addEventListener("click",async e=>{
    const w=e.target.closest(".wow"),r=e.target.closest(".rep");
    if(w&&!busy){
      busy=true;const id=w.dataset.id,on=myReacts.includes(id);
      myReacts=on?myReacts.filter(i=>i!==id):[...myReacts,id];store.set("hh-wow",myReacts);
      const n=all.find(x=>x.id===id);if(n)n.wow=Math.max(0,(Number(n.wow)||0)+(on?-1:1));
      render();const nb=document.querySelector(`.wow[data-id="${CSS.escape(id)}"]`);if(nb&&!on)nb.classList.add("pop");
      const {data,error}=await sb.rpc("react",{cid:id,delta:on?-1:1});
      if(!error&&n&&typeof data==="number"){n.wow=data;render()}
      busy=false;
    }
    if(r){
      const id=r.dataset.id;myReports=[...myReports,id];store.set("hh-rep",myReports);
      await sb.rpc("report",{cid:id});setMsg(s.reported);load();
    }
  });
}
}
