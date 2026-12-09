(() => {
  "use strict";
  const cfg = window.SMART_EDU_CONFIG || {};
  const ready = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    !String(cfg.SUPABASE_URL).includes("TEMPEL_") &&
    !String(cfg.SUPABASE_ANON_KEY).includes("TEMPEL_");
  const $ = id => document.getElementById(id);
  const loginView = $("loginView"), appView = $("appView");
  let supabase = null, currentProfile = null, currentPage = "dashboard";

  const menus = {
    admin: [["dashboard","Dashboard"],["accounts","Manajemen Akun"],["classes","Kelas"],["subjects","Mata Pelajaran"],["schedule","Jadwal"],["attendance","Absensi"],["grades","Nilai & Raport"],["payments","Pembayaran"],["membership","Membership"],["announcements","Pengumuman"]],
    guru: [["dashboard","Dashboard"],["myclasses","Kelas Saya"],["attendance","Absensi"],["assessments","Ujian & Tugas"],["grades","Penilaian"],["materials","Materi"],["progress","Perkembangan"]],
    siswa: [["dashboard","Beranda"],["schedule","Jadwal"],["attendance","Absensi"],["materials","Materi"],["assessments","Ujian & Tryout"],["tasks","Tugas"],["grades","Nilai Harian"],["report","Raport Semester"],["profile","Profil Saya"]]
  };
  const labels = Object.fromEntries(Object.values(menus).flat());
  const roleNames = {admin:"Administrator",guru:"Guru",siswa:"Siswa"};
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  function message(el, text, type="") { el.textContent=text; el.className=`message ${type}`; }
  function toast(text) { const t=$("toast"); t.textContent=text; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),2800); }
  function showLogin(){loginView.classList.remove("hidden");appView.classList.add("hidden");}
  function showApp(){loginView.classList.add("hidden");appView.classList.remove("hidden");}
  function emptyState(title,desc){return `<section class="empty panel"><div class="empty-icon">✦</div><h3>${esc(title)}</h3><p>${esc(desc)}</p></section>`;}
  function navIcon(key){return ({dashboard:"⌂",accounts:"♙",classes:"▦",subjects:"▤",schedule:"◷",attendance:"✓",grades:"★",payments:"Rp",membership:"◇",announcements:"▱",myclasses:"▦",assessments:"✎",materials:"▧",progress:"↗",tasks:"☷",report:"▤",profile:"○"})[key]||"•";}
  function renderNavigation(){
    $("navigation").innerHTML=(menus[currentProfile.role]||[]).map(([key,label])=>`<button class="nav-item ${currentPage===key?"active":""}" data-page="${key}"><span>${navIcon(key)}</span>${label}</button>`).join("");
    $("navigation").querySelectorAll("[data-page]").forEach(btn=>btn.addEventListener("click",()=>{currentPage=btn.dataset.page;$("sidebar").classList.remove("open");renderPage();}));
  }
  function panel(title, desc, body) {
    return `<section class="panel form-panel"><div class="section-heading"><div><h2>${title}</h2><p class="muted">${desc}</p></div></div>${body}</section>`;
  }
  function table(headers, rows) {
    if (!rows.length) return emptyState("Belum ada data","Data akan muncul di sini setelah ditambahkan.");
    return `<section class="panel" style="padding:16px;overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>${headers.map(h=>`<th style="text-align:left;padding:10px;border-bottom:1px solid #ececf4">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></section>`;
  }
  const cell = value => `<td style="padding:11px 10px;border-bottom:1px solid #f0f0f5">${esc(value)}</td>`;

  async function loadSubjects(){
    const {data,error}=await supabase.from("subjects").select("id,subject_name,description,created_at").order("subject_name");
    if(error) throw error;
    return data||[];
  }
  async function loadTeachers(){
    const {data,error}=await supabase.from("teachers").select("id,profile_id,specialization").order("created_at");
    if(error) throw error;
    const ids=(data||[]).map(t=>t.profile_id).filter(Boolean);
    let profiles=[];
    if(ids.length){
      const result=await supabase.from("profiles").select("id,full_name,email").in("id",ids);
      if(result.error) throw result.error;
      profiles=result.data||[];
    }
    const map=new Map(profiles.map(p=>[p.id,p]));
    return (data||[]).map(t=>({...t,profile:map.get(t.profile_id)||{}}));
  }
  async function loadClassesForAdmin(){
    const {data,error}=await supabase.from("classes").select("id,class_name,education_level,grade_level,subject_id,status,price").order("class_name");
    if(error) throw error;
    const subjects=await loadSubjects();
    const teachers=await loadTeachers();
    const {data:links,error:linkError}=await supabase.from("class_teachers").select("class_id,teacher_id");
    if(linkError) throw linkError;
    const subjectMap=new Map(subjects.map(s=>[s.id,s.subject_name]));
    const teacherMap=new Map(teachers.map(t=>[t.id,t.profile.full_name||t.profile.email||"Guru"]));
    const teacherByClass=new Map();
    (links||[]).forEach(link=>{
      const name=teacherMap.get(link.teacher_id);
      if(name) teacherByClass.set(link.class_id,[...(teacherByClass.get(link.class_id)||[]),name]);
    });
    return (data||[]).map(c=>({...c,subjectLabel:subjectMap.get(c.subject_id)||"-",teacherLabel:(teacherByClass.get(c.id)||[]).join(", ")||"Belum ditugaskan"}));
  }
  async function renderSubjects(content){
    content.innerHTML=panel("Tambah mata pelajaran","Tambahkan mata pelajaran resmi untuk digunakan pada kelas.",`
      <form id="subjectForm" class="form-grid">
        <div><label>Nama mata pelajaran</label><input name="subject_name" required maxlength="100" placeholder="Nama mata pelajaran"></div>
        <div><label>Deskripsi (opsional)</label><input name="description" maxlength="250" placeholder="Keterangan singkat"></div>
        <div class="form-actions"><button class="primary" type="submit">Simpan mata pelajaran</button></div>
        <p id="subjectMessage" class="message wide" role="status"></p>
      </form><div id="subjectList"></div>`);
    $("subjectForm").addEventListener("submit",async e=>{
      e.preventDefault();const form=e.currentTarget;const data=Object.fromEntries(new FormData(form).entries());
      const out=$("subjectMessage");
      const {error}=await supabase.from("subjects").insert({subject_name:data.subject_name.trim(),description:data.description.trim()||null});
      if(error)return message(out,error.message,"error");
      form.reset();message(out,"Mata pelajaran berhasil disimpan.","success");toast("Mata pelajaran ditambahkan");await refreshSubjectList();
    });
    await refreshSubjectList();
  }
  async function refreshSubjectList(){
    const target=$("subjectList");if(!target)return;
    try{
      const subjects=await loadSubjects();
      target.innerHTML=`<h3 style="font-size:15px;margin:24px 0 10px">Daftar mata pelajaran</h3>`+
        table(["Nama mata pelajaran","Deskripsi"],subjects.map(s=>`<tr>${cell(s.subject_name)}${cell(s.description||"-")}</tr>`));
    }catch(e){target.innerHTML=emptyState("Gagal memuat data",e.message);}
  }
  async function renderClasses(content){
    content.innerHTML=panel("Buat kelas","Pilih mata pelajaran dan guru yang akan ditugaskan.",`
      <form id="classForm" class="form-grid">
        <div><label>Nama kelas</label><input name="class_name" required maxlength="100" placeholder="Nama kelas"></div>
        <div><label>Jenjang</label><select name="education_level" required><option value="">Pilih jenjang</option><option>SD</option><option>SMP</option><option>SMA</option></select></div>
        <div><label>Tingkat / kelas</label><input name="grade_level" required placeholder="Contoh: Kelas 7"></div>
        <div><label>Mata pelajaran</label><select id="classSubject" name="subject_id" required><option value="">Memuat...</option></select></div>
        <div><label>Guru</label><select id="classTeacher" name="teacher_id" required><option value="">Memuat...</option></select></div>
        <div><label>Biaya kelas (Rp)</label><input name="price" type="number" min="0" step="1000" value="0" required></div>
        <div class="wide"><label>Deskripsi (opsional)</label><input name="description" maxlength="300" placeholder="Keterangan kelas"></div>
        <div class="form-actions"><button class="primary" type="submit">Simpan kelas</button></div>
        <p id="classMessage" class="message wide" role="status"></p>
      </form><div id="classList"></div>`);
    try{
      const [subjects,teachers]=await Promise.all([loadSubjects(),loadTeachers()]);
      $("classSubject").innerHTML='<option value="">Pilih mata pelajaran</option>'+subjects.map(s=>`<option value="${esc(s.id)}">${esc(s.subject_name)}</option>`).join("");
      $("classTeacher").innerHTML='<option value="">Pilih guru</option>'+teachers.map(t=>`<option value="${esc(t.id)}">${esc(t.profile.full_name||t.profile.email||"Guru")}</option>`).join("");
      if(!subjects.length)$("classSubject").innerHTML='<option value="">Tambahkan mata pelajaran dahulu</option>';
      if(!teachers.length)$("classTeacher").innerHTML='<option value="">Belum ada akun guru</option>';
    }catch(e){message($("classMessage"),"Gagal memuat pilihan: "+e.message,"error");}
    $("classForm").addEventListener("submit",async e=>{
      e.preventDefault();const form=e.currentTarget;const d=Object.fromEntries(new FormData(form).entries());const out=$("classMessage");
      if(!d.subject_id||!d.teacher_id)return message(out,"Pilih mata pelajaran dan guru terlebih dahulu.","error");
      const payload={class_name:d.class_name.trim(),education_level:d.education_level,grade_level:d.grade_level.trim(),subject_id:d.subject_id,description:d.description.trim()||null,price:Number(d.price)||0,status:"active"};
      const created=await supabase.from("classes").insert(payload).select("id").single();
      if(created.error)return message(out,created.error.message,"error");
      const assigned=await supabase.from("class_teachers").insert({class_id:created.data.id,teacher_id:d.teacher_id});
      if(assigned.error){
        message(out,"Kelas tersimpan, tetapi penugasan guru gagal: "+assigned.error.message,"error");
        toast("Kelas tersimpan; periksa penugasan guru");
      }else{
        form.reset();message(out,"Kelas dan penugasan guru berhasil disimpan.","success");toast("Kelas berhasil dibuat");
      }
      await refreshClassList();
    });
    await refreshClassList();
  }
  async function refreshClassList(){
    const target=$("classList");if(!target)return;
    try{
      const classes=await loadClassesForAdmin();
      target.innerHTML='<h3 style="font-size:15px;margin:24px 0 10px">Daftar kelas</h3>'+table(["Kelas","Jenjang","Mata pelajaran","Guru","Status"],classes.map(c=>`<tr>${cell(c.class_name)}${cell((c.education_level||"")+" "+(c.grade_level||""))}${cell(c.subjectLabel)}${cell(c.teacherLabel)}${cell(c.status||"-")}</tr>`));
    }catch(e){target.innerHTML=emptyState("Gagal memuat kelas",e.message);}
  }
  async function renderTeacherClasses(content){
    try{
      const {data:teacher,error:teacherError}=await supabase.from("teachers").select("id").eq("profile_id",currentProfile.id).single();
      if(teacherError)throw teacherError;
      const {data:links,error}=await supabase.from("class_teachers").select("class_id").eq("teacher_id",teacher.id);
      if(error)throw error;
      const ids=(links||[]).map(x=>x.class_id);
      if(!ids.length){content.innerHTML=emptyState("Belum ada kelas","Admin belum menugaskan kelas untuk akun Guru ini.");return;}
      const {data:classes,classError}=await supabase.from("classes").select("id,class_name,education_level,grade_level,subject_id,status").in("id",ids);
      if(classError)throw classError;
      const subjects=await loadSubjects();const map=new Map(subjects.map(s=>[s.id,s.subject_name]));
      content.innerHTML=table(["Nama kelas","Jenjang","Mata pelajaran","Status"],(classes||[]).map(c=>`<tr>${cell(c.class_name)}${cell((c.education_level||"")+" "+(c.grade_level||""))}${cell(map.get(c.subject_id)||"-")}${cell(c.status||"-")}</tr>`));
    }catch(e){content.innerHTML=emptyState("Kelas belum dapat dimuat",e.message);}
  }
  async function renderStudentClasses(content){
    try{
      const {data,error}=await supabase.from("classes").select("id,class_name,education_level,grade_level,subject_id,status").order("class_name");
      if(error)throw error;
      const subjects=await loadSubjects();const map=new Map(subjects.map(s=>[s.id,s.subject_name]));
      content.innerHTML=table(["Nama kelas","Jenjang","Mata pelajaran","Status"],(data||[]).map(c=>`<tr>${cell(c.class_name)}${cell((c.education_level||"")+" "+(c.grade_level||""))}${cell(map.get(c.subject_id)||"-")}${cell(c.status||"-")}</tr>`));
    }catch(e){content.innerHTML=emptyState("Kelas belum dapat dimuat",e.message);}
  }

  async function renderPage(){
    renderNavigation();
    const label=labels[currentPage]||"Dashboard";
    $("pageTitle").textContent=label;
    $("welcomeText").textContent=currentPage==="dashboard"?`Selamat datang, ${currentProfile.full_name||"Pengguna"}.`:`Bagian ${label.toLowerCase()} SMART EDU CLASS.`;
    const content=$("pageContent");
    if(currentPage==="dashboard"){
      content.innerHTML=`<div class="stats-grid"><article class="stat-card purple"><span>Ruang belajar</span><strong>SMART</strong><small>Semua aktivitas dalam satu aplikasi</small></article><article class="stat-card blue"><span>Status akun</span><strong>Aktif</strong><small>${roleNames[currentProfile.role]||"Pengguna"}</small></article></div>${emptyState("Belum ada aktivitas","Data kelas, jadwal, materi, dan kegiatan belajar akan muncul di sini setelah ditambahkan.")}`;return;
    }
    if(currentPage==="accounts"&&currentProfile.role==="admin"){
      content.innerHTML=panel("Buat akun baru","Admin dapat membuat akun Guru atau Siswa.",`
        <form id="createAccountForm" class="form-grid">
          <div><label>Nama lengkap</label><input name="full_name" required placeholder="Nama lengkap"></div>
          <div><label>Email</label><input name="email" type="email" required placeholder="Email aktif"></div>
          <div><label>Kata sandi sementara</label><input name="password" type="password" minlength="8" required placeholder="Minimal 8 karakter"></div>
          <div><label>Peran akun</label><select name="role" required><option value="">Pilih peran</option><option value="guru">Guru</option><option value="siswa">Siswa</option></select></div>
          <div class="form-actions"><button class="primary" type="submit">Buat akun</button></div><p id="createAccountMessage" class="message wide" role="status"></p>
        </form>`);
      $("createAccountForm").addEventListener("submit",createAccount);return;
    }
    if(currentPage==="subjects"&&currentProfile.role==="admin"){content.innerHTML=emptyState("Memuat mata pelajaran","");await renderSubjects(content);return;}
    if(currentPage==="classes"&&currentProfile.role==="admin"){content.innerHTML=emptyState("Memuat kelas","");await renderClasses(content);return;}
    if(currentPage==="myclasses"&&currentProfile.role==="guru"){content.innerHTML=emptyState("Memuat kelas","");await renderTeacherClasses(content);return;}
    if(currentPage==="classes"&&currentProfile.role==="siswa"){await renderStudentClasses(content);return;}
    const descriptions={schedule:"Jadwal belajar akan tampil setelah Admin menyusunnya.",attendance:"Data absensi akan tampil sesuai kelas dan hak akses akun.",grades:"Nilai dan raport akan tampil setelah Guru atau Admin menginput penilaian.",payments:"Informasi pembayaran akan tampil setelah data pembayaran tersedia.",membership:"Informasi paket dan membership akan tampil setelah diatur Admin.",announcements:"Pengumuman resmi akan tampil di halaman ini.",assessments:"Ujian, tryout, dan tugas yang tersedia akan tampil di sini.",materials:"Materi belajar yang dibagikan untuk kelas akan tampil di sini.",progress:"Perkembangan belajar siswa akan tampil setelah ada penilaian.",tasks:"Tugas yang diberikan untuk kelasmu akan tampil di sini.",report:"Raport semester akan tampil setelah nilai diterbitkan.",profile:"Informasi profil akunmu."};
    content.innerHTML=emptyState("Belum ada data",descriptions[currentPage]||"Data akan muncul di sini setelah tersedia.");
  }
  async function createAccount(event){
    event.preventDefault();const form=event.currentTarget;const out=$("createAccountMessage");const data=Object.fromEntries(new FormData(form).entries());
    const {data:sessionData}=await supabase.auth.getSession();const token=sessionData.session?.access_token;
    if(!token)return message(out,"Sesi login berakhir. Silakan masuk kembali.","error");
    const {data:result,error}=await supabase.functions.invoke("admin-create-account",{body:data,headers:{Authorization:`Bearer ${token}`}});
    if(error)return message(out,error.message||"Akun gagal dibuat.","error");
    if(!result?.success)return message(out,result?.error||"Akun gagal dibuat.","error");
    form.reset();message(out,"Akun berhasil dibuat.","success");toast("Akun baru berhasil dibuat");
  }
  async function loadProfile(session){
    const {data,error}=await supabase.from("profiles").select("id,full_name,email,role").eq("id",session.user.id).single();
    if(error||!data||!["admin","guru","siswa"].includes(data.role)){
      await supabase.auth.signOut();showLogin();message($("loginMessage"),"Profil akun tidak ditemukan atau perannya belum diatur. Hubungi Admin.","error");return;
    }
    currentProfile=data;$("profileName").textContent=data.full_name||data.email;$("profileRole").textContent=roleNames[data.role]||data.role;
    $("avatarInitial").textContent=(data.full_name||"S").trim().charAt(0).toUpperCase();$("roleEyebrow").textContent=roleNames[data.role].toUpperCase();
    currentPage="dashboard";showApp();await renderPage();
  }
  async function init(){
    if(!ready||!window.supabase?.createClient){message($("loginMessage"),"Aplikasi belum dikonfigurasi. Periksa URL dan anon/public key di config.js.","error");return;}
    supabase=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
    $("loginForm").addEventListener("submit",async event=>{
      event.preventDefault();const btn=event.currentTarget.querySelector("button[type=submit]");btn.disabled=true;btn.textContent="Memeriksa...";
      message($("loginMessage"),"");const email=$("email").value.trim(),password=$("password").value;
      const {data,error}=await supabase.auth.signInWithPassword({email,password});btn.disabled=false;btn.textContent="Masuk";
      if(error)return message($("loginMessage"),"Email atau kata sandi tidak sesuai.","error");await loadProfile(data.session);
    });
    $("logoutBtn").addEventListener("click",async()=>{await supabase.auth.signOut();currentProfile=null;showLogin();$("loginForm").reset();message($("loginMessage"),"Kamu sudah keluar.","success");});
    $("menuToggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
    const {data}=await supabase.auth.getSession();if(data.session)await loadProfile(data.session);
    supabase.auth.onAuthStateChange(async(_event,session)=>{if(session&&!currentProfile)await loadProfile(session);if(!session)showLogin();});
  }
  document.addEventListener("DOMContentLoaded",init);
  if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
})();