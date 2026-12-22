import { db, json } from '../_lib/db.js';
export async function onRequestGet({ env }) {
  const c = db(env);
  const [items, stock, request] = await Promise.all([
    c.execute('SELECT * FROM apd_item ORDER BY nama'),
    c.execute("SELECT DATE_FORMAT(s.tanggal,'%Y-%m-%d') tanggal,i.nama barang,s.jumlah,s.kondisi FROM apd_stock s JOIN apd_item i ON i.id=s.item_id ORDER BY s.id DESC"),
    c.execute("SELECT DATE_FORMAT(r.tanggal,'%Y-%m-%d') tanggal,r.peminjam,i.nama barang,r.jumlah,r.aksi,r.kondisi FROM apd_request r JOIN apd_item i ON i.id=r.item_id ORDER BY r.id DESC")
  ]);
  return json({ ok: true, data: { items, stock, request } });
}
export async function onRequestPost({ request, env, data }) {
  let tx;
  try {
    const b = await request.json(), c = db(env);
    if (b.type === 'item') {
      if (!b.nama?.trim()) throw new Error('Nama wajib diisi');
      await c.execute('INSERT INTO apd_item(nama) VALUES(?)', [b.nama.trim()]);
      return json({ ok: true });
    }
    const n = Number(b.jumlah), id = Number(b.item_id), name = (b.peminjam || '').trim();
    if (!Number.isInteger(n) || n < 1 || !id || !b.tanggal || !['Baik','Rusak'].includes(b.kondisi)) throw new Error('Data tidak valid');
    const col = b.kondisi === 'Baik' ? 'stok_baik' : 'stok_rusak';
    const pinjam = b.type === 'request' && b.aksi === 'Peminjaman';
    if (b.type === 'request' && (!name || !['Peminjaman','Pengembalian'].includes(b.aksi))) throw new Error('Data peminjaman tidak lengkap');
    tx = await c.begin();
    const r = await tx.execute(`UPDATE apd_item SET ${col}=${col}+? WHERE id=? AND ${col}+?>=0`, [pinjam ? -n : n, id, pinjam ? -n : n], { fullResult: true });
    if (!r.rowsAffected) throw new Error('Stok tidak cukup');
    if (b.type === 'request') {
      if (!pinjam) {
        const [x] = await tx.execute("SELECT COALESCE(SUM(IF(aksi='Peminjaman',jumlah,-jumlah)),0) s FROM apd_request WHERE peminjam=? AND item_id=?", [name, id]);
        if (n > Number(x.s)) throw new Error('Melebihi jumlah yang dipinjam');
      }
      await tx.execute('INSERT INTO apd_request(tanggal,peminjam,item_id,jumlah,aksi,kondisi,created_by) VALUES(?,?,?,?,?,?,?)', [b.tanggal, name, id, n, b.aksi, b.kondisi, data.user]);
    } else await tx.execute('INSERT INTO apd_stock(tanggal,item_id,jumlah,kondisi,created_by) VALUES(?,?,?,?,?)', [b.tanggal, id, n, b.kondisi, data.user]);
    await tx.commit();
    return json({ ok: true });
  } catch (e) {
    if (tx) await tx.rollback();
    return json({ ok: false, error: e.message }, 400);
  }
}
