// Tab "Đọc Màu & Cảm Giác": dựng lại thành một bài học có lộ trình rõ ràng.
// Bản gốc in mỗi ô của bảng thành một dòng chữ rời nên người học khó biết
// mình đang đọc gì. Ở đây nội dung chia thành 4 bước: đọc màu → chọn theo
// cảm giác → phân vai & tỷ lệ → kiểm tra lỗi. Dữ liệu "tra theo cảm giác"
// vẫn lấy từ bài gốc (feelingGuideData) để chỉ có một nguồn.
function installColorReadingLesson() {
  const SWATCH = {
    "trắng": "#ffffff", "trắng ngà": "#f7f1e3", "kem": "#f5ebdc", "be": "#d9c3a5", "xám": "#9aa0a6",
    "đen": "#1f1f1f", "bạc": "#c4c6cc", "vàng": "#f2c230", "vàng nhạt": "#f6e7a1", "vàng kem": "#f3e0a6",
    "vàng mù tạt": "#d2a72a", "vàng ánh kim": "#d4af37", "cam": "#f28c28", "cam đào": "#f7a072",
    "cam đất": "#b5603a", "hồng": "#f48fb1", "hồng phấn": "#f8c8d4", "hồng da": "#f2c6b4", "đỏ": "#d7263d",
    "đỏ rượu": "#6d1a2b", "đỏ gạch": "#a23e2e", "đỏ tía": "#8e1b4f", "tím nhạt": "#cdb4db",
    "tím oải hương": "#a68ec5", "tím mận": "#5b2a4e", "nâu": "#7b5135", "nâu sữa": "#a47e5b",
    "nâu quế": "#8b4a2b", "xanh lá": "#6baf5b", "xanh ngọc": "#3fb8af", "xanh nhạt": "#bfdceb",
    "xanh lam": "#3f72af", "xanh xô thơm": "#9caf88", "xanh hải quân": "#1f2f4f", "xanh rêu": "#5b6b3a",
    "xanh đêm": "#1b2a41", "xanh cô-ban": "#0047ab", "xanh vàng chanh": "#c5d649",
    "xanh cổ vịt": "#126e82", "xanh công": "#00687a"
  };

  const AXES = [
    {
      name: "Value · Độ sáng–tối", ask: "Màu này gần trắng hay gần đen?", scale: ["Sáng", "Trung", "Tối"],
      bar: "linear-gradient(90deg,#fbe3ea,#e5738f 50%,#5a1426)",
      see: "So mẫu dưới cùng đèn. Ảnh xám từ cùng ảnh màu giúp so sáng–tối tương đối, không phải phép đo Value.",
      effect: "Mắt hay nhìn vào chỗ chênh sáng–tối rõ nhất. Trên nền sáng, một mảng tối vẫn có thể nổi lên trước.",
      use: "Thử đặt mẫu lên nền dự định dùng. Nếu đường viền bị mất, tăng chênh sáng–tối ngay chỗ hai mảng chạm nhau."
    },
    {
      name: "Hue · Sắc tướng", ask: "Màu thuộc họ nào?", scale: ["Đỏ · cam", "Lục", "Lam · tím"],
      bar: "linear-gradient(90deg,#e05e65,#e4a54d 17%,#76a55e 45%,#4e8ec2 70%,#9768a6)",
      see: "Gọi tên họ trước (hồng, lục, lam, tím…). Hai màu cùng tên vẫn có thể ngả khác nhau, như hồng đào ngả cam hơn hồng tím.",
      effect: "Ấm hay lạnh là nhận xét tương đối. Cảm giác còn đổi theo màu bên cạnh, độ sáng, độ rực và bối cảnh.",
      use: "Có thể nhắc lại một sắc ẩn để nối các phần, hoặc phối ấm–lạnh có chủ ý. Không cần ép tất cả cùng nhiệt độ."
    },
    {
      name: "Chroma · Độ thuần sắc", ask: "Màu này rõ sắc hay gần trung tính?", scale: ["Rực", "Vừa", "Xám dịu"],
      bar: "linear-gradient(90deg,#eb4a80,#ba7690 50%,#96868c)",
      see: "So hai mẫu cùng họ và gần cùng sáng–tối để xem mẫu nào rõ sắc hơn. Chroma không phải thông số Saturation (độ bão hòa) trên HSL hay thanh chỉnh ảnh.",
      effect: "Màu rực dễ thu hút trên nền dịu, nhưng độ sáng, vị trí và diện tích cũng quyết định chỗ nào bắt mắt trước.",
      use: "Nếu nhấn quá chói, thử thu diện tích hoặc đổi sang sắc cùng họ nhưng dịu hơn. Đó là một cách, không phải luật."
    }
  ];

  const ROLES = [
    {role: "Màu chủ", ratio: "45–60%", light: "Có thể sáng hoặc tối", tone: "Theo ý đồ và màu nền", chroma: "Tùy mức thu hút muốn tạo", place: "Gom thành mảng lớn", avoid: "Chọn màu quá yếu, không tạo được khối chính"},
    {role: "Màu hỗ trợ", ratio: "20–30%", light: "Đủ tách với màu chủ", tone: "Có thể gần hoặc đối lập có chủ ý", chroma: "Dịu", place: "Mảng vừa, chạm vào màu chủ", avoid: "Hai mảng tranh vai khi bạn muốn một màu nổi nhất"},
    {role: "Màu liên kết (nếu cần)", ratio: "Có thể bỏ", light: "Thử một bậc trung gian nếu hai mảng chuyển quá gắt", tone: "Có thể dùng màu trung gian hoặc nhắc lại một sắc", chroma: "Vừa đủ nối, không tranh vai", place: "Một mép nhỏ nơi cần chuyển hoặc một chi tiết lặp", avoid: "Thêm khi không cần, hoặc để màu nối thành mảng giành mắt"},
    {role: "Màu nhấn", ratio: "3–8%", light: "Khác rõ màu chủ", tone: "Có thể đối lập có chủ đích", chroma: "Rực hoặc trầm", place: "Gom gần vùng nhìn chính", avoid: "Rải đều quanh sản phẩm"}
  ];
  const WRAP = [
    {role: "Giấy chính", ratio: "Tùy diện tích giấy nhìn thấy", light: "Khác độ sáng với hoa", tone: "Cùng sắc ẩn hoặc trung tính", chroma: "Dịu", place: "Làm nền cho khối hoa", avoid: "Trùng cả màu và độ sáng với hoa"},
    {role: "Nơ chính", ratio: "Tùy độ rộng, chất và vị trí", light: "Trung hoặc tối", tone: "Nhắc lại màu sâu trong hoa", chroma: "Trầm hoặc dịu", place: "Neo ở tay bó hoặc thân sản phẩm", avoid: "Nơ quá lớn và rực hơn hoa"}
  ];

  // Lỗi thường gặp: Dấu hiệu | Nguyên nhân | Xử lý.
  const MISTAKES = [
    {sign: "Sản phẩm bị chói dù tổng thể rất sáng.", myth: "Màu sáng luôn là màu dịu", cause: "Vàng chanh có thể vừa sáng vừa rõ sắc. Chói còn có thể do nền tương phản hoặc điểm lóe trên giấy, không chỉ do bản thân màu.", check: "Dùng ảnh đen trắng để xem độ sáng. Muốn so độ rực, quay lại ảnh màu hoặc vật thật và so với mẫu cùng họ, gần độ sáng.", fix: "Thu diện tích, gom về một cụm hoặc thay bằng mẫu cùng họ dịu hơn. Thử cạnh nền thật vì thêm nền trắng không phải lúc nào cũng bớt chói."},
    {sign: "Một điểm tối tranh vai chính với cả khối hoa.", myth: "Màu tối luôn là màu trầm", cause: "Màu tối vẫn có thể đậm sắc và rất mạnh, ví dụ đỏ ngọc, xanh cô-ban.", check: "Đặt cạnh một màu trung tính để xem mức bật màu.", fix: "Thu mảng đó từng chút hoặc đổi sang màu gần độ sáng của nền hơn; lùi lại xem điểm chính đã rõ chưa."},
    {sign: "Hai mảng màu đứng tách nhau, trông lệch hoặc đục.", myth: "Cùng họ màu thì chắc chắn hợp", cause: "Cùng họ nhưng khác sắc ẩn, ví dụ hồng đào (ánh ấm) đặt cạnh hồng tím (ánh lạnh).", check: "So màu dưới ánh sáng trắng, nhìn phần ngả ẩn của từng màu.", fix: "Thử thêm khoảng kem trung tính, hoặc dùng một màu làm chủ và giữ màu còn lại ở tỷ lệ nhỏ. Cặp ấm–lạnh không tự động sai."},
    {sign: "Nhìn vào không biết điểm chính ở đâu, rối mắt.", myth: "Càng nhiều màu càng nghệ thuật", cause: "Rải nhiều màu ngang nhau; cái đẹp đến từ quan hệ màu, tỷ lệ và vị trí, không phải số lượng màu.", check: "Đếm số mảng màu lớn, không đếm số loại hoa.", fix: "Chọn lại thứ bậc. Ví dụ ba màu: kem làm nền, cô-ban làm mảng chính, cam nhấn; không bắt buộc có màu liên kết riêng."}
  ];

  const CHECKLIST = [
    "Nhìn từ khoảng cách thường dùng, nhận ra màu nào là chủ hoặc vì sao cần hai mảng ngang nhau.",
    "Điểm nhấn dẫn mắt tới đúng chỗ; nếu nhiều điểm tranh nhau, giảm bớt diện tích hoặc bớt độ rực.",
    "Phối ấm–lạnh có chủ đích: biết màu nào nối các phần và màu nào tạo tương phản.",
    "Giấy khác độ sáng với hoa để khối hoa không bị chìm.",
    "Dùng ảnh màu để xem sắc và độ thuần; ảnh xám chỉ giúp so sáng–tối. Kiểm lại mẫu thật dưới đèn nơi sử dụng."
  ];

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"})[c]);
  const key = v => String(v || "").normalize("NFC").trim().toLocaleLowerCase("vi");
  const families = text => String(text || "").split(",").map(s => s.trim()).filter(Boolean);
  const swatch = name => SWATCH[key(name)] || null;

  const STORAGE = "kimflora_color_reading_lesson_v1:";
  const fields = new Map();
  const groups = new Map([["intro","Mở đầu"],["axes","1. Đọc màu"],["directions","2. Chọn theo cảm giác"],["roles","3. Phân vai và tỷ lệ"],["check","4. Kiểm tra"]]);
  const values = new Map();
  function field(group, id, label, original) {
    const name = group + ":" + id;
    const base = String(original ?? "");
    if (!values.has(name)) {
      let saved = null;
      try { saved = localStorage.getItem(STORAGE + name); } catch (_) {}
      values.set(name, saved === null ? base : saved);
    }
    fields.set(name, {group, label});
    return values.get(name);
  }
  const out = (g, k, l, v) => esc(field(g, k, l, v)).replace(/\n/g, "<br>");
  const labelAxis = {name:"Tên", ask:"Câu hỏi", see:"Cách nhận biết", effect:"Tác động thị giác", use:"Cách dùng"};
  const labelRole = {role:"Vai trò", ratio:"Diện tích", light:"Độ sáng", tone:"Sắc ẩn", chroma:"Độ rực", place:"Cách đặt", avoid:"Lỗi cần tránh"};
  const labelMistake = {sign:"Dấu hiệu", myth:"Hiểu sai", cause:"Nguyên nhân", check:"Cách kiểm", fix:"Cách sửa"};
  function itemFields(group, prefix, labels, data) {
    return Object.fromEntries(Object.entries(data).map(([prop, v]) => [prop, labels[prop] ? field(group, prefix + "-" + prop, prefix + " · " + labels[prop], v) : v]));
  }
  const feelHints = {
    "Dịu dàng": {"Sắc ẩn":"Có thể ấm hoặc lạnh, tùy bảng màu"},
    "Sang trọng": {"Độ sáng ưu tiên":"Có thể sáng, hoặc trung–tối có vùng sáng", "Sắc ẩn":"Ấm, lạnh hay trung tính tùy ý đồ", "Độ màu":"Thường tiết chế diện tích màu rực", "Họ màu phù hợp":"Kem, trắng ngà, đỏ rượu, xanh hải quân, tím mận, xám", "Lưu ý":"Sang không đồng nghĩa với tối. Thử một bản ngà–kem sáng và một bản đỏ rượu–hải quân có điểm sáng; nhìn vật liệu thật dưới đèn sử dụng rồi mới chọn."},
    "Nghệ thuật": {"Độ sáng ưu tiên":"Tương phản có chủ đích; không bắt buộc đủ ba bậc", "Độ màu":"Tùy ý đồ; có thể rực hoặc tiết chế"},
    "Tin cậy": {"Lưu ý":"Xanh lam là một hướng thường dùng, không tự tạo cảm giác tin cậy. Đối chiếu với bối cảnh, thương hiệu và cách khách đọc mẫu."},
    "Lễ hội": {"Sắc ẩn":"Thường ấm ở ví dụ này; tùy dịp và văn hóa"}
  };
  function feelFields(data){
    return data.map((row,i)=>{
      const g="feel-"+i;
      groups.set(g, "2 · " + row["Cảm giác"]);
      const keys=["Cảm giác","Độ sáng ưu tiên","Sắc ẩn","Độ màu","Họ màu phù hợp","Tỷ lệ gợi ý","Vai trò dễ dùng","Lưu ý"];
      const base={...row,...feelHints[row["Cảm giác"]]};
      return Object.fromEntries(keys.map((k,j)=>[k,field(g,"f"+j,k,base[k])]));
    });
  }

  const CSS = `
#tab-reading .kfr{--ink:#1e1b4b;--muted:#5b6275;--line:#e6e4f0;--soft:#f7f6fc;--brand:#4338ca;--accent:#c2410c;color:#1f2433;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-size:15px;line-height:1.6}
#tab-reading .kfr *{box-sizing:border-box}
#tab-reading .kfr-editbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:9px}
#tab-reading .kfr-editbar button,#tab-reading .kfr-edit button{font:inherit;font-weight:700;padding:6px 12px;border-radius:8px;border:1px solid #c7c2ec;background:#fff;color:#31276c;cursor:pointer}
#tab-reading .kfr-edit button[data-save]{background:#4338ca;color:#fff}
#tab-reading .kfr-edit{width:min(690px,95vw);max-height:85vh;overflow:auto;border:1px solid #dcd7ef;border-radius:14px;background:#fff;color:#1f2433;padding:17px;box-shadow:0 14px 48px #16123c38;font:15px/1.45 system-ui,sans-serif}
#tab-reading .kfr-edit::backdrop{background:#16123c75}
#tab-reading .kfr-edit h3{margin:0 0 8px}
#tab-reading .kfr-edit label{display:block;margin:9px 0 3px;font-weight:650}
#tab-reading .kfr-edit textarea,#tab-reading .kfr-edit select{display:block;width:100%;box-sizing:border-box;font:inherit;border:1px solid #c7c2ec;border-radius:7px;background:#fff;color:#1f2433;padding:7px}
#tab-reading .kfr-edit footer{display:flex;gap:8px;background:white;position:sticky;bottom:-17px;padding:10px 0;justify-content:flex-end}
#tab-reading .kfr-edit [role=alert]{color:#9b1c1c;margin:8px 0}
#tab-reading .kfr-sources{color:var(--muted);font-size:13px;margin:4px 0 12px}
#tab-reading .kfr h2,#tab-reading .kfr h3,#tab-reading .kfr h4,#tab-reading .kfr p{margin:0}
#tab-reading .kfr-hero{background:linear-gradient(135deg,#fff7f2,#f3f1ff);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin-bottom:12px}
#tab-reading .kfr-eyebrow{font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}
#tab-reading .kfr-hero h2{font-size:20px;font-weight:800;color:var(--ink);margin:4px 0 6px}
#tab-reading .kfr-hero p{color:var(--muted);max-width:62ch}
#tab-reading .kfr-when{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-top:12px}
#tab-reading .kfr-when div{background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 10px}
#tab-reading .kfr-when b{display:block;color:var(--ink);font-size:15px}
#tab-reading .kfr-when span{color:var(--muted);font-size:14px}
#tab-reading .kfr-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:6px;margin:0 0 14px;padding:0;list-style:none}
#tab-reading .kfr-steps button{all:unset;box-sizing:border-box;display:flex;gap:8px;align-items:flex-start;width:100%;cursor:pointer;background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 10px}
#tab-reading .kfr-steps button:hover,#tab-reading .kfr-steps button:focus-visible{border-color:var(--brand);box-shadow:0 0 0 2px #e0e7ff}
#tab-reading .kfr-num{flex:none;display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--ink);color:#fff;font-size:14px;font-weight:800}
#tab-reading .kfr-steps b{display:block;font-size:15px;color:var(--ink)}
#tab-reading .kfr-steps small{display:block;font-size:13.5px;color:var(--muted);line-height:1.35}
#tab-reading .kfr-sec{border:1px solid var(--line);border-radius:14px;background:#fff;padding:14px 16px;margin-bottom:12px;scroll-margin-top:12px}
#tab-reading .kfr-head{display:flex;gap:10px;align-items:flex-start;margin-bottom:10px}
#tab-reading .kfr-head h3{font-size:17px;font-weight:800;color:var(--ink)}
#tab-reading .kfr-head p{color:var(--muted);font-size:15px;margin-top:2px}
#tab-reading .kfr-goal{background:var(--soft);border-left:3px solid var(--brand);border-radius:0 8px 8px 0;padding:8px 12px;margin-bottom:12px;font-size:15px}
#tab-reading .kfr-goal b{color:var(--brand)}
#tab-reading .kfr-axes{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}
#tab-reading .kfr-axis{border:1px solid var(--line);border-radius:12px;padding:12px;background:#fff;display:flex;flex-direction:column;gap:8px}
#tab-reading .kfr-axis h4{font-size:16px;font-weight:800;color:var(--ink)}
#tab-reading .kfr-ask{font-style:italic;color:var(--brand);font-size:15px}
#tab-reading .kfr-scale{height:12px;border-radius:99px;border:1px solid #0000001a}
#tab-reading .kfr-scale-l{display:flex;justify-content:space-between;font-size:13px;font-weight:700;color:var(--muted);margin-top:-4px}
#tab-reading .kfr-dl{display:grid;gap:6px;margin:0}
#tab-reading .kfr-dl dt{font-size:12.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
#tab-reading .kfr-dl dd{margin:0 0 2px}
#tab-reading .kfr-example{margin-top:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:var(--soft);border-radius:10px;padding:10px 12px}
#tab-reading .kfr-example .kfr-chip-c{width:34px;height:34px;border-radius:8px;border:1px solid #0000001a;flex:none}
#tab-reading .kfr-tags{display:flex;flex-wrap:wrap;gap:5px}
#tab-reading .kfr-tag{display:inline-block;padding:2px 9px;border-radius:99px;background:#fff;border:1px solid var(--line);font-size:13.5px;font-weight:700;color:var(--ink)}
#tab-reading .kfr-feel-pick{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
#tab-reading .kfr-feel-pick button{all:unset;cursor:pointer;padding:6px 13px;border-radius:99px;border:1px solid var(--line);background:#fff;font-size:14px;font-weight:700;color:var(--ink)}
#tab-reading .kfr-feel-pick button[aria-pressed="true"]{background:var(--ink);border-color:var(--ink);color:#fff}
#tab-reading .kfr-feel-pick button:focus-visible{box-shadow:0 0 0 2px #c7d2fe}
#tab-reading .kfr-feel{border:1px solid var(--line);border-radius:12px;padding:14px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}
#tab-reading .kfr-feel h4{font-size:16px;font-weight:800;color:var(--ink);margin-bottom:6px}
#tab-reading .kfr-feel .kfr-label{font-size:12.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin:8px 0 4px}
#tab-reading .kfr-axis-row{display:grid;grid-template-columns:90px 1fr;gap:4px 8px;font-size:15px}
#tab-reading .kfr-axis-row span:nth-child(odd){color:var(--muted)}
#tab-reading .kfr-axis-row span:nth-child(even){font-weight:700}
#tab-reading .kfr-sw{display:flex;flex-wrap:wrap;gap:6px}
#tab-reading .kfr-sw span{display:inline-flex;align-items:center;gap:6px;font-size:14px;padding:3px 10px 3px 3px;border:1px solid var(--line);border-radius:99px;background:#fff}
#tab-reading .kfr-sw i{width:18px;height:18px;border-radius:50%;border:1px solid #0000001f;display:inline-block}
#tab-reading .kfr-ratio{display:flex;height:30px;border-radius:8px;overflow:hidden;border:1px solid #0000001a}
#tab-reading .kfr-ratio div{display:grid;place-items:center;font-size:13px;font-weight:800;min-width:0;overflow:hidden;white-space:nowrap}
#tab-reading .kfr-ratio-l{display:flex;font-size:13px;color:var(--muted);margin-top:3px}
#tab-reading .kfr-ratio-l span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#tab-reading .kfr-note{margin-top:10px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:8px 12px;font-size:15px}
#tab-reading .kfr-note b{color:var(--accent)}
#tab-reading .kfr-more{margin-top:10px}
#tab-reading .kfr-more summary{cursor:pointer;font-weight:700;color:var(--brand);font-size:15px}
#tab-reading .kfr-table-wrap{overflow-x:auto;margin-top:8px;border:1px solid var(--line);border-radius:10px}
#tab-reading .kfr-table{width:100%;border-collapse:collapse;font-size:14px}
#tab-reading .kfr-table th{background:var(--soft);color:var(--ink);text-align:left;font-weight:800;padding:8px 10px;border-bottom:1px solid var(--line);border-right:1px solid var(--line)}
#tab-reading .kfr-table td{padding:8px 10px;border-bottom:1px solid var(--line);border-right:1px solid var(--line);vertical-align:top}
#tab-reading .kfr-table th:last-child,#tab-reading .kfr-table td:last-child{border-right:0}
#tab-reading .kfr-table tr:last-child td{border-bottom:0}
#tab-reading .kfr-table td:first-child{font-weight:800;color:var(--ink);white-space:nowrap}
#tab-reading .kfr-table .kfr-avoid{color:#b91c1c}
#tab-reading .kfr-profile-list{padding-left:1.35em;margin:.45em 0 .75em}#tab-reading .kfr-profile-list li{margin:.35em 0;overflow-wrap:anywhere}
#tab-reading .kfr-sub{font-size:15.5px;font-weight:800;color:var(--ink);margin:14px 0 2px}
#tab-reading .kfr-roles-bar{display:flex;height:34px;border-radius:9px;overflow:hidden;margin-bottom:4px}
#tab-reading .kfr-roles-bar div{display:grid;place-items:center;color:#fff;font-size:13px;font-weight:800;text-align:center;line-height:1.15;padding:0 2px}
#tab-reading .kfr-check{list-style:none;margin:0;padding:0;display:grid;gap:6px}
#tab-reading .kfr-check label{font-size:15px;display:flex;gap:8px;align-items:flex-start;cursor:pointer;padding:7px 10px;border:1px solid var(--line);border-radius:9px}
#tab-reading .kfr-check input{margin-top:2px;accent-color:#047857}
#tab-reading .kfr-check input:checked+span{color:#047857;text-decoration:line-through}
#tab-reading .kfr-empty{color:var(--muted);font-style:italic}
#tab-reading .kfr-table td{min-width:88px}
#tab-reading .kfr-err td:first-child{white-space:normal;min-width:200px}
#tab-reading .kfr-err-myth{display:block;font-size:13px;font-weight:600;color:#b91c1c;margin-top:4px}
@media (max-width:640px){#tab-reading .kfr-feel{grid-template-columns:1fr}
#tab-reading .kfr-table-wrap{border:0;overflow:visible}
#tab-reading .kfr-table,#tab-reading .kfr-table tbody,#tab-reading .kfr-table tr,#tab-reading .kfr-table td{display:block;width:100%;min-width:0}
#tab-reading .kfr-table thead{display:none}
#tab-reading .kfr-table tr{border:1px solid var(--line);border-radius:10px;margin-bottom:8px;overflow:hidden}
#tab-reading .kfr-table td{border-right:0;white-space:normal!important;padding:6px 12px}
#tab-reading .kfr-table td:first-child{background:var(--soft);font-size:15px}
#tab-reading .kfr-table td[data-label]:not(:first-child)::before{content:attr(data-label);display:block;font-size:12.5px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}#tab-reading .kfr-hero,#tab-reading .kfr-sec{padding:12px}}
`;

  function head(n, title, sub) {
    const g=["axes","directions","roles","check"][n-1];
    return `<div class="kfr-head"><span class="kfr-num">${n}</span><div><h3>${out(g,"title","Tiêu đề",title)}</h3><p>${out(g,"sub","Giới thiệu",sub)}</p></div></div>`;
  }

  function axesSection() {
    const cards = AXES.map((row,i)=>itemFields("axes","Trục "+(i+1),labelAxis,row)).map(a => `
      <article class="kfr-axis">
        <h4>${esc(a.name)}</h4>
        <p class="kfr-ask">Câu hỏi: “${esc(a.ask)}”</p>
        <div class="kfr-scale" style="background:${a.bar}" aria-hidden="true"></div>
        <div class="kfr-scale-l">${a.scale.map(s => `<span>${esc(s)}</span>`).join("")}</div>
        <dl class="kfr-dl">
          <dt>Cách nhận biết</dt><dd>${esc(a.see)}</dd>
          <dt>Tác động thị giác</dt><dd>${esc(a.effect)}</dd>
          <dt>Dùng trong hoa</dt><dd>${esc(a.use)}</dd>
        </dl>
      </article>`).join("");
    return `<section class="kfr-sec" id="kfr-s1">
      ${head(1, "Đọc một màu bằng 3 trục", "Ba thuộc tính: Hue (sắc tướng), Value (sáng–tối), Chroma (độ thuần sắc). Thiên sắc hay sắc ẩn là nhận xét khi đặt mẫu cạnh nhau, không phải trục thứ tư.")}
      <p class="kfr-goal"><b>Mục tiêu:</b> thay vì nói “hồng này đẹp”, bạn nói được “hồng này <i>sáng · ngả tím hơn hồng đào · dịu</i>”. Từ đó biết màu hợp vai trò nào và đi được với màu nào.</p>
      <div class="kfr-axes">${cards}</div>
      <div class="kfr-example">
        <span class="kfr-chip-c" style="background:#f8c8d4"></span>
        <div style="flex:1 1 220px"><b style="color:var(--ink)">Ví dụ đọc màu – Hồng phấn #F8C8D4</b><br>
          <span class="kfr-tags"><span class="kfr-tag">Độ sáng: Sáng</span><span class="kfr-tag">Sắc ẩn: lạnh hơn hồng đào #F2C6B4</span><span class="kfr-tag">Độ rực: Dịu</span></span></div>
        <div style="flex:1 1 220px;color:var(--muted)">→ Có thể giao làm màu chủ hoặc màu liên kết, tùy nền và ý đồ. Chỉ thêm điểm tối nếu thử trên mẫu thật mà chưa rõ trọng tâm.</div>
      </div>
      <p class="kfr-note"><b>Sắc ẩn (Undertone):</b> ${out("axes","undertone","Cách so sắc ẩn","So hai mẫu gần cùng họ và độ sáng dưới cùng đèn, cùng nền: một mẫu ngả vàng, đỏ, lục, lam hay tím hơn mẫu kia. Từ đó có thể gọi ấm hay lạnh tương đối; không phải nhiệt độ Kelvin của nguồn đèn.")}</p>
      <h4 class="kfr-sub">Cách đọc một hồ sơ màu Kim Flora</h4>
      <ol class="kfr-profile-list">
        <li><b>Tên, HEX và RGB:</b> ${out("axes","profile-digital","Tên, HEX và RGB","Dùng tên và mã để tìm đúng hồ sơ hoặc lưu bảng. HEX và RGB là cách ghi màu số; cùng mã không bảo đảm cánh hoa, vải hay giấy nhìn giống ô màu.")}</li>
        <li><b>Nhiệt độ, độ sáng và độ bão hòa:</b> ${out("axes","profile-attributes","Đọc thuộc tính hồ sơ","Nhãn Nhiệt độ là xu hướng ấm/lạnh; Độ sáng nói sáng hay tối. Trường Độ bão hòa là thông tin tham khảo màu trên bảng, không thay phép đọc Chroma của mẫu thật. So thêm sắc ngả từ các mẫu cạnh nhau.")}</li>
        <li><b>Màu hợp phối và công thức:</b> ${out("axes","profile-pair","Đọc gợi ý phối","Mở Màu hợp phối, Lưu ý hài hòa và các công thức gợi ý. Đọc vai và tác dụng từng màu khi đặt cạnh nhau. Nếu có tỷ lệ thì dùng làm mốc thử; nếu không, chưa cần tự gán tỷ lệ cố định.")}</li>
      </ol>
      <p class="kfr-note"><b>Bài thử:</b> ${out("axes","exercise","Bài thử","Đặt hồng phấn #F8C8D4 lên nền kem, rồi đổi sang nền xanh than. Mã hồng không đổi nhưng mức nổi thay đổi. Chụp hai ảnh không đổi ánh sáng; bản đen trắng để xem sáng–tối, bản màu để xem độ rực và sắc ngả.")}</p>
    </section>`;
  }

  function ratioBar(item) {
    const parts = String(item["Tỷ lệ gợi ý"] || "").split("/").map(x => parseFloat(x)).filter(n => n > 0);
    if (!parts.length) return "";
    const names = ["Màu chủ", "Hỗ trợ", "Nhấn"];
    const cols = ["#334155", "#64748b", "#cbd5e1"];
    if (parts.length !== 3 || Math.abs(parts.reduce((sum,p)=>sum+p,0)-100)>.001) return "";
    const textOn = hex => {
      const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
      return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#1f2433" : "#fff";
    };
    return `<div class="kfr-label">Tỷ lệ tham khảo · các ô chỉ minh họa diện tích</div>
      <div class="kfr-ratio">${parts.map((p, i) => `<div style="flex:${p};background:${cols[i]};color:${textOn(cols[i])}">${p}%</div>`).join("")}</div>
      <div class="kfr-ratio-l">${parts.map((p, i) => `<span style="flex:${p}">${names[i] || ""}</span>`).join("")}</div>`;
  }

  function feelingCard(x) {
    const sw = families(x["Họ màu phù hợp"]).map(n => `<span><i style="background:${swatch(n) || "repeating-linear-gradient(45deg,#ddd 0 3px,#fff 3px 6px)"}"></i>${esc(n)}</span>`).join("");
    return `<div class="kfr-feel" aria-live="polite">
      <div>
        <h4>${esc(x["Cảm giác"])}</h4>
        <div class="kfr-label">Gợi ý đọc màu</div>
        <div class="kfr-axis-row">
          <span>Độ sáng</span><span>${esc(x["Độ sáng ưu tiên"])}</span>
          <span>Sắc ẩn</span><span>${esc(x["Sắc ẩn"])}</span>
          <span>Độ rực</span><span>${esc(x["Độ màu"])}</span>
        </div>
        <div class="kfr-label">Họ màu để thử</div>
        <div class="kfr-sw">${sw}</div>
      </div>
      <div>
        ${ratioBar(x)}
        <div class="kfr-label">Dễ dùng cho</div>
        <div>${esc(x["Vai trò dễ dùng"])}</div>
        ${x["Lưu ý"] ? `<p class="kfr-note"><b>Lưu ý:</b> ${esc(x["Lưu ý"])}</p>` : ""}
      </div>
    </div>`;
  }

  function feelingSection(data) {
    const body = data.length ? `
      <div class="kfr-feel-pick" role="group" aria-label="Chọn cảm giác">${data.map((x, i) =>
        `<button type="button" data-kfr-feel="${i}" aria-pressed="${i === 0}">${esc(x["Cảm giác"])}</button>`).join("")}</div>
      <div data-kfr-feel-out>${feelingCard(data[0])}</div>
      <details class="kfr-more"><summary>Xem bảng so sánh tất cả ${data.length} cảm giác</summary>
        <div class="kfr-table-wrap"><table class="kfr-table">
          <thead><tr><th>Cảm giác</th><th>Độ sáng</th><th>Sắc ẩn</th><th>Độ màu</th><th>Họ màu phù hợp</th><th>Tỷ lệ</th></tr></thead>
          <tbody>${data.map(x => `<tr><td data-label="Cảm giác">${esc(x["Cảm giác"])}</td><td data-label="Độ sáng">${esc(x["Độ sáng ưu tiên"])}</td><td data-label="Sắc ẩn">${esc(x["Sắc ẩn"])}</td><td data-label="Độ màu">${esc(x["Độ màu"])}</td><td data-label="Họ màu phù hợp">${esc(x["Họ màu phù hợp"])}</td><td data-label="Tỷ lệ" style="white-space:nowrap">${esc(x["Tỷ lệ gợi ý"])}</td></tr>`).join("")}</tbody>
        </table></div>
      </details>` : `<p class="kfr-empty">Chưa có dữ liệu cảm giác.</p>`;
    return `<section class="kfr-sec" id="kfr-s2">
      ${head(2, "Chọn hướng màu theo cảm giác", "Cảm giác giúp chọn hướng thử, không ấn định bảng màu. Cùng một ý “sang” có thể đi theo ngà–kem sáng hoặc mận trầm có điểm sáng; người nhận, mục đích, nền và chất liệu quyết định giữ bản nào.")}
      <p class="kfr-goal"><b>Cách dùng:</b> ${out("directions","method","Cách dùng","bấm vào cảm giác khách muốn → chọn trong các họ màu gợi ý → thử tỷ lệ → xem mẫu cạnh nhau dưới ánh sáng dự định dùng. Nếu khách muốn “sang”, hỏi thêm họ thích sang sáng nhẹ hay sang tối, sâu.")}</p>
      ${body}
    </section>`;
  }

  function roleTable(rows) {
    return `<div class="kfr-table-wrap"><table class="kfr-table">
      <thead><tr><th>Vai trò</th><th>Diện tích</th><th>Độ sáng</th><th>Sắc ẩn</th><th>Độ màu</th><th>Cách đặt</th><th>Lỗi cần tránh</th></tr></thead>
      <tbody>${rows.map((row,i)=>itemFields("roles",(rows===WRAP?"Giấy & nơ ":"Phần chính ")+(i+1),labelRole,row)).map(r => `<tr><td data-label="Vai trò">${esc(r.role)}</td><td data-label="Diện tích" style="white-space:nowrap">${esc(r.ratio)}</td><td data-label="Độ sáng">${esc(r.light)}</td><td data-label="Sắc ẩn">${esc(r.tone)}</td><td data-label="Độ màu">${esc(r.chroma)}</td><td data-label="Cách đặt">${esc(r.place)}</td><td data-label="Lỗi cần tránh" class="kfr-avoid">${esc(r.avoid)}</td></tr>`).join("")}</tbody>
    </table></div>`;
  }

  function roleSection() {
    const bar = [["Màu chủ", 55, "#1e1b4b"], ["Hỗ trợ", 25, "#4f46e5"], ["Liên kết", 15, "#8b8fd6"], ["Nhấn", 5, "#c2410c"]];
    return `<section class="kfr-sec" id="kfr-s3">
      ${head(3, "Phân vai và chia tỷ lệ trong sản phẩm", "Chia vai trước rồi mới ước lượng: diện tích là phần màu nhìn thấy; sức nặng thị giác là mức nó kéo mắt trong bố cục. Hai điều không nhất thiết trùng nhau.")}
      <p class="kfr-goal"><b>Cách dùng:</b> ${out("roles","method","Cách dùng","sau khi có bộ màu, gán mỗi màu một vai dưới đây rồi kiểm tra độ sáng – sắc ẩn – độ màu có khớp với vai đó không.")}</p>
      <div class="kfr-roles-bar" role="img" aria-label="Ví dụ: chủ 55%, hỗ trợ 25%, liên kết 15%, nhấn 5%">
        ${bar.map(([n, w, c]) => `<div style="flex:${w};background:${c}">${n}</div>`).join("")}
      </div>
      <div class="kfr-ratio-l" style="margin-bottom:10px"><span>${out("roles","example","Ví dụ về diện tích","Ví dụ 55 / 25 / 15 / 5 là mốc thử theo diện tích nhìn từ mặt chính, không đếm số bông và không đo sức hút. Một bông nhỏ tối hoặc tương phản mạnh có thể hút mắt hơn cả mảng hoa nhạt. Sửa phần lộ, vị trí hoặc nền nếu thứ bậc bị lệch; không ép đủ bốn vai.")}</span></div>
      ${roleTable(ROLES)}
      <h4 class="kfr-sub">Giấy gói và nơ</h4>
      <p style="color:var(--muted);font-size:15px;margin-bottom:2px">${out("roles","wrapping","Giấy gói và nơ","Nếu tính chung hoa, lá, giấy và nơ thì dùng cùng phạm vi nhìn và tổng 100%; nếu chỉ tính phần hoa, ghi rõ. Quan sát độ bóng và phần lộ ở mặt chính trước khi đổi màu giấy hay nơ.")}</p>
      ${roleTable(WRAP)}
    </section>`;
  }

  function mythSection() {
    const rows = MISTAKES.map((row,i)=>itemFields("check","Lỗi "+(i+1),labelMistake,row)).map(m => `<tr>
      <td data-label="Dấu hiệu">${esc(m.sign)}<span class="kfr-err-myth">Hiểu sai: “${esc(m.myth)}”</span></td>
      <td data-label="Nguyên nhân">${esc(m.cause)}</td>
      <td data-label="Xử lý"><b>Kiểm tra:</b> ${esc(m.check)}<br><b>Sửa:</b> ${esc(m.fix)}</td>
    </tr>`).join("");
    return `<section class="kfr-sec" id="kfr-s4">
      ${head(4, "Kiểm tra trước khi giao", "Nhìn sản phẩm, đối chiếu dấu hiệu với bảng dưới để tìm nguyên nhân và cách sửa.")}
      <h4 class="kfr-sub" style="margin-top:0">Cách đối chiếu màu trên bảng với hoa thật</h4>
      <ol class="kfr-profile-list">
        <li>${out("check","material-1","Đối chiếu · Chọn màu","Chọn ô màu, ghi mã và vai cần giữ, ví dụ hồng đào làm màu chủ.")}</li>
        <li>${out("check","material-2","Đối chiếu · Tìm vật liệu","Lấy hai mẫu hoa, lá, giấy hoặc nơ gần nhất. So sắc, sáng–tối, độ thuần và hướng ngả trên nền trung tính.")}</li>
        <li>${out("check","material-3","Đối chiếu · Thử cạnh nhau","Đặt các vật liệu cạnh nhau dưới cùng nguồn sáng, rồi so dưới đèn sẽ dùng. Chụp cùng một khung nếu cần gửi khách duyệt.")}</li>
        <li>${out("check","material-4","Đối chiếu · Chốt mẫu","Chỉnh bảng phối theo vật liệu có thật. Nếu lệch nhẹ nhưng vẫn giữ đúng vai và cảm giác đã chốt, dùng mẫu thật làm chuẩn; không ép màu khớp HEX.")}</li>
      </ol>
      <h4 class="kfr-sub">Tách lỗi màu khỏi lỗi bố cục</h4>
      <p class="kfr-note">${out("check","separate","Tách màu khỏi bố cục","Lỗi màu: giữ cách đặt, thử thay một sắc, độ sáng hoặc độ thuần, chẳng hạn đổi giấy sát cánh. Lỗi bố cục: giữ màu và chỉ dời một cụm, xoay mặt hoa, bớt mật độ hoặc đổi vị trí điểm nhấn. Nếu xem ảnh xám vẫn thấy hình bao rối, kiểm bố cục trước; ảnh xám chỉ là dấu hiệu, không phải kết luận.")}</p>
      <h4 class="kfr-sub">Lỗi thường gặp khi đọc và bố trí màu</h4>
      <div class="kfr-table-wrap"><table class="kfr-table kfr-err">
        <thead><tr><th>Dấu hiệu</th><th>Nguyên nhân</th><th>Xử lý</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <h4 class="kfr-sub">Danh sách tự kiểm tra</h4>
      <ul class="kfr-check">${CHECKLIST.map((c,i)=>field("check","check-"+i,"Tự kiểm "+(i+1),c)).map(c => `<li><label><input type="checkbox"><span>${esc(c)}</span></label></li>`).join("")}</ul>
    </section>`;
  }

  function openEditor(tab, onSave){
    const dialog=document.createElement("dialog");
    dialog.className="kfr-edit";
    dialog.setAttribute("aria-labelledby","kfr-editor-heading");
    dialog.innerHTML=`<h3 id="kfr-editor-heading">Chỉnh sửa nội dung</h3><p>Sửa theo từng phần; có thể đổi mục rồi bấm Lưu một lần.</p><div data-editor-body><label for="kfr-edit-part">Phần bài học</label><select id="kfr-edit-part"></select><div data-inputs></div><p role="alert" hidden></p><footer><button type="button" data-cancel>Hủy</button><button type="button" data-save>Lưu</button></footer></div>`;
    const select=dialog.querySelector("select"), inputs=dialog.querySelector("[data-inputs]"), error=dialog.querySelector("[role=alert]"), draft=new Map();
    groups.forEach((label,name)=>select.add(new Option(label,name)));
    function readInputs(){
      for(const a of inputs.querySelectorAll("textarea")) draft.set(a.dataset.name,a.value.trim());
    }
    function showFields(){
      inputs.replaceChildren();
      for(const [name,meta] of fields){
        if(meta.group!==select.value) continue;
        const label=document.createElement("label"), area=document.createElement("textarea");
        area.id="kfr-text-"+inputs.children.length;
        area.dataset.name=name;
        area.maxLength=1600;
        area.rows=3;
        area.value=draft.has(name)?draft.get(name):values.get(name);
        label.htmlFor=area.id;
        label.textContent=meta.label;
        inputs.append(label,area);
      }
    }
    showFields();
    select.addEventListener("change",()=>{readInputs();showFields();});
    dialog.querySelector("[data-cancel]").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("close",()=>dialog.remove(),{once:true});
    dialog.querySelector("[data-save]").addEventListener("click",()=>{
      readInputs();
      error.hidden=true;
      const changed=[...draft].filter(([name,value])=>value!==values.get(name));
      for(const [name,value] of changed){
        if(name.startsWith("feel-")&&name.endsWith(":f5")&&value){
          const parts=value.split("/").map(t=>t.trim());
          if(parts.length!==3||parts.some(t=>!/^\d+(?:\.\d{1,2})?$/.test(t)||Number(t)<=0)||Math.abs(parts.reduce((n,t)=>n+Number(t),0)-100)>.001){
            select.value=fields.get(name).group;showFields();
            error.textContent="Tỷ lệ cần có ba số dương cộng đúng 100, ví dụ 60 / 30 / 10.";error.hidden=false;return;
          }
        }
        if(value.length>1600){error.textContent="Mỗi ô không quá 1.600 ký tự.";error.hidden=false;return;}
      }
      if(!changed.length){dialog.close();return;}
      try{
        for(const [name,value] of changed){
          localStorage.setItem(STORAGE+name,value);
          values.set(name,value);
        }
      }catch(_){
        error.textContent="Chưa lưu được tất cả thay đổi. Nội dung còn trong cửa sổ này, bạn có thể bấm Lưu lại.";
        error.hidden=false;return;
      }
      dialog.close();
      onSave();
    });
    tab.append(dialog);
    dialog.showModal();
    select.focus();
  }

  function render() {
    const tab = document.getElementById("tab-reading");
    if (!tab || tab.querySelector(".kfr")) return;
    let rawData = [];
    try { if (Array.isArray(feelingGuideData)) rawData = feelingGuideData; } catch (_) {}
    let data = [], selected = 0;
    const editable = window.__kfReadOnly === false;
    const messages = [""];

    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    const steps = [
      ["Đọc màu", "Đọc 3 thuộc tính và tra hồ sơ"],
      ["Chọn theo cảm giác", "Từ mong muốn của khách ra bộ màu"],
      ["Phân vai & tỷ lệ", "Màu nào làm gì, chiếm bao nhiêu"],
      ["Kiểm tra", "So vật liệu, tách lỗi màu và bố cục"]
    ];
    function paint(){
    fields.clear();
    data=feelFields(rawData);
    tab.innerHTML = `<div class="kfr">
      <header class="kfr-hero">
        ${editable ? `<div class="kfr-editbar"><button type="button" data-kfr-edit>Chỉnh sửa nội dung</button><span role="status">${esc(messages[0])}</span></div>` : ""}
        <div class="kfr-eyebrow">Bài học nền tảng · Phối màu</div>
        <h2>${out("intro","title","Tên bài","Đọc màu & chọn màu theo cảm giác")}</h2>
        <p>${out("intro","overview","Giới thiệu bài","Bài này giúp bạn đọc một màu, chọn hướng phối theo cảm giác và kiểm tra vì sao bảng phối bị chìm, chói hoặc rối. Ví dụ dùng trong thiết kế hoa nhưng nguyên tắc cũng dùng được cho bao bì, thời trang và trưng bày.")}</p>
        <div class="kfr-when">
          <div><b>Khi tư vấn khách</b><span>${out("intro","customer","Khi tư vấn khách","Khách nói “muốn nhẹ nhàng”, “muốn sang” → tra ở bước 2.")}</span></div>
          <div><b>Khi chọn hoa, giấy, nơ</b><span>${out("intro","materials","Khi chọn hoa, giấy, nơ","Đọc từng màu theo 3 trục ở bước 1, chia vai ở bước 3.")}</span></div>
          <div><b>Khi sản phẩm “sai sai”</b><span>${out("intro","diagnosis","Khi sản phẩm chưa ổn","Bị chói, rời rạc hay nặng nề → xem bước 4.")}</span></div>
        </div>
      </header>
      <ol class="kfr-steps" aria-label="Lộ trình bài học">${steps.map(([t, s], i) =>
        `<li><button type="button" data-kfr-go="kfr-s${i + 1}"><span class="kfr-num">${i + 1}</span><span><b>${t}</b><small>${s}</small></span></button></li>`).join("")}</ol>
      ${axesSection()}${feelingSection(data)}${roleSection()}${mythSection()}
    </div>`;
    if (selected) selectFeeling(selected);
    }
    function selectFeeling(i){
      if (!data[i]) return;
      selected=i;
      tab.querySelectorAll("[data-kfr-feel]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.kfrFeel) === i)));
      tab.querySelector("[data-kfr-feel-out]").innerHTML=feelingCard(data[i]);
    }
    paint();

    tab.addEventListener("click", e => {
      if (editable && e.target.closest("[data-kfr-edit]")) {
        openEditor(tab, () => { messages[0]="Đã gửi thay đổi để đồng bộ. Xem trạng thái lưu trong Cài đặt."; paint(); tab.querySelector("[data-kfr-edit]")?.focus(); });
        return;
      }
      const go = e.target.closest("[data-kfr-go]");
      if (go) {
        document.getElementById(go.dataset.kfrGo)?.scrollIntoView({behavior: "smooth", block: "start"});
        return;
      }
      const pick = e.target.closest("[data-kfr-feel]");
      if (!pick) return;
      selectFeeling(Number(pick.dataset.kfrFeel));
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render, {once: true});
  else render();
}

export const colorReadingScript = "<script>(" + installColorReadingLesson.toString() + ")();</script>";
