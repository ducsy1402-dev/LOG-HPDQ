// Lấy file Excel từ OneDrive / SharePoint của 365 bằng Microsoft Graph, quyền ỨNG DỤNG (không cần ai đăng nhập): đăng ký một ứng dụng trong Microsoft Entra ID,
// cấp quyền Files.Read.All (Application) và được quản trị 365 đồng ý (xem docs/DONG_BO_365.md). Chỉ ĐỌC file, không ghi gì lên 365.
const GRAPH = "https://graph.microsoft.com/v1.0";

export async function layToken({ tenant, clientId, clientSecret }, fetchFn = fetch) {
  const r = await fetchFn(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`Không lấy được quyền truy cập 365 (${r.status}): ${j.error_description || j.error || "lỗi không rõ"}`.split("\r\n")[0]);
  return j.access_token;
}

// Mã hóa liên kết chia sẻ theo quy định của Graph: "u!" + base64 URL an toàn, bỏ dấu =
export const maHoaLienKet = (url) => "u!" + Buffer.from(String(url).trim()).toString("base64").replace(/=+$/, "").replace(/\//g, "_").replace(/\+/g, "-");

// Cách chỉ tới file (chọn MỘT): lienKet (liên kết chia sẻ của file) · driveId + duongDan (thư viện SharePoint) · nguoiDung + duongDan (OneDrive của một tài khoản, VD tai-khoan-chung@congty.com)
function diaChiFile({ lienKet, driveId, nguoiDung, duongDan }) {
  const dd = String(duongDan || "").replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
  if (lienKet) return `${GRAPH}/shares/${maHoaLienKet(lienKet)}/driveItem`;
  if (driveId && dd) return `${GRAPH}/drives/${encodeURIComponent(driveId)}/root:/${dd}`;
  if (nguoiDung && dd) return `${GRAPH}/users/${encodeURIComponent(nguoiDung)}/drive/root:/${dd}`;
  throw new Error("Chưa khai báo nơi để file: cần M365_LIEN_KET, hoặc M365_DRIVE_ID + M365_DUONG_DAN, hoặc M365_NGUOI_DUNG + M365_DUONG_DAN");
}
const loiGraph = async (r, viec) => { const j = await r.json().catch(() => ({})); return new Error(`${viec} lỗi ${r.status}: ${j?.error?.message || j?.error?.code || "không rõ"}${r.status === 403 ? " (kiểm tra quyền Files.Read.All đã được quản trị 365 đồng ý chưa)" : r.status === 404 ? " (sai đường dẫn / liên kết, hoặc ứng dụng chưa có quyền với file)" : ""}`); };

// Thông tin file (không tải nội dung): { id, driveId, ten, eTag, cTag, suaLuc }
export async function thongTinFile(token, cach, fetchFn = fetch) {
  const r = await fetchFn(diaChiFile(cach), { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw await loiGraph(r, "Đọc thông tin file");
  const j = await r.json();
  if (j.folder) throw new Error("Đường dẫn trỏ tới một thư mục, cần trỏ tới file Excel (.xlsx)");
  return { id: j.id, driveId: j.parentReference?.driveId, ten: j.name, eTag: j.eTag, cTag: j.cTag, suaLuc: j.lastModifiedDateTime, suaBoi: j.lastModifiedBy?.user?.displayName || "" };
}
export async function taiFile(token, info, fetchFn = fetch) {
  const r = await fetchFn(`${GRAPH}/drives/${encodeURIComponent(info.driveId)}/items/${encodeURIComponent(info.id)}/content`, { headers: { Authorization: `Bearer ${token}` }, redirect: "follow" });
  if (!r.ok) throw await loiGraph(r, "Tải file");
  return Buffer.from(await r.arrayBuffer());
}
