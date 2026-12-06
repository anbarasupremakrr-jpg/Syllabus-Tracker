/* SyllabusTrack: vanilla JS, no dependencies. Data lives in LocalStorage. */
(function () {
  'use strict';

  var KEY = 'syllabustrack:v1';
  var THEME_KEY = 'syllabustrack:theme';
  var DIFFS = ['easy', 'medium', 'hard'];
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  var seq = 0;
  var filter = 'all';
  var collapsed = new Set();
  var lastToggled = null;

  /* ---------- Helpers ---------- */

  function uid() {
    seq += 1;
    return Date.now().toString(36) + seq.toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function clean(value, max) {
    return String(value == null ? '' : value).trim().slice(0, max);
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function dateStr(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function todayStr() { return dateStr(new Date()); }

  function addDays(str, n) {
    var p = str.split('-').map(Number);
    return dateStr(new Date(p[0], p[1] - 1, p[2] + n));
  }

  function daysUntil(str) {
    var p = str.split('-').map(Number);
    var target = new Date(p[0], p[1] - 1, p[2]);
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target - today) / 86400000);
  }

  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v == null) return;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'checked') node.checked = !!v;
      else node.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var kid = arguments[i];
      if (kid == null || kid === false) continue;
      if (Array.isArray(kid)) kid.forEach(function (c) { if (c) node.append(c); });
      else node.append(kid);
    }
    return node;
  }

  /* ---------- State ---------- */

  function sanitize(data) {
    var out = { subjects: [], streak: { count: 0, last: '' } };
    if (!data || !Array.isArray(data.subjects)) return out;

    data.subjects.slice(0, 100).forEach(function (s) {
      var name = clean(s && s.name, 80);
      if (!name) return;
      var units = (Array.isArray(s.units) ? s.units : []).slice(0, 100).map(function (u) {
        var topics = (Array.isArray(u && u.topics) ? u.topics : []).slice(0, 500).map(function (t) {
          return {
            id: uid(),
            title: clean(t && t.title, 120),
            done: !!(t && t.done),
            difficulty: DIFFS.indexOf(t && t.difficulty) >= 0 ? t.difficulty : 'medium',
            weak: !!(t && t.weak)
          };
        }).filter(function (t) { return t.title; });
        return { id: uid(), name: clean(u && u.name, 80) || 'Untitled unit', topics: topics };
      });
      out.subjects.push({
        id: uid(),
        name: name,
        code: clean(s.code, 20),
        examDate: DATE_RE.test(s.examDate || '') ? s.examDate : '',
        units: units
      });
    });

    var st = data.streak;
    if (st && Number.isInteger(st.count) && st.count >= 0) {
      out.streak = { count: st.count, last: DATE_RE.test(st.last || '') ? st.last : '' };
    }
    return out;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return sanitize(JSON.parse(raw));
    } catch (e) { /* fall through to empty state */ }
    return sanitize(null);
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not save to LocalStorage:', e);
    }
  }

  var state = load();

  function findSubject(id) {
    return state.subjects.find(function (s) { return s.id === id; });
  }

  function stats(subject) {
    var total = 0, done = 0;
    subject.units.forEach(function (u) {
      u.topics.forEach(function (t) { total += 1; if (t.done) done += 1; });
    });
    return { total: total, done: done };
  }

  function pctOf(done, total) { return total ? Math.round((done / total) * 100) : 0; }

  /* ---------- Streak ---------- */

  function bumpStreak() {
    var today = todayStr();
    var st = state.streak;
    if (st.last === today) return;
    st.count = st.last === addDays(today, -1) ? st.count + 1 : 1;
    st.last = today;
  }

  function currentStreak() {
    var today = todayStr();
    var st = state.streak;
    return st.last === today || st.last === addDays(today, -1) ? st.count : 0;
  }

  /* ---------- Rendering ---------- */

  var summaryRefs = {
    pct: document.getElementById('overallPct'),
    bar: document.getElementById('overallBar'),
    count: document.getElementById('overallCount'),
    streak: document.getElementById('streakVal'),
    nextVal: document.getElementById('nextExamVal'),
    nextName: document.getElementById('nextExamName'),
    target: document.getElementById('targetVal')
  };
  var subjectsEl = document.getElementById('subjects');

  function renderSummary() {
    var total = 0, done = 0, next = null, target = 0;

    state.subjects.forEach(function (s) {
      var st = stats(s);
      total += st.total;
      done += st.done;
      if (!s.examDate) return;
      var d = daysUntil(s.examDate);
      if (d < 0) return;
      if (!next || d < next.days) next = { name: s.name, days: d };
      var remaining = st.total - st.done;
      if (remaining > 0) target += Math.ceil(remaining / Math.max(d, 1));
    });

    var pct = pctOf(done, total);
    summaryRefs.pct.textContent = pct + '%';
    summaryRefs.bar.setAttribute('aria-valuenow', String(pct));
    summaryRefs.bar.firstElementChild.style.width = pct + '%';
    summaryRefs.count.textContent = done + ' of ' + plural(total, 'topic') + ' done';

    summaryRefs.streak.textContent = plural(currentStreak(), 'day');

    if (next) {
      summaryRefs.nextVal.textContent = next.days === 0 ? 'Today' : next.days === 1 ? 'Tomorrow' : plural(next.days, 'day');
      summaryRefs.nextName.textContent = next.name;
    } else {
      summaryRefs.nextVal.textContent = 'None set';
      summaryRefs.nextName.textContent = 'Add an exam date';
    }

    summaryRefs.target.textContent = plural(target, 'topic');
  }

  function countdownChip(days) {
    if (days == null) return null;
    var text, urgent = false;
    if (days < 0) text = 'Exam over';
    else if (days === 0) { text = 'Exam today'; urgent = true; }
    else if (days === 1) { text = 'Exam tomorrow'; urgent = true; }
    else { text = plural(days, 'day') + ' left'; urgent = days <= 7; }
    return el('span', { class: 'countdown' + (urgent ? ' urgent' : ''), text: text });
  }

  function targetText(days, remaining, total) {
    if (total === 0) return 'Add units and topics to get a daily target.';
    if (remaining === 0) return 'All topics covered.';
    if (days == null) return 'Set an exam date to get a daily target.';
    if (days < 0) return 'The exam date has passed.';
    if (days === 0) return 'Revise ' + plural(remaining, 'remaining topic') + ' today.';
    return 'Aim for ' + plural(Math.ceil(remaining / days), 'topic') + ' a day to finish in time.';
  }

  function matches(t) {
    if (filter === 'pending') return !t.done;
    if (filter === 'weak') return t.weak;
    if (filter === 'hard') return t.difficulty === 'hard';
    return true;
  }

  function topicItem(t) {
    var cls = 'topic' + (t.done ? ' done' : '') + (lastToggled === t.id ? ' sweep' : '');
    return el('li', { class: cls, 'data-tid': t.id },
      el('label', { class: 't-main' },
        el('input', { type: 'checkbox', checked: t.done, 'data-action': 'toggle-done', 'data-fid': 'cb:' + t.id }),
        el('span', { class: 'title', text: t.title })
      ),
      el('div', { class: 't-controls' },
        el('button', {
          type: 'button', class: 'mini diff-' + t.difficulty, 'data-action': 'cycle-diff',
          'data-fid': 'diff:' + t.id, 'aria-label': 'Difficulty: ' + t.difficulty + '. Click to change.',
          text: t.difficulty.charAt(0).toUpperCase() + t.difficulty.slice(1)
        }),
        el('button', {
          type: 'button', class: 'mini', 'data-action': 'toggle-weak', 'data-fid': 'weak:' + t.id,
          'aria-pressed': String(t.weak), 'aria-label': 'Mark as weak topic', text: 'Weak'
        }),
        el('button', {
          type: 'button', class: 'mini remove', 'data-action': 'delete-topic', 'data-fid': 'del:' + t.id,
          'aria-label': 'Remove topic ' + t.title, text: '\u00d7'
        })
      )
    );
  }

  function unitBlock(u) {
    var visible = u.topics.filter(matches);
    if (filter !== 'all' && visible.length === 0) return null;
    var doneCount = u.topics.filter(function (t) { return t.done; }).length;

    return el('div', { class: 'unit', 'data-uid': u.id },
      el('div', { class: 'unit-head' },
        el('h3', { text: u.name }),
        el('span', { class: 'unit-count', text: doneCount + '/' + u.topics.length + ' done' }),
        el('span', { class: 'spacer' }),
        el('button', { type: 'button', class: 'link-btn', 'data-action': 'rename-unit', 'data-fid': 'ren:' + u.id, text: 'Rename' }),
        el('button', { type: 'button', class: 'link-btn danger', 'data-action': 'delete-unit', 'data-fid': 'delu:' + u.id, text: 'Delete unit' })
      ),
      el('ul', { class: 'topics' }, visible.map(topicItem)),
      filter === 'all' ? el('form', { class: 'add-topic', 'data-action': 'add-topic' },
        el('input', {
          type: 'text', maxlength: '120', placeholder: 'Add a topic and press Enter',
          'aria-label': 'Add a topic to ' + u.name, 'data-fid': 'add:' + u.id
        })
      ) : null
    );
  }

  function subjectCard(s) {
    var st = stats(s);
    var pct = pctOf(st.done, st.total);
    var remaining = st.total - st.done;
    var days = s.examDate ? daysUntil(s.examDate) : null;
    var isCollapsed = collapsed.has(s.id);

    var head = el('div', { class: 'subject-head' },
      el('div', { class: 'title-row' },
        el('h2', { text: s.name }),
        s.code ? el('span', { class: 'code', text: s.code }) : null,
        countdownChip(days)
      ),
      el('div', {
        class: 'bar', role: 'progressbar', 'aria-label': s.name + ' progress',
        'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct)
      }, el('span', { style: 'width:' + pct + '%' })),
      el('p', { class: 'meta', text: st.done + ' of ' + plural(st.total, 'topic') + ' done (' + pct + '%)' }),
      el('p', { class: 'target', text: targetText(days, remaining, st.total) }),
      el('div', { class: 'subject-actions' },
        el('button', { type: 'button', class: 'link-btn', 'data-action': 'add-unit', 'data-fid': 'au:' + s.id, text: 'Add unit' }),
        el('button', { type: 'button', class: 'link-btn', 'data-action': 'edit-subject', 'data-fid': 'es:' + s.id, text: 'Edit subject' }),
        el('button', {
          type: 'button', class: 'link-btn', 'data-action': 'toggle-collapse', 'data-fid': 'tc:' + s.id,
          'aria-expanded': String(!isCollapsed), text: isCollapsed ? 'Show topics' : 'Hide topics'
        }),
        el('button', { type: 'button', class: 'link-btn danger', 'data-action': 'delete-subject', 'data-fid': 'ds:' + s.id, text: 'Delete subject' })
      )
    );

    var body = null;
    if (!isCollapsed) {
      var blocks = s.units.map(unitBlock).filter(Boolean);
      if (s.units.length === 0) {
        body = el('p', { class: 'hint', text: 'No units yet. Add a unit and paste its topics, one per line.' });
      } else if (blocks.length === 0) {
        body = el('p', { class: 'hint', text: 'No topics match this filter.' });
      } else {
        body = el('div', null, blocks);
      }
    }

    return el('article', { class: 'subject', 'data-sid': s.id }, head, body);
  }

  function renderSubjects() {
    subjectsEl.textContent = '';
    if (state.subjects.length === 0) {
      subjectsEl.append(
        el('div', { class: 'empty' },
          el('h2', { text: 'Add your first subject' }),
          el('p', { text: 'Create a subject, add its units, and paste the topics from your syllabus. Tick them off as you revise.' }),
          el('div', { class: 'row' },
            el('button', { type: 'button', class: 'btn primary', 'data-empty': 'add', text: 'Add subject' }),
            el('button', { type: 'button', class: 'btn', 'data-empty': 'sample', text: 'Load sample data' })
          )
        )
      );
      return;
    }
    state.subjects.forEach(function (s) { subjectsEl.append(subjectCard(s)); });
  }

  function render() {
    var active = document.activeElement;
    var fid = active && active.dataset ? active.dataset.fid : null;
    renderSummary();
    renderSubjects();
    lastToggled = null;
    if (fid) {
      var node = document.querySelector('[data-fid="' + CSS.escape(fid) + '"]');
      if (node) node.focus();
    }
  }

  /* ---------- Dialogs ---------- */

  var subjectDialog = document.getElementById('subjectDialog');
  var unitDialog = document.getElementById('unitDialog');

  function openSubjectDialog(subject) {
    document.getElementById('subjectDialogTitle').textContent = subject ? 'Edit subject' : 'Add subject';
    document.getElementById('sId').value = subject ? subject.id : '';
    document.getElementById('sName').value = subject ? subject.name : '';
    document.getElementById('sCode').value = subject ? subject.code : '';
    document.getElementById('sDate').value = subject ? subject.examDate : '';
    subjectDialog.showModal();
    document.getElementById('sName').focus();
  }

  function openUnitDialog(subject) {
    document.getElementById('uSubject').value = subject.id;
    document.getElementById('uName').value = '';
    document.getElementById('uTopics').value = '';
    unitDialog.showModal();
    document.getElementById('uName').focus();
  }

  document.getElementById('subjectForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = clean(document.getElementById('sName').value, 80);
    if (!name) return;
    var id = document.getElementById('sId').value;
    var code = clean(document.getElementById('sCode').value, 20);
    var date = document.getElementById('sDate').value;
    date = DATE_RE.test(date) ? date : '';

    if (id) {
      var s = findSubject(id);
      if (s) { s.name = name; s.code = code; s.examDate = date; }
    } else {
      state.subjects.push({ id: uid(), name: name, code: code, examDate: date, units: [] });
    }
    save();
    subjectDialog.close();
    render();
  });

  document.getElementById('unitForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var s = findSubject(document.getElementById('uSubject').value);
    var name = clean(document.getElementById('uName').value, 80);
    if (!s || !name) return;

    var topics = document.getElementById('uTopics').value
      .split('\n')
      .map(function (line) { return clean(line, 120); })
      .filter(Boolean)
      .slice(0, 200)
      .map(function (title) {
        return { id: uid(), title: title, done: false, difficulty: 'medium', weak: false };
      });

    s.units.push({ id: uid(), name: name, topics: topics });
    collapsed.delete(s.id);
    save();
    unitDialog.close();
    render();
  });

  document.addEventListener('click', function (e) {
    var closer = e.target.closest('[data-close]');
    if (closer) closer.closest('dialog').close();
  });

  /* ---------- Subject list events ---------- */

  subjectsEl.addEventListener('click', function (e) {
    var empty = e.target.closest('[data-empty]');
    if (empty) {
      if (empty.dataset.empty === 'add') openSubjectDialog(null);
      else loadSample();
      return;
    }

    var btn = e.target.closest('button[data-action]');
    if (!btn) return;

    var sid = btn.closest('[data-sid]');
    var s = sid ? findSubject(sid.dataset.sid) : null;
    if (!s) return;
    var uEl = btn.closest('[data-uid]');
    var u = uEl ? s.units.find(function (x) { return x.id === uEl.dataset.uid; }) : null;
    var tEl = btn.closest('[data-tid]');
    var t = tEl && u ? u.topics.find(function (x) { return x.id === tEl.dataset.tid; }) : null;

    switch (btn.dataset.action) {
      case 'toggle-collapse':
        if (collapsed.has(s.id)) collapsed.delete(s.id); else collapsed.add(s.id);
        break;
      case 'edit-subject':
        openSubjectDialog(s);
        return;
      case 'add-unit':
        openUnitDialog(s);
        return;
      case 'delete-subject':
        if (!confirm('Delete "' + s.name + '" and all its topics?')) return;
        state.subjects = state.subjects.filter(function (x) { return x.id !== s.id; });
        break;
      case 'rename-unit':
        if (!u) return;
        var newName = clean(prompt('Rename unit', u.name), 80);
        if (!newName) return;
        u.name = newName;
        break;
      case 'delete-unit':
        if (!u || !confirm('Delete unit "' + u.name + '"?')) return;
        s.units = s.units.filter(function (x) { return x.id !== u.id; });
        break;
      case 'cycle-diff':
        if (!t) return;
        t.difficulty = DIFFS[(DIFFS.indexOf(t.difficulty) + 1) % DIFFS.length];
        break;
      case 'toggle-weak':
        if (!t) return;
        t.weak = !t.weak;
        break;
      case 'delete-topic':
        if (!t) return;
        u.topics = u.topics.filter(function (x) { return x.id !== t.id; });
        break;
      default:
        return;
    }
    save();
    render();
  });

  subjectsEl.addEventListener('change', function (e) {
    var box = e.target;
    if (!box.matches || !box.matches('input[data-action="toggle-done"]')) return;
    var tEl = box.closest('[data-tid]');
    var uEl = box.closest('[data-uid]');
    var sEl = box.closest('[data-sid]');
    var s = sEl && findSubject(sEl.dataset.sid);
    var u = s && s.units.find(function (x) { return x.id === uEl.dataset.uid; });
    var t = u && u.topics.find(function (x) { return x.id === tEl.dataset.tid; });
    if (!t) return;
    t.done = box.checked;
    if (t.done) { bumpStreak(); lastToggled = t.id; }
    save();
    render();
  });

  subjectsEl.addEventListener('submit', function (e) {
    var form = e.target.closest('form[data-action="add-topic"]');
    if (!form) return;
    e.preventDefault();
    var input = form.querySelector('input');
    var title = clean(input.value, 120);
    if (!title) return;
    var s = findSubject(form.closest('[data-sid]').dataset.sid);
    var uId = form.closest('[data-uid]').dataset.uid;
    var u = s && s.units.find(function (x) { return x.id === uId; });
    if (!u) return;
    u.topics.push({ id: uid(), title: title, done: false, difficulty: 'medium', weak: false });
    save();
    render();
  });

  /* ---------- Filters ---------- */

  document.querySelector('.filters').addEventListener('click', function (e) {
    var chip = e.target.closest('[data-filter]');
    if (!chip) return;
    filter = chip.dataset.filter;
    document.querySelectorAll('.filters [data-filter]').forEach(function (c) {
      c.setAttribute('aria-pressed', String(c === chip));
    });
    render();
  });

  /* ---------- Export / Import ---------- */

  function exportData() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'syllabustrack-backup-' + todayStr() + '.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  var importFile = document.getElementById('importFile');

  importFile.addEventListener('change', function () {
    var file = importFile.files[0];
    importFile.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { alert('That file is too large to be a SyllabusTrack backup.'); return; }

    var reader = new FileReader();
    reader.onload = function () {
      var parsed;
      try { parsed = sanitize(JSON.parse(reader.result)); }
      catch (err) { alert('This file is not valid JSON.'); return; }
      if (parsed.subjects.length === 0) { alert('No subjects found in this file.'); return; }
      if (!confirm('Replace your current data with ' + plural(parsed.subjects.length, 'subject') + ' from this file?')) return;
      state = parsed;
      save();
      render();
    };
    reader.readAsText(file);
  });

  /* ---------- Theme ---------- */

  var themeBtn = document.getElementById('themeBtn');

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeBtn.setAttribute('aria-pressed', String(theme === 'dark'));
    themeBtn.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
  }

  themeBtn.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
  });

  /* ---------- Sample data ---------- */

  function loadSample() {
    var today = todayStr();
    function topics(list) {
      return list.map(function (x) {
        return { id: uid(), title: x[0], done: !!x[1], difficulty: x[2] || 'medium', weak: !!x[3] };
      });
    }
    state.subjects = [
      {
        id: uid(), name: 'Engineering Mathematics', code: 'MA301', examDate: addDays(today, 12),
        units: [
          { id: uid(), name: 'Unit 1: Matrices', topics: topics([
            ['Eigenvalues and eigenvectors', true, 'medium'],
            ['Cayley-Hamilton theorem', true, 'hard'],
            ['Diagonalisation', false, 'hard', true],
            ['Quadratic forms', false, 'medium']
          ]) },
          { id: uid(), name: 'Unit 2: Vector calculus', topics: topics([
            ['Gradient, divergence and curl', true, 'easy'],
            ['Green\'s theorem', false, 'medium'],
            ['Stokes\' theorem', false, 'hard', true]
          ]) }
        ]
      },
      {
        id: uid(), name: 'Data Structures', code: 'CS201', examDate: addDays(today, 20),
        units: [
          { id: uid(), name: 'Unit 1: Linear structures', topics: topics([
            ['Arrays and dynamic arrays', true, 'easy'],
            ['Linked lists', true, 'medium'],
            ['Stacks and queues', false, 'easy']
          ]) },
          { id: uid(), name: 'Unit 2: Trees and graphs', topics: topics([
            ['Binary search trees', false, 'medium'],
            ['AVL rotations', false, 'hard', true],
            ['BFS and DFS', false, 'medium']
          ]) }
        ]
      }
    ];
    save();
    render();
  }

  /* ---------- Wire up top bar ---------- */

  document.getElementById('addSubjectBtn').addEventListener('click', function () { openSubjectDialog(null); });
  document.getElementById('exportBtn').addEventListener('click', exportData);
  document.getElementById('importBtn').addEventListener('click', function () { importFile.click(); });

  /* ---------- Init ---------- */

  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
  render();
})();
