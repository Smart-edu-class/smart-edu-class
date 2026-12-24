(() => {
"use strict";
const cfg=window.SMART_EDU_CONFIG||{},$=id=>document.getElementById(id);
const ready=cfg.SUPABASE_URL&&cfg.SUPABASE_ANON_KEY&&!String(cfg.SUPABASE_URL).includes("TEMPEL_")&&!String(cfg.SUPABASE_ANON_KEY).includes("TEMPEL_");
let sb=null,me=null,page="dashboard";
const menus={
 admin:[["dashboard","Dashboard"],["accounts","Manajemen Akun"],["classes","Kelas"],["subjects","Mata Pelajaran"],["schedule","Jadwal"],["attendance","Absensi"],["grades","Nilai & Raport"],["learning","Hasil Pembelajaran"],["payments","Pembayaran"],["membership","Membership"],["announcements","Pengumuman"]],
 guru:[["dashboard","Dashboard"],["myclasses","Kelas Saya"],["attendance","Absensi"],["assessments","Ujian & Tugas"],["grades","Penilaian"],["materials","Materi"],["progress","Perkembangan"],["learning","Hasil Pembelajaran"]],
 siswa:[["dashboard","Beranda"],["schedule","Jadwal"],["attendance","Absensi"],["materials","Materi"],["assessments","Ujian & Tryout"],["tasks","Tugas"],["grades","Nilai Harian"],["report","Raport Semester"],["learning","Hasil Pembelajaran"],["profile","Profil Saya"]]
};
const labels=Object.fromEntries(Object.values(menus).flat()),roleName={admin:"Administrator",guru:"Guru",siswa:"Siswa"};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const val=(f,n)=>String(f.get(n)||"").trim();
const errText=e=>e?.message||String(e||"Terjadi kesalahan");
function msg(el,t,type=""){if(el){el.textContent=t;el.className="message "+type;}}
function toast(t){const el=$("toast");if(!el)return;el.textContent=t;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600);}
function empty(title,desc="Belum ada data."){return `<section class="empty panel"><div class="empty-icon">✦</div><h3>${esc(title)}</h3><p>${esc(desc)}</p></section>`;}
function panel(title,desc,body){return `<section class="panel form-panel"><div class="section-heading"><div><h2>${esc(title)}</h2><p class="muted">${esc(desc)}</p></div></div>${body}</section>`;}
function table(head,rows){return rows.length?`<section class="panel" style="padding:14px;overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>${head.map(x=>`<th style="text-align:left;padding:10px;border-bottom:1px solid #ececf4;white-space:nowrap">${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></section>`:empty("Belum ada data","Data akan muncul setelah tersedia.");}
const td=v=>`<td style="padding:10px;border-bottom:1px solid #f0f0f5;vertical-align:top">${esc(v||"-")}</td>`;
function options(items,placeholder="Pilih"){return `<option value="">${esc(placeholder)}</option>`+items.map(x=>`<option value="${esc(x.id)}">${esc(x.label)}</option>`).join("");}
function formField(label,name,type="text",required=true,extra=""){return `<div><label>${esc(label)}</label><input name="${esc(name)}" type="${type}" ${required?"required":""} ${extra}></div>`;}
function selectField(label,name,items,required=true){return `<div><label>${esc(label)}</label><select name="${esc(name)}" ${required?"required":""}>${options(items)}</select></div>`;}
function formShell(id,fields,button="Simpan"){return `<form id="${id}" class="form-grid">${fields}<div class="form-actions"><button class="primary" type="submit">${esc(button)}</button></div><p id="${id}Msg" class="message wide" role="status"></p></form>`;}
async function query(q){const r=await q;if(r.error)throw r.error;return r.data||[];}
async function subjects(){return query(sb.from("subjects").select("id,subject_name,description").order("subject_name"));}
async function teachers(){const ts=await query(sb.from("teachers").select("id,profile_id"));if(!ts.length)return[];const ps=await query(sb.from("profiles").select("id,full_name,email").in("id",ts.map(x=>x.profile_id)));const m=new Map(ps.map(x=>[x.id,x]));return ts.map(x=>({...x,label:m.get(x.profile_id)?.full_name||m.get(x.profile_id)?.email||"Guru"}));}
async function studentRow(){const r=await sb.from("students").select("id,profile_id,grade_level,school_name").eq("profile_id",me.id).maybeSingle();if(r.error)throw r.error;return r.data;}
async function teacherRow(){const r=await sb.from("teachers").select("id,profile_id").eq("profile_id",me.id).maybeSingle();if(r.error)throw r.error;return r.data;}
async function myClassIds(){
 if(me.role==="admin"){const xs=await query(sb.from("classes").select("id"));return xs.map(x=>x.id);}
 if(me.role==="guru"){const t=await teacherRow();if(!t)return[];return (await query(sb.from("class_teachers").select("class_id").eq("teacher_id",t.id))).map(x=>x.class_id);}
 const s=await studentRow();if(!s)return[];return (await query(sb.from("enrollments").select("class_id").eq("student_id",s.id).eq("status","active"))).map(x=>x.class_id);
}
async function classChoices(){const ids=await myClassIds();if(!ids.length)return[];const cs=await query(sb.from("classes").select("id,class_name,education_level,grade_level").in("id",ids).order("class_name"));return cs.map(c=>({...c,label:`${c.class_name} (${c.education_level} ${c.grade_level||""})`}));}
function nav(){
 const navIcons={dashboard:"⌂",accounts:"♙",classes:"▦",subjects:"▤",schedule:"▣",attendance:"✓",grades:"▥",payments:"＄",membership:"✦",announcements:"◉",myclasses:"▦",assessments:"✎",materials:"▤",progress:"▥",tasks:"☑",report:"▧",learning:"▧",profile:"♙"};
 $("navigation").innerHTML=(menus[me.role]||[]).map(([k,n])=>`<button class="nav-item ${page===k?"active":""}" data-page="${k}"><span>${navIcons[k]||"•"}</span>${esc(n)}</button>`).join("");
 $("navigation").querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>{page=b.dataset.page;$("sidebar").classList.remove("open");render();}));
}
async function listSubjects(target){
 const xs=await subjects();target.innerHTML='<h3 style="margin:22px 0 10px;font-size:15px">Daftar mata pelajaran</h3>'+table(["Mata pelajaran","Deskripsi"],xs.map(x=>`<tr>${td(x.subject_name)}${td(x.description)}</tr>`));
}
async function classRoster(classIds){
 if(!classIds.length)return new Map();
 const es=await query(sb.from("enrollments").select("class_id,student_id").in("class_id",classIds).eq("status","active"));
 const studentIds=[...new Set(es.map(x=>x.student_id))];
 if(!studentIds.length)return new Map();
 const st=await query(sb.from("students").select("id,profile_id,grade_level").in("id",studentIds));
 const profileIds=[...new Set(st.map(x=>x.profile_id).filter(Boolean))];
 const ps=profileIds.length?await query(sb.from("profiles").select("id,full_name").in("id",profileIds)):[];
 const names=new Map(ps.map(x=>[x.id,x.full_name||"Siswa"]));
 const studentMap=new Map(st.map(x=>[x.id,{name:names.get(x.profile_id)||"Siswa",grade:x.grade_level}]));
 const roster=new Map();
 for(const e of es){const s=studentMap.get(e.student_id);if(!s)continue;if(!roster.has(e.class_id))roster.set(e.class_id,[]);roster.get(e.class_id).push(s);}
 return roster;
}
async function listClasses(target){
 const cs=await query(sb.from("classes").select("id,class_name,education_level,grade_level,subject_id,status,price").order("class_name"));
 const ss=await subjects(),sm=new Map(ss.map(x=>[x.id,x.subject_name]));
 const roster=await classRoster(cs.map(x=>x.id));
 const rows=cs.map(x=>{const students=roster.get(x.id)||[],names=students.map(s=>esc(s.name)+(s.grade?" (Kelas "+esc(s.grade)+")":""));return `<tr>${td(x.class_name)}${td(`${x.education_level} ${x.grade_level||""}`)}${td(sm.get(x.subject_id))}${td(students.length)}<td><button type="button" data-roster-toggle="${esc(x.id)}">${students.length?"Lihat siswa":"Kosong"}</button></td>${td("Rp "+Number(x.price||0).toLocaleString("id-ID"))}${td(x.status)}</tr><tr data-roster-detail="${esc(x.id)}" hidden><td colspan="7" style="padding:14px;background:#f8faff"><strong>Daftar siswa aktif</strong><div style="margin-top:8px">${names.length?names.map((n,i)=>(i+1)+". "+n).join("<br>"):"Belum ada siswa aktif di kelas ini."}</div></td></tr>`;});target.innerHTML='<h3 style="margin:22px 0 10px;font-size:15px">Daftar kelas dan siswa</h3>'+table(["Kelas","Jenjang","Mapel","Jumlah siswa","Daftar siswa","Biaya","Status"],rows);target.querySelectorAll("[data-roster-toggle]").forEach(b=>b.addEventListener("click",()=>{const row=target.querySelector('[data-roster-detail="'+b.dataset.rosterToggle+'"]');if(row)row.hidden=!row.hidden;}));
}
async function accountsPage(c){
 const activeClasses=await query(sb.from("classes").select("id,class_name,education_level,grade_level").eq("status","active").order("class_name"));
 const classItems=activeClasses.map(x=>({...x,label:`${x.class_name} (${x.education_level} ${x.grade_level||""})`}));
 const classPicker='<div id="accountClassWrap" hidden><label>Kelas aktif siswa</label><select name="class_id"><option value="">Pilih kelas aktif</option>'+classItems.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.label)+'</option>').join("")+'</select><small>Siswa akan langsung didaftarkan ke kelas ini.</small></div>';
 c.innerHTML=panel("Buat akun baru","Akun Guru dan Siswa dibuat melalui aplikasi.",formShell("accountForm",formField("Nama lengkap","full_name")+formField("Email","email","email")+formField("Kata sandi sementara","password","password",true,'minlength="8"')+selectField("Peran","role",[{id:"guru",label:"Guru"},{id:"siswa",label:"Siswa"}])+classPicker));
 const f=$("accountForm"),role=f.elements.role,classSelect=f.elements.class_id,wrap=$("accountClassWrap");
 const syncClass=()=>{const show=role.value==="siswa";wrap.hidden=!show;classSelect.required=show;};
 role.addEventListener("change",syncClass);syncClass();
 f.addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,o=$("accountFormMsg"),d={full_name:val(new FormData(form),"full_name"),email:val(new FormData(form),"email"),password:val(new FormData(form),"password"),role:val(new FormData(form),"role")},chosenClass=val(new FormData(form),"class_id");try{
  const session=await sb.auth.getSession(),token=session.data.session?.access_token;if(!token)throw Error("Sesi berakhir, silakan masuk kembali.");
  const created=await sb.functions.invoke("admin-create-account",{body:d,headers:{Authorization:`Bearer ${token}`}});if(created.error)throw created.error;if(!created.data?.success)throw Error(created.data?.error||"Akun gagal dibuat.");
  if(d.role==="siswa"&&chosenClass){
   const newProfileId=created.data.user_id;if(!newProfileId)throw Error("Akun berhasil dibuat, tetapi ID profil tidak dikembalikan oleh server. Jangan buat akun ulang.");
   const student=await sb.from("students").select("id").eq("profile_id",newProfileId).maybeSingle();if(student.error)throw Error("Akun berhasil dibuat, tetapi data siswa gagal dibaca: "+student.error.message);if(!student.data)throw Error("Akun berhasil dibuat, tetapi data siswa belum tersedia. Jangan buat akun ulang; periksa data siswa terlebih dahulu.");
   const enrollment=await sb.from("enrollments").insert({student_id:student.data.id,class_id:chosenClass,status:"active"});if(enrollment.error)throw Error("Akun berhasil dibuat, tetapi pendaftaran kelas gagal: "+enrollment.error.message);
  }
  form.reset();syncClass();msg(o,d.role==="siswa"?"Akun siswa berhasil dibuat dan dimasukkan ke kelas aktif.":"Akun guru berhasil dibuat. Tetapkan kelas mengajarnya melalui menu Kelas.","success");toast("Akun berhasil dibuat");
 }catch(x){msg(o,errText(x),"error");}});
}
async function subjectsPage(c){
 c.innerHTML=panel("Tambah mata pelajaran","Mata pelajaran digunakan saat membuat kelas.",formShell("subjectForm",formField("Nama mata pelajaran","subject_name")+formField("Deskripsi","description","text",false)));
 $("subjectForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);try{const r=await sb.from("subjects").insert({subject_name:val(d,"subject_name"),description:val(d,"description")||null});if(r.error)throw r.error;f.reset();msg($("subjectFormMsg"),"Berhasil disimpan.","success");await listSubjects($("subjectList"));}catch(x){msg($("subjectFormMsg"),errText(x),"error");}});
 c.insertAdjacentHTML("beforeend",'<div id="subjectList"></div>');await listSubjects($("subjectList"));
}
async function classesPage(c){
 const [ss,ts]=await Promise.all([subjects(),teachers()]);
 const fields=formField("Nama kelas","class_name")+selectField("Jenjang","education_level",["SD","SMP","SMA"].map(x=>({id:x,label:x})))+formField("Tingkat / kelas","grade_level")+selectField("Mata pelajaran","subject_id",ss.map(x=>({id:x.id,label:x.subject_name})))+selectField("Guru","teacher_id",ts)+formField("Biaya kelas (Rp)","price","number",true,'min="0" step="1000" value="0"')+formField("Deskripsi","description","text",false);
 c.innerHTML=panel("Buat kelas","Tentukan jenjang, mata pelajaran, dan guru pengajar.",formShell("classForm",fields)+ '<div id="classList"></div>');
 $("classForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f),o=$("classFormMsg");try{const r=await sb.from("classes").insert({class_name:val(d,"class_name"),education_level:val(d,"education_level"),grade_level:val(d,"grade_level")||null,subject_id:val(d,"subject_id")||null,description:val(d,"description")||null,price:Number(val(d,"price")||0),status:"active"}).select("id").single();if(r.error)throw r.error;const a=await sb.from("class_teachers").insert({class_id:r.data.id,teacher_id:val(d,"teacher_id")});if(a.error)throw Error("Kelas tersimpan, penugasan guru gagal: "+a.error.message);f.reset();msg(o,"Kelas dan guru berhasil ditetapkan.","success");await listClasses($("classList"));}catch(x){msg(o,errText(x),"error");}});
 await listClasses($("classList"));
}
async function schedulePage(c){
 const cs=await classChoices(),isAdmin=me.role==="admin";
 const fields=(isAdmin?selectField("Kelas","class_id",cs):"")+formField("Judul jadwal","title")+formField("Tanggal","schedule_date","date")+formField("Mulai","start_time","time")+formField("Selesai","end_time","time")+formField("Keterangan","description","text",false);
 c.innerHTML=(isAdmin?panel("Tambah jadwal","Buat jadwal untuk kelas.",formShell("scheduleForm",fields)):"")+ '<div id="scheduleList"></div>';
 if(isAdmin)$("scheduleForm").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,d=new FormData(form);try{const r=await sb.from("class_schedule").insert({class_id:val(d,"class_id"),title:val(d,"title"),schedule_date:val(d,"schedule_date"),start_time:val(d,"start_time"),end_time:val(d,"end_time"),description:val(d,"description")||null,teacher_id:null});if(r.error)throw r.error;form.reset();msg($("scheduleFormMsg"),"Jadwal tersimpan.","success");await scheduleList();}catch(x){msg($("scheduleFormMsg"),errText(x),"error");}});
 async function scheduleList(){const ids=await myClassIds();if(!ids.length){$("scheduleList").innerHTML=empty("Belum ada kelas terdaftar");return;}const xs=await query(sb.from("class_schedule").select("id,title,schedule_date,start_time,end_time,description,class_id").in("class_id",ids).order("schedule_date"));const cmap=new Map(cs.map(x=>[x.id,x.label]));$("scheduleList").innerHTML=table(["Jadwal","Kelas","Tanggal","Waktu","Keterangan",...(isAdmin?["Aksi"]:[])],xs.map(x=>`<tr>${td(x.title)}${td(cmap.get(x.class_id))}${td(x.schedule_date)}${td(`${x.start_time}–${x.end_time}`)}${td(x.description)}${isAdmin?`<td><button type="button" style="background:#dc2626;color:#fff;border:0;border-radius:8px;padding:8px 12px" data-del-schedule="${esc(x.id)}">Hapus</button></td>`:""}</tr>`));if(isAdmin)$("scheduleList").querySelectorAll("[data-del-schedule]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Hapus jadwal ini?"))return;b.disabled=true;try{const r=await sb.from("class_schedule").delete().eq("id",b.dataset.delSchedule);if(r.error)throw r.error;toast("Jadwal dihapus");await scheduleList();}catch(x){b.disabled=false;toast(errText(x));}}));}
 await scheduleList();
}
async function attendancePage(c){
 const adminOrTeacher=["admin","guru"].includes(me.role),ids=await myClassIds();
 c.innerHTML=(adminOrTeacher?panel("Buat sesi absensi","Buat sesi absensi siswa atau guru untuk kelas yang dipilih.",formShell("sessionForm",selectField("Kelas","class_id",await classChoices())+formField("Tanggal","session_date","date")+selectField("Jenis absensi","attendance_type",[{id:"student",label:"Absensi siswa"},{id:"teacher",label:"Absensi guru"}])+formField("Catatan","notes","text",false))):"")+'<div id="attendanceList"></div><div id="attendanceDetail"></div>';
 if(adminOrTeacher)$("sessionForm").addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget,d=new FormData(form);
  try{const r=await sb.from("attendance_sessions").insert({class_id:val(d,"class_id"),session_date:val(d,"session_date"),attendance_type:val(d,"attendance_type"),created_by:me.id,notes:val(d,"notes")||null});if(r.error)throw r.error;form.reset();msg($("sessionFormMsg"),"Sesi absensi berhasil dibuat.","success");await attendanceList();}
  catch(x){msg($("sessionFormMsg"),errText(x),"error");}
 });
 async function classNameMap(classIds){
  if(!classIds.length)return new Map();
  const rows=await query(sb.from("classes").select("id,class_name,education_level,grade_level").in("id",classIds));
  return new Map(rows.map(x=>[x.id,x.class_name+" ("+(x.education_level||"")+" "+(x.grade_level||"")+")"]));
 }
 async function attendanceList(){
  $("attendanceDetail").innerHTML="";
  let sessions=[],records=[];
  if(me.role==="siswa"){
   const own=await studentRow();if(!own){$("attendanceList").innerHTML=empty("Data siswa belum tersedia.");return;}
   const enrollments=await query(sb.from("enrollments").select("class_id").eq("student_id",own.id).eq("status","active"));
   const classIds=[...new Set(enrollments.map(x=>x.class_id))];
   if(!classIds.length){$("attendanceList").innerHTML=empty("Belum ada kelas aktif.");return;}
   sessions=await query(sb.from("attendance_sessions").select("id,class_id,session_date,attendance_type,notes").in("class_id",classIds).order("session_date",{ascending:false}));
   if(sessions.length)records=await query(sb.from("attendance_records").select("session_id,attendance_status,notes,recorded_at").eq("profile_id",me.id).in("session_id",sessions.map(x=>x.id)));
   const rm=new Map(records.map(x=>[x.session_id,x])),cm=await classNameMap(classIds);
   $("attendanceList").innerHTML=sessions.length?table(["Tanggal","Kelas","Jenis","Kehadiran","Catatan"],sessions.map(x=>{const a=rm.get(x.id);return "<tr>"+td(x.session_date)+td(cm.get(x.class_id)||"-")+td(x.attendance_type==="student"?"Absensi siswa":"Absensi guru")+td(a?({present:"Hadir",sick:"Sakit",permission:"Izin",absent:"Tidak hadir"}[a.attendance_status]||a.attendance_status):"Belum diisi")+td(a?.notes||x.notes||"-")+"</tr>";})):empty("Belum ada sesi absensi untuk kelas kamu.");
   return;
  }
  if(!ids.length){$("attendanceList").innerHTML=empty("Belum ada kelas yang ditugaskan.");return;}
  sessions=await query(sb.from("attendance_sessions").select("id,class_id,session_date,attendance_type,notes").in("class_id",ids).order("session_date",{ascending:false}));
  const cm=await classNameMap(ids);
  if(sessions.length)records=await query(sb.from("attendance_records").select("session_id,profile_id,attendance_status,notes").in("session_id",sessions.map(x=>x.id)));
  const count=new Map();for(const a of records)count.set(a.session_id,(count.get(a.session_id)||0)+1);
  $("attendanceList").innerHTML=sessions.length?table(["Tanggal","Kelas","Jenis","Jumlah tercatat","Aksi"],sessions.map(x=>"<tr>"+td(x.session_date)+td(cm.get(x.class_id)||"-")+td(x.attendance_type==="student"?"Absensi siswa":"Absensi guru")+td(count.get(x.id)||0)+'<td><button type="button" data-open-attendance="'+esc(x.id)+'">'+(x.attendance_type==="student"?"Isi / lihat absensi":"Lihat absensi")+"</button> "+(adminOrTeacher?'<button type="button" data-del-attendance="'+esc(x.id)+'" style="background:#dc2626;color:#fff;border:0;border-radius:8px;padding:8px 12px">Hapus</button>':"")+"</td></tr>")):empty("Belum ada sesi absensi.");
  $("attendanceList").querySelectorAll("[data-open-attendance]").forEach(btn=>btn.addEventListener("click",()=>openAttendance(btn.dataset.openAttendance)));
  $("attendanceList").querySelectorAll("[data-del-attendance]").forEach(btn=>btn.addEventListener("click",async()=>{if(!confirm("Hapus sesi absensi ini beserta seluruh catatan kehadirannya?"))return;btn.disabled=true;try{const r=await sb.from("attendance_sessions").delete().eq("id",btn.dataset.delAttendance);if(r.error)throw r.error;toast("Sesi dan catatan absensi berhasil dihapus.");await attendanceList();}catch(x){btn.disabled=false;toast(errText(x));}}));
 }
 async function openAttendance(sessionId){
  const found=await query(sb.from("attendance_sessions").select("id,class_id,session_date,attendance_type,notes").eq("id",sessionId));
  const item=found[0];if(!item)return;
  const detail=$("attendanceDetail");
  if(item.attendance_type==="teacher"){
   const rows=await query(sb.from("attendance_records").select("profile_id,attendance_status,notes").eq("session_id",sessionId));
   const profiles=rows.length?await query(sb.from("profiles").select("id,full_name").in("id",rows.map(x=>x.profile_id))):[];
   const pm=new Map(profiles.map(x=>[x.id,x.full_name||"Guru"]));
   detail.innerHTML='<section class="panel"><h3>Absensi guru · '+esc(item.session_date)+'</h3>'+table(["Nama","Status","Catatan"],rows.map(x=>"<tr>"+td(pm.get(x.profile_id)||"Guru")+td(({present:"Hadir",sick:"Sakit",permission:"Izin",absent:"Tidak hadir"}[x.attendance_status]||x.attendance_status))+td(x.notes||"-")+"</tr>"))+"</section>";
   return;
  }
  const es=await query(sb.from("enrollments").select("student_id").eq("class_id",item.class_id).eq("status","active"));
  const studentIds=[...new Set(es.map(x=>x.student_id))];
  const students=studentIds.length?await query(sb.from("students").select("id,profile_id,grade_level").in("id",studentIds)):[];
  const profileIds=students.map(x=>x.profile_id).filter(Boolean);
  const profiles=profileIds.length?await query(sb.from("profiles").select("id,full_name").in("id",profileIds)):[];
  const pm=new Map(profiles.map(x=>[x.id,x.full_name||"Siswa"]));
  const existing=await query(sb.from("attendance_records").select("profile_id,attendance_status,notes").eq("session_id",sessionId));
  const em=new Map(existing.map(x=>[x.profile_id,x]));
  const statusLabel={present:"Hadir",sick:"Sakit",permission:"Izin",absent:"Tidak hadir"};
  const rows=students.map(st=>{
   const p=st.profile_id,a=em.get(p);
   return '<tr><td>'+esc(pm.get(p)||"Siswa")+'</td><td><select name="status_'+esc(p)+'"><option value="present" '+(a?.attendance_status==="present"?"selected":"") + '>Hadir</option><option value="sick" '+(a?.attendance_status==="sick"?"selected":"") + '>Sakit</option><option value="permission" '+(a?.attendance_status==="permission"?"selected":"") + '>Izin</option><option value="absent" '+(a?.attendance_status==="absent"?"selected":"") + '>Tidak hadir</option></select></td><td><input name="notes_'+esc(p)+'" value="'+esc(a?.notes||"")+'" placeholder="Opsional"></td></tr>';
  }).join("");
  detail.innerHTML='<section class="panel"><h3>Isi absensi siswa · '+esc(item.session_date)+'</h3><p class="muted">Pilih status untuk setiap siswa aktif, lalu simpan.</p>'+(students.length?'<form id="attendanceEntryForm"><div style="overflow-x:auto"><table><thead><tr><th>Nama siswa</th><th>Status</th><th>Catatan</th></tr></thead><tbody>'+rows+'</tbody></table></div><button type="submit">Simpan absensi</button><p id="attendanceEntryMsg"></p></form>':empty("Belum ada siswa aktif di kelas ini."))+"</section>";
  const form=$("attendanceEntryForm");if(!form)return;
  form.addEventListener("submit",async e=>{
   e.preventDefault();const button=form.querySelector('button[type="submit"]');button.disabled=true;
   try{
    const data=new FormData(form);
    for(const st of students){const p=st.profile_id;if(!p)continue;const status=data.get("status_"+p),notes=String(data.get("notes_"+p)||"").trim()||null,old=em.get(p);
     const result=old?await sb.from("attendance_records").update({attendance_status:status,notes:notes}).eq("session_id",sessionId).eq("profile_id",p):await sb.from("attendance_records").insert({session_id:sessionId,profile_id:p,attendance_status:status,notes:notes,recorded_by:me.id});
     if(result.error)throw result.error;
    }
    msg($("attendanceEntryMsg"),"Absensi berhasil disimpan.","success");await attendanceList();await openAttendance(sessionId);
   }catch(x){msg($("attendanceEntryMsg"),errText(x),"error");}
   finally{button.disabled=false;}
  });
 }
 await attendanceList();
}
async function materialsPage(c){
 const cs=await classChoices(),adminOrTeacher=["admin","guru"].includes(me.role),ss=await subjects();
 c.innerHTML=(adminOrTeacher?panel("Bagikan materi","Materi akan tersedia bagi siswa pada kelas terkait.",formShell("materialForm",selectField("Kelas","class_id",cs)+selectField("Mata pelajaran","subject_id",ss.map(x=>({id:x.id,label:x.subject_name})),false)+formField("Judul materi","title")+formField("Tautan file (opsional)","file_url","url",false)+formField("Tautan eksternal (opsional)","external_url","url",false)+'<div class="wide"><label>Deskripsi / isi materi</label><textarea name="content" rows="4"></textarea></div>')):"")+'<div id="materialList"></div>';
 if(adminOrTeacher)$("materialForm").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,formMsg=$("materialFormMsg"),d=new FormData(form);try{const r=await sb.from("materials").insert({class_id:val(d,"class_id"),subject_id:val(d,"subject_id")||null,title:val(d,"title"),description:val(d,"content")||null,content:val(d,"content")||null,file_url:val(d,"file_url")||null,external_url:val(d,"external_url")||null,created_by:me.id});if(r.error)throw r.error;if(form&&typeof form.reset==="function")form.reset();msg(formMsg,"Materi berhasil dibagikan.","success");try{await materialList();}catch(refreshError){msg(formMsg,"Materi berhasil disimpan, tetapi daftar belum dapat diperbarui. Muat ulang halaman. "+errText(refreshError),"error");}}catch(x){msg(formMsg,errText(x),"error");}});
 async function materialList(){const ids=await myClassIds();if(!ids.length){$("materialList").innerHTML=empty("Belum ada kelas");return;}const xs=await query(sb.from("materials").select("id,title,description,content,file_url,external_url,created_at,class_id").in("class_id",ids).order("created_at",{ascending:false}));$("materialList").innerHTML=xs.length?xs.map(x=>`<article class="panel" style="padding:17px;margin:12px 0"><h3>${esc(x.title)}</h3><p class="muted">${esc(x.description||"")}</p>${x.file_url?`<p><a href="${esc(x.file_url)}" target="_blank" rel="noopener">Buka file materi</a></p>`:""}${x.external_url?`<p><a href="${esc(x.external_url)}" target="_blank" rel="noopener">Buka tautan</a></p>`:""}<small class="muted">${esc(x.created_at||"")}</small><div style="margin-top:12px"><button type="button" data-del-material="${esc(x.id)}" style="background:#dc2626;color:#fff;border:0;border-radius:8px;padding:8px 12px">Hapus materi</button></div></article>`).join(""):empty("Belum ada materi");$("materialList").querySelectorAll("[data-del-material]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Hapus materi ini? Materi tidak lagi terlihat oleh siswa."))return;b.disabled=true;try{const r=await sb.from("materials").delete().eq("id",b.dataset.delMaterial);if(r.error)throw r.error;toast("Materi berhasil dihapus.");await materialList();}catch(x){b.disabled=false;toast(errText(x));}}));}
 await materialList();
}
async function gradesPage(c){
 const cs=await classChoices(),ss=await subjects(),adminOrTeacher=["admin","guru"].includes(me.role);
 if(me.role==="siswa"){const s=await studentRow();if(!s){c.innerHTML=empty("Profil siswa belum tersedia");return;}const xs=await query(sb.from("grades").select("grade_type,score,feedback,created_at,class_id").eq("student_id",s.id).order("created_at",{ascending:false}));c.innerHTML=table(["Jenis nilai","Nilai","Catatan","Tanggal"],xs.map(x=>`<tr>${td(x.grade_type)}${td(x.score)}${td(x.feedback)}${td(x.created_at)}</tr>`));return;}
 const students=await query(sb.from("students").select("id,profile_id,grade_level"));const profiles=students.length?await query(sb.from("profiles").select("id,full_name").in("id",students.map(x=>x.profile_id))):[];const pm=new Map(profiles.map(x=>[x.id,x.full_name]));
 const gradeTypes=[{id:"daily",label:"Nilai harian"},{id:"assignment",label:"Tugas"},{id:"exam",label:"Ujian"},{id:"midterm",label:"UTS"},{id:"final",label:"UAS"}];
 c.innerHTML=panel("Input nilai","Pilih jenis nilai yang sesuai. Nama kegiatan dapat ditulis pada kolom catatan.",formShell("gradeForm",selectField("Siswa","student_id",students.map(x=>({id:x.id,label:pm.get(x.profile_id)||"Siswa"})))+selectField("Kelas","class_id",cs)+selectField("Mata pelajaran","subject_id",ss.map(x=>({id:x.id,label:x.subject_name})),false)+selectField("Jenis nilai","grade_type",gradeTypes)+formField("Nilai","score","number",true,'min="0" max="100" step="0.01"')+formField("Catatan / nama kuis","feedback","text",false)))+'<div id="gradeList"></div>';
 $("gradeForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const form=e.currentTarget;
  const formMsg=$("gradeFormMsg");
  const d=new FormData(form);
  try{
   const r=await sb.from("grades").insert({student_id:val(d,"student_id"),class_id:val(d,"class_id"),subject_id:val(d,"subject_id")||null,grade_type:val(d,"grade_type"),score:Number(val(d,"score")),feedback:val(d,"feedback")||null,created_by:me.id});
   if(r.error)throw r.error;
  }catch(x){
   msg(formMsg,errText(x),"error");
   return;
  }
  if(form&&typeof form.reset==="function")form.reset();
  msg(formMsg,"Nilai berhasil disimpan.","success");
  try{
   await gradeList();
  }catch(x){
   msg(formMsg,"Nilai berhasil disimpan, tetapi daftar belum dapat diperbarui. Silakan muat ulang halaman. "+errText(x),"error");
  }
 });
 async function gradeList(){const ids=await myClassIds();if(!ids.length){$("gradeList").innerHTML=empty("Belum ada kelas");return;}const xs=await query(sb.from("grades").select("id,student_id,grade_type,score,feedback,created_at").in("class_id",ids).order("created_at",{ascending:false}));const sm=new Map(students.map(x=>[x.id,pm.get(x.profile_id)])),labels={daily:"Nilai harian",assignment:"Tugas",exam:"Ujian",midterm:"UTS",final:"UAS"};$("gradeList").innerHTML=table(["Siswa","Jenis","Nilai","Catatan","Aksi"],xs.map(x=>`<tr>${td(sm.get(x.student_id))}${td(labels[x.grade_type]||x.grade_type)}${td(x.score)}${td(x.feedback)}<td><button type="button" style="background:#dc2626;color:#fff;border:0;border-radius:8px;padding:8px 12px" data-del-grade="${esc(x.id)}">Hapus</button></td></tr>`));$("gradeList").querySelectorAll("[data-del-grade]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Hapus nilai ini?"))return;b.disabled=true;try{const r=await sb.from("grades").delete().eq("id",b.dataset.delGrade);if(r.error)throw r.error;toast("Nilai dihapus");await gradeList();}catch(x){b.disabled=false;toast(errText(x));}}));}
 await gradeList();
}
async function assessmentsPage(c){
 const cs=await classChoices(),adminOrTeacher=["admin","guru"].includes(me.role);
 c.innerHTML=(adminOrTeacher?panel("Buat ujian / tugas","Buat kegiatan belajar untuk kelas yang dipilih.",formShell("assessmentForm",selectField("Kelas","class_id",cs)+formField("Judul","title")+selectField("Jenis","assessment_type",[{id:"quiz",label:"Kuis"},{id:"daily_task",label:"Tugas Harian"},{id:"exam",label:"Ujian"},{id:"tryout",label:"Tryout"}])+'<div class="wide"><label>Soal</label><textarea name="question_text" rows="4" required placeholder="Tulis soal yang harus dijawab siswa"></textarea></div><div class="wide"><label>Petunjuk / deskripsi</label><textarea name="description" rows="3"></textarea></div>'+formField("Mulai (opsional)","start_at","datetime-local",false)+formField("Batas waktu (opsional)","due_at","datetime-local",false)+formField("Durasi menit (opsional)","duration_minutes","number",false,'min="1"'))):"")+'<div id="assessmentList"></div>';
 if(adminOrTeacher)$("assessmentForm").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget;const d=new FormData(form);try{const r=await sb.from("assessments").insert({class_id:val(d,"class_id"),title:val(d,"title"),question_text:val(d,"question_text")||null,description:val(d,"description")||null,assessment_type:val(d,"assessment_type"),created_by:me.id,start_at:val(d,"start_at")?new Date(val(d,"start_at")).toISOString():null,due_at:val(d,"due_at")?new Date(val(d,"due_at")).toISOString():null,duration_minutes:val(d,"duration_minutes")?Number(val(d,"duration_minutes")):null,status:"published"});if(r.error)throw r.error;form.reset();msg($("assessmentFormMsg"),"Ujian/tugas berhasil dibuat.","success");await assessmentList();}catch(x){msg($("assessmentFormMsg"),errText(x),"error");}});
 async function assessmentList(){
  const ids=await myClassIds();if(!ids.length){$("assessmentList").innerHTML=empty("Belum ada kelas");return;}
  const xs=await query(sb.from("assessments").select("id,title,question_text,description,assessment_type,start_at,due_at,status,class_id").in("class_id",ids).order("created_at",{ascending:false}));
  const my=me.role==="siswa"?await studentRow():null;
  const subs=my?await query(sb.from("assessment_submissions").select("assessment_id,status,score,feedback,answer_text,submitted_at").eq("student_id",my.id)):[];
  const sm=new Map(subs.map(x=>[x.assessment_id,x])),classMap=new Map(cs.map(x=>[x.id,x.label]));
  const studentInfo=x=>my?`<p class="tiny"><b>Nama:</b> ${esc(me.full_name||"Siswa")} · <b>Kelas:</b> ${esc(classMap.get(x.class_id)||"Kelas terdaftar")}</p>`:"";
  $("assessmentList").innerHTML=xs.length?xs.map(x=>{const sub=sm.get(x.id);return `<article class="panel" style="padding:17px;margin:12px 0"><h3>${esc(x.title)}</h3><p class="muted">${esc(x.assessment_type)} · ${esc(x.description||"")}</p>${x.question_text?`<div class="question-box"><b>Soal:</b><p>${esc(x.question_text)}</p></div>`:""}<p class="tiny">Mulai: ${esc(x.start_at||"-")} | Batas: ${esc(x.due_at||"-")}</p>${me.role==="siswa"?`${studentInfo(x)}<p>Status pengerjaan: <b>${esc(sub?.status||"Belum dikirim")}</b></p>${!sub?`<div class="wide"><label>Jawaban kamu</label><textarea rows="4" data-answer-for="${esc(x.id)}" placeholder="Tulis jawaban di sini"></textarea></div><button class="primary" data-submit-assessment="${esc(x.id)}">Kirim jawaban</button>`:`<p><b>Jawaban:</b> ${esc(sub.answer_text||"(kosong)")}</p><p class="tiny">Dikirim: ${esc(sub.submitted_at||"-")}</p>`}${sub?.score!=null?`<p>Nilai: ${esc(sub.score)} ${esc(sub.feedback||"")}</p>`:""}`:`<button type="button" class="secondary" data-view-submissions="${esc(x.id)}">Lihat pengumpulan siswa</button>${me.role==="admin"||me.role==="guru"?` <button type="button" style="background:#dc2626;color:#fff;border:0;border-radius:8px;padding:8px 12px" data-del-assessment="${esc(x.id)}">Hapus tugas/ujian</button>`:""}<div id="submission-detail-${esc(x.id)}"></div>`}</article>`}).join(""):empty("Belum ada ujian atau tugas");
  if(me.role==="siswa")$("assessmentList").querySelectorAll("[data-submit-assessment]").forEach(b=>b.addEventListener("click",async()=>{
   b.disabled=true;try{if(!my)throw new Error("Data siswa tidak ditemukan. Silakan masuk kembali.");const answer=$("assessmentList").querySelector(`[data-answer-for="${b.dataset.submitAssessment}"]`)?.value?.trim()||"";if(!answer)throw new Error("Tulis jawaban terlebih dahulu.");
    const inserted=await sb.from("assessment_submissions").insert({assessment_id:b.dataset.submitAssessment,student_id:my.id,status:"submitted",submitted_at:new Date().toISOString(),score:null,feedback:null,answer_text:answer}).select("id").single();if(inserted.error)throw inserted.error;if(!inserted.data?.id)throw new Error("Data pengiriman belum berhasil dibuat.");toast("Jawaban berhasil dikirim");await assessmentList();
   }catch(x){b.disabled=false;toast(errText(x));}
  }));
  if(adminOrTeacher){
   $("assessmentList").querySelectorAll("[data-view-submissions]").forEach(b=>b.addEventListener("click",async()=>{const id=b.dataset.viewSubmissions,slot=$("submission-detail-"+id);b.disabled=true;try{const rows=await query(sb.from("assessment_submissions").select("id,student_id,answer_text,status,submitted_at,score,feedback").eq("assessment_id",id).order("submitted_at",{ascending:false}));if(!rows.length){slot.innerHTML='<p class="muted">Belum ada siswa yang mengumpulkan.</p>';return;}const st=await query(sb.from("students").select("id,profile_id" ).in("id",rows.map(x=>x.student_id)));const prof=st.length?await query(sb.from("profiles").select("id,full_name").in("id",st.map(x=>x.profile_id))):[];const names=new Map(prof.map(x=>[x.id,x.full_name])),byStudent=new Map(st.map(x=>[x.id,names.get(x.profile_id)||"Siswa"]));slot.innerHTML=rows.map(x=>`<div class="submission-item"><b>${esc(byStudent.get(x.student_id))}</b><p>Kelas: ${esc(classMap.get(xs.find(a=>a.id===id)?.class_id)||"-")}</p><p>Status: ${esc(x.status||"-")}</p><p>Waktu pengumpulan: ${esc(x.submitted_at||"-")}</p><p><b>Jawaban:</b> ${esc(x.answer_text||"(tidak ada jawaban)")}</p>${x.score!=null?`<p>Nilai: ${esc(x.score)}</p>`:""}</div>`).join("");}catch(x){slot.innerHTML=`<p class="error">${esc(errText(x))}</p>`;}finally{b.disabled=false;}}));
   $("assessmentList").querySelectorAll("[data-del-assessment]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Hapus tugas/ujian ini? Data pengumpulan terkait mungkin ikut terpengaruh sesuai aturan database."))return;b.disabled=true;try{const r=await sb.from("assessments").delete().eq("id",b.dataset.delAssessment);if(r.error)throw r.error;toast("Tugas/ujian dihapus");await assessmentList();}catch(x){b.disabled=false;toast(errText(x));}}));
  }
 }

 await assessmentList();
}
async function progressPage(c){
 const cs=await classChoices(),ss=await subjects(),students=await query(sb.from("students").select("id,profile_id"));const ps=students.length?await query(sb.from("profiles").select("id,full_name").in("id",students.map(x=>x.profile_id))):[];const pm=new Map(ps.map(x=>[x.id,x.full_name]));
 c.innerHTML=panel("Catat partisipasi","Catat perkembangan dan partisipasi siswa.",formShell("progressForm",selectField("Siswa","student_id",students.map(x=>({id:x.id,label:pm.get(x.profile_id)||"Siswa"})))+selectField("Kelas","class_id",cs)+selectField("Mata pelajaran","subject_id",ss.map(x=>({id:x.id,label:x.subject_name})),false)+formField("Skor partisipasi","score","number",true,'min="0" max="100" step="0.01"')+formField("Catatan","notes","text",false)))+'<div id="progressList"></div>';
 $("progressForm").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,d=new FormData(form);try{const r=await sb.from("participation_scores").insert({student_id:val(d,"student_id"),class_id:val(d,"class_id"),subject_id:val(d,"subject_id")||null,score:Number(val(d,"score")),notes:val(d,"notes")||null,recorded_by:me.id});if(r.error)throw r.error;form.reset();msg($("progressFormMsg"),"Perkembangan tersimpan.","success");await progressList();}catch(x){msg($("progressFormMsg"),errText(x),"error");}});
 async function progressList(){const ids=await myClassIds();const xs=ids.length?await query(sb.from("participation_scores").select("id,student_id,score,notes,recorded_at").in("class_id",ids).order("recorded_at",{ascending:false})):[];const sm=new Map(students.map(x=>[x.id,pm.get(x.profile_id)]));$("progressList").innerHTML=table(["Siswa","Skor","Catatan","Tanggal","Aksi"],xs.map(x=>`<tr>${td(sm.get(x.student_id))}${td(x.score)}${td(x.notes)}${td(x.recorded_at)}<td><button type="button" data-del-progress="${esc(x.id)}" style="background:#dc2626;color:#fff;border:0;border-radius:8px;padding:8px 12px">Hapus</button></td></tr>`));$("progressList").querySelectorAll("[data-del-progress]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Hapus catatan perkembangan siswa ini?"))return;b.disabled=true;try{const r=await sb.from("participation_scores").delete().eq("id",b.dataset.delProgress);if(r.error)throw r.error;toast("Catatan perkembangan dihapus.");await progressList();}catch(x){b.disabled=false;toast(errText(x));}}));}
 await progressList();
}
async function announcementsPage(c){
 const admin=me.role==="admin";
 c.innerHTML=(admin?panel("Buat pengumuman","Pengumuman dapat ditujukan ke semua pengguna atau role tertentu.",formShell("announcementForm",formField("Judul","title")+selectField("Ditujukan kepada","target_role",["all","guru","siswa"].map(x=>({id:x,label:x==="all"?"Semua":x==="guru"?"Guru":"Siswa"})))+'<div class="wide"><label>Isi pengumuman</label><textarea name="content" rows="4" required></textarea></div>')):"")+'<div id="announcementList"></div>';
 if(admin)$("announcementForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const form=e.currentTarget;
  const formMsg=$("announcementFormMsg");
  const d=new FormData(form);
  try{
   const r=await sb.from("announcements").insert({
    title:val(d,"title"),
    content:val(d,"content"),
    created_by:me.id,
    target_role:val(d,"target_role"),
    status:"published",
    published_at:new Date().toISOString()
   });
   if(r.error)throw r.error;
  }catch(x){
   msg(formMsg,errText(x),"error");
   return;
  }
  if(form&&typeof form.reset==="function")form.reset();
  msg(formMsg,"Pengumuman berhasil diterbitkan.","success");
  try{
   await list();
  }catch(x){
   msg(formMsg,"Pengumuman berhasil disimpan, tetapi daftar belum dapat diperbarui. Silakan muat ulang halaman. "+errText(x),"error");
  }
 });
 async function list(){let q=sb.from("announcements").select("title,content,target_role,published_at,status").eq("status","published").order("published_at",{ascending:false});if(me.role!=="admin")q=q.in("target_role",["all",me.role]);const xs=await query(q);$("announcementList").innerHTML=xs.length?xs.map(x=>`<article class="panel" style="padding:17px;margin:12px 0"><h3>${esc(x.title)}</h3><p>${esc(x.content)}</p><small class="muted">${esc(x.published_at||"")}</small></article>`).join(""):empty("Belum ada pengumuman");}
 await list();
}
async function paymentsPage(c){
 if(me.role==="siswa"){const s=await studentRow();if(!s){c.innerHTML=empty("Profil siswa belum tersedia");return;}const xs=await query(sb.from("payments").select("amount,payment_method,payment_date,payment_status,proof_url,created_at").eq("student_id",s.id).order("created_at",{ascending:false}));c.innerHTML=table(["Jumlah","Metode","Tanggal","Status"],xs.map(x=>`<tr>${td("Rp "+Number(x.amount).toLocaleString("id-ID"))}${td(x.payment_method)}${td(x.payment_date)}${td(x.payment_status)}</tr>`));return;}
 const xs=await query(sb.from("payments").select("id,student_id,amount,payment_method,payment_date,payment_status").order("created_at",{ascending:false}));const students=await query(sb.from("students").select("id,profile_id"));const ps=students.length?await query(sb.from("profiles").select("id,full_name").in("id",students.map(x=>x.profile_id))):[];const pm=new Map(ps.map(x=>[x.id,x.full_name])),sm=new Map(students.map(x=>[x.id,pm.get(x.profile_id)]));
 c.innerHTML=table(["Siswa","Jumlah","Metode","Tanggal","Status","Ubah status"],xs.map(x=>`<tr>${td(sm.get(x.student_id))}${td("Rp "+Number(x.amount).toLocaleString("id-ID"))}${td(x.payment_method)}${td(x.payment_date)}${td(x.payment_status)}<td><select data-pay="${esc(x.id)}"><option value="pending" ${x.payment_status==="pending"?"selected":""}>Menunggu</option><option value="paid" ${x.payment_status==="paid"?"selected":""}>Lunas</option><option value="rejected" ${x.payment_status==="rejected"?"selected":""}>Ditolak</option></select></td></tr>`));
 c.querySelectorAll("[data-pay]").forEach(s=>s.addEventListener("change",async()=>{const r=await sb.from("payments").update({payment_status:s.value,verified_by:me.id}).eq("id",s.dataset.pay);if(r.error)toast(r.error.message);else toast("Status pembayaran diperbarui");}));
}
async function membershipPage(c){
 if(me.role==="admin"){
  c.innerHTML=panel("Buat paket membership","Atur paket layanan belajar.",formShell("planForm",formField("Nama paket","plan_name")+formField("Harga (Rp)","price","number",true,'min="0"')+formField("Durasi (hari)","duration_days","number",true,'min="1"')+formField("Deskripsi","description","text",false)))+'<div id="planList"></div>';
  $("planForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget);try{const r=await sb.from("membership_plans").insert({plan_name:val(d,"plan_name"),price:Number(val(d,"price")||0),duration_days:Number(val(d,"duration_days")),description:val(d,"description")||null,status:"active"});if(r.error)throw r.error;e.currentTarget.reset();msg($("planFormMsg"),"Paket dibuat.","success");await plans();}catch(x){msg($("planFormMsg"),errText(x),"error");}});
  async function plans(){const xs=await query(sb.from("membership_plans").select("plan_name,price,duration_days,status").order("created_at",{ascending:false}));$("planList").innerHTML=table(["Paket","Harga","Durasi","Status"],xs.map(x=>`<tr>${td(x.plan_name)}${td("Rp "+Number(x.price).toLocaleString("id-ID"))}${td(x.duration_days+" hari")}${td(x.status)}</tr>`));}await plans();
 }else{
  const s=await studentRow();if(!s){c.innerHTML=empty("Profil siswa belum tersedia");return;}const plans=await query(sb.from("membership_plans").select("id,plan_name,price,duration_days").eq("status","active"));const mine=await query(sb.from("memberships").select("status,start_date,end_date,plan_id").eq("student_id",s.id));const pmap=new Map(plans.map(x=>[x.id,x.plan_name]));
  c.innerHTML=table(["Paket tersedia","Harga","Durasi"],plans.map(x=>`<tr>${td(x.plan_name)}${td("Rp "+Number(x.price).toLocaleString("id-ID"))}${td(x.duration_days+" hari")}</tr>`))+'<h3>Membership saya</h3>'+table(["Paket","Status","Mulai","Berakhir"],mine.map(x=>`<tr>${td(pmap.get(x.plan_id)||"Paket")}${td(x.status)}${td(x.start_date)}${td(x.end_date)}</tr>`));
 }
}

async function learningPage(c){
 const manager=["admin","guru"].includes(me.role),statusName={draft:"Draf",published:"Dipublikasikan"};
 const subjectRows=(grades,tryouts,subjectList,classSubjectId)=>{
  const names=new Map(subjectList.map(x=>[x.id,x.subject_name]));
  const grouped=new Map();
  const get=id=>{const key=id||classSubjectId||"unspecified";if(!grouped.has(key))grouped.set(key,{subject_id:key,subject_name:names.get(key)||"Mata pelajaran",tasks:[],knowledge:[],tryout:[]});return grouped.get(key);};
  grades.forEach(g=>{const type=String(g.grade_type||"").toLowerCase(),row=get(g.subject_id);
   if(["daily","assignment","daily_task","task","homework"].includes(type))row.tasks.push(Number(g.score));
   else if(["knowledge","exam","midterm","final","quiz","test"].includes(type))row.knowledge.push(Number(g.score));
   else if(type==="tryout")row.tryout.push(Number(g.score));
  });
  tryouts.forEach(t=>get(t.subject_id).tryout.push(Number(t.score)));
  const avg=a=>a.length?a.reduce((n,v)=>n+v,0)/a.length:null;
  return [...grouped.values()].filter(x=>x.tasks.length||x.knowledge.length||x.tryout.length).map(x=>{const tugas=avg(x.tasks),pengetahuan=avg(x.knowledge),tryout=avg(x.tryout),parts=[tugas,pengetahuan,tryout].filter(v=>v!==null);return {subject_name:x.subject_name,tugas_harian:tugas,pengetahuan,tryout,rata_rata:parts.length?avg(parts):null};});
 };
 const scoreText=v=>v===null||v===undefined?"—":Number(v).toFixed(2);
 const reportMarkup=(d,period,year,semester,name,className)=>{
  const rows=Array.isArray(d.subject_rows)?d.subject_rows:[];
  const att=d.attendance||{};
  return '<section class="learning-print"><header class="learning-head"><div class="learning-brand">SMART <b>EDU CLASS</b><small>Belajar Lebih Mudah, Raih Masa Depan</small></div><div class="learning-title"><b>HASIL PEMBELAJARAN</b><small>'+esc(period)+' · '+esc(year||"")+' · '+esc(semester||"")+'</small></div></header><div class="learning-identity"><b>Nama Siswa</b><span>'+esc(name||d.student_name||"Siswa")+'</span><b>Kelas</b><span>'+esc(className||d.class_name||"-")+'</span></div><h3>Hasil Pembelajaran per Mata Pelajaran</h3><div class="learning-table-wrap"><table class="learning-score-table"><thead><tr><th>Mata Pelajaran</th><th>Nilai Tugas Harian</th><th>Nilai Pengetahuan</th><th>Nilai Tryout</th><th>Rata-rata</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.subject_name)+'</td><td>'+scoreText(x.tugas_harian)+'</td><td>'+scoreText(x.pengetahuan)+'</td><td>'+scoreText(x.tryout)+'</td><td><b>'+scoreText(x.rata_rata)+'</b></td></tr>').join("")+'</tbody></table></div><section class="learning-lower"><div class="learning-attendance"><h3>Rekap Absensi</h3><div class="learning-attendance-grid"><span><b>'+esc(att.present||0)+'</b>Hadir</span><span><b>'+esc(att.permission||0)+'</b>Izin</span><span><b>'+esc(att.sick||0)+'</b>Sakit</span><span><b>'+esc(att.absent||0)+'</b>Alpa</span></div></div><div class="learning-tutor"><h3>Catatan dari Tutor</h3><p>'+esc(d.tutor_note||"Belum ada catatan dari Tutor.")+'</p></div></section><footer class="learning-footer">SMART EDU CLASS · Bersama Kita Bisa!</footer></section>';
 };
 if(!manager){
  const st=await studentRow();if(!st){c.innerHTML=empty("Profil siswa belum tersedia");return;}
  const xs=await query(sb.from("learning_reports").select("id,period_name,academic_year,semester,report_data,published_at").eq("student_id",st.id).eq("status","published").order("published_at",{ascending:false}));
  c.innerHTML=xs.length?xs.map(x=>{const d=x.report_data||{};return '<article class="panel learning-report-card" style="padding:18px;margin:12px 0">'+reportMarkup(d,x.period_name,x.academic_year,x.semester,me.full_name,d.class_name)+'<button type="button" data-print-learning="'+esc(x.id)+'">Cetak / Simpan PDF</button></article>';}).join(""):empty("Belum ada hasil pembelajaran yang dipublikasikan","Hasil akan tersedia setelah Admin atau Tutor menerbitkannya.");
  c.querySelectorAll("[data-print-learning]").forEach(b=>b.addEventListener("click",()=>{const card=b.closest("article"),w=window.open("","_blank");if(!w){toast("Izinkan pop-up untuk mencetak PDF.");return;}w.document.write('<html><head><title>Hasil Pembelajaran SMART EDU CLASS</title><style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font:11px Arial;color:#172b4d;margin:0}.learning-head{display:flex;justify-content:space-between;align-items:center;border-bottom:4px solid #1684df;padding:0 0 14px}.learning-brand{font-size:20px;color:#d41491;font-weight:900}.learning-brand b{color:#17418c}.learning-brand small,.learning-title small{display:block;font-size:9px;color:#687997;margin-top:4px}.learning-title{text-align:right;background:#173d87;color:#fff;padding:12px 16px;border-radius:12px}.learning-title b{font-size:17px}.learning-title small{color:#fff}.learning-identity{display:grid;grid-template-columns:110px 1fr;gap:8px;margin:18px 0;padding:14px;background:#f0f5ff;border-left:4px solid #d41491;border-radius:8px}.learning-print h3{background:#d41491;color:white;padding:9px 12px;border-radius:8px;font-size:13px;margin:14px 0 8px}.learning-table-wrap{overflow:hidden;border:1px solid #d7e1f2;border-radius:10px}.learning-score-table{width:100%;border-collapse:collapse;font-size:10px}.learning-score-table th{background:#173d87;color:#fff;padding:10px 6px}.learning-score-table td{padding:10px 6px;text-align:center;border-bottom:1px solid #dce5f2}.learning-score-table td:first-child{text-align:left;font-weight:bold}.learning-score-table tr:nth-child(even){background:#f3f7ff}.learning-score-table td:last-child{color:#173d87;background:#e5f1ff;font-weight:bold}.learning-lower{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:18px}.learning-attendance,.learning-tutor{border:1px solid #d9e4f5;border-radius:10px;padding:10px}.learning-attendance h3,.learning-tutor h3{margin:-10px -10px 12px;border-radius:9px 9px 0 0}.learning-attendance-grid{display:grid;grid-template-columns:repeat(4,1fr);text-align:center;gap:4px}.learning-attendance-grid span{font-size:9px}.learning-attendance-grid b{display:block;color:#17418c;font-size:19px}.learning-tutor p{line-height:1.6;min-height:45px}.learning-footer{margin-top:22px;padding-top:12px;border-top:3px solid #d41491;color:#17418c;font-weight:bold;font-size:12px}@media print{.learning-print h3,.learning-title,.learning-score-table th{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body>'+card.querySelector(".learning-print").outerHTML+'</body></html>');w.document.close();w.focus();w.print();}));
  return;
 }
 const cs=await classChoices(),students=await query(sb.from("students").select("id,profile_id,grade_level")),ps=students.length?await query(sb.from("profiles").select("id,full_name").in("id",students.map(x=>x.profile_id))):[],names=new Map(ps.map(x=>[x.id,x.full_name||"Siswa"])),classMap=new Map(cs.map(x=>[x.id,x.label]));
 c.innerHTML=panel("Buat Hasil Pembelajaran","Pilih kelas dan siswa. Mapel mengikuti data nilai siswa pada kelas tersebut.",formShell("learningForm",selectField("Kelas","class_id",cs)+selectField("Siswa","student_id",[])+formField("Nama periode","period_name")+formField("Tahun ajaran","academic_year","text",false)+formField("Semester","semester","text",false)+'<div class="wide"><label>Catatan dari Tutor</label><textarea name="tutor_note" rows="3" placeholder="Catatan perkembangan belajar siswa"></textarea></div>'))+'<div id="learningList"></div><div id="learningPreview"></div>';
 const form=$("learningForm"),studentSelect=form.querySelector('[name="student_id"]');
 async function updateStudentOptions(){const cid=form.querySelector('[name="class_id"]').value;if(!cid){studentSelect.innerHTML='<option value="">Pilih kelas terlebih dahulu</option>';return;}const es=await query(sb.from("enrollments").select("student_id").eq("class_id",cid).eq("status","active"));const ids=[...new Set(es.map(x=>x.student_id))];const list=students.filter(x=>ids.includes(x.id));studentSelect.innerHTML='<option value="">Pilih siswa</option>'+list.map(x=>'<option value="'+esc(x.id)+'">'+esc(names.get(x.profile_id)||"Siswa")+'</option>').join("");}
 form.querySelector('[name="class_id"]').addEventListener("change",updateStudentOptions);
 form.addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(form),o=$("learningFormMsg");try{
  const sid=val(d,"student_id"),cid=val(d,"class_id"),period=val(d,"period_name");if(!sid||!cid||!period)throw Error("Lengkapi kelas, siswa, dan periode.");
  const [grades,subjectList,cl,assessments,progress]=await Promise.all([
   query(sb.from("grades").select("subject_id,grade_type,score,feedback,created_at").eq("student_id",sid).eq("class_id",cid).order("created_at")),
   subjects(),query(sb.from("classes").select("subject_id").eq("id",cid).limit(1)),
   query(sb.from("assessments").select("id,assessment_type,class_id").eq("class_id",cid).eq("assessment_type","tryout")),
   query(sb.from("participation_scores").select("score,notes,recorded_at").eq("student_id",sid).eq("class_id",cid).order("recorded_at"))
  ]);
  const assessmentIds=assessments.map(x=>x.id),submissions=assessmentIds.length?await query(sb.from("assessment_submissions").select("assessment_id,score,submitted_at").eq("student_id",sid).in("assessment_id",assessmentIds).not("score","is",null)):[];
  const classSubjectId=cl[0]?.subject_id||null,tryouts=submissions.map(x=>({...x,subject_id:classSubjectId})),rows=subjectRows(grades,tryouts,subjectList,classSubjectId);
  const sessions=await query(sb.from("attendance_sessions").select("id,session_date").eq("class_id",cid).eq("attendance_type","student"));
  const attendance={present:0,permission:0,sick:0,absent:0},profileId=students.find(x=>x.id===sid)?.profile_id;
  if(sessions.length&&profileId){const records=await query(sb.from("attendance_records").select("session_id,attendance_status").eq("profile_id",profileId).in("session_id",sessions.map(x=>x.id)));records.forEach(a=>{if(Object.hasOwn(attendance,a.attendance_status))attendance[a.attendance_status]++;});}
  const data={student_name:names.get(profileId)||"Siswa",class_name:classMap.get(cid)||"",subject_rows:rows,attendance,progress,tutor_note:val(d,"tutor_note")||"",generated_at:new Date().toISOString()};
  const r=await sb.from("learning_reports").upsert({student_id:sid,class_id:cid,period_name:period,academic_year:val(d,"academic_year")||null,semester:val(d,"semester")||null,report_data:data,status:"draft",created_by:me.id,published_by:null,published_at:null},{onConflict:"student_id,class_id,period_name"});if(r.error)throw r.error;
  msg(o,rows.length?"Draf tersimpan. Periksa pratinjau sebelum publikasi.":"Draf tersimpan, tetapi belum ada nilai mapel yang dapat ditampilkan.","success");
  $("learningPreview").innerHTML='<article class="panel" style="padding:16px;margin:14px 0">'+reportMarkup(data,period,val(d,"academic_year"),val(d,"semester"),data.student_name,data.class_name)+'</article>';await listReports();
 }catch(x){msg(o,errText(x),"error");}});
 async function listReports(){const ids=await myClassIds();if(!ids.length){$("learningList").innerHTML=empty("Belum ada kelas yang ditugaskan");return;}const xs=await query(sb.from("learning_reports").select("id,student_id,class_id,period_name,status,report_data").in("class_id",ids).order("created_at",{ascending:false}));$("learningList").innerHTML=xs.length?table(["Siswa","Kelas","Periode","Status","Aksi"],xs.map(x=>'<tr>'+td(names.get(students.find(s=>s.id===x.student_id)?.profile_id)||"Siswa")+td(classMap.get(x.class_id)||"-")+td(x.period_name)+td(statusName[x.status]||x.status)+'<td><button type="button" data-preview-learning="'+esc(x.id)+'">Pratinjau</button> <button type="button" data-publish-learning="'+esc(x.id)+'" '+(x.status==="published"?"disabled":"")+'>'+ (x.status==="published"?"Sudah terbit":"Publikasikan")+'</button></td></tr>')):empty("Belum ada hasil pembelajaran");
  $("learningList").querySelectorAll("[data-preview-learning]").forEach(b=>b.addEventListener("click",()=>{const x=xs.find(y=>y.id===b.dataset.previewLearning);if(x){const d=x.report_data||{};$("learningPreview").innerHTML='<article class="panel" style="padding:16px;margin:14px 0">'+reportMarkup(d,x.period_name,"","",d.student_name,d.class_name)+'</article>';}}));
  $("learningList").querySelectorAll("[data-publish-learning]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Publikasikan hasil pembelajaran ini? Siswa akan dapat melihat dan mencetaknya."))return;b.disabled=true;try{const r=await sb.from("learning_reports").update({status:"published",published_by:me.id,published_at:new Date().toISOString()}).eq("id",b.dataset.publishLearning);if(r.error)throw r.error;toast("Hasil pembelajaran dipublikasikan");await listReports();}catch(x){b.disabled=false;toast(errText(x));}}));
 }
 await updateStudentOptions();await listReports();
}

async function reportPage(c){
 const s=await studentRow();if(!s){c.innerHTML=empty("Profil siswa belum tersedia");return;}
 const [grades,periods]=await Promise.all([query(sb.from("grades").select("grade_type,score,feedback,period_id,subject_id").eq("student_id",s.id)),query(sb.from("grade_periods").select("id,name,academic_year,semester").order("academic_year",{ascending:false}))]);
 const pmap=new Map(periods.map(x=>[x.id,`${x.name} · ${x.academic_year} · ${x.semester}`]));
 c.innerHTML=table(["Periode","Jenis nilai","Nilai","Catatan"],grades.map(x=>`<tr>${td(pmap.get(x.period_id)||"Belum ditentukan")}${td(x.grade_type)}${td(x.score)}${td(x.feedback)}</tr>`));
}
async function profilePage(c){const s=me.role==="siswa"?await studentRow():null;c.innerHTML=panel("Profil saya","Informasi akun yang terdaftar.",`<p><b>Nama:</b> ${esc(me.full_name)}</p><p><b>Email:</b> ${esc(me.email)}</p><p><b>Peran:</b> ${esc(roleName[me.role])}</p>${s?`<p><b>Tingkat:</b> ${esc(s.grade_level||"-")}</p><p><b>Sekolah:</b> ${esc(s.school_name||"-")}</p>`:""}`);}
async function loadLeaderboard(target,period="daily"){
 if(!target)return;
 target.innerHTML='<div class="activity-empty">Memuat peringkat siswa...</div>';
 try{
  const r=await sb.rpc("get_smart_edu_leaderboard",{p_period:period});
  if(r.error)throw r.error;
  const rows=Array.isArray(r.data)?r.data:[];
  if(!rows.length){target.innerHTML='<div class="activity-empty">Belum ada nilai pada periode ini. Peringkat akan muncul otomatis setelah nilai dimasukkan.</div>';return;}
  const medal=["🥇","🥈","🥉"];
  const top=rows.slice(0,3),rest=rows.slice(3,8);
  const podium=top.map(x=>`<article class="leader-podium rank-${Number(x.rank_no)}"><div class="leader-medal">${medal[Number(x.rank_no)-1]||"🏅"}</div><div class="leader-avatar">${esc((x.student_name||"S").trim().charAt(0).toUpperCase())}</div><strong>${esc(x.student_name||"Siswa")}</strong><small>${esc(x.class_label||"Kelas aktif")} · Kelas ${esc(x.grade_level||"-")}</small><b>${Number(x.average_score||0).toFixed(1)}</b><small>Rata-rata nilai</small></article>`).join("");
  const list=rest.length?`<div class="leaderboard-continuation">${rest.map(x=>`<article class="leaderboard-next"><b class="leader-rank">${esc(x.rank_no)}</b><div class="leader-avatar small">${esc((x.student_name||"S").trim().charAt(0).toUpperCase())}</div><strong>${esc(x.student_name||"Siswa")}</strong><b class="leader-score">${Number(x.average_score||0).toFixed(1)}</b></article>`).join("")}</div>`:"";
  target.innerHTML=`<div class="leaderboard-podium">${podium}</div>${list}<p class="leaderboard-note">Peringkat dihitung otomatis dari rata-rata nilai yang tercatat pada periode ini.</p>`;
 }catch(e){
  target.innerHTML='<div class="activity-empty">Leaderboard belum dapat dimuat. Periksa pemasangan fungsi database leaderboard.</div>';
 }
}
async function dashboardPage(c){
 const ids=await myClassIds();
 const safe=async(q)=>{try{return await query(q);}catch(_){return[];}};
 const count=xs=>xs.length;
 let cards=[],recent=[],ann=[];
 if(me.role==="siswa"){
  const s=await studentRow();
  const [m,a,g]=await Promise.all([
   ids.length?safe(sb.from("materials").select("id,title,created_at").in("class_id",ids).order("created_at",{ascending:false}).limit(5)):[],
   ids.length?safe(sb.from("assessments").select("id,title,created_at,due_at").in("class_id",ids).order("created_at",{ascending:false}).limit(5)):[],
   s?safe(sb.from("grades").select("score,created_at,feedback").eq("student_id",s.id).order("created_at",{ascending:false}).limit(100)):[]
  ]);
  const avg=g.length?(g.reduce((n,x)=>n+Number(x.score||0),0)/g.length).toFixed(1):"—";
  cards=[ ["Total Materi",count(m),"Materi di kelasmu","📘","stat-blue"], ["Ujian & Tugas",count(a),"Kegiatan belajar tersedia","☑","stat-green"], ["Rata-rata Nilai",avg,g.length?"Dari nilai yang tercatat":"Belum ada nilai","🏆","stat-purple"], ["Kelas Diikuti",ids.length,"Kelas aktif","▦","stat-cyan"] ];
  recent=[...a.map(x=>({title:x.title,sub:"Ujian / tugas",date:x.created_at,icon:"📝",tone:"blue"})),...m.map(x=>({title:x.title,sub:"Materi belajar",date:x.created_at,icon:"📚",tone:"purple"}))].sort((x,y)=>String(y.date||"").localeCompare(String(x.date||""))).slice(0,3);
 }else if(me.role==="guru"){
  const [m,a,st]=await Promise.all([
   ids.length?safe(sb.from("materials").select("id,title,created_at").in("class_id",ids).order("created_at",{ascending:false}).limit(5)):[],
   ids.length?safe(sb.from("assessments").select("id,title,created_at").in("class_id",ids).order("created_at",{ascending:false}).limit(5)):[],
   safe(sb.from("students").select("id,grade_level").limit(500))
  ]);
  cards=[["Kelas Saya",ids.length,"Kelas yang diampu","🏫","stat-blue"],["Materi Dibagikan",m.length,"Materi terbaru","📘","stat-green"],["Ujian & Tugas",a.length,"Kegiatan dibuat","📝","stat-purple"],["Data Siswa",st.length,"Siswa terdaftar","👥","stat-cyan"]];
  recent=[...a.map(x=>({title:x.title,sub:"Ujian / tugas",date:x.created_at,icon:"📝",tone:"blue"})),...m.map(x=>({title:x.title,sub:"Materi dibagikan",date:x.created_at,icon:"📚",tone:"purple"}))].sort((x,y)=>String(y.date||"").localeCompare(String(x.date||""))).slice(0,3);
 }else{
  const [cl,st,ts,an]=await Promise.all([
   safe(sb.from("classes").select("id,class_name").limit(500)),safe(sb.from("students").select("id").limit(1000)),safe(sb.from("teachers").select("id").limit(500)),safe(sb.from("announcements").select("title,content,published_at,status").eq("status","published").order("published_at",{ascending:false}).limit(3))
  ]);
  ann=an;
  cards=[["Total Kelas",cl.length,"Kelas terdaftar","🏫","stat-blue"],["Total Siswa",st.length,"Data siswa","👥","stat-green"],["Total Guru",ts.length,"Pengajar terdaftar","👩‍🏫","stat-purple"],["Pengumuman",an.length,"Pengumuman terbaru","📢","stat-cyan"]];
  recent=an.map(x=>({title:x.title,sub:"Pengumuman",date:x.published_at,icon:"📢",tone:"pink"}));
 }
 // Perbaikan: dashboard guru dan siswa juga mengambil pengumuman sesuai target role.
 if(me.role!=="admin"){
  ann=await safe(
   sb.from("announcements")
    .select("title,content,published_at,status")
    .eq("status","published")
    .in("target_role",["all",me.role])
    .order("published_at",{ascending:false})
    .limit(3)
  );
 }
 const who=esc((me.full_name||me.email||"Teman").split(" ")[0]);
 const heroTitle=me.role==="siswa"?`Selamat Datang, ${who}!`:me.role==="guru"?`Selamat Mengajar, ${who}!`:`Selamat Datang, ${who}!`;
 const heroSub=me.role==="siswa"?"Terus belajar dan raih prestasi terbaikmu di SMART EDU CLASS ✨":me.role==="guru"?"Terus dampingi dan inspirasi perjalanan belajar siswa ✨":"Kelola kegiatan belajar SMART EDU CLASS dengan mudah ✨";
 const activity=recent.length?recent.map(x=>`<div class="activity-row"><div class="activity-icon ${x.tone}">${x.icon}</div><div class="activity-copy"><strong>${esc(x.title||"Aktivitas")}</strong><small>${esc(x.sub)}${x.date?" · "+esc(new Date(x.date).toLocaleDateString("id-ID")):""}</small></div><span class="activity-state">Tersedia</span></div>`).join(""):`<div class="activity-empty">Aktivitas terbaru akan muncul di sini setelah ada data.</div>`;
 const announcement=ann.length?ann.map(x=>`<div class="announcement-row"><span class="announcement-icon">▦</span><div><strong>${esc(x.title)}</strong><small>${esc(x.content||"")}</small></div></div>`).join(""):`<div class="activity-empty">Belum ada pengumuman terbaru.</div>`;
 c.innerHTML=`<section class="dashboard-hero"><div class="hero-copy"><span class="hero-kicker">RUANG BELAJAR DIGITAL</span><h2>${heroTitle}</h2><p>${heroSub}</p></div><div class="hero-art ramadan-scene" aria-hidden="true"><div class="sunset-sun"></div><div class="sunset-moon">☾</div><div class="ramadan-lantern lantern-one"><span class="fanous-crown"></span><span class="fanous-glass"></span><span class="fanous-base"></span></div><div class="ramadan-lantern lantern-two"><span class="fanous-crown"></span><span class="fanous-glass"></span><span class="fanous-base"></span></div><div class="ramadan-lantern lantern-three"><span class="fanous-crown"></span><span class="fanous-glass"></span><span class="fanous-base"></span></div><div class="ramadan-mosque"><div class="mosque-dome"></div><div class="mosque-minaret minaret-left"></div><div class="mosque-minaret minaret-right"></div><div class="mosque-body"></div></div><div class="sunset-horizon"></div><span class="sunset-star star-a">✦</span><span class="sunset-star star-b">✧</span><span class="sunset-star star-c">✦</span></div></section>
 <section class="stats-grid">${cards.map(x=>`<article class="stat-card ${x[4]}"><div class="stat-symbol">${x[3]}</div><div class="stat-info"><span>${x[0]}</span><strong>${x[1]}</strong><small>${x[2]}</small></div><span class="stat-arrow">➜</span></article>`).join("")}</section>
 <section class="dashboard-panel leaderboard-panel"><div class="dash-panel-head"><h2><span>🏆</span> Leaderboard SMART EDU CLASS</h2><span class="panel-link">Peringkat otomatis</span></div><div class="leaderboard-tabs"><button type="button" class="leaderboard-tab active" data-leader-period="daily">Harian</button><button type="button" class="leaderboard-tab" data-leader-period="monthly">Bulanan</button></div><div id="leaderboardContent" class="leaderboard-content"><div class="activity-empty">Memuat peringkat siswa...</div></div></section>
 <section class="dashboard-panel activity-panel"><div class="dash-panel-head"><h2><span>◷</span> Aktivitas Terbaru</h2><span class="panel-link">SMART EDU CLASS</span></div>${activity}</section>
 <section class="achievement-banner"><div class="trophy-art">🏆</div><div><strong>${me.role==="siswa"?"Kamu Hebat!":me.role==="guru"?"Guru Inspiratif!":"Terus Berkembang!"}</strong><p>${me.role==="siswa"?"Terus pertahankan semangat belajarmu!":"Terus bangun lingkungan belajar yang menyenangkan!"}</p></div><span class="banner-star">✦</span></section>
 <section class="dashboard-panel announcement-panel"><div class="dash-panel-head"><h2><span>📢</span> Pengumuman</h2><span class="panel-link">Informasi terbaru</span></div>${announcement}</section>`;
 const leaderboardTarget=$("leaderboardContent");
 const leaderboardTabs=c.querySelectorAll("[data-leader-period]");
 leaderboardTabs.forEach(b=>b.addEventListener("click",async()=>{leaderboardTabs.forEach(x=>x.classList.toggle("active",x===b));await loadLeaderboard(leaderboardTarget,b.dataset.leaderPeriod);}));
 await loadLeaderboard(leaderboardTarget,"daily");
}
async function render(){
 nav();document.querySelector(".welcome").classList.toggle("dashboard-hidden",page==="dashboard");$("pageTitle").textContent=labels[page]||"Dashboard";$("welcomeText").textContent=`${page==="dashboard"?"Selamat datang":"Bagian "+(labels[page]||"")} · ${me.full_name||me.email}`;
 const c=$("pageContent");c.innerHTML=empty("Memuat data","Mohon tunggu...");
 try{
  if(page==="dashboard"){await dashboardPage(c);}
  else if(page==="accounts"&&me.role==="admin")await accountsPage(c);
  else if(page==="subjects"&&me.role==="admin")await subjectsPage(c);
  else if(page==="classes"&&me.role==="admin")await classesPage(c);
  else if(page==="myclasses"||page==="classes"){const cs=await classChoices(),roster=await classRoster(cs.map(x=>x.id));const rows=cs.map(x=>{const students=roster.get(x.id)||[],names=students.map(s=>esc(s.name)+(s.grade?" (Kelas "+esc(s.grade)+")":""));return `<tr>${td(x.class_name)}${td(x.education_level)}${td(x.grade_level)}${td(students.length)}<td><button type="button" data-roster-toggle="${esc(x.id)}">${students.length?"Lihat siswa":"Kosong"}</button></td></tr><tr data-roster-detail="${esc(x.id)}" hidden><td colspan="5" style="padding:14px;background:#f8faff"><strong>Daftar siswa aktif</strong><div style="margin-top:8px">${names.length?names.map((n,i)=>(i+1)+". "+n).join("<br>"):"Belum ada siswa aktif di kelas ini."}</div></td></tr>`;});c.innerHTML=table(["Nama kelas","Jenjang","Tingkat","Jumlah siswa","Daftar siswa"],rows);c.querySelectorAll("[data-roster-toggle]").forEach(b=>b.addEventListener("click",()=>{const row=c.querySelector('[data-roster-detail="'+b.dataset.rosterToggle+'"]');if(row)row.hidden=!row.hidden;}));}
  else if(page==="schedule")await schedulePage(c);
  else if(page==="attendance")await attendancePage(c);
  else if(page==="materials")await materialsPage(c);
  else if(page==="grades")await gradesPage(c);
  else if(page==="assessments"||page==="tasks")await assessmentsPage(c);
  else if(page==="progress")await progressPage(c);
  else if(page==="announcements")await announcementsPage(c);
  else if(page==="payments"&&me.role==="admin")await paymentsPage(c);
  else if(page==="membership")await membershipPage(c);
  else if(page==="learning")await learningPage(c);
  else if(page==="report")await reportPage(c);
  else if(page==="profile")await profilePage(c);
  else c.innerHTML=empty("Belum ada data","Data belum tersedia untuk akun ini.");
 }catch(e){c.innerHTML=empty("Data belum dapat dimuat",errText(e));}
}
async function loadProfile(session){
 const r=await sb.from("profiles").select("id,full_name,email,role").eq("id",session.user.id).single();
 if(r.error||!r.data||!menus[r.data.role]){await sb.auth.signOut();$("loginView").classList.remove("hidden");$("appView").classList.add("hidden");msg($("loginMessage"),"Profil akun tidak ditemukan atau perannya belum sesuai. Hubungi Admin.","error");return;}
 me=r.data;$("topProfileName").textContent=me.full_name||me.email;$("topProfileRole").textContent=roleName[me.role];$("topAvatar").textContent=(me.full_name||"S").trim().charAt(0).toUpperCase();$("profileName").textContent=me.full_name||me.email;$("profileRole").textContent=roleName[me.role];$("avatarInitial").textContent=(me.full_name||"S").trim().charAt(0).toUpperCase();$("roleEyebrow").textContent=roleName[me.role].toUpperCase();page="dashboard";$("loginView").classList.add("hidden");$("appView").classList.remove("hidden");await render();
}
async function init(){
 if(!ready||!window.supabase?.createClient){msg($("loginMessage"),"Konfigurasi Supabase belum tersedia. Periksa config.js.","error");return;}
 sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
 $("loginForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.currentTarget.querySelector("button[type=submit]");b.disabled=true;b.textContent="Memeriksa...";msg($("loginMessage"),"");const r=await sb.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});b.disabled=false;b.textContent="Masuk";if(r.error){msg($("loginMessage"),"Email atau kata sandi tidak sesuai.","error");return;}await loadProfile(r.data.session);});
 $("logoutBtn").addEventListener("click",async()=>{await sb.auth.signOut();me=null;$("loginView").classList.remove("hidden");$("appView").classList.add("hidden");$("loginForm").reset();});
 $("menuToggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
 const s=await sb.auth.getSession();if(s.data.session)await loadProfile(s.data.session);
 sb.auth.onAuthStateChange((_e,session)=>{if(session&&!me)setTimeout(()=>loadProfile(session),0);if(!session){me=null;$("loginView").classList.remove("hidden");$("appView").classList.add("hidden");}});
}
document.addEventListener("DOMContentLoaded",init);
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
})();