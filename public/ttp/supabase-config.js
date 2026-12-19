// Điều hành TTP chạy trong web chính: dùng CHUNG Supabase (cấu hình do web chính đưa vào qua window.parent.__lgTTP), không còn Supabase riêng.
(function(){var b=null;try{b=window.parent!==window?window.parent.__lgTTP:null}catch(e){}window.STOCK_SUPABASE=b?{url:b.url,publishableKey:b.key}:{url:'',publishableKey:''}})();
