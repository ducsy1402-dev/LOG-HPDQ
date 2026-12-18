// Tải file Excel qua LIÊN KẾT CHIA SẺ CÔNG KHAI ("Bất kỳ ai có liên kết đều xem được") của OneDrive / SharePoint.
// Cách này KHÔNG cần đăng ký ứng dụng, không cần quản trị 365, không cần đăng nhập Microsoft. Chỉ ĐỌC file.
// Lưu ý: ai có liên kết đều xem được file; liên kết nằm ở GitHub Secrets (M365_LIEN_KET_CONG_KHAI), đừng dán ra nơi công khai.
import { createHash } from "node:crypto";

const TOI_DA_CHUYEN_HUONG = 10;

// Thêm download=1 để Microsoft trả thẳng file thay vì trang xem trước
export function diaChiTai(lienKet) {
  let u;
  try { u = new URL(String(lienKet).trim()); } catch { throw new Error("Liên kết chia sẻ không đúng dạng (phải bắt đầu bằng https://)"); }
  if (u.protocol !== "https:") throw new Error("Liên kết chia sẻ phải bắt đầu bằng https://");
  if (!u.searchParams.has("download")) u.searchParams.set("download", "1");
  return u.toString();
}

// Tên file từ tiêu đề Content-Disposition (hỗ trợ filename*=UTF-8''… và filename="…")
export function tenFileTuTieuDe(cd) {
  if (!cd) return "";
  const m1 = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/i.exec(cd);
  if (m1) { try { return decodeURIComponent(m1[1].trim()); } catch { /* bỏ qua */ } }
  const m2 = /filename\s*=\s*"?([^";]+)"?/i.exec(cd);
  if (!m2) return "";
  try { return decodeURIComponent(m2[1].trim()); } catch { return m2[1].trim(); }
}

const layCookie = (headers) => {
  const ds = typeof headers.getSetCookie === "function" ? headers.getSetCookie() : (headers.get("set-cookie") ? [headers.get("set-cookie")] : []);
  return ds.map((s) => String(s).split(";")[0]).filter(Boolean);
};

// Trả về { buf, ten, eTag, suaLuc, suaBoi }. eTag = dấu vân tay nội dung (sha256), khác nhau khi file đổi.
export async function taiCongKhai(lienKet, fetchFn = fetch) {
  let url = diaChiTai(lienKet);
  const cookie = new Map();
  for (let i = 0; i <= TOI_DA_CHUYEN_HUONG; i++) {
    const r = await fetchFn(url, { redirect: "manual", headers: { "User-Agent": "Mozilla/5.0 (dong-bo-tau)", ...(cookie.size ? { Cookie: [...cookie].map(([k, v]) => `${k}=${v}`).join("; ") } : {}) } }).catch((e) => { throw new Error(`Không kết nối được tới liên kết (${e?.cause?.code || e?.message || "lỗi mạng"}): kiểm tra liên kết có đúng và đầy đủ không`); });
    for (const c of layCookie(r.headers)) { const j = c.indexOf("="); if (j > 0) cookie.set(c.slice(0, j), c.slice(j + 1)); }
    if (r.status >= 300 && r.status < 400) {
      const vi = r.headers.get("location");
      if (!vi) throw new Error(`Liên kết chuyển hướng (${r.status}) nhưng không có địa chỉ đích`);
      url = new URL(vi, url).toString();
      if (!url.startsWith("https://")) throw new Error("Liên kết chuyển hướng sang địa chỉ không an toàn");
      continue;
    }
    if (r.status === 401 || r.status === 403) throw new Error(`Liên kết không cho tải (${r.status}): kiểm tra file đã chia sẻ ở chế độ "Bất kỳ ai có liên kết" chưa, hoặc liên kết đã bị thu hồi / hết hạn`);
    if (r.status === 404) throw new Error("Không thấy file (404): liên kết sai, file đã bị xóa hoặc đổi tên thư mục");
    if (!r.ok) throw new Error(`Tải file lỗi ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    // File .xlsx là gói zip: bắt đầu bằng "PK". Nếu nhận trang HTML nghĩa là liên kết chưa công khai (bị chuyển sang trang đăng nhập) hoặc sai.
    if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
      const loai = r.headers.get("content-type") || "";
      throw new Error(/html/i.test(loai) || buf.slice(0, 20).toString("utf8").trim().startsWith("<") ? "Liên kết trả về trang web chứ không phải file Excel: có thể liên kết chưa ở chế độ \"Bất kỳ ai có liên kết\" (đang đòi đăng nhập), hoặc đã hết hạn" : "Nội dung tải về không phải file Excel (.xlsx)");
    }
    const lm = r.headers.get("last-modified");
    return { buf, ten: tenFileTuTieuDe(r.headers.get("content-disposition")) || "timeline-tau.xlsx", eTag: "sha256:" + createHash("sha256").update(buf).digest("hex").slice(0, 32), suaLuc: lm ? new Date(lm).toISOString() : null, suaBoi: "" };
  }
  throw new Error("Liên kết chuyển hướng quá nhiều lần");
}
