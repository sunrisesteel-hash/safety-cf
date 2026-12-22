const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let D, tab='Stock';
$('#nav').innerHTML=['APD','APAR','P3K','Safety Permit','Accident','Training','Reminder'].map((m,i)=>`<button class="${i?'opacity-50':'on'}" ${i?'disabled title="Tahap berikutnya"':''}>${m}</button>`).join('');
const inp=(n,l,t='text')=>`<label>${l}<input name="${n}" type="${t}" min="1" required></label>`;
const sel=(n,l,o)=>`<label>${l}<select name="${n}">${o.map(x=>Array.isArray(x)?`<option value="${x[0]}">${esc(x[1])}</option>`:`<option>${x}</option>`).join('')}</select></label>`;
const table=(h,r)=>`<div class="overflow-x-auto"><table class="w-full"><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${r.map(a=>`<tr>${a.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')||'<tr><td>Belum ada data</td></tr>'}</table></div>`;
const REP={stock:['Histori Input Stock',['tanggal','barang','jumlah','kondisi']],request:['Histori Peminjaman/Pengembalian',['tanggal','peminjam','barang','jumlah','aksi','kondisi']]};
async function api(body){
  const r=await fetch('/api/apd',body&&{method:'POST',body:JSON.stringify(body)}).then(r=>r.json());
  if(!r.ok) throw new Error(r.error); return r.data;
}
async function load(){ try{D=await api();draw()}catch(e){$('#msg').textContent=e.message} }
function draw(){
  const items=D.items.map(i=>[i.id,i.nama]), k=sel('kondisi','Kondisi',['Baik','Rusak']), common=inp('tanggal','Tanggal','date');
  let h=['Stock','Request','List'].map(t=>`<button data-tab="${t}" class="${t==tab?'on':''}">APD ${t}</button>`).join(' ');
  if(tab=='List') h+=Object.entries(REP).map(([key,[title]])=>`<section class="card" data-rep="${key}"><h2 class="text-xl">${title}</h2><div class="grid grid-cols-2 md:grid-cols-4 gap-2 my-2">${sel('barang','Barang',['Semua',...D.items.map(i=>esc(i.nama))])}<label>Bulan<input type="month" name="bulan"></label><label>Dari<input type="date" name="dari"></label><label>Sampai<input type="date" name="sampai"></label></div><button data-x="xlsx">Excel</button> <button data-x="pdf">PDF</button><div class="out"></div></section>`).join('');
  else {
    const req=tab=='Request';
    h+=`<form class="card grid md:grid-cols-3 gap-3" data-type="${req?'request':'stock'}">${common}${req?inp('peminjam','Nama Peminjam'):''}${sel('item_id','Nama Barang',items)}${inp('jumlah','Jumlah','number')}${req?sel('aksi','Aksi',['Peminjaman','Pengembalian']):''}${k}<button class="gold">Simpan</button></form>`;
    if(!req) h+=`<form class="card flex gap-2" data-type="item"><input name="nama" placeholder="Tambah nama barang" required><button>Tambah</button></form>`;
    h+=`<div class="card">${table(['Barang','Stok Baik','Stok Rusak'],D.items.map(i=>[i.nama,i.stok_baik,i.stok_rusak]))}</div>`;
  }
  $('#main').innerHTML=h; document.querySelectorAll('[data-rep]').forEach(render);
}
function rows(s){
  const v=n=>s.querySelector(`[name=${n}]`).value;
  return D[s.dataset.rep].filter(r=>(v('barang')=='Semua'||r.barang==v('barang'))&&(!v('bulan')||r.tanggal.startsWith(v('bulan')))&&(!v('dari')||r.tanggal>=v('dari'))&&(!v('sampai')||r.tanggal<=v('sampai'))).map(r=>REP[s.dataset.rep][1].map(c=>r[c]));
}
function render(s){const c=REP[s.dataset.rep][1];s.querySelector('.out').innerHTML=table(c,rows(s))}
$('#main').onchange=e=>{const s=e.target.closest('[data-rep]');if(s)render(s)};
$('#main').onclick=e=>{
  const {tab:t,x}=e.target.dataset; if(t){tab=t;draw()} if(!x)return;
  const s=e.target.closest('[data-rep]'),[title,head]=REP[s.dataset.rep],body=rows(s);
  if(x=='xlsx'){const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([head,...body]),'Data');XLSX.writeFile(wb,title.replace('/','-')+'.xlsx')}
  else{const d=new jspdf.jsPDF();d.text(title,14,15);d.autoTable({head:[head],body,startY:20});d.save(title.replace('/','-')+'.pdf')}
};
$('#main').onsubmit=async e=>{
  e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;
  try{await api({type:f.dataset.type,...Object.fromEntries(new FormData(f))});await load();$('#msg').textContent='Tersimpan'}
  catch(err){$('#msg').textContent=err.message;b.disabled=false}
};
load();
