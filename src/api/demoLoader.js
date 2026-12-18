// Bản demo (dữ liệu mẫu) chỉ nạp khi mở ?demo: web thật không phải tải mã và dữ liệu mẫu (giảm gói tải đầu).
let tao = null;
export async function napDemo() { if (!tao) tao = (await import("./demoApi")).makeDemoApi; }
export const makeDemoApi = () => tao();
