// Điều hành TTP: lấy giao diện sáng / tối từ web chính (cùng tên miền nên đọc được lớp "dark" của thẻ html phía ngoài) và đổi theo khi web chính đổi.
(function(){
  function goc(){try{return window.parent!==window?window.parent.document.documentElement:null}catch(e){return null}}
  function ap(){var g=goc(),toi=g?g.classList.contains('dark'):false;document.documentElement.dataset.theme=toi?'dark':'light'}
  ap();var g=goc();
  if(g&&window.MutationObserver)new MutationObserver(ap).observe(g,{attributes:true,attributeFilter:['class','data-theme']});
})();

// Giao diện tối: web B có nhiều khối nền trắng đặt cứng trong CSS; khối nào còn nền trắng thì đổi sang nền thẻ tối (chạy lại mỗi lần web B vẽ lại nội dung)
(function(){
  var cho=false,app=null;
  function toi(){return document.documentElement.dataset.theme==='dark'}
  function sang(c){var m=/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(c);if(!m)return null;var a=m[4]===undefined?1:+m[4];return a<.5?null:(+m[1]+ +m[2]+ +m[3])/3}
  function quet(){
    cho=false;if(!toi()||!app)return;
    var ds=app.querySelectorAll('*');
    for(var i=0;i<ds.length;i++){var e=ds[i];if(e.dataset&&e.dataset.gd)continue;var cs=getComputedStyle(e);
      if(cs.backgroundImage!=='none')continue;var l=sang(cs.backgroundColor);
      if(l!==null&&l>225&&e.offsetWidth>40&&e.offsetHeight>14){e.style.setProperty('background','hsl(var(--gd-muted))','important');e.dataset.gd='1';
        var c=sang(cs.color);if(c!==null&&c<120)e.style.setProperty('color','hsl(var(--gd-fg))','important')}}
  }
  function hen(){if(!cho){cho=true;requestAnimationFrame(quet)}}
  document.addEventListener('DOMContentLoaded',function(){app=document.getElementById('app');if(!app)return;
    new MutationObserver(hen).observe(app,{childList:true,subtree:true});hen();
    new MutationObserver(function(){document.querySelectorAll('[data-gd]').forEach(function(e){e.removeAttribute('data-gd');e.style.removeProperty('background');e.style.removeProperty('color')});hen()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})});
})();

// Hướng dẫn dài (khối .info) gập lại thành một dòng "Hướng dẫn · bấm để xem" cho gọn (anh Sỹ 30/12/2026); chỉ bọc lại, không đổi nội dung
(function(){
  var cho=false;
  function gap(){cho=false;var app=document.getElementById('app');if(!app)return;
    app.querySelectorAll('.info:not([data-fold])').forEach(function(e){e.dataset.fold='1';if(e.closest('details.info-fold')||e.textContent.length<170)return;
      var d=document.createElement('details'),s=document.createElement('summary');d.className='info-fold';s.textContent='Hướng dẫn / lưu ý · bấm để xem';e.parentNode.insertBefore(d,e);d.appendChild(s);d.appendChild(e)})}
  function hen(){if(!cho){cho=true;requestAnimationFrame(gap)}}
  document.addEventListener('DOMContentLoaded',function(){var app=document.getElementById('app');if(!app)return;new MutationObserver(hen).observe(app,{childList:true,subtree:true});hen()});
})();

// GỘP TAB (anh Sỹ 30/12/2026): 8 tab → 5 nhóm; nhóm có nhiều tab thì hiện hàng tab con ngay dưới. Chỉ thay lớp vỏ: nút gốc (nav button[data-tab]) vẫn là nơi chuyển tab và giữ trạng thái chọn / ẩn quyền (viewer không thấy "Nhập dữ liệu").
(function(){
  var NHOM=[{ten:'Tổng quan',tabs:['dashboard']},{ten:'Kiểm tra & phân bổ',tabs:['check','allocation']},{ten:'Order hàng',tabs:['cargoorder']},{ten:'Kế hoạch xuất & tồn',tabs:['exportplan']},{ten:'Dữ liệu',tabs:['import','dispatch','locationmap']}],
    TEN={check:'Kiểm tra xuất & hàng thiếu',allocation:'Phân bổ tồn tàu / xe',import:'Nhập dữ liệu',dispatch:'Xuất kho thực tế',locationmap:'Quản lý vị trí'},last={},n2=null,sub=null;
  function orig(t){return document.querySelector('main>header nav button[data-tab="'+t+'"]')}
  function vis(t){var o=orig(t);return !!o&&!o.hidden}
  function go(t){var o=orig(t);if(o)o.click()}
  function sync(){
    var a=document.querySelector('main>header nav button.active'),t=a&&a.dataset.tab,gi=-1;
    NHOM.forEach(function(g,i){if(t&&g.tabs.indexOf(t)>=0)gi=i});
    if(gi>=0)last[gi]=t;
    [].forEach.call(n2.children,function(b,i){b.classList.toggle('active',i===gi);b.hidden=!NHOM[i].tabs.some(vis)});
    var ds=gi>=0?NHOM[gi].tabs.filter(vis):[];sub.innerHTML='';sub.hidden=ds.length<2;
    ds.forEach(function(x){var b=document.createElement('button');b.type='button';b.textContent=TEN[x]||x;b.className=x===t?'active':'';b.onclick=function(){go(x)};sub.appendChild(b)});
  }
  document.addEventListener('DOMContentLoaded',function(){
    var h=document.querySelector('main>header'),nav=h&&h.querySelector('nav');if(!nav)return;
    n2=document.createElement('div');n2.className='nav2';
    NHOM.forEach(function(g,i){var b=document.createElement('button');b.type='button';b.textContent=g.ten;b.onclick=function(){go(last[i]&&vis(last[i])?last[i]:g.tabs.filter(vis)[0])};n2.appendChild(b)});
    h.insertBefore(n2,h.firstChild);sub=document.createElement('div');sub.id='subnav';sub.className='subnav';sub.hidden=true;h.parentNode.insertBefore(sub,h.nextSibling);
    new MutationObserver(sync).observe(nav,{attributes:true,subtree:true,attributeFilter:['class','hidden']});sync();
  });
})();
