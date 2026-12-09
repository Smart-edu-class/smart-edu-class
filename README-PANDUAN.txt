SMART EDU CLASS — UPDATE FITUR KELAS & MATA PELAJARAN

Isi paket: index.html, style.css, app.js, config.js, manifest.json, sw.js.
Fitur yang ditambahkan:
- Admin menambah mata pelajaran.
- Admin membuat kelas, memilih jenjang/tingkat, mata pelajaran, dan guru.
- Guru melihat kelas yang ditugaskan melalui class_teachers.
- Siswa melihat kelas yang memang diizinkan oleh RLS.
- Tidak ada data contoh.

PENTING: Login dan pembuatan akun tetap menggunakan Supabase dan Edge Function yang sudah ada. Jangan mengganti URL/key pada config.js jika saat ini sudah benar. Jangan pernah memasukkan service_role key ke frontend.

Unggah keenam file ke root repository GitHub Pages dan pilih Replace jika diminta. Setelah unggah, buka situs lalu refresh. Jika tampilan lama masih muncul, tutup tab dan buka kembali.

Uji pertama: login admin → Mata Pelajaran → tambah satu mata pelajaran sungguhan → Kelas → buat kelas dan pilih guru. Lalu login akun guru untuk memeriksa menu Kelas Saya. Jangan masukkan data siswa sungguhan sampai alur pendaftaran kelas/enrollment diuji.
