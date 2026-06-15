/* ============================================================
   DIGITAL STORE — Shared app logic (multi-page, localStorage DB)
   Loaded by every page. Each page calls boot('routeName').
   ============================================================ */

/* ---------- Star animation ---------- */
(function(){
  const c=document.getElementById('stars');if(!c)return;const x=c.getContext('2d');
  let stars=[];
  function resize(){c.width=innerWidth;c.height=innerHeight;stars=[];for(let i=0;i<160;i++)stars.push({x:Math.random()*c.width,y:Math.random()*c.height,z:Math.random()*1.5+.3,s:Math.random()*1.6+.3})}
  resize();addEventListener('resize',resize);
  (function loop(){x.clearRect(0,0,c.width,c.height);for(const st of stars){st.y+=st.z*.25;if(st.y>c.height)st.y=0;x.globalAlpha=Math.random()*.5+.5;x.fillStyle='#bfe3ff';x.beginPath();x.arc(st.x,st.y,st.s,0,7);x.fill()}requestAnimationFrame(loop)})();
})();

/* ---------- DB Layer ---------- */
const DB={
  get(k,def){try{return JSON.parse(localStorage.getItem('ds_'+k))??def}catch{return def}},
  set(k,v){localStorage.setItem('ds_'+k,JSON.stringify(v))},
};
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}

const CATEGORIES=['Men Watches','Women Watches','Mobiles','Laptops','Fashion','Shoes','Beauty','Electronics','Gaming','Sports','Home Decor','Books','Jewellery','Accessories','Kids','Others'];

function seed(){
  if(DB.get('seeded'))return;
  DB.set('users',[]);
  DB.set('settings',{
    siteName:'Digital Store',
    easypaisa:'0345-1234567',jazzcash:'0300-7654321',
    accountTitle:'Digital Store Official',bank:'Meezan Bank 0123456789001',
    whatsappContact:'923001234567',whatsappChannel:'https://whatsapp.com/channel/0029Va',
    theme:'space'
  });
  DB.set('admin',{username:'Super Admin',password:'Admin25'});
  DB.set('categories',CATEGORIES.slice());
  DB.set('plans',[
    {id:'p1',name:'Free',price:0,limit:5,desc:'Perfect to get started',active:true},
    {id:'p2',name:'Basic',price:500,limit:30,desc:'For growing sellers',active:true},
    {id:'p3',name:'Pro',price:1200,limit:100,desc:'For serious businesses',active:true},
    {id:'p4',name:'Premium',price:2000,limit:'Unlimited',desc:'No limits at all',active:true},
  ]);
  DB.set('banners',[
    {id:'b1',title:'Mega Tech Sale','sub':'Up to 60% off electronics',color:'linear-gradient(120deg,#1fb6ff,#a855f7)'},
    {id:'b2',title:'New Arrivals',sub:'Discover the future today',color:'linear-gradient(120deg,#c026ff,#ff8a00)'},
    {id:'b3',title:'Become a Seller',sub:'Start selling in minutes',color:'linear-gradient(120deg,#ff8a00,#ffd54a)'},
  ]);
  const sellerId=uid();
  const buyerId=uid();
  DB.set('users',[
    {id:sellerId,email:'seller@demo.com',password:'1234',username:'NovaTech',role:'seller',plan:'Pro',planExpiry:Date.now()+30*864e5,extraSlots:0,purchasedSlots:100,unlimited:false,freeCards:5,referralCode:'NOVA77',referredBy:null,pic:'',banned:false,storeLink:'https://novatech.shop',created:Date.now()},
    {id:buyerId,email:'buyer@demo.com',password:'1234',username:'StarBuyer',role:'buyer',plan:'Free',planExpiry:null,extraSlots:0,purchasedSlots:0,unlimited:false,freeCards:5,referralCode:'STAR22',referredBy:null,pic:'',banned:false,storeLink:'',created:Date.now()},
  ]);
  const demoProds=[
    ['Quantum Smartwatch X','Men Watches',14999,'Premium AMOLED smartwatch with AI health tracking & 14-day battery.','🟦'],
    ['Aurora Wireless Earbuds','Electronics',5999,'Active noise cancelling earbuds with spatial audio.','🎧'],
    ['Nebula Gaming Laptop','Laptops',189999,'RTX powered, 240Hz display, RGB everything.','💻'],
    ['Galaxy Pro Phone','Mobiles',129999,'200MP camera, titanium frame, 5G beast.','📱'],
    ['Stellar Running Shoes','Shoes',7499,'Lightweight carbon plate runners.','👟'],
    ['Cosmic Perfume','Beauty',3499,'Long lasting luxury fragrance.','✨'],
    ['Orbit Mechanical Keyboard','Gaming',8999,'Hot-swappable, RGB, premium switches.','⌨️'],
    ['Diamond Aura Ring','Jewellery',24999,'18k gold plated with crystal stone.','💍'],
  ];
  DB.set('products',demoProds.map((p,i)=>({id:uid(),sellerId,seller:'NovaTech',name:p[0],category:p[1],price:p[2],desc:p[3],emoji:p[4],qty:50,whatsapp:'923001234567',storeLink:'https://novatech.shop',disabled:false,created:Date.now()-i*36e5})));
  DB.set('orders',[]);DB.set('cart',{});DB.set('payments',[]);DB.set('referrals',[]);DB.set('notifications',[]);
  DB.set('seeded',true);
}
seed();
// Migration: update plan pricing to latest (runs once)
(function migratePlans(){
  if(DB.get('planVer')===2)return;
  const plans=DB.get('plans',[]);
  const fix={Basic:{price:500,limit:30},Pro:{price:1200,limit:100}};
  plans.forEach(p=>{if(fix[p.name]){p.price=fix[p.name].price;p.limit=fix[p.name].limit}});
  DB.set('plans',plans);DB.set('planVer',2);
})();
// Migration v3: admin creds → Super Admin, plan stacking fields
(function migrateV3(){
  if(DB.get('verCore')===3)return;
  DB.set('admin',{username:'Super Admin',password:'Admin25'});
  const us=DB.get('users',[]);
  us.forEach(u=>{
    if(u.purchasedSlots===undefined){
      const pl=DB.get('plans',[]).find(p=>p.name===u.plan);
      if(u.plan==='Premium'){u.unlimited=true;u.purchasedSlots=0;}
      else if(pl&&u.plan!=='Free'){u.unlimited=false;u.purchasedSlots=parseInt(pl.limit)||0;}
      else {u.unlimited=false;u.purchasedSlots=0;}
    }
  });
  DB.set('users',us);DB.set('verCore',3);
})();
// Migration v4: plan active flag + user freeCards (for Free plan enable/disable)
(function migrateV4(){
  if(DB.get('verCore4'))return;
  const plans=DB.get('plans',[]);plans.forEach(p=>{if(p.active===undefined)p.active=true});DB.set('plans',plans);
  const us=DB.get('users',[]);us.forEach(u=>{if(u.freeCards===undefined)u.freeCards=5});DB.set('users',us);
  DB.set('verCore4',true);
})();

/* ---------- Session ---------- */
let SESSION=DB.get('session',null);
let ADMIN_SESSION=DB.get('adminSession',false);
function currentUser(){if(!SESSION)return null;return DB.get('users',[]).find(u=>u.id===SESSION)||null}
function saveUser(u){const us=DB.get('users',[]);const i=us.findIndex(x=>x.id===u.id);if(i>=0)us[i]=u;DB.set('users',us)}

/* ---------- Helpers ---------- */
function rs(n){return n===0?'Free':'Rs '+Number(n).toLocaleString()}
function toast(msg,type='ok'){const t=document.createElement('div');t.className='toast glass';t.style.boxShadow=type==='err'?'0 0 20px rgba(255,60,90,.6)':'0 0 20px rgba(34,230,255,.6)';t.style.color='#fff';t.innerHTML=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),2600)}
function notify(userId,text){const n=DB.get('notifications',[]);n.unshift({id:uid(),userId,text,read:false,time:Date.now()});DB.set('notifications',n)}
const FREE_BASE=5; // default Free plan cards (when Free plan is enabled)
// Plan STACKING: total limit = user's free cards + all purchased plan cards + referral slots
function planLimit(u){
  if(u.unlimited)return Infinity;
  return (u.freeCards||0)+(u.purchasedSlots||0)+(u.extraSlots||0);
}
// Helper to build a new user, honoring the Free plan's enable/disable state
function newUserObject(email,password,username,role,referredBy){
  const freePlan=DB.get('plans',[]).find(p=>p.name==='Free');
  const freeCards=(freePlan&&freePlan.active)?(parseInt(freePlan.limit)||0):0;
  return {id:uid(),email,password,username,role,plan:'Free',planExpiry:null,
    extraSlots:0,purchasedSlots:0,unlimited:false,freeCards,
    referralCode:(username||'USER').slice(0,4).toUpperCase()+Math.floor(Math.random()*900+100),
    referredBy:referredBy||null,pic:'',banned:false,storeLink:'',created:Date.now()};
}
function userProductCount(u){return DB.get('products',[]).filter(p=>p.sellerId===u.id).length}
function remainingSlots(u){const lim=planLimit(u);if(lim===Infinity)return Infinity;return lim-userProductCount(u)}
// Free cards never expire; paid stacked cards always stay. planActive used only as a soft flag.
function planActive(u){return true}
function cartOf(uId){const c=DB.get('cart',{});return c[uId]||[]}
function setCart(uId,arr){const c=DB.get('cart',{});c[uId]=arr;DB.set('cart',c)}

/* ============================================================
   MULTI-PAGE NAVIGATION
   ============================================================ */
let route='login';
const ROUTE_FILES={login:'index.html',home:'home.html',store:'store.html',cart:'cart.html',orders:'orders.html',plans:'plans.html',profile:'profile.html',team:'team.html',notif:'notifications.html',admin:'admin.html',adminlogin:'admin.html'};
function go(r){
  if(r===route){render();return}            // same page → just refresh
  const target=ROUTE_FILES[r]||'index.html';
  const cur=(location.pathname.split('/').pop()||'index.html');
  if(target===cur){route=r;render();return} // already on that file
  location.href=target;
}
function boot(r){
  route=r;
  const userPages=['home','store','cart','orders','plans','profile','team','notif'];
  if(userPages.includes(r)&&!currentUser()){location.href='index.html';return}
  if(r==='login'){
    const urlRef=new URLSearchParams(location.search).get('ref');
    if(urlRef&&!SESSION){authMode='signup';signupStep=3;signupData.ref=urlRef.toUpperCase()}
    if(currentUser()){location.href='home.html';return}
  }
  render();
}
function render(){
  const u=currentUser();
  if(route.startsWith('admin')){renderAdmin();return}
  if(!u){renderAuth();return}
  if(u.banned){renderBanned();return}
  renderApp(u);
}

/* ============================================================
   AUTH PAGES
   ============================================================ */
let authMode='login',signupStep=1,signupData={};
function renderAuth(){
  const s=DB.get('settings',{});
  document.getElementById('app').innerHTML=`
  <div class="min-h-screen flex items-center justify-center p-4 fade">
    <div class="glass neon-border w-full max-w-md p-7 floaty">
      <div class="text-center mb-6">
        <div class="text-5xl mb-2">🚀</div>
        <h1 class="text-3xl font-black neon-text">${s.siteName||'Digital Store'}</h1>
        <p class="text-sm text-slate-400 mt-1">Your futuristic marketplace</p>
      </div>
      <div class="flex gap-2 mb-6 p-1 rounded-xl" style="background:rgba(8,6,24,.6)">
        <button onclick="authMode='login';render()" class="btn flex-1 py-2 ${authMode==='login'?'btn-grad':'btn-ghost'}">Login</button>
        <button onclick="authMode='signup';signupStep=1;render()" class="btn flex-1 py-2 ${authMode==='signup'?'btn-grad':'btn-ghost'}">Sign Up</button>
      </div>
      <div id="authForm">${authMode==='login'?loginForm():signupForm()}</div>
      <p class="text-center text-xs text-slate-500 mt-5"><a class="neon-text font-bold cursor-pointer" onclick="go('adminlogin')">Admin Panel →</a></p>
    </div>
  </div>`;
}
function loginForm(){return `
  <div class="space-y-3">
    <input id="le" class="inp" type="email" placeholder="Email" value="">
    <input id="lp" class="inp" type="password" placeholder="Password">
    <button onclick="doLogin()" class="btn btn-grad w-full py-3">Login →</button>
    <button onclick="googleLogin()" class="btn btn-ghost w-full py-3 flex items-center justify-center gap-2">
      <span style="font-weight:900">G</span> Continue with Google</button>
  </div>`;
}
function signupForm(){
  if(signupStep===1)return `
    <div class="space-y-3 fade">
      <p class="text-xs text-cyan-300 font-bold">STEP 1 / 3 — Account</p>
      <input id="se" class="inp" type="email" placeholder="Email" value="${signupData.email||''}">
      <input id="sp" class="inp" type="password" placeholder="Password" value="${signupData.password||''}">
      <input id="scp" class="inp" type="password" placeholder="Confirm Password">
      <button onclick="signupNext(1)" class="btn btn-grad w-full py-3">Next →</button>
    </div>`;
  if(signupStep===2)return `
    <div class="space-y-3 fade">
      <p class="text-xs text-cyan-300 font-bold">STEP 2 / 3 — Profile</p>
      <input id="su" class="inp" placeholder="Username" value="${signupData.username||''}">
      <p class="text-xs text-slate-400 mt-2">Select Role</p>
      <div class="flex gap-3">
        <div onclick="signupData.role='buyer';render()" class="glass flex-1 p-4 text-center cursor-pointer ${signupData.role==='buyer'?'neon-border':''}">
          <div class="text-2xl">🛍️</div><div class="font-bold mt-1">Buyer</div></div>
        <div onclick="signupData.role='seller';render()" class="glass flex-1 p-4 text-center cursor-pointer ${signupData.role==='seller'?'neon-border':''}">
          <div class="text-2xl">🏪</div><div class="font-bold mt-1">Seller</div></div>
      </div>
      <div class="flex gap-2 pt-1">
        <button onclick="signupStep=1;render()" class="btn btn-ghost flex-1 py-3">← Back</button>
        <button onclick="signupNext(2)" class="btn btn-grad flex-1 py-3">Next →</button>
      </div>
    </div>`;
  return `
    <div class="space-y-3 fade">
      <p class="text-xs text-cyan-300 font-bold">STEP 3 / 3 — Referral (optional)</p>
      <input id="sr" class="inp" placeholder="Referral Code (optional)" value="${signupData.ref||''}">
      <p class="text-xs text-slate-400">Got a friend's code? Both of you get rewards! 🎁</p>
      <div class="flex gap-2 pt-1">
        <button onclick="signupStep=2;render()" class="btn btn-ghost flex-1 py-3">← Back</button>
        <button onclick="createAccount()" class="btn btn-gold flex-1 py-3">Create Account ✓</button>
      </div>
    </div>`;
}

function doLogin(){
  const e=document.getElementById('le').value.trim(),p=document.getElementById('lp').value;
  const u=DB.get('users',[]).find(x=>x.email.toLowerCase()===e.toLowerCase()&&x.password===p);
  if(!u)return toast('Invalid credentials','err');
  if(u.banned)return toast('Account banned','err');
  SESSION=u.id;DB.set('session',u.id);go('home');
}

function googleLogin(){
  let us=DB.get('users',[]);let u=us.find(x=>x.email==='google.user@gmail.com');
  if(!u){u=newUserObject('google.user@gmail.com','','GoogleUser','buyer');us.push(u);DB.set('users',us)}
  SESSION=u.id;DB.set('session',u.id);go('home');
}

function signupNext(step){
  if(step===1){
    const e=document.getElementById('se').value.trim(),p=document.getElementById('sp').value,cp=document.getElementById('scp').value;
    if(!e||!p)return toast('Fill all fields','err');
    if(p!==cp)return toast('Passwords do not match','err');
    if(DB.get('users',[]).some(u=>u.email.toLowerCase()===e.toLowerCase()))return toast('Email already exists','err');
    signupData.email=e;signupData.password=p;signupStep=2;render();
  }else if(step===2){
    const u=document.getElementById('su').value.trim();
    if(!u)return toast('Enter username','err');
    if(!signupData.role)return toast('Select a role','err');
    signupData.username=u;signupStep=3;render();
  }
}
function createAccount(){
  signupData.ref=(document.getElementById('sr').value||'').trim().toUpperCase();
  let us=DB.get('users',[]);
  let referredBy=null;
  if(signupData.ref){const refU=us.find(u=>u.referralCode===signupData.ref);if(refU)referredBy=refU.id;else return toast('Invalid referral code','err')}
  const newU=newUserObject(signupData.email,signupData.password,signupData.username,signupData.role,referredBy);
  us.push(newU);DB.set('users',us);
  if(referredBy){
    const refs=DB.get('referrals',[]);refs.push({id:uid(),referrerId:referredBy,newUser:newU.username,time:Date.now()});DB.set('referrals',refs);
    const refU=us.find(u=>u.id===referredBy);refU.extraSlots=(refU.extraSlots||0)+1;saveUser(refU);
    notify(referredBy,'🎁 Referral reward! '+newU.username+' joined using your code. +1 free product slot!');
  }
  SESSION=newU.id;DB.set('session',newU.id);signupData={};signupStep=1;authMode='login';
  go('home');
}
function logout(){SESSION=null;DB.set('session',null);go('login')}
function renderBanned(){document.getElementById('app').innerHTML=`<div class="min-h-screen flex items-center justify-center p-4"><div class="glass neon-border p-8 text-center max-w-sm"><div class="text-5xl mb-3">⛔</div><h2 class="text-2xl font-black">Account Banned</h2><p class="text-slate-400 mt-2">Your account has been suspended by admin.</p><button onclick="logout()" class="btn btn-grad mt-5 px-6 py-2">Logout</button></div></div>`}

/* ============================================================
   MAIN APP SHELL
   ============================================================ */
function renderApp(u){
  const s=DB.get('settings',{});
  const cartCount=cartOf(u.id).reduce((a,b)=>a+b.qty,0);
  const unread=DB.get('notifications',[]).filter(n=>n.userId===u.id&&!n.read).length;
  document.getElementById('app').innerHTML=`
  <header class="sticky top-0 z-40 glass" style="border-radius:0 0 18px 18px;border-top:none">
    <div class="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
      <div class="flex items-center gap-2 cursor-pointer" onclick="go('home')">
        <div class="text-2xl floaty">🚀</div>
        <div><div class="font-black text-lg neon-text leading-none">${s.siteName||'Digital Store'}</div>
        <div class="text-[10px] text-slate-400">${u.role.toUpperCase()} • ${u.plan}</div></div>
      </div>
      <div class="flex items-center gap-1">
        <button onclick="go('store')" class="btn btn-ghost p-2.5 text-lg" title="Search">🔍</button>
        <button onclick="go('notif')" class="btn btn-ghost p-2.5 text-lg relative" title="Notifications">🔔${unread?`<span class="badge">${unread}</span>`:''}</button>
        <button onclick="go('cart')" class="btn btn-ghost p-2.5 text-lg relative" title="Cart">🛒${cartCount?`<span class="badge">${cartCount}</span>`:''}</button>
        <button onclick="go('team')" class="btn btn-ghost p-2.5 text-lg" title="Team">👥</button>
      </div>
    </div>
  </header>
  <main class="max-w-5xl mx-auto px-4 pb-28 pt-4 fade" id="main"></main>
  <nav class="fixed bottom-0 left-0 right-0 z-40 glass" style="border-radius:18px 18px 0 0">
    <div class="max-w-5xl mx-auto flex justify-around py-2">
      ${navItem('home','🏠','Home')}
      ${navItem('store','🛒','Store')}
      ${navItem('orders','📦','Orders')}
      ${navItem('plans','💳','Plans')}
      ${navItem('profile','👤','Profile')}
    </div>
  </nav>`;
  renderPage(u);
}
function navItem(r,icon,label){return `<div onclick="go('${r}')" class="navbtn ${route===r?'active':''}"><span class="text-xl">${icon}</span><span>${label}</span></div>`}

function renderPage(u){
  const m=document.getElementById('main');
  if(route==='home')m.innerHTML=pageHome(u);
  else if(route==='store')m.innerHTML=pageStore(u);
  else if(route==='cart')m.innerHTML=pageCart(u);
  else if(route==='orders')m.innerHTML=pageOrders(u);
  else if(route==='plans')m.innerHTML=pagePlans(u);
  else if(route==='profile')m.innerHTML=pageProfile(u);
  else if(route==='team')m.innerHTML=pageTeam(u);
  else if(route==='notif')m.innerHTML=pageNotif(u);
  else m.innerHTML=pageHome(u);
  if(route==='home')startBanner();
  if(route==='store')renderStoreGrid();
}

/* ---------- HOME ---------- */
let bannerIdx=0,bannerTimer=null;
function pageHome(u){
  const prods=DB.get('products',[]).filter(p=>!p.disabled);
  const featured=prods.slice(0,4),latest=[...prods].sort((a,b)=>b.created-a.created).slice(0,6);
  const myProds=userProductCount(u);
  const orders=DB.get('orders',[]).filter(o=>u.role==='seller'?o.sellerId===u.id:o.buyerId===u.id);
  const rem=remainingSlots(u);
  return `
  <div class="glass p-5 mb-4 floaty neon-border">
    <div class="flex items-center gap-3">
      <div class="text-4xl">${u.role==='seller'?'🏪':'🛍️'}</div>
      <div><h2 class="text-2xl font-black">Welcome, <span class="neon-text">${u.username}</span> 👋</h2>
      <p class="text-slate-400 text-sm">${u.email} • Plan: <b class="text-cyan-300">${u.plan}</b> ${planActive(u)?'':'<span class="text-red-400">(expired)</span>'}</p></div>
    </div>
  </div>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
    ${statCard('📦',myProds,'My Products','glow-blue')}
    ${statCard('💳',u.plan,'Current Plan','glow-purple')}
    ${statCard('🎫',rem===Infinity?'∞':rem,'Remaining Slots','glow-gold')}
    ${statCard('🧾',orders.length,'Total Orders','glow-blue')}
  </div>
  <div class="grid grid-cols-2 gap-3 mb-5">
    <div onclick="contactAdmin()" class="glass card-prod p-4 flex items-center gap-3 cursor-pointer" style="border:1px solid rgba(37,211,102,.4);box-shadow:0 0 18px rgba(37,211,102,.25)">
      <div class="text-3xl" style="filter:drop-shadow(0 0 8px #25D366)">💬</div>
      <div><div class="font-bold text-sm">Contact Admin</div><div class="text-[11px] text-slate-400">Chat on WhatsApp</div></div>
    </div>
    <div onclick="joinChannel()" class="glass card-prod p-4 flex items-center gap-3 cursor-pointer" style="border:1px solid rgba(37,211,102,.4);box-shadow:0 0 18px rgba(37,211,102,.25)">
      <div class="text-3xl" style="filter:drop-shadow(0 0 8px #25D366)">📢</div>
      <div><div class="font-bold text-sm">Join Channel</div><div class="text-[11px] text-slate-400">WhatsApp Channel</div></div>
    </div>
  </div>
  <div onclick="go('store')" class="inp mb-5 cursor-pointer flex items-center gap-2 text-slate-400">🔍 Search products, sellers, categories...</div>
  <div id="bannerBox" class="mb-6"></div>
  <button onclick="openProductModal()" class="btn btn-gold w-full py-3 mb-6">➕ Add New Product</button>
  <h3 class="text-xl font-black mb-3">⭐ Featured Products</h3>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-7">${featured.map(p=>prodCard(p,u)).join('')}</div>
  <h3 class="text-xl font-black mb-3">🆕 Latest Products</h3>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-3">${latest.map(p=>prodCard(p,u)).join('')}</div>`;
}
function statCard(icon,num,label,glow){return `<div class="glass p-4 text-center ${glow} card-prod"><div class="text-2xl mb-1">${icon}</div><div class="stat-num neon-text">${num}</div><div class="text-xs text-slate-400">${label}</div></div>`}
function contactAdmin(){
  const s=DB.get('settings',{});const num=(s.whatsappContact||'').replace(/[^0-9]/g,'');
  if(!num)return toast('Admin has not set a contact number yet','err');
  window.open(`https://wa.me/${num}?text=${encodeURIComponent('Hello Admin, I need help regarding Digital Store.')}`,'_blank');
}
function joinChannel(){
  const s=DB.get('settings',{});const link=s.whatsappChannel||'';
  if(!link)return toast('Admin has not set a channel link yet','err');
  window.open(link,'_blank');
}
function startBanner(){
  const banners=DB.get('banners',[]);
  function draw(){const box=document.getElementById('bannerBox');if(!box)return clearInterval(bannerTimer);const b=banners[bannerIdx%banners.length];
    const inner=b.img
      ? `<div onclick="go('store')" class="card-prod cursor-pointer" style="border-radius:18px;overflow:hidden;aspect-ratio:1200/500;box-shadow:0 0 30px rgba(34,230,255,.3)"><img src="${b.img}" style="width:100%;height:100%;object-fit:cover;display:block"></div>`
      : `<div class="glass p-7 relative overflow-hidden card-prod" style="background:${b.color};min-height:140px"><div class="relative z-10"><h3 class="text-2xl font-black text-white drop-shadow">${b.title}</h3><p class="text-white/90 font-semibold">${b.sub}</p><button onclick="go('store')" class="btn bg-white/20 text-white px-4 py-2 mt-3" style="border:1px solid rgba(255,255,255,.4)">Shop Now →</button></div></div>`;
    box.innerHTML=`${inner}<div class="flex gap-1 justify-center mt-2">${banners.map((_,i)=>`<span style="width:${i===bannerIdx%banners.length?'20px':'8px'};height:8px;border-radius:9px;background:${i===bannerIdx%banners.length?'var(--cyan)':'#445'};transition:.3s"></span>`).join('')}</div>`}
  clearInterval(bannerTimer);bannerIdx=0;draw();bannerTimer=setInterval(()=>{bannerIdx++;draw()},5000);
}

/* ---------- PRODUCT CARD ---------- */
const CARD_THEMES=[
  {g:'linear-gradient(135deg,#1fb6ff,#a855f7)',glow:'rgba(31,182,255,.55)'},
  {g:'linear-gradient(135deg,#c026ff,#ff5fa2)',glow:'rgba(192,38,255,.55)'},
  {g:'linear-gradient(135deg,#ff8a00,#ffd54a)',glow:'rgba(255,170,0,.55)'},
  {g:'linear-gradient(135deg,#22e6ff,#3b82f6)',glow:'rgba(34,230,255,.55)'},
  {g:'linear-gradient(135deg,#00e0a4,#22e6ff)',glow:'rgba(0,224,164,.55)'},
  {g:'linear-gradient(135deg,#ff5f6d,#ffc371)',glow:'rgba(255,95,109,.55)'},
  {g:'linear-gradient(135deg,#7b5cff,#22e6ff)',glow:'rgba(123,92,255,.55)'},
  {g:'linear-gradient(135deg,#ff3cac,#784ba0)',glow:'rgba(255,60,172,.55)'},
];
function cardTheme(p){let h=0;const k=(p.category||p.name||'x');for(let i=0;i<k.length;i++)h=(h*31+k.charCodeAt(i))>>>0;return CARD_THEMES[h%CARD_THEMES.length]}
function prodCard(p,u){
  const t=cardTheme(p);
  return `
  <div class="pcard card-prod" style="--cardgrad:${t.g};--cardglow:${t.glow}">
   <div class="pcard-inner">
    <div class="pcard-img mb-2" ${p.img?`style="--cardgrad:${t.g};padding:0"`:''}>
      <span class="pcat-tag">${p.category}</span>
      ${p.img?`<img src="${p.img}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0">`:`<span class="ico">${p.emoji||'📦'}</span>`}
      <span class="shine"></span>
    </div>
    <div class="font-bold text-sm leading-tight text-white">${p.name}</div>
    <div class="text-[11px] text-slate-400 mb-1">by ${p.seller}</div>
    <div class="price-glow mb-2">${rs(p.price)}</div>
    <p class="text-[11px] text-slate-400 mb-2" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${p.desc}</p>
    <div class="mt-auto flex gap-1">
      <button onclick="addToCart('${p.id}')" class="btn btn-ghost flex-1 py-2 text-xs">🛒 Cart</button>
      <button onclick="buyNow('${p.id}')" class="btn flex-1 py-2 text-xs" style="background:var(--cardgrad);color:#fff;box-shadow:0 0 16px var(--cardglow)">⚡ Buy</button>
    </div>
    ${u.role!=='admin'&&p.sellerId===u.id?`<div class="flex gap-1 mt-1"><button onclick="openProductModal('${p.id}')" class="btn btn-ghost flex-1 py-1.5 text-[11px]">✏️ Edit</button><button onclick="delProduct('${p.id}')" class="btn btn-ghost flex-1 py-1.5 text-[11px]" style="color:#ff7088">🗑 Del</button></div>`:''}
   </div>
  </div>`;
}

/* ---------- STORE ---------- */
let storeCat='All',storeQuery='';
function pageStore(u){
  return `
  <h2 class="text-2xl font-black mb-3">🛒 Store</h2>
  <div class="relative mb-3">
    <input id="storeSearch" class="inp" placeholder="Search product, seller or category..." value="${storeQuery}" oninput="liveSearch(this.value)">
    <div id="suggestions"></div>
  </div>
  <div class="flex gap-2 overflow-x-auto pb-2 mb-4" style="scrollbar-width:none">
    <span onclick="storeCat='All';refreshStore()" class="chip ${storeCat==='All'?'active':''}">All</span>
    ${DB.get('categories',[]).map(c=>`<span onclick="storeCat='${c}';refreshStore()" class="chip ${storeCat===c?'active':''}">${c}</span>`).join('')}
  </div>
  <button onclick="openProductModal()" class="btn btn-gold w-full py-3 mb-4">➕ Add Product</button>
  <div id="storeGrid" class="grid grid-cols-2 md:grid-cols-4 gap-3"></div>`;
}
function refreshStore(){const u=currentUser();document.getElementById('main').innerHTML=pageStore(u);renderStoreGrid();}
function renderStoreGrid(){
  const u=currentUser();let prods=DB.get('products',[]).filter(p=>!p.disabled);
  if(storeCat!=='All')prods=prods.filter(p=>p.category===storeCat);
  if(storeQuery){const q=storeQuery.toLowerCase();prods=prods.filter(p=>p.name.toLowerCase().includes(q)||p.seller.toLowerCase().includes(q)||p.category.toLowerCase().includes(q))}
  const g=document.getElementById('storeGrid');if(!g)return;
  g.innerHTML=prods.length?prods.map(p=>prodCard(p,u)).join(''):`<div class="col-span-full glass p-8 text-center text-slate-400">No products found 🔭</div>`;
}
function liveSearch(v){storeQuery=v;
  const sug=document.getElementById('suggestions');
  if(v.length>0){const q=v.toLowerCase();const matches=[...new Set(DB.get('products',[]).flatMap(p=>[p.name,p.seller,p.category]).filter(x=>x.toLowerCase().includes(q)))].slice(0,6);
    sug.innerHTML=matches.length?`<div class="glass absolute left-0 right-0 mt-1 z-30 p-1">${matches.map(m=>`<div onclick="pickSuggest('${m.replace(/'/g,"")}')" class="px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-sm">🔍 ${m}</div>`).join('')}</div>`:'';
  }else sug.innerHTML='';
  renderStoreGrid();
}
function pickSuggest(v){storeQuery=v;document.getElementById('storeSearch').value=v;document.getElementById('suggestions').innerHTML='';renderStoreGrid()}

/* ---------- PRODUCT MODAL ---------- */
function openProductModal(id){
  const u=currentUser();
  if(!planActive(u)){toast('Your plan expired. Renew to add products.','err');go('plans');return}
  const editing=id?DB.get('products',[]).find(p=>p.id===id):null;
  if(!editing){const rem=remainingSlots(u);if(rem<=0){toast('No product slots left! Upgrade plan or refer friends.','err');go('plans');return}}
  showModal(`
    <h3 class="text-xl font-black mb-3">${editing?'✏️ Edit':'➕ Add'} Product</h3>
    <div class="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
      <label class="text-xs text-slate-400">Product Image</label>
      <div id="imgPreview" class="rounded-xl overflow-hidden mb-1 flex items-center justify-center" style="aspect-ratio:4/3;background:linear-gradient(135deg,rgba(31,182,255,.15),rgba(192,38,255,.15))">
        ${editing?.img?`<img src="${editing.img}" style="width:100%;height:100%;object-fit:cover">`:`<div class="text-center text-slate-400 p-4"><div class="text-3xl mb-1">🖼</div><div class="text-xs">Upload product image</div></div>`}
      </div>
      <input type="file" accept="image/*" class="inp text-xs" onchange="previewProductImg(this)">
      <input id="pName" class="inp" placeholder="Product Name" value="${editing?.name||''}">
      <input id="pPrice" class="inp" type="number" placeholder="Price (Rs)" value="${editing?.price||''}">
      <textarea id="pDesc" class="inp" placeholder="Description" rows="2">${editing?.desc||''}</textarea>
      <input id="pQty" class="inp" type="number" placeholder="Quantity" value="${editing?.qty||1}">
      <select id="pCat" class="inp">${DB.get('categories',[]).map(c=>`<option ${editing?.category===c?'selected':''}>${c}</option>`).join('')}</select>
      <input id="pWa" class="inp" placeholder="WhatsApp Number (e.g. 923001234567)" value="${editing?.whatsapp||''}">
      <input id="pLink" class="inp" placeholder="Store Link (optional)" value="${editing?.storeLink||''}">
    </div>
    <div class="flex gap-2 mt-4">
      <button onclick="closeModal()" class="btn btn-ghost flex-1 py-2.5">Cancel</button>
      <button onclick="saveProduct('${id||''}')" class="btn btn-grad flex-1 py-2.5">${editing?'Update':'Create'} ✓</button>
    </div>`);
  window._pimg=editing?.img||'';
}
function previewProductImg(input){
  const file=input.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=e=>{window._pimg=e.target.result;document.getElementById('imgPreview').innerHTML=`<img src="${e.target.result}" style="width:100%;height:100%;object-fit:cover">`};
  reader.readAsDataURL(file);
}
function saveProduct(id){
  const u=currentUser();
  const name=document.getElementById('pName').value.trim();
  const price=+document.getElementById('pPrice').value;
  if(!name||!price)return toast('Name & price required','err');
  const data={name,price,desc:document.getElementById('pDesc').value.trim(),qty:+document.getElementById('pQty').value||1,category:document.getElementById('pCat').value,whatsapp:document.getElementById('pWa').value.trim(),storeLink:document.getElementById('pLink').value.trim(),img:window._pimg||''};
  let prods=DB.get('products',[]);
  if(id){const i=prods.findIndex(p=>p.id===id);prods[i]={...prods[i],...data};toast('Product updated ✓')}
  else{prods.unshift({id:uid(),sellerId:u.id,seller:u.username,disabled:false,created:Date.now(),...data});toast('Product created 🚀')}
  DB.set('products',prods);closeModal();render();
}
function delProduct(id){if(!confirm('Delete this product?'))return;DB.set('products',DB.get('products',[]).filter(p=>p.id!==id));toast('Deleted');render()}

/* ---------- CART ---------- */
function addToCart(pid){
  const u=currentUser();let cart=cartOf(u.id);
  const ex=cart.find(c=>c.pid===pid);
  if(ex)ex.qty++;else cart.push({pid,qty:1});
  setCart(u.id,cart);toast('Added to cart 🛒');render();
}
function buyNow(pid){
  const p=DB.get('products',[]).find(x=>x.id===pid);const u=currentUser();
  const orders=DB.get('orders',[]);
  orders.unshift({id:uid(),buyerId:u.id,buyer:u.username,sellerId:p.sellerId,seller:p.seller,product:p.name,price:p.price,qty:1,status:'pending',time:Date.now()});
  DB.set('orders',orders);
  notify(p.sellerId,'🆕 New order: '+p.name+' from '+u.username);
  const msg=encodeURIComponent(`Hello,\n\nI want to buy this product.\n\nProduct:\n${p.name}\n\nPrice:\n${rs(p.price)}`);
  window.open(`https://wa.me/${p.whatsapp||'923001234567'}?text=${msg}`,'_blank');
  toast('Order placed! Opening WhatsApp 📲');
}
function pageCart(u){
  const cart=cartOf(u.id);
  if(!cart.length)return `<h2 class="text-2xl font-black mb-4">🛍 Cart</h2><div class="glass p-10 text-center text-slate-400"><div class="text-5xl mb-2">🛒</div>Your cart is empty</div>`;
  const items=cart.map(c=>({...c,p:DB.get('products',[]).find(x=>x.id===c.pid)})).filter(i=>i.p);
  const total=items.reduce((a,b)=>a+b.p.price*b.qty,0);
  return `
  <div class="flex items-center justify-between mb-4"><h2 class="text-2xl font-black">🛍 Cart</h2>
  <button onclick="clearCart()" class="btn btn-ghost px-3 py-1.5 text-xs">🗑 Clear</button></div>
  <div class="space-y-3">${items.map(i=>`
    <div class="glass p-3 flex items-center gap-3">
      <div class="text-3xl">${i.p.emoji||'📦'}</div>
      <div class="flex-1"><div class="font-bold text-sm">${i.p.name}</div><div class="text-cyan-300 font-black text-sm">${rs(i.p.price)}</div></div>
      <div class="flex items-center gap-2">
        <button onclick="cartQty('${i.pid}',-1)" class="btn btn-ghost w-8 h-8">−</button>
        <span class="font-bold w-5 text-center">${i.qty}</span>
        <button onclick="cartQty('${i.pid}',1)" class="btn btn-ghost w-8 h-8">+</button>
      </div>
      <button onclick="removeCart('${i.pid}')" class="btn btn-ghost px-2 py-2" style="color:#ff7088">✕</button>
    </div>`).join('')}</div>
  <div class="glass neon-border p-4 mt-4 flex items-center justify-between">
    <div><div class="text-slate-400 text-xs">Total</div><div class="text-2xl font-black neon-text">${rs(total)}</div></div>
    <button onclick="checkoutCart()" class="btn btn-gold px-5 py-3">📲 WhatsApp Checkout</button>
  </div>`;
}
function cartQty(pid,d){const u=currentUser();let cart=cartOf(u.id);const it=cart.find(c=>c.pid===pid);it.qty+=d;if(it.qty<1)it.qty=1;setCart(u.id,cart);render()}
function removeCart(pid){const u=currentUser();setCart(u.id,cartOf(u.id).filter(c=>c.pid!==pid));toast('Removed');render()}
function clearCart(){const u=currentUser();setCart(u.id,[]);render()}
function checkoutCart(){
  const u=currentUser();const cart=cartOf(u.id);const items=cart.map(c=>({...c,p:DB.get('products',[]).find(x=>x.id===c.pid)})).filter(i=>i.p);
  const orders=DB.get('orders',[]);
  items.forEach(i=>{orders.unshift({id:uid(),buyerId:u.id,buyer:u.username,sellerId:i.p.sellerId,seller:i.p.seller,product:i.p.name,price:i.p.price,qty:i.qty,status:'pending',time:Date.now()});notify(i.p.sellerId,'🆕 New order: '+i.p.name+' x'+i.qty)});
  DB.set('orders',orders);
  let msg='Hello,\n\nI want to buy these products:\n\n'+items.map(i=>`• ${i.p.name} x${i.qty} = ${rs(i.p.price*i.qty)}`).join('\n')+`\n\nTotal: ${rs(items.reduce((a,b)=>a+b.p.price*b.qty,0))}`;
  window.open(`https://wa.me/${items[0].p.whatsapp||'923001234567'}?text=${encodeURIComponent(msg)}`,'_blank');
  setCart(u.id,[]);toast('Orders placed! 📲');render();
}

/* ---------- ORDERS ---------- */
let orderTab='pending';
function pageOrders(u){
  const all=DB.get('orders',[]).filter(o=>u.role==='seller'?o.sellerId===u.id:o.buyerId===u.id);
  const tabs=u.role==='seller'?['new','pending','completed']:['pending','completed'];
  const filtered=all.filter(o=>orderTab==='new'?o.status==='pending':o.status===orderTab);
  return `
  <h2 class="text-2xl font-black mb-3">📦 Orders</h2>
  <div class="flex gap-2 mb-4">${tabs.map(t=>`<button onclick="switchOrderTab('${t}')" class="btn ${(orderTab===t)?'btn-grad':'btn-ghost'} px-4 py-2 capitalize text-sm">${t}</button>`).join('')}</div>
  <div id="orderList">${orderList(filtered,u)}</div>`;
}
function switchOrderTab(t){orderTab=t;render()}
function orderList(orders,u){
  if(!orders.length)return `<div class="glass p-10 text-center text-slate-400"><div class="text-4xl mb-2">📭</div>No orders here</div>`;
  return `<div class="space-y-3">${orders.map(o=>`
    <div class="glass p-4">
      <div class="flex justify-between items-start">
        <div><div class="font-bold">${o.product} <span class="text-slate-400 text-xs">x${o.qty}</span></div>
        <div class="text-xs text-slate-400">${u.role==='seller'?'Buyer: '+o.buyer:'Seller: '+o.seller} • ${new Date(o.time).toLocaleDateString()}</div></div>
        <div class="text-right"><div class="text-cyan-300 font-black">${rs(o.price*o.qty)}</div>
        <span class="chip ${o.status==='completed'?'active':''} text-[10px] mt-1 inline-block">${o.status}</span></div>
      </div>
      ${u.role==='seller'&&o.status==='pending'?`<button onclick="completeOrder('${o.id}')" class="btn btn-grad w-full py-2 mt-2 text-sm">✓ Mark Completed</button>`:''}
    </div>`).join('')}</div>`;
}
function completeOrder(id){const o=DB.get('orders',[]);const i=o.findIndex(x=>x.id===id);o[i].status='completed';DB.set('orders',o);notify(o[i].buyerId,'✅ Order completed: '+o[i].product);toast('Order completed ✓');render()}

/* ---------- PLANS ---------- */
function pagePlans(u){
  const plans=DB.get('plans',[]).filter(p=>p.active!==false);
  const rem=remainingSlots(u);
  const total=u.unlimited?'∞':planLimit(u);
  return `
  <h2 class="text-2xl font-black mb-3">💳 Subscription Plans</h2>
  <div class="glass neon-border p-4 mb-4 flex flex-wrap gap-4 justify-between">
    <div><div class="text-xs text-slate-400">Total Card Limit</div><div class="text-xl font-black neon-text">${total}</div></div>
    <div><div class="text-xs text-slate-400">Remaining Slots</div><div class="text-xl font-black text-cyan-300">${rem===Infinity?'∞':rem}</div></div>
    <div><div class="text-xs text-slate-400">Latest Plan</div><div class="text-xl font-black text-orange-300">${u.plan}</div></div>
  </div>
  <div class="glass p-3 mb-5 text-sm" style="background:rgba(0,224,164,.08);border:1px solid rgba(0,224,164,.3)">
    ✅ <b>Plans stack up!</b> Free (${FREE_BASE}) ${u.purchasedSlots?`+ Purchased (${u.purchasedSlots})`:''} ${u.extraSlots?`+ Referral (${u.extraSlots})`:''} = <b class="text-cyan-300">${u.unlimited?'Unlimited':planLimit(u)+' cards'}</b>. Buying a paid plan <b>adds</b> cards — it never removes your existing ones.
  </div>
  <div class="grid md:grid-cols-2 gap-4">${plans.map(p=>`
    <div class="glass card-prod p-5 relative">
      <h3 class="text-xl font-black neon-text">${p.name}</h3>
      <div class="text-3xl font-black my-2">${p.price===0?'Free':'Rs '+p.price}<span class="text-sm text-slate-400 font-normal">${p.price>0?'/mo':''}</span></div>
      <p class="text-slate-400 text-sm mb-1">${p.desc}</p>
      <div class="text-cyan-300 font-bold mb-4">🎫 ${p.limit==='Unlimited'?'Unlimited':'+'+p.limit} Cards ${p.price>0?'• 30 Days':'• Always included'}</div>
      ${p.price===0?`<button class="btn btn-ghost w-full py-3" disabled>✓ Always Included</button>`:`<button onclick="openPlanModal('${p.id}')" class="btn w-full py-3" style="${planBtnStyle(p.name)}">Buy ${p.name} (+${p.limit==='Unlimited'?'∞':p.limit}) →</button>`}
    </div>`).join('')}</div>`;
}
function planBtnStyle(name){
  const styles={
    Basic:'background:linear-gradient(120deg,#ff2e2e,#ff8a00);color:#fff;box-shadow:0 0 22px rgba(255,90,0,.7);',
    Pro:'background:linear-gradient(120deg,#ffe000,#00e676);color:#082b12;box-shadow:0 0 22px rgba(120,230,80,.7);',
    Premium:'background:linear-gradient(120deg,#1fb6ff,#a855f7);color:#fff;box-shadow:0 0 22px rgba(120,80,255,.7);'
  };
  return (styles[name]||'background:linear-gradient(120deg,#ff8a00,#ffd54a);color:#1a1200;box-shadow:0 0 22px rgba(255,170,0,.6);')+'animation:planPulse 2.2s ease-in-out infinite;';
}
function openPlanModal(planId){
  const plan=DB.get('plans',[]).find(p=>p.id===planId);const u=currentUser();const s=DB.get('settings',{});
  if(!plan||plan.active===false){toast('This plan is currently unavailable','err');return;}
  if(plan.price===0){toast('Free plan is always included 🎁');return;}
  showModal(`
    <h3 class="text-xl font-black mb-1">Buy ${plan.name} Plan</h3>
    <p class="text-slate-400 text-sm mb-3">Rs ${plan.price}/month • adds ${plan.limit} cards (stacks on top)</p>
    <div class="glass p-3 mb-3 text-sm space-y-1" style="background:rgba(255,170,0,.08)">
      <div class="font-bold text-orange-300 mb-1">💰 Admin Payment Details</div>
      <div>Easypaisa: <b>${s.easypaisa}</b></div>
      <div>JazzCash: <b>${s.jazzcash}</b></div>
      <div>Account Title: <b>${s.accountTitle}</b></div>
      <div>Bank: <b>${s.bank}</b></div>
    </div>
    <div class="space-y-2">
      <input id="payName" class="inp" placeholder="Your Username" value="${u.username}">
      <input id="payAcc" class="inp" placeholder="Your Account Number *">
      <input id="payWa" class="inp" placeholder="Your WhatsApp Number *">
      <input id="payTxn" class="inp" placeholder="Transaction ID *">
      <label class="text-xs text-slate-400">Payment Screenshot *</label>
      <div id="payShotPreview" class="rounded-xl overflow-hidden flex items-center justify-center" style="aspect-ratio:4/3;background:linear-gradient(135deg,rgba(31,182,255,.12),rgba(192,38,255,.12))">
        <div class="text-center text-slate-400 p-3"><div class="text-2xl mb-1">🧾</div><div class="text-xs">Upload payment screenshot</div></div>
      </div>
      <input type="file" accept="image/*" class="inp text-xs" onchange="previewPayShot(this)">
    </div>
    <div class="flex gap-2 mt-4">
      <button onclick="closeModal()" class="btn btn-ghost flex-1 py-2.5">Cancel</button>
      <button onclick="submitPayment('${planId}')" class="btn btn-grad flex-1 py-2.5">Confirm Request ✓</button>
    </div>`);
  window._payshot='';
}
function previewPayShot(input){
  const file=input.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=e=>{window._payshot=e.target.result;document.getElementById('payShotPreview').innerHTML=`<img src="${e.target.result}" style="width:100%;height:100%;object-fit:cover">`};
  reader.readAsDataURL(file);
}
function submitPayment(planId){
  const plan=DB.get('plans',[]).find(p=>p.id===planId);const u=currentUser();
  const acc=document.getElementById('payAcc').value.trim();
  const wa=document.getElementById('payWa').value.trim();
  const txn=document.getElementById('payTxn').value.trim();
  if(!acc||!wa||!txn)return toast('Fill account number, WhatsApp number & transaction ID','err');
  if(!window._payshot)return toast('Please upload payment screenshot','err');
  const pays=DB.get('payments',[]);
  pays.unshift({id:uid(),userId:u.id,username:u.username,plan:plan.name,planId,txn,account:acc,whatsapp:wa,screenshot:window._payshot,amount:plan.price,status:'pending',time:Date.now()});
  DB.set('payments',pays);
  notify(u.id,'⏳ Plan request for '+plan.name+' submitted. Awaiting admin approval.');
  closeModal();toast('Request sent to admin! 🎫');render();
}

/* ---------- PROFILE ---------- */
function pageProfile(u){
  const myProds=userProductCount(u);
  return `
  <h2 class="text-2xl font-black mb-4">👤 Profile</h2>
  <div class="glass neon-border p-5 text-center mb-4 floaty">
    <div class="text-6xl mb-2">${u.pic||(u.role==='seller'?'🏪':'🧑‍🚀')}</div>
    <h3 class="text-2xl font-black neon-text">${u.username}</h3>
    <p class="text-slate-400 text-sm">${u.email}</p>
    <span class="chip active inline-block mt-2">${u.role.toUpperCase()}</span>
  </div>
  <div class="grid grid-cols-2 gap-3 mb-4">
    ${statCard('💳',u.plan,'Plan','glow-purple')}
    ${statCard('📦',myProds,'Products','glow-blue')}
  </div>
  <div class="glass p-4 mb-4 space-y-2 text-sm">
    <div class="flex justify-between"><span class="text-slate-400">Store Link</span><span>${u.storeLink||'—'}</span></div>
    <div class="flex justify-between"><span class="text-slate-400">Referral Code</span><span class="text-cyan-300 font-bold">${u.referralCode}</span></div>
    <div class="flex justify-between"><span class="text-slate-400">Plan Status</span><span>${planActive(u)?'<span class="text-green-400">Active</span>':'<span class="text-red-400">Expired</span>'}</span></div>
    <div class="flex justify-between"><span class="text-slate-400">Member Since</span><span>${new Date(u.created).toLocaleDateString()}</span></div>
  </div>
  <div class="space-y-2">
    <button onclick="openEditProfile()" class="btn btn-grad w-full py-3">✏️ Edit Profile</button>
    <button onclick="openChangePass()" class="btn btn-ghost w-full py-3">🔑 Change Password</button>
    <button onclick="logout()" class="btn btn-ghost w-full py-3" style="color:#ff7088">🚪 Logout</button>
  </div>`;
}
function openEditProfile(){
  const u=currentUser();const pics=['🧑‍🚀','🏪','😎','👨‍💻','👩‍💼','🦸','🤖','👽'];
  showModal(`<h3 class="text-xl font-black mb-3">✏️ Edit Profile</h3>
    <div class="space-y-2">
      <label class="text-xs text-slate-400">Avatar</label>
      <div class="flex flex-wrap gap-1">${pics.map(p=>`<span onclick="window._ppic='${p}';document.querySelectorAll('.av-opt').forEach(x=>x.classList.remove('bg-white/15'));event.target.classList.add('bg-white/15')" class="av-opt text-2xl p-1.5 rounded-lg cursor-pointer hover:bg-white/10 ${u.pic===p?'bg-white/15':''}">${p}</span>`).join('')}</div>
      <input id="epUser" class="inp" placeholder="Username" value="${u.username}">
      <input id="epStore" class="inp" placeholder="Store Link" value="${u.storeLink||''}">
    </div>
    <div class="flex gap-2 mt-4"><button onclick="closeModal()" class="btn btn-ghost flex-1 py-2.5">Cancel</button><button onclick="saveProfile()" class="btn btn-grad flex-1 py-2.5">Save ✓</button></div>`);
  window._ppic=u.pic;
}
function saveProfile(){const u=currentUser();u.username=document.getElementById('epUser').value.trim()||u.username;u.storeLink=document.getElementById('epStore').value.trim();if(window._ppic)u.pic=window._ppic;saveUser(u);closeModal();toast('Profile updated ✓');render()}
function openChangePass(){showModal(`<h3 class="text-xl font-black mb-3">🔑 Change Password</h3>
  <div class="space-y-2"><input id="cpOld" type="password" class="inp" placeholder="Current Password"><input id="cpNew" type="password" class="inp" placeholder="New Password"></div>
  <div class="flex gap-2 mt-4"><button onclick="closeModal()" class="btn btn-ghost flex-1 py-2.5">Cancel</button><button onclick="changePass()" class="btn btn-grad flex-1 py-2.5">Update ✓</button></div>`)}
function changePass(){const u=currentUser();if(document.getElementById('cpOld').value!==u.password)return toast('Wrong current password','err');const n=document.getElementById('cpNew').value;if(!n)return toast('Enter new password','err');u.password=n;saveUser(u);closeModal();toast('Password changed ✓')}

/* ---------- TEAM / REFERRAL ---------- */
function pageTeam(u){
  const refs=DB.get('referrals',[]).filter(r=>r.referrerId===u.id);
  const base=location.origin+location.pathname.replace(/[^\/]*$/,'')+'index.html';
  const link=base+'?ref='+u.referralCode;
  return `
  <h2 class="text-2xl font-black mb-3">👥 Team & Referrals</h2>
  <div class="glass neon-border p-5 mb-4 text-center floaty">
    <div class="text-4xl mb-2">🎁</div>
    <p class="text-slate-300">Invite friends — earn <b class="text-cyan-300">1 free product slot</b> per successful referral!</p>
  </div>
  <div class="grid grid-cols-3 gap-3 mb-4">
    ${statCard('👥',refs.length,'Referrals','glow-blue')}
    ${statCard('🎫',u.extraSlots||0,'Earned Slots','glow-gold')}
    ${statCard('✨',u.referralCode,'Your Code','glow-purple')}
  </div>
  <div class="glass p-4 mb-4">
    <div class="text-xs text-slate-400 mb-1">Your Referral Link</div>
    <div class="flex gap-2">
      <input id="refLink" class="inp text-xs" value="${link}" readonly>
      <button onclick="copyRef()" class="btn btn-grad px-4">📋 Copy</button>
    </div>
  </div>
  <h3 class="font-black mb-2">Referral History</h3>
  ${refs.length?`<div class="space-y-2">${refs.map(r=>`<div class="glass p-3 flex justify-between items-center"><span>🧑‍🚀 ${r.newUser} joined</span><span class="text-xs text-green-400">+1 slot • ${new Date(r.time).toLocaleDateString()}</span></div>`).join('')}</div>`:`<div class="glass p-8 text-center text-slate-400">No referrals yet. Share your link! 🚀</div>`}`;
}
function copyRef(){const i=document.getElementById('refLink');i.select();navigator.clipboard.writeText(i.value);toast('Link copied! 📋')}

/* ---------- NOTIFICATIONS ---------- */
function pageNotif(u){
  let ns=DB.get('notifications',[]);
  const mine=ns.filter(n=>n.userId===u.id);
  ns.forEach(n=>{if(n.userId===u.id)n.read=true});DB.set('notifications',ns);
  return `<h2 class="text-2xl font-black mb-4">🔔 Notifications</h2>
  ${mine.length?`<div class="space-y-2">${mine.map(n=>`<div class="glass p-4"><div class="text-sm">${n.text}</div><div class="text-[11px] text-slate-500 mt-1">${new Date(n.time).toLocaleString()}</div></div>`).join('')}</div>`:`<div class="glass p-10 text-center text-slate-400"><div class="text-4xl mb-2">🔕</div>No notifications</div>`}`;
}

/* ============================================================
   MODAL SYSTEM
   ============================================================ */
function showModal(html){let m=document.getElementById('modal');if(!m){m=document.createElement('div');m.id='modal';document.body.appendChild(m)}m.innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="glass neon-border p-5 w-full max-w-md fade" style="max-height:90vh;overflow-y:auto">${html}</div></div>`}
function closeModal(){const m=document.getElementById('modal');if(m)m.innerHTML=''}

/* ============================================================
   ADMIN PANEL
   ============================================================ */
let adminPage='dashboard';
function renderAdmin(){
  if(route==='adminlogin'||!ADMIN_SESSION){renderAdminLogin();return}
  renderAdminShell();
}
function renderAdminLogin(){
  document.getElementById('app').innerHTML=`
  <div class="min-h-screen flex items-center justify-center p-4 fade">
    <div class="glass neon-border w-full max-w-sm p-7 floaty">
      <div class="text-center mb-6"><div class="text-5xl">👑</div><h1 class="text-2xl font-black neon-text mt-2">Admin Panel</h1><p class="text-xs text-slate-400">Secure Login</p></div>
      <div class="space-y-3">
        <input id="au" class="inp" placeholder="Username" value="">
        <input id="ap" class="inp" type="password" placeholder="Password">
        <button onclick="adminLogin()" class="btn btn-grad w-full py-3">Login →</button>
        <button onclick="go('login')" class="btn btn-ghost w-full py-2.5 text-sm">← Back to Store</button>
      </div>
      <p class="text-center text-[11px] text-slate-600 mt-4">🔒 Authorized personnel only</p>
    </div>
  </div>`;
}
function adminLogin(){
  const a=DB.get('admin',{});
  if(document.getElementById('au').value===a.username&&document.getElementById('ap').value===a.password){
    ADMIN_SESSION=true;DB.set('adminSession',true);route='admin';adminPage='dashboard';toast('Welcome, Admin 👑');render();
  }else toast('Invalid admin credentials','err');
}
function adminLogout(){ADMIN_SESSION=false;DB.set('adminSession',false);route='adminlogin';render()}
function ago(p){adminPage=p;sidebarOpen=false;renderAdminShell()}
let sidebarOpen=false;
function toggleSidebar(){sidebarOpen=!sidebarOpen;document.getElementById('adminSidebar').style.left=sidebarOpen?'0':'';document.getElementById('sideOverlay').style.display=sidebarOpen?'block':'none'}
function renderAdminShell(){
  const s=DB.get('settings',{});
  const menu=[['dashboard','📊','Dashboard'],['users','👤','Users'],['products','🛒','Products'],['orders','📦','Orders'],['payments','🧾','Payments'],['plans','💳','Plans'],['categories','🏷','Categories'],['banners','🖼','Banners'],['links','🔗','Links'],['payset','💰','Payment Settings'],['settings','⚙️','Settings']];
  const pendingPay=DB.get('payments',[]).filter(p=>p.status==='pending').length;
  const navHTML=menu.map(m=>`<div onclick="ago('${m[0]}')" class="flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer text-sm ${adminPage===m[0]?'btn-grad':'hover:bg-white/5'}">${m[1]} ${m[2]} ${m[0]==='payments'&&pendingPay?`<span class="badge" style="position:static;margin-left:auto">${pendingPay}</span>`:''}</div>`).join('');
  document.getElementById('app').innerHTML=`
  <div class="flex min-h-screen">
    <div id="sideOverlay" onclick="toggleSidebar()" style="display:none;position:fixed;inset:0;background:rgba(2,1,12,.6);backdrop-filter:blur(3px);z-index:60"></div>
    <aside id="adminSidebar" class="glass admin-sidebar p-3" style="width:240px;border-radius:0 18px 18px 0">
      <div class="flex items-center gap-2 mb-5 px-2 pt-2">
        <span class="text-2xl">👑</span><div class="font-black neon-text">Admin Panel</div>
        <button onclick="toggleSidebar()" class="md:hidden ml-auto btn btn-ghost px-2 py-1 text-sm">✕</button>
      </div>
      <nav class="space-y-1">${navHTML}</nav>
      <button onclick="adminLogout()" class="btn btn-ghost w-full py-2.5 mt-5 text-sm" style="color:#ff7088">🚪 Logout</button>
    </aside>
    <div class="flex-1 min-w-0">
      <header class="glass md:hidden flex items-center gap-3 p-3 mb-3 sticky top-0 z-40" style="border-radius:0 0 16px 16px">
        <button onclick="toggleSidebar()" class="btn btn-grad px-3 py-2 text-lg">☰</button>
        <div class="font-black neon-text">👑 Admin Panel</div>
        <button onclick="adminLogout()" class="btn btn-ghost px-3 py-2 text-sm ml-auto">🚪</button>
      </header>
      <main class="p-4 max-w-5xl fade" id="adminMain"></main>
    </div>
  </div>`;
  renderAdminPage();
}
function renderAdminPage(){
  const m=document.getElementById('adminMain');
  const fn={dashboard:adminDashboard,users:adminUsers,products:adminProducts,orders:adminOrders,payments:adminPayments,plans:adminPlans,categories:adminCategories,banners:adminBanners,links:adminLinks,payset:adminPaySettings,settings:adminSettings,
    det_users:detUsers,det_sellers:detSellers,det_buyers:detBuyers,det_products:detProducts,det_orders:detOrders,det_revenue:detRevenue,det_pending:detPending,det_categories:detCategories}[adminPage];
  m.innerHTML=fn?fn():adminDashboard();
}
function dashCard(icon,num,label,glow,key){return `<div onclick="ago('${key}')" class="glass p-4 text-center ${glow} card-prod cursor-pointer" style="position:relative">
  <div class="text-2xl mb-1">${icon}</div><div class="stat-num neon-text">${num}</div><div class="text-xs text-slate-400">${label}</div>
  <div class="text-[10px] text-cyan-300 mt-1 font-bold">View ›</div></div>`}
function adminDashboard(){
  const users=DB.get('users',[]),prods=DB.get('products',[]),orders=DB.get('orders',[]),pays=DB.get('payments',[]);
  const sellers=users.filter(u=>u.role==='seller').length,buyers=users.filter(u=>u.role==='buyer').length;
  const revenue=pays.filter(p=>p.status==='approved').reduce((a,b)=>a+b.amount,0);
  const pending=pays.filter(p=>p.status==='pending').length;
  return `<h2 class="text-2xl font-black mb-1">📊 Dashboard</h2>
  <p class="text-slate-400 text-sm mb-4">Tap any box to view full details</p>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
    ${dashCard('👥',users.length,'Total Users','glow-blue','det_users')}
    ${dashCard('🏪',sellers,'Sellers','glow-purple','det_sellers')}
    ${dashCard('🛍️',buyers,'Buyers','glow-gold','det_buyers')}
    ${dashCard('📦',prods.length,'Products','glow-blue','det_products')}
    ${dashCard('🧾',orders.length,'Orders','glow-purple','det_orders')}
    ${dashCard('💰','Rs '+revenue.toLocaleString(),'Revenue','glow-gold','det_revenue')}
    ${dashCard('⏳',pending,'Pending Requests','glow-blue','det_pending')}
    ${dashCard('🏷',DB.get('categories',[]).length,'Categories','glow-purple','det_categories')}
  </div>
  <div class="glass p-4 mt-5">
    <h3 class="font-black mb-2">Recent Orders</h3>
    <table><tr><th>Product</th><th>Buyer</th><th>Amount</th><th>Status</th></tr>
    ${orders.slice(0,6).map(o=>`<tr><td>${o.product}</td><td>${o.buyer}</td><td>${rs(o.price*o.qty)}</td><td>${o.status}</td></tr>`).join('')||'<tr><td colspan=4 class="text-slate-400">No orders</td></tr>'}</table>
  </div>`;
}
function detBack(title){return `<button onclick="ago('dashboard')" class="btn btn-ghost px-3 py-2 text-sm mb-3">← Back to Dashboard</button><h2 class="text-2xl font-black mb-4">${title}</h2>`}
function isPaid(u){return u.plan!=='Free' && u.planExpiry && u.planExpiry>Date.now()}
function detUsers(){
  const users=DB.get('users',[]);
  const premium=users.filter(isPaid);
  const free=users.filter(u=>!isPaid(u));
  const row=(u,tag,color)=>`<div class="glass p-3 flex items-center justify-between mb-2">
    <div class="flex items-center gap-3"><span class="text-2xl">${u.pic||(u.role==='seller'?'🏪':'🧑‍🚀')}</span>
    <div><div class="font-bold">${u.banned?'⛔ ':''}${u.username}</div><div class="text-[11px] text-slate-400">${u.email} • ${u.role}</div></div></div>
    <div class="text-right"><span class="chip text-[10px]" style="background:${color};color:#fff;border:none">${tag}</span><div class="text-[11px] text-cyan-300 mt-1">${u.plan}</div></div></div>`;
  return `${detBack('👥 Total Users ('+users.length+')')}
  <div class="grid md:grid-cols-2 gap-4">
    <div><h3 class="font-black mb-2 text-orange-300">⭐ Premium / Active Users (${premium.length})</h3>
      ${premium.map(u=>row(u,'ACTIVE USER','linear-gradient(120deg,#ff8a00,#ffd54a)')).join('')||'<div class="glass p-5 text-center text-slate-400">No active users</div>'}</div>
    <div><h3 class="font-black mb-2 text-cyan-300">🆓 Free Users (${free.length})</h3>
      ${free.map(u=>row(u,'FREE USER','linear-gradient(120deg,#1fb6ff,#a855f7)')).join('')||'<div class="glass p-5 text-center text-slate-400">No free users</div>'}</div>
  </div>`;
}
function detSellers(){
  const sellers=DB.get('users',[]).filter(u=>u.role==='seller');
  return `${detBack('🏪 Sellers ('+sellers.length+')')}
  <div class="glass p-3 overflow-x-auto"><table><tr><th>Seller</th><th>Email</th><th>Plan</th><th>Status</th><th>Products</th></tr>
  ${sellers.map(u=>`<tr><td>${u.username}</td><td>${u.email}</td><td>${u.plan}</td><td>${isPaid(u)?'<span class="text-orange-300 font-bold">Active</span>':'<span class="text-cyan-300">Free</span>'}</td><td>${userProductCount(u)}</td></tr>`).join('')||'<tr><td colspan=5 class="text-slate-400">No sellers</td></tr>'}</table></div>`;
}
function detBuyers(){
  const buyers=DB.get('users',[]).filter(u=>u.role==='buyer');
  return `${detBack('🛍️ Buyers ('+buyers.length+')')}
  <div class="glass p-3 overflow-x-auto"><table><tr><th>Buyer</th><th>Email</th><th>Plan</th><th>Orders</th></tr>
  ${buyers.map(u=>{const oc=DB.get('orders',[]).filter(o=>o.buyerId===u.id).length;return `<tr><td>${u.username}</td><td>${u.email}</td><td>${u.plan}</td><td>${oc}</td></tr>`}).join('')||'<tr><td colspan=4 class="text-slate-400">No buyers</td></tr>'}</table></div>`;
}
function detProducts(){
  const prods=DB.get('products',[]);
  return `${detBack('📦 Products ('+prods.length+')')}
  <div class="grid grid-cols-2 md:grid-cols-4 gap-3">${prods.map(p=>prodCard(p,{role:'admin'})).join('')||'<div class="glass p-5 text-center text-slate-400 col-span-full">No products</div>'}</div>`;
}
function detOrders(){
  const orders=DB.get('orders',[]);
  return `${detBack('🧾 Orders ('+orders.length+')')}
  <div class="glass p-3 overflow-x-auto"><table><tr><th>Product</th><th>Buyer</th><th>Seller</th><th>Amount</th><th>Status</th></tr>
  ${orders.map(o=>`<tr><td>${o.product}</td><td>${o.buyer}</td><td>${o.seller}</td><td>${rs(o.price*o.qty)}</td><td><span class="chip ${o.status==='completed'?'active':''} text-[10px]">${o.status}</span></td></tr>`).join('')||'<tr><td colspan=5 class="text-slate-400">No orders</td></tr>'}</table></div>`;
}
function detRevenue(){
  const approved=DB.get('payments',[]).filter(p=>p.status==='approved');
  const total=approved.reduce((a,b)=>a+b.amount,0);
  return `${detBack('💰 Revenue (Rs '+total.toLocaleString()+')')}
  <div class="glass neon-border p-4 mb-4 text-center"><div class="text-xs text-slate-400">Total Earned Revenue</div><div class="text-3xl font-black neon-text">Rs ${total.toLocaleString()}</div></div>
  <div class="glass p-3 overflow-x-auto"><table><tr><th>User</th><th>Plan</th><th>Amount</th><th>Txn ID</th><th>Date</th></tr>
  ${approved.map(p=>`<tr><td>${p.username}</td><td>${p.plan}</td><td>Rs ${p.amount}</td><td>${p.txn}</td><td>${new Date(p.time).toLocaleDateString()}</td></tr>`).join('')||'<tr><td colspan=5 class="text-slate-400">No revenue yet</td></tr>'}</table></div>`;
}
function detPending(){
  const pending=DB.get('payments',[]).filter(p=>p.status==='pending');
  return `${detBack('⏳ Pending Plan Requests ('+pending.length+')')}
  <button onclick="ago('payments')" class="btn btn-grad px-4 py-2 mb-3 text-sm">Go to Payments Manager →</button>
  <div class="glass p-3 overflow-x-auto"><table><tr><th>User</th><th>Plan</th><th>Txn ID</th><th>Amount</th><th>Actions</th></tr>
  ${pending.map(p=>`<tr><td>${p.username}</td><td>${p.plan}</td><td>${p.txn}</td><td>Rs ${p.amount}</td><td class="flex gap-1"><button onclick="approvePay('${p.id}');ago('det_pending')" class="btn btn-grad px-2 py-1 text-xs">✓</button><button onclick="rejectPay('${p.id}');ago('det_pending')" class="btn btn-ghost px-2 py-1 text-xs" style="color:#ff7088">✕</button></td></tr>`).join('')||'<tr><td colspan=5 class="text-slate-400">No pending requests</td></tr>'}</table></div>`;
}
function detCategories(){
  const cats=DB.get('categories',[]);
  return `${detBack('🏷 Categories ('+cats.length+')')}
  <button onclick="ago('categories')" class="btn btn-grad px-4 py-2 mb-3 text-sm">Manage Categories →</button>
  <div class="flex flex-wrap gap-2">${cats.map(c=>{const cnt=DB.get('products',[]).filter(p=>p.category===c).length;return `<div class="chip active">${c} <b>(${cnt})</b></div>`}).join('')}</div>`;
}
let userSearch='';
function adminUsers(){
  let users=DB.get('users',[]);
  if(userSearch)users=users.filter(u=>u.username.toLowerCase().includes(userSearch.toLowerCase())||u.email.toLowerCase().includes(userSearch.toLowerCase()));
  const plans=DB.get('plans',[]);
  return `<h2 class="text-2xl font-black mb-4">👤 User Management</h2>
  <input class="inp mb-3" placeholder="🔍 Search users..." value="${userSearch}" oninput="userSearch=this.value;document.getElementById('adminMain').innerHTML=adminUsers()" autofocus>
  <div class="glass p-3 overflow-x-auto"><table>
    <tr><th>User</th><th>Email</th><th>Role</th><th>Plan</th><th>Actions</th></tr>
    ${users.map(u=>`<tr>
      <td>${u.banned?'⛔ ':''}${u.username}</td><td>${u.email}</td><td>${u.role}</td>
      <td><select onchange="adminSetPlan('${u.id}',this.value)" class="inp" style="padding:4px 8px;font-size:12px;width:auto">${plans.map(p=>`<option ${u.plan===p.name?'selected':''}>${p.name}</option>`).join('')}</select></td>
      <td class="flex gap-1 flex-wrap"><button onclick="adminBan('${u.id}')" class="btn btn-ghost px-2 py-1 text-xs">${u.banned?'Unban':'Ban'}</button><button onclick="adminDelUser('${u.id}')" class="btn btn-ghost px-2 py-1 text-xs" style="color:#ff7088">Del</button></td>
    </tr>`).join('')}
  </table></div>`;
}
function adminSetPlan(id,plan){
  const us=DB.get('users',[]);const u=us.find(x=>x.id===id);
  const pl=DB.get('plans',[]).find(x=>x.name===plan);
  if(u.purchasedSlots===undefined)u.purchasedSlots=0;
  if(plan==='Free'){/* Free is always included; no cards removed */}
  else if(pl){if(pl.limit==='Unlimited')u.unlimited=true;else u.purchasedSlots+=parseInt(pl.limit)||0;u.planExpiry=Date.now()+30*864e5;}
  u.plan=plan;DB.set('users',us);
  notify(id,'👑 Admin granted you the '+plan+' plan. Cards added!');toast('Plan cards added')
}
function adminBan(id){const us=DB.get('users',[]);const u=us.find(x=>x.id===id);u.banned=!u.banned;DB.set('users',us);renderAdminPage()}
function adminDelUser(id){if(!confirm('Delete user?'))return;DB.set('users',DB.get('users',[]).filter(u=>u.id!==id));renderAdminPage();toast('User deleted')}
let prodSearch='';
function adminProducts(){
  let prods=DB.get('products',[]);
  if(prodSearch)prods=prods.filter(p=>p.name.toLowerCase().includes(prodSearch.toLowerCase()));
  return `<h2 class="text-2xl font-black mb-4">🛒 Product Management</h2>
  <input class="inp mb-3" placeholder="🔍 Search products..." value="${prodSearch}" oninput="prodSearch=this.value;document.getElementById('adminMain').innerHTML=adminProducts()">
  <div class="glass p-3 overflow-x-auto"><table>
    <tr><th>Product</th><th>Seller</th><th>Price</th><th>Status</th><th>Actions</th></tr>
    ${prods.map(p=>`<tr><td>${p.emoji||'📦'} ${p.name}</td><td>${p.seller}</td><td>${rs(p.price)}</td><td>${p.disabled?'🔴 Disabled':'🟢 Active'}</td>
    <td class="flex gap-1"><button onclick="adminToggleProd('${p.id}')" class="btn btn-ghost px-2 py-1 text-xs">${p.disabled?'Enable':'Disable'}</button><button onclick="adminDelProd('${p.id}')" class="btn btn-ghost px-2 py-1 text-xs" style="color:#ff7088">Del</button></td></tr>`).join('')}
  </table></div>`;
}
function adminToggleProd(id){const ps=DB.get('products',[]);const p=ps.find(x=>x.id===id);p.disabled=!p.disabled;DB.set('products',ps);renderAdminPage()}
function adminDelProd(id){if(!confirm('Delete product?'))return;DB.set('products',DB.get('products',[]).filter(p=>p.id!==id));renderAdminPage();toast('Deleted')}
function adminOrders(){
  const orders=DB.get('orders',[]);
  return `<h2 class="text-2xl font-black mb-4">📦 Order Management</h2>
  <div class="glass p-3 overflow-x-auto"><table>
    <tr><th>Product</th><th>Buyer</th><th>Seller</th><th>Amount</th><th>Status</th><th>Action</th></tr>
    ${orders.map(o=>`<tr><td>${o.product}</td><td>${o.buyer}</td><td>${o.seller}</td><td>${rs(o.price*o.qty)}</td>
    <td><select onchange="adminOrderStatus('${o.id}',this.value)" class="inp" style="padding:4px;font-size:12px;width:auto"><option ${o.status==='pending'?'selected':''}>pending</option><option ${o.status==='completed'?'selected':''}>completed</option></select></td>
    <td><button onclick="adminCompleteOrder('${o.id}')" class="btn btn-grad px-2 py-1 text-xs">✓ Done</button></td></tr>`).join('')||'<tr><td colspan=6 class="text-slate-400">No orders</td></tr>'}
  </table></div>`;
}
function adminOrderStatus(id,st){const o=DB.get('orders',[]);o.find(x=>x.id===id).status=st;DB.set('orders',o);toast('Status updated')}
function adminCompleteOrder(id){const o=DB.get('orders',[]);const ord=o.find(x=>x.id===id);ord.status='completed';DB.set('orders',o);notify(ord.buyerId,'✅ Order completed: '+ord.product);renderAdminPage();toast('Marked completed')}
function adminPayments(){
  const pays=DB.get('payments',[]);
  if(!pays.length)return `<h2 class="text-2xl font-black mb-4">🧾 Payment Requests</h2><div class="glass p-10 text-center text-slate-400"><div class="text-4xl mb-2">📭</div>No payment requests yet</div>`;
  const statusColor={pending:'#ffb02e',approved:'#22e6a0',rejected:'#ff5f6d'};
  return `<h2 class="text-2xl font-black mb-1">🧾 Payment Requests</h2>
  <p class="text-slate-400 text-sm mb-4">Verify each request — check screenshot, account & WhatsApp before approving.</p>
  <div class="grid md:grid-cols-2 gap-4">${pays.map(p=>`
    <div class="glass p-4" style="border-left:4px solid ${statusColor[p.status]}">
      <div class="flex justify-between items-start mb-3">
        <div><div class="font-black text-lg">${p.username}</div><div class="text-xs text-slate-400">${new Date(p.time).toLocaleString()}</div></div>
        <span class="chip text-[10px]" style="background:${statusColor[p.status]};color:#0a0820;border:none;font-weight:800">${p.status.toUpperCase()}</span>
      </div>
      <div class="space-y-1.5 text-sm mb-3">
        <div class="flex justify-between"><span class="text-slate-400">Plan</span><b class="text-cyan-300">${p.plan} • Rs ${p.amount}</b></div>
        <div class="flex justify-between"><span class="text-slate-400">Transaction ID</span><b>${p.txn}</b></div>
        <div class="flex justify-between"><span class="text-slate-400">Account Number</span><b>${p.account||'—'}</b></div>
        <div class="flex justify-between items-center"><span class="text-slate-400">WhatsApp</span>
          ${p.whatsapp?`<a href="https://wa.me/${p.whatsapp.replace(/[^0-9]/g,'')}" target="_blank" class="font-bold" style="color:#25D366">💬 ${p.whatsapp}</a>`:'<b>—</b>'}</div>
      </div>
      <div class="text-xs text-slate-400 mb-1">Payment Screenshot</div>
      ${p.screenshot
        ? `<img src="${p.screenshot}" onclick="viewShot('${p.id}')" class="rounded-xl cursor-pointer w-full" style="max-height:220px;object-fit:cover;border:1px solid rgba(120,140,255,.25)" title="Click to enlarge">`
        : `<div class="glass p-4 text-center text-slate-500 text-xs">No screenshot uploaded</div>`}
      ${p.status==='pending'?`<div class="flex gap-2 mt-3">
        <button onclick="approvePay('${p.id}')" class="btn btn-grad flex-1 py-2.5 text-sm">✓ Approve</button>
        <button onclick="rejectPay('${p.id}')" class="btn btn-ghost flex-1 py-2.5 text-sm" style="color:#ff7088">✕ Reject</button>
      </div>`:''}
    </div>`).join('')}</div>`;
}
function viewShot(id){
  const p=DB.get('payments',[]).find(x=>x.id===id);if(!p||!p.screenshot)return;
  showModal(`<h3 class="font-black mb-3">🧾 Payment Screenshot — ${p.username}</h3>
    <img src="${p.screenshot}" class="rounded-xl w-full mb-3">
    <button onclick="closeModal()" class="btn btn-grad w-full py-2.5">Close</button>`);
}
function approvePay(id){
  const pays=DB.get('payments',[]);const p=pays.find(x=>x.id===id);p.status='approved';DB.set('payments',pays);
  const us=DB.get('users',[]);const u=us.find(x=>x.id===p.userId);
  const plan=DB.get('plans',[]).find(x=>x.name===p.plan);
  // PLAN STACKING — add cards on top, never remove Free or previous plans
  if(plan){
    if(plan.limit==='Unlimited'){u.unlimited=true;}
    else{u.purchasedSlots=(u.purchasedSlots||0)+(parseInt(plan.limit)||0);}
  }
  u.plan=p.plan; // latest purchased plan name (for display)
  u.planExpiry=Date.now()+30*864e5;
  if(u.purchasedSlots===undefined)u.purchasedSlots=0;
  DB.set('users',us);
  const totalTxt=u.unlimited?'Unlimited':(FREE_BASE+(u.purchasedSlots||0)+(u.extraSlots||0))+' total cards';
  notify(p.userId,'✅ Plan Approved! '+p.plan+' cards added. You now have '+totalTxt+'.');
  renderAdminPage();toast('Approved & cards added ✓');
}
function rejectPay(id){const pays=DB.get('payments',[]);const p=pays.find(x=>x.id===id);p.status='rejected';DB.set('payments',pays);notify(p.userId,'❌ Plan request for '+p.plan+' was rejected.');renderAdminPage();toast('Rejected')}
function adminPlans(){
  const plans=DB.get('plans',[]);
  return `<h2 class="text-2xl font-black mb-4">💳 Plan Management</h2>
  <button onclick="addPlan()" class="btn btn-gold px-4 py-2 mb-3">➕ Add Plan</button>
  <p class="text-slate-400 text-sm mb-3">Enable or disable any plan. Disabling <b>Free</b> means new users won't get free cards. Disabling a paid plan hides it from buyers.</p>
  <div class="grid md:grid-cols-2 gap-3">${plans.map(p=>`
    <div class="glass p-4" style="${p.active===false?'opacity:.6;border:1px solid rgba(255,90,90,.4)':''}">
      <div class="flex justify-between items-center">
        <h3 class="font-black neon-text">${p.name} ${p.active===false?'<span class="text-[10px] text-red-400 align-middle">(DISABLED)</span>':'<span class="text-[10px] text-green-400 align-middle">(ENABLED)</span>'}</h3>
        <button onclick="delPlan('${p.id}')" class="btn btn-ghost px-2 py-1 text-xs" style="color:#ff7088">Del</button>
      </div>
      <div class="space-y-2 mt-2">
        <input id="pl_name_${p.id}" class="inp" value="${p.name}">
        <input id="pl_price_${p.id}" class="inp" type="number" value="${p.price}">
        <input id="pl_limit_${p.id}" class="inp" value="${p.limit}">
        <input id="pl_desc_${p.id}" class="inp" value="${p.desc}">
        <div class="flex gap-2">
          <button onclick="savePlan('${p.id}')" class="btn btn-grad flex-1 py-2 text-sm">Save</button>
          <button onclick="togglePlan('${p.id}')" class="btn ${p.active===false?'btn-gold':'btn-ghost'} flex-1 py-2 text-sm">${p.active===false?'✓ Enable':'⛔ Disable'}</button>
        </div>
      </div>
    </div>`).join('')}</div>`;
}
function togglePlan(id){const plans=DB.get('plans',[]);const p=plans.find(x=>x.id===id);p.active=(p.active===false);DB.set('plans',plans);renderAdminPage();toast('Plan '+(p.active?'enabled':'disabled')+' ✓')}
function savePlan(id){const plans=DB.get('plans',[]);const p=plans.find(x=>x.id===id);p.name=document.getElementById('pl_name_'+id).value;p.price=+document.getElementById('pl_price_'+id).value;p.limit=document.getElementById('pl_limit_'+id).value;p.desc=document.getElementById('pl_desc_'+id).value;DB.set('plans',plans);toast('Plan saved')}
function addPlan(){const plans=DB.get('plans',[]);plans.push({id:uid(),name:'New Plan',price:100,limit:10,desc:'Custom plan',active:true});DB.set('plans',plans);renderAdminPage()}
function delPlan(id){DB.set('plans',DB.get('plans',[]).filter(p=>p.id!==id));renderAdminPage()}
function adminCategories(){
  const cats=DB.get('categories',[]);
  return `<h2 class="text-2xl font-black mb-4">🏷 Category Management</h2>
  <div class="flex gap-2 mb-3"><input id="newCat" class="inp" placeholder="New category name"><button onclick="addCat()" class="btn btn-gold px-4">➕ Add</button></div>
  <div class="flex flex-wrap gap-2">${cats.map((c,i)=>`<div class="chip active flex items-center gap-2">${c} <span onclick="delCat(${i})" class="cursor-pointer" style="color:#fff">✕</span></div>`).join('')}</div>`;
}
function addCat(){const v=document.getElementById('newCat').value.trim();if(!v)return;const c=DB.get('categories',[]);c.push(v);DB.set('categories',c);renderAdminPage();toast('Category added')}
function delCat(i){const c=DB.get('categories',[]);c.splice(i,1);DB.set('categories',c);renderAdminPage()}
function adminBanners(){
  const banners=DB.get('banners',[]);
  return `<h2 class="text-2xl font-black mb-1">🖼 Banner Management</h2>
  <p class="text-slate-400 text-sm mb-3">Upload banner image in <b class="text-cyan-300">1200 × 500</b> size. It will auto-show on the website Home page.</p>
  <button onclick="addBanner()" class="btn btn-gold px-4 py-2 mb-3">➕ Add Banner</button>
  <div class="space-y-3">${banners.map((b,i)=>`
    <div class="glass p-4" style="border-left:5px solid var(--cyan)">
      <div class="rounded-lg mb-2 overflow-hidden flex items-center justify-center" style="aspect-ratio:1200/500;${b.img?`background:#000`:`background:${b.color}`}">
        ${b.img?`<img src="${b.img}" style="width:100%;height:100%;object-fit:cover">`:`<div class="text-center text-white/70 p-4"><div class="text-3xl mb-1">🖼</div><div class="text-sm">No image — upload below (1200×500)</div></div>`}
      </div>
      <label class="text-xs text-slate-400">Banner Image (1200×500)</label>
      <input type="file" accept="image/*" class="inp text-xs mb-2" onchange="uploadBanner('${b.id}',this)">
      <div class="flex gap-2">
        ${b.img?`<button onclick="removeBannerImg('${b.id}')" class="btn btn-ghost flex-1 py-2 text-sm">🗑 Remove Image</button>`:''}
        <button onclick="moveBanner(${i},-1)" class="btn btn-ghost px-3" ${i===0?'disabled':''}>↑</button>
        <button onclick="moveBanner(${i},1)" class="btn btn-ghost px-3" ${i===banners.length-1?'disabled':''}>↓</button>
        <button onclick="delBanner('${b.id}')" class="btn btn-ghost px-3" style="color:#ff7088">Del</button>
      </div></div>`).join('')}</div>`;
}
function uploadBanner(id,input){
  const file=input.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=e=>{const b=DB.get('banners',[]);const x=b.find(y=>y.id===id);x.img=e.target.result;DB.set('banners',b);renderAdminPage();toast('Banner image uploaded ✓')};
  reader.readAsDataURL(file);
}
function removeBannerImg(id){const b=DB.get('banners',[]);const x=b.find(y=>y.id===id);x.img=null;DB.set('banners',b);renderAdminPage();toast('Image removed')}
const BCOLORS=['linear-gradient(120deg,#1fb6ff,#a855f7)','linear-gradient(120deg,#c026ff,#ff8a00)','linear-gradient(120deg,#ff8a00,#ffd54a)','linear-gradient(120deg,#22e6ff,#c026ff)'];
function addBanner(){const b=DB.get('banners',[]);b.push({id:uid(),title:'New Banner',sub:'Edit me',color:BCOLORS[b.length%BCOLORS.length]});DB.set('banners',b);renderAdminPage()}
function moveBanner(i,d){const b=DB.get('banners',[]);const j=i+d;if(j<0||j>=b.length)return;[b[i],b[j]]=[b[j],b[i]];DB.set('banners',b);renderAdminPage()}
function delBanner(id){DB.set('banners',DB.get('banners',[]).filter(b=>b.id!==id));renderAdminPage()}
function adminLinks(){
  const s=DB.get('settings',{});
  return `<h2 class="text-2xl font-black mb-1">🔗 Links & Contact</h2>
  <p class="text-slate-400 text-sm mb-4">These connect directly to the website Dashboard buttons.</p>
  <div class="glass p-5 max-w-md space-y-4">
    <div>
      <label class="text-xs text-slate-400">📲 Admin WhatsApp Contact Number</label>
      <input id="set_wa" class="inp" placeholder="e.g. 923001234567 (with country code)" value="${s.whatsappContact||''}">
      <p class="text-[11px] text-slate-500 mt-1">User taps "Contact Admin" on dashboard → opens this WhatsApp number.</p>
    </div>
    <div>
      <label class="text-xs text-slate-400">📢 WhatsApp Channel Link</label>
      <input id="set_wc" class="inp" placeholder="https://whatsapp.com/channel/xxxx" value="${s.whatsappChannel||''}">
      <p class="text-[11px] text-slate-500 mt-1">User taps "Join Channel" on dashboard → opens this channel link.</p>
    </div>
    <button onclick="saveLinks()" class="btn btn-grad w-full py-3">Save Links ✓</button>
  </div>`;
}
function saveLinks(){
  const s=DB.get('settings',{});
  s.whatsappContact=document.getElementById('set_wa').value.trim().replace(/[^0-9]/g,'');
  s.whatsappChannel=document.getElementById('set_wc').value.trim();
  DB.set('settings',s);toast('Links saved ✓');
}
function adminPaySettings(){
  const s=DB.get('settings',{});
  return `<h2 class="text-2xl font-black mb-4">💰 Payment Settings</h2>
  <div class="glass p-5 max-w-md space-y-3">
    <div><label class="text-xs text-slate-400">Easypaisa Number</label><input id="set_ep" class="inp" value="${s.easypaisa}"></div>
    <div><label class="text-xs text-slate-400">JazzCash Number</label><input id="set_jc" class="inp" value="${s.jazzcash}"></div>
    <div><label class="text-xs text-slate-400">Account Title</label><input id="set_at" class="inp" value="${s.accountTitle}"></div>
    <div><label class="text-xs text-slate-400">Bank Account</label><input id="set_bk" class="inp" value="${s.bank}"></div>
    <button onclick="savePaySet()" class="btn btn-grad w-full py-3">Save Settings ✓</button>
  </div>`;
}
function savePaySet(){const s=DB.get('settings',{});s.easypaisa=document.getElementById('set_ep').value;s.jazzcash=document.getElementById('set_jc').value;s.accountTitle=document.getElementById('set_at').value;s.bank=document.getElementById('set_bk').value;DB.set('settings',s);toast('Payment settings saved ✓')}
function adminSettings(){
  const s=DB.get('settings',{});const a=DB.get('admin',{});
  return `<h2 class="text-2xl font-black mb-4">⚙️ Admin Settings</h2>
  <div class="grid md:grid-cols-2 gap-4">
    <div class="glass p-5 space-y-3">
      <h3 class="font-black">Website</h3>
      <div><label class="text-xs text-slate-400">Website Name</label><input id="set_sn" class="inp" value="${s.siteName}"></div>
      <button onclick="saveSiteName()" class="btn btn-grad w-full py-2.5">Save Website</button>
    </div>
    <div class="glass p-5 space-y-3">
      <h3 class="font-black">Admin Credentials</h3>
      <div><label class="text-xs text-slate-400">Username</label><input id="set_au" class="inp" value="${a.username}"></div>
      <div><label class="text-xs text-slate-400">New Password</label><input id="set_ap" class="inp" type="password" placeholder="Leave blank to keep"></div>
      <button onclick="saveAdminCreds()" class="btn btn-grad w-full py-2.5">Update Credentials</button>
    </div>
  </div>`;
}
function saveSiteName(){const s=DB.get('settings',{});s.siteName=document.getElementById('set_sn').value;DB.set('settings',s);toast('Website name saved ✓')}
function saveAdminCreds(){const a=DB.get('admin',{});a.username=document.getElementById('set_au').value;const p=document.getElementById('set_ap').value;if(p)a.password=p;DB.set('admin',a);toast('Admin credentials updated ✓')}
