/* JEY 바이브코딩 v2 — 화면 동작
   기능 번호(F1~F14)는 PRD '기능 요구사항' 표와 같다. 서버·빌드 도구·외부 주소 없이 동작한다. */
(function () {
  'use strict';

  var CARDS = window.JEY_CARDS || [], STAGES = window.JEY_STAGES || {}, SCH = window.JEY_SCHEDULE || { plans: {}, starts: {} },
      NOTES = window.JEY_NOTES || {};
  var byId = {}; CARDS.forEach(function (c) { byId[c.id] = c; });
  var app = document.getElementById('app'), root = document.documentElement;
  var TEACHER = new URLSearchParams(location.search).get('teacher') === '1';   // F4

  /* ── 기기 저장: 막혀 있어도 화면은 동작 (F12) ── */
  var mem = {};
  var store = {
    get: function (k) { try { var v = localStorage.getItem(k); return v === null ? (k in mem ? mem[k] : null) : v; } catch (e) { return k in mem ? mem[k] : null; } },
    set: function (k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { } }
  };
  function getChk(id) { try { return JSON.parse(store.get('jey-chk-' + id) || '[]'); } catch (e) { return []; } }
  function setChk(id, arr) { store.set('jey-chk-' + id, JSON.stringify(arr)); }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ready(c) { return !!(c && c.steps && c.steps.length); }
  function isCore(c) { return 'ABCDE'.indexOf(c.stage) >= 0; }
  function cardDone(c) { return ready(c) && c.checklist && c.checklist.length > 0 && getChk(c.id).length === c.checklist.length; }
  function col(c) { return 'var(--' + (c ? c.stage : 'A') + ')'; }
  function stageName(c) { return (STAGES[c.stage] && STAGES[c.stage].name) || ''; }
  function slots(t) { return esc(t).replace(/\[([^\]\n]{1,30})\]/g, '<span class="slot">[$1]</span>'); }   // F7
  function toast(msg) { var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 1600); }

  /* ── 시간표와 수업 순서 (F1 · F13) ── */
  var plan = { key: store.get('jey-plan') || '6h', start: store.get('jey-start') || 'A1' };
  if (!SCH.plans[plan.key]) plan.key = '6h';
  function savePlan() { store.set('jey-plan', plan.key); store.set('jey-start', plan.start); }
  function allStops() {
    var out = [];
    SCH.plans[plan.key].days.forEach(function (d) {
      d.blocks.forEach(function (b) {
        b.cards.forEach(function (id, i) { out.push({ id: id, day: d.day, block: b.name + ' ' + (b.topic || ''), min: (b.mins && b.mins[i]) || (byId[id] && byId[id].minutes) || 10 }); });
      });
    });
    return out;
  }
  function seq() {
    var all = allStops(), i = -1;
    for (var k = 0; k < all.length; k++) if (all[k].id === plan.start) { i = k; break; }
    if (i < 0) i = 0;
    var out = all.slice(i), r = SCH.starts[plan.start];
    if (i > 0 && r && byId[r]) out.unshift({ id: r, day: out[0].day, block: '이어하기', min: byId[r].minutes || 10 });
    return out;
  }
  function seqIndex(id) { var s = seq(); for (var i = 0; i < s.length; i++) if (s[i].id === id) return i; return -1; }
  function nextOf(id) { var s = seq(), i = seqIndex(id); if (i >= 0 && i < s.length - 1) return s[i + 1].id; return byId[id] && byId[id].next; }
  function prevOf(id) { var s = seq(), i = seqIndex(id); if (i > 0) return s[i - 1].id; for (var k = 0; k < CARDS.length; k++) if (CARDS[k].next === id) return CARDS[k].id; return null; }
  function minutesOf(id) { var s = seq(), t = 0; s.forEach(function (x) { if (x.id === id) t += x.min; }); return t || ((byId[id] && byId[id].minutes) || 10); }
  function startXfer() { var m = {}; Object.keys(SCH.starts).forEach(function (k) { if (SCH.starts[k]) m[k] = SCH.starts[k]; }); return m; }

  /* ── 주소 규칙 ── */
  var cur = { view: 'today', id: null, slide: 0 };
  function parts() { return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); }
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function route() {
    var p = parts(); closeOverlay();
    if (p[0] === 'plan' && SCH.plans[p[1]]) { plan.key = p[1]; plan.start = (p[2] === 'start' && byId[p[3]]) ? p[3] : 'A1'; savePlan(); cur = { view: 'today' }; renderToday(); }
    else if (p[0] === 'cards') { cur = { view: 'cards' }; renderList(); }
    else if (p[0] === 'card' && byId[p[1]]) { var n = parseInt(p[2], 10); cur = { view: 'card', id: p[1], slide: isNaN(n) ? 0 : Math.max(0, Math.min(n, lastSlide(byId[p[1]]))) }; store.set('jey-last', p[1]); renderCard(); }
    else { cur = { view: 'today' }; renderToday(); }
    updateTop();
  }
  function updateTop() {
    document.querySelectorAll('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.dataset.nav === cur.view); });
    var pos = '';
    if (cur.view === 'card') {
      var s = seq(), i = seqIndex(cur.id), c = byId[cur.id];
      pos = (i >= 0 ? s[i].day + '일차 ' + s[i].block : stageName(c)) + ' · ' + c.id + ' ' + (cur.slide + 1) + '/' + (lastSlide(c) + 1);
    }
    document.getElementById('pos').textContent = pos;
    document.getElementById('bLec').classList.toggle('on', root.classList.contains('lec'));
    document.getElementById('bBig').classList.toggle('on', root.classList.contains('big'));
    document.title = cur.view === 'card' ? (cur.id + ' ' + byId[cur.id].title + ' — JEY 바이브코딩') : 'JEY 바이브코딩';
  }

  /* ── 첫 화면 오른쪽: 연수 개요 ── */
  function overview(p) {
    var cells = [];
    p.days.forEach(function (d) { d.blocks.forEach(function (b) { cells.push('<li class="d' + d.day + '">' + (b.cards.length ? '<a href="#/card/' + b.cards[0] + '">' : '<span>') + '<span class="ov-k">' + d.day + '일차 ' + esc(b.name) + '</span><span class="ov-v">' + esc(b.topic || '') + '</span>' + (b.cards.length ? '</a>' : '</span>') + '</li>'); }); });
    return '<aside class="brief" aria-label="연수 개요"><h2>연수 개요</h2><dl>' +
      '<div><dt>대상</dt><dd>교사 · 코딩 경험 없어도 됨</dd></div>' +
      '<div><dt>형태</dt><dd>' + esc(p.name) + ' · 차시당 50분</dd></div>' +
      '<div><dt>도구</dt><dd>Claude → GitHub → Vercel</dd></div>' +
      '<div><dt>결과물</dt><dd>학생에게 줄 공개 주소와 QR</dd></div></dl>' +
      '<p class="ov-hint">차시를 누르면 그 차시의 첫 카드로 갑니다</p><ol class="ov-list">' + cells.join('') + '</ol></aside>';
  }

  /* ── F1 · F12 · F13: 오늘 수업 (진도표) ── */
  function renderToday() {
    var p = SCH.plans[plan.key], core = CARDS.filter(isCore), done = core.filter(cardDone).length, s = seq(), first = s[0];
    var xfer = startXfer(), reached = plan.start === 'A1';
    var startOpts = [['A1', '처음부터'], ['C1', '만들기부터'], ['C4', '공개부터'], ['R2', '2일차부터']].filter(function (o) { return allStops().some(function (x) { return x.id === o[0]; }); });
    var h = '<section class="hero"><div class="wrap"><div class="hero-main">' +
      '<p class="kicker">교사 연수 교재 · 설치 없이 브라우저만으로</p>' +
      '<h1>말로 만들고,<br>주소로 나눕니다</h1>' +
      '<p class="lede">Claude에게 말로 수업 도구를 만들게 하고, GitHub에 저장하고, Vercel로 공개합니다. 첫날이 끝나면 학생에게 줄 주소와 QR이, 둘째 날에는 저장·API·AI를 더한 내 앱이 손에 남습니다.</p>' +
      '<ol class="flow" aria-label="오늘의 흐름"><li class="f1"><b>말하기</b><span>Claude에게 요청</span></li><li class="f2"><b>저장하기</b><span>GitHub에 index.html</span></li><li class="f3"><b>나누기</b><span>Vercel 주소·QR</span></li></ol>' +
      '<div class="cta"><a class="btn-pri" id="goLec" href="#/card/' + first.id + '/0">' + first.id + '부터 강의 시작</a><a class="btn-sec" href="#/cards">카드 전체 보기</a></div>' +
      '</div>' + overview(p) + '</div></section>' +
      '<div class="setbar"><div class="wrap"><div class="seg" role="group" aria-label="연수 시간">' +
      Object.keys(SCH.plans).map(function (k) { return '<button data-plan="' + k + '" class="' + (k === plan.key ? 'on' : '') + '" aria-pressed="' + (k === plan.key) + '">' + esc(SCH.plans[k].name) + '</button>'; }).join('') + '</div>' +
      '<label class="field" for="startSel">시작 지점 <select id="startSel">' + startOpts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === plan.start ? ' selected' : '') + '>' + o[1] + (xfer[o[0]] ? ' (먼저 ' + xfer[o[0]] + ')' : '') + '</option>'; }).join('') + '</select></label>' +
      '<div class="meter">내 진도 <b>본과정 ' + core.length + '장 중 ' + done + '장 완료</b><span class="bar"><i style="width:' + Math.round(done / core.length * 100) + '%"></i></span></div>' +
      '</div></div><div class="wrap">';
    var last = store.get('jey-last'), lc = last && byId[last];
    if (lc) {
      var li = seqIndex(lc.id), ls = li >= 0 ? s[li] : null, nx = nextOf(lc.id), nc = nx && byId[nx];
      h += '<div class="resume"><div class="rs-t"><small>이어서 보기</small><b><span class="nid">' + lc.id + '</span>' + esc(lc.title) + '</b><span class="rs-w">' + (ls ? ls.day + '일차 ' + esc(ls.block) : esc(stageName(lc))) + '에서 마지막으로 본 카드</span></div>' +
        '<div class="rs-a"><a class="btn-pri" href="#/card/' + lc.id + '">' + lc.id + ' 다시 열기</a>' + (nc ? '<a class="btn-sec2" href="#/card/' + nc.id + '">다음: ' + nc.id + ' ' + esc(nc.title) + '</a>' : '') + '</div></div>';
    }
    if (p.require) h += '<p class="req">' + esc(p.require) + '</p>';
    h += '<div class="days">';
    p.days.forEach(function (d, di) {
      var total = d.blocks.reduce(function (a, b) { return a + b.min; }, 0), brk = (d.blocks.length - 1) * (SCH.breakMin || 0);
      h += '<section class="day"><header class="dayhead"><h2>' + d.day + '일차</h2><span class="dm">수업 ' + total + '분 · 쉬는 시간 ' + brk + '분</span>' +
        (d.goal ? '<p class="goal">' + esc(d.goal) + '</p>' : '') + '</header><div class="ptable" role="table" aria-label="' + d.day + '일차 진도표">' +
        '<div class="prow phead" role="row"><span role="columnheader">차시</span><span role="columnheader">내용과 카드</span><span role="columnheader">끝나면 남는 것</span></div>';
      d.blocks.forEach(function (b, bi) {
        var hasStart = b.cards.indexOf(plan.start) >= 0;
        if (hasStart && plan.start !== 'A1' && xfer[plan.start]) {
          var r = byId[xfer[plan.start]];
          h += '<div class="prow xfer" role="row"><span class="pk">이어하기<small>' + (r.minutes || 10) + '분</small></span><span><b class="ptopic">중간에서 시작할 때 먼저</b><span class="stops">' + stop(r.id) + '</span></span><span class="pout">앞 단계 확인</span></div>';
        }
        if (hasStart) reached = true;
        var past = !reached;
        if (bi > 0 && SCH.breakMin) h += '<div class="prow brk" role="row"><span>쉬는 시간 ' + SCH.breakMin + '분</span></div>';
        h += '<div class="prow' + (past ? ' past' : '') + '" role="row"><span class="pk">' + esc(b.name) + '<small>' + b.min + '분</small></span>' +
          '<span><b class="ptopic">' + esc(b.topic || '') + '</b><span class="stops">' + b.cards.map(function (id, i) { return stop(id, b.mins && b.mins[i]); }).join('') + '</span>' +
          (b.note ? '<span class="snote">' + esc(b.note) + '</span>' : '') + '</span>' +
          '<span class="pout">' + esc(b.out || '') + (b.cards.length ? '<button class="pr" data-print="' + di + ':' + bi + '">이 차시 인쇄</button>' : '') + '</span></div>';
      });
      h += '</div></section>';
    });
    h += '</div>';
    if (p.after) h += '<div class="after"><b>수업 뒤 혼자 해 보기</b><span class="stops">' + p.after.map(function (id) { return stop(id); }).join('') + '</span></div>';
    h += '<div class="prep-band"><h2>강사 준비</h2><p>연수장 인터넷이 끊길 때를 대비해 전체 카드를 PDF로 저장해 두세요. 입장할 때는 사이트 QR을 띄웁니다. 강사 메모는 주소 끝에 ?teacher=1을 붙이면 보입니다.</p>' +
      '<button id="printAll">전체 카드 PDF 저장</button><button id="qrSite">사이트 QR 띄우기</button></div></div>';
    app.innerHTML = h;

    app.querySelectorAll('[data-plan]').forEach(function (b) { b.onclick = function () { go('#/plan/' + b.dataset.plan + (plan.start !== 'A1' ? '/start/' + plan.start : '')); }; });
    document.getElementById('startSel').onchange = function (e) { go('#/plan/' + plan.key + (e.target.value !== 'A1' ? '/start/' + e.target.value : '')); };
    document.getElementById('goLec').onclick = function () { root.classList.add('lec'); };
    app.querySelectorAll('[data-print]').forEach(function (b) { b.onclick = function () { var ij = b.dataset.print.split(':'); printCards(p.days[+ij[0]].blocks[+ij[1]].cards); }; });
    document.getElementById('printAll').onclick = function () { printCards(CARDS.map(function (c) { return c.id; })); };
    document.getElementById('qrSite').onclick = function () { showQR(location.origin + location.pathname); };
  }
  function stop(id, m) {
    var c = byId[id]; if (!c) return '';
    return '<a class="stop' + (ready(c) ? '' : ' soon') + (cardDone(c) ? ' done' : '') + '" style="--c:' + col(c) + '" href="#/card/' + id + '"' + (ready(c) ? '' : ' title="내용 준비 중"') + '><span class="id">' + id + '</span><span class="st-t">' + esc(c.title) + '</span>' + (m ? '<span class="mm">' + m + '분</span>' : '') + '</a>';
  }

  /* ── 카드 전체 ── */
  var listFilter = 'all', listQ = '';
  function renderList() {
    var h = '<div class="wrap"><div class="listhead"><h1>카드 전체</h1><div class="filters"><button class="fchip ' + (listFilter === 'all' ? 'on' : '') + '" data-f="all">전체 ' + CARDS.length + '</button>' +
      Object.keys(STAGES).map(function (k) { return '<button class="fchip ' + (listFilter === k ? 'on' : '') + '" data-f="' + k + '" style="--c:var(--' + k + ')"><i></i>' + esc(STAGES[k].name) + '</button>'; }).join('') +
      '<input class="search" id="q" type="search" placeholder="카드 찾기 (예: GitHub, 공개)" value="' + esc(listQ) + '" aria-label="카드 찾기"></div></div>';
    var any = false;
    Object.keys(STAGES).forEach(function (k) {
      if (listFilter !== 'all' && listFilter !== k) return;
      var q = listQ.toLowerCase();
      var items = CARDS.filter(function (c) { return c.stage === k && (!q || (c.id + c.title + (c.sub || '')).toLowerCase().indexOf(q) >= 0); });
      if (!items.length) return; any = true;
      h += '<div class="lsec" style="--c:var(--' + k + ')"><span class="sw"></span>' + esc(STAGES[k].name) + ' <small>' + items.length + '장</small></div><div class="tickets">' +
        items.map(function (c) {
          return '<a class="ticket' + (ready(c) ? '' : ' soon') + '" style="--c:' + col(c) + '" href="#/card/' + c.id + '"><span class="tid">' + c.id + '</span><span class="tt">' + esc(c.title) + '</span><span class="ts">' + esc(c.sub || '') + '</span>' +
            '<span class="st' + (ready(c) ? '' : ' soon') + '">' + (ready(c) ? kindOf(c) + (c.minutes ? ' · ' + c.minutes + '분' : '') + (cardDone(c) ? ' · 완료' : '') : '내용 준비 중') + '</span></a>';
        }).join('') + '</div>';
    });
    if (!any) h += '<p class="sub" style="padding:30px 0">"' + esc(listQ) + '"에 맞는 카드가 없습니다. 다른 낱말로 찾아보세요.</p>';
    app.innerHTML = h + '<div style="height:40px"></div></div>';
    app.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { listFilter = b.dataset.f; renderList(); }; });
    var qi = document.getElementById('q');
    qi.oninput = function () { listQ = qi.value; var pos = qi.selectionStart; renderList(); var n = document.getElementById('q'); n.focus(); n.setSelectionRange(pos, pos); };
  }

  /* ── 카드 상세 · 강의 모드 (F2 · F3) ── */
  function lastSlide(c) { return ready(c) ? c.steps.length + ((c.prompts && c.prompts.length) || c.success ? 1 : 0) : 0; }
  function shotHTML(c, si) {
    var s = c.steps[si].shot, file = s.src.split('/').pop();
    return '<figure class="shot" data-card="' + c.id + '" data-step="' + si + '" data-file="' + esc(file) + '"><div class="si"><img src="' + esc(s.src) + '" alt="' + esc(s.alt) + '" loading="lazy">' +
      (s.marks || []).map(function (m) { return '<div class="mk' + (m.l + m.w > 65 ? ' r' : '') + '" style="left:' + m.l + '%;top:' + m.t + '%;width:' + m.w + '%;height:' + m.h + '%"><i>' + m.n + '</i></div>'; }).join('') + '</div>' + ((s.marks || []).length ? '<ol class="legend">' + s.marks.map(function (m) { return '<li><i>' + m.n + '</i>' + esc(m.label) + '</li>'; }).join('') + '</ol>' : '') + '</figure>';
  }
  function enHTML(en) { return en ? '<div class="en"><span class="w">' + esc(en[0]) + '</span><span class="r">' + esc(en[1]) + '</span><span class="m">' + esc(en[2]) + '</span></div>' : ''; }
  function promptsHTML(c) { return (c.prompts || []).map(function (p, i) { return '<div class="prompt"><div class="ph"><span>' + esc(p.t) + '</span><button class="copy" data-i="' + i + '">복사하기</button></div><pre>' + slots(p.p) + '</pre></div>'; }).join(''); }
  function factsHTML(c) { return '<dl class="facts">' + (c.facts || []).map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + (c.prep && c.prep.length ? '<div><dt>준비물</dt><dd>' + c.prep.map(esc).join(', ') + '</dd></div>' : '') + '</dl>'; }
  function teacherHTML(c) {
    var n = NOTES[c.id]; if (!TEACHER || !n) return '';
    return '<aside class="teacher"><h2>강사 메모 — ' + esc(n.time || '') + '</h2>' + (n.say ? '<b>말할 것</b><ul>' + n.say.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      (n.ask ? '<b>예상 질문</b><ul>' + n.ask.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</aside>';
  }
  var KIND = { concept: '개념', practice: '실습', ref: '참고' };
  function kindOf(c) { return KIND[c.kind] || '실습'; }
  function goalsHTML(c) { return c.goals && c.goals.length ? '<section class="goals"><h2>학습 목표</h2><ol>' + c.goals.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ol></section>' : ''; }
  function tableHTML(c) {
    var t = c.table; if (!t) return '';
    return '<figure class="dtable"><figcaption>' + esc(t.cap || '') + '</figcaption><div class="tscroll"><table><thead><tr>' + t.head.map(function (x) { return '<th scope="col">' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      t.rows.map(function (r) { return '<tr>' + r.map(function (x, i) { return i === 0 ? '<th scope="row">' + esc(x) + '</th>' : '<td>' + esc(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></figure>';
  }
  function sourcesHTML(c) {
    var s = c.sources || [];
    return '<section class="sources"><h2>출처·참고</h2>' + (s.length ? '<ul>' + s.map(function (x) { return '<li><a href="' + esc(x[1]) + '" target="_blank" rel="noopener">' + esc(x[0]) + '</a></li>'; }).join('') + '</ul>' : '') +
      '<p>화면과 정보 기준일 ' + esc(c.date || '') + '. 서비스 화면은 바뀔 수 있습니다.</p></section>';
  }
  function warnHTML(s) { return s.warn ? '<p class="warn-box"><span class="wi" aria-hidden="true">!</span><span><b class="wl">주의</b> ' + s.warn + '</span></p>' : ''; }
  function stepsHTML(c) {
    var concept = c.kind === 'concept' || c.kind === 'ref';
    return '<h2 class="h2">' + (concept ? '핵심 내용' : '진행 순서') + '</h2><ol class="steps ' + (concept ? 'concept' : 'practice') + '">' + c.steps.map(function (s, i) {
      return '<li class="step"><span class="num">' + (i < 9 ? '0' : '') + (i + 1) + '</span><div><h3>' + esc(s.t) + '</h3>' + enHTML(s.en) + '<div class="d">' + s.d + '</div>' + warnHTML(s) + (s.shot ? shotHTML(c, i) + '<div class="cap">' + esc(s.shot.alt) + ' · 누르면 크게 봅니다</div>' : '') + '</div></li>';
    }).join('') + '</ol>';
  }
  function nextHTML(c) {   // F8
    var id = nextOf(c.id), nx = id && byId[id];
    return nx ? '<a class="next" href="#/card/' + nx.id + '"><small>다음 카드</small><b><span class="nid">' + nx.id + '</span>' + esc(nx.title) + '</b><span class="go" aria-hidden="true">→</span></a>'
      : '<a class="next" href="#/"><small>마지막 카드</small><b>진도표로 돌아가기</b><span class="go" aria-hidden="true">→</span></a>';
  }
  function renderCard() {
    var c = byId[cur.id];
    if (root.classList.contains('lec')) return renderSlide(c);
    var h = '<section class="dhead" style="--c:' + col(c) + '"><div class="wrap"><a class="crumb" href="#/">진도표</a><span class="crumb-sep">/</span><span class="crumb-here">' + esc(stageName(c)) + '</span>' +
      '<div class="meta"><span class="cid">' + c.id + '</span><span>' + esc(stageName(c)) + '</span><span>' + kindOf(c) + '</span>' + (c.minutes ? '<span>' + minutesOf(c.id) + '분</span>' : '') + '</div>' +
      '<h1>' + esc(c.title) + '</h1><p class="dsub">' + esc(c.sub || '') + '</p>' +
      '<div class="dtools"><button id="pr">인쇄 · PDF</button><button id="lnk">주소 복사</button><button id="qrc">이 카드 QR</button><button id="lec2">강의 모드로 보기</button></div></div></section>' +
      '<div class="wrap" style="--c:' + col(c) + '">';
    if (!ready(c)) {
      h += '<div class="dgrid"><div>' + teacherHTML(c) + '<div class="soon-box"><h2>이 카드는 내용을 채우는 중입니다</h2><p class="sub" style="margin:0">강사의 안내에 따라 진행합니다.</p></div>' + nextHTML(c) + '</div><div class="side"></div></div></div>';
      app.innerHTML = h; bindCardTools(c); window.scrollTo(0, 0); return;
    }
    h += '<div class="dgrid"><div class="main">' + teacherHTML(c) + '<p class="lead">' + c.lead + '</p>' + goalsHTML(c) + tableHTML(c) + stepsHTML(c);
    if (c.tool === 'qr') h += '<h2 class="h2">QR 만들기</h2><div class="qrtool"><label for="qrIn">공개 주소</label><div class="qrrow"><input id="qrIn" type="url" inputmode="url" placeholder="https://○○○.vercel.app" autocomplete="off"><button id="qrGo">QR 만들기</button></div><p class="sub qrmsg" id="qrMsg">주소를 붙여 넣고 QR 만들기를 누르세요. 주소는 이 기기 밖으로 보내지 않습니다.</p><div class="qrout" id="qrOut" hidden><div class="qrbox" id="qrBox"></div><div class="qrside"><b id="qrUrl"></b><button id="qrSave">그림으로 저장</button><button id="qrBig">크게 띄우기</button></div></div></div>';
    if (c.success) h += '<h2 class="h2">확인 기준</h2><div class="ok">' + esc(c.success) + '</div>';
    if (c.prompts && c.prompts.length) h += '<h2 class="h2">복사해서 쓰는 프롬프트</h2><p class="sub hint">[대괄호] 칸은 내 상황에 맞게 바꿔 씁니다. 복사한 뒤 카톡이나 메모에 붙여 넣어도 줄바꿈이 그대로입니다.</p>' + promptsHTML(c);
    if (c.trouble && c.trouble.length) h += '<h2 class="h2">막혔을 때</h2><div class="trouble">' + c.trouble.map(function (t) { return '<details><summary>' + esc(t[0]) + '</summary><p>' + esc(t[1]) + '</p></details>'; }).join('') + '</div>';
    h += sourcesHTML(c) + nextHTML(c) + '</div><div class="side"><div class="panel"><h2>요약</h2>' + factsHTML(c) + '</div>';
    if (c.checklist && c.checklist.length) {
      var st = getChk(c.id);
      h += '<div class="panel check"><h2>실습 확인 <span class="sub" id="pc"></span></h2><span class="bar"><i id="pb"></i></span>' + c.checklist.map(function (t, i) { return '<label><input type="checkbox" data-i="' + i + '"' + (st.indexOf(i) >= 0 ? ' checked' : '') + '><span>' + esc(t) + '</span></label>'; }).join('') + '</div>';
    }
    h += ((c.links && c.links.length) ? '<div class="panel links"><h2>바로 가기</h2>' + c.links.map(function (l) { return '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a>'; }).join('') + '</div>' : '') + '</div></div></div>';
    app.innerHTML = h;
    bindCardTools(c); bindShots(); bindCopy(c); bindChecklist(c); if (c.tool === 'qr') bindQrTool();
    window.scrollTo(0, 0);
  }
  function bindQrTool() {   // C5: 공개 주소로 QR 만들기 (lib/qrcode.js, 외부 전송 없음)
    var inp = document.getElementById('qrIn'), msg = document.getElementById('qrMsg'), out = document.getElementById('qrOut'), cur = '';
    function make() {
      var u = (inp.value || '').trim();
      if (!/^https?:\/\/[^\s.]+\.[^\s]+/i.test(u)) { if (/^[^\s.]+\.[^\s]+$/.test(u)) u = 'https://' + u; else { msg.textContent = 'https:// 로 시작하는 주소를 넣어 주세요. 예: https://kim-sci-quiz.vercel.app'; out.hidden = true; return; } }
      if (typeof window.qrcode !== 'function') { msg.textContent = 'QR 파일(lib/qrcode.js)을 불러오지 못했습니다.'; return; }
      var q = window.qrcode(0, 'M'); q.addData(u); q.make();
      document.getElementById('qrBox').innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
      document.getElementById('qrUrl').textContent = u.replace(/^https?:\/\//, ''); cur = u; out.hidden = false;
      msg.textContent = '폰 카메라로 찍어 열리는지 먼저 확인하세요.';
    }
    document.getElementById('qrGo').onclick = make;
    inp.onkeydown = function (e) { if (e.key === 'Enter') make(); };
    document.getElementById('qrBig').onclick = function () { if (cur) showQR(cur); };
    document.getElementById('qrSave').onclick = function () {
      if (!cur) return; var q = window.qrcode(0, 'M'); q.addData(cur); q.make();
      var n = q.getModuleCount(), cell = 12, m = 4, size = (n + m * 2) * cell, cv = document.createElement('canvas'); cv.width = cv.height = size;
      var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); g.fillStyle = '#000';
      for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + m) * cell, (r + m) * cell, cell, cell);
      var a = document.createElement('a'); a.download = 'qr-' + cur.replace(/^https?:\/\//, '').replace(/[^a-z0-9.-]/gi, '-') + '.png';
      try { a.href = cv.toDataURL('image/png'); a.click(); } catch (e) { toast('이 화면에서는 저장할 수 없습니다. 크게 띄우기 후 화면을 캡처하세요.'); }
    };
  }
  function minimap(c) {
    var s = seq(), i = seqIndex(c.id); if (i < 0) return '';
    var day = s[i].day, items = s.filter(function (x) { return x.day === day; });
    return '<nav class="minimap" aria-label="' + day + '일차 진도"><span class="mm-day">' + day + '일차</span>' + items.map(function (x) { return '<a href="#/card/' + x.id + '/0" class="' + (x.id === c.id ? 'on' : '') + '" style="--c:' + col(byId[x.id]) + '" title="' + esc(byId[x.id].title) + '">' + x.id + '</a>'; }).join('') + '</nav>';
  }
  function renderSlide(c) {
    var k = cur.slide, body, concept = c.kind === 'concept' || c.kind === 'ref';
    var sk = '<div class="sk"><span class="cid">' + c.id + '</span>' + esc(stageName(c)) + ' · ' + kindOf(c);
    if (!ready(c)) body = sk + '</div><h1>' + esc(c.title) + '</h1><div class="sb">' + esc(c.sub || '') + '<p>이 카드는 내용을 채우는 중입니다.</p></div>';
    else if (k === 0) body = '<div class="sgrid cover"><div>' + sk + ' · ' + minutesOf(c.id) + '분</div><h1>' + esc(c.title) + '</h1><div class="sb">' + c.lead + '</div></div><div>' + (goalsHTML(c) || '<div class="panel">' + factsHTML(c) + '</div>') + '</div></div>' + (c.table ? '<div class="sb wide">' + tableHTML(c) + '</div>' : '');
    else if (k <= c.steps.length) {
      var s = c.steps[k - 1], txt = sk + ' · ' + (concept ? '핵심' : '순서') + ' ' + k + '/' + c.steps.length + '</div><h1><span class="sn">' + (k < 10 ? '0' : '') + k + '</span>' + esc(s.t) + '</h1><div class="sb">' + enHTML(s.en) + '<div>' + s.d + '</div>' + warnHTML(s) + '</div>';
      body = s.shot ? '<div class="sgrid"><div>' + txt + '</div><div>' + shotHTML(c, k - 1) + '</div></div>' : txt;
    } else body = sk + ' · 정리</div><h1>확인 기준과 프롬프트</h1><div class="sb">' + (c.success ? '<div class="ok">' + esc(c.success) + '</div>' : '') + promptsHTML(c) + '</div>';
    app.innerHTML = '<div class="wrap" style="--c:' + col(c) + '">' + minimap(c) + '</div><div class="slide" style="--c:' + col(c) + '">' + body + '</div>' + teacherHTML(c);
    bindShots(); bindCopy(c); window.scrollTo(0, 0);
  }

  /* ── 넘기기 (F2) ── */
  function step(dir) {
    if (cur.view !== 'card') return;
    var c = byId[cur.id], lec = root.classList.contains('lec');
    if (lec) {
      if (dir > 0 && cur.slide < lastSlide(c)) return go('#/card/' + c.id + '/' + (cur.slide + 1));
      if (dir < 0 && cur.slide > 0) return go('#/card/' + c.id + '/' + (cur.slide - 1));
    }
    var t = dir > 0 ? nextOf(c.id) : prevOf(c.id);
    if (!t || !byId[t]) { toast(dir > 0 ? '마지막 카드입니다' : '첫 카드입니다'); return; }
    go('#/card/' + t + '/' + (dir < 0 && lec ? lastSlide(byId[t]) : 0));
  }

  /* ── 묶어 쓰는 동작 ── */
  function copyText(text, btn, msg) {
    function ok() { if (!btn) return toast(msg); var old = btn.textContent; btn.textContent = msg; btn.classList.add('done'); setTimeout(function () { btn.textContent = old; btn.classList.remove('done'); }, 1500); }
    function fb() { var a = document.createElement('textarea'); a.value = text; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) { } a.remove(); ok(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fb); else fb();
  }
  function bindCopy(c) { app.querySelectorAll('.copy').forEach(function (b) { b.onclick = function () { copyText(c.prompts[+b.dataset.i].p, b, '✓ 복사됨 · 카톡에 붙여 넣으세요'); }; }); }
  function bindCardTools(c) {
    var map = { pr: function () { printCards([c.id]); }, lnk: function (e) { copyText(publicUrl(), e.target, '복사됨'); }, qrc: function () { showQR(publicUrl()); }, lec2: function () { setLec(true); } };
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) el.onclick = map[id]; });
  }
  function bindChecklist(c) {
    var boxes = [].slice.call(app.querySelectorAll('.check input'));
    function upd() { var on = boxes.filter(function (b) { return b.checked; }).map(function (b) { return +b.dataset.i; }); setChk(c.id, on); document.getElementById('pb').style.width = (on.length / boxes.length * 100) + '%'; document.getElementById('pc').textContent = on.length + '/' + boxes.length; }
    boxes.forEach(function (b) { b.onchange = upd; }); if (boxes.length) upd();
  }
  function bindShots() {
    app.querySelectorAll('.shot').forEach(function (f) {
      var img = f.querySelector('img');
      function miss() { f.classList.add('missing'); f.onclick = null; var g = f.closest('.sgrid'); if (g) g.classList.add('one'); }
      img.addEventListener('error', miss);
      if (img.complete && img.naturalWidth === 0) miss();
      f.onclick = function () { if (!f.classList.contains('missing')) zoomShot(byId[f.dataset.card], +f.dataset.step); };   // F10
    });
  }
  function publicUrl() { return location.origin + location.pathname + location.hash; }

  /* ── 오버레이: QR (F5) · 캡처 확대 (F10) ── */
  var ov = document.getElementById('ov'), ovbox = document.getElementById('ovbox'), lastFocus = null;
  function openOverlay(html) { lastFocus = document.activeElement; ovbox.innerHTML = html; ov.hidden = false; document.getElementById('ovClose').focus(); }
  function closeOverlay() { if (ov.hidden) return; ov.hidden = true; ovbox.innerHTML = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function showQR(url) {
    if (typeof window.qrcode !== 'function') { toast('QR 파일(lib/qrcode.js)을 불러오지 못했습니다'); return; }
    var q = window.qrcode(0, 'M'); q.addData(url); q.make();
    openOverlay('<div class="qrwrap">' + q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }) + '</div><div class="qrurl">' + esc(url.replace(/^https?:\/\//, '')) + '</div>');
  }
  function zoomShot(c, si) {
    if (!c || !c.steps[si] || !c.steps[si].shot) return;
    openOverlay(shotHTML(c, si) + '<p>' + esc(c.steps[si].shot.alt) + '</p>');
    var f = ovbox.querySelector('.shot'), img = f.querySelector('img');
    f.onclick = null; img.addEventListener('error', function () { f.classList.add('missing'); }); if (img.complete && img.naturalWidth === 0) f.classList.add('missing');
  }
  ov.addEventListener('click', function (e) { if (e.target === ov) closeOverlay(); });
  document.getElementById('ovClose').onclick = closeOverlay;

  /* ── 타이머 (F9) ── */
  var tEl = document.getElementById('timer'), tVal = document.getElementById('tval'), tStart = document.getElementById('tStart'), tLeft = 0, tRun = null;
  function tShow() { var s = Math.abs(tLeft), m = Math.floor(s / 60), r = s % 60; tVal.textContent = (tLeft < 0 ? '-' : '') + (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; tEl.classList.toggle('warn', tLeft > 0 && tLeft <= 60); tEl.classList.toggle('over', tLeft <= 0); }
  function tSet() { tLeft = (cur.view === 'card' ? minutesOf(cur.id) : 10) * 60; tShow(); }
  function tStop() { clearInterval(tRun); tRun = null; tStart.textContent = '시작'; }
  function toggleTimer() { if (tEl.hidden) { tEl.hidden = false; if (!tRun) tSet(); } else tEl.hidden = true; }
  tStart.onclick = function () { if (tRun) return tStop(); tStart.textContent = '멈춤'; tRun = setInterval(function () { tLeft--; tShow(); if (tLeft <= -599) tStop(); }, 1000); };
  document.getElementById('tPlus').onclick = function () { tLeft += 60; tShow(); };
  document.getElementById('tMinus').onclick = function () { tLeft = Math.max(0, tLeft - 60); tShow(); };
  document.getElementById('tReset').onclick = function () { tStop(); tSet(); };
  document.getElementById('tClose').onclick = function () { tEl.hidden = true; };

  /* ── 인쇄 (F11) ── */
  function printCards(ids) {
    document.getElementById('printArea').innerHTML = ids.map(function (id) {
      var c = byId[id]; if (!c) return '';
      var h = '<section class="pcard"><div style="color:#666;font-size:9pt">JEY 바이브코딩 — ' + c.id + ' ' + esc(stageName(c)) + '</div><h1>' + esc(c.title) + '</h1><div>' + esc(c.sub || '') + '</div>';
      if (!ready(c)) return h + '<p>(내용 준비 중)</p></section>';
      h += '<div class="pbox">' + c.lead + '</div>' + goalsHTML(c) + tableHTML(c) + c.steps.map(function (s, i) { return '<div class="pbox"><b>' + (i + 1) + '. ' + esc(s.t) + '</b>' + enHTML(s.en) + '<div>' + s.d + '</div>' + warnHTML(s) + (s.shot ? shotHTML(c, i) : '') + '</div>'; }).join('');
      if (c.success) h += '<div class="pbox"><b>확인 기준</b><div>' + esc(c.success) + '</div></div>';
      if (c.prompts) h += promptsHTML(c);
      if (c.sources && c.sources.length) h += '<div class="pbox"><b>출처</b>' + c.sources.map(function (x) { return '<div>' + esc(x[0]) + ' — ' + esc(x[1]) + '</div>'; }).join('') + '</div>';
      return h + '</section>';
    }).join('');
    setTimeout(function () { try { window.print(); } catch (e) { toast('이 화면에서는 인쇄할 수 없습니다'); } }, 150);
  }

  /* ── 버튼 · 키보드 · 밀기 ── */
  function setLec(on) { root.classList.toggle('lec', on); if (cur.view === 'card') renderCard(); updateTop(); }
  document.getElementById('bLec').onclick = function () { setLec(!root.classList.contains('lec')); };
  document.getElementById('bBig').onclick = function () { var on = root.classList.toggle('big'); store.set('jey-big', on ? '1' : '0'); updateTop(); };
  document.getElementById('bTimer').onclick = toggleTimer;
  document.getElementById('bQr').onclick = function () { showQR(publicUrl()); };
  document.getElementById('lPrev').onclick = function () { step(-1); };
  document.getElementById('lNext').onclick = function () { step(1); };
  if (store.get('jey-big') === '1') root.classList.add('big');

  document.addEventListener('keydown', function (e) {
    var t = e.target, tag = (t && t.tagName) || '';
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k === 'Escape') { if (!ov.hidden) closeOverlay(); else if (!tEl.hidden) tEl.hidden = true; else if (root.classList.contains('lec')) setLec(false); return; }
    if (!ov.hidden) return;
    if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); step(1); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); step(-1); }
    else if (k === 'l' || k === 'L') setLec(!root.classList.contains('lec'));
    else if (k === 't' || k === 'T') toggleTimer();
    else if (k === 'q' || k === 'Q') showQR(publicUrl());
    else if (k === 'p' || k === 'P') printCards(cur.view === 'card' ? [cur.id] : CARDS.map(function (c) { return c.id; }));
  });
  var tx = null, ty = null;
  document.addEventListener('touchstart', function (e) { if (e.touches.length === 1) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; } else tx = null; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (tx === null || !root.classList.contains('lec') || !ov.hidden) return;
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 50) step(dx < 0 ? 1 : -1);
  }, { passive: true });

  window.addEventListener('hashchange', route);
  route();
})();
