import { connect } from '@tidbcloud/serverless';
const enc=new TextEncoder(), hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const fail=(m,s=400)=>{throw Object.assign(new Error(m),{status:s})};
const hash=async(p,salt)=>hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:50000},await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']),256));
const sign=async(env,s)=>hex(await crypto.subtle.sign('HMAC',await crypto.subtle.importKey('raw',enc.encode(env.AUTH_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']),enc.encode(s)));
const account=async(env,c,name)=>name===env.APP_USER?{username:name,role:'admin',salt:await sign(env,env.APP_PASS)}:(await c.execute('SELECT * FROM app_user WHERE username=?',[name]))[0];

async function session(req,env,c){
  const [p,exp,sig]=(req.headers.get('Cookie')?.match(/(?:^|; )s=([^;]+)/)?.[1]||'').split('.');
  if(!sig||Date.now()>+exp) fail('Silakan login',401);
  const u=await account(env,c,decodeURIComponent(atob(p)));
  if(!u||sig!==await sign(env,`${p}.${exp}.${u.salt}`)) fail('Silakan login',401);
  return u;
}
async function login(env,c,b){
  const name=String(b.username||''), pass=String(b.password||''), u=await account(env,c,name);
  const ok=u&&(name===env.APP_USER?pass===env.APP_PASS:await hash(pass,u.salt)===u.pass_hash);
  if(!ok) fail('Username atau password salah',401);
  const p=btoa(encodeURIComponent(name)), exp=Date.now()+8*3600e3;
  return `s=${p}.${exp}.${await sign(env,`${p}.${exp}.${u.salt}`)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`;
}
const col=k=>k==='Baik'?'stok_baik':'stok_rusak';
async function stock(tx,item,kondisi,n){
  const k=col(kondisi);
  const r=await tx.execute(`UPDATE apd_item SET ${k}=${k}+? WHERE id=? AND ${k}+?>=0`,[n,item,n],{fullResult:true});
  if(!r.rowsAffected) fail('Stok tidak cukup');
}
// type: stock | request. id tanpa data = hapus, id + data = edit
async function save(c,b,user){
  const req=b.type==='request', t=req?'apd_request':'apd_stock', delta=r=>req&&r.aksi==='Peminjaman'?-r.jumlah:+r.jumlah;
  const n={tanggal:b.tanggal,item_id:b.item_id,jumlah:Number(b.jumlah),kondisi:b.kondisi};
  if(req) Object.assign(n,{peminjam:String(b.peminjam||'').trim(),aksi:b.aksi});
  if(!b.del&&(!n.tanggal||!n.item_id||!Number.isInteger(n.jumlah)||n.jumlah<1||!['Baik','Rusak'].includes(n.kondisi)||(req&&(!n.peminjam||!['Peminjaman','Pengembalian'].includes(n.aksi))))) fail('Data tidak valid');
  const tx=await c.begin();
  try{
    let old;
    if(b.id){
      [old]=await tx.execute(`SELECT * FROM ${t} WHERE id=? FOR UPDATE`,[b.id]);
      if(!old) fail('Data tidak ditemukan');
      // gabungkan selisih bila barang dan kondisi sama, agar stok tidak sempat minus
      if(!b.del&&String(old.item_id)===String(n.item_id)&&old.kondisi===n.kondisi) await stock(tx,n.item_id,n.kondisi,delta(n)-delta(old));
      else { await stock(tx,old.item_id,old.kondisi,-delta(old)); if(!b.del) await stock(tx,n.item_id,n.kondisi,delta(n)); }
    } else await stock(tx,n.item_id,n.kondisi,delta(n));
    const keys=Object.keys(n), vals=Object.values(n);
    if(b.del) await tx.execute(`DELETE FROM ${t} WHERE id=?`,[b.id]);
    else if(b.id) await tx.execute(`UPDATE ${t} SET ${keys.map(k=>k+'=?')} WHERE id=?`,[...vals,b.id]);
    else await tx.execute(`INSERT INTO ${t}(${keys},created_by) VALUES(${keys.map(()=>'?')},?)`,[...vals,user]);
    if(req){
      const x=await tx.execute("SELECT 1 FROM apd_request GROUP BY peminjam,item_id HAVING SUM(IF(aksi='Peminjaman',jumlah,-jumlah))<0 LIMIT 1");
      if(x.length) fail('Pengembalian melebihi jumlah yang dipinjam');
    }
    await tx.commit();
  }catch(e){await tx.rollback();throw e}
}
async function data(c,u){
  const q=s=>c.execute(s);
  const [items,st,request,menus,users]=await Promise.all([
    q('SELECT * FROM apd_item ORDER BY nama'),
    q("SELECT s.id,s.item_id,DATE_FORMAT(s.tanggal,'%Y-%m-%d') tanggal,i.nama barang,s.jumlah,s.kondisi FROM apd_stock s JOIN apd_item i ON i.id=s.item_id ORDER BY s.id DESC"),
    q("SELECT r.id,r.item_id,DATE_FORMAT(r.tanggal,'%Y-%m-%d') tanggal,r.peminjam,i.nama barang,r.jumlah,r.aksi,r.kondisi FROM apd_request r JOIN apd_item i ON i.id=r.item_id ORDER BY r.id DESC"),
    q('SELECT * FROM app_menu ORDER BY id'),
    u.role==='admin'?q('SELECT id,username,role FROM app_user ORDER BY username'):[]
  ]);
  return {me:{username:u.username,role:u.role},items,stock:st,request,menus,users};
}
async function write(env,c,u,b){
  const admin=u.role==='admin', isData=['stock','request'].includes(b.type);
  if(u.role==='user'||(!admin&&(!isData||b.id||b.del))) fail('Akses ditolak',403);
  if(isData) return save(c,b,u.username);
  const table={item:'apd_item',menu:'app_menu',user:'app_user'}[b.type]||fail('Tipe tidak dikenal');
  if(b.del){
    if(b.type==='item'){
      const [x]=await c.execute('SELECT (SELECT COUNT(*) FROM apd_stock WHERE item_id=?)+(SELECT COUNT(*) FROM apd_request WHERE item_id=?) n',[b.id,b.id]);
      if(Number(x.n)) fail('Barang sudah punya histori, tidak bisa dihapus');
    }
    return c.execute(`DELETE FROM ${table} WHERE id=?`,[b.id]);
  }
  let row;
  if(b.type==='user'){
    const username=String(b.username||'').trim(), pw=String(b.password||'');
    if(!username||username===env.APP_USER||!['user','operator','admin'].includes(b.role)) fail('Username atau role tidak valid');
    if((!b.id||pw)&&pw.length<8) fail('Password minimal 8 karakter');
    row={username,role:b.role};
    if(pw){row.salt=crypto.randomUUID();row.pass_hash=await hash(pw,row.salt)}
  } else {
    const nama=String(b.nama||'').trim(); if(!nama) fail('Nama wajib diisi');
    row={nama};
    if(b.type==='menu'){
      if(b.link&&!/^https:\/\//.test(b.link)) fail('Link harus diawali https://');
      Object.assign(row,{deskripsi:b.deskripsi||'',icon:b.icon||'📁',link:b.link||''});
    }
  }
  const k=Object.keys(row), v=Object.values(row);
  if(b.id) return c.execute(`UPDATE ${table} SET ${k.map(x=>x+'=?')} WHERE id=?`,[...v,b.id]);
  return c.execute(`INSERT INTO ${table}(${k}) VALUES(${k.map(()=>'?')})`,v);
}
export default {
  async fetch(request,env){
    const path=new URL(request.url).pathname;
    if(!path.startsWith('/api/')) return env.ASSETS.fetch(request);
    try{
      if(!env.AUTH_SECRET||!env.APP_USER||!env.APP_PASS) fail('AUTH_SECRET, APP_USER, atau APP_PASS belum diisi',500);
      const c=connect({url:env.TIDB_DATABASE_URL}), post=request.method==='POST';
      const origin=request.headers.get('Origin');
      if(post&&origin&&origin!==new URL(request.url).origin) fail('Forbidden',403);
      const body=post?await request.json():null;
      if(path==='/api/login'&&post) return Response.json({ok:true},{headers:{'Set-Cookie':await login(env,c,body)}});
      if(path==='/api/logout'&&post) return Response.json({ok:true},{headers:{'Set-Cookie':'s=; Path=/; Max-Age=0; Secure; HttpOnly'}});
      const u=await session(request,env,c);
      if(post){await write(env,c,u,body);return Response.json({ok:true})}
      return Response.json({ok:true,data:await data(c,u)});
    }catch(e){return Response.json({ok:false,error:e.message},{status:e.status||500})}
  }
};
