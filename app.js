(() => {
"use strict";
const cfg=window.SMART_EDU_CONFIG||{},$=id=>document.getElementById(id);
const ready=cfg.SUPABASE_URL&&cfg.SUPABASE_ANON_KEY&&!String(cfg.SUPABASE_URL).includes("TEMPEL_")&&!String(cfg.SUPABASE_ANON_KEY).includes("TEMPEL_");
let sb=null,me=null,page="dashboard";
const menus={
 admin:[["dashboard","Dashboard"],["accounts","Manajemen Akun"],["classes","Kelas"],["subjects","Mata Pelajaran"],["schedule","Jadwal"],["attendance","Absensi"],["grades","Nilai & Raport"],["payments","Pembayaran"],["membership","Membership"],["announcements","Pengumuman"]],
 guru:[["dashboard","Dashboard"],["myclasses","Kelas Saya"],["attendance","Absensi"],["assessments","Ujian & Tugas"],["grades","Penilaian"],["materials","Materi"],["progress","Perkembangan"]],
 siswa:[["dashboard","Beranda"],["schedule","Jadwal"],["attendance","Absensi"],["materials","Materi"],["assessments","Ujian & Tryout"],["tasks","Tugas"],["grades","Nilai Harian"],["report","Raport Semester"],["profile","Profil Saya"]]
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
 $("navigation").innerHTML=(menus[me.role]||[]).map(([k,n])=>`<button class="nav-item ${page===k?"active":""}" data-page="${k}"><span>•</span>${esc(n)}</button>`).join("");
 $("navigation").querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>{page=b.dataset.page;$("sidebar").classList.remove("open");render();}));
}
async function listSubjects(target){
 const xs=await subjects();target.innerHTML='<h3 style="margin:22px 0 10px;font-size:15px">Daftar mata pelajaran</h3>'+table(["Mata pelajaran","Deskripsi"],xs.map(x=>`<tr>${td(x.subject_name)}${td(x.description)}</tr>`));
}
async function listClasses(target){
 const cs=await query(sb.from("classes").select("id,class_name,education_level,grade_level,subject_id,status,price").order("class_name"));
 const ss=await subjects(),sm=new Map(ss.map(x=>[x.id,x.subject_name]));
 target.innerHTML='<h3 style="margin:22px 0 10px;font-size:15px">Daftar kelas</h3>'+table(["Kelas","Jenjang","Mapel","Biaya","Status"],cs.map(x=>`<tr>${td(x.class_name)}${td(`${x.education_level} ${x.grade_level||""}`)}${td(sm.get(x.subject_id))}${td("Rp "+Number(x.price||0).toLocaleString("id-ID"))}${td(x.status)}</tr>`));
}
async function accountsPage(c){
 c.innerHTML=panel("Buat akun baru","Akun Guru dan Siswa dibuat melalui aplikasi.",formShell("accountForm",formField("Nama lengkap","full_name")+formField("Email","email","email")+formField("Kata sandi sementara","password","password",true,'minlength="8"')+selectField("Peran","role",[{id:"guru",label:"Guru"},{id:"siswa",label:"Siswa"}])));
 $("accountForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,o=$("accountFormMsg");const d={full_name:val(new FormData(f),"full_name"),email:val(new FormData(f),"email"),password:val(new FormData(f),"password"),role:val(new FormData(f),"role")};try{const s=await sb.auth.getSession();const token=s.data.session?.access_token;if(!token)throw Error("Sesi berakhir, silakan masuk kembali.");const r=await sb.functions.invoke("admin-create-account",{body:d,headers:{Authorization:`Bearer ${token}`}});if(r.error)throw r.error;if(!r.data?.success)throw Error(r.data?.error||"Akun gagal dibuat.");f.reset();msg(o,"Akun berhasil dibuat.","success");toast("Akun berhasil dibuat");}catch(x){msg(o,errText(x),"error");}});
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
 if(isAdmin)$("scheduleForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget);try{const r=await sb.from("class_schedule").insert({class_id:val(d,"class_id"),title:val(d,"title"),schedule_date:val(d,"schedule_date"),start_time:val(d,"start_time"),end_time:val(d,"end_time"),description:val(d,"description")||null,teacher_id:null});if(r.error)throw r.error;e.currentTarget.reset();msg($("scheduleFormMsg"),"Jadwal tersimpan.","success");await scheduleList();}catch(x){msg($("scheduleFormMsg"),errText(x),"error");}});
 async function scheduleList(){const ids=await myClassIds();if(!ids.length){$("scheduleList").innerHTML=empty("Belum ada kelas terdaftar");return;}const xs=await query(sb.from("class_schedule").select("title,schedule_date,start_time,end_time,description,class_id").in("class_id",ids).order("schedule_date"));const cmap=new Map(cs.map(x=>[x.id,x.label]));$("scheduleList").innerHTML=table(["Jadwal","Kelas","Tanggal","Waktu","Keterangan"],xs.map(x=>`<tr>${td(x.title)}${td(cmap.get(x.class_id))}${td(x.schedule_date)}${td(`${x.start_time}–${x.end_time}`)}${td(x.description)}</tr>`));}
 await scheduleList();
}
async function attendancePage(c){
 const cs=await classChoices(),canManage=["admin","guru"].includes(me.role);
 c.innerHTML=(canManage?panel("Buat sesi absensi","Buat sesi untuk kelas dan tanggal tertentu.",formShell("sessionForm",selectField("Kelas","class_id",cs)+formField("Tanggal","session_date","date")+formField("Catatan","notes","text",false))):"")+'<div id="attendanceList"></div><div id="attendanceEditor"></div>';
 if(canManage)$("sessionForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget);try{const r=await sb.from("attendance_sessions").insert({class_id:val(d,"class_id"),session_date:val(d,"session_date"),attendance_type:"student",created_by:me.id,notes:val(d,"notes")||null});if(r.error)throw r.error;e.currentTarget.reset();msg($("sessionFormMsg"),"Sesi absensi dibuat.","success");await attendanceList();}catch(x){msg($("sessionFormMsg"),errText(x),"error");}});
 async function attendanceList(){
  if(me.role==="siswa"){
   const rows=await query(sb.from("attendance_records").select("attendance_status,notes,recorded_at,session_id").eq("profile_id",me.id).order("recorded_at",{ascending:false}));
   const ids=[...new Set(rows.map(x=>x.session_id))],ss=ids.length?await query(sb.from("attendance_sessions").select("id,session_date").in("id",ids)):[],sm=new Map(ss.map(x=>[x.id,x]));
   $("attendanceList").innerHTML=table(["Tanggal","Status","Catatan"],rows.map(x=>`<tr>${td(sm.get(x.session_id)?.session_date)}${td(x.attendance_status)}${td(x.notes)}</tr>`));return;
  }
  const ids=await myClassIds(),ss=ids.length?await query(sb.from("attendance_sessions").select("id,class_id,session_date,notes").in("class_id",ids).eq("attendance_type","student").order("session_date",{ascending:false})):[],cm=new Map(cs.map(x=>[x.id,x.label]));
  $("attendanceList").innerHTML=ss.length?ss.map(x=>`<article class="panel" style="padding:15px;margin:12px 0"><h3>${esc(cm.get(x.class_id)||"Kelas")} · ${esc(x.session_date)}</h3><p>${esc(x.notes||"")}</p><button class="primary" data-session="${esc(x.id)}" data-class="${esc(x.class_id)}">Isi / lihat kehadiran</button></article>`).join(""):empty("Belum ada sesi absensi");
  $("attendanceList").querySelectorAll("[data-session]").forEach(b=>b.addEventListener("click",()=>editAttendance(b.dataset.session,b.dataset.class)));
 }
 async function editAttendance(sessionId,classId){
  const es=await query(sb.from("enrollments").select("student_id").eq("class_id",classId).eq("status","active")),sids=[...new Set(es.map(x=>x.student_id))];
  const students=sids.length?await query(sb.from("students").select("id,profile_id").in("id",sids)):[],ps=students.length?await query(sb.from("profiles").select("id,full_name,email").in("id",students.map(x=>x.profile_id))):[],pm=new Map(ps.map(x=>[x.id,x.full_name||x.email||"Siswa"]));
  const old=await query(sb.from("attendance_records").select("id,profile_id,attendance_status,notes").eq("session_id",sessionId)),rm=new Map(old.map(x=>[x.profile_id,x]));
  $("attendanceEditor").innerHTML=panel("Daftar kehadiran","Pilih status setiap siswa lalu simpan.",`<form id="attendanceRecordForm">${students.length?students.map(st=>{const a=rm.get(st.profile_id);return `<div style="padding:10px 0;border-bottom:1px solid #eee"><b>${esc(pm.get(st.profile_id)||"Siswa")}</b><input type="hidden" name="profile_id" value="${esc(st.profile_id)}"><label>Status</label><select name="status_${esc(st.profile_id)}"><option value="present" ${a?.attendance_status==="present"?"selected":""}>Hadir</option><option value="sick" ${a?.attendance_status==="sick"?"selected":""}>Sakit</option><option value="permission" ${a?.attendance_status==="permission"?"selected":""}>Izin</option><option value="absent" ${a?.attendance_status==="absent"?"selected":""}>Tidak hadir</option></select><label>Catatan</label><input name="notes_${esc(st.profile_id)}" value="${esc(a?.notes||"")}"></div>`}).join(""):empty("Belum ada siswa aktif di kelas ini")}<div class="form-actions"><button class="primary" type="submit" ${students.length?"":"disabled"}>Simpan kehadiran</button></div><p id="attendanceRecordMsg" class="message" role="status"></p></form>`);
  $("attendanceRecordForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget);try{for(const st of students){const a=rm.get(st.profile_id),row={session_id:sessionId,profile_id:st.profile_id,attendance_status:val(d,"status_"+st.profile_id),notes:val(d,"notes_"+st.profile_id)||null,recorded_by:me.id},r=a?await sb.from("attendance_records").update(row).eq("id",a.id):await sb.from("attendance_records").insert(row);if(r.error)throw r.error;}msg($("attendanceRecordMsg"),"Kehadiran berhasil disimpan.","success");await attendanceList();}catch(x){msg($("attendanceRecordMsg"),errText(x),"error");}});
 }
 await attendanceList();
}
async function materialsPage(c){
 const cs=await classChoices(),adminOrTeacher=["admin","guru"].includes(me.role),ss=await subjects();
 c.innerHTML=(adminOrTeacher?panel("Bagikan materi","Materi akan tersedia bagi siswa pada kelas terkait.",formShell("materialForm",selectField("Kelas","class_id",cs)+selectField("Mata pelajaran","subject_id",ss.map(x=>({id:x.id,label:x.subject_name})),false)+formField("Judul materi","title")+formField("Tautan file (opsional)","file_url","url",false)+formField("Tautan eksternal (opsional)","external_url","url",false)+'<div class="wide"><label>Deskripsi / isi materi</label><textarea name="content" rows="4"></textarea></div>')):"")+'<div id="materialList"></div>';
 if(adminOrTeacher)$("materialForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget);try{const r=await sb.from("materials").insert({class_id:val(d,"class_id"),subject_id:val(d,"subject_id")||null,title:val(d,"title"),description:val(d,"content")||null,content:val(d,"content")||null,file_url:val(d,"file_url")||null,external_url:val(d,"external_url")||null,created_by:me.id});if(r.error)throw r.error;e.currentTarget.reset();msg($("materialFormMsg"),"Materi berhasil dibagikan.","success");await materialList();}catch(x){msg($("materialFormMsg"),errText(x),"error");}});
 async function materialList(){const ids=await myClassIds();if(!ids.length){$("materialList").innerHTML=empty("Belum ada kelas");return;}const xs=await query(sb.from("materials").select("title,description,content,file_url,external_url,created_at,class_id").in("class_id",ids).order("created_at",{ascending:false}));$("materialList").innerHTML=xs.length?xs.map(x=>`<article class="panel" style="padding:17px;margin:12px 0"><h3>${esc(x.title)}</h3><p class="muted">${esc(x.description||"")}</p>${x.file_url?`<p><a href="${esc(x.file_url)}" target="_blank" rel="noopener">Buka file materi</a></p>`:""}${x.external_url?`<p><a href="${esc(x.external_url)}" target="_blank" rel="noopener">Buka tautan</a></p>`:""}<small class="muted">${esc(x.created_at||"")}</small></article>`).join(""):empty("Belum ada materi");}
 await materialList();
}
async function gradesPage(c){
 const cs=await classChoices(),ss=await subjects(),adminOrTeacher=["admin","guru"].includes(me.role);
 if(me.role==="siswa"){const s=await studentRow();if(!s){c.innerHTML=empty("Profil siswa belum tersedia");return;}const xs=await query(sb.from("grades").select("grade_type,score,feedback,created_at,class_id").eq("student_id",s.id).order("created_at",{ascending:false}));c.innerHTML=table(["Jenis nilai","Nilai","Catatan","Tanggal"],xs.map(x=>`<tr>${td(x.grade_type)}${td(x.score)}${td(x.feedback)}${td(x.created_at)}</tr>`));return;}
 const students=await query(sb.from("students").select("id,profile_id,grade_level"));const profiles=students.length?await query(sb.from("profiles").select("id,full_name").in("id",students.map(x=>x.profile_id))):[];const pm=new Map(profiles.map(x=>[x.id,x.full_name]));
 c.innerHTML=panel("Input nilai","Nilai dapat dicatat per siswa dan kelas.",formShell("gradeForm",selectField("Siswa","student_id",students.map(x=>({id:x.id,label:pm.get(x.profile_id)||"Siswa"})))+selectField("Kelas","class_id",cs)+selectField("Mata pelajaran","subject_id",ss.map(x=>({id:x.id,label:x.subject_name})),false)+formField("Jenis nilai","grade_type")+formField("Nilai","score","number",true,'min="0" max="100" step="0.01"')+formField("Catatan","feedback","text",false)))+'<div id="gradeList"></div>';
 $("gradeForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget);try{const r=await sb.from("grades").insert({student_id:val(d,"student_id"),class_id:val(d,"class_id"),subject_id:val(d,"subject_id")||null,grade_type:val(d,"grade_type"),score:Number(val(d,"score")),feedback:val(d,"feedback")||null,created_by:me.id});if(r.error)throw r.error;e.currentTarget.reset();msg($("gradeFormMsg"),"Nilai tersimpan.","success");await gradeList();}catch(x){msg($("gradeFormMsg"),errText(x),"error");}});
 async function gradeList(){const ids=await myClassIds();if(!ids.length){$("gradeList").innerHTML=empty("Belum ada kelas");return;}const xs=await query(sb.from("grades").select("student_id,grade_type,score,feedback,created_at").in("class_id",ids).order("created_at",{ascending:false}));const sm=new Map(students.map(x=>[x.id,pm.get(x.profile_id)]));$("gradeList").innerHTML=table(["Siswa","Jenis","Nilai","Catatan"],xs.map(x=>`<tr>${td(sm.get(x.student_id))}${td(x.grade_type)}${td(x.score)}${td(x.feedback)}</tr>`));}
 await gradeList();
}
async function assessmentsPage(c){
 const cs=await classChoices(),canManage=["admin","guru"].includes(me.role);
 c.innerHTML=(canManage?panel("Buat ujian / tugas","Buat kegiatan belajar untuk kelas yang dipilih.",formShell("assessmentForm",selectField("Kelas","class_id",cs)+formField("Judul","title")+selectField("Jenis","assessment_type",[{id:"quiz",label:"Kuis"},{id:"daily_task",label:"Tugas harian"},{id:"exam",label:"Ujian"},{id:"tryout",label:"Tryout"}])+'<div class="wide"><label>Petunjuk / deskripsi</label><textarea name="description" rows="3"></textarea></div>'+formField("Mulai (opsional)","start_at","datetime-local",false)+formField("Batas waktu (opsional)","due_at","datetime-local",false)+formField("Durasi menit (opsional)","duration_minutes","number",false,'min="1"'))):"")+'<div id="assessmentList"></div><div id="assessmentEditor"></div>';
 if(canManage)$("assessmentForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget),start=val(d,"start_at"),due=val(d,"due_at");try{if(start&&due&&new Date(due)<=new Date(start))throw Error("Batas waktu harus setelah waktu mulai.");const r=await sb.from("assessments").insert({class_id:val(d,"class_id"),title:val(d,"title"),description:val(d,"description")||null,assessment_type:val(d,"assessment_type"),created_by:me.id,start_at:start?new Date(start).toISOString():null,due_at:due?new Date(due).toISOString():null,duration_minutes:val(d,"duration_minutes")?Number(val(d,"duration_minutes")):null,status:"published"});if(r.error)throw r.error;e.currentTarget.reset();msg($("assessmentFormMsg"),"Ujian/tugas diterbitkan. Tambahkan soal melalui Kelola soal.","success");await assessmentList();}catch(x){msg($("assessmentFormMsg"),errText(x),"error");}});
 async function assessmentList(){
  const ids=await myClassIds();if(!ids.length){$("assessmentList").innerHTML=empty("Belum ada kelas");return;}
  let q=sb.from("assessments").select("id,title,description,assessment_type,start_at,due_at,status,class_id").in("class_id",ids).order("created_at",{ascending:false});if(me.role==="siswa")q=q.eq("status","published");
  const xs=await query(q),student=me.role==="siswa"?await studentRow():null,subs=student?await query(sb.from("assessment_submissions").select("id,assessment_id,status,score,feedback").eq("student_id",student.id)):[],sm=new Map(subs.map(x=>[x.assessment_id,x]));
  $("assessmentList").innerHTML=xs.length?xs.map(x=>{const sub=sm.get(x.id);return `<article class="panel" style="padding:17px;margin:12px 0"><h3>${esc(x.title)}</h3><p class="muted">${esc(x.assessment_type)} · ${esc(x.description||"")}</p><p class="tiny">Mulai: ${esc(x.start_at||"-")} | Batas: ${esc(x.due_at||"-")}</p>${canManage?`<button class="primary" data-edit-assessment="${esc(x.id)}">Kelola soal</button>`:`<p>Status: <b>${esc(sub?.status||"Belum dimulai")}</b></p>${sub?.status==="in_progress"?`<button class="primary" data-work="${esc(x.id)}" data-sub="${esc(sub.id)}">Lanjutkan</button>`:!sub?`<button class="primary" data-start="${esc(x.id)}">Mulai mengerjakan</button>`:""}${sub?.score!=null?`<p>Nilai: ${esc(sub.score)} ${esc(sub.feedback||"")}</p>`:""}`}</article>`}).join(""):empty("Belum ada ujian atau tugas");
  $("assessmentList").querySelectorAll("[data-edit-assessment]").forEach(b=>b.addEventListener("click",()=>questionEditor(b.dataset.editAssessment)));
  $("assessmentList").querySelectorAll("[data-start]").forEach(b=>b.addEventListener("click",async()=>{try{const r=await sb.from("assessment_submissions").insert({assessment_id:b.dataset.start,student_id:student.id,status:"in_progress",score:null,feedback:null}).select("id").single();if(r.error)throw r.error;await studentWork(b.dataset.start,r.data.id);}catch(x){toast(errText(x));}}));
  $("assessmentList").querySelectorAll("[data-work]").forEach(b=>b.addEventListener("click",()=>studentWork(b.dataset.work,b.dataset.sub)));
 }
 async function questionEditor(aid){
  const qs=await query(sb.from("assessment_questions").select("id,question_text,question_type,points,question_order").eq("assessment_id",aid).order("question_order")),opts=qs.length?await query(sb.from("assessment_options").select("id,question_id,option_text,option_order").in("question_id",qs.map(x=>x.id)).order("option_order")):[],om=new Map();opts.forEach(x=>{if(!om.has(x.question_id))om.set(x.question_id,[]);om.get(x.question_id).push(x.option_text);});
  $("assessmentEditor").innerHTML=panel("Kelola soal","Untuk pilihan ganda, tulis satu opsi per baris.",`<h3>Soal tersedia</h3>${qs.length?qs.map((x,i)=>`<p>${i+1}. ${esc(x.question_text)} <small>(${esc(x.question_type)}, ${esc(x.points)} poin)</small>${om.has(x.id)?`<br><small>${esc(om.get(x.id).join(" · "))}</small>`:""}</p>`).join(""):empty("Belum ada soal")}<form id="questionForm" class="form-grid">${formField("Pertanyaan","question_text")}${selectField("Tipe soal","question_type",[{id:"multiple_choice",label:"Pilihan ganda"},{id:"essay",label:"Esai"},{id:"short_answer",label:"Jawaban singkat"}])}${formField("Poin","points","number",true,'min="0" step="0.5" value="1"')}<div class="wide"><label>Opsi pilihan ganda (satu opsi per baris)</label><textarea name="options" rows="4"></textarea></div><div class="form-actions"><button class="primary" type="submit">Tambah soal</button></div><p id="questionFormMsg" class="message wide"></p></form>`);
  $("questionForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget),type=val(d,"question_type"),lines=val(d,"options").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);try{if(type==="multiple_choice"&&lines.length<2)throw Error("Pilihan ganda minimal memiliki dua opsi.");const r=await sb.from("assessment_questions").insert({assessment_id:aid,question_text:val(d,"question_text"),question_type:type,points:Number(val(d,"points")||1),question_order:qs.length+1}).select("id").single();if(r.error)throw r.error;if(type==="multiple_choice"){const z=await sb.from("assessment_options").insert(lines.map((option_text,i)=>({question_id:r.data.id,option_text,option_order:i+1})));if(z.error)throw z.error;}msg($("questionFormMsg"),"Soal berhasil ditambahkan.","success");await questionEditor(aid);}catch(x){msg($("questionFormMsg"),errText(x),"error");}});
 }
 async function studentWork(aid,sid){
  const qs=await query(sb.from("assessment_questions").select("id,question_text,question_type,points,question_order").eq("assessment_id",aid).order("question_order"));if(!qs.length){$("assessmentEditor").innerHTML=empty("Soal belum tersedia","Hubungi guru untuk menambahkan soal.");return;}
  const opts=await query(sb.from("assessment_options").select("id,question_id,option_text,option_order").in("question_id",qs.map(x=>x.id)).order("option_order")),answers=await query(sb.from("assessment_answers").select("id,question_id,answer_text,selected_option_id").eq("submission_id",sid)),am=new Map(answers.map(x=>[x.question_id,x])),om=new Map();opts.forEach(x=>{if(!om.has(x.question_id))om.set(x.question_id,[]);om.get(x.question_id).push(x);});
  $("assessmentEditor").innerHTML=panel("Kerjakan ujian / tugas","Isi jawaban lalu kirim.",`<form id="answerForm">${qs.map((q,i)=>`<div style="padding:12px 0;border-bottom:1px solid #eee"><p><b>${i+1}. ${esc(q.question_text)}</b> <small>(${esc(q.points)} poin)</small></p>${q.question_type==="multiple_choice"?`<select name="a_${esc(q.id)}" required>${options((om.get(q.id)||[]).map(o=>({id:o.id,label:o.option_text})),"Pilih jawaban")}</select>`:`<textarea name="a_${esc(q.id)}" rows="3" ${q.question_type==="short_answer"?"required":""}>${esc(am.get(q.id)?.answer_text||"")}</textarea>`}</div>`).join("")}<div class="form-actions"><button class="primary" type="submit">Simpan dan kirim jawaban</button></div><p id="answerFormMsg" class="message"></p></form>`);
  qs.forEach(q=>{const el=$(`[name="a_${q.id}"]`),a=am.get(q.id);if(el&&q.question_type==="multiple_choice"&&a?.selected_option_id)el.value=a.selected_option_id;});
  $("answerForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget);try{for(const q of qs){const old=am.get(q.id),choice=q.question_type==="multiple_choice",v=val(d,"a_"+q.id),row={submission_id:sid,question_id:q.id,answer_text:choice?null:(v||null),selected_option_id:choice?(v||null):null},r=old?await sb.from("assessment_answers").update(row).eq("id",old.id):await sb.from("assessment_answers").insert(row);if(r.error)throw r.error;}const u=await sb.from("assessment_submissions").update({status:"submitted",submitted_at:new Date().toISOString()}).eq("id",sid).eq("status","in_progress");if(u.error)throw u.error;msg($("answerFormMsg"),"Jawaban berhasil dikirim.","success");await assessmentList();$("assessmentEditor").innerHTML="";}catch(x){msg($("answerFormMsg"),errText(x),"error");}});
 }
 await assessmentList();
}
async function progressPage(c){
 const cs=await classChoices(),ss=await subjects(),students=await query(sb.from("students").select("id,profile_id"));const ps=students.length?await query(sb.from("profiles").select("id,full_name").in("id",students.map(x=>x.profile_id))):[];const pm=new Map(ps.map(x=>[x.id,x.full_name]));
 c.innerHTML=panel("Catat partisipasi","Catat perkembangan dan partisipasi siswa.",formShell("progressForm",selectField("Siswa","student_id",students.map(x=>({id:x.id,label:pm.get(x.profile_id)||"Siswa"})))+selectField("Kelas","class_id",cs)+selectField("Mata pelajaran","subject_id",ss.map(x=>({id:x.id,label:x.subject_name})),false)+formField("Skor partisipasi","score","number",true,'min="0" max="100" step="0.01"')+formField("Catatan","notes","text",false)))+'<div id="progressList"></div>';
 $("progressForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget);try{const r=await sb.from("participation_scores").insert({student_id:val(d,"student_id"),class_id:val(d,"class_id"),subject_id:val(d,"subject_id")||null,score:Number(val(d,"score")),notes:val(d,"notes")||null,recorded_by:me.id});if(r.error)throw r.error;e.currentTarget.reset();msg($("progressFormMsg"),"Perkembangan tersimpan.","success");await progressList();}catch(x){msg($("progressFormMsg"),errText(x),"error");}});
 async function progressList(){const ids=await myClassIds();const xs=ids.length?await query(sb.from("participation_scores").select("student_id,score,notes,recorded_at").in("class_id",ids).order("recorded_at",{ascending:false})):[];const sm=new Map(students.map(x=>[x.id,pm.get(x.profile_id)]));$("progressList").innerHTML=table(["Siswa","Skor","Catatan","Tanggal"],xs.map(x=>`<tr>${td(sm.get(x.student_id))}${td(x.score)}${td(x.notes)}${td(x.recorded_at)}</tr>`));}
 await progressList();
}
async function announcementsPage(c){
 const admin=me.role==="admin";
 c.innerHTML=(admin?panel("Buat pengumuman","Pengumuman dapat ditujukan ke semua pengguna atau role tertentu.",formShell("announcementForm",formField("Judul","title")+selectField("Ditujukan kepada","target_role",["all","guru","siswa"].map(x=>({id:x,label:x==="all"?"Semua":x==="guru"?"Guru":"Siswa"})))+'<div class="wide"><label>Isi pengumuman</label><textarea name="content" rows="4" required></textarea></div>')):"")+'<div id="announcementList"></div>';
 if(admin)$("announcementForm").addEventListener("submit",async e=>{e.preventDefault();const d=new FormData(e.currentTarget);try{const r=await sb.from("announcements").insert({title:val(d,"title"),content:val(d,"content"),created_by:me.id,target_role:val(d,"target_role"),status:"published",published_at:new Date().toISOString()});if(r.error)throw r.error;e.currentTarget.reset();msg($("announcementFormMsg"),"Pengumuman diterbitkan.","success");await list();}catch(x){msg($("announcementFormMsg"),errText(x),"error");}});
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
async function reportPage(c){
 const s=await studentRow();if(!s){c.innerHTML=empty("Profil siswa belum tersedia");return;}
 const [grades,periods]=await Promise.all([query(sb.from("grades").select("grade_type,score,feedback,period_id,subject_id").eq("student_id",s.id)),query(sb.from("grade_periods").select("id,name,academic_year,semester").order("academic_year",{ascending:false}))]);
 const pmap=new Map(periods.map(x=>[x.id,`${x.name} · ${x.academic_year} · ${x.semester}`]));
 c.innerHTML=table(["Periode","Jenis nilai","Nilai","Catatan"],grades.map(x=>`<tr>${td(pmap.get(x.period_id)||"Belum ditentukan")}${td(x.grade_type)}${td(x.score)}${td(x.feedback)}</tr>`));
}
async function profilePage(c){const s=me.role==="siswa"?await studentRow():null;c.innerHTML=panel("Profil saya","Informasi akun yang terdaftar.",`<p><b>Nama:</b> ${esc(me.full_name)}</p><p><b>Email:</b> ${esc(me.email)}</p><p><b>Peran:</b> ${esc(roleName[me.role])}</p>${s?`<p><b>Tingkat:</b> ${esc(s.grade_level||"-")}</p><p><b>Sekolah:</b> ${esc(s.school_name||"-")}</p>`:""}`);}
async function render(){
 nav();$("pageTitle").textContent=labels[page]||"Dashboard";$("welcomeText").textContent=`${page==="dashboard"?"Selamat datang":"Bagian "+(labels[page]||"")} · ${me.full_name||me.email}`;
 const c=$("pageContent");c.innerHTML=empty("Memuat data","Mohon tunggu...");
 try{
  if(page==="dashboard"){const ids=await myClassIds();c.innerHTML=`<div class="stats-grid"><article class="stat-card purple"><span>Peran akun</span><strong>${esc(roleName[me.role])}</strong><small>SMART EDU CLASS</small></article><article class="stat-card blue"><span>Kelas terhubung</span><strong>${ids.length}</strong><small>Kelas yang dapat diakses</small></article></div>${empty("Ruang belajar siap","Menu di samping menampilkan data sesuai peran akun.")}`;}
  else if(page==="accounts"&&me.role==="admin")await accountsPage(c);
  else if(page==="subjects"&&me.role==="admin")await subjectsPage(c);
  else if(page==="classes"&&me.role==="admin")await classesPage(c);
  else if(page==="myclasses"||page==="classes"){const cs=await classChoices();c.innerHTML=table(["Nama kelas","Jenjang","Tingkat"],cs.map(x=>`<tr>${td(x.class_name)}${td(x.education_level)}${td(x.grade_level)}</tr>`));}
  else if(page==="schedule")await schedulePage(c);
  else if(page==="attendance")await attendancePage(c);
  else if(page==="materials")await materialsPage(c);
  else if(page==="grades")await gradesPage(c);
  else if(page==="assessments"||page==="tasks")await assessmentsPage(c);
  else if(page==="progress")await progressPage(c);
  else if(page==="announcements")await announcementsPage(c);
  else if(page==="payments"&&me.role==="admin")await paymentsPage(c);
  else if(page==="membership")await membershipPage(c);
  else if(page==="report")await reportPage(c);
  else if(page==="profile")await profilePage(c);
  else c.innerHTML=empty("Belum ada data","Data belum tersedia untuk akun ini.");
 }catch(e){c.innerHTML=empty("Data belum dapat dimuat",errText(e));}
}
async function loadProfile(session){
 const r=await sb.from("profiles").select("id,full_name,email,role").eq("id",session.user.id).single();
 if(r.error||!r.data||!menus[r.data.role]){await sb.auth.signOut();$("loginView").classList.remove("hidden");$("appView").classList.add("hidden");msg($("loginMessage"),"Profil akun tidak ditemukan atau perannya belum sesuai. Hubungi Admin.","error");return;}
 me=r.data;$("profileName").textContent=me.full_name||me.email;$("profileRole").textContent=roleName[me.role];$("avatarInitial").textContent=(me.full_name||"S").trim().charAt(0).toUpperCase();$("roleEyebrow").textContent=roleName[me.role].toUpperCase();page="dashboard";$("loginView").classList.add("hidden");$("appView").classList.remove("hidden");await render();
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