# Bộ đề trắc nghiệm Hóa học 12 — README cho AI

Dự án gồm các trang HTML tĩnh: các trang **giao diện** (full.html, random.html…) mở **file đề** trong iframe ẩn, file đề gửi dữ liệu về qua `postMessage`, `exam-loader.js` validate rồi giao cho giao diện. File đề chỉ khác nhau ở khối `const EXAM = {...}` bên trong `<script id="exam-data">`.

## NHIỆM VỤ CỦA AI: sinh file đề hoàn chỉnh từ đề dạng text

Đầu vào: **chỉ README này + một đề trắc nghiệm dạng text**. Đầu ra: **một file HTML hoàn chỉnh** (template bên dưới, chỉ thay khối EXAM). KHÔNG cần yêu cầu người dùng gửi thêm file html mẫu — template đã có đầy đủ ở đây.

### Bước 1 — Đọc đề text
- Tách câu hỏi, đáp án A/B/C/D và đáp án đúng. Đáp án ghi dạng "Đáp án: B", "ĐA: 3" (vị trí 3 → "C"), hoặc đánh dấu `*` trước đáp án đúng.
- Nếu đề phân đoạn (I, II, III…) → tạo `sections` tương ứng với `id` = "I", "II", … Đề không phân đoạn → 1 section `id: "I"`.
- **KHÔNG tự bịa đáp án**: nếu đề không chỉ rõ đáp án đúng, hỏi người dùng trước khi xuất file.
- Giữ nguyên văn câu hỏi và công thức plain text (vd `H2N-CH2-COOH`, `[CH2]2`), không thêm thẻ HTML, không diễn giải lại.

### Bước 2 — Sinh object `EXAM` đúng schema

Đề có 2 dạng câu hỏi, CÙNG nằm trong một mảng `questions` của cùng một file đề:

**Dạng 1 — Trắc nghiệm nhiều phương án (A/B/C/D):**

```js
{
  "sec": "I",                            // phải trùng id của một section
  "q": "Nội dung câu hỏi...",            // không gõ "Câu 1." — số thứ tự tự đánh
  "opts": ["đáp án A", "đáp án B", "đáp án C", "đáp án D"],  // 2–4 chuỗi không rỗng
  "ans": "A"                             // chữ cái A–D, khớp số opts
}
```

**Dạng 2 — Đúng/Sai (các ý a, b, c, d — từng ý chọn Đúng hoặc Sai):**

```js
{
  "type": "tf",                          // KHÔNG có "opts" — loader tự tạo ["Đúng","Sai"]
  "sec": "II",
  "q": "Đề bài chung (nếu có)",          // có thể rỗng hoặc bỏ hẳn
  "statements": ["phát biểu a", "phát biểu b", "phát biểu c", "phát biểu d"],  // 2–4 ý
  "ans": "TFTS"                          // đọc theo thứ tự a→d: T/Đ = Đúng, F/S = Sai
}
```

Quy tắc với dạng Đúng/Sai:
- `ans` là chuỗi ký tự cùng số lượng với `statements` (4 ý → 4 ký tự). Ví dụ `"TFTS"` = a Đúng, b Sai, c Đúng, d Sai. Nhận cả `T/F`, `Đ/S`, hoặc mảng `[true, false, ...]`.
- **KHÔNG tự suy diễn** ý nào Đúng hay Sai — đề text không ghi rõ thì hỏi người dùng.
- Nếu phát biểu trong đề đã có sẵn "a)" thì cứ dán nguyên vào `statements`, loader tự bỏ tiền tố này.
- Loader sẽ tự tách mỗi ý thành một câu con với 2 lựa chọn ["Đúng","Sai"], đánh lại số câu — không cần làm gì thêm.

Quy tắc chung validate mà `exam-loader.js` kiểm tra (vi phạm là đề bị từ chối):
- `sections`: `id` là chuỗi, **không trùng nhau**; thiếu `label` thì tự đặt "Phần <id>".
- `questions`: **ít nhất 2 phần tử**; `sec` phải khớp một `id` phần; mỗi câu là Dạng 1 hoặc Dạng 2 ở trên, không được nhận dạng khác.
- Nội dung là chữ thuần: không thẻ HTML, không ký tự `<` `>`.
- Cẩn thận cú pháp JS: thiếu dấu phẩy/ngoặc/dấu nháy làm cả khối EXAM không chạy.

### Ví dụ EXAM hoàn chỉnh (cả 2 dạng)

```js
const EXAM = {
  "subject": "Hóa học",
  "grade": "Lớp 12 · Chương 6",
  "topics": ["este", "lipit"],
  "minutes": 20,
  "randomCount": 10,
  "pickMax": 8,
  "sections": [
    { "id": "I", "label": "Phần I – Trắc nghiệm nhiều phương án", "hint": "", "instruction": "I. Trắc nghiệm nhiều phương án" },
    { "id": "II", "label": "Phần II – Đúng/Sai", "hint": "", "instruction": "II. Đúng/Sai" }
  ],
  "questions": [
    { "sec": "I", "q": "Chất nào sau đây là este?", "opts": ["CH3COOH", "CH3COOC2H5", "C2H5OH", "CH3CHO"], "ans": "B" },
    { "sec": "II", "type": "tf", "q": "Cho este CH3COOC2H5, xét các phát biểu:",
      "statements": ["Thuỷ phân trong NaOH cho muối.", "Có mùi hoa quả.", "Là đồng phân của axit.", "Tác dụng với H2O cho 2 sản phẩm hữu cơ."],
      "ans": "TTFS" }
  ]
};
```

### Bước 3 — Ghép vào TEMPLATE và xuất file

Lấy nguyên văn TEMPLATE ở dưới, **chỉ thay khối `const EXAM = {...};`** (từ `const EXAM = {` đến `};` ngay sau `<script id="exam-data">`) bằng EXAM vừa sinh. Giữ nguyên mọi thứ khác. Xuất file, tên: `de-kiem-tra-<chuong>.html` (vd `de-kiem-tra-chuong-6.html`).

Người dùng cần thêm 1 nhánh map vào `exam-loader.js` để các trang giao diện nạp được đề mới:
```js
// dòng chọn file đề hiện tại:
var EXAM_FILE = selectedChapter === 'hki' ? 'de-on-tap-hki.html' :
                selectedChapter === '5' ? 'de-kiem-tra-chuong-5.html' : 'de-kiem-tra.html';
// thêm nhánh, vd cho chương 6:
var EXAM_FILE = selectedChapter === 'hki' ? 'de-on-tap-hki.html' :
                selectedChapter === '5' ? 'de-kiem-tra-chuong-5.html' :
                selectedChapter === '6' ? 'de-kiem-tra-chuong-6.html' : 'de-kiem-tra.html';
```
→ Đưa sẵn đoạn `EXAM_FILE` đã sửa cho người dùng kèm theo file.

### Bước 4 — Tự kiểm tra trước khi đưa
- Đếm số câu = số phần tử `questions` (không nhân số ý Đ/S — loader tự tách); mỗi câu có `sec` hợp lệ và `ans` đúng dạng của loại nó.
- Báo rõ: tổng số câu theo từng phần, tên file, và đoạn code cần dán vào `exam-loader.js`.

---

## TEMPLATE FILE ĐỀ — dùng nguyên văn, chỉ thay khối EXAM

```html
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>File đề kiểm tra</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --bg: #0b0c0e; --ink: #f0ede6; --muted: #8a8780; --line: #222327; --card: #13141a;
      --gold: #c9a84c; --green: #3db87a; --red: #e0645a;
    }
    body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: var(--bg); color: var(--ink); line-height: 1.6; padding: 2rem 1rem 4rem; }
    main { max-width: 820px; margin: 0 auto; }
    h1 { font-size: 1.8rem; margin-bottom: .3rem; }
    .sub { color: var(--muted); margin-bottom: 1.5rem; }
    .box { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 1.1rem 1.3rem; margin-bottom: 1.2rem; }
    .box h2 { font-size: 1rem; color: var(--gold); margin-bottom: .5rem; }
    .box ol { padding-left: 1.2rem; color: var(--muted); font-size: .92rem; }
    .box li { margin-bottom: .25rem; }
    code { background: #1d1f27; padding: 1px 6px; border-radius: 4px; font-size: .88em; color: var(--ink); }
    #status { border-radius: 12px; padding: 1rem 1.3rem; margin-bottom: 1.5rem; font-weight: 600; }
    #status.ok { background: rgba(61,184,122,.1); border: 1px solid rgba(61,184,122,.35); color: var(--green); }
    #status.err { background: rgba(224,100,90,.1); border: 1px solid rgba(224,100,90,.4); color: var(--red); }
    #status ul { margin: .5rem 0 0 1.2rem; font-weight: 400; font-size: .92rem; }
    .sec-title { margin: 1.6rem 0 .6rem; padding: .3rem .8rem; border-left: 3px solid var(--gold); color: var(--gold); font-weight: 600; }
    .q { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: .8rem 1rem; margin-bottom: .6rem; font-size: .93rem; }
    .q .qt { margin-bottom: .4rem; }
    .q .n { color: var(--gold); font-weight: 700; margin-right: .3rem; }
    .q .o { color: var(--muted); padding-left: .6rem; }
    .q .o.right { color: var(--green); font-weight: 600; }
  </style>
</head>
<body>
<main>
  <h1>📄 File đề kiểm tra</h1>
  <p class="sub">Các trang khác chỉ lo giao diện và tự đọc đề từ file này.</p>

  <div class="box">
    <h2>Cách thay đề</h2>
    <ol>
      <li>Mở file này bằng trình soạn thảo, sửa khối <code>const EXAM = { ... }</code> ngay bên dưới.</li>
      <li>Câu trắc nghiệm thường: <code>opts</code> + <code>ans</code> là chữ cái ("A", "B", "C", "D").</li>
      <li>Câu Đúng/Sai: <code>"type": "tf"</code> + <code>statements</code> + <code>ans</code> dạng "TTFS" (T=Đúng, F=Sai, theo thứ tự ý).</li>
      <li>Số thứ tự câu tự đánh theo vị trí, không cần gõ "Câu 1." vào nội dung.</li>
      <li>Chỉ viết chữ thuần, đừng chèn thẻ HTML hay ký tự &lt; &gt; vào nội dung.</li>
      <li>Lưu file rồi mở lại trang này: ô bên dưới báo xanh là đề hợp lệ, báo đỏ sẽ chỉ rõ câu nào sai.</li>
    </ol>
  </div>

  <div id="status"></div>
  <div id="preview"></div>
</main>

<!-- ============================================================
     KHỐI ĐỀ — CHỈ SỬA TRONG KHỐI NÀY
     ============================================================ -->
<script id="exam-data">
const EXAM = {
  "subject": "Môn học",
  "grade": "Lớp 12 · ...",
  "topics": ["chủ đề"],
  "minutes": 20,
  "randomCount": 10,
  "pickMax": 2,
  "sections": [{ "id": "I", "label": "Phần I – Ví dụ", "hint": "", "instruction": "I. Ví dụ" }],
  "questions": [
    { "sec": "I", "q": "Câu hỏi ví dụ thứ nhất?", "opts": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"], "ans": "A" },
    { "sec": "I", "q": "Câu hỏi ví dụ thứ hai?", "opts": ["Đáp án A", "Đáp án B"], "ans": "B" }
  ]
};
</script>
<!-- ============================ HẾT KHỐI ĐỀ ============================ -->

<script src="exam-loader.js"></script>
<script>
(function () {
  var inFrame = window.parent !== window;

  function send(msg) {
    try { window.parent.postMessage(msg, '*'); return true; } catch (e) { return false; }
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function showErrors(list) {
    var s = document.getElementById('status');
    s.className = 'err';
    s.textContent = '✗ Đề chưa hợp lệ, cần sửa:';
    var ul = el('ul');
    list.forEach(function (m) { ul.appendChild(el('li', null, m)); });
    s.appendChild(ul);
  }

  // Lỗi cú pháp (thiếu dấu phẩy, thiếu ngoặc...) làm khối EXAM không chạy được
  if (typeof EXAM === 'undefined') {
    var msg = 'File đề bị lỗi cú pháp (thường là thiếu dấu phẩy, thừa/thiếu ngoặc hoặc dấu nháy). ' +
              'Bấm F12, chọn thẻ Console để xem dòng bị lỗi.';
    showErrors([msg]);
    if (inFrame) send({ type: 'exam-error', message: msg });
    return;
  }
  if (typeof ExamLoader === 'undefined') {
    showErrors(['Không tìm thấy file exam-loader.js cùng thư mục.']);
    if (inFrame) send({ type: 'exam-error', message: 'Không tìm thấy file exam-loader.js cùng thư mục.' });
    return;
  }

  // Khi được trang giao diện mở trong khung ẩn: gửi đề về cho trang đó
  function sendExam() {
    if (!send({ type: 'exam-data', exam: EXAM })) {
      send({ type: 'exam-error', message: 'Không gửi được dữ liệu đề (đề chứa giá trị không phải chữ/số/danh sách).' });
    }
  }
  if (inFrame) {
    sendExam();
    window.addEventListener('message', function (ev) {
      if (ev.data && ev.data.type === 'exam-request') sendExam();
    });
  }

  // Khi mở trực tiếp: kiểm tra đề và hiện bản xem trước
  var r = ExamLoader.normalize(EXAM);
  if (r.errors.length) { showErrors(r.errors); return; }

  var exam = r.exam;
  var s = document.getElementById('status');
  s.className = 'ok';
  s.textContent = '✓ Đề hợp lệ: ' + exam.total + ' câu · ' + exam.sectionCount + ' phần · ' + exam.minutes + ' phút';

  var preview = document.getElementById('preview');
  exam.sections.forEach(function (sec) {
    var qs = exam.questions.filter(function (q) { return q.sec === sec.id; });
    if (!qs.length) return;
    preview.appendChild(el('div', 'sec-title', sec.instruction || sec.label));
    qs.forEach(function (q) {
      var card = el('div', 'q');
      var t = el('div', 'qt');
      t.appendChild(el('span', 'n', 'Q' + q.n));
      t.appendChild(document.createTextNode(q.q || sec.hint || ''));
      card.appendChild(t);
      q.opts.forEach(function (o, i) {
        var right = i === q.ans;
        card.appendChild(el('div', 'o' + (right ? ' right' : ''), ExamLoader.LETTERS[i] + '. ' + o + (right ? '  ✓' : '')));
      });
      preview.appendChild(card);
    });
  });
})();
</script>
```

## Tóm tắt cấu trúc dự án (tham khảo)

| File | Vai trò |
|---|---|
| `exam-loader.js` | Bộ nạp đề dùng chung: chọn file đề theo `?chuong=`, validate + chuẩn hoá, hỗ trợ 2 dạng câu (ABCD và Đúng/Sai `type:"tf"`) |
| `de-kiem-tra.html` | File đề mặc định (`?chuong` không khớp) |
| `de-kiem-tra-chuong-5.html` | Đề Chương 5 (`?chuong=5`) |
| `de-on-tap-hki.html` | Đề Ôn tập HKI (`?chuong=hki`) |
| `full.html` / `full_next.html` / `full_next_random.html` | Giao diện: làm toàn bộ / từng câu / ngẫu nhiên từng câu |
| `random.html` / `pic_random.html` | Chế độ ngẫu nhiên |
| `index.html` | Quiz Tiếng Anh (riêng biệt, không dùng exam-loader) |
