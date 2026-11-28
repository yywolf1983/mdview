/* ---------- Search box: scope to current directory ---------- */
(function(){
  function currentBrowsePath() {
    // URL 形如 /browse/项目/子目录 -> 返回 "项目/子目录"
    const m = window.location.pathname.match(/^\/browse\/(.+)$/);
    if (m) return decodeURIComponent(m[1]);
    return '';
  }
  function initSearchBox() {
    const box = document.querySelector('form.search-box');
    if (!box) return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    const ty = params.get('ty');
    const mode = params.get('mode');
    const pathField = box.querySelector('input[name="path"]');
    let scope = currentBrowsePath();

    if (window.location.pathname === '/search') {
      // 在搜索结果页：回填 URL 中的参数
      if (q) {
        const input = box.querySelector('input[name="q"]');
        if (input && !input.value) input.value = q;
      }
      if (ty) {
        const sel = box.querySelector('select[name="ty"]');
        if (sel) sel.value = ty;
      }
      if (mode) {
        const sel = box.querySelector('select[name="mode"]');
        if (sel) sel.value = mode;
      }
      // 保持当前搜索范围（来自上次提交的 path）
      const urlPath = params.get('path') || '';
      if (pathField && !pathField.value) pathField.value = urlPath;
      scope = urlPath;
      const input = box.querySelector('input[name="q"]');
      if (input && document.activeElement !== input) {
        try { input.focus(); input.select(); } catch(_) {}
      }
    } else {
      // 在浏览页：搜索范围 = 当前浏览的子目录
      if (pathField) pathField.value = scope;
    }

    // 更新第二栏的“当前目录”范围提示
    const hint = document.getElementById('scope-hint');
    if (hint) {
      hint.textContent = scope ? ('📍 ' + scope) : '📍 项目根目录';
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSearchBox);
  } else {
    initSearchBox();
  }
})();

/* ---------- Floating Back to Top ---------- */
(function(){
  const THRESHOLD = 360;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'back-top';
  btn.title = '回到顶部';
  btn.setAttribute('aria-label', '回到顶部');
  btn.innerHTML = '⤴';
  btn.addEventListener('click', function() {
    try { window.scrollTo({top:0, behavior:'smooth'}); }
    catch(_) { window.scrollTo(0,0); }
  });
  document.addEventListener('DOMContentLoaded', function() {
    document.body.appendChild(btn);
    var ticking = false;
    function update() {
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      if (y >= THRESHOLD) btn.classList.add('show');
      else btn.classList.remove('show');
      ticking = false;
    }
    update();
    window.addEventListener('scroll', function() {
      if (!ticking) {
        window.requestAnimationFrame ? requestAnimationFrame(update) : setTimeout(update, 16);
        ticking = true;
      }
    }, { passive: true });
    window.addEventListener('resize', function() {
      if (!ticking) { requestAnimationFrame ? requestAnimationFrame(update) : setTimeout(update, 16); ticking = true; }
    }, { passive: true });
  });
  // DOMContentLoaded 可能已经过去（脚本放在 body 前）也兜底一次
  if (document.readyState === 'interactive' || document.readyState === 'complete') {
    if (!document.getElementById('back-top')) document.body.appendChild(btn);
  }
})();

/* ---------- Anchor / Heading 模糊匹配（中文标点差异） ---------- */
(function(){
  function normHash(s) {
    // 与后端 normalize_for_match 保持一致：去掉一切非 CJK/ASCII 字母数字的字符
    // 注意：fragment 可能包含 %XX，先 decode。
    let t = '';
    try { t = decodeURIComponent(s); } catch(_) { t = s; }
    if (t.startsWith('#')) t = t.slice(1);
    return t.replace(/[^0-9A-Za-z\u3400-\u4DBF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u3005-\u3006]/g, '').toLowerCase();
  }
  function tryScrollToHash(raw) {
    if (!raw) return false;
    let frag = raw;
    try { frag = decodeURIComponent(raw); } catch(_) { frag = raw; }
    if (frag.startsWith('#')) frag = frag.slice(1);
    // 1. 原生精确匹配（id）
    const byId = document.getElementById(frag);
    if (byId) { byId.scrollIntoView({behavior:'smooth',block:'start'}); return true; }
    // 1b. 按 name 属性（老写法）
    try {
      const esc = frag ? CSS.escape(frag) : '';
      if (esc) {
        const sel = 'a[name=' + esc + ']';
        const byName = document.querySelector(sel);
        if (byName) { byName.scrollIntoView({behavior:'smooth',block:'start'}); return true; }
      }
    } catch(_) {}
    // 2. 模糊匹配：按 data-anchor-stripped（归一化 key）
    const need = normHash(raw);
    if (!need) return false;
    const headings = document.querySelectorAll('h1,h2,h3,h4,h5,h6');
    for (let i=0;i<headings.length;i++) {
      const h = headings[i];
      const s = h.getAttribute('data-anchor-stripped') || '';
      if (s && s === need) {
        h.scrollIntoView({behavior:'smooth',block:'start'});
        history.replaceState(null, '', '#' + encodeURIComponent(frag));
        return true;
      }
    }
    // 2b. slug 里把 '-' 都去掉后与 need 比较（id='六-治疗体系' vs need='六治疗体系'）
    for (let i=0;i<headings.length;i++) {
      const h = headings[i];
      const id = (h.getAttribute('id') || '').replace(/-/g,'').toLowerCase();
      if (id === need) {
        h.scrollIntoView({behavior:'smooth',block:'start'});
        history.replaceState(null, '', '#' + encodeURIComponent(frag));
        return true;
      }
      const s = (h.getAttribute('data-anchor-stripped') || '').replace(/-/g,'').toLowerCase();
      if (s === need) {
        h.scrollIntoView({behavior:'smooth',block:'start'});
        history.replaceState(null, '', '#' + encodeURIComponent(frag));
        return true;
      }
    }
    return false;
  }
  // 拦截所有站内锚点链接（href 以 # 开头）点击
  document.addEventListener('click', function(e) {
    const a = e.target && e.target.closest ? e.target.closest('a') : null;
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (href.length < 2 || href.charAt(0) != '#') return;
    // 原生先让浏览器走一次，如果失败（tryScroll 里仍找不到）再兜底
    setTimeout(function() { tryScrollToHash(href); }, 0);
  });
  // hashchange 时兜底（浏览器 forward/back 或直接改 URL）
  window.addEventListener('hashchange', function() {
    tryScrollToHash(location.hash);
  });
  // 页面初次加载如果 URL 带 fragment 尝试一下
  if (location.hash) window.addEventListener('load', function() {
    setTimeout(function() { tryScrollToHash(location.hash); }, 50);
  });
})();

/* ---------- Markdown 阅读目录（TOC） ----------
   仅出现在 MD 详情正文页；标题 id 由后端 inject_heading_ids 注入。
   目录列表在前端从渲染后的 h1..h6 生成，不必改动服务端渲染流程。 */
(function(){
  var PANEL_ID = 'md-toc';
  var BTN_ID = 'md-toc-toggle';
  var STORE_KEY = 'mdview_toc_open';

  function init() {
    var content = document.querySelector('.md-content');
    if (!content) return;
    var headings = Array.prototype.slice
      .call(content.querySelectorAll('h1,h2,h3,h4,h5,h6'))
      .filter(function(h){ return h.id; });
    if (!headings.length) return;

    var minLevel = 6;
    headings.forEach(function(h){
      var lv = parseInt(h.tagName.charAt(1), 10);
      if (lv < minLevel) minLevel = lv;
    });

    var panel = document.createElement('aside');
    panel.id = PANEL_ID;
    panel.className = 'md-toc';

    var head = document.createElement('div');
    head.className = 'toc-head';
    var title = document.createElement('span');
    title.className = 'toc-title';
    title.textContent = '目录';
    var count = document.createElement('span');
    count.className = 'toc-count';
    count.textContent = headings.length + ' 节';
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'toc-close';
    close.title = '收起目录';
    close.setAttribute('aria-label', '收起目录');
    close.textContent = '×';
    head.appendChild(title);
    head.appendChild(count);
    head.appendChild(close);

    var nav = document.createElement('nav');
    nav.className = 'toc-list';
    nav.setAttribute('aria-label', '文章目录');
    var links = [];

    headings.forEach(function(h, i) {
      var lv = parseInt(h.tagName.charAt(1), 10);
      var a = document.createElement('a');
      a.className = 'toc-link toc-lv' + (lv - minLevel + 1);
      a.href = '#' + encodeURIComponent(h.id);
      a.textContent = (h.textContent || '').trim() || ('小节 ' + (i + 1));
      a.title = a.textContent;
      a.setAttribute('data-target', h.id);
      a.addEventListener('click', function(e) {
        e.preventDefault();
        try {
          h.scrollIntoView({behavior:'smooth', block:'start'});
          history.replaceState(null, '', '#' + encodeURIComponent(h.id));
        } catch (_) {
          location.hash = encodeURIComponent(h.id);
        }
        setActive(a);
        if (window.innerWidth <= 920) toggleToc(false);
      });
      links.push(a);
      nav.appendChild(a);
    });

    panel.appendChild(head);
    panel.appendChild(nav);
    document.body.appendChild(panel);

    var toggle = document.createElement('button');
    toggle.id = BTN_ID;
    toggle.type = 'button';
    toggle.className = 'md-toc-toggle';
    toggle.title = '展开 / 收起目录';
    toggle.setAttribute('aria-label', '展开或收起目录');
    toggle.textContent = '☰';

    function setOpen(open) {
      document.body.classList.toggle('toc-open', open);
      toggle.textContent = open ? '✕' : '☰';
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    function toggleToc(force) {
      var open = typeof force === 'boolean'
        ? force
        : !document.body.classList.contains('toc-open');
      setOpen(open);
      try { localStorage.setItem(STORE_KEY, open ? '1' : '0'); } catch (_) {}
    }

    toggle.addEventListener('click', function(){ toggleToc(); });
    close.addEventListener('click', function(){ toggleToc(false); });
    document.body.appendChild(toggle);
    document.body.classList.add('has-toc');

    var saved = null;
    try { saved = localStorage.getItem(STORE_KEY); } catch (_) {}
    setOpen(saved === null ? window.innerWidth > 920 : saved === '1');

    function setActive(active) {
      for (var i = 0; i < links.length; i++) {
        links[i].classList.toggle('active', links[i] === active);
      }
      if (!active) return;
      var target = active.offsetTop - nav.clientHeight / 2 + active.offsetHeight / 2;
      nav.scrollTop = Math.max(0, target);
    }
    function updateActive() {
      var y = (window.pageYOffset || document.documentElement.scrollTop || 0) + 140;
      var idx = 0;
      for (var i = 0; i < headings.length; i++) {
        var top = headings[i].getBoundingClientRect().top + (window.pageYOffset || 0);
        if (top <= y) idx = i; else break;
      }
      setActive(links[idx]);
    }
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      if (window.requestAnimationFrame) {
        requestAnimationFrame(function(){ updateActive(); ticking = false; });
      } else {
        setTimeout(function(){ updateActive(); ticking = false; }, 16);
      }
    }
    window.addEventListener('scroll', onScroll, {passive:true});
    window.addEventListener('resize', onScroll, {passive:true});
    updateActive();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

function toggleEditor() {
  const form = document.getElementById('editor-form');
  if (!form) return;
  const hidden = form.classList.toggle('hidden');
  const btn = document.getElementById('btn-edit');
  if (btn) {
    if (hidden) { btn.textContent = '✎ 编辑'; btn.classList.remove('danger'); btn.classList.add('primary'); }
    else { btn.textContent = '✕ 取消编辑'; btn.classList.remove('primary'); btn.classList.add('ghost'); }
  }
  if (!hidden) {
    const ta = document.getElementById('md-editor');
    if (ta) {
      // 进入编辑：渲染一次高亮、重建行号并聚焦
      highlightEditor(ta);
      ta.focus();
      const body = ta.closest('.editor-body');
      if (body) body.scrollTop = 0;
    }
  }
}

/* ---------- 编辑器：轻量语法高亮（实时着色，与查看态浅色风格一致） ---------- */
/* 行号列(gutter)与高亮层/textarea 处于同一滚动容器(.editor-body)，容器统一滚动，
   行号天然随代码滚动，永不脱节；textarea 透明，仅显示光标。 */
var KEYWORDS = ('if else for while do return function var let const class extends new delete void typeof instanceof ' +
  'in of public private protected static final continue break switch case default try catch finally throw ' +
  'import export from as async await yield this super with ' +
  'int float double char boolean long short byte unsigned struct enum interface impl trait fn mut pub ' +
  'use mod match where move ref go defer map range package type select chan nil ' +
  'true false null None True False null undefined ' +
  'and or not def lambda begin end elsif unless require include endif endmodule').split(' ');
var KWSET = (function(){ var s = Object.create(null); for (var i=0;i<KEYWORDS.length;i++) s[KEYWORDS[i]]=1; return s; })();

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// 逐行扫描：字符串内不触发注释
function splitLineComment(line) {
  var res = '', i = 0, n = line.length, str = null;
  while (i < n) {
    var c = line[i];
    if (str) {
      res += c;
      if (c === '\\') { res += line[i+1] || ''; i += 2; continue; }
      if (c === str) str = null;
      i++; continue;
    }
    if (c === '"' || c === "'" || c === '`') { str = c; res += c; i++; continue; }
    if (c === '/' && line[i+1] === '/') { return { code: res, comment: line.slice(i) }; }
    res += c; i++;
  }
  return { code: res, comment: '' };
}

function tokenizeCode(s) {
  var out = '', re = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d[\d_.]*\b)|([A-Za-z_$][\w$]*)|(\s+)|([^\s\w])/g, m;
  while ((m = re.exec(s))) {
    if (m[1]) { out += '<span class="tok-str">' + escHtml(m[1]) + '</span>'; }
    else if (m[2]) { out += '<span class="tok-num">' + escHtml(m[2]) + '</span>'; }
    else if (m[3]) {
      var w = m[3], after = s.slice(re.lastIndex), cls = '';
      if (KWSET[w]) cls = 'tok-kw';
      else if (/^[A-Z]/.test(w)) cls = 'tok-typ';
      else if (/^\s*\(/.test(after)) cls = 'tok-fn';
      if (cls) out += '<span class="' + cls + '">' + escHtml(w) + '</span>';
      else out += escHtml(w);
    }
    else if (m[4]) { out += escHtml(m[4]); }
    else if (m[5]) { out += '<span class="tok-punc">' + escHtml(m[5]) + '</span>'; }
  }
  return out;
}

function tokenizeLine(line) {
  var p = splitLineComment(line);
  var out = tokenizeCode(p.code);
  if (p.comment) out += '<span class="tok-com">' + escHtml(p.comment) + '</span>';
  return out;
}

function highlightCodeText(src) {
  var out = '', inBlock = false, lines = src.split('\n'), li;
  for (li = 0; li < lines.length; li++) {
    var line = lines[li];
    // 每行包裹为 .cl，便于当前行高亮与逐行对齐
    if (inBlock) {
      var idx = line.indexOf('*/');
      if (idx >= 0) { out += '<div class="cl"><span class="tok-com">' + escHtml(line.slice(0, idx + 2)) + '</span>' + tokenizeLine(line.slice(idx + 2)) + '</div>'; inBlock = false; }
      else { out += '<div class="cl"><span class="tok-com">' + escHtml(line) + '</span></div>'; continue; }
    }
    var b = line.indexOf('/*');
    if (b >= 0) {
      var e = line.indexOf('*/', b + 2);
      if (e >= 0) { out += '<div class="cl">' + tokenizeLine(line.slice(0, b)) + '<span class="tok-com">' + escHtml(line.slice(b, e + 2)) + '</span>' + tokenizeLine(line.slice(e + 2)) + '</div>'; }
      else { out += '<div class="cl">' + tokenizeLine(line.slice(0, b)) + '<span class="tok-com">' + escHtml(line.slice(b)) + '</span></div>'; inBlock = true; }
      continue;
    }
    out += '<div class="cl">' + tokenizeLine(line) + '</div>';
  }
  return out;
}

// MD 文件编辑：纯深黑文本镜像（每行包 .cl 保持行号与选中行高亮），不做语法着色
function plainTextHtml(src) {
  var out = '', lines = src.split('\n'), i;
  for (i = 0; i < lines.length; i++) {
    out += '<div class="cl">' + escHtml(lines[i]) + '</div>';
  }
  return out;
}

function highlightEditor(ta) {
  var form = ta.closest('.editor-form');
  if (!form) return;
  var pre = form.querySelector('.editor-highlight');
  if (pre) {
    var code = pre.querySelector('code');
    if (code) code.innerHTML = ta.hasAttribute('data-plain')
      ? plainTextHtml(ta.value)
      : highlightCodeText(ta.value);
    // 当前行高亮（行号由 CSS 计数器统一生成，无需单独维护列）
    var pos = ta.selectionStart, cur = ta.value.slice(0, pos).split('\n').length - 1;
    var cls = pre.querySelectorAll('.cl');
    for (var i = 0; i < cls.length; i++) cls[i].classList.toggle('cur-line', i === cur);
    // 强制高亮层高度 = textarea 内容总高（scrollHeight 含上下 padding），
    // 保证 grid 行高被内容撑开、.editor-body 一定有滚动条（滚动由容器驱动，textarea 自身不滚）
    pre.style.height = ta.scrollHeight + 'px';
  }
  // 光标滚入可视区（容器统一滚动，textarea 自身不滚）
  var body = ta.closest('.editor-body');
  if (body) {
    var cs = getComputedStyle(ta);
    var lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) * 1.75);
    var padTop = parseFloat(cs.paddingTop) || 16;
    var pos2 = ta.selectionStart, before = ta.value.slice(0, pos2);
    var lineNo = before.split('\n').length - 1;
    var y = lineNo * lh + padTop;
    var viewTop = body.scrollTop, viewH = body.clientHeight;
    if (y < viewTop) body.scrollTop = Math.max(0, y - 4);
    else if (y + lh > viewTop + viewH) body.scrollTop = y + lh - viewH + 4;
  }
}

document.addEventListener('input', function(e) {
  if (e.target && e.target.id === 'md-editor') highlightEditor(e.target);
});
document.addEventListener('click', function(e) {
  if (e.target && e.target.id === 'md-editor') highlightEditor(e.target);
});
// Tab 键插入缩进，避免离开文本框
document.addEventListener('keydown', function(e) {
  if (e.target && e.target.id === 'md-editor' && e.key === 'Tab') {
    e.preventDefault();
    var ta = e.target;
    var start = ta.selectionStart, end = ta.selectionEnd, v = ta.value;
    ta.value = v.slice(0, start) + '    ' + v.slice(end);
    ta.selectionStart = ta.selectionEnd = start + 4;
    highlightEditor(ta);
  }
});
/* ---------- Delete Confirm Modal ---------- */
(function(){
  let pendingForm = null;
  function openModal(label, kind) {
    const mask = document.getElementById('delete-modal');
    if (!mask) return;
    const labelEl = mask.querySelector('[data-modal-target]');
    const descEl  = mask.querySelector('[data-modal-desc]');
    const kindText = kind === 'dir' ? '空目录' : '文件';
    if (labelEl) labelEl.textContent = label;
    if (descEl)  descEl.textContent = '您即将删除以下 ' + kindText + '，此操作无法撤销，确定继续吗？';
    mask.classList.remove('hidden');
    setTimeout(()=>{
      const confirmBtn = mask.querySelector('[data-modal-confirm]');
      if (confirmBtn) confirmBtn.focus();
    }, 0);
  }
  function closeModal() {
    const mask = document.getElementById('delete-modal');
    if (mask) mask.classList.add('hidden');
    pendingForm = null;
  }
  function submitModal() {
    if (pendingForm) {
      // 后端二次确认校验：附带 _confirm=1 隐藏字段
      try {
        let tag = pendingForm.querySelector('input[name="_confirm"]');
        if (!tag) {
          tag = document.createElement('input');
          tag.type = 'hidden';
          tag.name = '_confirm';
          pendingForm.appendChild(tag);
        }
        tag.value = '1';
      } catch(_) {}
      pendingForm.submit();
      pendingForm = null;
    }
    closeModal();
  }
  // Public API (delete-btn 通过 onclick 调用：confirmDelete(this, label, kind))
  window.confirmDelete = function(btn, label, kind) {
    const form = btn.closest('form');
    if (!form) return;
    pendingForm = form;
    openModal(label || '未命名', kind || 'file');
  };
  // 页面加载后绑定全局（遮罩点击取消 / Esc 取消 / 按钮事件）
  document.addEventListener('DOMContentLoaded', function() {
    const mask = document.getElementById('delete-modal');
    if (!mask) return;
    mask.addEventListener('click', function(e) {
      if (e.target === mask) closeModal();
    });
    const cancelBtn  = mask.querySelector('[data-modal-cancel]');
    const confirmBtn = mask.querySelector('[data-modal-confirm]');
    if (cancelBtn)  cancelBtn.addEventListener('click', closeModal);
    if (confirmBtn) confirmBtn.addEventListener('click', submitModal);
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && !mask.classList.contains('hidden')) closeModal();
    });
  });
})();
/* ---------- Rename Confirm Modal ---------- */
(function(){
  let pendingAction = '';
  function openRenameModal(action, currentName) {
    const mask = document.getElementById('rename-modal');
    if (!mask) return;
    pendingAction = action;
    const input = mask.querySelector('#rename-input');
    if (input) {
      input.value = currentName || '';
      input.focus();
      const dot = currentName.lastIndexOf('.');
      // 文件选中文件名部分（保留扩展名），目录全选
      if (dot > 0) {
        input.setSelectionRange(0, dot);
      } else {
        input.select();
      }
    }
    const errEl = mask.querySelector('[data-rename-err]');
    if (errEl) errEl.classList.add('hidden');
    mask.classList.remove('hidden');
  }
  function closeRenameModal() {
    const mask = document.getElementById('rename-modal');
    if (mask) mask.classList.add('hidden');
    pendingAction = '';
  }
  function submitRename() {
    const mask = document.getElementById('rename-modal');
    if (!mask || !pendingAction) return;
    const input = mask.querySelector('#rename-input');
    const errEl = mask.querySelector('[data-rename-err]');
    const name = input ? input.value.trim() : '';
    if (!name) {
      if (errEl) { errEl.textContent = '名称不能为空'; errEl.classList.remove('hidden'); }
      if (input) input.focus();
      return;
    }
    if (name.indexOf('/') !== -1 || name.indexOf('\\') !== -1) {
      if (errEl) { errEl.textContent = '名称不能包含 / 或 \\'; errEl.classList.remove('hidden'); }
      if (input) input.focus();
      return;
    }
    if (name.startsWith('.')) {
      if (errEl) { errEl.textContent = '不能以 . 开头（隐藏项不支持重命名）'; errEl.classList.remove('hidden'); }
      if (input) input.focus();
      return;
    }
    // 构造表单并提交到 /api/rename/*path
    const form = document.createElement('form');
    form.method = 'post';
    form.action = pendingAction;
    const hidden = document.createElement('input');
    hidden.type = 'hidden';
    hidden.name = 'name';
    hidden.value = name;
    form.appendChild(hidden);
    document.body.appendChild(form);
    form.submit();
    pendingAction = '';
  }
  // Public API：confirmRename(this, action, currentName)
  window.confirmRename = function(btn, action, currentName) {
    if (!action) return;
    openRenameModal(action, currentName || '');
  };
  document.addEventListener('DOMContentLoaded', function() {
    const mask = document.getElementById('rename-modal');
    if (!mask) return;
    mask.addEventListener('click', function(e) {
      if (e.target === mask) closeRenameModal();
    });
    const cancelBtn  = mask.querySelector('[data-rename-cancel]');
    const confirmBtn = mask.querySelector('[data-rename-confirm]');
    const input      = mask.querySelector('#rename-input');
    if (cancelBtn)  cancelBtn.addEventListener('click', closeRenameModal);
    if (confirmBtn) confirmBtn.addEventListener('click', submitRename);
    if (input) {
      input.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') { e.preventDefault(); submitRename(); }
        if (e.key === 'Escape') closeRenameModal();
      });
    }
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && !mask.classList.contains('hidden')) closeRenameModal();
    });
  });
})();
/* ---------- New Entry Modal ---------- */
(function(){
  // 当前浏览目录（相对项目根），用于写入新建表单的 parent 字段
  function currentParent() {
    const m = window.location.pathname.match(/^\/browse\/(.+)$/);
    return m ? decodeURIComponent(m[1]) : '';
  }
  function openNewModal() {
    const mask = document.getElementById('new-modal');
    if (!mask) return;
    const parent = currentParent();
    const parentField = mask.querySelector('#new-parent');
    if (parentField) parentField.value = parent;
    const desc = mask.querySelector('#new-parent-desc');
    if (desc) desc.textContent = parent ? ('将创建在：' + parent) : '将创建在当前项目根目录';
    const input = mask.querySelector('#new-name');
    const errEl = mask.querySelector('[data-new-err]');
    if (errEl) errEl.classList.add('hidden');
    if (input) { input.value = ''; input.focus(); }
    mask.classList.remove('hidden');
  }
  function closeNewModal() {
    const mask = document.getElementById('new-modal');
    if (mask) mask.classList.add('hidden');
  }
  function submitNew() {
    const mask = document.getElementById('new-modal');
    if (!mask) return;
    const input = mask.querySelector('#new-name');
    const errEl = mask.querySelector('[data-new-err]');
    const name = input ? input.value.trim() : '';
    if (!name) {
      if (errEl) { errEl.textContent = '名称不能为空'; errEl.classList.remove('hidden'); }
      if (input) input.focus();
      return;
    }
    if (name.indexOf('/') !== -1 || name.indexOf('\\') !== -1) {
      if (errEl) { errEl.textContent = '名称不能包含 / 或 \\'; errEl.classList.remove('hidden'); }
      if (input) input.focus();
      return;
    }
    // 校验通过，提交表单
    const form = mask.querySelector('#new-form');
    if (form) {
      try {
        form.requestSubmit();
      } catch (_) {
        form.submit();
      }
    }
  }
  document.addEventListener('DOMContentLoaded', function() {
    const mask = document.getElementById('new-modal');
    if (!mask) return;
    mask.addEventListener('click', function(e) {
      if (e.target === mask) closeNewModal();
    });
    const cancelBtn = mask.querySelector('[data-new-cancel]');
    const confirmBtn = mask.querySelector('[data-new-confirm]');
    const input = mask.querySelector('#new-name');
    if (cancelBtn) cancelBtn.addEventListener('click', closeNewModal);
    if (confirmBtn) confirmBtn.addEventListener('click', submitNew);
    if (input) {
      input.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') { e.preventDefault(); submitNew(); }
        if (e.key === 'Escape') closeNewModal();
      });
    }
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && !mask.classList.contains('hidden')) closeNewModal();
    });
    // 打开按钮必须在 DOM 就绪后绑定（脚本位于 head，加载时按钮尚不存在）
    const openBtn = document.getElementById('open-new-btn');
    if (openBtn) openBtn.addEventListener('click', openNewModal);
    // 「日记」按钮：自动以当前日期（2026-09-27 格式）填充名称，并作为 .md 文件创建
    const diaryBtn = document.getElementById('new-diary-btn');
    if (diaryBtn) {
      diaryBtn.addEventListener('click', function() {
        const inp = document.getElementById('new-name');
        if (inp) {
          const p = function(n) { return String(n).padStart(2, '0'); };
          const d = new Date();
          inp.value = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
          inp.focus();
        }
        const dirChk = mask.querySelector('input[name="is_dir"]');
        if (dirChk) dirChk.checked = false; // 日记是文件
        const errEl = mask.querySelector('[data-new-err]');
        if (errEl) errEl.classList.add('hidden');
      });
    }
  });
})();
/* ---------- Editor scroll takeover ----------
   编辑框内滚轮 → 编辑框内部滚动条滚动；
   编辑框外 / 编辑框滚到边界 → 交回页面外部滚动条。
   textarea overflow:hidden 会拦截 wheel 默认滚动，故手动转交。 */
(function(){
  var body = null;
  function editorBody() {
    if (body && document.body.contains(body)) return body;
    var ta = document.getElementById('md-editor');
    body = ta ? ta.closest('.editor-body') : null;
    return body;
  }
  document.addEventListener('wheel', function(e) {
    var b = editorBody();
    if (!b) return;
    // 鼠标不在编辑框内：不接管，页面正常滚动
    if (e.target !== b && !b.contains(e.target)) return;
    // 编辑框内容未超出可视区：无需内部滚动，交还页面
    if (b.scrollHeight <= b.clientHeight + 1) return;
    // 行模式(deltaMode=1)换算为像素（每行约 20px）
    var step = (e.deltaMode === 1) ? e.deltaY * 20 : e.deltaY;
    var before = b.scrollTop;
    b.scrollTop += step;
    // 只有内部滚动条真正移动了才阻止默认（否则到边界时放行，链式滚动页面）
    if (b.scrollTop !== before) e.preventDefault();
  }, { passive: false });
})();

/* ---------- 排序：按项目独立记忆 ---------- */
(function(){
  // 当前项目键：取目录切换器上的 data-dir-key（项目名），未取到则用 default
  function projectKey() {
    var el = document.querySelector('.dir-switch');
    var k = el && el.getAttribute('data-dir-key');
    return 'mdview_sort__' + (k || 'default');
  }
  function urlSort() {
    return new URLSearchParams(window.location.search).get('sort') || '';
  }
  // 加载时把当前 URL 的排序写回“当前项目”的 localStorage
  function syncFromUrl() {
    var s = urlSort();
    if (s) { try { localStorage.setItem(projectKey(), s); } catch (_) {} }
  }
  // URL 没有 ?sort= 时，应用“当前项目”记忆的排序（一次性重定向，仅列表页）
  function applySavedIfMissing() {
    if (!document.getElementById('sort-sel')) return;
    var p = new URLSearchParams(window.location.search);
    if (p.has('sort')) return;
    var saved = null;
    try { saved = localStorage.getItem(projectKey()); } catch (_) {}
    if (saved) {
      p.set('sort', saved);
      var qs = p.toString();
      window.location.replace(window.location.pathname + (qs ? ('?' + qs) : ''));
    }
  }
  function init() {
    syncFromUrl();
    var sel = document.getElementById('sort-sel');
    if (sel) {
      sel.addEventListener('change', function() {
        try { localStorage.setItem(projectKey(), this.value); } catch (_) {}
      });
    }
  }
  // 脚本位于 <head>，初次顶层执行时 <body> 尚未解析，#sort-sel 不存在会导致
  // applySavedIfMissing 直接返回、记住的排序永远无法应用。因此统一延迟到 DOM 就绪后执行。
  function boot() {
    applySavedIfMissing();
    init();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
