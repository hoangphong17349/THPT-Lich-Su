/* ============================================================
   exam-loader.js — bộ nạp đề dùng chung cho mọi trang giao diện.
   Mỗi chương/mục học có file đề riêng; bộ nạp chọn file theo tham số URL.

   Cách hoạt động: trang giao diện mở file đề trong một khung ẩn,
   file đề gửi dữ liệu về qua postMessage, rồi bộ nạp kiểm tra và
   chuẩn hoá dữ liệu trước khi giao cho trang giao diện dùng.
   Cách này chạy được cả khi mở file trực tiếp (file://) lẫn khi
   đưa lên GitHub Pages.

   HỖ TRỢ DẠNG ĐÚNG/SAI (Phần II): câu có "type": "tf" với
   "statements": [các ý a,b,c,d] và "ans": "TTFS" (T/Đ = Đúng, F/S = Sai).
   Loader tự tách mỗi ý thành một câu con với 2 lựa chọn Đúng/Sai,
   mọi trang giao diện chấm điểm bình thường, không cần sửa gì thêm.
   ============================================================ */
(function (global) {
  'use strict';

  var selectedChapter = new URLSearchParams(global.location.search).get('chuong');
  var EXAM_FILE = selectedChapter === 'hki' ? 'de-on-tap-hki.html' :
                  selectedChapter === '5' ? 'de-kiem-tra-chuong-5.html' : 'de-kiem-tra.html';
  var TIMEOUT_MS = 6000;
  var LETTERS = ['A', 'B', 'C', 'D'];
  var DEFAULT_RANDOM = 10;              // số câu của chế độ ngẫu nhiên
  var DEFAULT_PICK_MAX = 20;            // số câu tối đa của chế độ tự chọn

  /* ---------- tiện ích nhỏ ---------- */
  function isStr(v) { return typeof v === 'string'; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function joinList(list, lastSep) {
    if (list.length <= 1) return list.join('');
    return list.slice(0, -1).join(', ') + lastSep + list[list.length - 1];
  }
  function posInt(v) { return typeof v === 'number' && isFinite(v) && v >= 1 && Math.floor(v) === v; }

  function makeError(messages) {
    var err = new Error(messages.join('\n'));
    err.messages = messages;
    return err;
  }

  /* ---------- kiểm tra + chuẩn hoá dữ liệu đề ---------- */
  function normalize(raw) {
    var errors = [];
    function bad(msg) { if (errors.length < 15) errors.push(msg); else if (errors.length === 15) errors.push('… và còn lỗi khác.'); }

    if (!raw || typeof raw !== 'object') {
      return { exam: null, errors: ['Dữ liệu đề không hợp lệ (EXAM phải là một đối tượng { ... }).'] };
    }

    // Các phần thi
    var sections = [], sectionById = {};
    if (!Array.isArray(raw.sections) || !raw.sections.length) {
      bad('Thiếu danh sách phần thi "sections".');
    } else {
      raw.sections.forEach(function (s, i) {
        if (!s || !isStr(s.id) || !s.id) { bad('Phần thi thứ ' + (i + 1) + ': thiếu "id".'); return; }
        if (sectionById[s.id]) { bad('Phần thi "' + s.id + '" bị trùng id.'); return; }
        var sec = {
          id: s.id,
          label: isStr(s.label) && s.label ? s.label : 'Phần ' + s.id,
          hint: isStr(s.hint) ? s.hint : '',
          instruction: isStr(s.instruction) ? s.instruction : ''
        };
        sections.push(sec);
        sectionById[sec.id] = sec;
      });
    }

    // Các câu hỏi
    var questions = [];
    if (!Array.isArray(raw.questions) || raw.questions.length < 2) {
      bad('Danh sách "questions" phải có ít nhất 2 câu.');
    } else {
      raw.questions.forEach(function (item, i) {
        var n = i + 1;
        if (!item || typeof item !== 'object') { bad('Câu ' + n + ': không phải một đối tượng { ... }.'); return; }
        var ok = true;

        if (!isStr(item.sec) || !sectionById[item.sec]) {
          bad('Câu ' + n + ': "sec" = ' + JSON.stringify(item.sec) + ' không trùng id phần thi nào.');
          ok = false;
        }
        if (item.q != null && !isStr(item.q)) { bad('Câu ' + n + ': "q" phải là chuỗi chữ.'); ok = false; }

        /* ===== Dạng ĐÚNG/SAI: { type:"tf", statements:[...], ans:"TTFS" } ===== */
        if (item.type === 'tf') {
          var st = Array.isArray(item.statements) ? item.statements : item.opts;
          var fl = null;
          if (Array.isArray(item.ans)) fl = item.ans.map(Boolean);
          else if (isStr(item.ans)) {
            fl = item.ans.toLowerCase().split('').map(function (c) {
              return (c === 't' || c === 'd' || c === 'đ' || c === '1');   // T/Đ = Đúng, còn lại = Sai
            });
          }
          if (!Array.isArray(st) || st.length < 2 || st.length > 4 || !st.every(isStr) ||
              !Array.isArray(fl) || fl.length !== st.length) {
            bad('Câu ' + n + ': dạng Đúng/Sai cần "statements" (2–4 phát biểu) và "ans" là chuỗi T/F cùng số ý (vd "TTFS").');
            return;
          }
          var TF_L = ['a', 'b', 'c', 'd'];
          if (ok) st.forEach(function (s, oi) {
            var body = String(s).replace(/^[a-dA-D][\)\.]\s*/, '').trim();  // bỏ sẵn "a)" nếu có
            var head = item.q ? item.q.trim() + ' — ' : '';
            questions.push({
              n: n, sec: item.sec, type: 'tf',
              q: head + TF_L[oi] + ') ' + body,
              hint: sectionById[item.sec].hint,
              opts: ['Đúng', 'Sai'],
              ans: fl[oi] ? 0 : 1,          // 0 = "Đúng" là đúng, 1 = "Sai" là đúng
              text: 'Question ' + n + TF_L[oi].toUpperCase() + '. ' + head + TF_L[oi] + ') ' + body
            });
          });
          return;
        }

        var opts = item.opts;
        if (!Array.isArray(opts) || opts.length < 2 || opts.length > LETTERS.length ||
            !opts.every(function (o) { return isStr(o) && o !== ''; })) {
          bad('Câu ' + n + ': "opts" phải có từ 2 đến ' + LETTERS.length + ' đáp án, mỗi đáp án là chữ không rỗng.');
          ok = false;
        }

        var ans = -1;
        if (isStr(item.ans) && /^[A-Da-d]$/.test(item.ans)) ans = item.ans.toUpperCase().charCodeAt(0) - 65;
        else if (typeof item.ans === 'number' && Math.floor(item.ans) === item.ans) ans = item.ans;
        if (ok && !(ans >= 0 && ans < opts.length)) {
          bad('Câu ' + n + ': "ans" = ' + JSON.stringify(item.ans) + ' không hợp lệ (dùng "A", "B", "C" hoặc "D" khớp số đáp án).');
          ok = false;
        }
        if (!ok) return;

        var sec = sectionById[item.sec];
        var q = isStr(item.q) ? item.q.trim() : '';
        // Dạng gọn dùng cho các trang hiển thị từng câu: "Question n. nội dung — gợi ý."
        var body = [q, sec.hint].filter(Boolean).join(' — ');
        if (sec.hint && !/[.?!:]$/.test(body)) body += '.';

        questions.push({
          n: n,
          sec: item.sec,
          q: q,
          hint: sec.hint,
          opts: opts.slice(),
          ans: ans,
          text: 'Question ' + n + '.' + (body ? ' ' + body : '')
        });
      });
    }

    // Đánh lại số câu liên tục sau khi tách ý Đúng/Sai
    questions.forEach(function (q, j) {
      q.n = j + 1;
      q.text = 'Question ' + q.n + '. ' + String(q.text || q.q).replace(/^Question\s+\d+[a-d]?\.\s*/i, '');
    });

    if (errors.length) return { exam: null, errors: errors };

    var total = questions.length;
    var used = {};
    questions.forEach(function (x) { used[x.sec] = true; });
    var sectionsUsed = sections.filter(function (s) { return used[s.id]; });

    var minutes = posInt(raw.minutes) ? raw.minutes : Math.max(1, Math.ceil(total * 0.3));
    var randomCount = Math.min(posInt(raw.randomCount) ? raw.randomCount : DEFAULT_RANDOM, total);
    var pickMax = Math.min(posInt(raw.pickMax) ? raw.pickMax : DEFAULT_PICK_MAX, total);
    var subject = isStr(raw.subject) ? raw.subject.trim() : '';
    var grade = isStr(raw.grade) ? raw.grade.trim() : '';
    var topics = Array.isArray(raw.topics) ? raw.topics.filter(isStr).map(function (t) { return t.trim(); }).filter(Boolean) : [];

    return {
      errors: [],
      exam: {
        subject: subject,
        grade: grade,
        eyebrow: [subject, grade].filter(Boolean).join(' '),
        topics: topics,
        topicsLower: joinList(topics.map(function (t) { return t.toLowerCase(); }), ' và '),
        topicsTitle: joinList(topics.map(cap), ' & '),
        subtitle: (grade ? grade + ' \u00A0·\u00A0 ' : '') + total + ' câu hỏi' + (topics.length ? ' \u00A0·\u00A0 ' + joinList(topics.map(cap), ' & ') : ''),
        intro: 'Luyện tập ' + (topics.length ? joinList(topics.map(function (t) { return t.toLowerCase(); }), ' và ') + ' ' : '') +
               'với ' + total + ' câu hỏi được biên soạn kỹ lưỡng.',
        sections: sectionsUsed,
        sectionCount: sectionsUsed.length,
        questions: questions,
        total: total,
        minutes: minutes,
        randomCount: randomCount,
        pickMax: pickMax
      }
    };
  }

  /* ---------- nạp file đề ---------- */
  function load(file, onDone, onFail) {
    var frame = document.createElement('iframe');
    frame.style.display = 'none';
    var done = false;

    function finish(msg) {
      if (done) return;
      done = true;
      frame.remove();
      (msg && msg.type === 'exam-data' ? onDone : onFail)(msg);
    }

    global.addEventListener('message', function (ev) {
      if (ev.data && (ev.data.type === 'exam-data' || ev.data.type === 'exam-error')) finish(ev.data);
    });

    global.setTimeout(function () {
      finish({ type: 'exam-error', message: 'Không nhận được dữ liệu từ file đề trong ' + (TIMEOUT_MS / 1000) + ' giây.' });
    }, TIMEOUT_MS);

    frame.src = file;
    document.body.appendChild(frame);
  }

  function fail(msg) { return makeError([msg && msg.message ? msg.message : 'Nạp đề thất bại.']); }

  function fill(target, text) {
    var el = global.document.querySelector(target);
    if (el) el.textContent = text || '';
  }

  global.ExamLoader = {
    normalize: normalize,
    LETTERS: LETTERS,
    load: load,
    fail: fail,
    fill: fill
  };
})(window);
