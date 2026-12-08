(() => {
  "use strict";

  const cfg = window.SMART_EDU_CONFIG || {};
  const ready = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    !String(cfg.SUPABASE_URL).includes("TEMPEL_") &&
    !String(cfg.SUPABASE_ANON_KEY).includes("TEMPEL_");

  const $ = (id) => document.getElementById(id);
  const loginView = $("loginView");
  const appView = $("appView");
  let supabase = null;
  let currentProfile = null;
  let currentPage = "dashboard";

  const menus = {
    admin: [
      ["dashboard","Dashboard"],["accounts","Manajemen Akun"],["classes","Kelas"],
      ["subjects","Mata Pelajaran"],["schedule","Jadwal"],["attendance","Absensi"],
      ["grades","Nilai & Raport"],["payments","Pembayaran"],["membership","Membership"],
      ["announcements","Pengumuman"]
    ],
    guru: [
      ["dashboard","Dashboard"],["myclasses","Kelas Saya"],["attendance","Absensi"],
      ["assessments","Ujian & Tugas"],["grades","Penilaian"],["materials","Materi"],
      ["progress","Perkembangan"]
    ],
    siswa: [
      ["dashboard","Beranda"],["schedule","Jadwal"],["attendance","Absensi"],
      ["materials","Materi"],["assessments","Ujian & Tryout"],["tasks","Tugas"],
      ["grades","Nilai Harian"],["report","Raport Semester"],["profile","Profil Saya"]
    ]
  };

  const labels = Object.fromEntries(Object.values(menus).flat());
  const roleNames = {admin:"Administrator", guru:"Guru", siswa:"Siswa"};

  function message(el, text, type="") {
    el.textContent = text;
    el.className = `message ${type}`;
  }
  function toast(text) {
    const t = $("toast");
    t.textContent = text;
    t.classList.add("show");
    setTimeout(() => t.classList.remove("show"), 2800);
  }
  function showLogin() {
    loginView.classList.remove("hidden");
    appView.classList.add("hidden");
  }
  function showApp() {
    loginView.classList.add("hidden");
    appView.classList.remove("hidden");
  }
  function emptyState(title, desc) {
    return `<section class="empty panel"><div class="empty-icon">✦</div><h3>${title}</h3><p>${desc}</p></section>`;
  }
  function renderNavigation() {
    $("navigation").innerHTML = (menus[currentProfile.role] || []).map(([key,label]) =>
      `<button class="nav-item ${currentPage===key?"active":""}" data-page="${key}"><span>${navIcon(key)}</span>${label}</button>`
    ).join("");
    $("navigation").querySelectorAll("[data-page]").forEach(btn => {
      btn.addEventListener("click", () => {
        currentPage = btn.dataset.page;
        $("sidebar").classList.remove("open");
        renderPage();
      });
    });
  }
  function navIcon(key) {
    return ({dashboard:"⌂",accounts:"♙",classes:"▦",subjects:"▤",schedule:"◷",attendance:"✓",
      grades:"★",payments:"Rp",membership:"◇",announcements:"▱",myclasses:"▦",
      assessments:"✎",materials:"▧",progress:"↗",tasks:"☷",report:"▤",profile:"○"})[key] || "•";
  }

  function renderPage() {
    renderNavigation();
    const label = labels[currentPage] || "Dashboard";
    $("pageTitle").textContent = label;
    $("welcomeText").textContent = currentPage === "dashboard"
      ? `Selamat datang, ${currentProfile.full_name || "Pengguna"}.`
      : `Bagian ${label.toLowerCase()} SMART EDU CLASS.`;
    const content = $("pageContent");

    if (currentPage === "dashboard") {
      content.innerHTML = `
        <div class="stats-grid">
          <article class="stat-card purple"><span>Ruang belajar</span><strong>SMART</strong><small>Semua aktivitas dalam satu aplikasi</small></article>
          <article class="stat-card blue"><span>Status akun</span><strong>Aktif</strong><small>${roleNames[currentProfile.role] || "Pengguna"}</small></article>
        </div>
        ${emptyState("Belum ada aktivitas", "Data kelas, jadwal, materi, dan kegiatan belajar akan muncul di sini setelah ditambahkan.")}
      `;
      return;
    }

    if (currentPage === "accounts" && currentProfile.role === "admin") {
      content.innerHTML = `
        <section class="panel form-panel">
          <div class="section-heading"><div><h2>Buat akun baru</h2><p class="muted">Admin dapat membuat akun Guru atau Siswa.</p></div><span class="pill">ADMIN</span></div>
          <form id="createAccountForm" class="form-grid">
            <div><label>Nama lengkap</label><input name="full_name" required placeholder="Nama lengkap"></div>
            <div><label>Email</label><input name="email" type="email" required placeholder="email@contoh.com"></div>
            <div><label>Kata sandi sementara</label><input name="password" type="password" minlength="8" required placeholder="Minimal 8 karakter"></div>
            <div><label>Peran akun</label><select name="role" required><option value="">Pilih peran</option><option value="guru">Guru</option><option value="siswa">Siswa</option></select></div>
            <div class="form-actions"><button class="primary" type="submit">Buat akun</button></div>
            <p id="createAccountMessage" class="message wide" role="status"></p>
          </form>
        </section>
        ${emptyState("Belum ada daftar akun", "Akun yang dibuat melalui formulir ini akan tersimpan di Supabase.")}
      `;
      $("createAccountForm").addEventListener("submit", createAccount);
      return;
    }

    const descriptions = {
      classes:"Kelas yang tersedia akan tampil setelah Admin membuat kelas.",
      subjects:"Mata pelajaran akan tampil setelah Admin menambahkannya.",
      schedule:"Jadwal belajar akan tampil setelah Admin menyusunnya.",
      attendance:"Data absensi akan tampil sesuai kelas dan hak akses akun.",
      grades:"Nilai dan raport akan tampil setelah Guru atau Admin menginput penilaian.",
      payments:"Informasi pembayaran akan tampil setelah data pembayaran tersedia.",
      membership:"Informasi paket dan membership akan tampil setelah diatur Admin.",
      announcements:"Pengumuman resmi akan tampil di halaman ini.",
      myclasses:"Kelas yang ditugaskan kepada akun Guru akan tampil di sini.",
      assessments:"Ujian, tryout, dan tugas yang tersedia akan tampil di sini.",
      materials:"Materi belajar yang dibagikan untuk kelas akan tampil di sini.",
      progress:"Perkembangan belajar siswa akan tampil setelah ada penilaian.",
      tasks:"Tugas yang diberikan untuk kelasmu akan tampil di sini.",
      report:"Raport semester akan tampil setelah nilai diterbitkan.",
      profile:"Informasi profil akunmu."
    };
    content.innerHTML = emptyState("Belum ada data", descriptions[currentPage] || "Data akan muncul di sini setelah tersedia.");
  }

  async function createAccount(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const out = $("createAccountMessage");
    const data = Object.fromEntries(new FormData(form).entries());
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) return message(out, "Sesi login berakhir. Silakan masuk kembali.", "error");
    const { data: result, error } = await supabase.functions.invoke("admin-create-account", {
      body: data,
      headers: { Authorization: `Bearer ${token}` }
    });
    if (error) return message(out, error.message || "Akun gagal dibuat.", "error");
    if (!result?.success) return message(out, result?.error || "Akun gagal dibuat.", "error");
    form.reset();
    message(out, "Akun berhasil dibuat.", "success");
    toast("Akun baru berhasil dibuat");
  }

  async function loadProfile(session) {
    const { data, error } = await supabase.from("profiles")
      .select("id,full_name,email,role").eq("id", session.user.id).single();
    if (error || !data || !["admin","guru","siswa"].includes(data.role)) {
      await supabase.auth.signOut();
      showLogin();
      message($("loginMessage"), "Profil akun tidak ditemukan atau perannya belum diatur. Hubungi Admin.", "error");
      return;
    }
    currentProfile = data;
    $("profileName").textContent = data.full_name || data.email;
    $("profileRole").textContent = roleNames[data.role] || data.role;
    $("avatarInitial").textContent = (data.full_name || "S").trim().charAt(0).toUpperCase();
    $("roleEyebrow").textContent = roleNames[data.role].toUpperCase();
    currentPage = "dashboard";
    showApp();
    renderPage();
  }

  async function init() {
    if (!ready || !window.supabase?.createClient) {
      message($("loginMessage"), "Aplikasi belum dikonfigurasi. Isi Project URL dan anon public key di config.js.", "error");
      return;
    }
    supabase = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    $("loginForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const btn = event.currentTarget.querySelector("button[type=submit]");
      btn.disabled = true; btn.textContent = "Memeriksa...";
      message($("loginMessage"), "");
      const email = $("email").value.trim();
      const password = $("password").value;
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      btn.disabled = false; btn.textContent = "Masuk";
      if (error) return message($("loginMessage"), "Email atau kata sandi tidak sesuai.", "error");
      await loadProfile(data.session);
    });
    $("logoutBtn").addEventListener("click", async () => {
      await supabase.auth.signOut();
      currentProfile = null;
      showLogin();
      $("loginForm").reset();
      message($("loginMessage"), "Kamu sudah keluar.", "success");
    });
    $("menuToggle").addEventListener("click", () => $("sidebar").classList.toggle("open"));
    const { data } = await supabase.auth.getSession();
    if (data.session) await loadProfile(data.session);
    supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session && !currentProfile) await loadProfile(session);
      if (!session) showLogin();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }
})();