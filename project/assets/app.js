"use strict";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog"),
  toast = $("#toast");
const esc = (s) =>
  String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const icon = (n, z = 22) =>
  `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]}</svg>`;
const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"],
  glyphs = ["pen-tool", "database", "code", "book-open"],
  colors = ["#6872f8", "#ffaa60", "#37be99", "#9761ee"];
const pad = (n) => String(n).padStart(2, "0");
const date = (d) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
const today = () => date(new Date()),
  day = (d) => new Date(d + "T12:00:00").getDay();
function shift(d, n) {
  let a = new Date(d + "T12:00:00");
  a.setDate(a.getDate() + n);
  return date(a);
}
const monday = (d) => shift(d, -((day(d) + 6) % 7));
const fmt = (d, short = false) =>
  new Date(d + "T12:00:00").toLocaleDateString(
    "id-ID",
    short
      ? {
          day: "numeric",
          month: "short",
          year: d.slice(0, 4) !== today().slice(0, 4) ? "numeric" : undefined,
        }
      : { weekday: "long", day: "numeric", month: "long", year: "numeric" },
  );
const id = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) =>
    v.toString(16).padStart(8, "0"),
  ).join("");
let state = init3({
    name: "Ell",
    version: 2,
    tasks: [],
    lessons: [],
    notes: [],
    grades: [],
    reminders: [],
  }),
  stored = true,
  locked = false;
try {
  const raw = Kampus.readData();
  if (raw) {
    const saved = upgrade(JSON.parse(raw));
    if (!valid(saved)) throw Error();
    state = saved;
  } else stored = Kampus.saveData(JSON.stringify(state));
} catch {
  stored = false;
  locked = true;
}
let previous = JSON.stringify(state);
let view = "home",
  filter = "all",
  query = "",
  selected = today(),
  timer,
  undo = null;
function notify(msg, fn = null) {
  clearTimeout(timer);
  undo = fn;
  toast.innerHTML =
    esc(msg) + (fn ? '<button data-a="undo">Urungkan</button>' : "");
  timer = setTimeout(() => {
    toast.textContent = "";
    undo = null;
  }, 4500);
}
function save(msg, back = null) {
  try {
    const raw = Kampus.readData();
    if (!locked && msg !== "Cadangan dipulihkan" && raw && raw !== previous) {
      const remote = upgrade(JSON.parse(raw)),
        prior = JSON.parse(previous);
      if (
        JSON.stringify(remote) !== previous &&
        msg !== "Cadangan dipulihkan"
      ) {
        for (const t of remote.tasks) {
          const before = prior.tasks.find((o) => o.id === t.id),
            local = state.tasks.find((o) => o.id === t.id);
          if (before && local && before.done !== t.done) local.done = t.done;
        }
      }
    }
    const data = JSON.stringify(state);
    stored = !locked && valid(state) && Kampus.saveData(data);
    if (stored) previous = data;
  } catch {
    stored = false;
  }
  if (!stored) {
    state = JSON.parse(previous);
    back = null;
  }
  render();
  notify(stored ? msg : "Penyimpanan gagal. Simpan cadangan di Profil.", back);
}
const sorted = () =>
  [...state.tasks].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.date + a.time).localeCompare(b.date + b.time),
  );
const soon = () =>
  sorted().filter((t) => !t.done && t.date <= shift(today(), 1));
const heading = (title, sub, button = "") =>
  `<header><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${button}</header>`;
const empty = (text, action, label) =>
  `<div class="empty">${icon("inbox", 30)}<p>${text}</p>${action ? `<button class="soft" data-a="${action}">${label}</button>` : ""}</div>`;
function task(t) {
  const late = new Date(t.date + "T" + t.time) < new Date(),
    when =
      t.date === today()
        ? "Hari ini"
        : t.date === shift(today(), 1)
          ? "Besok"
          : fmt(t.date, true);
  return `<div class="row task ${t.done ? "checked" : ""}"><button class="task-open" data-a="task" data-id="${t.id}"><span class="tile c${t.kind}">${icon(glyphs[t.kind], 21)}</span><span class="body"><b>${esc(t.title)}</b>${t.steps?.length ? `<small>${t.steps.filter((x) => x.done).length}/${t.steps.length} subtugas</small>` : ""}<span class="meta ${!t.done && t.date <= today() ? "late" : ""}">${icon("clock", 14)}${late && !t.done ? "Lewat · " : ""}${when} · ${t.time.replace(":", ".")}</span></span></button><button class="tick" data-a="toggle" data-id="${t.id}" aria-label="${t.done ? "Batalkan selesai" : "Selesaikan"} ${esc(t.title)}" aria-pressed="${t.done}"><span>${t.done ? icon("check", 15) : ""}</span></button></div>`;
}
function lessons(d) {
  const a = state.lessons
    .filter((l) => l.day === day(d))
    .sort((a, b) => a.start.localeCompare(b.start));
  return (
    '<div class="card">' +
    (a
      .map(
        (l) =>
          `<button class="row lesson" data-a="lesson" data-id="${l.id}"><span class="time">${l.start.replace(":", ".")}<small>${l.end.replace(":", ".")}</small></span><i class="stripe" style="--stripe:${colors[l.kind]}"></i><span class="body"><b>${esc(l.title)}</b><span class="meta">${icon("map-pin", 14)}${esc(l.room || "Lokasi belum diisi")}</span>${a.some((x) => x.id !== l.id && x.start < l.end && x.end > l.start) ? '<small class="late">Jadwal bentrok</small>' : ""}</span>${icon("chevron-right", 16)}</button>`,
      )
      .join("") ||
      empty("Belum ada kelas untuk hari ini.", "lesson", "Tambah kelas")) +
    "</div>"
  );
}
const section = (name, a) =>
  `<div class="section-title"><h2>${name}</h2><button class="link" data-a="${a}">Lihat semua ${icon("chevron-right", 15)}</button></div>`;
function home() {
  const now = today(),
    h = new Date().getHours(),
    start = monday(now);
  const current = state.tasks.filter(
      (t) => t.date >= start && t.date <= shift(start, 6),
    ),
    total = current.length,
    done = current.filter((t) => t.done).length;
  const pending = sorted()
      .filter((t) => !t.done)
      .slice(0, 3),
    n = Math.min(total || 1, 15);
  return (
    heading(
      "Selamat " +
        (h < 4
          ? "malam"
          : h < 11
            ? "pagi"
            : h < 15
              ? "siang"
              : h < 18
                ? "sore"
                : "malam") +
        ", " +
        state.name +
        "!",
      fmt(now),
      `<button class="circle ${soon().length || upcoming().length ? "unread" : ""}" aria-label="Pengingat" data-a="alerts">${icon("bell")}</button>`,
    ) +
    `<div class="banner"><div class="stats"><b>Progres minggu ini</b>${total ? `<div class="count ${total > 9 ? "long" : ""}"><strong>${done}/${total}</strong>tugas selesai</div><div class="meter">${Array.from({ length: n }, (_, i) => `<i class="${i < Math.round((done * n) / (total || 1)) ? "done" : ""}"></i>`).join("")}</div>` : '<div class="rest">Belum ada tugas minggu ini.</div>'}</div>${$("#art").innerHTML}</div>
 ${nextUp()}${quick()}<div class="columns"><section>${section("Jadwal hari ini", "schedule")}${lessons(now)}</section><section>${section("Tugas terdekat", "tasks")}<div class="card">${pending.map(task).join("") || empty(state.tasks.length ? "Semua tugas sudah selesai." : "Belum ada tugas.", "task", "Tambah tugas")}</div></section></div>`
  );
}
const add = (a, label) =>
  `<button class="circle" data-a="${a}" aria-label="${label}">${icon("plus")}</button>`;
function schedule() {
  const m = monday(selected);
  return (
    heading("Jadwal kuliah", fmt(selected), add("lesson", "Tambah kelas")) +
    `<div class="between switch">${button("toggleMonth", monthMode ? "Mingguan" : "Bulanan")}${button("roll", "Kehadiran")}${button("exam", "Ujian")}</div>${
      monthMode
        ? calendar()
        : `<div class="between weeks"><button data-a="prev" aria-label="Minggu sebelumnya">${icon("chevron-right", 18)}</button><button data-a="today">Hari ini</button><button data-a="next" aria-label="Minggu berikutnya">${icon("chevron-right", 18)}</button></div><div class="week">${Array.from(
            { length: 7 },
            (_, i) => {
              const d = shift(m, i);
              return `<button class="${selected === d ? "selected" : ""} ${d === today() ? "today" : ""}" data-a="day" data-id="${d}">${days[day(d)].slice(0, 3)}<strong>${Number(d.slice(-2))}</strong></button>`;
            },
          ).join("")}</div>`
    }<div class="section-title"><h2>Setiap ${days[day(selected)]}</h2><button class="link" data-a="lesson">+ Tambah kelas</button></div>${lessons(selected)}<p class="help">Kelas berulang setiap minggu. Ketuk kelas untuk mengubah jadwal atau pengingat.</p>${dayPlan()}`
  );
}
function results() {
  let a = sorted().filter(
    (t) =>
      (filter === "all" || t.done === (filter === "done")) &&
      (t.title + " " + t.note).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    a.map(task).join("") ||
    empty(
      query ? "Tugas tidak ditemukan." : "Belum ada tugas di sini.",
      query ? "clearSearch" : "task",
      query ? "Hapus pencarian" : "Tambah tugas",
    )
  );
}
function tasks() {
  return (
    heading(
      "Tugas",
      state.tasks.filter((t) => !t.done).length + " tugas belum selesai",
      add("task", "Tambah tugas"),
    ) +
    `<div class="search">${icon("search", 19)}<input type="search" placeholder="Cari tugas atau catatan" aria-label="Cari tugas" id="search" value="${esc(query)}"></div><div class="filters">${[
      ["all", "Semua"],
      ["open", "Aktif"],
      ["done", "Selesai"],
    ]
      .map(
        ([k, s]) =>
          `<button data-a="filter" data-id="${k}" class="${filter === k ? "selected" : ""}">${s}</button>`,
      )
      .join(
        "",
      )}</div><div class="card" id="results">${results()}</div><p class="help">Ketuk tugas untuk melihat catatan atau mengeditnya. Progres dihitung dari tenggat Senin hingga Minggu.</p>`
  );
}
function profile() {
  const opt = (a, i, s) =>
    `<button class="row option" data-a="${a}">${icon(i, 20)}<span>${s}</span>${icon("chevron-right", 16)}</button>`;
  return (
    heading("Profil", "Pengaturan KampusTask") +
    `<div class="stack"><button class="card row" data-a="name"><span class="avatar">${esc([...state.name][0].toUpperCase())}</span><span class="body"><b>${esc(state.name)}</b><small>Ubah nama panggilan</small></span>${icon("edit-2", 18)}</button><div class="card">${opt("customize", "edit-2", "Tampilan & beranda")}${opt("secure", "user", Kampus.secured?.() ? "Nonaktifkan kunci aplikasi" : "Aktifkan kunci aplikasi")}${opt("roll", "calendar", "Kehadiran")}${opt("focusPage", "clock", "Ruang fokus")}${opt("alerts", "bell", "Pengingat & notifikasi")}${opt("notes", "book-open", "Catatan kuliah")}${opt("grades", "chart", "Nilai & IPK")}${opt("bin", "trash-2", "Sampah")}${opt("versions", "clock", "Riwayat perubahan")}${opt("download", "download", "Simpan cadangan")}${opt("restore", "upload", "Pulihkan cadangan")}${[...state.tasks, ...state.lessons].some((t) => t.demo) ? opt("clean", "trash-2", "Hapus data contoh") : ""}</div>${syncPanel()}</div><p class="help">${summary(state)}. Semua tersimpan di HP ini. Simpan cadangan JSON secara berkala dan sebelum pindah HP.</p>`
  );
}
function render() {
  theme();
  $("nav").innerHTML =
    '<div class="brand"><img src="app-192.png" alt="" width="40" height="40">KampusTask</div>' +
    [
      ["home", "home", "Beranda"],
      ["schedule", "calendar", "Jadwal"],
      ["add", "plus", "Tambah"],
      ["tasks", "clipboard", "Tugas"],
      ["profile", "user", "Profil"],
    ]
      .map(([a, i, s]) =>
        a === "add"
          ? `<button class="add" aria-label="Tambah" data-a="add"><span class="plus">${icon("plus", 27)}</span><span class="add-label">Tambah</span></button>`
          : `<button class="${view === a ? "active" : ""}" data-a="${a}" ${view === a ? 'aria-current="page"' : ""}>${icon(i, 23)}${s}</button>`,
      )
      .join("");
  main.className = view === "home" ? "" : "page";
  main.innerHTML =
    (!stored
      ? '<p class="late">Data tidak dapat disimpan. Periksa ruang penyimpanan atau pulihkan cadangan lewat Profil.</p>'
      : "") +
    {
      home,
      tasks,
      schedule,
      profile,
      notes,
      grades,
      alerts,
      bin,
      versions,
      focusPage,
      roll,
      exams,
    }[view]();
}

function formValues(form) {
  const data = {};
  new FormData(form).forEach((v, k) => {
    data[k] = v;
  });
  return data;
}
function sheet(title, html, submit) {
  toast.textContent = "";
  dialog.innerHTML = `<div class="between"><h2 id="sheetTitle">${title}</h2><button class="circle" aria-label="Tutup" data-a="close">${icon("x", 19)}</button></div><form class="stack">${html}</form>`;
  dialog.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    if (submit) submit(formValues(e.target), e.target);
  };
  if (!dialog.open) dialog.showModal();
  dialog.querySelectorAll("button[data-a]").forEach((b) => (b.type = "button"));
  dialog.scrollTop = 0;
}
const field = (label, name, value, type = "text", extra = "required") =>
  `<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" ${extra}></label>`;
const submit = '<button class="primary" type="submit">Simpan</button>';
function editor(isTask, uid) {
  const list = isTask ? "tasks" : "lessons",
    current = state[list].find((t) => t.id === uid),
    label = isTask ? "tugas" : "kelas";
  const d = current || {
    title: "",
    date: view === "schedule" ? selected : today(),
    time: "23:59",
    kind: 0,
    day: day(view === "schedule" ? selected : today()),
    start: "08:00",
    end: "09:40",
    room: "",
    note: "",
  };
  const choices = `<fieldset><legend>${isTask ? "Ikon tugas" : "Warna kelas"}</legend><div class="choices">${glyphs.map((g, i) => `<label><input type="radio" name="kind" value="${i}" aria-label="${["Desain", "Data", "Kode", "Buku"][i]}" ${i === d.kind ? "checked" : ""}><span class="tile c${i}" ${isTask ? "" : 'style="background:' + colors[i] + '"'}>${isTask ? icon(g, 20) : ""}</span></label>`).join("")}</div></fieldset>`;
  const fields = isTask
    ? `<div class="split date">${field("Tenggat", "date", d.date, "date", 'required min="1900-01-01" max="9999-12-31"')}${field("Jam", "time", d.time, "time")}</div><label>Catatan (opsional)<textarea maxlength="2000" name="note" placeholder="Detail tugas atau mata kuliah">${esc(d.note)}</textarea></label>`
    : `<label>Hari kuliah<select name="day">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<option value="${i}" ${i === d.day ? "selected" : ""}>${days[i]}</option>`).join("")}</select></label><div class="split">${field("Mulai", "start", d.start, "time")}${field("Selesai", "end", d.end, "time")}</div>${field("Ruangan (opsional)", "room", d.room, "text", 'maxlength="80"')}`;
  sheet(
    (current ? "Edit " : "Tambah ") + label,
    field(
      isTask ? "Nama tugas" : "Mata kuliah",
      "title",
      d.title,
      "text",
      'maxlength="100" required',
    ) +
      fields +
      leadSelect(
        d.lead === undefined ? (current ? -1 : isTask ? 60 : 15) : d.lead,
      ) +
      (isTask ? extrasTask(d) + mediaControls(d) : "") +
      choices +
      '<div class="split buttons">' +
      (current
        ? '<button type="button" class="danger" data-a="delete">Hapus</button>'
        : "") +
      submit +
      "</div>",
    (f, form) => {
      if (!f.title.trim())
        return invalid(form.elements.title, "Isi nama terlebih dahulu.");
      if (!isTask && f.end <= f.start)
        return invalid(
          form.elements.end,
          "Jam selesai harus setelah jam mulai.",
        );
      const item = {
        ...f,
        lead: +f.lead,
        title: f.title.trim(),
        kind: +f.kind,
        id: uid || id(),
        demo: false,
      };
      if (isTask) {
        item.done = (current && current.done) || false;
        item.smart = !!f.smart && item.lead >= 0;
        item.files = pendingFiles;
        item.steps = Array.from(form.querySelectorAll(".step"), (row) => ({
          name: row.lastElementChild.previousElementSibling.value.trim(),
          done: row.firstElementChild.checked,
        })).filter((x) => x.name);
      } else {
        if (current)
          Object.assign(item, {
            roll: current.roll,
            total: current.total,
            minimum: current.minimum,
          });
        item.day = +f.day;
        selected = shift(
          monday(view === "schedule" ? selected : today()),
          (item.day + 6) % 7,
        );
      }
      if (current)
        state[list] = state[list].map((t) => (t.id === uid ? item : t));
      else state[list].push(item);
      dialog.close();
      if (isTask) {
        query = "";
        filter = "all";
        if (
          !current &&
          (view !== "home" ||
            !sorted()
              .filter((t) => !t.done)
              .slice(0, 3)
              .includes(item))
        )
          view = "tasks";
      } else if (item.day !== day(today()) || view !== "home")
        view = "schedule";
      save(savedMessage(item, isTask ? "Tugas" : "Jadwal"));
      askOnce(item);
    },
  );
  if (current)
    $('[data-a="delete"]').onclick = () =>
      confirmSheet("Hapus " + label + "?", current.title, "Hapus", () => {
        putAway(list, current);
      });
}
function invalid(input, msg) {
  input.setCustomValidity(msg);
  input.reportValidity();
  input.oninput = () => input.setCustomValidity("");
}
function confirmSheet(title, detail, action, yes) {
  sheet(
    title,
    `<p style="overflow-wrap:anywhere">${esc(detail)}</p><div class="split"><button type="button" class="soft" data-a="close">Batal</button><button type="submit" class="danger">${action}</button></div>`,
    () => {
      dialog.close();
      yes();
    },
  );
}
function backup() {
  if (!locked) Kampus.backup();
  else notify("Data belum bisa dibaca.");
}
function valid(s) {
  if (!validExtra(s)) return false;
  const str = (v, n) => typeof v === "string" && v.length <= n;
  const time = (t) =>
    typeof t === "string" && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(t);
  if (
    !str(s.name, 30) ||
    !s.name.trim() ||
    !Array.isArray(s.tasks) ||
    !Array.isArray(s.lessons)
  )
    return false;
  const all = [...s.tasks, ...s.lessons];
  return (
    new Set(all.map((t) => t.id)).size === all.length &&
    all.every(
      (t) =>
        typeof t.id === "string" &&
        /^[a-zA-Z0-9_-]{1,64}$/.test(t.id) &&
        str(t.title, 100) &&
        t.title.trim() &&
        [0, 1, 2, 3].includes(t.kind) &&
        typeof t.demo === "boolean",
    ) &&
    s.tasks.every(
      (t) =>
        typeof t.date === "string" &&
        /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(t.date) &&
        shift(t.date, 0) === t.date &&
        time(t.time) &&
        typeof t.done === "boolean" &&
        str(t.note, 2000),
    ) &&
    s.lessons.every(
      (l) =>
        time(l.start) &&
        time(l.end) &&
        l.end > l.start &&
        str(l.room, 80) &&
        Number.isInteger(l.day) &&
        l.day >= 0 &&
        l.day < 7,
    )
  );
}
function importBackup(payload, uri = "", stamp = "") {
  try {
    const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
    const next = upgrade(
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
    );
    if (!valid(next)) throw Error();
    confirmSheet(
      uri ? "Hubungkan & pulihkan?" : "Pulihkan cadangan?",
      "Data di HP akan diganti dengan cadangan " +
        next.name +
        " berisi " +
        summary(next) +
        "." +
        (next.tasks.concat(next.lessons).some((o) => o.lead === -1)
          ? " Pengingat yang nonaktif bisa diatur lewat masing-masing kelas atau tugas."
          : ""),
      "Pulihkan",
      () => {
        if (uri) Kampus.acceptSync(uri, stamp);
        state = next;
        locked = false;
        filter = "all";
        query = "";
        view = "home";
        save("Cadangan dipulihkan");
        window.scrollTo(0, 0);
      },
    );
  } catch {
    notify("Pilih berkas cadangan KampusTask yang valid.");
  }
}
function androidBack() {
  if (dialog.open) {
    dialog.close();
    return true;
  }
  if (view !== "home") {
    view = "home";
    query = "";
    filter = "all";
    selected = today();
    render();
    window.scrollTo(0, 0);
    return true;
  }
  return false;
}
document.addEventListener("input", (e) => {
  if (e.target.id === "findNote") {
    noteQuery = e.target.value;
    $("#noteList").innerHTML = noteList();
  }
  if (e.target.id === "search") {
    query = e.target.value;
    $("#results").innerHTML = results();
  }
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const { a, id: uid } = b.dataset;
  if (
    [
      "home",
      "schedule",
      "profile",
      "tasks",
      "notes",
      "grades",
      "alerts",
      "bin",
      "versions",
      "focusPage",
      "roll",
    ].includes(a)
  ) {
    if (dialog.open) dialog.close();
    if (a === "notes") noteQuery = "";
    view = a;
    query = "";
    filter = "all";
    selected = today();
    render();
    window.scrollTo(0, 0);
    return;
  }
  more(a, uid, b);
  switch (a) {
    case "close":
      dialog.close();
      break;
    case "day":
      selected = uid;
      render();
      break;
    case "filter":
      filter = uid;
      render();
      break;
    case "clearSearch":
      query = "";
      render();
      break;
    case "task":
    case "lesson":
      editor(a === "task", uid);
      break;
    case "add":
      addSheet();
      break;
    case "toggle": {
      let t = state.tasks.find((t) => t.id === uid);
      if (!t) return;
      if (dialog.open) dialog.close();
      t.done = !t.done;
      save(t.done ? "Tugas selesai" : "Tugas aktif kembali", () => {
        t.done = !t.done;
        save("Perubahan dibatalkan");
      });
      break;
    }
    case "undo":
      if (undo) undo();
      break;
    case "name":
      sheet(
        "Ubah profil",
        field(
          "Nama panggilan",
          "name",
          state.name,
          "text",
          'maxlength="30" required',
        ) + submit,
        (f, form) => {
          if (!f.name.trim())
            return invalid(form.elements.name, "Nama harus diisi.");
          state.name = f.name.trim();
          dialog.close();
          save("Nama disimpan");
        },
      );
      break;
    case "prev":
    case "next":
    case "today":
      selected =
        a === "today" ? today() : shift(selected, a === "next" ? 7 : -7);
      render();
      break;
    case "reminder":
    case "grade":
    case "note":
      editExtra(a, uid);
      break;
    case "pin":
      togglePin(uid);
      break;
    case "semester":
      term = uid;
      render();
      break;
    case "test":
      Kampus.test();
      break;
    case "permission":
      Kampus.permission();
      break;
    case "exact":
      Kampus.punctual();
      break;
    case "startAlerts":
      dialog.close();
      Kampus.permission();
      break;

    case "clean":
      confirmSheet(
        "Hapus data contoh?",
        "Tugas dan kelas yang kamu buat atau edit akan tetap tersimpan.",
        "Hapus",
        () => {
          state.tasks = state.tasks.filter((t) => !t.demo);
          state.lessons = state.lessons.filter((t) => !t.demo);
          save("Data contoh dihapus");
        },
      );
      break;
    case "download":
      backup();
      break;
    case "restore":
      Kampus.restore();
      break;
  }
});
let lastDate = today();
function refresh() {
  if (
    dialog.open ||
    ["search", "findNote"].includes((document.activeElement || {}).id)
  )
    return;
  if (today() !== lastDate) {
    selected = today();
    lastDate = today();
  }
  render();
}
setInterval(refresh, 60000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
render();
