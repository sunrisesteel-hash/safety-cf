const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let D, tab='Stock', edit=null;
const icon=v=>/\.(png|jpe?g|webp|svg)$/i.test(v)?`<img src="${esc(v)}" alt="">`:esc(v);
const DESK={APD:'Stok dan peminjaman',APAR:'Tabung pemadam','P3K':'Kotak dan stok','Safety Permit':'Izin kerja',Accident:'Laporan insiden',Training:'Catatan pelatihan',Reminder:'Jadwal pengingat'};
const inp=(n,l,t='text')=>`<label>${l}<input name="${n}" type="${t}" min="1" required></label>`;
const sel=(n,l,o)=>`<label>${l}<select name="${n}">${o.map(x=>Array.isArray(x)?`<option value="${x[0]}">${esc(x[1])}</option>`:`<option>${x}</option>`).join('')}</select></label>`;
const table=(h,r)=>`<div class="overflow-x-auto"><table class="w-full"><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${r.join('')||'<tr><td>Belum ada data</td></tr>'}</table></div>`;
const tr=(a,extra='')=>`<tr>${a.map(x=>`<td>${esc(x)}</td>`).join('')}${extra&&`<td>${extra}</td>`}</tr>`;
const acts=(type,id)=>D.me.role=='admin'?`<button data-edit="${type}:${id}">✏️</button> <button data-del="${type}:${id}">🗑️</button>`:'';
const list={stock:()=>D.stock,request:()=>D.request,item:()=>D.items,user:()=>D.users,menu:()=>D.menus};
const REP={stock:['Histori Input Stock',['tanggal','barang','jumlah','kondisi']],request:['Histori Peminjaman/Pengembalian',['tanggal','peminjam','barang','jumlah','aksi','kondisi']]};
async function api(url,body){
  const res=await fetch('/api/'+url,body&&{method:'POST',body:JSON.stringify(body)});
  const r=await res.json();
  if(!r.ok){if(res.status==401&&url!='login'){$('#app').hidden=true;$('#login').hidden=false}throw new Error(r.error)}
  return r.data;
}
async function load(){
  try{D=await api('data');$('#login').hidden=true;$('#app').hidden=false;draw()}
  catch(e){$('#login').hidden=false;$('#lerr').textContent=e.message=='Silakan login'?'':e.message}
}
const menus=()=>[...CONFIG.menu.filter(m=>m.nama!='Lainnya'),...D.menus];
function nav(){
  const q=$('#search').value.toLowerCase();
  $('#nav').innerHTML=menus().map((m,i)=>[m,i]).filter(([m])=>m.nama.toLowerCase().includes(q)).map(([m,i])=>`<button class="tile" data-i="${i}"><span class="ic">${icon(m.icon)}</span><span class="min-w-0"><b class="block text-sm">${esc(m.nama)}</b><small class="opacity-75">${esc(m.deskripsi||DESK[m.nama]||'')} →</small></span></button>`).join('');
}
function draw(){
  const role=D.me.role, admin=role=='admin';
  if(role=='user') tab='List'; else if(!admin&&['User','Menu'].includes(tab)) tab='Stock';
  $('#who').textContent=D.me.username+' ('+role+')';$('#new').hidden=role=='user';
  const tabs=role=='user'?['List']:['Stock','Request','List',...(admin?['User','Menu']:[])];
  const ic={Stock:'📦',Request:'🔄',List:'📊',User:'👥',Menu:'🧩'};
  $('#side').innerHTML=tabs.map(t=>`<button data-tab="${t}" title="${t}" class="${t==tab?'on':''}">${ic[t]}</button>`).join('');
  nav();
  const max=Math.max(1,...D.items.map(i=>+i.stok_baik+ +i.stok_rusak));
  $('#summary').innerHTML='<h2 class="mb-2">Stok APD (baik / rusak)</h2>'+(D.items.map(i=>`<div class="text-sm my-2">${esc(i.nama)}: ${i.stok_baik} / ${i.stok_rusak}<div class="h-2 rounded bg-white/10 flex overflow-hidden"><div class="bg-cyan-300" style="width:${i.stok_baik/max*100}%"></div><div class="bg-fuchsia-400" style="width:${i.stok_rusak/max*100}%"></div></div></div>`).join('')||'Belum ada barang');
  let h=`<h2 class="text-xl">${['User','Menu'].includes(tab)?'Kelola '+tab:'APD '+tab}</h2>`;
  if(tab=='List') h+=Object.entries(REP).map(([key,[title]])=>`<section class="card" data-rep="${key}"><h2>${title}</h2><div class="grid grid-cols-2 md:grid-cols-4 gap-2 my-2">${sel('barang','Barang',['Semua',...D.items.map(i=>esc(i.nama))])}<label>Bulan<input type="month" name="bulan"></label><label>Dari<input type="date" name="dari"></label><label>Sampai<input type="date" name="sampai"></label></div><button data-x="xlsx">Excel</button> <button data-x="pdf">PDF</button><div class="out"></div></section>`).join('');
  else{
    const form=(type,fields)=>`<form class="card grid md:grid-cols-3 gap-3" data-type="${type}">${fields}<input type="hidden" name="id"><button class="gold">Simpan</button><button type="button" data-cancel>Batal</button></form>`;
    const items=D.items.map(i=>[i.id,i.nama]), k=sel('kondisi','Kondisi',['Baik','Rusak']);
    if(tab=='User') h+=form('user',inp('username','Username')+'<label>Password (kosongkan bila tidak diganti)<input name="password" type="password" autocomplete="new-password"></label>'+sel('role','Tipe',['user','operator','admin']))+`<div class="card">${table(['Username','Tipe','Aksi'],D.users.map(u=>tr([u.username,u.role],acts('user',u.id))))}</div>`;
    else if(tab=='Menu') h+=form('menu',inp('nama','Nama Menu')+'<label>Deskripsi<input name="deskripsi"></label><label>Icon (emoji)<input name="icon"></label><label>Link https (opsional)<input name="link"></label>')+`<div class="card">${table(['Icon','Nama','Aksi'],D.menus.map(m=>tr([m.icon,m.nama],acts('menu',m.id))))}</div>`;
    else{
      const req=tab=='Request', type=req?'request':'stock', head=REP[type][1];
      h+=form(type,inp('tanggal','Tanggal','date')+(req?inp('peminjam','Nama Peminjam'):'')+sel('item_id','Nama Barang',items)+inp('jumlah','Jumlah','number')+(req?sel('aksi','Aksi',['Peminjaman','Pengembalian']):'')+k);
      h+=`<div class="card">${table([...head,''],D[type].slice(0,20).map(r=>tr(head.map(c=>r[c]),acts(type,r.id)||' ')))}</div>`;
      if(admin&&!req) h+=form('item',inp('nama','Nama Barang / Kategori'))+`<div class="card">${table(['Barang','Aksi'],D.items.map(i=>tr([i.nama],acts('item',i.id))))}</div>`;
    }
  }
  $('#main').innerHTML=h;document.querySelectorAll('[data-rep]').forEach(render);
}
function rows(s){
  const v=n=>s.querySelector(`[name=${n}]`).value;
  return D[s.dataset.rep].filter(r=>(v('barang')=='Semua'||r.barang==v('barang'))&&(!v('bulan')||r.tanggal.startsWith(v('bulan')))&&(!v('dari')||r.tanggal>=v('dari'))&&(!v('sampai')||r.tanggal<=v('sampai'))).map(r=>REP[s.dataset.rep][1].map(c=>r[c]));
}
function render(s){const c=REP[s.dataset.rep][1];s.querySelector('.out').innerHTML=table(c,rows(s).map(r=>tr(r)))}
const go=t=>{tab=t;draw();$('#main').scrollIntoView({behavior:'smooth'})};
$('#side').onclick=e=>{const t=e.target.dataset.tab;if(t)go(t)};
$('#new').onclick=()=>go('Stock');
$('#search').oninput=nav;
$('#nav').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;const m=menus()[b.dataset.i];$('#msg').textContent='';if(m.aktif)go(D.me.role=='user'?'List':'Stock');else if(m.link)open(m.link,'_blank','noopener');else $('#msg').textContent=m.nama+' segera hadir'};
$('#out').onclick=async()=>{await api('logout',{});location.reload()};
$('#login').onsubmit=async e=>{e.preventDefault();try{await api('login',Object.fromEntries(new FormData(e.target)));e.target.reset();await load()}catch(err){$('#lerr').textContent=err.message}};
$('#main').onchange=e=>{const s=e.target.closest('[data-rep]');if(s)render(s)};
$('#main').onclick=async e=>{
  const {x,edit:ed,del}=e.target.dataset;
  if('cancel' in e.target.dataset) return draw();
  if(ed){const [type,id]=ed.split(':'),row=list[type]().find(r=>r.id==id),f=$(`#main form[data-type=${type}]`);for(const [k,v] of Object.entries(row))if(f.elements[k])f.elements[k].value=v;f.scrollIntoView({behavior:'smooth'});return}
  if(del){const [type,id]=del.split(':');if(e.target.textContent!='Yakin?'){e.target.textContent='Yakin?';return}try{await api('data',{type,id,del:true});await load();$('#msg').textContent='Terhapus'}catch(err){$('#msg').textContent=err.message}return}
  if(!x)return;
  const s=e.target.closest('[data-rep]'),[title,head]=REP[s.dataset.rep],body=rows(s);
  if(x=='xlsx'){const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([head,...body]),'Data');XLSX.writeFile(wb,title.replace('/','-')+'.xlsx')}
  else{const d=new jspdf.jsPDF();d.text(title,14,15);d.autoTable({head:[head],body,startY:20});d.save(title.replace('/','-')+'.pdf')}
};
$('#main').onsubmit=async e=>{
  e.preventDefault();const f=e.target,b=f.querySelector('.gold');b.disabled=true;
  try{await api('data',{type:f.dataset.type,...Object.fromEntries(new FormData(f))});await load();$('#msg').textContent='Tersimpan'}
  catch(err){$('#msg').textContent=err.message;b.disabled=false}
};
$('#logo').innerHTML=icon(CONFIG.logo);$('#sapaan').textContent=CONFIG.sapaan;$('#sub').textContent=CONFIG.subjudul;
load();
