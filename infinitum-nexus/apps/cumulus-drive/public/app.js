/*
 * Cumulus://Cloud Drive — web client.
 * Talks to the Drive API at /v1/* with the Cumulus://ID access token (Bearer) from
 * the drop-in button (window.CumulusID). No inline handlers, so it runs under a strict CSP.
 */

/* ---------------- tiny DOM helper ---------------- */

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "class") node.className = v;
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (k === "value") node.value = v;
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of [].concat(children)) if (c != null && c !== false) node.append(c instanceof Node ? c : String(c));
  return node;
}

export const formatBytes = (n) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1e3 ? `${Math.round(n / 1e3)} KB` : `${n} B`;

export const when = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
};

class ApiError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

let toastTimer;
export function toast(message, action) {
  let box = document.querySelector(".toast");
  if (!box) { box = el("div", { class: "toast", role: "status", "aria-live": "polite" }); document.body.append(box); }
  box.replaceChildren(el("span", {}, [message]), action ? el("button", { class: "link", onClick: () => { box.hidden = true; action.run(); } }, [action.label]) : null);
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, action ? 8000 : 4000);
}

/* ---------------- auth + API ---------------- */

const CID = () => window.CumulusID || null;
const token = () => (CID()?.token?.() ?? null);

async function api(path, { method = "GET", json, headers = {} } = {}) {
  const t = token();
  const h = { ...headers };
  if (t) h["Authorization"] = `Bearer ${t}`;
  if (json !== undefined) h["Content-Type"] = "application/json";
  const res = await fetch(`/v1${path}`, { method, headers: h, body: json !== undefined ? JSON.stringify(json) : undefined });
  if (res.status === 401) { CID()?.signIn?.(); throw new ApiError(401, "Please sign in with Cumulus://ID"); }
  let data = null;
  try { data = await res.json(); } catch { /* no body */ }
  if (!res.ok) throw new ApiError(res.status, data?.error?.message || `Something went wrong (${res.status})`, data?.error?.code);
  return data;
}

/** Downloads a file's bytes with the bearer token, then hands the browser a save. */
async function fetchBlob(fileId) {
  const res = await fetch(`/v1/files/${fileId}/content`, { headers: token() ? { Authorization: `Bearer ${token()}` } : {} });
  if (!res.ok) throw new ApiError(res.status, `Download failed (${res.status})`);
  return res.blob();
}

/* ---------------- state ---------------- */

const root = () => document.getElementById("app");
const S = { profile: null, view: "folder", folderId: null, path: [], list: null, quota: null };
let seq = 0;

export { S };

/* ---------------- sign-in gate ---------------- */

function renderGate() {
  document.title = "Cumulus://Cloud Drive — Sign in";
  root().replaceChildren(
    el("div", { class: "gate" }, [
      el("h1", {}, ["Cumulus://Cloud"]),
      el("p", {}, ["Private file storage for every Cumulus://ID. Sign in to open your Drive."]),
      el("div", { class: "cid-wrap" }, [
        el("button", { class: "btn primary", type: "button", onClick: () => CID()?.signIn?.() }, ["Sign in with Cumulus://ID"]),
      ]),
      el("p", { class: "gate-create muted" }, [
        "New to Cumulus? ",
        el("button", { type: "button", onClick: () => CID()?.signIn?.() }, ["Create a Cumulus://ID"]),
      ]),
    ]),
  );
}

/* ---------------- sidebar ---------------- */

function sidebar() {
  const files = el("input", { type: "file", multiple: true, class: "visually-hidden", onChange: () => { upload([...files.files]); files.value = ""; } });
  const newFolderBtn = el("button", { class: "btn small", type: "button", onClick: newFolder }, ["New folder"]);
  const uploadBtn = el("button", { class: "btn primary", type: "button", onClick: () => files.click() }, ["Upload files"]);
  const nav = [["folder", "My Drive", "#/"], ["trash", "Trash", "#/trash"]];
  const q = S.quota;
  const pct = q && q.limitBytes > 0 ? Math.min(100, Math.round((q.usedBytes / q.limitBytes) * 100)) : 0;
  return el("nav", { class: "side", "aria-label": "Drive" }, [
    uploadBtn, newFolderBtn, files,
    ...nav.map(([id, label, href]) => el("a", { href, "aria-current": S.view === id ? "page" : null }, [label])),
    q ? el("div", { class: "storage" }, [
      el("div", { class: "meter" }, [el("span", { dataset: { over: String(pct >= 90) }, style: `width:${Math.max(2, pct)}%` })]),
      el("p", {}, [`${formatBytes(q.usedBytes)} of ${formatBytes(q.limitBytes)} used`]),
    ]) : null,
  ]);
}

/* ---------------- actions ---------------- */

async function newFolder() {
  const name = prompt("Folder name", "Untitled folder");
  if (name == null || !name.trim()) return;
  try { await api("/folders", { method: "POST", json: { name: name.trim(), parentId: S.folderId } }); toast("Folder created"); load(); }
  catch (e) { toast(e.message); }
}

function upload(files) {
  if (!files.length) return;
  const parent = S.folderId;
  const panel = document.querySelector(".uploads") || document.body.appendChild(el("div", { class: "uploads", role: "status" }, [el("h4", {}, ["Uploading"])]));
  panel.hidden = false;
  let left = files.length;
  const done = () => { if (!--left) { load(); setTimeout(() => { panel.hidden = true; panel.replaceChildren(el("h4", {}, ["Uploading"])); }, 2500); } };
  for (const f of files) {
    const bar = el("progress", { max: 100, value: 0 });
    const row = el("div", { class: "up" }, [el("span", { class: "up-name" }, [f.name]), el("span", { class: "muted small" }, [formatBytes(f.size)]), bar]);
    panel.append(row);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/v1/files");
    const t = token();
    if (t) xhr.setRequestHeader("Authorization", `Bearer ${t}`);
    xhr.setRequestHeader("X-Cumulus-Name", encodeURIComponent(f.name));
    if (parent) xhr.setRequestHeader("X-Cumulus-Folder", parent);
    xhr.setRequestHeader("Content-Type", f.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) bar.value = Math.round((e.loaded / e.total) * 100); };
    xhr.onload = () => {
      if (xhr.status === 401) return CID()?.signIn?.();
      if (xhr.status >= 300) { let m = "Upload failed"; try { m = JSON.parse(xhr.responseText).error.message; } catch { /* keep default */ } row.append(el("span", { class: "bad" }, [m])); }
      else bar.value = 100;
      done();
    };
    xhr.onerror = () => { row.append(el("span", { class: "bad" }, ["Upload failed"])); done(); };
    xhr.send(f);
  }
}

async function download(file) {
  try {
    const blob = await fetchBlob(file.id);
    const url = URL.createObjectURL(blob);
    const a = el("a", { href: url, download: file.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (e) { toast(e.message); }
}

async function renameItem(item, isFolder) {
  const name = prompt("New name", item.name);
  if (name == null || !name.trim() || name === item.name) return;
  try { await api(`/${isFolder ? "folders" : "files"}/${item.id}`, { method: "PATCH", json: { name: name.trim() } }); toast("Renamed"); load(); }
  catch (e) { toast(e.message); }
}

async function trashItem(item, isFolder) {
  try {
    await api(`/${isFolder ? "folders" : "files"}/${item.id}`, { method: "DELETE" });
    toast(`“${item.name}” moved to trash`, { label: "Undo", run: () => restoreItem(item, isFolder) });
    load();
  } catch (e) { toast(e.message); }
}

async function restoreItem(item, isFolder) {
  try { await api(`/${isFolder ? "folders" : "files"}/${item.id}/restore`, { method: "POST" }); toast("Restored"); load(); }
  catch (e) { toast(e.message); }
}

async function purgeItem(item, isFolder) {
  if (!confirm(`Delete “${item.name}” forever? This can't be undone.`)) return;
  try { await api(`/${isFolder ? "folders" : "files"}/${item.id}?purge=1`, { method: "DELETE" }); toast("Deleted forever"); load(); }
  catch (e) { toast(e.message); }
}

async function emptyTrash() {
  if (!confirm("Delete everything in the trash forever? This can't be undone.")) return;
  try { const r = await api("/trash/empty", { method: "POST" }); toast(`Emptied trash (${r.folders} folder(s), ${r.files} file(s))`); load(); }
  catch (e) { toast(e.message); }
}

/* ---------------- share + move dialogs ---------------- */

function dialog(children) {
  const d = el("dialog", { class: "dialog" }, children);
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}

async function shareDialog(file) {
  const list = el("ul", { class: "people" }, [el("li", { class: "muted" }, ["Loading…"])]);
  const err = el("p", { class: "bad", role: "alert" });
  const draw = (shares) => list.replaceChildren(
    ...(shares.length ? shares.map((s) => el("li", {}, [
      el("span", {}, [s.url ? el("a", { href: s.url }, [s.url]) : `Link ${s.id}`, s.expiresAt ? el("span", { class: "muted small" }, [` · expires ${when(s.expiresAt)}`]) : null]),
      el("button", { class: "icon-btn", onClick: async () => { try { await api(`/shares/${s.id}`, { method: "DELETE" }); refresh(); } catch (e) { err.textContent = e.message; } } }, ["Revoke"]),
    ])) : [el("li", { class: "muted" }, ["No share links yet. Anyone with a link can download this file."])]),
  );
  async function refresh() { try { const r = await api(`/files/${file.id}/shares`); draw(r.shares); } catch (e) { err.textContent = e.message; } }
  const create = async () => {
    err.textContent = "";
    try {
      const r = await api(`/files/${file.id}/shares`, { method: "POST", json: {} });
      if (r.share?.url) { await navigator.clipboard?.writeText(r.share.url).catch(() => {}); toast("Share link created and copied"); }
      refresh();
    } catch (e) { err.textContent = e.message; }
  };
  const d = dialog([
    el("h2", {}, [`Share “${file.name}”`]),
    el("p", { class: "muted" }, ["A link lets anyone who has it download this file. Revoke a link to cut off access."]),
    el("div", { class: "row" }, [el("button", { class: "btn primary", type: "button", onClick: create }, ["Create link"])]),
    err, list,
    el("div", { class: "row end" }, [el("button", { class: "btn", type: "button", onClick: () => d.close() }, ["Done"])]),
  ]);
  refresh();
}

async function moveDialog(item, isFolder) {
  let picked = null;
  const crumbs = el("p", { class: "muted" }, ["My Drive"]);
  const list = el("div", { class: "rows" }, ["Loading…"]);
  async function show(folderId, label) {
    picked = folderId;
    crumbs.textContent = label;
    try {
      const data = await api(`/list${folderId ? `?folderId=${folderId}` : ""}`);
      const choices = data.folders.filter((f) => f.id !== item.id);
      list.replaceChildren(...(choices.length ? choices.map((f) => el("button", { class: "btn ghost", type: "button", onClick: () => show(f.id, `${label} / ${f.name}`) }, [`▸ ${f.name}`])) : [el("p", { class: "muted" }, ["No subfolders here."])]));
    } catch (e) { list.replaceChildren(el("p", { class: "bad" }, [e.message])); }
  }
  const d = dialog([
    el("h2", {}, [`Move “${item.name}”`]),
    crumbs, list,
    el("div", { class: "row end" }, [
      el("button", { class: "btn", type: "button", onClick: () => show(null, "My Drive") }, ["Top"]),
      el("button", { class: "btn", type: "button", onClick: () => d.close() }, ["Cancel"]),
      el("button", { class: "btn primary", type: "button", onClick: async () => {
        d.close();
        try { await api(`/${isFolder ? "folders" : "files"}/${item.id}`, { method: "PATCH", json: isFolder ? { parentId: picked } : { folderId: picked } }); toast("Moved"); load(); }
        catch (e) { toast(e.message); }
      } }, ["Move here"]),
    ]),
  ]);
  show(null, "My Drive");
}

/* ---------------- row menu ---------------- */

function rowMenu(item, isFolder) {
  const menu = el("div", { class: "menu", hidden: true, role: "menu" });
  const close = () => { menu.hidden = true; };
  const mk = (label, fn, cls) => el("button", { role: "menuitem", class: cls, type: "button", onClick: (e) => { e.stopPropagation(); close(); fn(); } }, [label]);
  if (S.view === "trash") {
    menu.append(mk("Restore", () => restoreItem(item, isFolder)), mk("Delete forever", () => purgeItem(item, isFolder), "bad"));
  } else {
    if (!isFolder) menu.append(mk("Download", () => download(item)), mk("Share", () => shareDialog(item)));
    menu.append(
      mk("Rename", () => renameItem(item, isFolder)),
      mk("Move", () => moveDialog(item, isFolder)),
      el("hr"),
      mk("Move to trash", () => trashItem(item, isFolder), "bad"),
    );
  }
  document.addEventListener("click", close);
  const btn = el("button", {
    class: "icon-btn", type: "button", "aria-label": `Actions for ${item.name}`, "aria-haspopup": "menu",
    onClick: (e) => { e.stopPropagation(); document.querySelectorAll(".menu").forEach((m) => { if (m !== menu) m.hidden = true; }); menu.hidden = !menu.hidden; },
  }, ["⋯"]);
  return el("div", { class: "menu-wrap" }, [btn, menu]);
}

/* ---------------- views ---------------- */

const FOLDER_ICON = "▸";
const FILE_ICON = "▤";

function enterFolder(folder) {
  S.path.push({ id: folder.id, name: folder.name });
  location.hash = `#/folder/${folder.id}`;
}

function fileTable() {
  const data = S.list;
  const rows = [];
  for (const f of data.folders) {
    rows.push(el("tr", {}, [
      el("td", {}, [el("div", { class: "name" }, [
        el("span", { class: "kind", "aria-hidden": "true" }, [FOLDER_ICON]),
        S.view === "trash" ? el("span", { class: "fname" }, [f.name]) : el("a", { href: `#/folder/${f.id}`, onClick: () => S.path.push({ id: f.id, name: f.name }) }, [f.name]),
      ])]),
      el("td", { class: "date" }, [when(f.updatedAt)]),
      el("td", { class: "size" }, ["—"]),
      el("td", { class: "act" }, [rowMenu(f, true)]),
    ]));
  }
  for (const f of data.files) {
    rows.push(el("tr", {}, [
      el("td", {}, [el("div", { class: "name" }, [
        el("span", { class: "kind", "aria-hidden": "true" }, [FILE_ICON]),
        S.view === "trash" ? el("span", { class: "fname" }, [f.name]) : el("a", { href: `#/file/${f.id}`, class: "fname" }, [f.name]),
        f.encrypted ? el("span", { class: "tag", title: "Encrypted at rest" }, ["Encrypted"]) : null,
      ])]),
      el("td", { class: "date" }, [when(f.updatedAt)]),
      el("td", { class: "size" }, [formatBytes(f.size)]),
      el("td", { class: "act" }, [rowMenu(f, false)]),
    ]));
  }
  if (!rows.length) {
    return el("div", { class: "empty" }, [
      el("h3", {}, [S.view === "trash" ? "The trash is empty." : "Nothing here yet"]),
      el("p", {}, [S.view === "trash" ? "Items you delete show up here until you empty the trash." : "Drop files here, or use Upload."]),
    ]);
  }
  return el("table", { class: "files" }, [
    el("thead", {}, [el("tr", {}, [el("th", {}, ["Name"]), el("th", { class: "date" }, ["Modified"]), el("th", { class: "size" }, ["Size"]), el("th", { class: "act" }, [el("span", { class: "visually-hidden" }, ["Actions"])])])]),
    el("tbody", {}, rows),
  ]);
}

function crumbs() {
  if (S.view === "trash") return el("h1", { class: "view-title" }, ["Trash"]);
  const items = [el("li", {}, [el("a", { href: "#/", onClick: () => { S.path = []; } }, ["My Drive"])])];
  S.path.forEach((p, i) => items.push(el("li", {}, [i === S.path.length - 1 ? el("span", {}, [p.name]) : el("a", { href: `#/folder/${p.id}`, onClick: () => { S.path = S.path.slice(0, i + 1); } }, [p.name])])));
  return el("ol", { class: "crumbs" }, items);
}

function renderDrive(error) {
  document.title = S.view === "trash" ? "Trash — Cumulus://Cloud Drive" : "Cumulus://Cloud Drive";
  const head = el("div", { class: "drive-head" }, [
    crumbs(),
    S.view === "trash" && S.list?.files?.length + S.list?.folders?.length ? el("button", { class: "btn small", type: "button", onClick: emptyTrash }, ["Empty trash"]) : null,
  ]);
  const body = error ? el("div", { class: "empty" }, [el("h3", {}, ["Couldn't load Drive"]), el("p", { class: "bad" }, [error])]) : fileTable();
  const main = el("div", { class: "dropzone" }, [head, body]);
  if (S.view === "folder") {
    main.addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) { e.preventDefault(); main.classList.add("drag"); } });
    main.addEventListener("dragleave", (e) => { if (e.target === main) main.classList.remove("drag"); });
    main.addEventListener("drop", (e) => { e.preventDefault(); main.classList.remove("drag"); upload([...(e.dataTransfer?.files || [])]); });
  }
  root().replaceChildren(el("div", { class: "drive-layout" }, [sidebar(), main]));
}

async function fileView(id) {
  const mine = seq;
  let file;
  try { ({ file } = await api(`/files/${id}`)); } catch (e) { if (mine === seq) renderDrive(e.message); return; }
  if (mine !== seq) return;
  document.title = `${file.name} — Cumulus://Cloud Drive`;
  const t = file.mediaType || "";
  const holder = el("div", { class: "preview" }, [el("p", { class: "muted" }, ["Loading preview…"])]);
  const page = el("div", {}, [
    el("div", { class: "drive-head" }, [
      el("h1", { class: "view-title" }, [file.name]),
      el("div", { class: "row" }, [
        el("button", { class: "btn primary", type: "button", onClick: () => download(file) }, ["Download"]),
        el("button", { class: "btn", type: "button", onClick: () => shareDialog(file) }, ["Share"]),
        el("a", { class: "btn ghost", href: "#/" }, ["Back"]),
      ]),
    ]),
    el("p", { class: "muted" }, [`${formatBytes(file.size)} · ${t || "file"} · modified ${when(file.updatedAt)}`]),
    holder,
  ]);
  root().replaceChildren(el("div", { class: "drive-layout" }, [sidebar(), page]));
  // Previews need the bearer token, so fetch bytes and show from a blob URL.
  if (t.startsWith("image/") || t.startsWith("video/") || t.startsWith("audio/")) {
    try {
      const url = URL.createObjectURL(await fetchBlob(id));
      if (mine !== seq) { URL.revokeObjectURL(url); return; }
      const node = t.startsWith("image/") ? el("img", { src: url, alt: file.name })
        : t.startsWith("video/") ? el("video", { src: url, controls: true })
        : el("audio", { src: url, controls: true });
      holder.replaceChildren(node);
    } catch { holder.replaceChildren(el("p", { class: "muted" }, ["Preview unavailable. Use Download."])); }
  } else {
    holder.replaceChildren(el("p", { class: "muted" }, ["No preview for this kind of file. Use Download."]));
  }
}

/* ---------------- loading + routing ---------------- */

async function load() {
  const mine = seq;
  try {
    if (S.view === "trash") {
      const [list, quota] = await Promise.all([api("/trash"), api("/quota").catch(() => null)]);
      if (mine !== seq) return;
      S.list = { folders: list.folders, files: list.files }; S.quota = quota;
    } else {
      const [list, quota] = await Promise.all([api(`/list${S.folderId ? `?folderId=${S.folderId}` : ""}`), api("/quota").catch(() => null)]);
      if (mine !== seq) return;
      S.list = list; S.quota = quota;
    }
    renderDrive();
  } catch (e) {
    if (mine === seq && e.status !== 401) renderDrive(e.message);
  }
}

async function route() {
  if (!S.profile) return renderGate();
  seq += 1;
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [view, arg] = parts;
  const activeRoute = view === "trash" ? "trash" : "folder";
  for (const a of document.querySelectorAll(".app-nav a")) {
    if (a.dataset.route === activeRoute) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  if (view === "file" && arg) { S.view = "folder"; return fileView(arg); }
  if (view === "trash") { S.view = "trash"; S.folderId = null; return load(); }
  if (view === "folder" && arg) { S.view = "folder"; S.folderId = arg; if (!S.path.some((p) => p.id === arg)) S.path = [{ id: arg, name: "Folder" }]; return load(); }
  S.view = "folder"; S.folderId = null; S.path = [];
  return load();
}

/* ---------------- boot ---------------- */

async function grantAndStart() {
  try { await api("/access", { method: "POST" }); } catch { /* grant is best-effort; issuer tokens self-authorize */ }
  route();
}

function onIdentity(profile) {
  const was = !!S.profile;
  S.profile = profile || null;
  if (S.profile && !was) grantAndStart();
  else if (!S.profile) renderGate();
}

window.addEventListener("cumulus-id", (e) => onIdentity(e.detail));
window.addEventListener("hashchange", () => { if (S.profile) route(); });

// The drop-in button may have signed in before this module ran.
if (CID()?.profile?.()) onIdentity(CID().profile());
else renderGate();
