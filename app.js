"use strict";
const PHIEN_BAN = "3.0 (28/12/2026)";
const manHinh = $("#man-hinh"), menu = $("#menu-trai"), hop = $("#hop");
let DL = null;                       // dữ liệu tải từ máy chủ
let LS = null, TK = null, HT = null; // lịch sử, thống kê, hệ thống: tải khi cần
let token = localStorage.getItem("kho_token");
let trang = location.hash.slice(1) || "";

// ---------- tiện ích ----------
const vatTu = ma => DL.vat_tu.find(v => v.ma_vt === ma);
const laAdmin = () => DL.toi.vai_tro === "admin";
const tenNcc = ma => DL.ncc.find(n => n.ma_ncc === ma)?.ten ?? "";
const dsDM = loai => DL.danh_muc?.[loai] ?? [];

const ICON = {
  pass: "M5 12.5l4.5 4.5L19 7.5", hold: "M12 7v5l3 2|M12 21a9 9 0 100-18 9 9 0 000 18z",
  fail: "M6 6l12 12M18 6L6 18", info: "M12 11v6|M12 7.5v.5|M12 21a9 9 0 100-18 9 9 0 000 18z",
  warn: "M12 4l9 16H3l9-16z|M12 10v4|M12 17v.5"
};
const nhan = (tone, icon, chu) => `<span class="nn-status nn-tone-${tone}"><svg class="nn-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[icon].split("|").map(d => `<path d="${d}"/>`).join("")}</svg>${esc(chu)}</span>`;
const nut = (act, chu, kieu = "secondary", thuoc = "", co = "md") => `<button type="button" class="nn-btn nn-btn-${kieu} nn-btn-${co}" data-act="${act}" ${thuoc}>${esc(chu)}</button>`;
const nutNho = (act, chu, thuoc = "") => nut(act, chu, "ghost", thuoc, "sm");
function o(ten, nhanO, { gia = "", loai = "text", donVi = "", goiY = "", thuoc = "" } = {}) {
  return `<label class="nn-field"><span class="nn-label">${esc(nhanO)}</span><span class="nn-input-wrap nn-input-lg">
    <input class="nn-input" name="${ten}" type="${loai}" value="${esc(gia)}" ${thuoc}>${donVi ? `<span class="nn-input-unit">${esc(donVi)}</span>` : ""}</span>
    ${goiY ? `<span class="nn-field-msg">${esc(goiY)}</span>` : ""}</label>`;
}
const chonO = (ten, nhanO, ds, gia, thuoc = "") => `<label class="nn-field"><span class="nn-label">${esc(nhanO)}</span><span class="nn-input-wrap nn-input-lg">
  <select class="nn-input" name="${ten}" ${thuoc}>${ds.map(([v, c]) => `<option value="${esc(v)}" ${v === (gia ?? "") ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></span></label>`;
function chonDM(ten, nhanO, loai, gia, thuoc = "") {
  const ds = [...new Set([...dsDM(loai), ...(gia ? [gia] : [])])];
  return chonO(ten, nhanO, [["", "— Chọn —"], ...ds.map(x => [x, x])], gia ?? "", thuoc);
}
const oBang = (thuoc, gia, kieu = "") => `<input class="nhap ${kieu}" value="${esc(gia ?? "")}" ${thuoc}>`;
const chonNho = (thuoc, ds, gia) => `<select class="nhap" ${thuoc}>${ds.map(([v, c]) => `<option value="${esc(v)}" ${v === (gia ?? "") ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>`;
const CHIP = { kho: new Set(), don: new Set(["Chưa đặt"]), theodoi: new Set(["Chưa giao", "Giao thiếu", "Trả lại"]), wms: new Set() };
const chip = (nhom, k) => `<label class="chip"><input type="checkbox" data-chip="${nhom}" value="${esc(k)}" ${CHIP[nhom].has(k) ? "checked" : ""}>${esc(k)}</label>`;

const dsVatTu = () => `<datalist id="ds-vt">${DL.vat_tu.map(v => `<option value="${esc(v.ma_vt)} - ${esc(v.ten)}"></option>`).join("")}</datalist>`;
function maTuChuoi(s) {
  const chu = String(s).trim();
  const ma = chu.split(" - ")[0].trim().toUpperCase();
  if (vatTu(ma)) return ma;
  const trung = DL.vat_tu.filter(v => khongDau(v.ten) === khongDau(chu));
  return trung.length === 1 ? trung[0].ma_vt : null;
}

// ---------- vị trí lắp đặt ----------
const nhanVT = t => t.cum ? `${t.may} › ${t.cum}` : t.may || t.day_chuyen || t.khu_vuc;
const duongDan = t => [t.khu_vuc, t.day_chuyen, t.may, t.cum].filter(Boolean).join(" › ");
const viTriCua = v => (v.vi_tri ?? []).map(id => DL.vi_tri.find(t => t.id === id)).filter(Boolean);
const chuViTri = v => viTriCua(v).map(nhanVT).join("; ");

// ---------- ảnh ----------
async function nenAnh(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((ok, hong) => { img.onload = ok; img.onerror = () => hong(new Error("Không đọc được ảnh. Chọn ảnh JPG hoặc PNG")); img.src = url; });
    for (let canh = 900; canh >= 300; canh -= 200) {
      const tl = Math.min(1, canh / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * tl); c.height = Math.round(img.height * tl);
      const g = c.getContext("2d");
      g.fillStyle = "white"; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const kq = c.toDataURL("image/jpeg", 0.7);
      if (kq.length <= 500000) return kq;
    }
    throw new Error("Ảnh quá lớn. Chụp lại ở khoảng cách xa hơn");
  } finally { URL.revokeObjectURL(url); }
}
const oAnh = () => `<label class="nn-field"><span class="nn-label">Hình vật tư (nếu có)</span><input type="file" name="anh" accept="image/*"></label>`;
async function hienHinh(ma) {
  if (!vatTu(ma)?.co_hinh) return;
  const kq = await api("hinh", { ma_vt: ma });
  const cho = hop.querySelector(`[data-hinh="${CSS.escape(ma)}"]`);
  if (cho && kq?.du_lieu?.startsWith("data:image/jpeg;base64,")) cho.innerHTML = `<img class="anh" src="${esc(kq.du_lieu)}" alt="Hình vật tư">`;
}

let hen;
function bao(chu, loi) {
  const b = $("#bao");
  b.textContent = chu; b.className = loi ? "loi" : "";
  if (b.showPopover) { if (b.matches(":popover-open")) b.hidePopover(); b.showPopover(); }
  clearTimeout(hen); hen = setTimeout(() => b.hidePopover && b.matches(":popover-open") && b.hidePopover(), loi ? 8000 : 3000);
}

// ---------- gọi máy chủ ----------
async function goi(ham, thamSo) {
  let r;
  try {
    r = await fetch(`${CAU_HINH.SUPABASE_URL}/rest/v1/rpc/${ham}`, {
      method: "POST",
      headers: { apikey: CAU_HINH.SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(thamSo)
    });
  } catch { throw new Error("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại"); }
  const kq = await r.json().catch(() => null);
  if (!r.ok) throw new Error(kq?.message || `Máy chủ báo lỗi ${r.status}. Kiểm tra config.js và file SQL`);
  return kq;
}
async function api(viec, duLieu = {}) {
  try { return await goi("app_api", { p_token: token, p_viec: viec, p_du_lieu: duLieu }); }
  catch (e) {
    if (e.message === "HET_PHIEN") { thoat(); throw new Error("Phiên đăng nhập đã hết. Đăng nhập lại"); }
    throw e;
  }
}
async function nap() {
  DL = await api("tai");
  if (!DL.toi.phai_doi_pin && !DL.vi_tri) throw new Error("Máy chủ còn bản cũ. Chạy lại file 1_cau_truc.sql trong Supabase");
  LS = TK = HT = null;
}
async function tai() { await nap(); ve(); }
async function lam(viec, duLieu, thongBao) {
  const kq = await api(viec, duLieu);
  hop.close();
  await tai();
  bao(thongBao);
  return kq;
}
function thoat() { token = null; DL = null; localStorage.removeItem("kho_token"); hop.close(); ve(); }

// ---------- khung màn hình ----------
const TRANG = [
  ["dashboard", "Dashboard", true], ["kho", "Kho"], ["xuat", "Xuất kho"], ["dexuat", "Đề xuất"], ["don", "Đơn hàng", true],
  ["theodoi", "Theo dõi đơn", true], ["wms", "Đối chiếu WMS", true], ["danhmuc", "Danh mục", true], ["hethong", "Hệ thống", true]];
const demMenu = k => k === "dexuat" && laAdmin() ? DL.de_xuat.filter(x => x.trang_thai === "cho_duyet").length
  : k === "don" ? canDatDS().length : k === "theodoi" ? dongDon().filter(quaHan).length : 0;
function ve() {
  const trong = !!DL && !DL.toi.phai_doi_pin;
  $("#ten-toi").textContent = DL?.toi.ho_ten ?? "";
  menu.hidden = $("#nut-menu").hidden = !trong;
  if (!DL) return veDangNhap();
  if (DL.toi.phai_doi_pin) return veDoiPin();
  const ds = TRANG.filter(t => !t[2] || laAdmin());
  if (!ds.some(t => t[0] === trang)) trang = laAdmin() ? "dashboard" : "kho";
  menu.innerHTML = ds.map(([k, c]) => `<button type="button" data-act="trang" data-k="${k}" class="${trang === k ? "is-on" : ""}">${c}<small>${demMenu(k) || ""}</small></button>`).join("")
    + `<hr><button type="button" data-act="doipin">Đổi PIN</button><button type="button" data-act="dangxuat">Đăng xuất</button>`;
  // giữ vị trí cuộn khi vẽ lại cùng một mục
  const cungTrang = manHinh.dataset.trang === trang;
  const cuon = cungTrang ? [...manHinh.querySelectorAll("[data-cuon]")].map(e => [e.dataset.cuon, e.scrollLeft, e.scrollTop]) : [];
  const y = cungTrang ? scrollY : 0;
  manHinh.dataset.trang = trang;
  ({ dashboard: veDashboard, kho: veKho, xuat: veXuat, dexuat: veDeXuat, don: veDon, theodoi: veTheoDoi, wms: veWms, danhmuc: veDanhMuc, hethong: veHeThong })[trang]();
  manHinh.querySelectorAll("[data-bang]").forEach(k => veThan(k.dataset.bang));
  for (const [id, x, t] of cuon) { const e = manHinh.querySelector(`[data-cuon="${id}"]`); if (e) { e.scrollLeft = x; e.scrollTop = t; } }
  scrollTo(0, y);
}
function veDangNhap() {
  manHinh.dataset.trang = "";
  manHinh.innerHTML = `<form class="dang-nhap" data-form="dangnhap">
    <h2>Đăng nhập</h2>
    ${o("ma", "Mã nhân viên", { thuoc: 'required autocomplete="username" autocapitalize="characters"' })}
    ${o("pin", "PIN 6 số", { loai: "password", thuoc: 'required inputmode="numeric" maxlength="6" autocomplete="current-password"' })}
    <button class="nn-btn nn-btn-primary nn-btn-lg">Đăng nhập</button></form>`;
}
const oDoiPin = () => [["pin_cu", "PIN hiện tại"], ["pin_moi", "PIN mới (6 số)"], ["pin_lai", "Nhập lại PIN mới"]]
  .map(([t, c]) => o(t, c, { loai: "password", thuoc: 'required inputmode="numeric" maxlength="6"' })).join("");
function veDoiPin() {
  manHinh.innerHTML = `<form class="dang-nhap" data-form="doipin"><h2>Đổi PIN lần đầu</h2>
    <p class="phu">PIN được cấp chỉ dùng để vào lần đầu. Đặt PIN riêng của bạn.</p>${oDoiPin()}
    <button class="nn-btn nn-btn-primary nn-btn-lg">Đổi PIN</button></form>`;
}
const dau = (ten, them = "") => `<div class="thanh"><h1>${ten}</h1>${them}</div>`;
function canTai(du, f) {
  if (du !== null) return false;
  manHinh.innerHTML = `<p class="phu">Đang tải…</p>`;
  chay2(f);
  return true;
}

// ---------- tồn kho ----------
const duoiMin = v => v.ton_min !== null && v.ton <= v.ton_min;
const vuotMax = v => v.ton_max !== null && v.ton > v.ton_max;
const goiYDat = v => Math.max(tron((v.ton_max ?? v.ton_min) - v.ton - v.dang_ve), 0);
const ttKhoChu = v => v.ton <= 0 ? "Hết" : duoiMin(v) ? "Dưới Min" : vuotMax(v) ? "Vượt Max" : "Còn tồn";
const ttKho = v => nhan(...{ "Hết": ["danger", "fail"], "Dưới Min": ["danger", "warn"], "Vượt Max": ["warning", "warn"], "Còn tồn": ["success", "pass"] }[ttKhoChu(v)], ttKhoChu(v));
const LOC_KHO = { "Còn tồn": v => v.ton > 0, "Hết": v => v.ton <= 0, "Dưới Min": duoiMin, "Vượt Max": vuotMax };
let timKho = "";
function locKho() {
  const tu = khongDau(timKho).split(/\s+/).filter(Boolean);
  return DL.vat_tu.filter(v => {
    if (CHIP.kho.size && ![...CHIP.kho].some(k => LOC_KHO[k](v))) return false;
    if (!tu.length) return true;
    const x = khongDau(`${v.ma_vt} ${v.ten} ${v.vi_tri_kho ?? ""} ${chuViTri(v)}`);
    return tu.every(t => x.includes(t));
  });
}
function cotKho() {
  const ad = laAdmin();
  const sua = (v, cot, gia, kieu = "", them = "") => ad ? oBang(`data-sua="${cot}" data-ma="${esc(v.ma_vt)}" aria-label="${cot} ${esc(v.ten)}" ${them}`, gia, kieu) : esc(gia);
  const cotSo = (k, ten, f) => ({ k, ten, so: true, v: x => f(x) ?? "", h: x => sua(x, k, soO(f(x)), "so", 'inputmode="decimal"') });
  return [
    { k: "ten", ten: "Tên vật tư", v: x => x.ten, h: x => `<button type="button" class="lien" data-act="vattu" data-ma="${esc(x.ma_vt)}">${esc(x.ten)}</button>` },
    { k: "ma", ten: "Mã", v: x => x.ma_vt, h: x => `<span class="nn-mono">${esc(x.ma_vt)}</span>` },
    { k: "lap", ten: "Vị trí lắp đặt", v: chuViTri, h: x => ad
        ? `<button type="button" class="o-chon" data-act="ganvt" data-ma="${esc(x.ma_vt)}">${esc(chuViTri(x)) || "+ Gắn vị trí"}</button>` : esc(chuViTri(x)) },
    { k: "quy_cach", ten: "Quy cách", v: x => x.quy_cach ?? "", h: x => sua(x, "quy_cach", x.quy_cach) },
    { k: "dvt", ten: "ĐVT", v: x => x.dvt, h: x => sua(x, "dvt", x.dvt, "ngan", 'list="ds-dvt"') },
    { k: "vi_tri_kho", ten: "Vị trí kho", v: x => x.vi_tri_kho ?? "", h: x => sua(x, "vi_tri_kho", x.vi_tri_kho, "", 'list="ds-vtk"') },
    cotSo("ton", "Tồn", x => x.ton),
    cotSo("ton_min", "Min", x => x.ton_min),
    cotSo("ton_max", "Max", x => x.ton_max),
    { k: "ncc", ten: "NCC", v: x => tenNcc(x.ma_ncc), h: x => ad
        ? chonNho(`data-sua="ma_ncc" data-ma="${esc(x.ma_vt)}" aria-label="NCC ${esc(x.ten)}"`, [["", "—"], ...DL.ncc.map(n => [n.ma_ncc, n.ten])], x.ma_ncc) : esc(tenNcc(x.ma_ncc)) },
    { k: "tt", ten: "Tình trạng", v: ttKhoChu, h: ttKho },
    { k: "lam", ten: "", h: x => nutNho("xuat-mot", "Xuất", `data-ma="${esc(x.ma_vt)}"`) }];
}
function veKho() {
  const ad = laAdmin();
  manHinh.innerHTML = `${dau("Kho", (ad ? nut("sua-vt", "Thêm vật tư", "primary") + nut("gan-nhieu", "Gán vị trí lắp đặt") + nut("xoa-nhieu", "Xóa dòng đã chọn") : "") + nutXuat("kho"))}
    <div class="thanh"><input class="o-tim" id="tim-kho" type="search" placeholder="Tìm tên, mã, vị trí" value="${esc(timKho)}" aria-label="Tìm vật tư">
      ${Object.keys(LOC_KHO).map(k => chip("kho", k)).join("")}</div>
    ${bang("kho", { tieuDe: "Danh mục vật tư tồn kho bảo trì", cot: cotKho(), dong: locKho(), khoa: v => v.ma_vt, chon: ad })}
    <datalist id="ds-dvt">${dsDM("dvt").map(x => `<option value="${esc(x)}"></option>`).join("")}</datalist>
    <datalist id="ds-vtk">${dsDM("vi_tri_kho").map(x => `<option value="${esc(x)}"></option>`).join("")}</datalist>`;
}
function congThucTon(v) {
  const sau = `+ Nhập ${so(v.nhap)} − Lấy ${so(v.lay)} + Trả ${so(v.tra)}${v.tra_ncc ? ` − Trả NCC ${so(v.tra_ncc)}` : ""} = ${so(v.ton)} ${v.dvt}`;
  return v.so_kk === null ? `Tồn = 0 ${sau}` : `Tồn = Kiểm kê ${so(v.so_kk)} (${ngay(v.ngay_kk)}) ${sau}`;
}
function moVatTu(ma) {
  const v = vatTu(ma);
  moHop(v.ten, `
    <p class="phu"><span class="nn-mono">${esc(v.ma_vt)}</span> · ${esc(v.vi_tri_kho || "chưa có vị trí kho")}${v.quy_cach ? " · " + esc(v.quy_cach) : ""}</p>
    <div class="thanh">${ttKho(v)}<b class="so-lon">${so(v.ton)} ${esc(v.dvt)}</b><span class="phu">Min ${v.ton_min === null ? "—" : so(v.ton_min)} · Max ${v.ton_max === null ? "—" : so(v.ton_max)}</span></div>
    <div data-hinh="${esc(v.ma_vt)}">${v.co_hinh ? `<p class="phu">Đang tải hình…</p>` : ""}</div>
    <p class="cong-thuc">${esc(congThucTon(v))}</p>
    ${duoiMin(v) ? `<p class="cong-thuc">Gợi ý đặt = ${v.ton_max === null ? "Min" : "Max"} ${so(v.ton_max ?? v.ton_min)} − Tồn ${so(v.ton)} − Đang về ${so(v.dang_ve)} = ${so(goiYDat(v))} ${esc(v.dvt)}</p>` : ""}
    <p class="phu">Lắp đặt: ${esc(viTriCua(v).map(duongDan).join("; ") || "chưa gắn")}</p>
    <div class="thanh">${nut("xuat-mot", "Xuất kho", "primary", `data-ma="${esc(v.ma_vt)}"`)}
      ${nut("lichsu", "Lịch sử", "ghost", `data-ma="${esc(v.ma_vt)}"`)}
      ${laAdmin() ? nut("sua-vt", "Sửa thông tin, hình", "ghost", `data-ma="${esc(v.ma_vt)}"`) : ""}</div>`);
  chay2(() => hienHinh(ma));
}
function suaVatTu(ma) {
  const v = ma ? vatTu(ma) : {};
  moHop(ma ? "Sửa vật tư" : "Thêm vật tư", `<form data-form="vattu" data-ma="${esc(ma ?? "")}">
    ${ma ? `<p class="phu nn-mono">${esc(ma)}</p>` : o("ma_vt", "Mã WMS", { goiY: "Để trống nếu chưa có mã, app cấp mã tạm TAM-…" })}
    ${o("ten", "Tên vật tư", { gia: v.ten, thuoc: "required" })}
    ${chonDM("dvt", "Đơn vị tính", "dvt", v.dvt, "required")}
    ${o("quy_cach", "Quy cách", { gia: v.quy_cach ?? "" })}
    ${chonDM("vi_tri_kho", "Vị trí kho", "vi_tri_kho", v.vi_tri_kho)}
    ${o("ton_min", "Min", { gia: soO(v.ton_min), thuoc: 'inputmode="decimal"' })}
    ${o("ton_max", "Max", { gia: soO(v.ton_max), thuoc: 'inputmode="decimal"' })}
    ${chonO("ma_ncc", "NCC thường mua", [["", "— Chưa chọn —"], ...DL.ncc.map(n => [n.ma_ncc, n.ten])], v.ma_ncc)}
    ${o("gam_moi_con", "Gram mỗi con (chỉ cho vật tư tính GRAM)", { gia: soO(v.gam_moi_con), thuoc: 'inputmode="decimal"' })}
    <div data-hinh="${esc(ma ?? "")}"></div>
    ${oAnh()}
    ${v.co_hinh ? `<label class="thanh"><input type="checkbox" name="xoa_hinh" value="1"> Xóa hình đang có</label>` : ""}
    <div class="thanh"><button class="nn-btn nn-btn-primary nn-btn-lg">Lưu vật tư</button>
    ${ma ? nut("xoa", "Xóa vật tư", "danger", `data-viec="xoa_vat_tu" data-khoa="ma_vt" data-ma="${esc(ma)}"`, "lg") : ""}</div></form>`);
  if (ma) chay2(() => hienHinh(ma));
}
// Gắn vị trí lắp đặt: một vật tư có nhiều vị trí; nhiều vật tư thì thêm vào vị trí đang có.
let gan = null;
function moGanViTri(mas) {
  if (!mas.length) throw new Error("Tích chọn vật tư ở đầu dòng trước");
  gan = { mas, chon: new Set(mas.length === 1 ? vatTu(mas[0]).vi_tri : []), tim: "" };
  moHop(mas.length === 1 ? `Vị trí lắp đặt: ${vatTu(mas[0]).ten}` : `Gán vị trí cho ${mas.length} vật tư`, `
    <input class="o-tim" id="tim-vt" type="search" placeholder="Gõ để lọc: khu vực, máy, cụm" aria-label="Tìm vị trí">
    <div id="ds-gan" class="ds-gan"></div>
    <p class="phu">Thiếu vị trí thì thêm ở Danh mục > Vị trí lắp đặt.</p>
    ${nut("luu-gan", "Lưu vị trí", "primary", "", "lg")}`);
  veGan();
}
function veGan() {
  const tu = khongDau(gan.tim).split(/\s+/).filter(Boolean);
  const ds = DL.vi_tri.filter(t => { const x = khongDau(duongDan(t)); return tu.every(w => x.includes(w)); })
    .sort((a, b) => gan.chon.has(b.id) - gan.chon.has(a.id));
  $("#ds-gan").innerHTML = ds.map(t => `<label><input type="checkbox" data-gan="${t.id}" ${gan.chon.has(t.id) ? "checked" : ""}> <span>${esc(duongDan(t))}</span></label>`).join("") || `<p class="phu">Không có vị trí khớp.</p>`;
}

// ---------- XUẤT KHO ----------
const dongPX = () => ({ ten: "", ma: null, sl: "", may: "", ghi_chu: "" });
let PX = { nguoi_nhan: "", dong: [dongPX()] };
const dungCon = v => v.dvt === "GRAM" && v.gam_moi_con > 0;
function themVaoPhieuXuat(ma) {
  const v = vatTu(ma);
  if (PX.dong.length === 1 && !PX.dong[0].ma) PX.dong = [];
  PX.dong.push({ ...dongPX(), ten: v.ten, ma, may: viTriCua(v).length === 1 ? nhanVT(viTriCua(v)[0]) : "" });
  hop.close(); trang = "xuat"; ve();
}
const veLS = async () => { LS = await api("lich_su", {}); ve(); };
function veXuat() {
  if (canTai(LS, veLS)) return;
  const dongLS = LS.filter(g => g.loai === "LAY" || g.loai === "TRA");
  manHinh.innerHTML = `${dau("Xuất kho")}
    <form class="the" data-form="phieuxuat"><h3>Phiếu xuất mới</h3>
      <div class="thanh">${o("nguoi_nhan", "Người nhận", { gia: PX.nguoi_nhan, goiY: `Để trống là ${DL.toi.ho_ten}`, thuoc: 'data-px="nguoi_nhan"' })}</div>
      <div class="nn-table-wrap"><table class="nn-table"><thead><tr><th>STT</th><th>Tên vật tư</th><th>Mã</th><th>Tồn</th><th>Số lượng xuất</th><th>Vị trí lắp đặt</th><th>Ghi chú</th><th></th></tr></thead><tbody>
      ${PX.dong.map((d, i) => { const v = d.ma && vatTu(d.ma); return `<tr><td>${i + 1}</td>
        <td>${oBang(`list="ds-vt" data-px="ten" data-i="${i}" placeholder="Gõ tên để tìm" aria-label="Tên vật tư dòng ${i + 1}"`, d.ten, "rong")}</td>
        <td class="nn-mono">${esc(d.ma ?? "")}</td><td>${v ? `${so(v.ton)} ${esc(v.dvt)}` : ""}</td>
        <td>${oBang(`inputmode="decimal" data-px="sl" data-i="${i}" aria-label="Số lượng dòng ${i + 1}"`, d.sl, "so")}
          ${v && dungCon(v) ? `<span class="phu">con (× ${so(v.gam_moi_con)} g)</span>` : ""}</td>
        <td>${oBang(`list="ds-may-${i}" data-px="may" data-i="${i}" aria-label="Vị trí lắp đặt dòng ${i + 1}"`, d.may, "rong")}
          <datalist id="ds-may-${i}">${(v ? viTriCua(v) : []).map(t => `<option value="${esc(nhanVT(t))}"></option>`).join("")}</datalist></td>
        <td>${oBang(`data-px="ghi_chu" data-i="${i}" aria-label="Ghi chú dòng ${i + 1}"`, d.ghi_chu)}</td>
        <td>${nutNho("px-xoa", "Xóa", `data-id="${i}"`)}</td></tr>`; }).join("")}
      </tbody></table></div>
      <div class="thanh">${nut("px-them", "Thêm dòng")}<button class="nn-btn nn-btn-primary nn-btn-md">Xác nhận xuất</button></div></form>${dsVatTu()}
    ${dau("Lịch sử xuất, trả", nutXuat("lsxuat"))}
    ${bang("lsxuat", { tieuDe: "Lịch sử xuất, trả kho bảo trì", dong: dongLS, khoa: g => g.id, cot: [
      { k: "ten", ten: "Tên vật tư", v: g => g.ten },
      { k: "ngay", ten: "Ngày", v: g => ngay(g.luc) },
      { k: "loai", ten: "Loại", v: g => g.loai === "LAY" ? "Xuất" : "Trả" },
      { k: "phieu", ten: "Phiếu", v: g => g.phieu_id ? "X-" + g.phieu_id : "" },
      { k: "ma", ten: "Mã", v: g => g.ma_vt },
      { k: "sl", ten: "Số lượng", so: true, v: g => Math.abs(g.so_luong) },
      { k: "dvt", ten: "ĐVT", v: g => g.dvt },
      { k: "nhan", ten: "Người nhận", v: g => g.nguoi_nhan ?? g.ho_ten ?? "" },
      { k: "may", ten: "Vị trí lắp đặt", v: g => g.may ?? "" },
      { k: "ghi", ten: "Ghi chú", v: g => g.ghi_chu ?? "" },
      { k: "lam", ten: "", h: g => g.loai === "LAY" ? nutNho("tra", "Trả lại", `data-id="${g.id}"`) : "" }
    ] })}`;
}
function moTra(id) {
  const g = LS.find(x => x.id === id);
  moHop("Trả lại kho", `<form data-form="tra" data-id="${id}"><p>${esc(g.ten)}: đã xuất ${so(-g.so_luong)} ${esc(g.dvt)}</p>
    ${o("so_luong", "Số lượng trả", { donVi: g.dvt, thuoc: 'inputmode="decimal" required' })}
    <button class="nn-btn nn-btn-primary nn-btn-lg">Trả vào kho</button></form>`);
}
async function moLichSu(ma) {
  const ds = await api("lich_su", { ma_vt: ma ?? "" });
  const LOAI = { NHAP: "Nhập", LAY: "Xuất", TRA: "Trả về kho", KIEMKE: "Kiểm kê", TRA_NCC: "Trả NCC" };
  moHop("Lịch sử kho", ds.length ? ds.map(g => `<div class="the"><div class="hai-dau"><b>${LOAI[g.loai]} · ${esc(g.ten)}</b>
    <b>${g.so_luong > 0 ? "+" : ""}${so(g.so_luong)} ${esc(g.dvt)}</b></div>
    <p class="phu">${new Date(g.luc).toLocaleString("vi-VN")} · ${esc(g.ho_ten ?? "Dữ liệu đầu kỳ")}${g.so_dem !== null ? ` · đếm được ${so(g.so_dem)}` : ""}${g.may ? " · " + esc(g.may) : ""}${g.ghi_chu ? " · " + esc(g.ghi_chu) : ""}</p></div>`).join("")
    : `<p class="phu">Chưa có phát sinh.</p>`);
}

// ---------- ĐỀ XUẤT ----------
const dongDX = () => ({ ten: "", ma: null, dvt: "", quy_cach: "", sl: "" });
let PDX = [dongDX()];
const TT_DX = { cho_duyet: ["warning", "hold", "Chờ duyệt"], duyet: ["success", "pass", "Đã duyệt"], tu_choi: ["danger", "fail", "Từ chối"], da_dat: ["info", "info", "Đã đặt"] };
const daVe = x => x.trang_thai === "da_dat" && x.dong_dat != null ? `Đơn ${x.don_id}: về ${so(x.dong_nhan)} / ${so(x.dong_dat)}` : "";
function veDeXuat() {
  const ad = laAdmin();
  manHinh.innerHTML = `${dau("Đề xuất vật tư")}
    <form class="the" data-form="phieudx"><h3>Phiếu đề xuất mới</h3>
      <div class="nn-table-wrap"><table class="nn-table"><thead><tr><th>STT</th><th>Tên vật tư</th><th>Đơn vị tính</th><th>Quy cách</th><th>Số lượng</th><th></th></tr></thead><tbody>
      ${PDX.map((d, i) => `<tr><td>${i + 1}</td>
        <td>${oBang(`list="ds-vt" data-pdx="ten" data-i="${i}" placeholder="Chọn trong kho hoặc gõ tên mới" aria-label="Tên vật tư dòng ${i + 1}"`, d.ten, "rong")}</td>
        <td>${oBang(`data-pdx="dvt" data-i="${i}" aria-label="Đơn vị dòng ${i + 1}"`, d.dvt, "ngan")}</td>
        <td>${oBang(`data-pdx="quy_cach" data-i="${i}" aria-label="Quy cách dòng ${i + 1}"`, d.quy_cach)}</td>
        <td>${oBang(`inputmode="decimal" data-pdx="sl" data-i="${i}" aria-label="Số lượng dòng ${i + 1}"`, d.sl, "so")}</td>
        <td>${nutNho("pdx-xoa", "Xóa", `data-id="${i}"`)}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="thanh">${nut("pdx-them", "Thêm dòng")}<button class="nn-btn nn-btn-primary nn-btn-md">Gửi đề xuất</button></div></form>${dsVatTu()}
    ${dau("Đã gửi", nutXuat("dexuat"))}
    ${bang("dexuat", { tieuDe: "Danh sách đề xuất vật tư", dong: DL.de_xuat.map((x, i) => ({ ...x, stt: i + 1 })), khoa: x => x.id, cot: [
      { k: "ten", ten: "Tên vật tư", v: x => x.ten },
      { k: "stt", ten: "STT", so: true, v: x => x.stt, khongLoc: true },
      { k: "dvt", ten: "ĐVT", v: x => x.dvt ?? "" },
      { k: "quy_cach", ten: "Quy cách", v: x => x.quy_cach ?? "" },
      { k: "sl", ten: "Số lượng", so: true, v: x => x.so_luong },
      { k: "nguoi", ten: "Người đề xuất", v: x => x.ho_ten },
      { k: "ngay", ten: "Ngày", v: x => ngay(x.luc) },
      { k: "tt", ten: "Trạng thái", v: x => TT_DX[x.trang_thai][2], h: x => nhan(...TT_DX[x.trang_thai]) },
      { k: "ve", ten: "Hàng về", v: daVe },
      ...(ad ? [{ k: "lam", ten: "Duyệt", h: x => x.trang_thai === "cho_duyet"
          ? nutNho("mo-duyet", "Bổ sung và duyệt", `data-id="${x.id}"`) + nutNho("duyet", "Từ chối", `data-id="${x.id}" data-k="tu_choi"`)
          : x.trang_thai === "duyet" ? nutNho("mo-duyet", "Sửa bổ sung", `data-id="${x.id}"`) : "" }] : [])] })}`;
}
function moDuyet(id) {
  const x = DL.de_xuat.find(d => d.id === id), v = x.ma_vt ? vatTu(x.ma_vt) : null;
  moHop("Bổ sung và duyệt", `<form data-form="duyet" data-id="${id}" data-ma="${esc(v?.ma_vt ?? "")}">
    <p class="phu">${esc(x.ho_ten)} đề xuất: <b>${esc(x.ten)}</b></p>
    ${v ? `<p class="phu nn-mono">${esc(v.ma_vt)} · ${esc(v.dvt)}</p>` : `
      ${o("co_san", "Đã có trong kho? Chọn ở đây", { goiY: "Để trống nếu là hàng mới", thuoc: 'list="ds-vt" autocomplete="off"' })}${dsVatTu()}
      ${o("ten", "Tên vật tư mới", { gia: x.mo_ta ?? "" })}
      ${chonDM("dvt", "Đơn vị tính (hàng mới)", "dvt", x.dvt)}
      ${o("ma_wms", "Mã WMS", { goiY: "Để trống thì app cấp mã tạm TAM-…" })}`}
    ${o("so_luong", "Số lượng duyệt", { gia: soO(x.so_luong), donVi: v?.dvt ?? "", thuoc: 'inputmode="decimal" required' })}
    ${o("quy_cach", "Quy cách", { gia: x.quy_cach ?? v?.quy_cach ?? "" })}
    ${v ? `<label class="thanh"><input type="checkbox" name="cap_nhat_dm" value="1"> Cập nhật quy cách này vào danh mục kho</label>` : ""}
    ${chonO("ma_ncc", "Nhà cung cấp", [["", "— Chưa chọn —"], ...DL.ncc.map(n => [n.ma_ncc, n.ten])], v?.ma_ncc ?? "")}
    <div data-hinh="${esc(v?.ma_vt ?? "")}"></div>
    ${oAnh()}
    <button class="nn-btn nn-btn-primary nn-btn-lg">Duyệt</button></form>`);
  if (v) chay2(() => hienHinh(v.ma_vt));
}

// ---------- ĐƠN HÀNG (cần đặt) ----------
const DH = {};   // số lượng, NCC người đặt đã sửa trên bảng
function canDatDS() {
  if (!DL?.vat_tu) return [];
  const m = new Map();
  const dong = ma => m.get(ma) ?? m.set(ma, { ma_vt: ma, min: 0, dx: [], tay: [] }).get(ma);
  for (const v of DL.vat_tu) if (duoiMin(v) && goiYDat(v) > 0) dong(v.ma_vt).min = goiYDat(v);
  for (const x of DL.de_xuat) if (x.trang_thai === "duyet" && x.ma_vt && vatTu(x.ma_vt)) dong(x.ma_vt).dx.push(x);
  for (const c of DL.can_dat ?? []) if (vatTu(c.ma_vt)) dong(c.ma_vt).tay.push(c);
  return [...m.values()].map(g => {
    const them = tron([...g.dx, ...g.tay].reduce((t, x) => t + x.so_luong, 0));
    const so_luong = Math.max(g.min, them);   // lấy số lớn hơn, không cộng dồn với mức Min
    const nguon = [g.min ? "Dưới Min" : "", g.dx.length ? "Đề xuất" : "", ...new Set(g.tay.map(c => c.nguon))].filter(Boolean).join(" + ");
    const v = vatTu(g.ma_vt);
    return { ...g, v, so_luong, nguon, ncc: DH[g.ma_vt]?.ncc ?? v.ma_ncc ?? "", sl: DH[g.ma_vt]?.sl ?? soO(so_luong),
      de_xuat_ids: g.dx.map(x => x.id), can_dat_ids: g.tay.map(c => c.id) };
  });
}
function giaiThich(g) {
  const v = g.v, p = [];
  if (g.min) p.push(`Dưới Min: ${v.ton_max === null ? "Min" : "Max"} ${so(v.ton_max ?? v.ton_min)} − Tồn ${so(v.ton)} − Đang về ${so(v.dang_ve)} = ${so(g.min)}`);
  if (g.dx.length) p.push(`Đề xuất: ${g.dx.map(x => `${x.ho_ten} ${so(x.so_luong)}`).join(" + ")}`);
  if (g.tay.length) p.push(g.tay.map(c => `${c.nguon} ${so(c.so_luong)}`).join(" + "));
  return p.join(" · ");
}
const LOC_DON = { "Chưa đặt": r => !r.don, "Đã đặt": r => !!r.don, "Dưới Min": r => r.nguon.includes("Dưới Min"), "Đề xuất": r => r.nguon.includes("Đề xuất"), "Thêm tay / chuyển về": r => /Thêm tay|Chuyển về/.test(r.nguon) };
function dongCanDat() {
  const chua = canDatDS().map(g => ({ ...g, khoa: g.ma_vt, ten: g.v.ten, dvt: g.v.dvt, giai: giaiThich(g) }));
  const roi = dongDon().filter(d => !d.da_dong && d.thieu > 0).map(d => ({ khoa: "d" + d.id, don: d.don_id, ma_vt: d.ma_vt, ten: d.ten, dvt: d.dvt,
    v: vatTu(d.ma_vt) ?? {}, nguon: d.nguon ?? "Thêm tay", sl: soO(d.sl_dat), ncc: d.ma_ncc, giai: `Đơn ${d.don_id} đặt ngày ${ngay(d.ngay_dat)}` }));
  const tt = [...CHIP.don].filter(k => k === "Chưa đặt" || k === "Đã đặt"), ng = [...CHIP.don].filter(k => !tt.includes(k));
  return [...chua, ...roi].filter(r => (!tt.length || tt.some(k => LOC_DON[k](r))) && (!ng.length || ng.some(k => LOC_DON[k](r))));
}
function veDon() {
  manHinh.innerHTML = `${dau("Đơn hàng cần đặt", nut("dat-hang", "Đặt hàng dòng đã chọn", "primary") + nut("them-cd", "Thêm vật tư cần đặt") + nutXuat("don"))}
    <div class="thanh"><label class="phu">Ngày hẹn giao <input class="o-tim" type="date" id="ngay-hen"></label>
      <input class="o-tim" id="ghi-chu-don" placeholder="Ghi chú gửi NCC" aria-label="Ghi chú đơn"></div>
    <div class="thanh">${Object.keys(LOC_DON).map(k => chip("don", k)).join("")}</div>
    ${bang("don", { tieuDe: "Danh sách vật tư cần đặt", dong: dongCanDat(), khoa: r => r.khoa, chon: true, cot: [
      { k: "ten", ten: "Tên vật tư", v: r => r.ten },
      { k: "ma", ten: "Mã", v: r => r.ma_vt },
      { k: "dvt", ten: "ĐVT", v: r => r.dvt },
      { k: "quy_cach", ten: "Quy cách", v: r => r.v.quy_cach ?? "" },
      { k: "vtk", ten: "Vị trí kho", v: r => r.v.vi_tri_kho ?? "" },
      { k: "nguon", ten: "Nguồn", v: r => r.nguon },
      { k: "ton", ten: "Tồn", so: true, v: r => r.v.ton ?? "" },
      { k: "min", ten: "Min", so: true, v: r => r.v.ton_min ?? "" },
      { k: "max", ten: "Max", so: true, v: r => r.v.ton_max ?? "" },
      { k: "sl", ten: "SL đặt", so: true, v: r => docSo(r.sl) ?? "", khongLoc: true, h: r => r.don ? esc(r.sl) : oBang(`inputmode="decimal" data-dh="sl" data-ma="${esc(r.ma_vt)}" aria-label="Số lượng đặt ${esc(r.ten)}"`, r.sl, "so") },
      { k: "ncc", ten: "NCC", v: r => tenNcc(r.ncc), h: r => r.don ? esc(tenNcc(r.ncc)) : chonNho(`data-dh="ncc" data-ma="${esc(r.ma_vt)}" aria-label="NCC ${esc(r.ten)}"`, [["", "Chọn NCC"], ...DL.ncc.map(n => [n.ma_ncc, n.ten])], r.ncc) },
      { k: "tt", ten: "Trạng thái", v: r => r.don ? "Đã đặt" : "Chưa đặt", h: r => r.don ? nhan("info", "info", "Đã đặt") : nhan("warning", "hold", "Chưa đặt") },
      { k: "giai", ten: "Cách tính", v: r => r.giai, khongXuat: true, h: r => `<span class="phu">${esc(r.giai)}</span>${!r.don && r.tay?.length ? nutNho("bo-cd", "Bỏ dòng thêm tay", `data-ma="${esc(r.ma_vt)}"`) : ""}` }] })}`;
}
function moThemCanDat() {
  moHop("Thêm vật tư cần đặt", `<form data-form="themcd">
    ${o("vt", "Vật tư", { thuoc: 'list="ds-vt" required autocomplete="off"', goiY: "Hàng chưa có trong kho thì thêm ở mục Kho trước" })}${dsVatTu()}
    ${o("so_luong", "Số lượng", { thuoc: 'inputmode="decimal" required' })}
    <button class="nn-btn nn-btn-primary nn-btn-lg">Thêm vào danh sách</button></form>`);
}
async function datHang() {
  const chon = dongChon("don").filter(r => !r.don);
  if (!chon.length) throw new Error("Tích chọn dòng chưa đặt trước");
  const dong = chon.map(r => ({ ma_vt: r.ma_vt, so_luong: docSo(r.sl), ma_ncc: r.ncc, nguon: r.nguon, de_xuat_ids: r.de_xuat_ids, can_dat_ids: r.can_dat_ids }));
  const sai = chon.find((r, i) => !(dong[i].so_luong > 0) || !dong[i].ma_ncc);
  if (sai) throw new Error(`${sai.ten}: cần số lượng lớn hơn 0 và nhà cung cấp`);
  if (!confirm(`Đặt ${dong.length} vật tư, thành ${new Set(dong.map(d => d.ma_ncc)).size} đơn?`)) return;
  await api("dat_hang", { dong, ngay_hen: $("#ngay-hen").value, ghi_chu: $("#ghi-chu-don").value });
  for (const r of chon) delete DH[r.ma_vt];
  BANG.don.chon.clear();
  trang = "theodoi";
  await tai();
  bao("Đã đặt hàng. Bấm Chép tin Zalo để gửi NCC");
}

// ---------- THEO DÕI ĐƠN ----------
const TD = {};   // kết quả đang kiểm, chưa lưu
function dongDon() {
  return (DL?.don ?? []).flatMap(don => (don.dong ?? []).map(d => {
    const thieu = Math.max(tron(d.sl_dat - d.sl_nhan), 0);
    const cho = Math.floor((new Date(homNay()) - new Date(don.ngay_dat)) / 86400000);
    return { ...d, don_id: don.id, ma_ncc: don.ma_ncc, ten_ncc: don.ten_ncc, ngay_dat: don.ngay_dat, ngay_hen: don.ngay_hen, thieu, cho };
  }));
}
const quaHan = d => !d.da_dong && d.thieu > 0 && (d.ngay_hen ? homNay() > d.ngay_hen : d.cho > 7);
const ttDong = d => d.thieu <= 0 ? "Giao đủ" : d.da_dong ? "Đã chuyển về" : d.sl_tra > 0 ? "Trả lại" : d.sl_nhan > 0 ? "Giao thiếu" : "Chưa giao";
const TONE_TD = { "Giao đủ": ["success", "pass"], "Đã chuyển về": ["info", "info"], "Trả lại": ["danger", "warn"], "Giao thiếu": ["danger", "warn"], "Chưa giao": ["warning", "hold"] };
const LOC_TD = ["Chưa giao", "Giao thiếu", "Giao đủ", "Trả lại", "Đã chuyển về", "Quá hạn"];
const chuaNhanGi = id => DL.don.find(x => x.id === id).dong.every(x => !(x.sl_nhan > 0) && !(x.sl_tra > 0));
function veTheoDoi() {
  const tt = [...CHIP.theodoi].filter(k => k !== "Quá hạn");
  const ds = dongDon().filter(d => (!tt.length || tt.includes(ttDong(d))) && (!CHIP.theodoi.has("Quá hạn") || quaHan(d)));
  manHinh.innerHTML = `${dau("Theo dõi đơn hàng", nut("luu-kiem", "Lưu kết quả kiểm", "primary") + nut("chuyen-ve", "Chuyển về Đơn hàng") + nutXuat("theodoi"))}
    <div class="thanh">${LOC_TD.map(k => chip("theodoi", k)).join("")}</div>
    <p class="phu">Tích "Giao đủ" hoặc ghi số nhận đợt này, rồi bấm Lưu. Số nhận tự cộng vào tồn; số trả lại bị trừ và NCC còn thiếu.</p>
    ${bang("theodoi", { tieuDe: "Theo dõi đơn đặt hàng", dong: ds, khoa: d => d.id, chon: true, cot: [
      { k: "ten", ten: "Tên vật tư", v: d => d.ten },
      { k: "don", ten: "Đơn", so: true, v: d => d.don_id },
      { k: "ncc", ten: "NCC", v: d => d.ten_ncc },
      { k: "dat_ngay", ten: "Ngày đặt", v: d => ngay(d.ngay_dat) },
      { k: "hen", ten: "Hẹn giao", v: d => ngay(d.ngay_hen) },
      { k: "dvt", ten: "ĐVT", v: d => d.dvt },
      { k: "sl", ten: "Đặt", so: true, v: d => d.sl_dat },
      { k: "nhan", ten: "Đã nhận", so: true, v: d => d.sl_nhan },
      { k: "thieu", ten: "Còn thiếu", so: true, v: d => d.thieu },
      { k: "cho", ten: "Ngày chờ", so: true, v: d => d.thieu > 0 && !d.da_dong ? d.cho : "" },
      { k: "du", ten: "Giao đủ", h: d => !d.da_dong && d.thieu > 0 ? `<input type="checkbox" data-td="du" data-id="${d.id}" ${TD[d.id]?.du ? "checked" : ""} aria-label="Giao đủ ${esc(d.ten)}">` : d.thieu <= 0 ? "✓" : "" },
      { k: "nhanmoi", ten: "Nhận đợt này", h: d => !d.da_dong && d.thieu > 0 ? oBang(`inputmode="decimal" data-td="nhan" data-id="${d.id}" aria-label="Nhận đợt này ${esc(d.ten)}"`, TD[d.id]?.nhan, "so") : "" },
      { k: "tra", ten: "Trả lại", h: d => d.sl_nhan > 0 ? oBang(`inputmode="decimal" data-td="tra" data-id="${d.id}" aria-label="Trả lại ${esc(d.ten)}"`, TD[d.id]?.tra, "so") : "" },
      { k: "tt", ten: "Trạng thái", v: d => ttDong(d) + (quaHan(d) ? ", quá hạn" : ""), h: d => nhan(...TONE_TD[ttDong(d)], ttDong(d)) + (quaHan(d) ? " " + nhan("danger", "hold", "Quá hạn") : "") },
      { k: "lam", ten: "Đơn", h: d => nutNho("zalo", "Chép tin Zalo", `data-id="${d.don_id}"`) + (chuaNhanGi(d.don_id) ? nutNho("xoa", "Xóa đơn", `data-viec="xoa_don" data-khoa="id" data-ma="${d.don_id}"`) : "") }] })}`;
}
async function luuKiem() {
  const tat = dongDon(), dong = [];
  for (const [id, k] of Object.entries(TD)) {
    const d = tat.find(x => x.id === Number(id));
    if (!d) continue;
    let nhanMoi = docSo(k.nhan) ?? 0;
    const tra = docSo(k.tra) ?? 0;
    if (k.du && !nhanMoi) nhanMoi = d.thieu;
    if (Number.isNaN(nhanMoi) || Number.isNaN(tra)) throw new Error(`${d.ten}: số không hợp lệ`);
    if (nhanMoi || tra) dong.push({ id: d.id, nhan: nhanMoi, tra });
  }
  if (!dong.length) throw new Error("Chưa tích Giao đủ hoặc ghi số ở dòng nào");
  const xong = async them => { await api("kiem_hang", { dong, ...them }); for (const k of Object.keys(TD)) delete TD[k]; await tai(); bao("Đã lưu, tồn kho đã cập nhật"); };
  try { await xong(); }
  catch (e) {
    if (!e.message.startsWith("VUOT:")) throw e;
    if (confirm(`${e.message.slice(6)}. Vẫn nhập kho?`)) await xong({ cho_vuot: true });
  }
}
function tinZalo(don) {
  const thieu = don.dong.some(x => x.sl_nhan > 0);
  const dauTin = thieu ? `Đơn số ${don.id} đặt ngày ${ngay(don.ngay_dat)} còn thiếu, nhờ giao bổ sung:` : `Nhờ giao đơn số ${don.id} ngày ${ngay(don.ngay_dat)}:`;
  const dong = don.dong.filter(x => !x.da_dong && x.sl_dat > x.sl_nhan).map((x, i) => `${i + 1}. ${x.ten}${x.quy_cach ? ` (${x.quy_cach})` : ""}: ${so(x.sl_dat - x.sl_nhan)} ${x.dvt}`);
  if (!dong.length) throw new Error("Đơn này không còn dòng nào chờ giao");
  return [dauTin, ...dong, don.ngay_hen && !thieu ? `Hẹn giao: ${ngay(don.ngay_hen)}` : "", don.ghi_chu ?? ""].filter(Boolean).join("\n");
}
async function chep(chu) {
  try { await navigator.clipboard.writeText(chu); bao("Đã chép. Mở Zalo rồi dán"); }
  catch { moHop("Chép nội dung", `<textarea class="khung" readonly>${esc(chu)}</textarea>`); }
}

// ---------- ĐỐI CHIẾU WMS ----------
let WMS = null;   // Map mã -> {sl, dvt, vt:Set}
function soWms(s) {
  if (typeof s === "number") return s;
  s = String(s ?? "").trim().replace(/\s/g, "");
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else s = s.replace(",", ".");
  return s === "" ? NaN : Number(s);
}
async function docFileWms(file) {
  await taiXLSX();
  const wb = XLSX.read(await file.arrayBuffer());
  const hang = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true });
  const chu = c => String(c ?? "").trim().toUpperCase();
  const d = hang.findIndex(h => h.some(c => /^MÃ( HÀNG| VẬT TƯ)?$/.test(chu(c))));
  if (d < 0) throw new Error("File cần có dòng tiêu đề gồm cột MÃ HÀNG");
  const tim = (...mau) => { for (const m of mau) { const i = hang[d].findIndex(c => m.test(chu(c))); if (i >= 0) return i; } return -1; };
  const cm = tim(/^MÃ( HÀNG| VẬT TƯ)?$/), cs = tim(/^SỐ LƯỢNG$/, /TỒN$|SỐ LƯỢNG/), cv = tim(/^VỊ TRÍ/), cu = tim(/^ĐƠN VỊ( TÍNH)?$/, /^ĐVT$/);
  if (cs < 0) throw new Error("File thiếu cột SỐ LƯỢNG");
  const w = new Map();
  for (const h of hang.slice(d + 1)) {
    const ma = chu(h[cm]), sl = soWms(h[cs]);
    if (!ma || Number.isNaN(sl)) continue;
    const x = w.get(ma) ?? w.set(ma, { sl: 0, dvt: chu(h[cu]), vt: new Set() }).get(ma);
    x.sl = tron(x.sl + sl);                 // nhiều lô cùng mã thì cộng lại
    if (cv >= 0 && h[cv]) x.vt.add(chu(h[cv]));
  }
  if (!w.size) throw new Error("Không đọc được dòng nào trong file");
  WMS = w; WMS.coViTri = cv >= 0; WMS.ten = file.name;
}
const LOAI_WMS = ["Thiếu so với WMS", "Dư so với WMS", "Sai vị trí kho", "Chưa có mã WMS"];
function dongWms() {
  return DL.vat_tu.map(v => {
    const x = WMS.get(v.ma_vt);
    let sl = x?.sl ?? 0, lech = "";
    if (x?.dvt && x.dvt !== v.dvt) {
      if (x.dvt === "KG" && v.dvt === "GRAM") sl *= 1000;
      else if (x.dvt === "GRAM" && v.dvt === "KG") sl /= 1000;
      else lech = `WMS tính ${x.dvt}`;
    }
    const tam = v.ma_vt.startsWith("TAM-");
    const vtWms = x ? [...x.vt].filter(t => t !== "STAGE") : [];
    const loai = [];
    if (tam) loai.push("Chưa có mã WMS");
    else {
      if (v.ton < sl) loai.push("Thiếu so với WMS");
      if (v.ton > sl) loai.push("Dư so với WMS");
      if (vtWms.length && !vtWms.includes(String(v.vi_tri_kho ?? "").toUpperCase())) loai.push("Sai vị trí kho");
    }
    return { v, loai, sl: tam ? null : sl, chenh: tam ? null : tron(v.ton - sl), vtWms: x ? [...x.vt].join("; ") : "", lech };
  }).filter(r => r.loai.length && (!CHIP.wms.size || r.loai.some(l => CHIP.wms.has(l))));
}
function veWms() {
  const boQua = WMS ? [...WMS.keys()].filter(m => !vatTu(m)).length : 0;
  const sua = (r, cot, gia, them = "") => oBang(`data-sua="${cot}" data-ma="${esc(r.v.ma_vt)}" aria-label="${cot} ${esc(r.v.ten)}" ${them}`, gia, cot === "ton" ? "so" : "");
  manHinh.innerHTML = `${dau("Đối chiếu WMS", WMS ? nutXuat("wms") : "")}
    <div class="thanh"><label class="phu">File tồn kho xuất từ WMS <input type="file" id="wms-file" accept=".xlsx,.xls,.csv"></label></div>
    ${WMS ? `<p class="phu">${esc(WMS.ten)}: ${so(WMS.size)} mã. Bỏ qua ${so(boQua)} mã chỉ có trên WMS.${WMS.coViTri ? "" : " File không có cột vị trí nên không so vị trí."}</p>
    <div class="thanh">${LOAI_WMS.map(k => chip("wms", k)).join("")}</div>
    <p class="phu">Chênh = Tồn thực tế − Tồn WMS. Sửa thẳng ở cột Tồn thực tế hoặc Vị trí kho nếu số trong app sai.</p>
    ${bang("wms", { tieuDe: "Đối chiếu tồn kho với WMS", dong: dongWms(), khoa: r => r.v.ma_vt, cot: [
      { k: "ten", ten: "Tên vật tư", v: r => r.v.ten },
      { k: "ma", ten: "Mã", v: r => r.v.ma_vt },
      { k: "loai", ten: "Loại chênh lệch", v: r => r.loai.join(", ") + (r.lech ? `, ${r.lech}` : "") },
      { k: "wms", ten: "Tồn WMS", so: true, v: r => r.sl ?? "" },
      { k: "ton", ten: "Tồn thực tế", so: true, v: r => r.v.ton, h: r => sua(r, "ton", soO(r.v.ton), 'inputmode="decimal"') },
      { k: "chenh", ten: "Chênh", so: true, v: r => r.chenh ?? "" },
      { k: "dvt", ten: "ĐVT", v: r => r.v.dvt },
      { k: "vtw", ten: "Vị trí WMS", v: r => r.vtWms },
      { k: "vtk", ten: "Vị trí kho", v: r => r.v.vi_tri_kho ?? "", h: r => sua(r, "vi_tri_kho", r.v.vi_tri_kho) },
      { k: "dung", ten: "Đã dùng trong tháng", so: true, v: r => r.v.dung_thang }] })}` : `<p class="phu">Chọn file để so với tồn trong app.</p>`}`;
}

// ---------- DASHBOARD ----------
let ky = "30";
const veTK = async () => { TK = await api("thong_ke", { tu: new Date(Date.now() - ky * 86400000).toLocaleDateString("sv-SE") }); ve(); };
const thanhNgang = (ten, ds, donVi = "") => {
  const m = Math.max(1, ...ds.map(x => x.so));
  return `<div class="the"><h3>${ten}</h3>${ds.map(x => `<div class="thanh-ngang" title="${esc(x.nhan)}: ${so(x.so)}${donVi}"><span>${esc(x.nhan)}</span><span><i style="width:${x.so / m * 100}%"></i></span><span class="r">${so(x.so)}${donVi}</span></div>`).join("") || `<p class="phu">Chưa có số liệu.</p>`}</div>`;
};
function veDashboard() {
  if (canTai(TK, veTK)) return;
  const tat = dongDon(), cho = tat.filter(d => !d.da_dong && d.thieu > 0), tre = tat.filter(quaHan);
  const kpi = (ten, gia, chan, den, loc = "") => `<button type="button" class="nn-kpi" data-act="kpi" data-k="${den}" data-loc="${loc}"><span class="nn-label">${ten}</span><span class="nn-kpi-value">${so(gia)}</span><span class="nn-kpi-foot">${chan}</span></button>`;
  const mt = Math.max(1, ...TK.thang.map(x => x.so));
  manHinh.innerHTML = `${dau("Dashboard", `<select class="o-tim" id="ky" aria-label="Khoảng thời gian">${[["30", "30 ngày qua"], ["90", "90 ngày qua"], ["365", "1 năm qua"]].map(([k, c]) => `<option value="${k}" ${k === ky ? "selected" : ""}>${c}</option>`).join("")}</select>`)}
    <div class="luoi">
      ${kpi("Dưới Min", DL.vat_tu.filter(duoiMin).length, "mã cần xem", "kho", "Dưới Min")}
      ${kpi("Hết hàng", DL.vat_tu.filter(v => v.ton <= 0).length, "mã tồn bằng 0", "kho", "Hết")}
      ${kpi("Đơn đang chờ", new Set(cho.map(d => d.don_id)).size, `${tre.length} dòng quá hạn`, "theodoi")}
      ${kpi("Đề xuất chờ duyệt", DL.de_xuat.filter(x => x.trang_thai === "cho_duyet").length, "dòng", "dexuat")}
      ${kpi("Lượt xuất kho", TK.luot, "trong khoảng đã chọn", "xuat")}
      ${kpi("Không dùng trên 90 ngày", TK.khong_dung, "mã còn tồn", "kho", "Còn tồn")}
    </div>
    <div class="hai-cot">
      ${thanhNgang("Vật tư dùng nhiều nhất (lượt xuất)", TK.vat_tu)}
      ${thanhNgang("Máy, khu vực dùng nhiều nhất (lượt)", TK.may)}
      ${thanhNgang("Người nhận nhiều nhất (lượt)", TK.nguoi)}
      ${thanhNgang("NCC giao đủ đúng hẹn", TK.ncc, "%")}
      <div class="the"><h3>Lượt xuất theo tháng</h3><div class="cot-dung">${TK.thang.map(x => `<div title="${x.nhan}: ${x.so} lượt"><span>${so(x.so)}</span><i style="height:${x.so / mt * 120}px"></i></div>`).join("")}</div>
        <div class="truc">${TK.thang.map(x => `<span>T${x.nhan.slice(0, 2)}</span>`).join("")}</div></div>
      <div class="the"><h3>Đơn quá hạn</h3>${tre.length ? `<div class="nn-table-wrap"><table class="nn-table"><thead><tr><th>Đơn</th><th>Vật tư</th><th>Còn thiếu</th><th>Ngày chờ</th></tr></thead><tbody>
        ${tre.slice(0, 10).map(d => `<tr><td>${d.don_id}</td><td>${esc(d.ten)}</td><td>${so(d.thieu)} ${esc(d.dvt)}</td><td>${d.cho}</td></tr>`).join("")}</tbody></table></div>` : `<p class="phu">Không có đơn quá hạn.</p>`}</div>
    </div>`;
}

// ---------- DANH MỤC ----------
const LOAI_DM = { vitri: "Vị trí lắp đặt", bo_phan: "Bộ phận", vi_tri_kho: "Vị trí kho", dvt: "Đơn vị tính", ncc: "Nhà cung cấp", nguoi: "Người dùng" };
const CAP = [["khu_vuc", "Khu vực"], ["day_chuyen", "Dây chuyền"], ["may", "Máy"], ["cum", "Cụm máy"]];
let dm = "vitri", locCap = {};
function veDanhMuc() {
  let than = "";
  if (dm === "vitri") {
    const dem = new Map();
    for (const v of DL.vat_tu) for (const id of v.vi_tri) dem.set(id, (dem.get(id) ?? 0) + 1);
    const chonCap = CAP.map(([k, c], i) => {
      const nguon = DL.vi_tri.filter(t => CAP.slice(0, i).every(([p]) => !locCap[p] || t[p] === locCap[p]));
      return `<select class="o-tim" data-cap="${k}" aria-label="${c}"><option value="">${c}: tất cả</option>${[...new Set(nguon.map(t => t[k]).filter(Boolean))].map(x => `<option value="${esc(x)}" ${locCap[k] === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
    }).join("");
    than = `<div class="thanh">${nut("sua-vitri", "Thêm dòng", "primary")}<label class="phu">Nhập từ Excel (4 cột) <input type="file" id="vt-file" accept=".xlsx,.xls"></label>${nutXuat("vitri")}</div>
      <div class="thanh">${chonCap}</div>
      ${bang("vitri", { tieuDe: "Danh sách vị trí lắp đặt", dong: DL.vi_tri.filter(t => CAP.every(([k]) => !locCap[k] || t[k] === locCap[k])), khoa: t => t.id, cot: [
        ...CAP.map(([k, c]) => ({ k, ten: c, v: t => t[k] })),
        { k: "sl", ten: "Số vật tư", so: true, v: t => dem.get(t.id) ?? 0 },
        { k: "lam", ten: "", h: t => nutNho("sua-vitri", "Sửa", `data-id="${t.id}"`) + nutNho("xoa", "Xóa", `data-viec="xoa_vi_tri" data-khoa="id" data-ma="${t.id}"`) }] })}`;
  } else if (dm === "ncc") {
    than = `<div class="thanh">${nut("sua-ncc", "Thêm nhà cung cấp", "primary")}${nutXuat("ncc")}</div>
      ${bang("ncc", { tieuDe: "Danh sách nhà cung cấp", dong: DL.ncc, khoa: n => n.ma_ncc, cot: [
        { k: "ten", ten: "Tên", v: n => n.ten }, { k: "ma", ten: "Mã", v: n => n.ma_ncc }, { k: "loai", ten: "Loại", v: n => n.loai }, { k: "zalo", ten: "Zalo", v: n => n.zalo ?? "" },
        { k: "lam", ten: "", h: n => nutNho("sua-ncc", "Sửa", `data-ma="${esc(n.ma_ncc)}"`) }] })}`;
  } else if (dm === "nguoi") {
    than = `<div class="thanh">${nut("sua-nguoi", "Thêm người dùng", "primary")}${nutXuat("nguoi")}</div>
      ${bang("nguoi", { tieuDe: "Danh sách người dùng", dong: DL.nguoi, khoa: n => n.ma_nv, cot: [
        { k: "ten", ten: "Họ tên", v: n => n.ho_ten }, { k: "ma", ten: "Mã NV", v: n => n.ma_nv }, { k: "bp", ten: "Bộ phận", v: n => n.bo_phan ?? "" },
        { k: "vt", ten: "Vai trò", v: n => n.vai_tro === "admin" ? "Admin" : "Người dùng" },
        { k: "lam", ten: "", h: n => nutNho("sua-nguoi", "Sửa", `data-ma="${esc(n.ma_nv)}"`) }] })}`;
  } else {
    than = `<form class="thanh" data-form="dm" data-k="${dm}"><input class="o-tim" name="ten" required placeholder="Mục mới" aria-label="Mục mới"><button class="nn-btn nn-btn-primary nn-btn-md">Thêm</button>${nutXuat("dm_" + dm)}</form>
      ${bang("dm_" + dm, { tieuDe: LOAI_DM[dm], dong: dsDM(dm).map(t => ({ t })), khoa: x => x.t, cot: [
        { k: "ten", ten: LOAI_DM[dm], v: x => x.t },
        { k: "lam", ten: "", h: x => nutNho("sua-dm", "Sửa", `data-ma="${esc(x.t)}"`) + nutNho("xoa-dm", "Xóa", `data-ma="${esc(x.t)}"`) }] })}`;
  }
  manHinh.innerHTML = `${dau("Danh mục")}<div class="thanh">${Object.entries(LOAI_DM).map(([k, c]) => nut("tab-dm", c, k === dm ? "primary" : "secondary", `data-k="${k}"`, "sm")).join("")}</div>${than}`;
}
function suaViTri(id) {
  const t = DL.vi_tri.find(x => x.id === id) ?? { ...locCap };
  moHop(id ? "Sửa vị trí lắp đặt" : "Thêm vị trí lắp đặt", `<form data-form="vitri" data-id="${id || ""}">
    ${CAP.map(([k, c]) => o(k, c, { gia: t[k] ?? "", thuoc: `list="ds-${k}" ${k === "khu_vuc" ? "required" : ""}` }) + `<datalist id="ds-${k}">${[...new Set(DL.vi_tri.map(x => x[k]).filter(Boolean))].map(x => `<option value="${esc(x)}"></option>`).join("")}</datalist>`).join("")}
    <p class="phu">Cấp nhỏ hơn để trống nếu không có.</p><button class="nn-btn nn-btn-primary nn-btn-lg">Lưu</button></form>`);
}
async function nhapViTri(file) {
  await taiXLSX();
  const wb = XLSX.read(await file.arrayBuffer());
  const hang = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false });
  const d = hang.findIndex(h => h.some(c => /khu vực/i.test(c)));
  if (d < 0) throw new Error("File cần dòng tiêu đề: Khu vực, Dây chuyền, Máy, Cụm máy");
  const dong = [];
  for (const h of hang.slice(d + 1)) {
    const [kv, dc, may, cum] = [0, 1, 2, 3].map(i => String(h[i] ?? "").trim());
    if (!kv) continue;
    dong.push({ khu_vuc: kv, day_chuyen: may ? dc : "", may, cum: "" });
    for (const c of cum.split(",").map(x => x.trim()).filter(Boolean)) dong.push({ khu_vuc: kv, day_chuyen: dc, may, cum: c });
  }
  if (!confirm(`Thêm ${dong.length} vị trí (dòng đã có thì bỏ qua)?`)) return;
  await lam("luu_vi_tri", { dong }, "Đã nhập vị trí");
}
function suaDanhMuc(cu) {
  moHop(`Sửa: ${LOAI_DM[dm]}`, `<form data-form="dm" data-k="${dm}" data-ma="${esc(cu)}">
    ${o("ten", "Tên mới", { gia: cu, thuoc: "required", goiY: "Nơi đang dùng tên cũ sẽ đổi theo" })}
    <button class="nn-btn nn-btn-primary nn-btn-lg">Lưu</button></form>`);
}
function suaNcc(ma) {
  const n = DL.ncc.find(x => x.ma_ncc === ma) ?? {};
  moHop(ma ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp", `<form data-form="ncc" data-ma="${esc(ma ?? "")}">
    ${ma ? `<p class="phu nn-mono">${esc(ma)}</p>` : o("ma_ncc", "Mã NCC", { thuoc: "required" })}
    ${o("ten", "Tên NCC", { gia: n.ten, thuoc: "required" })}
    ${chonO("loai", "Loại", [["Công nợ", "Công nợ"], ["Ngoài", "Ngoài"]], /ngoài/i.test(n.loai) ? "Ngoài" : "Công nợ")}
    ${o("zalo", "Số Zalo", { gia: n.zalo ?? "", thuoc: 'inputmode="tel"' })}
    <div class="thanh"><button class="nn-btn nn-btn-primary nn-btn-lg">Lưu</button>
    ${ma ? nut("xoa", "Xóa nhà cung cấp", "danger", `data-viec="xoa_ncc" data-khoa="ma_ncc" data-ma="${esc(ma)}"`, "lg") : ""}</div></form>`);
}
function suaNguoi(ma) {
  const n = DL.nguoi.find(x => x.ma_nv === ma) ?? {};
  moHop(ma ? "Sửa người dùng" : "Thêm người dùng", `<form data-form="nguoi" data-ma="${esc(ma ?? "")}">
    ${ma ? `<p class="phu nn-mono">${esc(ma)}</p>` : o("ma_nv", "Mã nhân viên", { thuoc: 'required autocapitalize="characters"' })}
    ${o("ho_ten", "Họ tên", { gia: n.ho_ten, thuoc: "required" })}
    ${chonDM("bo_phan", "Bộ phận", "bo_phan", n.bo_phan)}
    ${chonO("vai_tro", "Vai trò", [["user", "Người dùng"], ["admin", "Admin (quản lý kho)"]], n.vai_tro ?? "user")}
    ${o("pin", ma ? "Cấp PIN mới (để trống nếu giữ nguyên)" : "PIN cấp lần đầu (6 số)", { thuoc: `inputmode="numeric" maxlength="6" autocomplete="off" ${ma ? "" : "required"}`, goiY: "Người dùng phải đổi PIN khi đăng nhập" })}
    <div class="thanh"><button class="nn-btn nn-btn-primary nn-btn-lg">Lưu</button>
    ${ma && ma !== DL.toi.ma_nv ? nut("xoa", "Xóa người dùng", "danger", `data-viec="xoa_nguoi" data-khoa="ma_nv" data-ma="${esc(ma)}"`, "lg") : ""}</div></form>`);
}

// ---------- HỆ THỐNG ----------
const veHT = async () => { HT = await api("he_thong"); ve(); };
const MB = b => (b / 1048576).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
function veHeThong() {
  if (canTai(HT, veHT)) return;
  const kpi = (ten, gia, chan) => `<div class="nn-kpi"><span class="nn-label">${ten}</span><div class="nn-kpi-value">${gia}</div><div class="nn-kpi-foot">${chan}</div></div>`;
  manHinh.innerHTML = `${dau("Hệ thống")}<div class="luoi">
    ${kpi("Dung lượng dữ liệu", MB(HT.dung_luong), "MB / 500 MB (gói miễn phí)")}
    ${kpi("Trong đó hình ảnh", MB(HT.hinh), `MB · ${so(HT.so_hinh)} hình`)}
    ${kpi("Phiên bản app", PHIEN_BAN.split(" ")[0], PHIEN_BAN.replace(/^\S+ /, ""))}
    ${kpi("Người dùng", so(HT.nguoi), "đang hoạt động")}
    ${kpi("Vật tư", so(HT.vat_tu), "mã")}
    ${kpi("Giao dịch kho", so(HT.giao_dich), "dòng lịch sử")}</div>
    <div class="thanh">${nut("sao-luu", "Tải bản sao lưu (Excel)", "primary")}</div>
    <p class="phu">Gói miễn phí không tự sao lưu cho bạn tải về. Nên tải mỗi tuần một lần.</p>`;
}
async function saoLuu() {
  const ls = await api("lich_su", {});
  const sheet = (ten, ds, cot) => ({ ten, cot, dong: ds.map(x => cot.map(c => Array.isArray(x[c]) ? x[c].join(",") : x[c] ?? "")) });
  await ghiExcel("sao_luu_kho_bao_tri", [
    sheet("Vat tu", DL.vat_tu.map(v => ({ ...v, vi_tri_lap_dat: chuViTri(v) })), ["ma_vt", "ten", "quy_cach", "dvt", "vi_tri_kho", "ton", "ton_min", "ton_max", "ma_ncc", "vi_tri_lap_dat"]),
    sheet("Don hang", dongDon(), ["don_id", "ten_ncc", "ngay_dat", "ngay_hen", "ma_vt", "ten", "dvt", "sl_dat", "sl_nhan", "sl_tra"]),
    sheet("De xuat", DL.de_xuat, ["id", "ten", "dvt", "quy_cach", "so_luong", "ho_ten", "trang_thai", "luc"]),
    sheet("Lich su 1000 dong moi nhat", ls, ["luc", "loai", "ma_vt", "ten", "so_luong", "dvt", "ho_ten", "nguoi_nhan", "may", "ghi_chu"])]);
}
function moHop(tieuDe, than) {
  hop.innerHTML = `<div class="hop-than"><div class="hai-dau"><h2>${esc(tieuDe)}</h2>${nut("dong", "Đóng", "ghost")}</div>${than}</div>`;
  if (!hop.open) hop.showModal();
  hop.scrollTop = 0;
}

// ---------- sự kiện ----------
// Việc chỉ đọc: không khóa các nút khác.
const chay2 = f => f().catch(e => bao(e.message, true));
let dangGui = false;
async function chay(f) {
  if (dangGui) return;          // chặn bấm 2 lần
  dangGui = true;
  try { await f(); } catch (e) { bao(e.message, true); } finally { dangGui = false; }
}
const KHONG_GOI = ["trang", "cot", "xemthem", "xemhet", "dong", "nutmenu", "tab-dm", "kpi"];
document.addEventListener("click", e => {
  const xep = e.target.closest("[data-xep]");
  if (xep) {
    const t = BANG[xep.closest("[data-bang]").dataset.bang], k = xep.dataset.xep;
    t.xep = [k, t.xep?.[0] === k ? -t.xep[1] : 1];
    return ve();
  }
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const { act, k, ma } = b.dataset, id = Number(b.dataset.id), bid = b.dataset.id;
  const viec = {
    nutmenu: () => menu.classList.toggle("mo"),
    trang: () => { trang = k; history.replaceState(null, "", "#" + k); menu.classList.remove("mo"); ve(); },
    kpi: () => { trang = k; if (k === "kho") { CHIP.kho = new Set([b.dataset.loc]); timKho = ""; } ve(); },
    cot: () => { BANG[bid].moCot = !BANG[bid].moCot; ve(); },
    xemthem: () => { BANG[bid].hien += 100; veThan(bid); },
    xemhet: () => { BANG[bid].hien = Infinity; veThan(bid); },
    xuat: () => xuatBang(bid, k),
    dong: () => hop.close(),
    vattu: () => moVatTu(ma),
    "sua-vt": () => suaVatTu(ma),
    ganvt: () => moGanViTri([ma]),
    "gan-nhieu": () => moGanViTri(dongChon("kho").map(v => v.ma_vt)),
    "luu-gan": () => lam("gan_vi_tri", { ma_vts: gan.mas, ids: [...gan.chon], them: gan.mas.length > 1 }, "Đã lưu vị trí"),
    "xoa-nhieu": async () => {
      const ds = dongChon("kho");
      if (!ds.length) throw new Error("Tích chọn vật tư ở đầu dòng trước");
      if (!confirm(`Xóa ${ds.length} vật tư? Mã đã có lịch sử sẽ được ẩn, không mất số liệu.`)) return;
      for (const v of ds) await api("xoa_vat_tu", { ma_vt: v.ma_vt });
      BANG.kho.chon.clear(); await tai(); bao("Đã xóa");
    },
    "xuat-mot": () => themVaoPhieuXuat(ma),
    "px-them": () => { PX.dong.push(dongPX()); ve(); },
    "px-xoa": () => { PX.dong.splice(id, 1); if (!PX.dong.length) PX.dong.push(dongPX()); ve(); },
    tra: () => moTra(id),
    lichsu: () => moLichSu(ma),
    "pdx-them": () => { PDX.push(dongDX()); ve(); },
    "pdx-xoa": () => { PDX.splice(id, 1); if (!PDX.length) PDX.push(dongDX()); ve(); },
    "mo-duyet": () => moDuyet(id),
    duyet: () => confirm("Từ chối đề xuất này?") && lam("duyet", { id, trang_thai: k }, "Đã từ chối"),
    "dat-hang": datHang,
    "them-cd": moThemCanDat,
    "bo-cd": async () => { for (const c of DL.can_dat.filter(c => c.ma_vt === ma)) await api("xoa_can_dat", { id: c.id }); delete DH[ma]; await tai(); bao("Đã bỏ"); },
    "luu-kiem": luuKiem,
    "chuyen-ve": async () => {
      const ids = dongChon("theodoi").filter(d => !d.da_dong && d.thieu > 0).map(d => d.id);
      if (!ids.length) throw new Error("Tích chọn dòng còn thiếu trước");
      if (!confirm(`Chuyển phần còn thiếu của ${ids.length} dòng về Đơn hàng cần đặt?`)) return;
      BANG.theodoi.chon.clear();
      await lam("chuyen_ve", { ids }, "Đã chuyển về Đơn hàng");
    },
    zalo: () => chep(tinZalo(DL.don.find(x => x.id === id))),
    xoa: () => confirm("Xóa mục này?") && lam(b.dataset.viec, { [b.dataset.khoa]: ma }, "Đã xóa"),
    "tab-dm": () => { dm = k; ve(); },
    "sua-vitri": () => suaViTri(id),
    "sua-dm": () => suaDanhMuc(ma),
    "xoa-dm": () => confirm(`Xóa "${ma}"?`) && lam("xoa_dm", { loai: dm, ten: ma }, "Đã xóa"),
    "sua-ncc": () => suaNcc(ma),
    "sua-nguoi": () => suaNguoi(ma),
    "sao-luu": saoLuu,
    doipin: () => { menu.classList.remove("mo"); moHop("Đổi PIN", `<form data-form="doipin">${oDoiPin()}<button class="nn-btn nn-btn-primary nn-btn-lg">Đổi PIN</button></form>`); },
    dangxuat: async () => { await api("dang_xuat"); thoat(); }
  }[act];
  if (!viec) return;
  if (KHONG_GOI.includes(act)) viec(); else chay(async () => viec());
});
document.addEventListener("input", e => {
  const t = e.target, d = t.dataset, i = Number(d.i);
  if (d.loc !== undefined) { const id = t.closest("[data-bang]").dataset.bang; BANG[id].loc[d.loc] = t.value; BANG[id].hien = 100; veThan(id); }
  if (t.id === "tim-kho") { timKho = t.value; BANG.kho.def.dong = locKho(); BANG.kho.hien = 100; veThan("kho"); }
  if (t.id === "tim-vt") { gan.tim = t.value; veGan(); }
  if (d.px === "nguoi_nhan") PX.nguoi_nhan = t.value; else if (d.px) PX.dong[i][d.px] = t.value;
  if (d.pdx) PDX[i][d.pdx] = t.value;
  if (d.dh) {
    (DH[d.ma] ??= {})[d.dh] = t.value;
    const r = BANG.don.def.dong.find(x => x.ma_vt === d.ma && !x.don);
    if (r) r[d.dh] = t.value;
  }
  if (d.td) (TD[d.id] ??= {})[d.td] = d.td === "du" ? t.checked : t.value;
});
// Sửa ngay trên ô của bảng: lưu xong tải lại, không cướp ô người dùng đang gõ sang.
async function suaO(t) {
  const d = t.dataset;
  let gia = t.value.trim();
  if (["ton", "ton_min", "ton_max"].includes(d.sua)) {
    const n = docSo(gia);
    if (Number.isNaN(n)) { bao("Ô này phải là số", true); return ve(); }
    gia = n === null ? "" : String(n);
  }
  try { await api("sua_o", { ma_vt: d.ma, cot: d.sua, gia }); bao("Đã lưu"); }
  finally {
    await nap();
    const dang = document.activeElement, khoa = dang?.dataset?.sua ? [dang.dataset.sua, dang.dataset.ma, dang.value] : null;
    ve();
    if (khoa) {
      const oMoi = manHinh.querySelector(`[data-sua="${khoa[0]}"][data-ma="${CSS.escape(khoa[1])}"]`);
      if (oMoi) { oMoi.value = khoa[2]; oMoi.focus({ preventScroll: true }); }
    }
  }
}
document.addEventListener("change", e => {
  const t = e.target, d = t.dataset, i = Number(d.i);
  if (d.chip) { t.checked ? CHIP[d.chip].add(t.value) : CHIP[d.chip].delete(t.value); ve(); }
  if (d.an) {
    const id = t.closest("[data-bang]").dataset.bang, b = BANG[id];
    t.checked ? b.an.delete(d.an) : b.an.add(d.an);
    localStorage.setItem("kho_an_" + id, JSON.stringify([...b.an])); ve();
  }
  if (d.chon !== undefined || d.chonHet !== undefined) {
    const id = t.closest("[data-bang]").dataset.bang, b = BANG[id];
    const khoa = d.chon !== undefined ? [d.chon] : locBang(id).map(x => String(b.def.khoa(x)));
    for (const k of khoa) t.checked ? b.chon.add(k) : b.chon.delete(k);
    veThan(id);
  }
  if (d.gan) t.checked ? gan.chon.add(Number(d.gan)) : gan.chon.delete(Number(d.gan));
  if (d.cap) { locCap[d.cap] = t.value; CAP.slice(CAP.findIndex(c => c[0] === d.cap) + 1).forEach(([k]) => delete locCap[k]); ve(); }
  if (t.id === "ky") { ky = t.value; TK = null; ve(); }
  // chọn vật tư ở phiếu xuất, phiếu đề xuất: tự điền mã, đơn vị, quy cách
  if (d.px === "ten") {
    const ma = maTuChuoi(t.value), v = ma && vatTu(ma);
    Object.assign(PX.dong[i], { ma, ten: v ? v.ten : t.value, may: v && viTriCua(v).length === 1 ? nhanVT(viTriCua(v)[0]) : PX.dong[i].may });
    ve();
  }
  if (d.pdx === "ten") {
    const ma = maTuChuoi(t.value), v = ma && vatTu(ma);
    if (v) Object.assign(PDX[i], { ma, ten: v.ten, dvt: v.dvt, quy_cach: v.quy_cach ?? "" });
    else Object.assign(PDX[i], PDX[i].ma ? { dvt: "", quy_cach: "" } : {}, { ma: null, ten: t.value });
    ve();
  }
  if (d.sua) chay2(() => suaO(t));
  if (t.id === "wms-file" && t.files[0]) chay(async () => { await docFileWms(t.files[0]); ve(); });
  if (t.id === "vt-file" && t.files[0]) chay(() => nhapViTri(t.files[0]));
});
// Enter ở ô trong phiếu không tự gửi cả phiếu; ở ô sửa nhanh thì lưu ô đó.
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
  const d = e.target.dataset;
  if (d.px || d.pdx) e.preventDefault();
  if (d.sua) e.target.blur();
});
document.addEventListener("submit", e => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f)), loai = f.dataset.form, ma = f.dataset.ma, id = Number(f.dataset.id);
  chay(async () => {
    if (d.anh instanceof File && d.anh.size) d.hinh = await nenAnh(d.anh);   // ảnh được thu nhỏ rồi gửi kèm
    delete d.anh;
    if (loai === "dangnhap") {
      const kq = await goi("app_dang_nhap", { p_ma: d.ma, p_pin: d.pin });
      if (kq.loi) throw new Error(kq.loi);
      token = kq.token; localStorage.setItem("kho_token", token); trang = "";
      await tai();
    } else if (loai === "doipin") {
      if (d.pin_moi !== d.pin_lai) throw new Error("Hai lần nhập PIN mới không giống nhau");
      await lam("doi_pin", d, "Đã đổi PIN");
    } else if (loai === "phieuxuat") {
      const dong = PX.dong.filter(x => x.ten || x.sl).map(x => {
        if (!x.ma) throw new Error(`Chọn "${x.ten}" trong danh sách gợi ý`);
        const v = vatTu(x.ma);
        let n = docSo(x.sl);
        if (!(n > 0)) throw new Error(`${v.ten}: nhập số lượng`);
        if (dungCon(v)) n = tron(n * v.gam_moi_con);
        return { ma_vt: x.ma, so_luong: n, may: x.may, ghi_chu: x.ghi_chu };
      });
      await api("xuat_kho", { nguoi_nhan: PX.nguoi_nhan, dong });
      PX = { nguoi_nhan: "", dong: [dongPX()] };
      await tai(); bao(`Đã xuất ${dong.length} vật tư`);
    } else if (loai === "tra") {
      await lam("tra_phieu", { id, so_luong: docSo(d.so_luong) }, "Đã trả vào kho");
    } else if (loai === "phieudx") {
      const dong = PDX.filter(x => x.ten || x.sl).map(x => {
        const n = docSo(x.sl);
        if (!x.ten.trim() || !(n > 0)) throw new Error("Mỗi dòng cần tên vật tư và số lượng");
        return { ma_vt: x.ma ?? "", mo_ta: x.ma ? "" : x.ten, dvt: x.dvt, quy_cach: x.quy_cach, so_luong: n };
      });
      await api("de_xuat_nhieu", { dong });
      PDX = [dongDX()];
      await tai(); bao(`Đã gửi ${dong.length} dòng đề xuất`);
    } else if (loai === "duyet") {
      const n = docSo(d.so_luong);
      if (!(n > 0)) throw new Error("Số lượng phải lớn hơn 0");
      let mv = ma;
      if (!mv && d.co_san?.trim()) {
        mv = maTuChuoi(d.co_san);
        if (!mv) throw new Error("Chọn vật tư trong danh sách gợi ý, hoặc để trống nếu là hàng mới");
      }
      await lam("duyet", { ...d, id, trang_thai: "duyet", ma_vt: mv ?? "", so_luong: n, cap_nhat_dm: !!d.cap_nhat_dm }, "Đã duyệt, chuyển sang Đơn hàng");
    } else if (loai === "themcd") {
      const mv = maTuChuoi(d.vt);
      if (!mv) throw new Error("Chọn vật tư trong danh sách gợi ý");
      await lam("them_can_dat", { ma_vt: mv, so_luong: docSo(d.so_luong) }, "Đã thêm vào danh sách cần đặt");
    } else if (loai === "vattu") {
      const x = { ...d, moi: !ma, ma_vt: ma || (d.ma_vt ?? "").trim().toUpperCase(), xoa_hinh: !!d.xoa_hinh };
      for (const k of ["ton_min", "ton_max", "gam_moi_con"]) {
        x[k] = docSo(d[k]);
        if (Number.isNaN(x[k])) throw new Error("Min, Max, gram mỗi con phải là số");
      }
      await lam("luu_vat_tu", x, "Đã lưu vật tư");
    } else if (loai === "vitri") {
      await lam("luu_vi_tri", { dong: [{ ...d, id: id || null }] }, "Đã lưu vị trí");
    } else if (loai === "dm") {
      await lam("luu_dm", { loai: f.dataset.k, ten_cu: ma ?? "", ten: d.ten }, "Đã lưu");
    } else if (loai === "ncc") {
      await lam("luu_ncc", { ...d, moi: !ma, ma_ncc: ma || d.ma_ncc }, "Đã lưu nhà cung cấp");
    } else if (loai === "nguoi") {
      await lam("luu_nguoi", { ...d, moi: !ma, ma_nv: ma || d.ma_nv }, "Đã lưu người dùng");
    }
  });
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
ve();
if (token) chay(tai);
