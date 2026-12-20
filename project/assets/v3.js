"use strict";
const defaults = {
  dark: false,
  color: 0,
  morning: false,
  progress: true,
  classes: true,
  tasks: true,
};
const palette = ["#3849ec", "#087965", "#823cc9", "#b54b26"];
const groups = ["tasks", "lessons", "grades", "reminders", "notes"];
let monthMode = false,
  pendingFiles = [],
  recordingNow = false;
function init3(s) {
  if (s.version === 2) {
    s.version = 3;
    s.settings = { ...defaults };
    s.trash = [];
    s.sessions = [];
    s.focus = null;
  }
  return s;
}
function ok3(s) {
  const v = s.settings,
    arr = Array.isArray,
    validDate = (d) =>
      typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) && shift(d, 0) === d;
  const okay = (o) =>
    (o.files === undefined ||
      (arr(o.files) &&
        o.files.every(
          (f) =>
            typeof f.key === "string" &&
            /^[a-f0-9-]{36}$/.test(f.key) &&
            typeof f.name === "string",
        ))) &&
    (o.steps === undefined ||
      (arr(o.steps) &&
        o.steps.every(
          (x) => typeof x.name === "string" && typeof x.done === "boolean",
        ))) &&
    (o.roll === undefined ||
      (arr(o.roll) &&
        o.roll.every(
          (x) =>
            validDate(x.date) &&
            ["Hadir", "Izin", "Sakit", "Alpa"].includes(x.status),
        ))) &&
    (o.total === undefined ||
      (Number.isInteger(o.total) && o.total > 0 && o.total <= 100)) &&
    (o.minimum === undefined ||
      (Number.isInteger(o.minimum) && o.minimum >= 0 && o.minimum <= 100));
  return (
    v &&
    [0, 1, 2, 3].includes(v.color) &&
    Object.keys(defaults).every((k) => typeof v[k] === typeof defaults[k]) &&
    arr(s.sessions) &&
    s.sessions.every(
      (x) =>
        validDate(x.date) &&
        Number.isInteger(x.minutes) &&
        x.minutes > 0 &&
        x.minutes <= 180,
    ) &&
    (s.focus === null ||
      (Number.isSafeInteger(s.focus.end) &&
        s.focus.end > 0 &&
        s.focus.end < 9e12 &&
        Number.isInteger(s.focus.minutes) &&
        s.focus.minutes > 0 &&
        s.focus.minutes <= 180)) &&
    groups.every((k) => s[k].every(okay)) &&
    arr(s.trash) &&
    s.trash.every(
      (x) =>
        groups.includes(x.k) &&
        okay(x.o) &&
        valid({
          ...s,
          trash: [],
          ...Object.fromEntries(groups.map((k) => [k, k === x.k ? [x.o] : []])),
        }),
    )
  );
}
function reconcile() {
  try {
    const raw = Kampus.readData();
    if (!raw || raw === previous || locked) return;
    const n = upgrade(JSON.parse(raw));
    if (!valid(n)) return;
    state = n;
    previous = JSON.stringify(n);
  } catch {}
}
function theme() {
  const v = state.settings,
    r = document.documentElement;
  r.classList.toggle("night", v.dark);
  r.style.setProperty("--brand", palette[v.color]);
  r.style.setProperty(
    "--blue",
    v.dark
      ? ["#a7b6ff", "#65e5bd", "#daaeff", "#ffba94"][v.color]
      : palette[v.color],
  );
  r.classList.toggle("noProgress", !v.progress);
  r.classList.toggle("noClasses", !v.classes);
  r.classList.toggle("noTasks", !v.tasks);
}
const button = (a, title, uid = "", cl = "soft") =>
  `<button type="button" class="${cl}" data-a="${a}" data-id="${esc(uid)}">${title}</button>`;
const box = (label, name, on) =>
  `<label class="check"><input type="checkbox" name="${name}" ${on ? "checked" : ""}>${label}</label>`;
function customize() {
  const v = state.settings;
  sheet(
    "Tampilan & beranda",
    box("Mode gelap", "dark", v.dark) +
      `<fieldset><legend>Warna utama</legend><div class="choices">${palette.map((c, i) => `<label><input type="radio" aria-label="${["Biru", "Hijau", "Ungu", "Jingga"][i]}" name="color" value="${i}" ${v.color === i ? "checked" : ""}><span class="tile" style="background:${c}"></span></label>`).join("")}</div></fieldset>` +
      box("Progres mingguan", "progress", v.progress) +
      box("Jadwal hari ini", "classes", v.classes) +
      box("Tugas terdekat", "tasks", v.tasks) +
      submit,
    (f) => {
      for (const k of ["dark", "classes", "progress", "tasks"]) v[k] = !!f[k];
      v.color = +f.color;
      dialog.close();
      view = "home";
      save("Tampilan diperbarui");
      scrollTo(0, 0);
    },
  );
}
function until(ms) {
  const n = Math.max(0, Math.ceil(ms / 60000));
  return n >= 1440
    ? Math.floor(n / 1440) + " hari " + Math.floor((n % 1440) / 60) + " jam"
    : n >= 60
      ? Math.floor(n / 60) + " jam" + (n % 60 ? " " + (n % 60) + " mnt" : "")
      : n + " mnt";
}
function nextUp() {
  const list = [];
  for (const l of state.lessons) {
    let d = shift(today(), (l.day - day(today()) + 7) % 7);
    if (new Date(d + "T" + l.start) <= new Date()) d = shift(d, 7);
    list.push({ o: l, a: "lesson", at: +new Date(d + "T" + l.start) });
  }
  for (const o of state.reminders.filter((o) => o.exam))
    list.push({ o, a: "reminder", at: +new Date(o.date + "T" + o.time) });
  const show = (a) =>
    list
      .filter((x) => x.at > Date.now() && x.a === a)
      .sort((x, y) => x.at - y.at)[0];
  return [state.settings.classes && show("lesson"), show("reminder")]
    .filter(Boolean)
    .map(({ o, a, at }) =>
      button(
        a,
        `${icon(a === "lesson" ? "clock" : "book-open", 16)}<span>${a === "lesson" ? "Kelas" : "Ujian"} · ${esc(o.title)}</span><b>${until(at - Date.now())} lagi</b>`,
        o.id,
        "upnext",
      ),
    )
    .join("");
}
function calendar() {
  let d = selected.slice(0, 7) + "-01",
    first = monday(d),
    end = shift(date(new Date(+d.slice(0, 4), +d.slice(5, 7), 1)), -1);
  return `<div class="card calendar"><div class="between">${button("monthPrev", "‹", "", "circle")}<b>${new Date(d + "T12:00").toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</b>${button("monthNext", "›", "", "circle")}</div><div class="days">${["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((t) => "<small>" + t + "</small>").join("")}${Array.from(
    { length: 42 },
    (_, i) => {
      let x = shift(first, i);
      if (i >= 35 && shift(first, 35) > end) return "";
      let events =
          state.tasks.some((o) => !o.done && o.date === x) ||
          state.reminders.some((o) => o.date === x),
        lesson = state.lessons.some((o) => o.day === day(x));
      return button(
        "day",
        +x.slice(-2) + `<i>${events ? "•" : ""}${lesson ? "•" : ""}</i>`,
        x,
        x === selected
          ? "chosen"
          : x < d || x > end
            ? "dim"
            : x === today()
              ? "today"
              : "day",
      );
    },
  ).join("")}</div>${button("today", "Hari ini", "", "link")}</div>`;
}
function extrasTask(d) {
  return (
    box("Pengingat tambahan H−3, H−1, 2 jam & saat tenggat", "smart", d.smart) +
    `<div><p>Subtugas</p><div id="steps">${(d.steps || []).map((x) => step(x.name, x.done)).join("")}</div>${button("step", "+ Subtugas", "", "link")}</div>`
  );
}
function step(v = "", done = false) {
  return `<div class="check step"><input type="checkbox" aria-label="Selesai" ${done ? "checked" : ""}><input type="text" maxlength="160" placeholder="Langkah berikutnya" value="${esc(v)}">${button("unstep", "×", "", "circle")}</div>`;
}
function mediaControls(d) {
  pendingFiles = [...(d.files || [])];
  return `<div id="attachments">${mediaList()}</div><div class="split">${button("attach", "+ Lampiran")}${button("record", "Rekam audio")}</div><p>Lampiran dan rekaman hanya tersedia di HP ini. Hentikan rekaman sebelum menyimpan.</p>`;
}
function mediaList() {
  return pendingFiles
    .map(
      (f, i) =>
        `<div class="between">${button("media", esc(f.name), f.key, "link file")}${button("detach", "×", i, "circle")}</div>`,
    )
    .join("");
}
function attached(key, name) {
  if (dialog.open && $("#attachments")) {
    pendingFiles.push({ key, name });
    $("#attachments").innerHTML = mediaList();
  }
}
function recording(on) {
  recordingNow = on;
  if (dialog.open && $('dialog [data-a="record"]')) {
    $('dialog [data-a="record"]').textContent = on
      ? "■ Hentikan"
      : "Rekam audio";
    $('dialog [type="submit"]').disabled = on;
  }
}
function roll() {
  return (
    heading("Kehadiran", "Catatan pribadi per kelas") +
    `<div class="stack">${
      state.lessons
        .map((l) => {
          const rows = l.roll || [],
            n = rows.filter((x) => x.status === "Hadir").length,
            total = l.total || 16,
            min = l.minimum ?? 75,
            allowed =
              total - Math.ceil((total * min) / 100) - (rows.length - n);
          return `<div class="card block"><div class="between"><b>${esc(l.title)}</b>${button("mark", "Catat", l.id)}</div><p>${n} hadir dari ${rows.length} tercatat · ${total} pertemuan</p><progress max="${total}" value="${n}"></progress><b class="${allowed < 0 ? "late" : ""}">${allowed >= 0 ? "Sisa " + allowed + " absen" : "Batas terlampaui"} · minimum ${min}%</b>${rows
            .slice()
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((x) =>
              button(
                "editMark",
                fmt(x.date, true) + " · " + x.status,
                l.id + "|" + x.date,
                "link",
              ),
            )
            .join("")}</div>`;
        })
        .join("") ||
      empty(
        "Tambahkan kelas di jadwal untuk mencatat kehadiran.",
        "lesson",
        "Tambah kelas",
      )
    }</div><p class="help">Izin, sakit, dan alpa dihitung sebagai absen. Sesuaikan jumlah pertemuan dan persentase minimum di tiap kelas.</p>`
  );
}
function mark(uid) {
  const [key, day] = uid.split("|"),
    l = state.lessons.find((o) => o.id === key),
    all = l.roll || [],
    old = all.find((o) => o.date === day);
  sheet(
    "Catat kehadiran",
    `<b>${esc(l.title)}</b>${field("Tanggal", "date", day || today(), "date", 'required max="' + today() + '"')}<label>Status<select name="status">${["Hadir", "Izin", "Sakit", "Alpa"].map((t) => `<option ${old?.status === t ? "selected" : ""}>${t}</option>`).join("")}</select></label><div class="split">${field("Pertemuan", "total", l.total || 16, "number", 'min="1" max="100" required')}${field("Minimum (%)", "minimum", l.minimum ?? 75, "number", 'min="0" max="100" required')}</div>${old ? button("removeMark", "Hapus entri", uid, "danger") : ""}${submit}`,
    (f, form) => {
      const rows = all.filter((x) => x !== old && x.date !== f.date);
      if (rows.length >= +f.total)
        return invalid(
          form.elements.total,
          "Jumlah pertemuan kurang dari entri.",
        );
      l.roll = [...rows, { date: f.date, status: f.status }];
      l.minimum = +f.minimum;
      l.total = +f.total;
      dialog.close();
      save("Kehadiran disimpan");
    },
  );
}
function studyTools(terms) {
  return (
    `<div class="split tools">${button("target", "Target IPK")}${button("weights", "Nilai akhir")}</div>` +
    (terms.length
      ? `<div class="card block"><b>IP per semester</b>${terms
          .slice()
          .reverse()
          .map((t) => {
            const value = average(state.grades.filter((o) => o.term === +t));
            return `<div class="between"><small>Sem ${t}</small><progress max="4" value="${value.replace(",", ".")}"></progress><b>${value}</b></div>`;
          })
          .join("")}</div>`
      : "")
  );
}
function calc(target) {
  const number = (l, k, v, max) =>
    field(l, k, v, "number", `min="0" max="${max}" step="0.01" required`);
  sheet(
    target ? "Simulasi target IPK" : "Hitung nilai akhir",
    (target
      ? number("Target IPK", "goal", "3.5", 4) +
        field(
          "SKS berikutnya",
          "next",
          20,
          "number",
          'min="1" max="200" required',
        )
      : ["Tugas", "UTS", "UAS"]
          .map(
            (t, i) =>
              `<div class="split">${number(t, "n" + i, "", 100)}${number("Bobot (%)", "w" + i, [30, 30, 40][i], 100)}</div>`,
          )
          .join("")) +
      '<p id="answer" aria-live="polite"></p><button type="submit" class="primary">Hitung</button>',
    (f) => {
      let out;
      if (target) {
        let sum = state.grades.reduce((a, o) => a + o.points * o.sks, 0),
          required =
            (+f.goal * (credits(state.grades) + +f.next) - sum) / +f.next;
        out =
          required > 4.000001
            ? "Target belum bisa tercapai dengan SKS ini."
            : required <= 0
              ? "Target sudah aman untuk jumlah SKS ini."
              : "Minimal IPS " +
                decimal(Math.ceil(required * 100 - 1e-7) / 100);
      } else
        out =
          Math.abs(+f.w0 + +f.w1 + +f.w2 - 100) > 0.00001
            ? "Total bobot harus 100%."
            : "Nilai akhir " +
              decimal(
                [0, 1, 2].reduce(
                  (a, i) => a + (f["n" + i] * f["w" + i]) / 100,
                  0,
                ),
              ) +
              " dari 100";
      $("#answer").textContent = out;
    },
  );
}
function clockText() {
  const n = Math.max(0, Math.ceil((state.focus.end - Date.now()) / 1000));
  return pad(Math.floor(n / 60)) + ":" + pad(n % 60);
}
function focusPage() {
  const minutes = (since) =>
    state.sessions
      .filter((x) => x.date >= since)
      .reduce((a, x) => a + x.minutes, 0);
  return (
    heading("Ruang fokus", "Pomodoro · satu sesi dalam satu waktu") +
    `<div class="card focusBox"><small>${state.focus ? "Sedang fokus" : "Siap belajar?"}</small><strong id="timeLeft">${state.focus ? clockText() : "25:00"}</strong>${state.focus ? button("stopFocus", "Batalkan sesi", "", "soft") : button("startFocus", "Mulai 25 menit", 25, "primary") + button("pickFocus", "Atur durasi", "", "link")}</div><div class="section-title"><h2>Waktu belajar</h2></div><div class="card block"><div class="between">Hari ini <b>${minutes(today())} menit</b></div><div class="between">Minggu ini <b>${minutes(monday(today()))} menit</b></div><div class="between">Total <b>${state.sessions.length} sesi</b></div></div><p class="help">Hanya sesi yang selesai yang dihitung. Aktifkan notifikasi untuk mendapat pengingat saat sesi berakhir.</p>`
  );
}
function begin(minutes) {
  state.focus = { end: Date.now() + minutes * 60000, minutes };
  save("Sesi dimulai");
  askOnce({ lead: 0 });
}
function tick() {
  if (!state.focus) return;
  if ($("#timeLeft")) $("#timeLeft").textContent = clockText();
  if (Date.now() >= state.focus.end && !dialog.open && !document.hidden) {
    state.sessions.push({
      date: date(new Date(state.focus.end)),
      minutes: state.focus.minutes,
    });
    state.focus = null;
    save("Sesi selesai. Istirahat sebentar, yuk!");
  }
}
setInterval(tick, 1000);
function putAway(k, o) {
  state.trash.unshift({ k, o });
  state.trash = state.trash.slice(0, 30);
  state[k] = state[k].filter((t) => t.id !== o.id);
  save("Dipindahkan ke sampah", () => recover(o.id));
}
function recover(key) {
  const x = state.trash.find((r) => r.o.id === key);
  if (!x || groups.some((k) => state[k].some((o) => o.id === key)))
    return notify("Entri sudah ada.");
  state[x.k].push(x.o);
  state.trash = state.trash.filter((r) => r !== x);
  save("Entri dipulihkan");
}
function bin() {
  return (
    heading("Sampah", "30 item yang terakhir dihapus") +
    `<div class="card">${state.trash.map((x) => `<div class="row"><span class="body"><b>${esc(x.o.title)}</b><small>${["Tugas", "Kelas", "Nilai", "Agenda", "Catatan"][groups.indexOf(x.k)]}</small></span>${button("recover", "Pulihkan", x.o.id, "link")}</div>`).join("") || empty("Sampah masih kosong.")}</div>` +
    (state.trash.length
      ? button("emptyBin", "Kosongkan sampah", "", "danger tools")
      : "")
  );
}
function versions() {
  const entries = JSON.parse(Kampus.versions?.() || "[]");
  return (
    heading("Riwayat perubahan", "Hingga 8 cadangan lokal sebelumnya") +
    `<div class="card">${entries.map((n) => button("version", icon("clock", 18) + new Date(+n.split(".")[0]).toLocaleString("id-ID"), n, "row option")).join("") || empty("Belum ada versi sebelumnya.")}</div><p class="help">Pilih waktu untuk melihat ringkasan sebelum memulihkan semua data.</p>`
  );
}
function syncPanel() {
  const status = Kampus.mirroring?.() || "";
  return `<div class="card block"><b>Cadangan otomatis</b><p>${!status ? "Pilih lokasi untuk menyimpan JSON setiap kali data berubah. Pilih Drive jika tersedia." : +status === -2 ? "File berubah di perangkat lain. Simpan salinan lokal sebelum mengambil perubahan." : +status < 0 ? "Gagal menulis. Putuskan lalu pilih lokasi lagi." : +status === 0 ? "Menyiapkan berkas…" : "Terakhir ditulis " + new Date(+status).toLocaleString("id-ID")}</p>${button("mirror", status ? "Putuskan cadangan" : "Pilih lokasi", status ? "off" : "on")}${status ? button("pull", "Ambil perubahan") : button("connect", "Hubungkan JSON yang ada")}<p>Gunakan file yang sama di perangkat lain. Ambil perubahan sebelum mengedit karena data tidak digabung. JSON tidak berisi file lampiran atau rekaman.</p></div>`;
}
function more(a, uid, b) {
  switch (a) {
    case "exam":
      if (dialog.open) editExtra("reminder", undefined, true);
      else {
        view = "exams";
        render();
        scrollTo(0, 0);
      }
      break;
    case "newExam":
      editExtra("reminder", undefined, true);
      break;
    case "customize":
      customize();
      break;
    case "toggleMonth":
      monthMode = !monthMode;
      render();
      break;
    case "monthNext":
    case "monthPrev": {
      let d = new Date(selected.slice(0, 7) + "-01T12:00");
      d.setMonth(d.getMonth() + (a === "monthNext" ? 1 : -1));
      selected = date(d);
      render();
      break;
    }
    case "step":
      $("#steps").insertAdjacentHTML("beforeend", step());
      $("#steps .step:last-child input[type=text]").focus();
      break;
    case "unstep":
      b.closest(".step").remove();
      break;
    case "morning":
      state.settings.morning = !state.settings.morning;
      save(
        state.settings.morning
          ? "Ringkasan pukul 07.00 aktif"
          : "Ringkasan dimatikan",
      );
      if (state.settings.morning) askOnce({ lead: 0 });
      break;
    case "mark":
    case "editMark":
      mark(uid);
      break;
    case "removeMark": {
      let [key, d] = uid.split("|"),
        l = state.lessons.find((o) => o.id === key);
      l.roll = l.roll.filter((x) => x.date !== d);
      dialog.close();
      save("Entri dihapus");
      break;
    }
    case "target":
    case "weights":
      calc(a === "target");
      break;
    case "startFocus":
      begin(+uid);
      break;
    case "stopFocus":
      confirmSheet(
        "Batalkan sesi?",
        "Durasi ini tidak akan masuk statistik.",
        "Batalkan sesi",
        () => {
          state.focus = null;
          save("Sesi dibatalkan");
        },
      );
      break;
    case "pickFocus":
      sheet(
        "Atur durasi",
        field("Menit", "minutes", 25, "number", 'required min="1" max="180"') +
          '<button class="primary" type="submit">Mulai</button>',
        (f) => {
          dialog.close();
          begin(+f.minutes);
        },
      );
      break;
    case "recover":
      recover(uid);
      break;
    case "emptyBin":
      confirmSheet(
        "Kosongkan sampah?",
        "Entri akan dihapus dari sampah. Versi riwayat dan cadangan lama tetap terpisah.",
        "Kosongkan",
        () => {
          state.trash = [];
          save("Sampah dikosongkan");
        },
      );
      break;
    case "version":
      Kampus.version(uid);
      break;
    case "secure":
      Kampus.lockToggle();
      break;
    case "pull":
      Kampus.pull();
      break;
    case "connect":
      Kampus.connect();
      break;
    case "mirror":
      Kampus.mirror(uid === "on");
      break;
    case "attach":
      Kampus.attach();
      break;
    case "media":
      Kampus.media(uid);
      break;
    case "detach":
      pendingFiles.splice(+uid, 1);
      $("#attachments").innerHTML = mediaList();
      break;
    case "record":
      Kampus.record();
      break;
  }
}
document.addEventListener("DOMContentLoaded", () =>
  document
    .querySelector("dialog")
    .addEventListener("close", () => Kampus.silence?.()),
);

function exams() {
  const list = state.reminders
    .filter((o) => o.exam)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return (
    heading("Ujian", "Jadwal & hitung mundur", add("newExam", "Tambah ujian")) +
    '<div class="card">' +
    (list
      .map((o) => {
        const ms = new Date(o.date + "T" + o.time) - Date.now();
        return entry(
          o,
          "reminder",
          fmt(o.date, true) +
            " · " +
            o.time +
            " · " +
            (ms > 0 ? until(ms) + " lagi" : "Sudah lewat"),
        );
      })
      .join("") ||
      empty("Belum ada jadwal ujian.", "newExam", "Tambah ujian")) +
    "</div>"
  );
}
