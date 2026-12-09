/* SMART EDU CLASS - role menu update
   Loads the original app.js from the pinned branch revision, applies the menu
   and student-payment route updates, then runs the original application code.
*/
(async function () {
  "use strict";

  const sourceUrl = "https://raw.githubusercontent.com/Smart-edu-class/smart-edu-class/7f3320669ec5500229030241eb199b8033f6d003/app.js";
  const response = await fetch(sourceUrl, { cache: "no-store" });
  if (!response.ok) {
    console.error("SMART EDU CLASS: gagal memuat kode aplikasi asli.", response.status);
    alert("Aplikasi gagal dimuat. Periksa koneksi internet lalu muat ulang halaman.");
    return;
  }

  let source = await response.text();

  const updatedMenus = `const menus={
 admin:[
  ["dashboard","Dashboard"],
  ["accounts","Manajemen Akun"],
  ["classes","Kelas"],
  ["subjects","Mata Pelajaran"],
  ["schedule","Jadwal"],
  ["attendance","Absensi"],
  ["grades","Nilai & Raport"],
  ["assessments","Ujian & Tugas"],
  ["materials","Materi"],
  ["progress","Perkembangan"],
  ["payments","Pembayaran"],
  ["membership","Membership"],
  ["announcements","Pengumuman"],
  ["report","Raport Semester"],
  ["profile","Profil Saya"]
 ],
 guru:[
  ["dashboard","Dashboard"],
  ["myclasses","Kelas Saya"],
  ["schedule","Jadwal"],
  ["attendance","Absensi"],
  ["assessments","Ujian & Tugas"],
  ["grades","Penilaian"],
  ["materials","Materi"],
  ["progress","Perkembangan"],
  ["announcements","Pengumuman"],
  ["profile","Profil Saya"]
 ],
 siswa:[
  ["dashboard","Beranda"],
  ["schedule","Jadwal"],
  ["attendance","Absensi"],
  ["materials","Materi"],
  ["assessments","Ujian & Tryout"],
  ["grades","Nilai Harian"],
  ["report","Raport Semester"],
  ["payments","Pembayaran"],
  ["membership","Membership"],
  ["announcements","Pengumuman"],
  ["profile","Profil Saya"]
 ]
};`;

  const menuPattern = /const menus=\{[\s\S]*?\n\};\nconst labels=/;
  if (!menuPattern.test(source)) {
    console.error("SMART EDU CLASS: bagian menu asli tidak ditemukan; kode tidak dijalankan.");
    alert("Pembaruan menu tidak cocok dengan versi aplikasi. Hubungi Admin.");
    return;
  }
  source = source.replace(menuPattern, updatedMenus + "\nconst labels=");

  const oldPaymentRoute = 'else if(page==="payments"&&me.role==="admin")await paymentsPage(c);';
  const newPaymentRoute = 'else if(page==="payments"&&["admin","siswa"].includes(me.role))await paymentsPage(c);';
  if (!source.includes(oldPaymentRoute)) {
    console.error("SMART EDU CLASS: rute pembayaran asli tidak ditemukan; kode tidak dijalankan.");
    alert("Pembaruan pembayaran tidak cocok dengan versi aplikasi. Hubungi Admin.");
    return;
  }
  source = source.replace(oldPaymentRoute, newPaymentRoute);

  try {
    new Function(source)();
  } catch (error) {
    console.error("SMART EDU CLASS: aplikasi gagal dijalankan.", error);
    alert("Aplikasi mengalami kendala saat dijalankan. Periksa Console.");
  }
})();
