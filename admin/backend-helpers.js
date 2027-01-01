/*
 * 後台小幫手（2026-12-31，依 Decap CMS 3.20.0 製作）
 *   1. 按鈕與訊息改成白話中文
 *   2. 照片：可以從檔案總管拖進來、一次選很多張；自動縮小、轉成 JPG、取檔名；支援 iPhone 的 HEIC
 *   3. 清單：點標題就打開、刪除前先問、忘了填必填欄位時直接帶到那一格
 * 這個檔案靠畫面上的按鈕文字運作，升級 Decap CMS 版本或改按鈕文字時，要一起檢查上傳照片是否正常。
 * 萬一出問題：刪掉 admin/index.html 裡載入本檔的那一行，後台就會恢復原本的上傳方式。
 */
(function () {
  'use strict';
  /* ---------- 1. 按鈕與訊息改成白話中文 ---------- */
  var L = window.CMS && CMS.getLocale && CMS.getLocale('zh_Hant');
  function put(path, v) { var o = L, k = path.split('.'); while (k.length > 1) { var x = k.shift(); o = o[x] = o[x] || {}; } o[k[0]] = v; }
  if (L) {
    var T = {
      'collection.sidebar.collections': '要更新哪裡？', 'collection.sidebar.searchAll': '搜尋內容',
      'editor.editorToolbar.backCollection': '%{collectionLabel}',
      'editor.editorToolbar.unsavedChanges': '有修改，還沒發布', 'editor.editorToolbar.changesSaved': '沒有未發布的修改',
      'editor.editorToolbar.publishNow': '確定發布到網站', 'editor.editorToolbar.published': '已發布',
      'editor.editorToolbar.publishAndCreateNew': '發布，再新增一份', 'editor.editorToolbar.publishAndDuplicate': '發布，並複製一份',
      'editor.editorToolbar.duplicate': '複製這一份', 'editor.editorToolbar.deleteEntry': '從網站刪除這份',
      'editor.editor.onDeletePublishedEntry': '確定要從網站刪除這一份嗎？\n按「確定」後會馬上下架。',
      'editor.editor.onDeleteWithUnsavedChanges': '確定要從網站刪除這一份嗎？\n按「確定」後會馬上下架，還沒發布的修改也會不見。',
      'editor.editor.confirmLoadBackup': '上次有還沒發布的內容，要接著寫嗎？\n\n確定＝接著上次的內容\n取消＝不要了，從網站上的版本開始',
      'editor.editor.onLeavePage': '還有內容沒發布，確定要離開嗎？',
      'editor.editorControlPane.widget.required': '「%{fieldLabel}」還沒填', 'editor.editorControlPane.widget.regexPattern': '「%{fieldLabel}」格式不對：%{pattern}',
      'editor.editorWidgets.image.choose': '選擇照片', 'editor.editorWidgets.image.chooseDifferent': '換一張', 'editor.editorWidgets.image.remove': '拿掉這張',
      'editor.editorWidgets.image.chooseUrl': '貼上圖片網址', 'editor.editorWidgets.image.replaceUrl': '改用圖片網址', 'editor.editorWidgets.image.promptUrl': '請貼上圖片網址',
      'editor.editorWidgets.datetime.now': '今天', 
      'mediaLibrary.mediaLibraryModal.images': '選擇照片', 'mediaLibrary.mediaLibraryModal.mediaAssets': '所有照片', 'mediaLibrary.mediaLibraryModal.search': '用檔名搜尋',
      'mediaLibrary.mediaLibraryModal.upload': '從電腦上傳', 'mediaLibrary.mediaLibraryModal.chooseSelected': '使用這張照片', 'mediaLibrary.mediaLibraryModal.deleteSelected': '從網站永久刪除',
      'mediaLibrary.mediaLibrary.onDelete': '這會把照片從整個網站永久刪除，用到它的頁面會破圖。\n\n只是想從文章拿掉照片，請按「取消」，回到表單按「拿掉這張」。\n\n確定要永久刪除嗎？',
      'mediaLibrary.mediaLibraryCard.copy': '複製', 'mediaLibrary.mediaLibraryCard.copyName': '複製檔名', 'mediaLibrary.mediaLibraryCard.copyUrl': '複製網址', 'mediaLibrary.mediaLibraryCard.copyPath': '複製路徑', 'mediaLibrary.mediaLibraryCard.copied': '已複製', 'mediaLibrary.mediaLibraryModal.close': '關閉', 'mediaLibrary.mediaLibraryModal.loading': '照片載入中…', 'mediaLibrary.mediaLibraryModal.noAssetsFound': '目前沒有照片', 'mediaLibrary.mediaLibraryModal.noImagesFound': '目前沒有照片', 'collection.collectionTop.newButton': '＋ 新增%{collectionLabel}',
      'ui.toast.entrySaved': '已發布！約 1～2 分鐘後，重新整理網站就會看到。', 'ui.toast.missingRequiredField': '還有必填的欄位沒填，所以還沒發布。已經幫您移到紅字的地方。',
      'ui.toast.onFailToPersist': '沒有發布成功：%{details}', 'editor.editorInterface.togglePreview': '開關預覽', 'editor.editorInterface.toggleScrollSync': '預覽跟著捲動'
    };
    Object.keys(T).forEach(function (k) { put(k, T[k]); });
  }
  var oc = window.confirm;
  window.confirm = function (m) { var r = /^(.*) already exists\. Do you want to replace it\?$/.exec(m); return oc.call(window, r ? '網站上已經有同名的照片「' + r[1] + '」。\n\n確定＝蓋掉舊照片（別頁也會跟著換）\n取消＝不上傳' : m); };

  /* ---------- 2. 照片：自動縮小、自動取檔名、支援 iPhone HEIC、一次選多張 ---------- */
  var S = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  async function wait(f, ms) { var e = Date.now() + (ms || 20000), v; while (!(v = f())) { if (Date.now() > e) throw Error('等太久'); await S(80); } return v; }
  var seq = 0;
  function stamp() { var d = new Date(), z = function (n) { return String(n).padStart(2, '0'); }; seq += 1; return 'photo-' + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()) + '-' + seq; }
  var heicReady;
  function heic() { return heicReady || (heicReady = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = window.WD_HEIC_URL || 'https://unpkg.com/heic2any@0.0.4/dist/heic2any.min.js'; s.onload = ok; s.onerror = function () { heicReady = null; no(Error('HEIC 轉檔工具載入失敗')); }; document.head.appendChild(s); })); }
  async function prepare(file, max) {
    var blob = file;
    if (/\.(heic|heif)$/i.test(file.name) || /hei[cf]/.test(file.type)) { await heic(); blob = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 }); if (Array.isArray(blob)) blob = blob[0]; }
    if (/svg|gif/.test(blob.type)) return new File([blob], stamp() + (/svg/.test(blob.type) ? '.svg' : '.gif'), { type: blob.type });
    var bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    // 本來就不大的 PNG／WebP 保留原檔，文字和線條才不會變糊
    if (k === 1 && blob.size <= 700 * 1024 && /png|webp/.test(blob.type)) return new File([blob], stamp() + (/png/.test(blob.type) ? '.png' : '.webp'), { type: blob.type });
    // 其餘一律重存成 JPG：檔案變小，也會一併拿掉手機照片裡的拍攝地點
    var c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height);
    var out = await new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', 0.9); });
    if (!out) throw Error('轉檔失敗');
    return new File([out], stamp() + '.jpg', { type: 'image/jpeg' });
  }
  var vis = function (e) { return e && e.offsetParent !== null; };
  var btn = function (t, root) { return [].filter.call((root || document).querySelectorAll('button'), function (b) { return vis(b) && b.innerText.trim().indexOf(t) === 0; }); };
  var fileInput = function () { var a = document.querySelectorAll('input[type=file]:not([data-wd])'); return a[a.length - 1]; };
  function feed(inp, f) { var d = new DataTransfer(); d.items.add(f); inp.files = d.files; var e = new Event('change', { bubbles: true }); e.wd = true; inp.dispatchEvent(e); }
  function note(t) { var n = document.getElementById('wd-note'); if (!t) { if (n) n.remove(); return; } if (!n) { n = document.createElement('div'); n.id = 'wd-note'; n.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(253,251,247,.86);display:flex;align-items:center;justify-content:center;font:700 20px "Noto Sans TC",sans-serif;color:#2D4920'; document.body.appendChild(n); } n.textContent = t; }

  // 單張上傳：選好檔案後先處理，再交給後台
  document.addEventListener('change', async function (e) {
    var i = e.target; if (e.wd || !i || i.type !== 'file' || i.dataset.wd || !i.files.length) return;
    if (!/image/.test(i.files[0].type) && !/\.hei[cf]$/i.test(i.files[0].name)) return;
    e.stopImmediatePropagation(); var f = i.files[0]; note('照片處理中…');
    try { feed(i, await prepare(f, 2000)); } catch (x) { alert('這張照片沒辦法處理：' + f.name + '\n請換成 JPG 或 PNG 再試一次。'); } note('');
  }, true);

  var ADD = /^新增(照片|.文版圖片)/, pass = false;
  function press(b) { pass = true; b.click(); pass = false; }
  // 在已開啟的照片視窗裡放進一張，回傳處理後的檔案
  async function intoLibrary(f) {
    var fi = await wait(fileInput); await S(300);
    await wait(function () { return document.body.innerText.indexOf('照片載入中…') < 0; }, 40000); // 等照片清單讀完，才不會選到別張
    feed(fi, f);
    await wait(function () { var u = btn('使用這張照片')[0]; return (!u || !u.disabled) && !btn('上傳中').length && document.body.innerText.indexOf(f.name) > -1; }, 40000);
    await S(200);
  }
  async function useIt() { btn('使用這張照片')[0].click(); await wait(function () { return !btn('使用這張照片').length; }); await S(200); }
  function closeLibrary() { if (!btn('從網站永久刪除').length) return; var m = btn('從網站永久刪除')[0].closest('[role=dialog],.ReactModal__Content'); var x = m && [].filter.call(m.querySelectorAll('button'), function (b) { return vis(b) && !b.innerText.trim(); })[0]; if (x) x.click(); }
  async function each(files, job) {
    var bad = [], n = 0;
    for (; n < files.length; n++) { note('正在放入第 ' + (n + 1) + ' 張，共 ' + files.length + ' 張…'); try { await job(files[n]); } catch (x) { pass = false; console.error('[後台小幫手]', files[n].name, x); bad.push(files[n].name); } }
    note(''); if (bad.length) alert('這幾張沒有放進去：\n' + bad.join('\n') + '\n請換成 JPG 再試一次。');
  }
  // 把多張照片加進某個照片清單（addBtn＝那個清單的「新增照片」按鈕）
  function addMany(files, addBtn) {
    var label = addBtn.innerText.trim(), nth = btn(label).indexOf(addBtn), get = function () { return btn(label)[nth]; };
    return each(files, async function (file) {
      var f = await prepare(file, /文版/.test(label) ? 2400 : 2000), before = btn('選擇照片').length; press(get());
      await wait(function () { return btn('選擇照片').length > before; }); await S(150);
      var add = get(); btn('選擇照片').filter(function (x) { return add.compareDocumentPosition(x) & 4; })[0].click();
      try { await intoLibrary(f); await useIt(); } catch (x) { closeLibrary(); throw x; }
    });
  }

  // 按「新增照片」：直接選檔案，一次可以選很多張
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button'); if (pass || !b || !ADD.test(b.innerText.trim())) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'image/*,.heic,.heif'; inp.dataset.wd = '1'; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.addEventListener('change', function () { var fs = [].slice.call(inp.files); inp.remove(); addMany(fs, b); });
    inp.click();
  }, true);

  // 從檔案總管把照片拖進來：拖到照片區塊、封面這種單張欄位、或打開的照片視窗都可以
  var hot = null;
  function mark(el) { if (hot === el) return; if (hot) { hot.style.outline = ''; hot.style.outlineOffset = ''; } hot = el; if (el) { el.style.outline = '3px dashed #446b2a'; el.style.outlineOffset = '4px'; } }
  function zone(t) {
    var use = btn('從網站永久刪除')[0];
    if (use) { var m = use.closest('[role=dialog],.ReactModal__Content') || use.parentElement.parentElement.parentElement; return { el: m, kind: 'library' }; }
    for (var c = t && t.closest ? t.closest('[class*="-ControlContainer "]') : null; c; c = c.parentElement && c.parentElement.closest('[class*="-ControlContainer "]')) {
      var lab = c.querySelector('label'), name = lab ? lab.innerText.trim() : '';
      if (/^(照片|教案頁面圖片)/.test(name)) { var a = [].filter.call(c.querySelectorAll('button'), function (b) { return vis(b) && ADD.test(b.innerText.trim()); })[0]; if (a) return { el: c, kind: 'list', add: a }; }
      if (/^(封面照片|圖片|大頭照)/.test(name) && !/^圖片說明/.test(name)) { var o = btn('選擇照片', c)[0] || btn('換一張', c)[0]; if (o) return { el: c, kind: 'one', open: o }; }
    }
    return null;
  }
  var hasFiles = function (e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') > -1; };
  document.addEventListener('dragover', function (e) { if (!hasFiles(e)) return; e.preventDefault(); var z = zone(e.target); e.dataTransfer.dropEffect = z ? 'copy' : 'none'; mark(z && z.el); }, true);
  document.addEventListener('dragleave', function (e) { if (!e.relatedTarget) mark(null); }, true);
  document.addEventListener('drop', function (e) {
    if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); var z = zone(e.target); mark(null);
    var fs = [].filter.call(e.dataTransfer.files, function (f) { return /image/.test(f.type) || /\.hei[cf]$/i.test(f.name); });
    if (!fs.length) { alert('請拖照片檔（JPG、PNG 或 iPhone 照片）進來。'); return; }
    if (!z) return;
    if (z.kind === 'list') addMany(fs, z.add);
    else if (z.kind === 'library') each(fs, async function (f) { await intoLibrary(await prepare(f, 2000)); });
    else each(fs.slice(0, 1), async function (file) { var f = await prepare(file, 2000); z.open.click(); try { await intoLibrary(f); await useIt(); } catch (x) { closeLibrary(); throw x; } });
  }, true);

  /* ---------- 3. 清單：點標題就打開、刪除前先問、漏填時帶到那一格 ---------- */
  var ITEM = '[class*="SortableListItem"]', ok = false;
  var bar = function (item) { return item.querySelector('[class*="StyledListItemTopBar"]'); };
  var isPhoto = function (item) { var l = item.querySelector('label'); return !!l && /^src-field/.test(l.htmlFor); };
  function titleOf(item) {
    var l = item.querySelector(':scope > [class*="NestedObjectLabel"]'), t = l ? l.innerText.trim() : '';
    if (!t) { var a = [].filter.call(item.querySelectorAll('input:not([type=date]):not([type=file]),textarea'), function (i) { return i.value.trim(); }); t = a.length ? a[0].value.trim() : ''; }
    return t.length > 40 ? t.slice(0, 40) + '…' : t;
  }
  function askRemove(item) {
    if (isPhoto(item)) return !item.querySelector('img') || oc.call(window, '要把這張照片拿掉嗎？');
    var t = titleOf(item), sub = [].filter.call(item.querySelectorAll(ITEM), function (x) { return !isPhoto(x); }).length;
    if (!t || /^[\d-]+$/.test(t) && !item.querySelector('img')) return true; // 剛新增、還是空白的，直接刪
    return oc.call(window, '要刪除「' + t + '」嗎？' + (sub ? '\n裡面的 ' + sub + ' 筆內容也會一起刪除。' : '') + '\n\n確定＝刪除（再按「發布」，網站上才會真的拿掉）\n取消＝不刪除');
  }
  document.addEventListener('click', function (e) {
    var t = e.target; if (ok || !t.closest) return;
    var b = t.closest('button'), item = t.closest(ITEM);
    if (b && item) {
      var del = bar(item) && bar(item).lastElementChild, off = /FileWidgetButtonRemove/.test(b.className) && isPhoto(item);
      if (b !== del && !off) return;
      // 清單裡的照片按「拿掉這張」時，整格一起拿掉，才不會留下空格害發布失敗
      e.preventDefault(); e.stopImmediatePropagation();
      if (askRemove(item)) { ok = true; del.click(); ok = false; }
      return;
    }
    if (b) return;
    if (item && t.closest('[class*="NestedObjectLabel"]')) { bar(item).querySelector('button').click(); return; } // 點標題＝打開
    var top = t.closest('[class*="TopBarContainer"]') || (t.querySelector && t.querySelector(':scope > [class*="TopBarContainer"]')); // 點「英／日／德文」的框＝打開
    if (top && !top.querySelector('[class*="AddButton"]') && top.nextElementSibling && (t.closest('[class*="TopBarContainer"]') || !vis(top.nextElementSibling))) { var x = top.querySelector('button'); if (x) x.click(); }
  }, true);

  // 照片收起來時顯示縮圖，不用看檔名猜是哪一張
  function thumbs() {
    [].forEach.call(document.querySelectorAll(ITEM), function (item) {
      var l = item.querySelector(':scope > [class*="NestedObjectLabel"]'); if (!l || !isPhoto(item)) return;
      var im = item.querySelector('img'), u = im && im.src ? 'url("' + im.src + '")' : 'none';
      if (l.dataset.wdThumb !== u) { l.dataset.wdThumb = u; l.style.setProperty('--wd-thumb', u); }
    });
  }
  var due; new MutationObserver(function () { clearTimeout(due); due = setTimeout(thumbs, 150); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });

  // 有必填欄位沒填：把收起來的那一則打開，捲到第一個紅字的地方
  async function showMissing() {
    await S(700);
    var li = [].filter.call(document.querySelectorAll('[class*="ControlErrorsList"] li'), function (x) { return x.textContent.trim(); })[0]; if (!li) return;
    for (var n = 0; n < 6 && !vis(li); n++) {
      for (var a = li, hid = null; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).display === 'none') hid = a;
      var o = hid && hid.parentElement.querySelector(':scope > [class*="TopBar"] button'); if (!o) return;
      o.click(); await S(250);
    }
    var box = li.closest('[class*="-ControlContainer "]') || li; box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    var f = box.querySelector('input:not([type=file]),textarea'); if (f) f.focus({ preventScroll: true });
  }
  document.addEventListener('click', function (e) { var m = e.target.closest && e.target.closest('[role=menuitem]'); if (m && /^(確定發布到網站|發布，)/.test(m.innerText.trim())) showMissing(); }, true);
})();
