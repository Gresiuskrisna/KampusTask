"use strict";
Object.assign(icons, {
  chart: '<path d="M4 19V9M12 19V4M20 19v-6" stroke-width="3"/>',
  pin: '<path d="m14 3 7 7-3 1-4 4-1 5-9-9 5-1 4-4zM9 15l-6 6"/>',
  note: '<path d="M5 3h14a1 1 0 0 1 1 1v10l-7 7H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM13 21v-7h7M8 8h8M8 12h2"/>',
});
const leads = [-1, 0, 5, 10, 15, 30, 60, 120, 1440, 4320];
let noteQuery = "",
  term = "all",
  asked = false;
function upgrade(s) {
  if (
    s.version === undefined &&
    !("notes" in s || "grades" in s || "reminders" in s)
  ) {
    s.version = 2;
    s.notes = [];
    s.grades = [];
    s.reminders = [];
    for (const x of [...s.tasks, ...s.lessons]) x.lead = -1;
  }
  return init3(s);
}
function validExtra(s) {
  if (
    s.version !== 3 ||
    !["tasks", "lessons", "reminders", "notes", "grades"].every((k) =>
      Array.isArray(s[k]),
    )
  )
    return false;
  const list = [
    ...s.tasks,
    ...s.lessons,
    ...s.reminders,
    ...s.notes,
    ...s.grades,
  ];
  const str = (t, n) => typeof t === "string" && t.length <= n;
  return (
    ok3(s) &&
    new Set(list.map((o) => o.id)).size === list.length &&
    list.every(
      (o) =>
        typeof o.id === "string" &&
        /^[a-zA-Z0-9_-]{1,64}$/.test(o.id) &&
        str(o.title, 100) &&
        o.title.trim(),
    ) &&
    [...s.tasks, ...s.lessons, ...s.reminders].every((o) =>
      leads.includes(o.lead),
    ) &&
    s.reminders.every(
      (o) =>
        str(o.date, 10) &&
        /^\d{4}-\d\d-\d\d$/.test(o.date) &&
        shift(o.date, 0) === o.date &&
        str(o.time, 5) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(o.time) &&
        str(o.detail, 2000),
    ) &&
    s.notes.every(
      (o) =>
        str(o.course, 100) &&
        str(o.body, 40000) &&
        typeof o.pin === "boolean" &&
        Number.isSafeInteger(o.updated) &&
        o.updated >= 0 &&
        o.updated < 9e15 - 4e14,
    ) &&
    s.grades.every(
      (o) =>
        Number.isInteger(o.term) &&
        o.term > 0 &&
        o.term <= 24 &&
        Number.isInteger(o.sks) &&
        o.sks > 0 &&
        o.sks <= 30 &&
        Number.isFinite(o.points) &&
        o.points >= 0 &&
        o.points <= 4,
    )
  );
}
function summary(s) {
  return `${s.tasks.length} tugas, ${s.lessons.length} kelas, ${s.reminders.length} agenda, ${s.notes.length} catatan, dan ${s.grades.length} nilai`;
}
function leadText(n) {
  return n === 4320
    ? "3 hari sebelumnya"
    : n < 0
      ? "Nonaktif"
      : !n
        ? "Tepat waktu"
        : n === 1440
          ? "1 hari sebelumnya"
          : (n >= 60 ? n / 60 + " jam" : n + " menit") + " sebelumnya";
}
function leadSelect(n) {
  return `<label>Ingatkan saya<select name="lead">${leads.map((i) => `<option value="${i}" ${n === i ? "selected" : ""}>${leadText(i)}</option>`).join("")}</select></label>`;
}
function savedMessage(x, label) {
  return x.lead >= 0 &&
    x.date &&
    new Date(x.date + "T" + x.time).getTime() - x.lead * 60000 <= Date.now()
    ? label + " disimpan. Waktu pengingat sudah lewat."
    : label + " disimpan";
}
function askOnce(x) {
  if (!stored || x.lead < 0 || asked || Kampus.enabled()) return;
  asked = true;
  sheet(
    "Aktifkan notifikasi?",
    `<p>Izinkan KampusTask mengingatkanmu meski aplikasi ditutup. Kamu bisa mengatur waktunya di setiap kelas, tugas, atau agenda.</p><button data-a="startAlerts" class="primary">Izinkan notifikasi</button><button data-a="close" class="soft">Nanti saja</button>`,
  );
}
function addSheet() {
  sheet(
    "Tambah",
    `<div class="card">${[
      ["task", "clipboard", "Tugas baru"],
      ["lesson", "calendar", "Jadwal kuliah"],
      ["reminder", "bell", "Agenda pribadi"],
      ["note", "note", "Catatan kuliah"],
      ["grade", "chart", "Nilai mata kuliah"],
      ["exam", "calendar", "Jadwal ujian"],
    ]
      .map(
        ([a, i, t], j) =>
          `<button class="row option" data-a="${a}"><i class="tile c${j % 4}">${icon(i, 21)}</i><span>${t}</span>${icon("chevron-right", 16)}</button>`,
      )
      .join("")}</div>`,
  );
}
function quick() {
  return `<div class="quick">${[
    ["notes", "note", "Catatan", 1],
    ["grades", "chart", "Nilai", 2],
    ["alerts", "bell", "Pengingat", 0],
    ["roll", "check", "Absensi", 3],
    ["focusPage", "clock", "Fokus", 2],
    ["exam", "calendar", "Ujian", 1],
  ]
    .map(
      ([a, i, t, c]) =>
        `<button data-a="${a}"><i class="tile c${c}">${icon(i, 20)}</i>${t}</button>`,
    )
    .join("")}</div>`;
}
function upcoming() {
  const items = [];
  for (const key of ["lessons", "tasks", "reminders"]) {
    for (const o of state[key]) {
      if (o.done || o.demo || o.lead < 0) continue;
      const weekly = key === "lessons",
        time = o.start || o.time;
      let d = weekly ? shift(today(), (o.day - day(today()) + 7) % 7) : o.date;
      let at = new Date(d + "T" + time).getTime() - o.lead * 60000;
      if (weekly && at <= Date.now())
        at = new Date(shift(d, 7) + "T" + time).getTime() - o.lead * 60000;
      if (key === "tasks" && o.smart)
        for (const lead of [4320, 1440, 120, 0]) {
          const stamp = new Date(d + "T" + time).getTime() - lead * 60000;
          if (lead !== o.lead && stamp > Date.now())
            items.push({ at: stamp, o: { ...o, lead }, a: "task" });
        }
      if (at > Date.now())
        items.push({
          at,
          o,
          a: weekly ? "lesson" : key === "tasks" ? "task" : "reminder",
        });
    }
  }
  return items.sort((x, y) => x.at - y.at);
}
function entry(o, a, desc) {
  const [i, c] = {
    lesson: ["calendar", 3],
    task: ["clipboard", 1],
    reminder: ["bell", 0],
  }[a];
  return `<button class="row" data-a="${a}" data-id="${o.id}"><i class="tile c${c}">${icon(i, 20)}</i><span class="body"><b>${esc(o.title)}</b><small>${esc(desc)}</small></span>${icon("chevron-right", 16)}</button>`;
}
function agendaRows(arr) {
  return [...arr]
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .map((o) =>
      entry(
        o,
        "reminder",
        fmt(o.date, true) +
          " · " +
          o.time.replace(":", ".") +
          " · " +
          leadText(o.lead),
      ),
    )
    .join("");
}
function dayPlan() {
  const rows =
    state.tasks
      .filter((o) => o.date === selected)
      .map(task)
      .join("") +
    agendaRows(state.reminders.filter((o) => o.date === selected));
  return `<div class="section-title"><h2>Tugas & agenda</h2><button class="link" data-a="reminder">+ Agenda</button></div><div class="card">${rows || empty("Belum ada agenda atau tenggat di tanggal ini.")}</div>`;
}
function alerts() {
  const on = Kampus.enabled(),
    exact = Kampus.exact(),
    list = upcoming();
  const first = list[0];
  const type = first ? first.a : "lesson",
    name = first ? first.o.title : "Basis Data";
  const caption = first
    ? {
        lesson: "Jadwal kuliah",
        task: "Tenggat tugas",
        reminder: "Agenda pribadi",
      }[type]
    : "Contoh kelas";
  const detail = first
    ? (first.o.start || first.o.time).replace(":", ".") +
      (first.o.room ? "  ·  " + first.o.room : "")
    : "09.00  ·  Ruang B.204";
  return (
    heading(
      "Pengingat",
      on ? "Notifikasi diizinkan" : "Notifikasi belum diizinkan",
      add("reminder", "Tambah agenda"),
    ) +
    `<div class="preview"><div><img src="app-192.png" width="42" height="42" alt=""><div class="body"><small>KampusTask · ${caption}</small><b>${esc(name)}</b><small>${esc(detail)}</small></div></div>
 <button class="primary" data-a="${on ? "test" : "permission"}">${icon("bell", 17)} ${on ? "Tes notifikasi" : "Izinkan notifikasi"}</button></div>
 ${on ? '<button class="link" data-a="permission">Pengaturan notifikasi Android</button>' : ""}
 ${!exact ? '<div class="card timing"><p>Android bisa menunda pengingat. Izinkan alarm tepat waktu agar pengingat sesuai jadwal.</p><button class="link" data-a="exact">Atur izin alarm</button></div>' : ""}
 ${button("morning", state.settings.morning ? "Ringkasan 07.00 aktif · Matikan" : "Aktifkan ringkasan pukul 07.00", "", "soft full tools")}<div class="section-title"><h2>Notifikasi berikutnya</h2></div><div class="card">${
   list
     .map(({ at, o, a }) => {
       let d = new Date(at);
       return entry(
         o,
         a,
         fmt(date(d), true) +
           " · " +
           pad(d.getHours()) +
           "." +
           pad(d.getMinutes()) +
           "  ·  " +
           leadText(o.lead),
       );
     })
     .join("") ||
   empty("Pilih waktu pengingat saat mengisi tugas, kelas, atau agenda.")
 }</div>
 <div class="section-title"><h2>Agenda pribadi</h2><button class="link" data-a="reminder">+ Agenda</button></div><div class="card">${agendaRows(state.reminders) || empty("Catat janji bimbingan, ujian, atau acara kampus.")}</div>
 <div class="section-title"><h2>Tenggat dekat & terlewat</h2></div><div class="card">${soon().map(task).join("") || empty("Tidak ada tenggat mendesak.")}</div>`
  );
}
function openEntry(uid) {
  if (dialog.open) dialog.close();
  if (uid === "_today") {
    selected = today();
    view = "schedule";
    render();
    return;
  }
  if (uid === "_morning" || uid === "_focus") {
    view = uid === "_focus" ? "focusPage" : "home";
    render();
    return;
  }
  if (uid === "preview") {
    view = "alerts";
    render();
    return;
  }
  for (const [k, a] of [
    ["tasks", "task"],
    ["lessons", "lesson"],
    ["reminders", "reminder"],
  ]) {
    if (state[k].some((x) => x.id === uid)) {
      if (k === "reminders") editExtra(a, uid);
      else editor(k === "tasks", uid);
      return;
    }
  }
}
function togglePin(uid) {
  const x = state.notes.find((o) => o.id === uid);
  x.pin = !x.pin;
  save(x.pin ? "Catatan disematkan" : "Sematan dilepas");
}
function noteList() {
  const arr = state.notes.filter((o) =>
    [o.title, o.course, o.body]
      .join(" ")
      .toLowerCase()
      .includes(noteQuery.trim().toLowerCase()),
  );
  arr.sort((a, b) => Number(b.pin) - Number(a.pin) || b.updated - a.updated);
  return (
    arr
      .map(
        (o) =>
          `<div class="card memo"><button data-a="note" data-id="${o.id}"><small>${esc(o.course || "Umum")} · ${fmt(date(new Date(o.updated)), true)}</small><b>${esc(o.title)}</b><p>${esc(o.body)}</p></button><button class="pin ${o.pin ? "on" : ""}" data-a="pin" data-id="${o.id}" aria-label="${o.pin ? "Lepas sematan" : "Sematkan"}" aria-pressed="${o.pin}">${icon("pin", 18)}</button></div>`,
      )
      .join("") ||
    empty(
      noteQuery
        ? "Tidak ada catatan yang cocok."
        : "Simpan materi atau ide dari kelas di sini.",
      "note",
      "Tulis catatan",
    )
  );
}
function notes() {
  return (
    heading(
      "Catatan",
      state.notes.length + " catatan kuliah",
      add("note", "Tulis catatan"),
    ) +
    `<div class="search">${icon("search", 19)}<input type="search" placeholder="Cari judul, mata kuliah, atau isi" id="findNote" aria-label="Cari catatan" value="${esc(noteQuery)}"></div><div class="stack" id="noteList">${noteList()}</div>`
  );
}
const decimal = (n) => n.toFixed(2).replace(".", ",");
const credits = (arr) => arr.reduce((n, o) => n + o.sks, 0);
function average(arr) {
  return arr.length
    ? decimal(arr.reduce((n, o) => n + o.points * o.sks, 0) / credits(arr))
    : "—";
}
function grades() {
  const list = state.grades,
    terms = [...new Set(list.map((o) => String(o.term)))].sort((a, b) => b - a);
  if (!terms.includes(term)) term = "all";
  const visible = term === "all" ? terms : [term];
  return (
    heading(
      "Nilai kuliah",
      "Rekap nilai pribadi",
      add("grade", "Tambah nilai"),
    ) +
    `<div class="score"><div><span>IPK kumulatif</span><strong>${average(list)}</strong></div><div>${credits(list)} SKS<br>${list.length} mata kuliah</div></div>
 ${studyTools(terms)}<div class="semesters">${["all", ...terms].map((t) => `<button data-a="semester" data-id="${t}" class="${t === term ? "primary" : "soft"}">${t === "all" ? "Semua" : "Semester " + t}</button>`).join("")}</div>
 ${
   visible
     .map((t) => {
       const a = list.filter((o) => o.term === +t);
       return `<div class="section-title"><h2>Semester ${t}</h2><p>${credits(a)} SKS · IPS ${average(a)}</p></div><div class="card">${a.map((o) => `<button class="row" data-a="grade" data-id="${o.id}"><i class="tile c2">${icon("book-open", 20)}</i><span class="body"><b>${esc(o.title)}</b><small>${o.sks} SKS</small></span><strong>${decimal(o.points)}</strong></button>`).join("")}</div>`;
     })
     .join("") ||
   empty(
     "Masukkan nilai akhir mata kuliah untuk menghitung IPK.",
     "grade",
     "Tambah nilai",
   )
 }
 <p class="help">IP dihitung dari jumlah bobot nilai × SKS dibagi total SKS. Semua entri termasuk mata kuliah yang diulang ikut dihitung.</p>`
  );
}
const area = (label, key, value, max, cl = "") =>
  `<label>${label}<textarea class="${cl}" maxlength="${max}" name="${key}">${esc(value)}</textarea></label>`;
function editExtra(a, uid, exam = false) {
  const [k, label] = {
    grade: ["grades", "nilai"],
    note: ["notes", "catatan"],
    reminder: ["reminders", "agenda"],
  }[a];
  const current = state[k].find((o) => o.id === uid);
  const future = new Date(Date.now() + 3600000);
  const d = current || {
    title: "",
    course: "",
    body: "",
    term:
      term === "all" ? Math.max(1, ...state.grades.map((o) => o.term)) : +term,
    sks: 3,
    points: "",
    date: view === "schedule" ? selected : date(future),
    time: pad(future.getHours()) + ":" + pad(future.getMinutes()),
    detail: "",
    lead: 15,
  };
  const options = `<datalist id="subjects">${[...new Set([...state.lessons, ...state.grades].map((o) => o.title))].map((v) => `<option value="${esc(v)}"></option>`).join("")}</datalist>`;
  let fields =
    field(
      a === "grade" ? "Mata kuliah" : "Judul",
      "title",
      d.title,
      "text",
      'maxlength="100" required ' + (a === "grade" ? 'list="subjects"' : ""),
    ) + options;
  if (a === "note")
    fields +=
      field(
        "Mata kuliah (opsional)",
        "course",
        d.course,
        "text",
        'maxlength="100" list="subjects"',
      ) +
      area("Isi catatan", "body", d.body, 40000, "paper") +
      mediaControls(d);
  if (a === "grade")
    fields +=
      `<div class="split">${field("Semester", "term", d.term, "number", 'required min="1" max="24"')}${field("SKS", "sks", d.sks, "number", 'required min="1" max="30"')}</div>` +
      field(
        "Bobot nilai akhir (0–4)",
        "points",
        d.points,
        "text",
        'inputmode="decimal" maxlength="5" required placeholder="Contoh 3,75"',
      ) +
      "<p>Gunakan bobot nilai sesuai pedoman kampusmu.</p>";
  if (a === "reminder")
    fields +=
      `<div class="split date">${field("Tanggal", "date", d.date, "date", 'required min="1900-01-01" max="9999-12-31"')}${field("Jam", "time", d.time, "time")}</div>` +
      leadSelect(d.lead) +
      area("Keterangan (opsional)", "detail", d.detail, 2000) +
      box("Jadwal ujian", "exam", d.exam || exam);
  sheet(
    (current ? "Edit " : "Tambah ") + label,
    fields +
      '<div class="split buttons">' +
      (current
        ? '<button type="button" class="danger" data-a="delete">Hapus</button>'
        : "") +
      submit +
      "</div>",
    (f, form) => {
      if (!f.title.trim())
        return invalid(form.elements.title, "Isi judul terlebih dahulu.");
      const item = { ...f, id: uid || id(), title: f.title.trim() };
      if (a === "note") {
        item.files = pendingFiles;
        item.pin = current ? current.pin : false;
        item.updated = Date.now();
        noteQuery = "";
      }
      if (a === "grade") {
        const val = f.points.trim().replace(",", ".");
        if (!/^[0-4](\.\d{1,2})?$/.test(val) || +val > 4)
          return invalid(
            form.elements.points,
            "Masukkan angka 0 sampai 4, maksimal dua desimal.",
          );
        item.points = +val;
        item.term = +f.term;
        item.sks = +f.sks;
        if (
          state.grades.some(
            (o) =>
              o.id !== uid &&
              o.term === item.term &&
              o.title.toLowerCase() === item.title.toLowerCase(),
          )
        )
          return invalid(
            form.elements.title,
            "Nilai mata kuliah ini sudah ada di semester yang sama.",
          );
        term = f.term;
      }
      if (a === "reminder") {
        item.lead = +f.lead;
        item.exam = !!f.exam;
      }
      if (current) state[k] = state[k].map((o) => (o.id === uid ? item : o));
      else state[k].push(item);
      dialog.close();
      if (view !== "schedule" || a !== "reminder")
        view = a === "reminder" ? "alerts" : k;
      else selected = item.date;
      save(
        a === "reminder" ? savedMessage(item, "Agenda") : "Berhasil disimpan",
      );
      window.scrollTo(0, 0);
      if (a === "reminder") askOnce(item);
    },
  );
  if (current)
    dialog.querySelector('[data-a="delete"]').onclick = () =>
      confirmSheet("Hapus " + label + "?", current.title, "Hapus", () => {
        putAway(k, current);
      });
}
