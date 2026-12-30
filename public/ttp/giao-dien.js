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
