(function () {
  'use strict';

  var A = window.__ARCHIVE__;
  var P = window.__PLAY__;
  if (!A || !P) {
    document.getElementById('app').textContent = '未读取到归档数据。';
    return;
  }

  var app = document.getElementById('app');
  var toastEl = document.getElementById('toast');
  var pagesById = {}, blocksById = {}, artById = {}, artByName = {}, featuredMap = {};
  A.pages.forEach(function (p) { pagesById[p.id] = p; });
  A.blocks.forEach(function (b) { blocksById[b.id] = b; });
  A.art.forEach(function (a) { artById[a.id] = a; artByName[a.name] = a; });
  A.featured.forEach(function (c) { featuredMap[c.name] = c; });

  var scripts = P.scripts || {};
  var conds = P.conds || {};
  var bgs = P.bgs || {};
  var clipScripts = P.clipScripts || {};
  var staticNames = {};
  (P.clips || []).forEach(function (c) { A.pages.push(c); pagesById[c.id] = c; });
  var W = 816, H = 624;
  var toastTimer = 0;

  var escMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return escMap[c]; }); }
  function labelHtml(s) { return esc(s).replace(/\{i(\d+)\}/g, function (m, n) { return '<img class="inline-icon" src="assets/icons/i' + n + '.png" alt="" aria-hidden="true">'; }); }
  function labelPlain(s) { return String(s == null ? '' : s).replace(/\{i\d+\}/g, '').trim() || '（图标选项）'; }
  function fmt(n) { return Number(n || 0).toLocaleString('zh-CN'); }
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  function typeLabel(p) {
    if (p.sceneType === 'storyCG') return '剧情 CG';
    if (p.sceneType === 'footCloseup') return '人物大图';
    if (p.sceneType === 'story') return '剧情';
    if (p.sceneType === 'battle') return '战斗／技能';
    if (p.sceneType === 'clip') return 'CG 演出';
    return p.sceneType || '';
  }
  function hasCG(p) { return p.cgStrict.length || p.footPV.length; }
  function storyList(name) {
    return A.pages.filter(function (p) { return (scripts[p.id] || clipScripts[p.id]) && p.characters.indexOf(name) >= 0; })
      .sort(function (a, b) { return (a.isTest ? 1 : 0) - (b.isTest ? 1 : 0) || (a.mapOrder || 0) - (b.mapOrder || 0) || (a.eventId || 0) - (b.eventId || 0) || (a.pageNo || 0) - (b.pageNo || 0); });
  }
  var OTHER_KEY = '其他对话';
  featuredMap[OTHER_KEY] = { name: OTHER_KEY, avatar: null, isOther: true };
  var storyCache = {};
  A.featured.forEach(function (c) { storyCache[c.name] = storyList(c.name); });
  storyCache[OTHER_KEY] = A.pages.filter(function (p) {
    return (scripts[p.id] || clipScripts[p.id]) && !A.featured.some(function (c) { return p.characters.indexOf(c.name) >= 0; });
  }).sort(function (a, b) { return (a.isTest ? 1 : 0) - (b.isTest ? 1 : 0) || (a.mapOrder || 0) - (b.mapOrder || 0) || (a.eventId || 0) - (b.eventId || 0) || (a.pageNo || 0) - (b.pageNo || 0); });

  function coverHtml(p) {
    var names = p.cgStrict.length ? p.cgStrict : (p.footPV.length ? p.footPV : null);
    if (names) {
      var a = artByName[names[0]];
      if (a) return '<div class="story-thumb is-art"><img src="' + a.thumb + '" alt="" loading="lazy"></div>';
    }
    if (bgs[p.id]) return '<div class="story-thumb"><img src="' + bgs[p.id] + '" alt="" loading="lazy"></div>';
    return '<div class="story-thumb"></div>';
  }
  function storyCard(p) {
    var pills = '<span class="pill ' + (p.sceneType === 'storyCG' ? 'wine' : p.sceneType === 'footCloseup' ? 'gold' : '') + '">' + esc(typeLabel(p)) + '</span>';
    if (p.cgStrict.length) pills += '<span class="pill">CG ' + p.cgStrict.length + '</span>';
    if (p.footPV.length) pills += '<span class="pill">大图 ' + p.footPV.length + '</span>';
    if (conds[p.id]) pills += '<span class="pill">条件 ' + conds[p.id] + '</span>';
    var isClip = p.sceneType === 'clip';
    return '<a class="story-card" href="#/' + (isClip ? 'clip' : 'play') + '/' + p.id + '">'
      + coverHtml(p)
      + '<div class="story-body">'
      + '<div class="story-kicker">' + esc(p.displayPath) + ' · 第' + p.pageNo + '页</div>'
      + '<h3 class="story-name">' + esc(p.eventName) + '</h3>'
      + '<p class="story-path">' + (isClip ? '无对白 · 自动演出' : p.blockCount + ' 条对白' + (p.cgStrict.length || p.footPV.length ? ' · 含 CG／大图' : '')) + '</p>'
      + '<div class="story-bottom">' + pills + '<span class="story-enter">进入播放 →</span></div>'
      + '</div></a>';
  }

  function renderHome() {
    document.body.dataset.view = 'home';
    document.title = '我并非无所依归 · 互动剧情典藏';
    var cards = A.featured.map(function (c, i) {
      var list = storyCache[c.name] || [];
      var cgCount = list.filter(hasCG).length;
      var av = c.avatar ? artById[c.avatar] : null;
      var face = av ? '<img src="' + av.file + '" alt="" loading="lazy">' : '<div class="char-initial">' + esc(c.name.charAt(0)) + '</div>';
      var inner = '<div class="char-face">' + face + '</div>'
        + '<div class="char-body"><h2 class="char-name">' + esc(c.name) + '</h2>'
        + '<p class="char-stat">' + list.length + ' 篇剧情 · ' + cgCount + ' 篇含 CG／大图</p>'
        + '<span class="char-go">进入 →</span></div>';
      if (staticNames[c.name]) {
        return '<div class="char-card is-static" aria-label="' + esc(c.name) + '，不设单独剧情卷">' + inner + '<span class="static-flag">不设单独卷</span></div>';
      }
      return '<a class="char-card" href="#/char/' + encodeURIComponent(c.name) + '">' + inner + '</a>';
    }).join('');
    app.innerHTML = '<div class="home-wrap">'
      + '<header class="home-head"><p class="kicker">CHOOSE A STORY</p><h1>选择一位<em>角色</em></h1>'
      + '<p class="home-lede">每个名字是一册剧情集。点进去，再选一段故事：CG 留在上方，台词从下方一句一句走来，选项会真的把你带到不同的分支。</p></header>'
      + '<div class="char-shelf">' + cards + '</div>'
      + '<div class="other-shelf"><a class="other-link" href="#/char/' + encodeURIComponent(OTHER_KEY) + '"><span class="other-kicker">MORE DIALOGUE</span><strong>其他对话卷</strong><span class="other-desc">不属于单一主要人物的 ' + (storyCache[OTHER_KEY] || []).length + ' 篇剧情、系统、路人对话 →</span></a></div>'
      + '<p class="home-footnote">24 位主要人物都可点开；已逐项核对 759 个文字页、6,791 段对话。旧导航已退场，这里只留角色和故事。</p>'
      + '</div>';
  }

  function renderChar(name) {
    document.body.dataset.view = 'char';
    var c = featuredMap[name];
    if (!c || staticNames[name]) { renderMissingChar(name); return; }
    document.title = name + ' · 我并非无所依归';
    var list = storyCache[name] || [];
    var cgList = list.filter(hasCG);
    var rest = list.filter(function (p) { return !hasCG(p); });
    var av = c.avatar ? artById[c.avatar] : null;
    var portrait = av ? '<img src="' + av.file + '" alt="">' : '<div class="char-initial">' + esc(name.charAt(0)) + '</div>';
    var html = '<div class="page-wrap"><a class="crumb" href="#/">← 选择角色</a>'
      + '<header class="char-hero"><div class="portrait">' + portrait + '</div>'
      + '<div><p class="kicker">' + (c.isOther ? 'OTHER DIALOGUE ARCHIVE' : 'CHARACTER STORY BOOK') + '</p><h1>' + esc(name) + '</h1>'
      + '<p class="hero-stat"><b>' + list.length + '</b> 篇相关剧情　·　<b>' + cgList.length + '</b> 篇含 CG／大图</p></div></header>';
    if (cgList.length) {
      html += '<div class="section-title"><h2>CG ／ 大图剧情</h2><p>优先阅读 · ' + cgList.length + ' 篇</p></div>'
        + '<div class="story-grid">' + cgList.map(storyCard).join('') + '</div>';
    }
    if (rest.length) {
      html += '<div class="section-title"><h2>' + (cgList.length ? '其他剧情' : '全部剧情') + '</h2><p>' + rest.length + ' 篇</p></div>'
        + '<div class="story-grid">' + rest.map(storyCard).join('') + '</div>';
    }
    if (!list.length) html += '<div class="empty">这个角色名下暂时没有可播放的场景。</div>';
    html += '</div>';
    app.innerHTML = html;
  }

  function renderMissingChar(name) {
    document.body.dataset.view = 'home';
    app.innerHTML = '<div class="home-wrap"><div class="empty">没有找到「' + esc(name) + '」的单独剧情卷。<br><br><a href="#/">返回角色选择</a></div></div>';
  }

  function snapshotState(s) {
    return {
      pageId: s.pageId,
      agenda: s.agenda.map(function (f) { return { nodes: f.nodes, i: f.i }; }),
      pics: JSON.parse(JSON.stringify(s.pics)),
      tone: s.tone ? s.tone.slice() : null,
      fade: s.fade,
      phase: s.phase, block: s.block, choice: s.choice,
      choices: s.choices.slice(),
      animQueue: JSON.parse(JSON.stringify(s.animQueue)),
      flashQueue: JSON.parse(JSON.stringify(s.flashQueue)),
      shakeQueue: JSON.parse(JSON.stringify(s.shakeQueue)),
      dizzyQueue: JSON.parse(JSON.stringify(s.dizzyQueue || []))
    };
  }
  function snapshotToRt(s) {
    return {
      pageId: s.pageId,
      agenda: s.agenda.map(function (f) { return { nodes: f.nodes, i: f.i }; }),
      pics: JSON.parse(JSON.stringify(s.pics)),
      tone: s.tone ? s.tone.slice() : null,
      fade: s.fade,
      phase: s.phase, block: s.block, choice: s.choice,
      choices: s.choices.slice(),
      animQueue: JSON.parse(JSON.stringify(s.animQueue)),
      flashQueue: JSON.parse(JSON.stringify(s.flashQueue)),
      shakeQueue: JSON.parse(JSON.stringify(s.shakeQueue)),
      dizzyQueue: JSON.parse(JSON.stringify(s.dizzyQueue || []))
    };
  }

  function newRuntime(id) {
    return { pageId: id, agenda: [{ nodes: scripts[id], i: 0 }], pics: {}, tone: null, fade: 0, phase: 'boot', block: null, choice: null, choices: [], animQueue: [], flashQueue: [], shakeQueue: [], dizzyQueue: [] };
  }

  function applyFx(rt, cmds) {
    for (var k = 0; k < cmds.length; k++) {
      var code = cmds[k][0], p = cmds[k][1] || [];
      if (code === 231) {
        var sid = String(p[0]);
        rt.pics[sid] = { id: sid, name: p[1], origin: +p[2] || 0, x: +p[4] || 0, y: +p[5] || 0, sx: +p[6] || 100, sy: +p[7] || 100, opacity: +p[8] == null ? 255 : +p[8], blend: +p[9] || 0, tone: null, spin: 0 };
      } else if (code === 232) {
        var mid = String(p[0]), cur = rt.pics[mid];
        if (!cur) continue;
        var from = { name: cur.name, origin: cur.origin, x: cur.x, y: cur.y, sx: cur.sx, sy: cur.sy, opacity: cur.opacity, blend: cur.blend };
        var to = { name: cur.name, origin: +p[2] || 0, x: +p[4] || 0, y: +p[5] || 0, sx: +p[6] || 100, sy: +p[7] || 100, opacity: +p[8] == null ? 255 : +p[8], blend: +p[9] || 0 };
        var dur = +p[10] || 0;
        if (dur > 1) rt.animQueue.push({ id: mid, from: from, to: to, dur: dur });
        cur.origin = to.origin; cur.x = to.x; cur.y = to.y; cur.sx = to.sx; cur.sy = to.sy; cur.opacity = to.opacity; cur.blend = to.blend;
      } else if (code === 235) {
        delete rt.pics[String(p[0])];
      } else if (code === 233) {
        var rid = String(p[0]); if (rt.pics[rid]) rt.pics[rid].spin = +p[1] || 0;
      } else if (code === 234) {
        var tid = String(p[0]); if (rt.pics[tid]) rt.pics[tid].tone = p[1] || null;
      } else if (code === 223) {
        rt.tone = p[0] || null;
      } else if (code === 224) {
        rt.flashQueue.push({ color: p[0] || [255, 255, 255, 0], dur: +p[1] || 0 });
      } else if (code === 225) {
        rt.shakeQueue.push({ power: +p[0] || 0, speed: +p[1] || 0, dur: +p[2] || 0 });
      } else if (code === 221) {
        rt.fade = 1;
      } else if (code === 222) {
        rt.fade = 0;
      } else if (code === 356) {
        var ps = String(p).split(':');
        if (ps[0].trim() === 'dizzy_effect') rt.dizzyQueue.push({ power: Math.max(1, Math.min(10, +ps[1] || 1)), duration: Math.max(20, Math.min(9999, +ps[2] || 40)), blend: +ps[3] || 0, opacity: +ps[4] || 255 });
      }
    }
  }

  var labelCache = {};
  function findLabelRef(pageId, name) {
    if (!labelCache[pageId]) {
      var map = {};
      (function walk(nodes) {
        for (var i = 0; i < nodes.length; i++) {
          var n = nodes[i];
          if (n.t === 'label' && !map[n.name]) map[n.name] = { nodes: nodes, i: i };
          if (n.t === 'choice') for (var j = 0; j < n.b.length; j++) if (n.b[j]) walk(n.b[j]);
        }
      })(scripts[pageId]);
      labelCache[pageId] = map;
    }
    return labelCache[pageId][name] || null;
  }

  function advance(rt) {
    var guard = 0;
    while (true) {
      if (++guard > 20000) { rt.phase = 'end'; rt.choice = null; return; }
      if (!rt.agenda.length) { rt.phase = 'end'; rt.choice = null; return; }
      var f = rt.agenda[rt.agenda.length - 1];
      if (f.i >= f.nodes.length) { rt.agenda.pop(); continue; }
      var n = f.nodes[f.i];
      if (n.t === 'fx') { f.i++; applyFx(rt, n.c); continue; }
      if (n.t === 'label') { f.i++; continue; }
      if (n.t === 'jump') {
        f.i++;
        var ref = findLabelRef(rt.pageId, n.name);
        if (ref) { rt.agenda = [{ nodes: ref.nodes, i: ref.i }]; continue; }
        continue;
      }
      if (n.t === 'say') { f.i++; rt.phase = 'say'; rt.block = n.b; rt.choice = null; return; }
      if (n.t === 'choice') { f.i++; rt.phase = 'choice'; rt.choice = n; return; }
      f.i++;
    }
  }

  var play = null;
  var lastChar = null;
  var route = { name: 'home', arg: '' };
  var clip = null, clipGen = 0;

  function startPlay(pageId) {
    stopAutoQuiet();
    var page = pagesById[pageId];
    if (!page || !scripts[pageId]) { play = null; return; }
    var rt = newRuntime(pageId);
    advance(rt);
    play = { pageId: pageId, page: page, rt: rt, states: [], idx: 0, auto: false, autoTimer: 0 };
    play.states.push(snapshotState(rt));
  }

  function stopAutoQuiet() {
    if (play) { play.auto = false; clearTimeout(play.autoTimer); play.autoTimer = 0; }
  }
  function scheduleAuto() {
    if (!play) return;
    clearTimeout(play.autoTimer);
    if (!play.auto || play.rt.phase !== 'say') return;
    play.autoTimer = setTimeout(function () {
      if (!play || !play.auto) return;
      nextStep();
    }, 2500);
  }

  function nextStep() {
    if (!play) return;
    if (play.rt.phase === 'choice') { toast('先在上面的选项里选择一条'); return; }
    if (play.rt.phase === 'end') return;
    if (play.idx < play.states.length - 1) {
      play.idx++;
      play.rt = snapshotToRt(play.states[play.idx]);
      renderPlayer();
      if (play.auto) scheduleAuto();
      return;
    }
    advance(play.rt);
    play.states.push(snapshotState(play.rt));
    play.idx = play.states.length - 1;
    if (play.rt.phase !== 'say') { play.auto = false; clearTimeout(play.autoTimer); }
    renderPlayer();
    if (play.auto) scheduleAuto();
  }

  function prevStep() {
    if (!play || play.idx <= 0) return;
    stopAutoQuiet();
    play.idx--;
    play.rt = snapshotToRt(play.states[play.idx]);
    renderPlayer();
  }

  function backToChoice() {
    if (!play) return;
    var at = -1;
    for (var i = play.idx - 1; i >= 0; i--) {
      if (play.states[i].phase === 'choice') { at = i; break; }
    }
    if (at < 0) { toast('目前没有可以回溯的选择'); return; }
    stopAutoQuiet();
    play.idx = at;
    play.rt = snapshotToRt(play.states[at]);
    renderPlayer();
    toast('已回到上一个选择');
  }

  function chooseOption(index) {
    if (!play || play.rt.phase !== 'choice') return;
    var node = play.rt.choice;
    if (!node || !node.b || !node.b[index]) { toast('该选项没有可播放的内容'); return; }
    play.states = play.states.slice(0, play.idx + 1);
    play.rt.choices.push(node.o[index]);
    play.rt.phase = 'idle';
    play.rt.choice = null;
    play.rt.agenda.push({ nodes: node.b[index], i: 0 });
    advance(play.rt);
    play.states.push(snapshotState(play.rt));
    play.idx = play.states.length - 1;
    stopAutoQuiet();
    renderPlayer();
  }

  function toggleAuto() {
    if (!play) return;
    if (play.auto) {
      stopAutoQuiet();
      renderPlayer();
      return;
    }
    if (play.rt.phase !== 'say') { toast('这一句不能自动播放'); return; }
    play.auto = true;
    renderPlayer();
    scheduleAuto();
  }

  function restartPlay() {
    if (!play) return;
    var id = play.pageId;
    startPlay(id);
    renderPlayer();
  }

  function geomFor(name, s) {
    var a = artByName[name];
    if (!a) return null;
    var sx = s.sx == null ? 100 : +s.sx, sy = s.sy == null ? 100 : +s.sy;
    return {
      left: ((+s.x || 0) / W * 100).toFixed(4) + '%',
      top: ((+s.y || 0) / H * 100).toFixed(4) + '%',
      width: (a.width * sx / 100 / W * 100).toFixed(4) + '%',
      height: (a.height * sy / 100 / H * 100).toFixed(4) + '%',
      transform: (s.origin === 1 ? 'translate(-50%, -50%)' : 'translate(0%, 0%)')
    };
  }
  function toneFilter(t) {
    if (!t) return 'none';
    var r = +t[0] || 0, g = +t[1] || 0, b = +t[2] || 0, gray = +t[3] || 0;
    var brightness = 1 + (r + g + b) / 765;
    var saturate = 1 - Math.max(0, gray) / 255 * 0.85;
    if (Math.abs(brightness - 1) < 0.005 && Math.abs(saturate - 1) < 0.005) return 'none';
    return 'brightness(' + brightness.toFixed(3) + ') saturate(' + saturate.toFixed(3) + ')';
  }
  function toneOverlayCss(t) {
    if (!t) return '';
    var r = +t[0] || 0, g = +t[1] || 0, b = +t[2] || 0, gray = +t[3] || 0;
    if (!r && !g && !b && !gray) return '';
    if (r < 0 || g < 0 || b < 0) {
      var rr = Math.max(0, 255 + Math.min(0, r)), gg = Math.max(0, 255 + Math.min(0, g)), bb = Math.max(0, 255 + Math.min(0, b));
      var op = Math.max(Math.abs(Math.min(0, r)), Math.abs(Math.min(0, g)), Math.abs(Math.min(0, b))) / 255;
      return 'display:block;background:rgb(' + rr + ',' + gg + ',' + bb + ');mix-blend-mode:multiply;opacity:' + op.toFixed(3);
    }
    var mm = Math.max(r, g, b);
    if (!mm) return '';
    return 'display:block;background:rgb(' + r + ',' + g + ',' + b + ');mix-blend-mode:screen;opacity:' + Math.max(0, Math.min(1, mm / 255 * 0.7)).toFixed(3);
  }
  function blendName(v) { return ['normal', 'plus-lighter', 'multiply', 'screen'][v] || 'normal'; }

  function stageHtml(rt) {
    var bgPath = bgs[rt.pageId] || '';
    var html = bgPath ? '<img class="stage-bg" src="' + esc(bgPath) + '" alt="" draggable="false">' : '';
    html += '<div class="stage-pics">';
    Object.keys(rt.pics).sort(function (a, b) { return (+a) - (+b); }).forEach(function (id) {
      var s = rt.pics[id], a = artByName[s.name], g = geomFor(s.name, s);
      if (!a || !g) return;
      var op = Math.max(0, Math.min(1, (+s.opacity || 0) / 255));
      html += '<img class="pic-image" data-picid="' + esc(id) + '" data-picname="' + esc(s.name) + '" src="' + a.file + '" alt="" draggable="false" loading="lazy"'
        + ' style="left:' + g.left + ';top:' + g.top + ';width:' + g.width + ';height:' + g.height + ';opacity:' + op.toFixed(4) + ';transform:' + g.transform + ';z-index:' + (1 + (+id)) + ';mix-blend-mode:' + blendName(s.blend) + ';filter:' + toneFilter(s.tone) + (s.spin ? ';animation:picSpin ' + (360 / (Math.abs(+s.spin) * 30)).toFixed(2) + 's linear infinite' : '') + ';">';
    });
    html += '</div>';
    html += '<div class="stage-tone" style="' + toneOverlayCss(rt.tone) + '"></div>';
    html += '<div class="stage-flash" id="stageFlash"></div>';
    html += '<div class="stage-fade" style="opacity:' + (rt.fade ? 1 : 0) + '"></div>';
    return html;
  }

  function setPicGeom(el, s) {
    var g = geomFor(s.name, s);
    if (!g) return;
    el.style.left = g.left; el.style.top = g.top; el.style.width = g.width; el.style.height = g.height;
    el.style.opacity = Math.max(0, Math.min(1, (+s.opacity || 0) / 255)).toFixed(4);
    el.style.transform = g.transform;
  }
  function animateMoves(q) {
    if (!q || !q.length) return;
    var groups = {};
    q.forEach(function (a) { (groups[a.id] || (groups[a.id] = [])).push(a); });
    Object.keys(groups).forEach(function (id) {
      var el = document.querySelector('#stage .pic-image[data-picid="' + id + '"]');
      if (!el) return;
      var gs = groups[id];
      el.style.transition = 'none';
      setPicGeom(el, gs[0].from);
      void el.offsetWidth;
      var delay = 0;
      gs.forEach(function (r) {
        var ms = Math.max(16, Math.round(r.dur * 1000 / 60));
        setTimeout(function () {
          if (!el.isConnected) return;
          el.style.transition = 'left ' + ms + 'ms linear, top ' + ms + 'ms linear, width ' + ms + 'ms linear, height ' + ms + 'ms linear, opacity ' + ms + 'ms linear, transform ' + ms + 'ms linear';
          setPicGeom(el, r.to);
        }, delay);
        delay += ms;
      });
      setTimeout(function () { if (el.isConnected) el.style.transition = 'none'; }, delay + 40);
    });
  }
  function afterPlayerRender(rt) {
    var stage = document.getElementById('stage');
    if (!stage) return;
    var aq = rt.animQueue || [], fq = rt.flashQueue || [], sq = rt.shakeQueue || [], dq = rt.dizzyQueue || [];
    rt.animQueue = []; rt.flashQueue = []; rt.shakeQueue = []; rt.dizzyQueue = [];
    stage._dizzyBaseHtml = stage.innerHTML;
    animateMoves(aq);
    if (fq.length) {
      var t = 0;
      fq.forEach(function (f) {
        var c = f.color || [255, 255, 255, 0], ms = Math.max(16, Math.round((+f.dur || 0) * 1000 / 60));
        setTimeout(function () {
          var el = document.getElementById('stageFlash');
          if (!el) return;
          el.style.transition = 'none';
          el.style.backgroundColor = 'rgba(' + (+c[0] || 0) + ',' + (+c[1] || 0) + ',' + (+c[2] || 0) + ',' + ((+c[3] || 0) / 255) + ')';
          el.style.opacity = '1';
          void el.offsetWidth;
          el.style.transition = 'opacity ' + ms + 'ms linear';
          el.style.opacity = '0';
        }, t);
        t += ms;
      });
    }
    if (sq.length && stage.animate) {
      var t2 = 0;
      sq.forEach(function (s) {
        var ms = Math.max(16, Math.round((+s.dur || 0) * 1000 / 60));
        setTimeout(function () {
          var amp = Math.max(1, Math.min(20, +s.power || 3));
          try {
            stage.animate([
              { transform: 'translate(0,0)' },
              { transform: 'translate(' + amp + 'px,' + Math.round(amp * 0.6) + 'px)' },
              { transform: 'translate(' + (-amp) + 'px,' + Math.round(-amp * 0.4) + 'px)' },
              { transform: 'translate(0,0)' }
            ], { duration: Math.max(120, ms), easing: 'linear' });
          } catch (e) {}
        }, t2);
        t2 += Math.min(300, ms);
      });
    }
    if (dq.length) playDizzyQueue(dq);
  }

  function makeDizzyGhost(stage) {
    if (!stage || !stage._dizzyBaseHtml) return;
    var ghost = document.createElement('div');
    ghost.className = 'dizzy-ghost';
    ghost.innerHTML = stage._dizzyBaseHtml;
    stage.appendChild(ghost);
    try {
      var a = ghost.animate([{ transform: 'scale(1)', opacity: 0.98 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 833, easing: 'linear' });
      a.onfinish = function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); };
    } catch (e) { setTimeout(function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 900); }
  }
  function playDizzyQueue(q) {
    var stage = document.getElementById('stage');
    if (!stage || !q || !q.length) return;
    stage._dizzyBaseHtml = stage.innerHTML;
    var at = 0;
    q.forEach(function (d) {
      var power = Math.max(1, Math.min(10, +d.power || 1)), duration = Math.max(20, +d.duration || 40);
      var frTime = Math.floor(50 / power), cycles = Math.max(1, Math.ceil(duration / 50));
      for (var cy = 0; cy < cycles; cy++) for (var k = 0; k < power; k++) {
        var wait = Math.max(0, -frTime + Math.abs(frTime * (-power + k)));
        var delay = at + (cy * 50 + wait) * 1000 / 60;
        setTimeout(function () { if (stage.isConnected) makeDizzyGhost(stage); }, delay);
      }
      at += duration * 1000 / 60;
    });
  }

  function relatedLinks(p) {
    var out = [];
    A.featured.forEach(function (c) { if (!staticNames[c.name] && p.characters.indexOf(c.name) >= 0) out.push(c.name); });
    return out.map(function (n) { return '<a href="#/char/' + encodeURIComponent(n) + '">' + esc(n) + '</a>'; }).join(' · ');
  }
  function ownerFor(p) {
    if (lastChar === OTHER_KEY && (storyCache[OTHER_KEY] || []).indexOf(p) >= 0) return OTHER_KEY;
    if (lastChar && !staticNames[lastChar] && p.characters.indexOf(lastChar) >= 0) return lastChar;
    for (var i = 0; i < A.featured.length; i++) {
      var n = A.featured[i].name;
      if (!staticNames[n] && p.characters.indexOf(n) >= 0) return n;
    }
    return null;
  }

  function renderPlayer() {
    document.body.dataset.view = 'play';
    if (!play) { app.innerHTML = '<div class="player-page"><div class="no-script">没有找到这段剧情。<br><br><a href="#/">返回角色选择</a></div></div>'; return; }
    var p = play.page, rt = play.rt;
    var owner = ownerFor(p);
    var back = owner ? '<a href="#/char/' + encodeURIComponent(owner) + '">← ' + esc(owner) + ' 的剧情卷</a>' : '<a href="#/">← 角色选择</a>';
    var b = rt.block ? blocksById[rt.block] : null;
    var speaker = b && b.speaker ? '<span class="speaker-plate">' + esc(b.speaker) + '</span>' : (b ? '<span class="speaker-plate is-narr">旁白</span>' : '');
    var text;
    if (b) text = esc(b.text).replace(/\n/g, '<br>');
    else if (rt.phase === 'choice') text = '<small>请做出选择…</small>';
    else text = '<small>本段剧情到这里结束。</small>';
    var seen = 0;
    for (var i = 0; i <= play.idx; i++) if (play.states[i].phase === 'say') seen++;
    var choiceHtml = '';
    if (rt.phase === 'choice' && rt.choice) {
      var o = rt.choice.o || [], bs = rt.choice.b || [];
      choiceHtml = '<div class="choice-box"><div class="choice-label">选择 ── CHOOSE</div>' + o.map(function (label, idx) {
        return '<button type="button" class="choice-btn" data-act="choose" data-index="' + idx + '"' + (bs[idx] ? '' : ' disabled') + '><span class="optnum">' + (idx + 1) + '</span>' + labelHtml(label) + '</button>';
      }).join('') + '</div>';
    }
    var canPrev = play.idx > 0;
    var canNext = rt.phase === 'say';
    var canBack = false;
    for (var j = play.idx - 1; j >= 0; j--) if (play.states[j].phase === 'choice') { canBack = true; break; }
    var autoLabel = play.auto ? '■ 停止自动' : '▶ 自动播放';
    var status = '';
    if (rt.phase === 'choice') status = '<b>等待选择</b>　选择后会进入对应分支。';
    else if (rt.phase === 'end') status = '<b>本段结束</b>　可以回到剧情卷，或从头再看一遍。';
    else status = '<b>第 ' + seen + ' 句</b>　用「下一句」继续';
    if (rt.choices.length) {
      var trail = rt.choices.slice(-3).map(labelPlain).map(esc).join(' → ');
      status += '<span class="sep">／</span>已选：' + (rt.choices.length > 3 ? '… → ' : '') + trail;
    }
    var condNote = conds[p.id] ? '<div class="mini-warn">※ 原事件含 ' + conds[p.id] + ' 处条件判定；此播放器未读取存档状态，按原始指令顺序展开。</div>' : '';
    var links = relatedLinks(p);
    var html = '<section class="player-page">'
      + '<div class="player-topbar">' + back + '<div class="player-actions"><button type="button" class="top-action" data-act="restart">↻ 从头</button><a class="top-action" href="#/">角色选择</a></div></div>'
      + '<header class="player-heading"><p class="kicker">STORY PLAYER</p><h1>' + esc(p.eventName) + '</h1><p>' + esc(p.displayPath) + ' · 第' + p.pageNo + '页 · ' + esc(typeLabel(p)) + '</p></header>'
      + '<div class="stage-card"><div class="stage" id="stage">' + stageHtml(rt) + '</div>'
      + '<div class="dialogue-panel"><div class="speaker-row">' + speaker + '<span class="read-count">已读 ' + seen + ' 句</span></div>'
      + '<p class="dialogue-text" aria-live="polite">' + text + '</p>' + choiceHtml
      + '<div class="control-row">'
      + '<button type="button" class="ctrl" data-act="prev"' + (canPrev ? '' : ' disabled') + '>‹ 上一句</button>'
      + '<button type="button" class="ctrl primary" data-act="next"' + (canNext ? '' : ' disabled') + '>下一句 ›</button>'
      + '<button type="button" class="ctrl auto' + (play.auto ? ' on' : '') + '" data-act="auto"' + (rt.phase === 'say' || play.auto ? '' : ' disabled') + '>' + autoLabel + '</button>'
      + '<button type="button" class="ctrl back" data-act="backchoice"' + (canBack ? '' : ' disabled') + ' title="回到上一个选项出现的时候">↶ 回溯到上一个选择</button>'
      + '</div><div class="player-status">' + status + '</div></div></div>'
      + '<div class="player-notes">' + (links ? '收录于：' + links + '　·　' : '') + '按事件页还原：文本来自 Show Text；图片来自 Show Picture / Move / Erase / Tint；背景取自原引擎地图。' + condNote
      + '<br>键盘：← 上一句　→ / 空格 下一句。　自动播放会在选项出现时停下。'
      + '</div></section>';
    document.title = p.eventName + ' · 我并非无所依归';
    app.innerHTML = html;
    afterPlayerRender(rt);
  }

  function stopClip() {
    if (clip) clip.gen++;
    clip = null;
  }
  function startClip(pageId) {
    stopAutoQuiet(); stopClip();
    var page = pagesById[pageId];
    if (!page || !clipScripts[pageId]) { clip = null; return; }
    var rt = { pageId: pageId, pics: {}, tone: null, fade: 0, animQueue: [], flashQueue: [], shakeQueue: [], dizzyQueue: [] };
    clip = { pageId: pageId, page: page, rt: rt, gen: ++clipGen, paused: false, loopCount: 0, done: false };
    renderClip();
    runClipSeq(clipScripts[pageId], clip.gen);
  }
  function clipSleep(frames, token) {
    var ms = Math.max(0, Number(frames || 0) * 1000 / 60);
    if (!ms) return Promise.resolve();
    return new Promise(function (resolve) {
      var left = ms, last = Date.now();
      var tm = setInterval(function () {
        if (!clip || clip.gen !== token) { clearInterval(tm); resolve(); return; }
        var now = Date.now();
        if (!clip.paused) left -= (now - last);
        last = now;
        if (left <= 0) { clearInterval(tm); resolve(); }
      }, 30);
    });
  }
  function fxWaitFrames(cmds) {
    var w = 0;
    for (var i = 0; i < cmds.length; i++) {
      var c = cmds[i], p = c[1] || [];
      if (c[0] === 232 && p[11]) w += (+p[10] || 0);
      else if (c[0] === 224 && p[2]) w += (+p[1] || 0);
      else if (c[0] === 225 && p[3]) w += (+p[2] || 0);
      else if (c[0] === 223 && p[2]) w += (+p[1] || 0);
      else if (c[0] === 234 && p[3]) w += (+p[2] || 0);
      else if (c[0] === 236 && p[3]) w += (+p[2] || 0);
    }
    return w;
  }
  function updateClipStatus() {
    var el = document.getElementById('clipStatus');
    if (!el || !clip) return;
    if (clip.paused) el.textContent = '已暂停';
    else if (clip.done) el.textContent = '演出结束';
    else el.textContent = '循环演出中' + (clip.loopCount ? ' · 第 ' + (clip.loopCount + 1) + ' 轮' : '');
  }
  function refreshClipStage() {
    var stage = document.getElementById('stage');
    if (!stage || !clip) return;
    stage.innerHTML = stageHtml(clip.rt);
    afterPlayerRender(clip.rt);
    updateClipStatus();
  }
  async function runClipSeq(nodes, token, nested) {
    try {
      for (var i = 0; i < nodes.length; i++) {
        if (!clip || clip.gen !== token) return;
        var n = nodes[i];
        if (n.t === 'fx') {
          applyFx(clip.rt, n.c);
          refreshClipStage();
          var w = fxWaitFrames(n.c);
          if (w > 0) await clipSleep(w, token);
        } else if (n.t === 'wait') {
          await clipSleep(n.frames, token);
        } else if (n.t === 'loop') {
          while (clip && clip.gen === token) {
            await runClipSeq(n.seq, token, true);
            if (clip && clip.gen === token) { clip.loopCount++; updateClipStatus(); }
          }
          return;
        }
      }
      if (clip && clip.gen === token && !nested) { clip.done = true; updateClipStatus(); }
    } catch (err) {
      if (clip && clip.gen === token) { clip.done = true; updateClipStatus(); }
    }
  }
  function toggleClip() {
    if (!clip) return;
    clip.paused = !clip.paused;
    var b = document.querySelector('[data-act="clip-toggle"]');
    if (b) b.textContent = clip.paused ? '▶ 继续' : '⏸ 暂停';
    var stage = document.getElementById('stage');
    if (stage && stage.getAnimations) stage.getAnimations({ subtree: true }).forEach(function (a) { try { if (clip.paused) a.pause(); else a.play(); } catch (e) {} });
    updateClipStatus();
  }
  function restartClip() { if (!clip) return; var id = clip.pageId; startClip(id); }
  function renderClip() {
    document.body.dataset.view = 'play';
    if (!clip) { app.innerHTML = '<div class="player-page"><div class="no-script">没有找到这段演出。<br><br><a href="#/">返回角色选择</a></div></div>'; return; }
    var p = clip.page, owner = ownerFor(p);
    var back = owner ? '<a href="#/char/' + encodeURIComponent(owner) + '">← ' + esc(owner) + ' 的剧情卷</a>' : '<a href="#/">← 角色选择</a>';
    var links = relatedLinks(p);
    var html = '<section class="player-page clip-page">'
      + '<div class="player-topbar">' + back + '<div class="player-actions"><button type="button" class="top-action" data-act="clip-restart">↻ 从头</button><a class="top-action" href="#/">角色选择</a></div></div>'
      + '<header class="player-heading"><p class="kicker">CG CLIP · 自动演出</p><h1>' + esc(p.eventName) + '</h1><p>' + esc(p.displayPath) + ' · 第' + p.pageNo + '页 · 原事件图片指令循环</p></header>'
      + '<div class="stage-card"><div class="stage" id="stage">' + stageHtml(clip.rt) + '</div>'
      + '<div class="clip-bar"><div class="clip-actions"><button type="button" class="ctrl primary" data-act="clip-toggle">⏸ 暂停</button><button type="button" class="ctrl" data-act="clip-restart">↻ 重新播放</button></div><span class="clip-status" id="clipStatus">循环演出中</span></div></div>'
      + '<div class="player-notes">' + (links ? '收录于：' + links + '　·　' : '') + '本段没有对白：舞台直接执行原事件的 Show／Move／Rotate／Flash／Wait／Loop 指令。背景取自同一地图／事件位置的引擎渲染图。'
      + '<br>这是无对白的 CG 演出，所以没有「上一句／下一句」。离开页面后循环会停止。</div></section>';
    document.title = p.eventName + ' · CG 演出 · 我并非无所依归';
    app.innerHTML = html;
    afterPlayerRender(clip.rt);
  }

  function parseHash() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    if (!raw) return { name: 'home', arg: '' };
    var parts = raw.split('/');
    function dec(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
    if (parts[0] === 'char' && parts[1]) return { name: 'char', arg: dec(parts[1]) };
    if (parts[0] === 'play' && parts[1]) return { name: 'play', arg: dec(parts[1]) };
    if (parts[0] === 'clip' && parts[1]) return { name: 'clip', arg: dec(parts[1]) };
    return { name: 'home', arg: '' };
  }

  function handleRoute(initial) {
    var next = parseHash();
    stopAutoQuiet();
    if (next.name === 'char') lastChar = next.arg;
    if (next.name !== 'clip') stopClip();
    var isNewPlay = next.name === 'play' && (!play || play.pageId !== next.arg);
    var isNewClip = next.name === 'clip' && (!clip || clip.pageId !== next.arg);
    route = next;
    if (next.name === 'play') {
      if (clip) stopClip();
      if (isNewPlay) startPlay(next.arg);
      renderPlayer();
    } else if (next.name === 'clip') {
      if (play) play = null;
      if (isNewClip) startClip(next.arg); else renderClip();
    } else if (next.name === 'char') {
      if (play) play = null;
      renderChar(next.arg);
    } else {
      if (play) play = null;
      renderHome();
    }
    if (initial || isNewPlay || isNewClip) window.scrollTo(0, 0);
  }

  app.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!btn) return;
    var act = btn.getAttribute('data-act');
    if (act === 'prev') prevStep();
    else if (act === 'next') nextStep();
    else if (act === 'auto') toggleAuto();
    else if (act === 'backchoice') backToChoice();
    else if (act === 'restart') restartPlay();
    else if (act === 'choose') chooseOption(+btn.getAttribute('data-index'));
    else if (act === 'clip-toggle') toggleClip();
    else if (act === 'clip-restart') restartClip();
  });

  document.addEventListener('keydown', function (e) {
    if (route.name === 'clip' && clip) { if (e.key === ' ') { e.preventDefault(); toggleClip(); } return; }
    if (route.name !== 'play' || !play) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && t.closest && t.closest('button,a,input,textarea,select')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); prevStep(); }
    else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); nextStep(); }
  });

  window.addEventListener('hashchange', function () { handleRoute(false); });
  handleRoute(true);
})();
