-- TiDB (MySQL)
CREATE TABLE apd_item(id BIGINT AUTO_INCREMENT PRIMARY KEY,nama VARCHAR(100) UNIQUE NOT NULL,stok_baik INT NOT NULL DEFAULT 0,stok_rusak INT NOT NULL DEFAULT 0);
CREATE TABLE apd_stock(id BIGINT AUTO_INCREMENT PRIMARY KEY,tanggal DATE,item_id BIGINT,jumlah INT,kondisi ENUM('Baik','Rusak'),created_by VARCHAR(100),INDEX(tanggal),INDEX(item_id));
CREATE TABLE apd_request(id BIGINT AUTO_INCREMENT PRIMARY KEY,tanggal DATE,peminjam VARCHAR(100),item_id BIGINT,jumlah INT,aksi ENUM('Peminjaman','Pengembalian'),kondisi ENUM('Baik','Rusak'),created_by VARCHAR(100),INDEX(tanggal),INDEX(item_id));
CREATE TABLE lokasi_apar(kode VARCHAR(30) PRIMARY KEY,lokasi VARCHAR(150));
CREATE TABLE apar(kode VARCHAR(30) PRIMARY KEY,jenis ENUM('Holder','Wheel'),isi ENUM('Powder','Foam','CO2'),berat DECIMAL(6,2),kondisi ENUM('Baik','Perlu Isi Ulang','Rusak'),keterangan ENUM('Stock','Terpasang','Terpakai','Digunakan'),update_by VARCHAR(100),tanggal_update DATE);
CREATE TABLE apar_installed(id BIGINT AUTO_INCREMENT PRIMARY KEY,tanggal DATE,kode_lokasi VARCHAR(30),kode_apar VARCHAR(30));
CREATE TABLE apar_check(id BIGINT AUTO_INCREMENT PRIMARY KEY,tanggal DATE,kode_apar VARCHAR(30),kode_lokasi VARCHAR(30),kondisi VARCHAR(20),update_by VARCHAR(100));
CREATE TABLE apar_use(id BIGINT AUTO_INCREMENT PRIMARY KEY,tanggal DATE,kode_lokasi VARCHAR(30),kode_apar VARCHAR(30),penyebab ENUM('Kebakaran','Latihan','Lainnya'),keterangan TEXT,update_by VARCHAR(100));
CREATE TABLE p3k_item(id BIGINT AUTO_INCREMENT PRIMARY KEY,nama VARCHAR(100) UNIQUE);
CREATE TABLE p3k_stock(id BIGINT AUTO_INCREMENT PRIMARY KEY,tanggal DATE,item_id BIGINT,jumlah INT,sisa INT,expired DATE);
CREATE TABLE p3k_box(kode VARCHAR(30) PRIMARY KEY,lokasi VARCHAR(150));
CREATE TABLE p3k_box_item(kode_box VARCHAR(30),item_id BIGINT,jumlah INT,PRIMARY KEY(kode_box,item_id));
CREATE TABLE p3k_use(id BIGINT AUTO_INCREMENT PRIMARY KEY,tanggal DATE,kode_box VARCHAR(30),pengguna VARCHAR(100),bagian VARCHAR(100),item_id BIGINT,jumlah INT);
CREATE TABLE safety_permit(id BIGINT AUTO_INCREMENT PRIMARY KEY,tanggal DATE,perusahaan VARCHAR(150),pekerjaan VARCHAR(150),jumlah_pekerja INT,masuk TIME,keluar TIME);
CREATE TABLE accident(id BIGINT AUTO_INCREMENT PRIMARY KEY,tanggal DATE,pekerjaan VARCHAR(150),lokasi VARCHAR(150),area VARCHAR(100),kronologi TEXT,rugi_asset TEXT,rugi_lingkungan TEXT,nama VARCHAR(100),peran VARCHAR(20),jenis_kelamin VARCHAR(10),usia INT,jabatan VARCHAR(100));
CREATE TABLE training(id BIGINT AUTO_INCREMENT PRIMARY KEY,tanggal DATE,jam TIME,materi VARCHAR(200),peserta INT,departemen VARCHAR(100));
CREATE TABLE files(id BIGINT AUTO_INCREMENT PRIMARY KEY,ref_table VARCHAR(30),ref_id BIGINT,drive_file_id VARCHAR(100),file_name VARCHAR(255),file_url VARCHAR(500),INDEX(ref_table,ref_id));
CREATE TABLE reminder(id BIGINT AUTO_INCREMENT PRIMARY KEY,judul VARCHAR(200),kategori VARCHAR(60),tanggal DATE,ulang VARCHAR(20),offsets VARCHAR(30),email VARCHAR(150));
