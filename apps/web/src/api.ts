// Client API cho web — MẶT ĐỊNH (facade).
//
// Thực thi nằm trong 3 tệp con (tách ở si-ui-5 để mọi tệp ≤ 250 dòng):
//   • api/core.ts   — baseURL, token/Auth, kiểu dữ liệu, http(), HttpError, privacyApi
//   • api/assets.ts — nhóm endpoint tài sản / giao dịch / giá (export `api`)
//   • api/gri.ts    — GRI hiện tại (GriCurrent, fetchGriCurrent)
//
// Tệp này chỉ re-export để các import cũ (`from "./api.js"`) không phải sửa.
//
// Mặc định RỖNG = gọi cùng origin (/api/...) — Vite dev/preview proxy sang backend 127.0.0.1:3001, trình duyệt
// không bao giờ gọi thẳng backend (chạy được qua tunnel/tên miền). Chỉ đặt VITE_API_BASE_URL khi cần trỏ origin khác.

export * from "./api/core.js";
export * from "./api/assets.js";
export * from "./api/gri.js";
