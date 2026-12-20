// ESLint (anh Sỹ duyệt kiến trúc Backend độc lập nhà cung cấp, 20/12/2026, Giai đoạn 0).
// Mục đích: bắt lỗi thật (biến không tồn tại), dọn code thừa, và GIỮ RANH GIỚI: chỉ lớp adapter mới được dùng Supabase.
// CI (.github/workflows/ci.yml) chạy `npm run lint`; lỗi (error) thì CI đỏ, cảnh báo (warn) thì chỉ hiện để dọn dần.
import react from "eslint-plugin-react";
import globals from "globals";

// Mã có các dòng "eslint-disable react-hooks/exhaustive-deps": khai báo luật rỗng để không báo "không tìm thấy luật" (chưa cài plugin react-hooks).
const reactHooksRong = { rules: { "exhaustive-deps": { meta: { schema: [] }, create: () => ({}) }, "rules-of-hooks": { meta: { schema: [] }, create: () => ({}) } } };

// Nơi DUY NHẤT hiện được import supabase-js. Giai đoạn 1 sẽ gom hết vào src/adapters/supabase/ rồi chuyển luật này sang "error".
const NOI_DUOC_DUNG_SUPABASE = ["src/lib/supabase.js", "src/api/supabaseApi.js", "src/thietbi/api/supabaseApi.js", "scripts/dong-bo-365/**", "src/adapters/supabase/**"];

export default [
  { linterOptions: { reportUnusedDisableDirectives: "off" } },
  { ignores: ["dist/**", "node_modules/**", "public/**", "supabase/**", "sql/**", "docs/**"] },
  {
    files: ["src/**/*.{js,jsx}", "scripts/**/*.{js,mjs}"],
    plugins: { react, "react-hooks": reactHooksRong },
    languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...globals.browser, ...globals.node }, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      "no-undef": "error",
      "react/jsx-uses-vars": "error",
      "react/jsx-no-undef": "error",
      "no-unused-vars": ["warn", { args: "none", varsIgnorePattern: "^_", ignoreRestSiblings: true, caughtErrors: "none" }],
      "no-restricted-imports": ["error", { paths: [{ name: "@supabase/supabase-js", message: "Không gọi Supabase trực tiếp: đi qua lớp adapter (xem docs/KIEN_TRUC_BACKEND.md)." }] }],
    },
  },
  { files: NOI_DUOC_DUNG_SUPABASE, rules: { "no-restricted-imports": "off" } },
];
