// ==UserScript==
// @name         电鸭社区 · Codex 桌面版
// @namespace    https://eleduck.com/
// @version      1.0.0
// @description  Codex 风格的电鸭社区，带分类侧栏、线程阅读、站内搜索、代码分屏和明暗主题。普通点击原页阅读，⌘ / Ctrl + 左键在独立窗口打开。
// @match        https://eleduck.com/*
// @match        https://www.eleduck.com/*
// @icon         https://eleduck.com/static/favicon.ico
// @run-at       document-start
// @grant        none
// @noframes
// @license      MIT
// ==/UserScript==

/*
 * 布局和配色参考 czm15053 的 Linux DO · Codex 外观
 * https://github.com/czm15053/linuxdo-idea-ui/blob/main/linuxdo-codex.user.js
 *
 * MIT License. Copyright (c) 2026 czm15053
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

(() => {
  'use strict';
  if (window.top !== window.self || document.getElementById('edc-shell')) return;

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));
  let root; // document-start 时浏览器可能尚未创建 <html>。
  const askPath = '/posts/new?type=qa';
  const key = 'eleduck-codex:ui';
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  const shortcut = isMac ? '⌘ K' : 'Ctrl K';
  const text = node => node?.textContent.trim() || '';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function read(key, fallback, session = false) {
    try {
      const store = session ? sessionStorage : localStorage;
      return JSON.parse(store.getItem(key)) ?? fallback;
    } catch { return fallback; }
  }
  function save(key, value, session = false) {
    try { (session ? sessionStorage : localStorage).setItem(key, JSON.stringify(value)); }
    catch { /* 禁用站点存储时仍可在本页使用。 */ }
  }
  const prefs = { mode: 'dark', rail: true, panel: 'auto', tab: 'source', wrap: true, ...read(key, {}) };
  const persist = () => save(key, prefs);
  const recentKey = 'eleduck-codex:recent';
  const postPath = /^\/(?:posts|tposts)\/(?!new(?:\/|$))[\w-]+\/?$/;
  const recent = read(recentKey, [], true).filter(item => item && postPath.test(item.path));
  const categories = new Map([
    ['/categories/1', '职场讨论'], ['/categories/33', '远程'], ['/categories/29', 'AI'],
    ['/categories/10', '海外'], ['/categories/15', '项目故事'], ['/categories/4', '访谈故事'],
    ['/categories/23', '自由职业'], ['/categories/7', '其他'], ['/categories/28', '曝光/建议'],
    ['/categories/14', '电鸭官方']
  ]);
  const channels = [
    ['/', '广场', 'layers'], ['/jobs-channel', '工作机会', 'case'], ['/qa', '问答', 'bubble'],
    ['/projects', '项目', 'box'], ['/groups', '群组', 'users'], ['/follows', '我的关注', 'heart']
  ];
  const names = new Map(channels);
  const paths = {
    sidebar: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 4v16',
    panel: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm10 0v16',
    left: 'm14.5 5-7 7 7 7', right: 'm9.5 5 7 7-7 7', down: 'm5.5 9 6.5 6.5L18.5 9',
    up: 'M12 20V4m-7 7 7-7 7 7', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M6 18 18 6',
    search: 'M17 10.5a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 0 1 13.6 0Zm-2 4.8 5.6 5.6',
    sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 1.8v2.5m0 15.4v2.5M1.8 12h2.5m15.4 0h2.5M4.8 4.8l1.8 1.8m10.8 10.8 1.8 1.8m0-14.4-1.8 1.8M6.6 17.4l-1.8 1.8',
    moon: 'M20.8 14.4A9.2 9.2 0 0 1 9.6 3.2a9 9 0 1 0 11.2 11.2Z',
    layers: 'm12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
    case: 'M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm-2 5q9 4 18 0M12 13.5v2',
    bubble: 'M21 11a8.5 8.5 0 0 1-9 8 11 11 0 0 1-4.3-.9L3 20l1.5-4.7A8 8 0 0 1 3 11a8.5 8.5 0 0 1 9-8 8.5 8.5 0 0 1 9 8Zm-13 0h.1m3.9 0h.1m3.9 0h.1',
    box: 'M12 2.5 21 7.4v9.2l-9 4.9-9-4.9V7.4ZM3.5 7.5 12 12l8.5-4.5M12 12v9M7.5 5l9 4.5',
    users: 'M13 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM3 20a6.5 6 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 6.5M18 14a5.5 5.5 0 0 1 3 5',
    heart: 'M12 20C9 17.5 3 14 3 8.9A4.9 4.9 0 0 1 12 6a4.9 4.9 0 0 1 9 2.9C21 14 15 17.5 12 20Z',
    bell: 'M5 10a7 7 0 1 1 14 0v3.3l1.8 3.9H3.2L5 13.3Zm5 10a2.5 2.5 0 0 0 4 0',
    pencil: 'M13 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6m-9.5 2.5 1-4L18 3a2.15 2.15 0 0 1 3 3l-7.5 7.5Z',
    folder: 'M3 7a2 2 0 0 1 2-2h4l2.5 2.5H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
    folderOpen: 'M3 17V6a2 2 0 0 1 2-2h4l2.4 2.5H18a2 2 0 0 1 2 2M3 17l2.5-6H22l-2.5 7a2 2 0 0 1-2 1.5H5A2 2 0 0 1 3 17Z',
    copy: 'M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Zm6-3a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2',
    link: 'm9.5 14.5 5-5M7 12l-1.8 1.8a4 4 0 0 0 5.6 5.6l3-3M10.2 7.6l3-3a4 4 0 0 1 5.6 5.6L17 12',
    info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.2',
    globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3.5 12h17M12 3c-5 5-5 13 0 18 5-5 5-13 0-18Z',
    focus: 'M3.5 9V4H9m6 0h5.5v5m0 6v5H15M9 20H3.5v-5',
    restore: 'M9 3.5V9H3.5m17 0H15V3.5M3.5 15H9v5.5m6 0V15h5.5',
    window: 'M14 4h6v6m0-6L10 14M9 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3',
    filter: 'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm7 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-7 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    check: 'm5 12 4.5 4.5L19 7', more: 'M5 12h.15M12 12h.15M19 12h.15',
    clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
    code: 'm8 7-5 5 5 5m8-10 5 5-5 5M14 4l-4 16',
    wrap: 'M4 6h16M4 11h13a3.5 3.5 0 1 1 0 7h-5m3-3-3 3 3 3M4 17h4',
    pin: 'm9.5 4 10 10M8 7l9 9M9.5 4 8 7l-4 3-1 4 7 7 4-1 3-4 2.5-2M7 17l-4 4',
    terminal: 'M4 5.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Zm4 3L11.5 12 8 15.5m5.5 0H17'
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name === 'more' ? 3.4 : 1.7}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  const button = (action, label, glyph, extra = '') =>
    `<button type="button" class="edc-ib ${extra}" data-act="${action}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`;
  const link = (path, label, glyph, extra = '') =>
    `<a href="${esc(path)}" class="edc-item ${extra}" title="${esc(label)}">${glyph ? icon(glyph) : ''}<span>${esc(label)}</span></a>`;

  // 右侧预览直接复用以下读取函数。页面文字只作为文本显示。
  function readThreads() {
    const selector = '.app-content .post-item';
    const rows = document.querySelectorAll(selector);

    return Array.from(rows, row => {
      const find = q => row.querySelector(q);
      const title = find('h2.post-title a');
      const group = find('.category-link');
      const user = find('.meta-info a[href^="/users/"]');
      const author = user?.querySelector('[title]');
      const count = find('.extra .badge');
      const promo = find('.pi-promo:not(.jt)');

      return {
        title: title?.textContent.trim(),
        path: title?.pathname,
        category: group?.textContent.trim(),
        channel: group?.pathname,
        author: author?.title || user?.textContent.trim(),
        replies: count?.textContent.trim() || '0',
        promoted: Boolean(promo)
      };
    }).filter(item => item.title && item.path);
  }

  function readPost() {
    const find = q => document.querySelector(q);
    const post = find('.post-detail-title');
    const title = post?.querySelector('.title-text');
    const group = post?.querySelector('.title-category');
    const author = find('.meta-left a[href^="/users/"]');
    const time = find('.meta-left time');
    const comments = document.querySelectorAll(
      '.comment-list .comment'
    );

    function readReply(comment) {
      const select = q => comment.querySelector(q);
      const user = select('.meta-main a');
      const link = select('a[href^="#comment-"]');
      return {
        author: user?.textContent.trim(),
        time: select('time')?.title,
        link: link?.hash
      };
    }

    return {
      title: title?.textContent.trim(),
      path: location.pathname,
      category: group?.textContent.trim(),
      channel: group?.pathname,
      author: author?.textContent.trim(),
      published: time?.title,
      comments: Array.from(comments, readReply)
    };
  }

  function readLinks() {
    const links = document.querySelectorAll('.app-content a[href]');
    const entries = new Map();
    for (const link of links) {
      const label = link.textContent.trim();
      if (!label || link.origin !== location.origin) continue;
      const path = link.pathname + link.search;
      if (!entries.has(path)) {
        entries.set(path, { label, path });
      }
    }
    return Array.from(entries.values());
  }

  const css = String.raw`
  html[data-edc] {
    --ec-ui:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
    --ec-mono:ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace;
    --ec-h:49px; --ec-max:800px; --ec-gutter:clamp(20px,2.65vw,48px);
    --ec-left:0px; --ec-right:0px; --ec-rail:260px; --ec-panel:390px;
    --ec-dock:0px; --ec-center:calc(100vw - var(--ec-left) - var(--ec-right));
    --ec-bg:#1e1f20; --ec-nav:#242526; --ec-inset:#1a1b1c; --ec-raised:#292a2c;
    --ec-input:#2c2d2f; --ec-hover:#303133; --ec-active:#393a3c; --ec-chip:#303134;
    --ec-fg:#ededee; --ec-secondary:#c0c1c3; --ec-dim:#a0a2a6; --ec-faint:#868a90;
    --ec-line:#ffffff16; --ec-soft:#ffffff0d; --ec-strong:#ffffff24; --ec-accent:#89c3ff;
    --ec-tint:#82baff20; --ec-good:#8cd6ab; --ec-shadow:#0004; --ec-button:#f0f0f1; --ec-on:#202124;
    --ec-key:#ea975c; --ec-func:#70c3f4; --ec-str:#8cca81; --ec-num:#bd99fa; --ec-comment:#81948a;
    color-scheme:dark; scroll-padding-top:calc(var(--ec-h) + 14px); scroll-padding-bottom:var(--ec-dock);
    scrollbar-width:thin; scrollbar-color:var(--ec-strong) transparent; background:var(--ec-bg);
  }
  html[data-edc][data-ec-mode="light"] {
    --ec-bg:#fafafa; --ec-nav:#eff0f1; --ec-inset:#f2f3f4; --ec-raised:#fff;
    --ec-input:#fff; --ec-hover:#e7e8ea; --ec-active:#dedfe2; --ec-chip:#ecedef;
    --ec-fg:#1b1c1e; --ec-secondary:#4c5056; --ec-dim:#686b71; --ec-faint:#757981;
    --ec-line:#10151b19; --ec-soft:#10151b10; --ec-strong:#10151b29; --ec-accent:#1967ba;
    --ec-tint:#2685e51c; --ec-good:#26764b; --ec-shadow:#1c2a3814; --ec-button:#232426; --ec-on:#fff;
    --ec-key:#a43b05; --ec-func:#1465af; --ec-str:#237134; --ec-num:#7946c1; --ec-comment:#65756a;
    color-scheme:light;
  }
  html[data-edc="feed"] { --ec-dock:124px }
  html[data-edc="post"] { --ec-max:768px }
  html[data-edc="post"]:has(#foot-coment-form) { --ec-dock:100px }
  html[data-edc="post"]:has(#foot-coment-form form):not(:has(#foot-coment-form [class*="CommentForm_collapsed__"])):not([data-ec-mini]) { --ec-dock:calc(clamp(117px,24vh,190px) + 92px) }
  html[data-edc="edit"] { --ec-max:960px }
  html[data-edc="explore"] { --ec-max:1000px }
  html[data-edc] body { padding:0!important; margin:0!important; background:var(--ec-bg)!important; color:var(--ec-fg); font:14px/1.55 var(--ec-ui); -webkit-font-smoothing:antialiased }
  #edc-shell, #edc-shell * { box-sizing:border-box; scrollbar-width:thin; scrollbar-color:var(--ec-strong) transparent }
  #edc-shell { font:14px/1.45 var(--ec-ui); color:var(--ec-fg); text-align:left; letter-spacing:normal }
  #edc-shell :is(a,button,input) { font:inherit; color:inherit; border:0; margin:0; background:none; text-decoration:none; text-transform:none; box-shadow:none; outline-offset:2px; appearance:none }
  #edc-shell :is(a,button) { transition:background-color .12s,color .12s; cursor:pointer; -webkit-tap-highlight-color:transparent }
  #edc-shell :is(a,button):focus-visible, #__next .post-title a:focus-visible { outline:2px solid var(--ec-accent); outline-offset:1px }
  #edc-shell svg { width:17px; height:17px; display:block; flex:none }
  #edc-shell button { padding:0; text-align:inherit; line-height:1.35 }
  #edc-shell [hidden] { display:none!important }
  #edc-shell .edc-ib { display:inline-grid; place-items:center; width:29px; height:29px; flex:none; color:var(--ec-dim); border-radius:8px }
  #edc-shell .edc-ib:hover, #edc-shell .edc-ib[aria-expanded=true] { background:var(--ec-hover); color:var(--ec-fg) }
  #edc-shell .edc-ib:disabled { opacity:.35; cursor:default; background:none }
  #edc-shell .edc-ib[aria-pressed=true] { color:var(--ec-fg); background:var(--ec-chip) }
  #edc-shell .edc-grow { flex:1; min-width:0 }
  #edc-shell .edc-cut, #edc-shell .edc-item span { min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
  #edc-shell .edc-bar, #edc-shell .edc-rail, #edc-shell .edc-panel, #edc-shell .edc-search, #edc-shell .edc-scrim { position:fixed; z-index:710 }
  #edc-shell .edc-scrim { inset:0; background:#0006; z-index:720 }
  #edc-shell .edc-rail { left:0; top:0; bottom:0; width:var(--ec-rail); display:flex; flex-direction:column; background:var(--ec-nav); border-right:1px solid var(--ec-soft); z-index:730; user-select:none }
  #edc-shell .edc-tools, #edc-shell .edc-bar, #edc-shell .edc-tabs { display:flex; align-items:center; gap:3px; height:var(--ec-h); flex:none }
  #edc-shell .edc-tools { padding:0 12px; gap:0 }
  #edc-shell .edc-tools [data-act=rail] { margin-right:4px }
  #edc-shell .edc-tools :is([data-act=back],[data-act=forward]) svg { width:15px; height:15px }
  #edc-shell .edc-brand { display:flex; align-items:center; gap:2px; margin:1px 12px 11px 19px }
  #edc-shell .edc-wordmark { font-size:18px; font-weight:620; letter-spacing:-.5px; display:flex; align-items:center; gap:6px }
  #edc-shell .edc-wordmark svg { width:12px; color:var(--ec-dim) }
  #edc-shell .edc-nav { overflow-y:auto; overflow-x:hidden; padding:0 9px 18px; flex:1; min-height:0; overscroll-behavior:contain }
  #edc-shell .edc-item { height:33px; border-radius:8px; display:flex; align-items:center; gap:10px; width:100%; padding:0 10px; font-size:13.5px; font-weight:450; color:var(--ec-fg) }
  #edc-shell .edc-item svg { color:var(--ec-secondary) }
  #edc-shell .edc-item:hover, #edc-shell .edc-node:hover { background:var(--ec-hover) }
  #edc-shell .edc-item[aria-current=page], #edc-shell .edc-node:has(>[aria-current=page]) { background:var(--ec-active); color:var(--ec-fg) }
  #edc-shell .edc-item[aria-current=page] svg { color:var(--ec-fg) }
  #edc-shell .edc-item kbd, #edc-shell .edc-hint { margin-left:auto; font:11.5px var(--ec-ui); background:none; padding:0; border:0; color:var(--ec-faint); white-space:nowrap; box-shadow:none }
  #edc-shell .edc-group { margin-top:18px }
  #edc-shell .edc-group-head { width:100%; display:flex; align-items:center; padding:5px 10px; gap:6px; font-size:12px; font-weight:500; color:var(--ec-faint); height:29px }
  #edc-shell .edc-group-head svg { width:11px; height:11px; transition:transform .15s }
  #edc-shell .edc-group-head[aria-expanded=false] svg { transform:rotate(-90deg) }
  #edc-shell .edc-group-head:hover { color:var(--ec-secondary) }
  #edc-shell .edc-node { display:flex; align-items:center; border-radius:8px }
  #edc-shell .edc-node .edc-item { flex:1; min-width:0; height:31px; background:none; font-size:13.5px }
  #edc-shell .edc-node .edc-item svg { color:var(--ec-dim); width:16px; height:16px }
  #edc-shell .edc-node button { width:25px; height:25px; margin-right:4px; color:var(--ec-faint) }
  #edc-shell .edc-node button svg { width:12px; height:12px }
  #edc-shell .edc-children { margin:1px 0 3px 17px; padding-left:7px; border-left:1px solid var(--ec-line) }
  #edc-shell .edc-children .edc-item, #edc-shell .edc-recent .edc-item { height:29px; color:var(--ec-dim); font-size:12.5px }
  #edc-shell .edc-children .edc-item:hover, #edc-shell .edc-recent .edc-item:hover { color:var(--ec-fg) }
  #edc-shell .edc-bottom { height:56px; flex:none; display:flex; align-items:center; justify-content:flex-end; padding:0 13px; border-top:1px solid var(--ec-soft) }
  #edc-shell .edc-grip { position:absolute; width:8px; right:-4px; top:0; bottom:0; cursor:col-resize; touch-action:none; z-index:2 }
  #edc-shell .edc-grip:hover::after, #edc-shell .edc-grip:focus-visible::after, #edc-shell .edc-grip.dragging::after { content:''; position:absolute; left:3px; top:0; bottom:0; width:2px; background:var(--ec-accent); opacity:.7 }
  #edc-shell .edc-bar { left:var(--ec-left); right:var(--ec-right); top:0; padding:0 15px; border-bottom:1px solid var(--ec-line); background:var(--ec-bg); color:var(--ec-dim); font-size:13px; z-index:715 }
  #edc-shell .edc-crumb { display:flex; align-items:center; gap:9px; min-width:0; margin:0 5px; flex:1 }
  #edc-shell .edc-crumb>a { display:flex; align-items:center; gap:8px; white-space:nowrap; flex:none; color:var(--ec-secondary) }
  #edc-shell .edc-crumb>a:hover { color:var(--ec-fg) }
  #edc-shell .edc-crumb>a svg { width:16px; color:var(--ec-dim) }
  #edc-shell .edc-sep { color:var(--ec-faint); opacity:.68 }
  #edc-shell .edc-crumb .edc-cut { display:block; max-width:100%; cursor:pointer }
  #edc-shell .edc-crumb .edc-cut:hover { color:var(--ec-fg) }
  #edc-shell .edc-bar .edc-count { font-size:12px; white-space:nowrap; padding:3px 8px; border-radius:10px; color:var(--ec-dim); background:var(--ec-chip) }
  #edc-shell .edc-bar .edc-filters { display:flex; align-items:center; gap:5px; padding:5px 9px; font-size:12px; color:var(--ec-secondary); border-radius:8px; flex:none; white-space:nowrap; max-width:34% }
  #edc-shell .edc-bar .edc-filters:is(:hover,[aria-expanded=true]) { color:var(--ec-fg); background:var(--ec-chip) }
  #edc-shell .edc-bar .edc-filters svg { width:15px; height:15px }
  #edc-shell .edc-bar .edc-filters.has-filter { color:var(--ec-accent); background:var(--ec-tint) }
  html[data-ec-hide-filters] #__next .container-header:has([class*="BorderedLink_link__"]) { display:none!important }
  #edc-shell .edc-bar .edc-count:hover { color:var(--ec-fg) }
  #edc-shell .edc-pop { position:fixed; z-index:790; padding:5px; border:1px solid var(--ec-line); border-radius:13px; background:var(--ec-raised); min-width:192px; box-shadow:0 10px 36px var(--ec-shadow); max-height:calc(100dvh - 25px); overflow:auto }
  #edc-shell .edc-pop .edc-item { font-size:13px; height:34px }
  #edc-shell .edc-pop hr { border:none; margin:4px 5px; height:1px; background:var(--ec-line) }
  #edc-shell .edc-pop .edc-item svg { width:16px; height:16px }
  #edc-shell .edc-toast { z-index:1999; position:fixed; bottom:calc(18px + var(--ec-dock)); left:calc(var(--ec-left) + var(--ec-center) / 2); transform:translateX(-50%); background:var(--ec-button); color:var(--ec-on); border-radius:12px; padding:9px 15px; max-width:90vw; font-size:13px; box-shadow:0 3px 18px var(--ec-shadow) }
  /* 代码预览与原生社区侧栏共用同一列。 */
  #edc-shell .edc-panel { right:0; top:0; bottom:0; width:var(--ec-panel); border-left:1px solid var(--ec-line); background:var(--ec-inset); display:flex; flex-direction:column; z-index:730 }
  #edc-shell .edc-panel .edc-grip { right:auto; left:-4px }
  #edc-shell .edc-tabs { gap:0; padding-right:10px; border-bottom:1px solid var(--ec-line); background:var(--ec-inset); color:var(--ec-dim) }
  #edc-shell .edc-tab { display:flex; align-items:center; justify-content:center; gap:7px; min-width:0; padding:0 13px; height:100%; border-right:1px solid var(--ec-line); font:12.5px var(--ec-mono); white-space:nowrap }
  #edc-shell .edc-tab:hover { color:var(--ec-fg) }
  #edc-shell .edc-tab[aria-pressed=true] { background:var(--ec-bg); color:var(--ec-fg); box-shadow:0 1px var(--ec-bg) }
  #edc-shell .edc-tab b { color:#e6bf5b; font:700 11px var(--ec-mono) }
  [data-ec-mode=light] #edc-shell .edc-tab b { color:#996400 }
  #edc-shell .edc-tab[data-act=info] { font:13px var(--ec-ui) }
  #edc-shell .edc-tab svg { width:14px; height:14px }
  #edc-shell .edc-codehead { display:flex; align-items:center; gap:4px; padding:0 10px 0 15px; height:39px; flex:none; font:12px var(--ec-ui); color:var(--ec-dim); border-bottom:1px solid var(--ec-soft); background:var(--ec-bg) }
  #edc-shell .edc-codehead > svg { width:11px; height:11px; color:var(--ec-faint) }
  #edc-shell .edc-codehead .edc-ib { width:24px; height:24px; border-radius:6px }
  #edc-shell .edc-codehead .edc-ib svg { width:14px; height:14px }
  #edc-shell .edc-code { background:var(--ec-bg); margin:0; flex:1; overflow:auto; padding:10px 0 20px; font:12.5px/1.78 var(--ec-mono); tab-size:2; color:var(--ec-secondary); overscroll-behavior:contain; counter-reset:line }
  #edc-shell .edc-line { display:flex; width:max-content; min-width:100%; white-space:pre; padding-right:12px; min-height:1.78em }
  #edc-shell .edc-code.wrap .edc-line { width:100%; white-space:pre-wrap; overflow-wrap:anywhere }
  #edc-shell .edc-line:hover { background:var(--ec-soft) }
  #edc-shell .edc-line::before { content:counter(line); counter-increment:line; font-variant-numeric:tabular-nums; flex:none; width:46px; padding-right:15px; color:var(--ec-faint); opacity:.75; text-align:right; user-select:none; box-sizing:border-box }
  #edc-shell .edc-line i { font-style:normal }
  #edc-shell .edc-k { color:var(--ec-key) } #edc-shell .edc-f { color:var(--ec-func) }
  #edc-shell .edc-s { color:var(--ec-str) } #edc-shell .edc-n { color:var(--ec-num) }
  #edc-shell .edc-c { color:var(--ec-comment) }
  #edc-shell .edc-status { display:flex; align-items:center; gap:14px; height:27px; padding:0 13px; font:11.5px var(--ec-mono); color:var(--ec-faint); border-top:1px solid var(--ec-line) }
  #edc-shell .edc-status svg { width:15px; height:15px; margin-right:-8px }
  #edc-shell .edc-search, #foot-coment-form { position:fixed!important; z-index:705; width:min(760px,calc(100% - var(--ec-left) - var(--ec-right) - 38px))!important; left:var(--ec-left)!important; right:var(--ec-right)!important; margin:0 auto!important; bottom:max(16px,env(safe-area-inset-bottom))!important; padding:0!important; background:var(--ec-input)!important; border:1px solid var(--ec-strong)!important; border-radius:20px!important; box-shadow:0 4px 18px var(--ec-shadow)!important; color:var(--ec-fg)!important }
  #edc-shell .edc-search:focus-within, #foot-coment-form:focus-within { border-color:color-mix(in srgb,var(--ec-fg) 30%,transparent)!important }
  #edc-shell::before { content:''; position:fixed; bottom:0; left:var(--ec-left); right:var(--ec-right); height:var(--ec-dock); z-index:700; pointer-events:none; background:linear-gradient(transparent,var(--ec-bg) 25px) }
  #edc-shell .edc-search input { width:100%; height:46px; padding:7px 17px 3px; display:block; color:var(--ec-fg); font:14px var(--ec-ui); outline:none }
  #edc-shell .edc-search input::placeholder { color:var(--ec-faint); opacity:1 }
  #edc-shell .edc-searchbar { display:flex; gap:5px; align-items:center; padding:1px 10px 9px 11px; height:43px }
  #edc-shell .edc-searchbar .edc-ib { border-radius:50%; color:var(--ec-secondary) }
  #edc-shell .edc-searchbar .edc-ib svg { width:19px; height:19px }
  #edc-shell .edc-searchbar .edc-kind { color:var(--ec-dim); font-size:12px; display:flex; gap:6px; align-items:center; border-radius:7px; padding:5px 7px }
  #edc-shell .edc-searchbar .edc-kind:hover { background:var(--ec-hover); color:var(--ec-fg) }
  #edc-shell .edc-searchbar .edc-kind svg { width:15px; height:15px }
  #edc-shell .edc-send { width:31px!important; height:31px!important; border-radius:50%; display:grid; place-items:center; color:var(--ec-on); background:var(--ec-button) }
  #edc-shell .edc-send:disabled { opacity:.34; cursor:default }
  #edc-shell .edc-send svg { width:19px; height:19px; stroke-width:2.2 }
  #edc-shell .edc-searchbar .edc-hint { margin:0 7px 0 auto }
  #edc-shell .edc-search.float { top:12vh; bottom:auto!important; z-index:750; width:min(560px,calc(100vw - 32px))!important; left:0!important; right:0!important }
  #edc-shell .edc-search.float input { height:52px; font-size:16px }
  #edc-shell:has(.edc-search.float:not([hidden])) .edc-scrim { z-index:745 }
  #edc-shell .edc-ib[data-account] { position:relative }
  html:has(.app-header [class*="AppHeader_avaDot__"]) #edc-shell .edc-ib[data-account]::after { content:''; position:absolute; top:4px; right:5px; width:6px; height:6px; background:var(--ec-accent); border-radius:50%; box-shadow:0 0 0 1px var(--ec-nav) }

  /* 电鸭的页面滚动和 React 树保持原位，只调整可见列。 */
  #__next { min-height:100vh; background:var(--ec-bg)!important; color:var(--ec-fg); font-family:var(--ec-ui); margin:0!important; padding:0!important }
  #__next > div:has(> .app-header) { display:block!important; min-height:100vh; background:transparent!important; margin:0 var(--ec-right) 0 var(--ec-left)!important; padding:calc(var(--ec-h) + 25px) var(--ec-gutter) calc(var(--ec-dock) + 25px)!important }
  #__next > div > .container { box-sizing:border-box; width:100%!important; min-width:0!important; max-width:var(--ec-max)!important; margin:0 auto!important; padding:0!important; background:none!important }
  #__next > div > .container:empty, #__next :is(.app-footer,.mobile-fab,.ant-back-top,[class*="MobileFollowBar_bar__"]) { display:none!important }
  #__next .app-layout, #__next .app-content { width:100%!important; min-width:0!important; max-width:none!important; margin:0!important; padding:0!important; display:block!important; background:none!important; float:none!important }
  #__next :is(.app-sider,[class*="qa_side__"],[class*="projects_side__"]) { display:none!important }
  #__next [data-ec-aside] { display:block!important; position:fixed!important; left:auto!important; top:var(--ec-h)!important; bottom:0!important; right:0!important; width:calc(var(--ec-panel) - 1px)!important; max-width:none!important; min-width:0!important; margin:0!important; box-sizing:border-box; background:var(--ec-bg)!important; padding:14px!important; z-index:735; overflow:auto; scrollbar-width:thin; scrollbar-color:var(--ec-strong) transparent; overscroll-behavior:contain; color:var(--ec-fg) }
  #__next [data-ec-aside] > div { position:static!important; width:100%!important; max-width:none!important }
  #__next .app-header, #__next .app-header :is(.container,[class*="AppHeader_inner__"],[class*="AppHeader_right__"]) { display:contents!important; background:none!important; border:0!important; padding:0!important; box-shadow:none!important }
  #__next .app-header :is(nav,[class*="AppHeader_brand__"],[class*="AppHeader_searchWrap__"]) { display:none!important }
  #__next .app-header :is([class*="AppHeader_me__"],[class*="AppHeader_authWrap__"]) { display:none!important }
  html[data-ec-rail] #__next .app-header :is([class*="AppHeader_me__"],[class*="AppHeader_authWrap__"]) { display:flex!important; align-items:center; position:fixed!important; z-index:738; bottom:9px; left:10px; top:auto; width:calc(var(--ec-rail) - 64px); height:39px; margin:0!important; color:var(--ec-fg) }
  #__next .app-header [class*="AppHeader_meTrigger__"] { display:flex!important; align-items:center; padding:6px 9px; gap:10px; border-radius:9px; width:100%; height:100%; color:var(--ec-fg); background:none }
  #__next .app-header [class*="AppHeader_meTrigger__"]:hover { background:var(--ec-hover) }
  #__next .app-header :is([class*="AppHeader_ava__"],[class*="AppHeader_avaWrap__"]) { width:26px!important; height:26px!important; border-radius:50%; flex:none }
  #__next .app-header [class*="AppHeader_avaDot__"] { border-color:var(--ec-nav); background:var(--ec-accent); width:8px; height:8px }
  #__next .app-header [class*="AppHeader_meName__"] { display:block!important; color:var(--ec-fg); font-size:13.5px; max-width:100%; overflow:hidden; text-overflow:ellipsis; font-weight:500 }
  #__next .app-header [role=menu] { position:absolute!important; inset:auto auto 100% 0!important; transform:none!important; border:1px solid var(--ec-strong); background:var(--ec-raised); box-shadow:0 8px 32px var(--ec-shadow); border-radius:12px; width:calc(var(--ec-rail) - 22px); padding:5px; max-height:72vh; overflow:auto }
  #__next .app-header [role=menuitem] { border-radius:7px; color:var(--ec-fg); background:none; font-size:13px; border:0 }
  #__next .app-header [role=menuitem]:hover { background:var(--ec-hover) }
  #__next .app-header [class*="AppHeader_panelDivider__"] { background:var(--ec-line) }
  #__next .app-header [class*="AppHeader_auth__"] { gap:6px; display:flex!important }
  #__next .app-header [class*="AppHeader_auth__"] button { height:32px; min-width:58px; padding:0 12px }
  #__next :is(.ant-card,.ant-card-head,.ant-card-body,.ant-card-head-title,.ant-card-extra,.ant-typography,.ant-form,.ant-form-item,.ant-form-item-label>label,.ant-checkbox-wrapper,.ant-radio-wrapper,.ant-space,.ant-menu,.ant-menu-item,.ant-menu-title-content,.ant-empty-description) { color:var(--ec-fg); font-family:var(--ec-ui); border-color:var(--ec-line) }
  #__next :is(.ant-card,.ant-card-head,.ant-menu,.ant-menu-horizontal) { background:transparent; box-shadow:none }
  #__next .app-content > .ant-card, #__next .container-header > .ant-card { background:none!important; box-shadow:none!important; border:0!important; border-radius:0!important }
  #__next .app-content > .ant-card > .ant-card-body, #__next .container-header > .ant-card > .ant-card-body { padding:0!important }
  #__next .app-content > .ant-card > .ant-card-head { padding:0!important; min-height:0; border-color:var(--ec-line) }
  #__next :is(h1,h2,h3,h4,h5,h6,b,strong) { color:inherit }
  #__next :is(a,.text-primary,.ant-typography a) { color:var(--ec-accent) }
  #__next :is(.text-secondary,.text-muted,.ant-typography-secondary,.ant-typography-secondary small,.ant-menu-item a) { color:var(--ec-dim)!important }
  #__next :is(.ant-divider,.ant-divider-horizontal) { border-color:var(--ec-line) }
  #__next :is(.ant-btn,[class*="Button_btn__"]) { display:inline-flex; align-items:center; justify-content:center; border:1px solid var(--ec-line)!important; background:var(--ec-chip)!important; color:var(--ec-fg)!important; border-radius:9px!important; box-shadow:none!important; text-shadow:none!important; font-family:var(--ec-ui) }
  #__next :is(.ant-btn,[class*="Button_btn__"]):not(:disabled):hover { background:var(--ec-active)!important }
  #__next :is(.ant-btn-primary,[class*="Button_primary__"]) { color:var(--ec-on)!important; background:var(--ec-button)!important; border-color:transparent!important }
  #__next :is(.ant-btn-primary,[class*="Button_primary__"]):not(:disabled):hover { background:var(--ec-button)!important; opacity:.85 }
  #__next :is(.ant-btn,[class*="Button_btn__"]):disabled { opacity:.5 }
  #__next .ant-checkbox-inner { background:var(--ec-raised); border-color:var(--ec-strong); border-radius:4px }
  #__next .ant-checkbox-checked .ant-checkbox-inner { background:var(--ec-accent); border-color:var(--ec-accent) }
  #__next .ant-checkbox-checked .ant-checkbox-inner:after { border-color:var(--ec-bg) }
  .ant-dropdown .ant-dropdown-menu, .ant-select-dropdown, .ant-popover .ant-popover-inner, .ant-popover .ant-popover-inner-content { background:var(--ec-raised)!important; color:var(--ec-fg)!important; border-color:var(--ec-line); border-radius:11px; box-shadow:0 5px 24px var(--ec-shadow) }
  .ant-dropdown .ant-dropdown-menu, .ant-select-dropdown { padding:5px; border:1px solid var(--ec-line) }
  .ant-dropdown .ant-dropdown-menu-item, .ant-select-dropdown .ant-select-item { border-radius:7px; color:var(--ec-fg); font-size:13px }
  .ant-dropdown .ant-dropdown-menu-item:hover, .ant-select-dropdown .ant-select-item-option-active { background:var(--ec-hover)!important }
  .ant-dropdown .ant-dropdown-menu-item-selected, .ant-select-dropdown .ant-select-item-option-selected { color:var(--ec-accent)!important; background:var(--ec-tint)!important }

  /* 线程列表。站点原有排序按钮、分页、作者及分类链接保持可用。 */
  #__next .category-navs, #__next .app-content > .ant-card:has([class*="QaRecommendations_wrap__"]), #__next [data-ec-categories] { display:none!important }
  #__next .container-header { margin:0!important; padding:0!important }
  #__next .container-header > .ant-card { margin:0!important; padding:0!important }
  #__next .container-header > .ant-card:has([class*="BorderedLink_link__"]:not([data-ec-categories] *)) { margin:0 0 20px!important; padding:4px 0 19px!important; border-bottom:1px solid var(--ec-line)!important }
  #__next .container-header [class*="BorderedLink_link__"], #__next [class*="TagLink_link__"] { display:inline-flex; align-items:center; font-size:12px; background:var(--ec-chip)!important; color:var(--ec-secondary)!important; border:0!important; border-radius:7px; padding:4px 9px; line-height:1.5; min-height:25px }
  #__next .container-header [class*="BorderedLink_active__"], #__next [class*="BorderedLink_link__"]:hover, #__next [class*="TagLink_link__"]:hover { background:var(--ec-tint)!important; color:var(--ec-accent)!important }
  #__next .container-header .ant-typography { font-size:12px; color:var(--ec-dim) }
  #__next .container-header .ant-space { gap:9px!important }
  #__next .container-header .ant-card-body > .ant-space:not(:has(> .ant-space-item:not([data-ec-categories]))) { display:none!important }
  #__next .container-header .ant-row { row-gap:6px!important }
  #__next .ant-card-body > .ant-row:has([class*="PostList_title__"]), #__next .search-title { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px; margin:4px 0 17px; min-height:32px; padding:0; border:0; color:var(--ec-dim); font-size:12px; background:none }
  #__next [class*="PostList_title__"] { display:inline-flex; align-items:center; color:var(--ec-fg)!important; font-weight:600!important; font-size:21px!important; line-height:1.4; padding:0!important; border:0!important; letter-spacing:-.3px }
  #__next [class*="PostList_title__"]::before { display:none!important }
  #__next [class*="PostList_title__"][data-ec-title] { font-size:0!important }
  #__next [class*="PostList_title__"][data-ec-title]::after { content:attr(data-ec-title); font-size:21px }
  #__next .ant-row:has(> .ant-col [class*="PostList_title__"]) + .ant-divider { margin:0!important; border-color:var(--ec-line) }
  #__next .search-title>div:first-child span { color:var(--ec-fg)!important; font-weight:600; font-size:16px }
  #__next .search-title label { font-size:12px; color:var(--ec-dim) }
  html[data-edc=feed] #__next .app-content .ant-dropdown-trigger { font-size:12px; border:0!important; border-radius:20px!important; padding:0 10px!important; height:27px; color:var(--ec-secondary)!important }
  html[data-edc=feed] #__next .app-content .ant-dropdown-trigger .anticon { font-size:9px; margin-left:5px }
  #__next .anticon-sort-ascending { color:var(--ec-faint); font-size:13px }
  #__next .post-list { border:none; margin:0; padding:0 }
  #__next .post-item { position:relative; display:flex; align-items:center; gap:12px; margin:0 -10px; padding:11px 10px; border:0; border-radius:10px; background:none; cursor:pointer; min-height:65px }
  #__next .post-item[data-ec-filtered] { display:none!important }
  #__next .post-item+.post-item::after { content:''; display:block; position:absolute; height:1px; left:10px; right:10px; top:0; background:var(--ec-soft); pointer-events:none }
  #__next .post-item:is(:hover,:focus-within) { background:var(--ec-raised) }
  #__next .post-item:is(:hover,:focus-within)::after, #__next .post-item:is(:hover,:focus-within)+.post-item::after { opacity:0 }
  #__next .post-item > .aside { display:none!important }
  #__next .post-item::before { content:''; display:block; width:7px; height:7px; border:1.25px solid var(--ec-faint); border-radius:50%; box-sizing:border-box; flex:none; margin:0 2px; opacity:.85 }
  #__next .post-item:has(.pi-promo)::before { background:var(--ec-dim); border:0; width:13px; height:13px; border-radius:0; margin:0 -1px; mask:var(--ec-pin) center/contain no-repeat }
  #__next .post-item:has(.pi-promo.jt)::before { background:var(--ec-accent) }
  #__next .post-item > .body { display:block; min-width:0; flex:1; width:auto; padding:0; margin:0 }
  #__next .post-item h2.post-title { display:flex!important; align-items:center; gap:6px; width:100%; margin:0 0 3px; font:500 14px/1.55 var(--ec-ui); min-width:0; color:var(--ec-fg); border:none; padding:0 }
  #__next .post-item h2.post-title a, #__next .post-item div.post-title { display:block!important; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:inherit!important; font:inherit; max-width:100%; margin:0; text-decoration:none; letter-spacing:.02px }
  #__next .post-item h2.post-title a:visited { color:var(--ec-dim)!important }
  #__next .post-item div.post-title span { color:var(--ec-accent)!important }
  #__next .pi-promo { flex:none; white-space:nowrap; display:inline-flex; align-items:center; font:11px var(--ec-ui); border-radius:5px; margin:0; padding:2px 5px; background:var(--ec-chip); color:var(--ec-dim); border:0 }
  #__next .pi-promo svg { display:none }
  #__next .post-item .meta-info { display:block!important; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--ec-dim); font:12px/1.55 var(--ec-ui); margin:0; padding:0; max-width:100% }
  #__next .post-item .meta-info>span { display:inline; margin:0; padding:0; color:inherit; font-size:inherit; background:none }
  #__next .post-item .meta-info>span::before { content:none!important }
  #__next .post-item .meta-info>span+span::before { content:'·'!important; color:var(--ec-faint); margin:0 6px }
  #__next .post-item .meta-info :is(a,a span,.category-link) { margin:0!important; font:inherit!important; color:var(--ec-dim)!important; background:none!important; border:none; border-radius:0; padding:0!important; display:inline; max-width:none }
  #__next .post-item .meta-info a:hover, #__next .post-item .meta-info a:hover span { color:var(--ec-accent)!important }
  #__next .post-item .meta-info a.mr-5 { margin-right:4px!important }
  #__next .post-item .more-jobs { display:none }
  #__next .post-item .extra { flex:none; min-width:46px; margin:0; padding:0; text-align:right; line-height:1.5; position:static; color:var(--ec-faint); font-size:12px; font-variant-numeric:tabular-nums }
  #__next .post-item .extra .badge { display:inline; color:inherit; background:none; font:inherit; padding:0; margin:0; border:0; box-shadow:none }
  #__next .post-item .extra .badge:not(:empty)::after { content:' 回复' }
  #__next .post-item .extra:not(:has(.badge:not(:empty)))::before { content:'0 回复' }
  #__next .site-pagination { display:flex; justify-content:center; margin:22px auto; overflow:auto; padding:4px 0 }
  #__next .ant-pagination { display:flex; gap:3px; flex-wrap:wrap; justify-content:center }
  #__next .ant-pagination :is(li,a,button) { background:none; border:0; color:var(--ec-dim); border-radius:6px; font-size:13px }
  #__next .ant-pagination li:hover, #__next .ant-pagination .ant-pagination-item-active { background:var(--ec-chip) }
  #__next .ant-pagination .ant-pagination-item-active a { color:var(--ec-fg) }
  #__next .ant-pagination .ant-pagination-item-ellipsis { color:var(--ec-faint) }
  #__next .ant-spin-dot-item { background:var(--ec-accent) }
  #__next .app-sider .sider-jobs-summary .summary-item { border-radius:9px; background:var(--ec-soft); color:var(--ec-fg) }
  #__next .app-sider .sider-jobs-summary .summary-item:hover { background:var(--ec-hover) }
  #__next .sider-jobs-summary .summary-value, #__next .sider-jobs-summary .summary-label { color:var(--ec-secondary)!important }
  #__next .sider-jobs-summary .resume-view-percentage { color:var(--ec-accent)!important }
  #__next .sider-post-job-separator { background:var(--ec-line); border-color:var(--ec-line) }
  #__next .sider-post-job-rules a { color:var(--ec-dim)!important }
  /* 帖子与回复。短帖呈现为靠右的提问，长文和招聘正文保留完整阅读宽度。 */
  #__next .post-detail-title { display:flex!important; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:7px; border:none!important; margin:0 0 11px auto!important; max-width:95%; padding:0; font:600 18px/1.55 var(--ec-ui); color:var(--ec-fg) }
  #__next .post-detail-title .title-text { display:block; max-width:100%; padding:11px 17px; color:var(--ec-fg); background:var(--ec-chip); border-radius:17px; font:inherit; overflow-wrap:anywhere; text-align:left }
  #__next .post-detail-title .title-category, #__next .post-detail-title .title-divider { display:none!important }
  #__next .post-detail-title .qa-answer-badge { order:1; border:0; padding:3px 7px; font-size:11px; border-radius:6px; background:var(--ec-tint); color:var(--ec-accent) }
  #__next .post-detail-title + .meta-info { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:9px; margin:0 3px 25px!important; line-height:1.6; font-size:12px; color:var(--ec-dim) }
  #__next .post-detail-title + .meta-info :is(a,span,time,.meta-count) { color:inherit; font:inherit }
  #__next .post-detail-title + .meta-info :is(.meta-left,.meta-counts) { display:inline-flex; align-items:center; gap:6px; margin:0; color:inherit; flex:none }
  #__next .post-detail-title + .meta-info .meta-dot { background:var(--ec-faint); opacity:.65 }
  #__next .post-detail-title + .meta-info .ant-avatar { width:19px!important; height:19px!important; line-height:19px!important }
  #__next .post-detail-title + .meta-info .ml-5 { margin:0!important }
  #__next :is(.post-contents,.cm-t,.rich-content,.custom-html-style) { color:var(--ec-fg); overflow-wrap:anywhere; background:none; font:15px/1.85 var(--ec-ui); max-width:100% }
  #__next .post-contents { margin:0 0 20px!important }
  #__next .rich-content { white-space:normal }
  #__next .rich-content :is(p,li) { color:inherit; font-size:inherit; line-height:inherit; letter-spacing:.05px }
  #__next .rich-content p { margin:0 0 .85em }
  #__next .rich-content p:last-child { margin-bottom:0 }
  #__next .rich-content :is(ul,ol) { margin:.3em 0 1em; padding-left:1.65em }
  #__next .rich-content li p { margin:0 0 .3em }
  #__next .rich-content :is(h1,h2,h3,h4,h5,h6) { font-size:1.1em; font-weight:600; line-height:1.55; margin:1.25em 0 .55em; border:0; color:var(--ec-fg) }
  #__next .rich-content h1 { font-size:1.35em } #__next .rich-content h2 { font-size:1.2em }
  #__next .rich-content > :first-child { margin-top:0 }
  #__next .rich-content a { color:var(--ec-accent); word-break:break-word; text-underline-offset:3px }
  #__next .rich-content a:hover { text-decoration:underline }
  #__next .rich-content blockquote { border:0; border-left:2px solid var(--ec-strong); color:var(--ec-secondary); margin:1em 0; padding:.3em 1em; background:none }
  #__next .rich-content code { background:var(--ec-chip); color:inherit; padding:2px 5px; border-radius:5px; font: .9em/1.65 var(--ec-mono) }
  #__next .rich-content pre { white-space:pre; background:var(--ec-inset); color:var(--ec-secondary); border:1px solid var(--ec-line); padding:14px; border-radius:12px; overflow:auto; max-width:100% }
  #__next .rich-content pre code { background:none; padding:0 }
  #__next .rich-content :is(img,video,iframe) { max-width:100%; border-radius:9px }
  #__next .rich-content img { height:auto }
  #__next .rich-content table { display:block; max-width:100%; overflow:auto; border-collapse:collapse }
  #__next .rich-content :is(td,th,tr) { color:inherit; border-color:var(--ec-line)!important; background:transparent!important }
  #__next .rich-content :is(th,tr:nth-child(2n)) { background:var(--ec-soft)!important }
  #__next .field-item { display:flex; align-items:baseline; margin:6px 0; gap:8px; color:var(--ec-dim); font-size:12px }
  #__next .field-item .field-label { color:var(--ec-dim); font-size:12px }
  #__next [class*="PostRingActions_wrap__"] { margin:15px 0; border-color:var(--ec-line); padding:0; background:none; color:var(--ec-dim) }
  #__next :is([class*="PostRingActions_acts__"],[class*="PostRingActions_mRings__"]) { justify-content:flex-start; flex-wrap:wrap; gap:7px }
  #__next [class*="PostRingActions_ring__"] { display:inline-flex; align-items:center; justify-content:center; flex-direction:row; gap:5px; min-width:0; width:auto; height:31px; padding:0 10px; font:12px var(--ec-ui); background:var(--ec-chip); color:var(--ec-secondary); border:0; border-radius:9px; box-shadow:none }
  #__next [class*="PostRingActions_ring__"]:hover, #__next [class*="PostRingActions_ring__"][class*="Active"], #__next [class*="PostRingActions_ring__"][class*="_on__"] { background:var(--ec-tint); color:var(--ec-accent) }
  #__next [class*="PostRingActions_ring__"] svg { width:15px; height:15px }
  #__next [class*="PostRingActions_ring__"] :is(span,i) { position:static; font:inherit; background:none; border:0; color:inherit; line-height:1; padding:0; height:auto; min-width:0; margin:0; transform:none }
  #__next [class*="PostRingActions_ring__"] i:empty { display:none }
  #__next [class*="PostReportTip_tip__"], #__next .qa-best, #__next .ant-alert-info { background:var(--ec-soft); border:1px solid var(--ec-line); color:var(--ec-dim); padding:13px 16px; border-radius:12px; margin:15px 0 }
  #__next :is([class*="PostReportTip_tipH__"],[class*="PostReportTip_tipBody__"],.qa-best-h,.qa-best-t,.qa-best-words,.qa-best-marked,.qa-view-copy,.qa-view-stats,.qa-no-featured-hint,.qa-write-answer-hint,.ant-alert-message) { color:var(--ec-dim); border-color:var(--ec-line); background:none }
  #__next .qa-best-t:not(.is-lock) { color:var(--ec-fg) }
  #__next :is(.charge-stack-cnt,.qa-featured-badge) { background:var(--ec-tint); color:var(--ec-accent); border-color:var(--ec-tint) }
  #__next :is(.charge-stack-cnt,.qa-featured-badge) :is(svg,span) { color:inherit }
  #__next .qa-view-ele svg path { fill:currentColor }
  #__next .qa-best-words-num { color:var(--ec-good) }
  #__next .user-info-and-charges { display:flex; justify-content:space-between; gap:10px; align-items:center; padding:15px 0; margin:18px 0 6px; border-top:1px solid var(--ec-line); color:var(--ec-secondary) }
  #__next .user-info-and-charges .user-info-block { flex:1; min-width:0 }
  #__next .user-info-and-charges .ant-avatar { width:34px!important; height:34px!important; line-height:34px!important }
  #__next .user-info-box h3 { font-size:14px; color:var(--ec-fg) }
  #__next .user-tag { font-size:11px; border-radius:5px; border:0; color:var(--ec-dim); background:var(--ec-chip) }
  #__next .charge-button { flex-direction:row; align-items:center; gap:4px; white-space:nowrap; width:auto; min-width:80px; font-size:12px; border:1px solid var(--ec-line); background:none; color:var(--ec-secondary); border-radius:9px; height:31px; padding:0 10px; box-shadow:none }
  #__next .charge-button svg { flex:none; width:15px; height:15px }
  #__next #comments-list-card { margin:15px 0 0; color:var(--ec-fg); border-top:1px solid var(--ec-line)!important; scroll-margin-top:10px }
  #__next #comments-list-card .ant-card-head { background:none; margin:0; padding:0; border-bottom:0 }
  #__next #comments-list-card .ant-card-head-title { font-size:15px; font-weight:600; color:var(--ec-fg); padding:14px 0; border:none }
  #__next #comments-list-card .ant-card-head-title::before { display:none }
  #__next #comments-list-card .ant-card-extra { padding:0; color:var(--ec-dim) }
  #__next #comments-list-card .comments-extra, #__next #comments-list-card .comments-total { font-size:12px; color:var(--ec-dim) }
  #__next .comments-total b { color:inherit }
  #__next .post-comment-extra .ant-menu-item { height:28px; line-height:28px; font-size:12px; padding:0 8px; border:0; border-radius:7px; color:var(--ec-dim) }
  #__next .post-comment-extra .ant-menu-title-content { color:inherit }
  #__next .post-comment-extra .ant-menu-item-selected { color:var(--ec-fg); background:var(--ec-chip) }
  #__next .post-comment-extra .ant-menu-item::after { display:none }
  #__next :is(.root-comment,.sub-comment) { border:0; border-radius:0; padding:15px 0; max-width:100%; margin:0; background:transparent; scroll-margin-top:18px }
  #__next .root-comment+.root-comment { border-top:1px solid var(--ec-soft) }
  #__next :is(.root-comment,.sub-comment):target { background:var(--ec-tint); border-radius:12px }
  #__next .comment-list .comment { display:flex; gap:11px; align-items:flex-start; border:0; padding:0!important; margin:0!important; background:none; color:var(--ec-fg) }
  #__next .comment-list .comment > .aside { flex:0 0 25px; padding:0; width:25px; margin:0 }
  #__next .comment-list .comment .aside .ant-avatar { width:25px!important; height:25px!important; line-height:25px!important; border:0!important }
  #__next .comment-list .aside :is(.avatar-level,.ant-avatar+img) { display:none!important }
  #__next .comment-list .comment > .body { flex:1; padding:0; margin:0; min-width:0 }
  #__next .comment-list .comment .heading { font-size:12px; line-height:24px; min-height:24px; color:var(--ec-dim); margin:0 0 4px; padding:0; background:none }
  #__next .comment-list .heading .meta { display:flex; align-items:center; justify-content:flex-start; flex-wrap:wrap; gap:9px; color:var(--ec-dim) }
  #__next .comment-list .heading .meta-main a { color:var(--ec-secondary); font-weight:550; font-size:13px }
  #__next .comment-list .heading .ml-5 { margin-left:0!important; color:var(--ec-secondary)!important }
  #__next .comment-list .heading .author-tag { color:var(--ec-accent)!important }
  #__next .comment-list .heading .avatar-level { display:none }
  #__next .comment-list .heading time { font-size:11.5px; color:var(--ec-faint) }
  #__next .comment-list .cm-t { padding:0; margin:0 }
  #__next .comment-list .rich-content { font:14.5px/1.8 var(--ec-ui) }
  #__next .comment-list [class*="CommentActionBar_cbar__"] { color:var(--ec-dim); display:flex; gap:14px; flex-wrap:wrap; margin:7px 0 0; padding:0; line-height:1.4 }
  #__next .comment-list [class*="CommentActionBar_op__"] { font-size:12px; color:var(--ec-faint); gap:4px; border:none; background:none }
  #__next .comment-list [class*="CommentActionBar_op__"]:hover { color:var(--ec-accent) }
  #__next .comment-list [class*="CommentActionBar_op__"] svg { width:14px; height:14px }
  #__next .comment-list .extra:not(:empty) { padding:0 0 0 16px; border-left:1px solid var(--ec-strong); background:none; border-radius:0; margin:13px 0 0 37px }
  #__next .comment-list .form-reply { padding:10px; background:var(--ec-raised); border:1px solid var(--ec-line); border-radius:14px; margin:0 0 10px }
  #__next .comment-list .form-reply .ant-btn { margin:0 8px 0 0!important; font-size:13px; height:32px }
  #__next .comment-list .sub-comment { padding:4px 0 10px }
  #__next .comment-list .sub-comment:last-child { padding-bottom:0 }

  /* 始终使用电鸭编辑器。收起时只切换可见性，不重建输入区。 */
  #__next #foot-coment-form { border:1px solid var(--ec-strong)!important; border-radius:19px!important; background:var(--ec-input)!important; max-height:55dvh; overflow-y:auto; overscroll-behavior:contain; scrollbar-width:thin }
  #__next #foot-coment-form::before, #__next #foot-coment-form::after { display:none!important }
  #__next #foot-coment-form .ant-card-body { padding:0!important; margin:0; display:block }
  #__next #foot-coment-form [class*="CommentForm_collapsed__"], #edc-shell .edc-reopen { width:100%; display:flex; align-items:center; justify-content:flex-start; height:66px; margin:0; padding:0 16px; gap:10px; background:transparent; border:0; color:var(--ec-dim); font:14px var(--ec-ui); cursor:text; box-shadow:none }
  #__next #foot-coment-form [class*="CommentForm_collapsed__"] span { color:inherit; text-align:left }
  #__next #foot-coment-form [class*="CommentForm_collapsed__"] svg { width:17px; height:17px; color:inherit }
  #__next #foot-coment-form [class*="CommentForm_collapsed__"]::after, #edc-shell .edc-reopen::after { content:'↑'; margin-left:auto; display:grid; place-items:center; border-radius:50%; background:var(--ec-active); color:var(--ec-secondary); width:31px; height:31px; font:20px/1 var(--ec-ui) }
  #__next #foot-coment-form form { padding:8px 11px 10px }
  #__next #foot-coment-form form .ant-form-item { margin:0 0 6px!important }
  #__next #foot-coment-form form > div:last-child { display:flex; align-items:center; flex-direction:row-reverse; min-height:30px; gap:6px; padding:0 1px 0 32px }
  #__next #foot-coment-form form .ant-btn { margin:0!important; padding:0 14px; height:30px; border-radius:16px!important; font-size:12.5px }
  #__next :is(#editor-content,.rc-md-editor,.rc-md-editor .editor-container,.rc-md-editor .section,.rc-md-editor .section-container,.rc-md-editor .rc-md-navigation,.rc-md-editor .drop-wrap) { color:var(--ec-fg)!important; border-color:var(--ec-line)!important; background:var(--ec-input)!important; box-shadow:none!important }
  #__next .rc-md-editor .section-container { font:14px/1.75 var(--ec-ui); padding:8px 9px }
  #__next .rc-md-editor .section-container::placeholder { color:var(--ec-faint); font:13px/1.6 var(--ec-ui) }
  #__next .rc-md-editor .rc-md-navigation .button-wrap .button { color:var(--ec-dim); width:24px; margin:1px 2px; border-radius:5px }
  #__next .rc-md-editor .rc-md-navigation .button-wrap .button:hover { color:var(--ec-fg); background:var(--ec-hover) }
  #__next #foot-coment-form #editor-content { border:0!important; background:none!important; overflow:visible!important }
  #__next #foot-coment-form .rc-md-editor:not(.full) { height:clamp(117px,24vh,190px)!important; border:0; border-radius:12px; overflow:visible; flex-direction:column-reverse }
  #__next #foot-coment-form .rc-md-navigation { border:0; border-top:1px solid var(--ec-line); padding:3px 0 0; overflow:visible }
  #__next #foot-coment-form .rc-md-navigation .drop-wrap { bottom:100%; top:auto }
  #__next #foot-coment-form:has(.rc-md-editor.full) { z-index:850; overflow:visible; max-height:none }
  #edc-shell .edc-minimize { position:fixed; z-index:708; bottom:calc(max(16px,env(safe-area-inset-bottom)) + 11px); left:calc(var(--ec-left) + (var(--ec-center) - min(760px, var(--ec-center) - 38px)) / 2 + 12px) }
  html[data-ec-mini] #__next #foot-coment-form { display:none!important }
  #edc-shell .edc-reopen { position:fixed; z-index:706; left:var(--ec-left); right:var(--ec-right); bottom:max(16px,env(safe-area-inset-bottom)); width:min(760px,calc(100% - var(--ec-left) - var(--ec-right) - 38px)); margin:auto; border:1px solid var(--ec-strong); border-radius:19px; background:var(--ec-input); box-shadow:0 4px 18px var(--ec-shadow) }

  /* 版块详情、问答、项目、群组和发布页。 */
  #__next :is([class*="SectionCard_card__"],.app-sider .ant-card,.group-info-wrapper,.group-sm-wrapper) { padding:0; background:var(--ec-raised)!important; color:var(--ec-fg); border:1px solid var(--ec-line)!important; border-radius:13px; box-shadow:none; overflow:hidden }
  #__next :is([class*="SectionCard_head__"],[class*="SectionCard_body__"],[class*="SectionCard_title__"],[class*="CategoryCard_stack__"],[class*="QaFeedCard_body__"],.sider-post-job,.sider-jobs-summary) { color:var(--ec-secondary); background:transparent; border-color:var(--ec-line) }
  #__next [class*="SectionCard_title__"]::before { background:var(--ec-dim) }
  #__next [data-ec-aside] :is(.posts-summary,[class*="NewPostCard_summaryRow__"]>div,[class*="QaFeedCard_fd__"],.ant-menu-item,.ant-menu-item a,[class*="QaRulesCard_ruleQ__"],[class*="QaRulesCard_ruleA__"]) { background:none; color:var(--ec-secondary); border-color:var(--ec-line) }
  #__next [data-ec-aside] :is(.posts-summary-count,.count,.posts-summary-title,[class*="SectionCard_title__"],.user-info-box h3) { color:var(--ec-fg)!important }
  #__next [data-ec-aside] :is(a,span,div,li)[style*="background-color: white"], #__next [data-ec-aside] :is(a,span,div,li)[style*="background: white"] { background:var(--ec-chip)!important; color:var(--ec-secondary)!important }
  #__next [data-ec-aside] [class*="SuggestItem_item__"] { color:var(--ec-secondary); background:var(--ec-soft); border-radius:8px }
  #__next [data-ec-aside] [class*="SuggestItem_item__"]:hover { background:var(--ec-hover) }
  #__next [data-ec-aside] [class*="SuggestItem_item__"] a { color:var(--ec-secondary) }
  #__next [data-ec-aside] :is([class*="SiderNavigationCard_badge__"],[class*="WechatGroupCard_isOn__"],[class*="WechatGroupCard_text__"]) { color:var(--ec-fg) }
  #__next [data-ec-aside] :is([class*="SectionCard_head__"],[class*="SiderNavigationCard_item__"])::after, #__next [class*="NewPostCard_divider__"] { background:var(--ec-line) }
  #__next [data-ec-aside] .user-resume-link { background:var(--ec-tint); border:0 }
  #__next [data-ec-aside] .user-resume-link-text { color:var(--ec-accent) }
  #__next [data-ec-aside] .ant-menu-item-selected { background:var(--ec-tint); border-radius:7px }
  #__next [data-ec-aside] .ant-menu-item-selected a { color:var(--ec-accent)!important }
  #__next :is([class*="qa_page__"],[class*="projects_page__"],[class*="qa_main__"],[class*="projects_main__"],[class*="qa_layout__"],[class*="projects_layout__"]) { display:block!important; width:100%; min-width:0; margin:0; padding:0; color:var(--ec-fg); background:none }
  #__next :is([class*="qa_hero__"],[class*="projects_hero__"],[class*="projects_card__"],[class*="qa_list__"],[class*="projects_fcard__"],[class*="projects_lcard__"]) { background:none; color:var(--ec-fg); border:0; box-shadow:none; padding:0; margin:0 0 18px }
  #__next :is([class*="qa_heroT__"],[class*="projects_heroT__"],[class*="projects_q__"]) { color:var(--ec-fg); font-size:21px; background:none }
  #__next :is([class*="qa_heroS__"],[class*="projects_heroS__"],[class*="qa_catsK__"],[class*="qa_stats__"],[class*="projects_heroN__"],[class*="projects_fbL__"],[class*="qa_qbD__"],[class*="projects_colD__"],[class*="projects_secN__"]) { color:var(--ec-dim) }
  #__next :is([class*="qa_stats__"],[class*="projects_heroN__"]) :is(span,b,div,a) { background:none; color:var(--ec-secondary); border-color:var(--ec-line) }
  #__next :is([class*="qa_chip__"],[class*="projects_chip__"],[class*="qa_colTab__"],[class*="projects_colTab__"]) { background:var(--ec-chip); color:var(--ec-secondary); border:0; border-radius:8px; min-height:27px; padding:4px 10px; font-size:12.5px }
  #__next :is([class*="qa_chipActive__"],[class*="projects_chipActive__"],[class*="qa_colTabOn__"],[class*="projects_colTabOn__"]) { color:var(--ec-accent); background:var(--ec-tint) }
  #__next :is([class*="qa_qbT__"],[class*="projects_secT__"],[class*="projects_colT__"],[class*="projects_lrName__"],[class*="projects_pcName__"],[class*="QaCard_qaQT__"]) { color:var(--ec-fg); background:none }
  #__next :is([class*="qa_colTabs__"],[class*="projects_colTabs__"],[class*="qa_cats__"],[class*="projects_fbRow__"],[class*="projects_secH__"],[class*="projects_colH__"],[class*="qa_qbH__"]) { background:none; border-color:var(--ec-line) }
  #__next :is([class*="qa_stats__"],[class*="projects_heroN__"]) { background:var(--ec-raised); border:1px solid var(--ec-line); max-width:100% }
  #__next [class*="qa_line__"], #__next [class*="qa_qb__"]::before { background:var(--ec-line) }
  #__next :is([class*="qa_qbT__"],[class*="projects_secT__"])::before { background:var(--ec-dim) }
  #__next [class*="projects_avatarLine__"] { color:var(--ec-accent); background:var(--ec-tint) }
  #__next :is([class*="QaCard_qaQ__"],[class*="projects_pcard__"],[class*="projects_lr__"]) { background:none; border:1px solid var(--ec-line); border-radius:11px; color:var(--ec-fg); box-shadow:none; min-width:0; padding:14px; height:auto }
  #__next :is([class*="QaCard_qaQ__"],[class*="projects_pcard__"],[class*="projects_lr__"]):hover { background:var(--ec-raised); border-color:var(--ec-strong) }
  #__next :is([class*="QaCard_qaQM__"],[class*="QaCard_qaQN__"],[class*="QaCard_qaQN2__"],[class*="projects_lrIntro__"],[class*="projects_lrNum__"],[class*="projects_lrRk__"],[class*="projects_pcQ__"],[class*="projects_pcMeta__"]) { color:var(--ec-dim); background:none }
  #__next :is([class*="projects_lrNum__"],[class*="projects_pcMeta__"]) :is(b,i,span,em) { color:inherit }
  #__next :is([class*="QaCard_qaSt__"],[class*="projects_flag__"]) { background:var(--ec-chip); color:var(--ec-secondary) }
  #__next [class*="QaCard_qaStOk__"] { background:color-mix(in srgb,var(--ec-good) 10%,transparent); color:var(--ec-good) }
  #__next [class*="projects_lr__"] { margin:3px 0; padding:10px 8px; border-color:transparent; border-bottom-color:var(--ec-soft) }
  #__next [class*="projects_pgrid__"] { grid-template-columns:repeat(auto-fit,minmax(min(270px,100%),1fr)); gap:12px }
  #__next :is(.group-info-wrapper,.group-sm-wrapper) { padding:15px; background:var(--ec-raised); height:100% }
  #__next :is(.group-info-wrapper,.group-sm-wrapper) :is(pre,.group-desc,.ant-typography,.ant-space-item) { color:var(--ec-secondary); background:none; border-color:var(--ec-line) }
  #__next :is(.group-info-wrapper,.group-sm-wrapper) .ant-space-item { max-width:100%; overflow-wrap:anywhere }
  #__next .app-content .ant-row > .ant-col:has(.group-sm-wrapper,.group-info-wrapper) { flex:1 0 min(335px,100%); max-width:100% }
  #__next :is(.group-info-wrapper,.group-sm-wrapper) :is(.group-type,.group-type-new,.group-type-pay,.ant-tag) { background:var(--ec-chip)!important; color:var(--ec-secondary)!important; border-color:var(--ec-line)!important }
  #__next :is(.group-info-wrapper,.group-sm-wrapper) :is(.group-type,.group-type-new,.group-type-pay) span { color:var(--ec-secondary)!important }
  #__next .app-content .group-info-wrapper { padding:14px!important }
  #__next .app-content .group-sm-wrapper { padding:9px!important }
  #__next .app-content .line-height-40 > span { background:var(--ec-chip); color:var(--ec-secondary); border:1px solid var(--ec-line); border-radius:7px }
  #__next .app-content .line-height-40 > span:is(:hover,.selected) { color:var(--ec-accent); background:var(--ec-tint); border-color:var(--ec-tint) }
  #__next .ant-alert-warning { color:var(--ec-dim); background:var(--ec-soft); border:1px solid var(--ec-line); border-radius:8px }
  #__next .ant-alert-warning .ant-alert-message { color:var(--ec-secondary) }
  #__next .ant-btn-compact-first-item { border-radius:9px 0 0 9px!important }
  #__next .ant-btn-compact-last-item { border-radius:0 9px 9px 0!important; border-left:1px solid var(--ec-faint)!important }
  html[data-edc=edit] #__next .page-title { font-size:22px; background:none; color:var(--ec-fg); border:0; margin:0 0 24px }
  #__next :is(.ant-select-selector,.ant-input,.ant-input-affix-wrapper,.ant-input-group-addon,.ant-radio-button-wrapper) { background:var(--ec-input)!important; color:var(--ec-fg)!important; border-color:var(--ec-strong)!important; border-radius:8px; box-shadow:none }
  #__next .ant-input::placeholder, #__next :is(.ant-select-selection-placeholder,.ant-select-arrow,.ant-input-show-count-suffix) { color:var(--ec-faint) }
  #__next .ant-radio-button-wrapper-checked { color:var(--ec-accent)!important; border-color:var(--ec-accent)!important }
  @media (max-width:900px) {
    html[data-edc] { --ec-gutter:23px }
    #edc-shell .edc-rail { box-shadow:10px 0 38px var(--ec-shadow) }
    #edc-shell .edc-grip { display:none }
  }
  @media (max-width:600px) {
    html[data-edc] { --ec-gutter:15px; --ec-h:45px }
    html[data-edc=feed] { --ec-dock:91px }
    #__next > div:has(> .app-header) { padding-top:calc(var(--ec-h) + 13px)!important }
    #edc-shell .edc-bar { padding:0 7px; gap:0 }
    #edc-shell .edc-bar :is([data-act=focus],.edc-crumb>a svg,.edc-count) { display:none!important }
    #edc-shell .edc-crumb { margin:0 5px; gap:6px; font-size:12px }
    #edc-shell .edc-crumb>a { max-width:min(7em,28vw); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:block }
    #edc-shell .edc-tab { font-size:11px; padding:0 9px; gap:5px }
    #__next .post-item { gap:7px; padding:12px 7px; margin:0 -7px; min-height:63px; align-items:flex-start }
    #__next .post-item::before { margin-top:7px }
    #__next .post-item h2.post-title { flex-wrap:nowrap; font-size:14px; margin:0 0 4px }
    #__next .post-item h2.post-title a, #__next .post-item div.post-title { display:-webkit-box!important; -webkit-line-clamp:2; -webkit-box-orient:vertical; white-space:normal; overflow-wrap:anywhere }
    #__next .post-item .pi-promo { display:none }
    #__next .post-item .extra { align-self:center; font-size:11.5px; min-width:24px }
    #__next .post-item .extra .badge:not(:empty)::after { content:'' }
    #__next .post-item .extra:not(:has(.badge:not(:empty)))::before { content:'0' }
    #__next .post-item .meta-info { font-size:11.5px }
    #__next .ant-row:has(> .ant-col [class*="PostList_title__"]) { margin-bottom:9px }
    #__next [class*="PostList_title__"]:not([data-ec-title]), #__next [class*="PostList_title__"][data-ec-title]::after { font-size:18px!important }
    #__next .ant-row:has(> .ant-col [class*="PostList_title__"]) > .ant-col:last-child > span:first-child { display:none }
    #__next .container-header .ant-col[style*="80px"] { flex:0 0 64px!important }
    #__next .post-detail-title { max-width:100%; font-size:16px }
    #__next .post-detail-title + .meta-info { font-size:11.5px; gap:4px; margin-bottom:17px!important }
    #__next .comment-list .extra:not(:empty) { margin-left:10px; padding-left:12px }
    #__next #comments-list-card .comments-total { display:none }
    #__next .comment-list [class*="CommentActionBar_cbar__"] { gap:10px }
    #edc-shell .edc-search:not(.float) { display:flex; align-items:center; min-height:53px; padding:4px 9px 4px 3px!important }
    #edc-shell .edc-search:not(.float) .edc-searchbar { padding:0; gap:4px }
    #edc-shell .edc-search:not(.float) :is(.edc-hint,.edc-kind) { display:none }
    #edc-shell .edc-search input { padding:0 8px 0 12px; font-size:16px; flex:1; min-width:0 }
    #edc-shell .edc-search:not(.float), #edc-shell .edc-reopen, #foot-coment-form { width:calc(100% - 20px)!important; bottom:max(10px,env(safe-area-inset-bottom))!important }
    #edc-shell .edc-minimize { left:18px; bottom:calc(max(10px,env(safe-area-inset-bottom)) + 10px) }
    #__next #foot-coment-form .rc-md-navigation .button-wrap .button { width:21px; margin:0 1px }
    #__next #foot-coment-form .rc-md-editor .section-container { font-size:16px }
    #__next :is([class*="qa_hero__"],[class*="projects_hero__"]) { flex-wrap:wrap; gap:10px }
    #__next :is([class*="qa_heroT__"],[class*="projects_heroT__"],[class*="projects_q__"]) { font-size:18px }
  }
  @media (prefers-reduced-motion:reduce) { #edc-shell * { transition:none!important } }
  `;

  const style = document.createElement('style');
  style.id = 'edc-styles';
  style.textContent = css;
  const shell = document.createElement('div');
  shell.id = 'edc-shell';
  const find = selector => $(selector, shell);
  const all = selector => $$(selector, shell);
  const grip = which => `<div class="edc-grip" data-resize="${which}" tabindex="0" role="separator" aria-orientation="vertical" aria-label="调整${which === 'rail' ? '导航栏' : '右侧面板'}宽度" title="拖动调整宽度，双击恢复默认"></div>`;
  const group = (id, label) => `<div class="edc-group" data-group="${id}">
    <button class="edc-group-head" type="button" data-act="group" aria-controls="edc-${id}" aria-expanded="true">${label}${icon('down')}</button>
    <div id="edc-${id}" class="edc-${id}"></div></div>`;
  shell.innerHTML = `
    <div class="edc-scrim" hidden></div>
    <aside class="edc-rail" aria-label="电鸭导航">
      <div class="edc-tools">
        ${button('rail', '收起侧栏', 'sidebar')}${button('back', '后退', 'left')}${button('forward', '前进', 'right')}
        <span class="edc-grow"></span>${button('theme', '切换浅色', 'sun')}
      </div>
      <div class="edc-brand">
        <button type="button" class="edc-wordmark" data-act="brand" title="外观和视图">Codex ${icon('down')}</button>
        <span class="edc-grow"></span>${button('search', `搜索电鸭 (${shortcut})`, 'search')}
        <a class="edc-ib" data-account href="/messages" title="我的消息" aria-label="我的消息">${icon('bell')}</a>
      </div>
      <nav class="edc-nav" aria-label="社区频道">
        ${link(askPath, '发起提问', 'pencil')}
        ${channels.map(([href, label, glyph]) => link(href, label, glyph)).join('')}
        ${group('categories', '版块')}${group('recent', '最近阅读')}${group('suggestions', '精选问答')}
      </nav>
      <div class="edc-bottom">${button('settings', '外观和设置', 'more')}</div>
      ${grip('rail')}
    </aside>
    <div class="edc-bar" role="navigation" aria-label="阅读工具栏">
      ${button('rail', '展开侧栏', 'sidebar')}${button('back', '后退', 'left')}
      <div class="edc-crumb"><a href="/">${icon('folder')}<span>电鸭社区</span></a><span class="edc-sep">/</span>
        <button class="edc-cut" data-act="top" type="button"></button></div>
      <button type="button" class="edc-filters" data-act="filters" hidden>${icon('filter')}<span class="edc-cut">筛选</span></button>
      <button type="button" class="edc-count" data-act="comments" hidden></button>
      ${button('search', '搜索电鸭', 'search')}${button('focus', '专注阅读', 'focus')}
      ${button('panel', '切换右侧面板', 'panel')}${button('options', '更多操作', 'more')}
    </div>
    <aside class="edc-panel" aria-label="右侧面板" hidden>
      <div class="edc-tabs">
        <button type="button" class="edc-tab" data-act="source" title="本页使用的读取代码"><b>JS</b><span>feed.js</span></button>
        <button type="button" class="edc-tab" data-act="data" title="当前页面的数据"><b>{ }</b>data.json</button>
        <button type="button" class="edc-tab" data-act="info" title="电鸭社区信息">${icon('info')}社区</button>
        <span class="edc-grow"></span>${button('panel', '关闭右侧面板', 'close')}
      </div>
      <div class="edc-codehead"><span>eleduck</span>${icon('right')}<span class="edc-section edc-cut"></span>${icon('right')}<span class="edc-file"></span><span class="edc-grow"></span>
        ${button('wrap', '自动换行', 'wrap')}${button('copy-code', '复制内容', 'copy')}
      </div>
      <div class="edc-code" tabindex="0" aria-label="代码预览"></div>
      <div class="edc-status">${icon('code')}<span>JavaScript</span><span class="edc-grow"></span><span>UTF-8</span><span>LF</span></div>
      ${grip('panel')}
    </aside>
    <form class="edc-search" role="search" action="/search" hidden>
      <input type="search" name="keyword" placeholder="搜索电鸭社区…" aria-label="搜索电鸭社区" autocomplete="off" required>
      <div class="edc-searchbar">
        ${button('create', '新建', 'plus')}
        <button class="edc-kind" data-act="scope" type="button" title="选择搜索范围">${icon('globe')}全站搜索${icon('down')}</button>
        <span class="edc-hint">${shortcut}</span>
        <button class="edc-send" type="submit" title="搜索" aria-label="搜索" disabled>${icon('up')}</button>
      </div>
    </form>
    ${button('minimize', '收起编辑器，保留输入', 'down', 'edc-minimize')}
    <button type="button" class="edc-reopen" data-act="reopen" hidden>${icon('pencil')}<span class="edc-cut">继续写评论…</span></button>
    <div class="edc-pop" role="group" aria-label="操作菜单" hidden></div>
    <div class="edc-toast" role="status" hidden></div>`;

  const rail = find('.edc-rail');
  const bar = find('.edc-bar');
  const panel = find('.edc-panel');
  const pop = find('.edc-pop');
  const search = find('.edc-search');
  const input = find('.edc-search input');
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const folds = new Set();
  const expanded = new Set();
  let current = '', page = '', section = '', routeTitle = '', sidebar = null;
  let active = false, focused = false, drawer = '', floating = false, mini = false;
  let rows = [], post = null, listing = [], code = '', codeIdentity = '', editor = null;
  let popTrigger = null, toastTimer = 0, updateId = 0, treeKey = '', navScroll = 0;
  let pageFilter = false, filtersOpen = null, lastRemembered = '';
  const narrow = () => innerWidth <= 900;
  const overlayPanel = () => innerWidth < 1120;
  const shortPath = () => location.pathname.replace(/\/$/, '') || '/';
  const matchPage = path => {
    if (postPath.test(path)) return 'post';
    if (path === '/posts/new') return 'edit';
    if (['/', '/jobs-channel', '/follows', '/search'].includes(path) || /^\/categories\/\d+$/.test(path)) return 'feed';
    if (['/qa', '/projects', '/groups'].includes(path)) return 'explore';
    return '';
  };
  const show = (node, visible) => { node.hidden = !visible; };
  function labelButton(el, title, glyph) {
    if (el.title === title) return;
    el.title = title;
    el.setAttribute('aria-label', title);
    el.innerHTML = icon(glyph);
  }
  function toast(message) {
    const node = find('.edc-toast');
    clearTimeout(toastTimer);
    node.textContent = message;
    show(node, true);
    toastTimer = setTimeout(() => show(node, false), 2300);
  }
  function applyMode() {
    const dark = prefs.mode === 'system' ? systemTheme.matches : prefs.mode === 'dark';
    root.dataset.ecMode = dark ? 'dark' : 'light';
    labelButton(find('[data-act=theme]'), dark ? '切换浅色' : '切换深色', dark ? 'sun' : 'moon');
  }
  function applyAside(enabled) {
    const old = $('[data-ec-aside]');
    if (old && (!enabled || old !== sidebar)) old.removeAttribute('data-ec-aside');
    if (sidebar && enabled && !sidebar.hasAttribute('data-ec-aside')) sidebar.setAttribute('data-ec-aside', '');
  }
  function sizeLimits(which) {
    if (which === 'rail') return [212, Math.min(380, innerWidth * .33)];
    return [328, Math.min(800, innerWidth - (rail.hidden ? 0 : parseInt(root.style.getPropertyValue('--ec-rail'))) - 488)];
  }
  function updateFilters() {
    const filters = find('.edc-filters');
    const links = page === 'feed' ? $$('.container-header [class*="BorderedLink_link__"]:not([data-ec-categories] *)') : [];
    show(filters, links.length > 0);
    const open = filtersOpen ?? innerWidth > 740;
    root.toggleAttribute('data-ec-hide-filters', links.length > 0 && !open);
    if (!links.length) return;
    const selected = links.filter(a => a.matches('[class*="BorderedLink_active__"]') && text(a) !== '全部').map(text);
    const label = open ? '收起筛选' : '展开筛选';
    filters.setAttribute('aria-expanded', String(open));
    filters.setAttribute('aria-label', label);
    filters.title = [label, ...selected].join(' · ');
    filters.classList.toggle('has-filter', !!selected.length);
    $('span', filters).textContent = selected.length ? selected.join(' · ') : '筛选';
  }
  function layout() {
    if (!active) return;
    const mobile = narrow(), overlay = overlayPanel();
    const showRail = drawer === 'rail' || (!mobile && !focused && prefs.rail);
    const showPanel = drawer === 'panel' || (!overlay && !focused &&
      (prefs.panel === 'on' || (prefs.panel === 'auto' && innerWidth >= 1260 && page !== 'edit' && page !== 'explore')));
    const rw = mobile ? Math.min(298, innerWidth - 44) : Math.round(clamp(prefs.railWidth || innerWidth * .186, ...sizeLimits('rail')));
    show(rail, showRail);
    root.style.setProperty('--ec-rail', `${rw}px`);
    const pw = overlay ? Math.min(470, innerWidth) : Math.round(clamp(prefs.panelWidth || innerWidth * .31, ...sizeLimits('panel')));
    root.style.setProperty('--ec-panel', `${pw}px`);
    root.style.setProperty('--ec-left', showRail && !mobile ? `${rw}px` : '0px');
    root.style.setProperty('--ec-right', showPanel && !overlay ? `${pw}px` : '0px');
    root.toggleAttribute('data-ec-rail', showRail);
    show(panel, showPanel);
    show(find('.edc-scrim'), !!drawer || floating);
    show($('[data-act=rail]', bar), !showRail || mobile);
    show($('[data-act=back]', bar), !showRail && page !== 'feed');
    show($('[data-act=search]', bar), !showRail || page !== 'feed');
    labelButton($('[data-act=focus]', bar), focused ? '恢复布局' : '专注阅读', focused ? 'restore' : 'focus');
    $('[data-act=panel]', bar).setAttribute('aria-pressed', String(showPanel));
    show($('.edc-grip', panel), !overlay);
    for (const el of all('.edc-grip')) {
      const which = el.dataset.resize;
      const [low, high] = sizeLimits(which);
      el.setAttribute('aria-valuemin', Math.round(low));
      el.setAttribute('aria-valuemax', Math.round(high));
      el.setAttribute('aria-valuenow', which === 'rail' ? rw : pw);
    }
    applyAside(showPanel && prefs.tab === 'info' && !!sidebar);
  }

  // Chromium 会把当前鼠标事件的 ⌘ / Ctrl 修饰键解释为新标签。
  // 移到紧接着的任务中请求独立窗口，此时用户激活仍然有效。
  function newWindow(url) {
    const width = Math.min(1420, Math.round(screen.availWidth * .91));
    const height = Math.min(1080, Math.round(screen.availHeight * .9));
    const left = Math.round((screen.availLeft || 0) + (screen.availWidth - width) / 2);
    const top = Math.round((screen.availTop || 0) + (screen.availHeight - height) / 2);
    const features = `popup=yes,resizable=yes,scrollbars=yes,width=${width},height=${height},left=${left},top=${top}`;
    const child = window.open(url.href, '_blank', features);
    if (!child) return toast('浏览器拦截了新窗口，请允许电鸭打开弹出式窗口');
    child.opener = null;
  }
  function navigate(url) {
    const dest = new URL(url, location.href);
    if (!/^https?:$/.test(dest.protocol)) return;
    closeLayers();
    if (dest.href === location.href) { window.scrollTo(0, 0); return; }
    const router = window.next?.router;
    if (dest.origin === location.origin && router?.push) {
      rememberPosition();
      const path = dest.pathname + dest.search + dest.hash;
      router.push(path).catch(error => { if (!error?.cancelled) location.assign(dest.href); });
    } else location.assign(dest.href);
  }
  function followClick(event) {
    if (!active || event.defaultPrevented || event.button !== 0 || event.altKey) return;
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('#edc-shell, #__next')) return;
    const row = target.closest('.post-item');
    let anchor = target.closest('a[href]');
    if (!anchor && row && !target.closest('button,input,label,select,textarea,[role=button],[contenteditable=true],.aside')) {
      if (window.getSelection()?.type === 'Range') return;
      anchor = $('h2.post-title a[href]', row);
    }
    if (!anchor || anchor.hasAttribute('download') || !anchor.getAttribute('href')?.trim()) return;
    if (!/^https?:$/.test(anchor.protocol)) return;
    const url = new URL(anchor.href);
    const separate = event.metaKey || event.ctrlKey;
    const inApp = shell.contains(anchor) || (url.origin === location.origin &&
      (postPath.test(url.pathname) || (row && anchor.matches('h2.post-title a'))));
    if (!separate && (!inApp || event.shiftKey || anchor.getAttribute('href').startsWith('#'))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (separate) setTimeout(() => newWindow(url), 0);
    else navigate(url);
  }

  // 返回列表时按浏览器历史条目恢复，而非按 URL 共用一个位置。
  const positions = new Map();
  let pendingPosition = null;
  function rememberPosition() {
    const id = history.state?.key;
    if (!active || !id || !['feed', 'explore'].includes(page)) return;
    positions.set(id, { y: scrollY, path: current });
    if (positions.size > 60) positions.delete(positions.keys().next().value);
  }
  function restorePosition() {
    if (pendingPosition?.path !== current || location.hash) return;
    const y = pendingPosition.y;
    if (!rows.length && page === 'feed' && y > 0) return;
    pendingPosition = null;
    const path = current;
    requestAnimationFrame(() => {
      if (active && current === path) window.scrollTo({ top: y, behavior: 'instant' });
    });
  }

  function syncCategories() {
    const follows = $('.container-header a[href="/follows"]');
    if (!follows) return;
    const group = follows.closest('.ant-space-item,.category-navs') || follows.closest('.ant-row')?.parentElement;
    if (!group) return;
    group.setAttribute('data-ec-categories', '');
    const found = $$('a[href^="/categories/"]', group);
    if (!found.length) return;
    categories.clear();
    for (const a of found) {
      const name = text(a).replace(/(?:HOT|NEW)$/i, '').trim();
      if (name && /^\/categories\/\d+$/.test(a.pathname)) categories.set(a.pathname, name);
    }
  }
  function paintTree(force = false) {
    const suggestions = $$('[class*="QaRecommendations_wrap__"] a[href^="/posts/"]').map(a => ({
      path: a.pathname, title: text($('[class*="QaCard_qaQT__"]', a))
    })).filter(item => item.title);
    const pool = new Map();
    for (const item of [...recent, ...rows]) {
      if (!item.channel || !postPath.test(item.path)) continue;
      if (!pool.has(item.channel)) pool.set(item.channel, new Map());
      pool.get(item.channel).set(item.path, item);
    }
    const signature = JSON.stringify([current, [...categories], rows.map(t => [t.path, t.title]), suggestions, recent]);
    if (!force && treeKey === signature) return;
    treeKey = signature;
    const nav = find('.edc-nav');
    const previous = nav.scrollTop;
    const itemLink = item => link(item.path, item.title);
    find('.edc-categories').innerHTML = [...categories].map(([path, name]) => {
      const children = [...(pool.get(path)?.values() || [])].slice(0, 4);
      const open = children.length && expanded.has(path);
      const toggle = children.length ? `<button type="button" class="edc-ib" data-act="folder" data-folder="${path}" aria-label="${open ? '收起' : '展开'}${esc(name)}" aria-expanded="${!!open}">${icon(open ? 'down' : 'right')}</button>` : '';
      return `<div class="edc-node">${link(path, name, open ? 'folderOpen' : 'folder')}${toggle}</div>` +
        (open ? `<div class="edc-children">${children.map(itemLink).join('')}</div>` : '');
    }).join('');
    find('.edc-recent').innerHTML = recent.map(itemLink).join('');
    find('.edc-suggestions').innerHTML = suggestions.slice(0, 6).map(itemLink).join('');
    for (const wrapper of all('.edc-group')) {
      const id = wrapper.dataset.group;
      const inner = wrapper.lastElementChild;
      show(wrapper, !!inner.childElementCount);
      show(inner, !folds.has(id));
      wrapper.firstElementChild.setAttribute('aria-expanded', String(!folds.has(id)));
    }
    for (const a of $$('a[href]', nav)) {
      const selected = a.pathname === shortPath() || (page === 'post' && a.pathname === post?.channel);
      if (selected) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    nav.scrollTop = previous || navScroll;
  }
  function rememberPost() {
    if (!postPath.test(post.path)) return;
    const idx = recent.findIndex(entry => entry.path === post.path);
    if (idx === 0 && recent[0].title === post.title) return;
    if (idx >= 0) recent.splice(idx, 1);
    recent.unshift({ path: post.path, title: post.title, channel: post.channel });
    recent.length = Math.min(recent.length, 8);
    save(recentKey, recent, true);
  }
  function renderCrumb() {
    const path = shortPath();
    const category = text($('.container-header [class*="BorderedLink_active__"]')).replace(/(?:hot|new)$/i, '');
    const query = new URLSearchParams(location.search);
    let parent = '电鸭社区', href = '/';
    if (page === 'post') {
      routeTitle = post?.title || '帖子详情';
      parent = post?.category || parent;
      href = post?.channel || href;
    } else if (page === 'edit') {
      routeTitle = text($('.app-content .page-title')) || '发布';
    } else if (path === '/search') {
      routeTitle = '搜索 · ' + (query.get('keyword') || '全部');
    } else {
      routeTitle = names.get(path) || categories.get(path) || category || document.title.split('|')[0].trim();
    }
    section = page === 'post' ? parent : routeTitle;
    const folder = find('.edc-crumb a');
    folder.setAttribute('href', href);
    $('span', folder).textContent = parent;
    const title = find('.edc-crumb .edc-cut');
    title.textContent = routeTitle;
    title.title = routeTitle + ' · 回到顶部';
    const count = find('.edc-count');
    const total = text($('.comments-total b'));
    show(count, page === 'post' && !!$('#comments-list-card'));
    count.textContent = total ? `${total} 评论` : '评论区';
    const heading = $('[class*="PostList_title__"]');
    if (heading) {
      if (path !== '/' && routeTitle) heading.dataset.ecTitle = routeTitle;
      else heading.removeAttribute('data-ec-title');
    }
    const account = !!$('.app-header [class*="AppHeader_me__"]');
    show(find('[data-account]'), account);
    for (const row of listing) {
      const a = $('h2.post-title a', row);
      if (a && a.title !== text(a)) a.title = text(a);
    }
  }

  const tokenPattern = /\/\/.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:function|return|const|let|of|for|if|else|continue|new|typeof|in|true|false|null|undefined)\b|\b\d+\b|[\w$]+(?=\s*\()/g;
  function highlight(line) {
    let result = '', last = 0;
    for (const match of line.matchAll(tokenPattern)) {
      const token = match[0];
      const cls = token[0] === '/' ? 'c' : /^['"]/.test(token) ? 's' : /^\d/.test(token) ? 'n' :
        /^\s*\(/.test(line.slice(match.index + token.length)) && !['if', 'for'].includes(token) ? 'f' : 'k';
      result += esc(line.slice(last, match.index)) + `<i class="edc-${cls}">${esc(token)}</i>`;
      last = match.index + token.length;
    }
    return result + esc(line.slice(last));
  }
  function paintPanel() {
    const tab = prefs.tab === 'info' && !sidebar ? 'source' : prefs.tab;
    const reader = page === 'post' ? readPost : page === 'feed' ? readThreads : readLinks;
    const filename = page === 'post' ? 'thread.js' : page === 'feed' ? 'feed.js' : 'links.js';
    find('[data-act=source] span').textContent = filename;
    show(find('[data-act=info]'), !!sidebar);
    for (const a of all('.edc-tab')) a.setAttribute('aria-pressed', String(tab === a.dataset.act));
    for (const a of all('.edc-codehead,.edc-code,.edc-status')) show(a, tab !== 'info');
    const info = !panel.hidden && tab === 'info';
    applyAside(info);
    if (panel.hidden || info) return;
    find('.edc-section').textContent = section;
    find('.edc-file').textContent = tab === 'data' ? 'data.json' : filename;
    find('.edc-status span').textContent = tab === 'data' ? 'JSON' : 'JavaScript';
    const view = find('.edc-code');
    view.classList.toggle('wrap', !!prefs.wrap);
    find('[data-act=wrap]').setAttribute('aria-pressed', String(!!prefs.wrap));
    const data = page === 'feed' ? rows : page === 'post' ? post : tab === 'data' ? readLinks() : [];
    const source = reader.toString().replace(/^  /gm, '');
    const contents = tab === 'data' ? JSON.stringify(data, null, 2) :
      `// eleduck.com${shortPath()}\n\n${source}\n\nconst ${page === 'post' ? 'thread' : 'items'} = ${reader.name}();`;
    const id = current + tab;
    if (contents === code && codeIdentity === id) return;
    if (id !== codeIdentity) { view.scrollTop = 0; view.scrollLeft = 0; }
    codeIdentity = id;
    code = contents;
    view.innerHTML = code.split('\n').map(line => `<div class="edc-line"><span>${highlight(line)}</span></div>`).join('');
  }
  function showEditor() {
    const form = page === 'post' ? $('#foot-coment-form') : null;
    if (form !== editor) { editor = form; mini = false; }
    const expanded = form && $('form', form) && !$('[class*="CommentForm_collapsed__"]', form);
    if (!expanded) mini = false;
    root.toggleAttribute('data-ec-mini', mini);
    show(find('.edc-minimize'), expanded && !mini && !$('.rc-md-editor.full', form));
    show(find('.edc-reopen'), mini);
    if (mini) find('.edc-reopen span').textContent = $('textarea', form)?.value.trim() || '继续写评论…';
  }
  function setMini(value) {
    mini = value;
    showEditor();
    if (!mini) $('#foot-coment-form textarea')?.focus({ preventScroll: true });
  }
  function filterRows() {
    const term = input.value.trim().toLocaleLowerCase();
    let count = 0;
    for (const el of listing) {
      const skip = !!(pageFilter && term && !text(el).toLocaleLowerCase().includes(term));
      el.toggleAttribute('data-ec-filtered', skip);
      if (!skip) count++;
    }
    find('.edc-send').disabled = !term;
    find('.edc-hint').textContent = pageFilter ? `${count} / ${listing.length}` : shortcut;
  }
  function setScope(local) {
    pageFilter = local;
    const scope = find('.edc-kind');
    scope.innerHTML = icon(local ? 'layers' : 'globe') + (local ? '筛选本页' : '全站搜索') + icon('down');
    input.placeholder = local ? '按标题、作者或版块筛选本页…' : '搜索电鸭社区…';
    filterRows();
  }
  function openSearch() {
    closeLayers();
    floating = page !== 'feed';
    search.classList.toggle('float', floating);
    show(search, true);
    show(find('.edc-kind'), !floating && !!rows.length);
    layout();
    input.focus({ preventScroll: true });
    input.select();
  }
  function closePop(restore = false) {
    show(pop, false);
    if (popTrigger) {
      popTrigger.removeAttribute('aria-expanded');
      if (restore && popTrigger.isConnected) popTrigger.focus({ preventScroll: true });
      popTrigger = null;
    }
  }
  function closeLayers() {
    closePop();
    if (drawer || floating) {
      drawer = '';
      floating = false;
      search.classList.remove('float');
      show(search, page === 'feed');
      layout();
    }
  }
  function toggleSide(which) {
    const overlay = which === 'rail' ? narrow() : overlayPanel();
    const hidden = (which === 'rail' ? rail : panel).hidden;
    closeLayers();
    if (overlay) drawer = hidden ? which : '';
    else {
      focused = false;
      if (which === 'rail') prefs.rail = hidden;
      else prefs.panel = hidden ? 'on' : 'off';
      persist();
    }
    layout();
    paintPanel();
  }
  const recruiter = () => $$('.app-sider button,.mobile-fab button').find(b => /^(我要找人|找人)$/.test(text(b)));
  function menu(trigger, action) {
    if (popTrigger === trigger) return closePop(true);
    closePop();
    const option = (act, name, glyph, hint = '') => `<button class="edc-item" type="button" data-act="${act}">${icon(glyph)}<span>${name}</span>${hint ? `<kbd>${hint}</kbd>` : ''}</button>`;
    const create = link(askPath, '发起提问', 'pencil') + (recruiter() ? option('recruit', '我要找人', 'case') : link('/jobs-channel', '工作机会', 'case'));
    const settings = option('theme', root.dataset.ecMode === 'dark' ? '切换浅色' : '切换深色', root.dataset.ecMode === 'dark' ? 'sun' : 'moon') +
      option('system', '跟随系统', prefs.mode === 'system' ? 'check' : 'terminal') +
      option('native', '切回电鸭原版', 'globe');
    let content;
    if (action === 'create') content = create;
    else if (action === 'scope') content = option('global', '全站搜索', pageFilter ? 'globe' : 'check') + option('local', '筛选本页', pageFilter ? 'check' : 'layers');
    else if (action === 'options') {
      content = option('search', '搜索电鸭', 'search', shortcut) + option('copy-link', '复制链接', 'link') + option('window', '在新窗口打开', 'window') +
        (sidebar ? option('open-info', shortPath() === '/groups' ? '群组分类' : '社区信息', 'info') : '') + '<hr>' + create + '<hr>' + settings;
    } else {
      content = option('focus', focused ? '恢复布局' : '专注阅读', focused ? 'restore' : 'focus') +
        option('panel', panel.hidden ? '展开右侧面板' : '收起右侧面板', 'panel') +
        (recent.length ? option('clear-recent', '清空最近阅读', 'clock') : '') + '<hr>' + settings;
    }
    pop.innerHTML = content;
    popTrigger = trigger;
    trigger.setAttribute('aria-expanded', 'true');
    show(pop, true);
    const b = trigger.getBoundingClientRect();
    const w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = `${clamp(b.left > innerWidth / 2 ? b.right - w : b.left, 8, innerWidth - w - 8)}px`;
    pop.style.top = `${clamp(b.bottom + h + 10 < innerHeight ? b.bottom + 5 : b.top - h - 5, 8, innerHeight - h - 8)}px`;
  }
  async function copy(value) {
    try { await navigator.clipboard.writeText(value); toast('已复制'); }
    catch { toast('无法访问剪贴板，请检查浏览器权限'); }
  }
  function handleAction(event) {
    if (event.target === find('.edc-scrim')) { closeLayers(); return; }
    const el = event.target.closest('[data-act]');
    if (!el || !shell.contains(el)) return;
    const action = el.dataset.act;
    if (['options', 'settings', 'brand', 'scope', 'create'].includes(action)) return menu(el, action);
    closePop();
    switch (action) {
      case 'rail': case 'panel': toggleSide(action); break;
      case 'theme': case 'system':
        prefs.mode = action === 'system' ? 'system' : root.dataset.ecMode === 'dark' ? 'light' : 'dark';
        applyMode(); persist(); break;
      case 'back':
        if (history.length > 1) history.back();
        else navigate(post?.channel || '/');
        break;
      case 'forward': history.forward(); break;
      case 'search': openSearch(); break;
      case 'focus': closeLayers(); focused = !focused; layout(); paintPanel(); break;
      case 'filters':
        filtersOpen = el.getAttribute('aria-expanded') !== 'true';
        updateFilters();
        if (filtersOpen) window.scrollTo(0, 0);
        break;
      case 'comments': $('#comments-list-card')?.scrollIntoView({ block: 'start' }); break;
      case 'top': window.scrollTo(0, 0); break;
      case 'group': {
        const wrapper = el.parentElement, id = wrapper.dataset.group;
        if (folds.has(id)) folds.delete(id); else folds.add(id);
        show(wrapper.lastElementChild, !folds.has(id));
        el.setAttribute('aria-expanded', String(!folds.has(id)));
        break;
      }
      case 'folder': {
        const path = el.dataset.folder;
        if (expanded.has(path)) expanded.delete(path); else expanded.add(path);
        paintTree(true);
        if (event.detail === 0) find(`[data-folder="${path}"]`)?.focus({ preventScroll: true });
        break;
      }
      case 'clear-recent': recent.length = 0; save(recentKey, [], true); paintTree(true); break;
      case 'source': case 'data': case 'info': case 'open-info':
        prefs.tab = action === 'open-info' ? 'info' : action;
        if (panel.hidden) toggleSide('panel');
        paintPanel(); persist(); break;
      case 'wrap': prefs.wrap = !prefs.wrap; paintPanel(); persist(); break;
      case 'copy-link': copy(location.href); break;
      case 'copy-code': copy(code); break;
      case 'window': newWindow(new URL(location.href)); break;
      case 'global': case 'local': setScope(action === 'local'); input.focus({ preventScroll: true }); break;
      case 'minimize': setMini(true); break;
      case 'reopen': setMini(false); break;
      case 'native': prefs.native = true; persist(); synchronize(); break;
      case 'recruit': closeLayers(); recruiter()?.click(); break;
    }
  }
  function submitSearch(event) {
    event.preventDefault();
    const term = input.value.trim();
    if (!term) { input.focus(); return; }
    if (pageFilter) {
      const hit = listing.find(row => !row.hasAttribute('data-ec-filtered'));
      if (hit) {
        hit.scrollIntoView({ block: 'center' });
        $('h2 a', hit)?.focus({ preventScroll: true });
      } else toast('本页没有匹配的帖子');
    } else {
      const url = new URL('/search', location.origin);
      url.searchParams.set('keyword', term);
      navigate(url);
    }
  }
  function handleKeys(event) {
    if (!active || event.isComposing || event.defaultPrevented) return;
    if ($('.ReactModal__Content--after-open,.ant-modal-wrap:not([style*="display: none"]),.ant-image-preview-wrap:not([style*="display: none"])')) return;
    const editing = event.target instanceof Element && event.target.closest('textarea,input,select,[contenteditable=true],[role=textbox]');
    if (event.key === 'Escape') {
      if (!pop.hidden) closePop(true);
      else if (drawer || floating) closeLayers();
      else if (event.target === input) { input.value = ''; filterRows(); input.blur(); }
      else if (editor?.contains(event.target) && !find('.edc-minimize').hidden) setMini(true);
      else if (focused && !editing) { focused = false; layout(); paintPanel(); }
      else return;
    } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !event.shiftKey && !event.altKey && (!editing || event.target === input)) {
      openSearch();
    } else if (!pop.hidden && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      const items = $$('.edc-item', pop);
      const index = items.indexOf(document.activeElement);
      const next = index === -1 ? (event.key === 'ArrowUp' ? items.length - 1 : 0) : (index + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
      items[next].focus();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }
  function resize(which, width) {
    const prop = `${which}Width`;
    if (width === null) delete prefs[prop];
    else prefs[prop] = Math.round(clamp(width, ...sizeLimits(which)));
    layout();
  }
  for (const handle of all('.edc-grip')) {
    const which = handle.dataset.resize;
    handle.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      handle.classList.add('dragging');
    });
    handle.addEventListener('pointermove', e => {
      if (handle.hasPointerCapture(e.pointerId)) resize(which, which === 'rail' ? e.clientX : innerWidth - e.clientX);
    });
    handle.addEventListener('lostpointercapture', () => { handle.classList.remove('dragging'); persist(); });
    handle.addEventListener('dblclick', () => { resize(which, null); persist(); });
    handle.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const delta = (e.key === 'ArrowRight' ? 12 : -12) * (which === 'rail' ? 1 : -1);
      resize(which, handle.parentNode.offsetWidth + delta);
      persist();
      e.preventDefault();
    });
  }

  const nativeButton = document.createElement('button');
  nativeButton.type = 'button';
  nativeButton.id = 'edc-restore';
  nativeButton.title = '切换到 Codex 外观';
  nativeButton.textContent = 'Codex';
  nativeButton.style.cssText = 'position:fixed;left:14px;bottom:16px;z-index:780;background:#242526;color:#fff;border:1px solid #ffffff30;border-radius:18px;padding:7px 14px;box-shadow:0 2px 12px #0002;font:500 13px -apple-system,sans-serif;cursor:pointer';
  nativeButton.addEventListener('click', () => { prefs.native = false; persist(); synchronize(); });
  function deactivate() {
    if (!active) return;
    active = false;
    navScroll = find('.edc-nav').scrollTop;
    closeLayers();
    applyAside(false);
    for (const attr of ['data-edc', 'data-ec-rail', 'data-ec-mode', 'data-ec-mini', 'data-ec-hide-filters']) root.removeAttribute(attr);
    for (const name of ['left', 'right', 'rail', 'panel', 'pin']) root.style.removeProperty('--ec-' + name);
    for (const el of $$('[data-ec-filtered],[data-ec-categories],[data-ec-title]')) {
      for (const name of ['filtered', 'categories', 'title']) el.removeAttribute('data-ec-' + name);
    }
    shell.remove();
    style.remove();
    current = '';
    treeKey = '';
  }
  function activate() {
    root = document.documentElement;
    active = true;
    document.head.append(style);
    document.body.append(shell);
    const pinSvg = icon('pin').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    root.style.setProperty('--ec-pin', `url("data:image/svg+xml,${encodeURIComponent(pinSvg)}")`);
    applyMode();
  }
  function synchronize() {
    if (!document.body || !document.head) return;
    const path = shortPath();
    const type = matchPage(path);
    const ready = type && $('.app-header') && $('.app-layout .app-content');
    if (!ready || prefs.native) {
      deactivate();
      if (ready && prefs.native) {
        if (!nativeButton.isConnected) document.body.append(nativeButton);
      } else nativeButton.remove();
      return;
    }
    nativeButton.remove();
    if (!active) activate();
    const url = location.pathname + location.search;
    const changed = current !== url;
    if (changed) {
      if (url.split('?')[0] !== current.split('?')[0]) filtersOpen = null;
      current = url;
      lastRemembered = '';
      page = type;
      root.dataset.edc = page;
      closeLayers();
      mini = false;
      setScope(false);
      input.value = path === '/search' ? new URLSearchParams(location.search).get('keyword') || '' : '';
      if (path.startsWith('/categories/')) expanded.add(path);
    }
    sidebar = $('.app-layout > .app-sider, .app-content [class*="qa_side__"], .app-content [class*="projects_side__"]');
    syncCategories();
    listing = page === 'feed' ? $$('.app-content .post-item') : [];
    rows = listing.length ? readThreads() : [];
    post = page === 'post' ? readPost() : null;
    if (post?.title && lastRemembered !== current) { rememberPost(); lastRemembered = current; }
    updateFilters();
    renderCrumb();
    paintTree();
    show(search, page === 'feed' || floating);
    show(find('.edc-kind'), page === 'feed' && !!rows.length);
    filterRows();
    showEditor();
    layout();
    paintPanel();
    restorePosition();
  }
  function schedule() {
    if (updateId) return;
    updateId = requestAnimationFrame(() => { updateId = 0; synchronize(); });
  }
  // 不替换 history 方法。只关注站点内容变化，忽略本脚本和侧栏动态播报。
  const observer = new MutationObserver(changes => {
    for (const { target } of changes) {
      if (shell.contains(target) || target === style) continue;
      if (target.nodeType === Node.ELEMENT_NODE && target.closest('.app-sider,[class*="QaFeedCard_feed__"],.rc-md-editor .custom-html-style')) continue;
      if (target === document || target === root || target === document.body || $('#__next')?.contains(target)) { schedule(); return; }
    }
  });
  observer.observe(document, { childList: true, subtree: true });
  window.addEventListener('click', followClick, true);
  window.addEventListener('keydown', handleKeys, true);
  window.addEventListener('popstate', e => {
    pendingPosition = positions.get(e.state?.key) || null;
    schedule();
  }, true);
  window.addEventListener('pageshow', schedule);
  window.addEventListener('resize', () => {
    if (!active) return;
    closePop();
    if ((drawer === 'rail' && !narrow()) || (drawer === 'panel' && !overlayPanel())) drawer = '';
    updateFilters(); layout(); paintPanel();
  });
  document.addEventListener('pointerdown', e => {
    if (active && !pop.hidden && !pop.contains(e.target) && !popTrigger?.contains(e.target)) closePop();
  }, true);
  document.addEventListener('click', e => {
    if (active && mini && e.target.closest?.('.qa-write-answer-btn,[class*="PostRingActions_ring__"][title*="评论"]')) setMini(false);
  }, true);
  shell.addEventListener('click', handleAction);
  search.addEventListener('submit', submitSearch);
  input.addEventListener('input', filterRows);
  systemTheme.addEventListener('change', () => { if (active && prefs.mode === 'system') applyMode(); });
  function bindRouter() {
    window.next?.router?.events?.on('routeChangeComplete', schedule);
    schedule();
  }
  if (document.readyState === 'complete') bindRouter();
  else window.addEventListener('load', bindRouter, { once: true });
  schedule();
})();
