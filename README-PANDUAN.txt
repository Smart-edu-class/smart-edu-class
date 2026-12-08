SMART EDU CLASS — PAKET AWAL APLIKASI
=====================================

ISI ZIP
- index.html       Halaman aplikasi
- style.css        Tampilan responsif
- app.js           Login Supabase, navigasi peran, buat akun admin
- config.js        Tempat mengisi URL dan anon/public key Supabase
- manifest.json    Metadata PWA
- sw.js            Service worker
- README-PANDUAN.txt

PENTING
1. Paket ini tidak berisi akun, nama siswa/guru, kelas, nilai, atau data contoh.
2. Ini adalah kerangka aplikasi nyata yang terhubung ke Supabase, bukan mode demo.
3. Fitur halaman selain login dan pembuatan akun admin masih berupa tampilan kosong.
   Fitur database per bagian harus disambungkan dan diuji sebelum dipakai sungguhan.
4. Jangan pernah memasukkan service_role key ke config.js atau file frontend.

LANGKAH PEMASANGAN
1. Ekstrak ZIP.
2. Buka file config.js.
3. Di Supabase: Project Settings → API.
4. Salin Project URL ke SUPABASE_URL.
5. Salin anon/public key (atau publishable key) ke SUPABASE_ANON_KEY.
6. Simpan config.js.
7. Unggah semua isi folder ke repository GitHub Pages:
   https://github.com/Smart-edu-class/smart-edu-class

CONTOH FORMAT config.js
window.SMART_EDU_CONFIG = {
  SUPABASE_URL: "https://PROJECT-REF.supabase.co",
  SUPABASE_ANON_KEY: "KUNCI_ANON_ATAU_PUBLISHABLE"
};

LOGIN
- Login memakai email dan kata sandi akun Supabase Auth.
- Profil harus tersedia di tabel public.profiles dengan role admin/guru/siswa.
- Pendaftaran publik tetap nonaktif; akun dibuat oleh admin.

BUAT AKUN DARI APLIKASI
- Admin dapat membuka menu Manajemen Akun.
- Form memanggil Edge Function: admin-create-account.
- Function harus sudah deployed dan memiliki secret server SUPABASE_SERVICE_ROLE_KEY.
- Service role key hanya boleh berada di server/Edge Function, bukan di config.js.

CATATAN
- Setelah unggah ke GitHub, aktifkan GitHub Pages dari Settings → Pages.
- Uji login admin terlebih dahulu.
- Jangan gunakan untuk operasional siswa sebelum setiap fitur, kebijakan RLS,
  dan alur penyimpanan data selesai diuji.
