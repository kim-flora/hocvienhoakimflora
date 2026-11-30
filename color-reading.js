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
      name: "Độ sáng", ask: "Màu này gần trắng hay gần đen?", scale: ["Sáng", "Trung", "Tối"],
      bar: "linear-gradient(90deg,#fbe3ea,#e5738f 50%,#5a1426)",
      see: "Nheo mắt hoặc chụp ảnh đen trắng: màu nào trông gần trắng là sáng, gần đen là tối.",
      effect: "Màu sáng nhẹ và nổi ra phía trước; màu tối nặng, lùi vào trong, tạo chiều sâu.",
      use: "Sáng làm nền hoặc vùng thở · Trung làm khối chính · Tối làm chiều sâu, điểm neo."
    },
    {
      name: "Sắc ẩn", ask: "Màu này ngả về phía ấm hay phía lạnh?", scale: ["Ánh ấm", "Trung tính", "Ánh lạnh"],
      bar: "linear-gradient(90deg,#f2994a,#e8ddd0 50%,#8a8fd6)",
      see: "Đặt cạnh tờ giấy trắng: ngả vàng – cam – đỏ là ấm; ngả xanh lam – tím – xám là lạnh.",
      effect: "Ấm tạo cảm giác gần gũi, nhiều năng lượng; lạnh sạch và tĩnh; trung tính giữ cân bằng.",
      use: "Lặp lại cùng một sắc ẩn ở hoa, giấy và nơ để cả sản phẩm liền một khối."
    },
    {
      name: "Độ màu", ask: "Màu này tươi rực, dịu nhẹ hay trầm xám?", scale: ["Rực", "Dịu", "Trầm"],
      bar: "linear-gradient(90deg,#ff2d6f,#e9a6b9 50%,#6e5560)",
      see: "Rực là màu nguyên, bão hòa cao; dịu là màu đã pha trắng hoặc xám; trầm là màu pha tối và xám.",
      effect: "Rực hút mắt rất nhanh; dịu dễ chịu, dễ nhìn lâu; trầm tạo chiều sâu và chất nghệ thuật.",
      use: "Rực dùng ít và gom một chỗ · Dịu dùng diện lớn · Trầm làm neo, điểm sâu."
    }
  ];

  const ROLES = [
    {role: "Màu chủ", ratio: "45–60%", light: "Sáng hoặc trung", tone: "Theo cảm giác chính", chroma: "Rực vừa hoặc dịu", place: "Gom thành mảng lớn", avoid: "Chọn màu quá yếu, không tạo được khối chính"},
    {role: "Màu hỗ trợ", ratio: "20–30%", light: "Trung hoặc sáng", tone: "Cùng hoặc gần sắc ẩn màu chủ", chroma: "Dịu", place: "Mảng vừa, chạm vào màu chủ", avoid: "Chia đôi sản phẩm theo tỷ lệ 50/50"},
    {role: "Màu liên kết", ratio: "10–15%", light: "Nằm giữa hai màu cần nối", tone: "Chứa sắc ẩn của cả hai bên", chroma: "Dịu", place: "Lặp 2–4 nhóm nhỏ ở vùng chuyển", avoid: "Tạo đường ngăn cách cứng"},
    {role: "Màu nhấn", ratio: "3–8%", light: "Khác rõ màu chủ", tone: "Có thể đối lập có chủ đích", chroma: "Rực hoặc trầm", place: "Gom gần vùng nhìn chính", avoid: "Rải đều quanh sản phẩm"}
  ];
  const WRAP = [
    {role: "Giấy chính", ratio: "65–75% phần giấy", light: "Khác độ sáng với hoa", tone: "Cùng sắc ẩn hoặc trung tính", chroma: "Dịu", place: "Làm nền cho khối hoa", avoid: "Trùng cả màu và độ sáng với hoa"},
    {role: "Nơ chính", ratio: "70–80% phần nơ", light: "Trung hoặc tối", tone: "Nhắc lại màu sâu trong hoa", chroma: "Trầm hoặc dịu", place: "Neo ở tay bó hoặc thân sản phẩm", avoid: "Nơ quá lớn và rực hơn hoa"}
  ];

  const MYTHS = [
    {myth: "Màu sáng luôn là màu dịu", truth: "Màu sáng vẫn có thể rất rực nếu độ bão hòa cao.", example: "Vàng chanh: sáng nhưng rực.", risk: "Sản phẩm bị chói dù tổng thể rất sáng.", check: "Nheo mắt: nếu màu vẫn bật mạnh, đó là màu rực.", fix: "Giảm diện tích màu rực hoặc thêm trắng, kem, xám."},
    {myth: "Màu tối luôn là màu trầm", truth: "Một màu tối vẫn có thể đậm sắc và rất mạnh.", example: "Đỏ ngọc, xanh cô-ban.", risk: "Điểm tối tranh vai chính với cả khối hoa.", check: "Đặt cạnh một màu trung tính để xem mức bật màu.", fix: "Giảm tỷ lệ xuống 5–15% hoặc chuyển sang sắc dịu hơn."},
    {myth: "Cùng họ màu thì chắc chắn hợp", truth: "Cùng họ nhưng khác sắc ẩn có thể làm màu bị lệch hoặc đục.", example: "Hồng đào (ánh ấm) đặt cạnh hồng tím (ánh lạnh).", risk: "Hai mảng màu đứng tách nhau, không liền khối.", check: "So màu dưới ánh sáng trắng và nhìn phần ngả ẩn.", fix: "Thêm màu liên kết có cả hai sắc ẩn, như hồng phấn hoặc kem."},
    {myth: "Càng nhiều màu càng nghệ thuật", truth: "Nghệ thuật đến từ quan hệ màu, tỷ lệ và vị trí, không phải số lượng màu.", example: "Chỉ 3 màu: xanh cô-ban + cam + kem.", risk: "Rải nhiều màu làm mất điểm chính.", check: "Đếm số mảng màu lớn, không đếm số loại hoa.", fix: "Giữ 1 màu chủ, 1 màu hỗ trợ, 1 màu liên kết và 1 màu nhấn."}
  ];

  const CHECKLIST = [
    "Có một màu chủ rõ ràng, chiếm khoảng một nửa sản phẩm.",
    "Màu nhấn không quá 8% và được gom về gần điểm nhìn chính.",
    "Sắc ẩn (ấm/lạnh) được lặp lại giữa hoa, giấy và nơ.",
    "Giấy khác độ sáng với hoa để khối hoa không bị chìm.",
    "Nheo mắt nhìn tổng thể vẫn thấy ngay điểm chính, không bị chói."
  ];

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"})[c]);
  const key = v => String(v || "").normalize("NFC").trim().toLocaleLowerCase("vi");
  const families = text => String(text || "").split(",").map(s => s.trim()).filter(Boolean);
  const swatch = name => SWATCH[key(name)] || null;

  const CSS = `
#tab-reading .kfr{--ink:#1e1b4b;--muted:#5b6275;--line:#e6e4f0;--soft:#f7f6fc;--brand:#4338ca;--accent:#c2410c;color:#1f2433;font-size:12.5px;line-height:1.55}
#tab-reading .kfr *{box-sizing:border-box}
#tab-reading .kfr h2,#tab-reading .kfr h3,#tab-reading .kfr h4,#tab-reading .kfr p{margin:0}
#tab-reading .kfr-hero{background:linear-gradient(135deg,#fff7f2,#f3f1ff);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin-bottom:12px}
#tab-reading .kfr-eyebrow{font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}
#tab-reading .kfr-hero h2{font-size:18px;font-weight:800;color:var(--ink);margin:4px 0 6px}
#tab-reading .kfr-hero p{color:var(--muted);max-width:62ch}
#tab-reading .kfr-when{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:12px}
#tab-reading .kfr-when div{background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 10px}
#tab-reading .kfr-when b{display:block;color:var(--ink);font-size:12px}
#tab-reading .kfr-when span{color:var(--muted);font-size:11.5px}
#tab-reading .kfr-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;margin:0 0 14px;padding:0;list-style:none}
#tab-reading .kfr-steps button{all:unset;box-sizing:border-box;display:flex;gap:8px;align-items:flex-start;width:100%;cursor:pointer;background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 10px}
#tab-reading .kfr-steps button:hover,#tab-reading .kfr-steps button:focus-visible{border-color:var(--brand);box-shadow:0 0 0 2px #e0e7ff}
#tab-reading .kfr-num{flex:none;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--ink);color:#fff;font-size:11px;font-weight:800}
#tab-reading .kfr-steps b{display:block;font-size:12px;color:var(--ink)}
#tab-reading .kfr-steps small{display:block;font-size:11px;color:var(--muted);line-height:1.35}
#tab-reading .kfr-sec{border:1px solid var(--line);border-radius:14px;background:#fff;padding:14px 16px;margin-bottom:12px;scroll-margin-top:12px}
#tab-reading .kfr-head{display:flex;gap:10px;align-items:flex-start;margin-bottom:10px}
#tab-reading .kfr-head h3{font-size:15px;font-weight:800;color:var(--ink)}
#tab-reading .kfr-head p{color:var(--muted);font-size:12px;margin-top:2px}
#tab-reading .kfr-goal{background:var(--soft);border-left:3px solid var(--brand);border-radius:0 8px 8px 0;padding:7px 10px;margin-bottom:12px;font-size:12px}
#tab-reading .kfr-goal b{color:var(--brand)}
#tab-reading .kfr-axes{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
#tab-reading .kfr-axis{border:1px solid var(--line);border-radius:12px;padding:12px;background:#fff;display:flex;flex-direction:column;gap:8px}
#tab-reading .kfr-axis h4{font-size:13.5px;font-weight:800;color:var(--ink)}
#tab-reading .kfr-ask{font-style:italic;color:var(--brand);font-size:12px}
#tab-reading .kfr-scale{height:12px;border-radius:99px;border:1px solid #0000001a}
#tab-reading .kfr-scale-l{display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;color:var(--muted);margin-top:-4px}
#tab-reading .kfr-dl{display:grid;gap:6px;margin:0}
#tab-reading .kfr-dl dt{font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
#tab-reading .kfr-dl dd{margin:0 0 2px}
#tab-reading .kfr-example{margin-top:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:var(--soft);border-radius:10px;padding:10px 12px}
#tab-reading .kfr-example .kfr-chip-c{width:34px;height:34px;border-radius:8px;border:1px solid #0000001a;flex:none}
#tab-reading .kfr-tags{display:flex;flex-wrap:wrap;gap:5px}
#tab-reading .kfr-tag{display:inline-block;padding:2px 8px;border-radius:99px;background:#fff;border:1px solid var(--line);font-size:11px;font-weight:700;color:var(--ink)}
#tab-reading .kfr-feel-pick{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
#tab-reading .kfr-feel-pick button{all:unset;cursor:pointer;padding:5px 11px;border-radius:99px;border:1px solid var(--line);background:#fff;font-size:12px;font-weight:700;color:var(--ink)}
#tab-reading .kfr-feel-pick button[aria-pressed="true"]{background:var(--ink);border-color:var(--ink);color:#fff}
#tab-reading .kfr-feel-pick button:focus-visible{box-shadow:0 0 0 2px #c7d2fe}
#tab-reading .kfr-feel{border:1px solid var(--line);border-radius:12px;padding:14px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}
#tab-reading .kfr-feel h4{font-size:16px;font-weight:800;color:var(--ink);margin-bottom:6px}
#tab-reading .kfr-feel .kfr-label{font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin:8px 0 4px}
#tab-reading .kfr-axis-row{display:grid;grid-template-columns:72px 1fr;gap:4px 8px;font-size:12px}
#tab-reading .kfr-axis-row span:nth-child(odd){color:var(--muted)}
#tab-reading .kfr-axis-row span:nth-child(even){font-weight:700}
#tab-reading .kfr-sw{display:flex;flex-wrap:wrap;gap:6px}
#tab-reading .kfr-sw span{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;padding:3px 8px 3px 3px;border:1px solid var(--line);border-radius:99px;background:#fff}
#tab-reading .kfr-sw i{width:16px;height:16px;border-radius:50%;border:1px solid #0000001f;display:inline-block}
#tab-reading .kfr-ratio{display:flex;height:30px;border-radius:8px;overflow:hidden;border:1px solid #0000001a}
#tab-reading .kfr-ratio div{display:grid;place-items:center;font-size:11px;font-weight:800;min-width:0;overflow:hidden;white-space:nowrap}
#tab-reading .kfr-ratio-l{display:flex;font-size:10.5px;color:var(--muted);margin-top:3px}
#tab-reading .kfr-ratio-l span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#tab-reading .kfr-note{margin-top:10px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:7px 10px;font-size:12px}
#tab-reading .kfr-note b{color:var(--accent)}
#tab-reading .kfr-more{margin-top:10px}
#tab-reading .kfr-more summary{cursor:pointer;font-weight:700;color:var(--brand);font-size:12px}
#tab-reading .kfr-table-wrap{overflow-x:auto;margin-top:8px;border:1px solid var(--line);border-radius:10px}
#tab-reading .kfr-table{width:100%;border-collapse:collapse;font-size:11.5px;min-width:560px}
#tab-reading .kfr-table th{background:var(--soft);color:var(--ink);text-align:left;font-weight:800;padding:7px 9px;border-bottom:1px solid var(--line);white-space:nowrap}
#tab-reading .kfr-table td{padding:7px 9px;border-bottom:1px solid var(--line);vertical-align:top}
#tab-reading .kfr-table tr:last-child td{border-bottom:0}
#tab-reading .kfr-table td:first-child{font-weight:800;color:var(--ink);white-space:nowrap}
#tab-reading .kfr-table .kfr-avoid{color:#b91c1c}
#tab-reading .kfr-sub{font-size:12.5px;font-weight:800;color:var(--ink);margin:14px 0 2px}
#tab-reading .kfr-roles-bar{display:flex;height:34px;border-radius:9px;overflow:hidden;margin-bottom:4px}
#tab-reading .kfr-roles-bar div{display:grid;place-items:center;color:#fff;font-size:11px;font-weight:800;text-align:center;line-height:1.15;padding:0 2px}
#tab-reading .kfr-myths{display:grid;gap:8px}
#tab-reading .kfr-myth{border:1px solid var(--line);border-radius:12px;background:#fff}
#tab-reading .kfr-myth summary{cursor:pointer;list-style:none;display:flex;gap:10px;align-items:center;padding:10px 12px}
#tab-reading .kfr-myth summary::-webkit-details-marker{display:none}
#tab-reading .kfr-myth summary::after{content:"+";margin-left:auto;font-weight:800;color:var(--muted);font-size:16px}
#tab-reading .kfr-myth[open] summary::after{content:"–"}
#tab-reading .kfr-x{flex:none;font-size:10.5px;font-weight:800;color:#b91c1c;background:#fee2e2;border-radius:99px;padding:2px 8px}
#tab-reading .kfr-myth summary b{color:var(--ink);font-size:13px}
#tab-reading .kfr-myth-body{padding:0 12px 12px}
#tab-reading .kfr-truth{background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:7px 10px;margin-bottom:8px}
#tab-reading .kfr-truth b{color:#047857}
#tab-reading .kfr-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#tab-reading .kfr-grid2 div{background:var(--soft);border-radius:8px;padding:7px 10px}
#tab-reading .kfr-grid2 dt{font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
#tab-reading .kfr-grid2 dd{margin:2px 0 0}
#tab-reading .kfr-check{list-style:none;margin:0;padding:0;display:grid;gap:6px}
#tab-reading .kfr-check label{display:flex;gap:8px;align-items:flex-start;cursor:pointer;padding:7px 10px;border:1px solid var(--line);border-radius:9px}
#tab-reading .kfr-check input{margin-top:2px;accent-color:#047857}
#tab-reading .kfr-check input:checked+span{color:#047857;text-decoration:line-through}
#tab-reading .kfr-empty{color:var(--muted);font-style:italic}
@media (max-width:640px){#tab-reading .kfr-feel,#tab-reading .kfr-grid2{grid-template-columns:1fr}#tab-reading .kfr-hero,#tab-reading .kfr-sec{padding:12px}}
`;

  function head(n, title, sub) {
    return `<div class="kfr-head"><span class="kfr-num">${n}</span><div><h3>${title}</h3><p>${sub}</p></div></div>`;
  }

  function axesSection() {
    const cards = AXES.map(a => `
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
      ${head(1, "Đọc một màu bằng 3 trục", "Mỗi màu đều trả lời được 3 câu hỏi dưới đây. Gọi đúng tên 3 trục thì mới phối đúng.")}
      <p class="kfr-goal"><b>Mục tiêu:</b> thay vì nói “hồng này đẹp”, bạn nói được “hồng này <i>sáng · ánh ấm · dịu</i>”. Từ đó biết màu hợp vai trò nào và đi được với màu nào.</p>
      <div class="kfr-axes">${cards}</div>
      <div class="kfr-example">
        <span class="kfr-chip-c" style="background:#f8c8d4"></span>
        <div style="flex:1 1 220px"><b style="color:var(--ink)">Ví dụ đọc màu – Hồng phấn</b><br>
          <span class="kfr-tags"><span class="kfr-tag">Độ sáng: Sáng</span><span class="kfr-tag">Sắc ẩn: Ánh ấm</span><span class="kfr-tag">Độ màu: Dịu</span></span></div>
        <div style="flex:1 1 220px;color:var(--muted)">→ Kết luận: hợp làm <b style="color:var(--ink)">màu chủ diện lớn</b> hoặc màu liên kết; cần thêm một điểm trung/tối nhỏ để sản phẩm không bị nhạt.</div>
      </div>
    </section>`;
  }

  function ratioBar(item) {
    const parts = String(item["Tỷ lệ gợi ý"] || "").split("/").map(x => parseFloat(x)).filter(n => n > 0);
    if (!parts.length) return "";
    const names = ["Màu chủ", "Hỗ trợ", "Nhấn"];
    const cols = families(item["Họ màu phù hợp"]).map(swatch).filter(Boolean);
    while (cols.length < parts.length) cols.push(["#1e1b4b", "#8b8fd6", "#f59e0b"][cols.length]);
    const textOn = hex => {
      const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
      return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#1f2433" : "#fff";
    };
    return `<div class="kfr-label">Tỷ lệ gợi ý</div>
      <div class="kfr-ratio">${parts.map((p, i) => `<div style="flex:${p};background:${cols[i]};color:${textOn(cols[i])}">${p}%</div>`).join("")}</div>
      <div class="kfr-ratio-l">${parts.map((p, i) => `<span style="flex:${p}">${names[i] || ""}</span>`).join("")}</div>`;
  }

  function feelingCard(x) {
    const sw = families(x["Họ màu phù hợp"]).map(n => `<span><i style="background:${swatch(n) || "repeating-linear-gradient(45deg,#ddd 0 3px,#fff 3px 6px)"}"></i>${esc(n)}</span>`).join("");
    return `<div class="kfr-feel" aria-live="polite">
      <div>
        <h4>${esc(x["Cảm giác"])}</h4>
        <div class="kfr-label">Đọc theo 3 trục</div>
        <div class="kfr-axis-row">
          <span>Độ sáng</span><span>${esc(x["Độ sáng ưu tiên"])}</span>
          <span>Sắc ẩn</span><span>${esc(x["Sắc ẩn"])}</span>
          <span>Độ màu</span><span>${esc(x["Độ màu"])}</span>
        </div>
        <div class="kfr-label">Họ màu nên chọn</div>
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
          <tbody>${data.map(x => `<tr><td>${esc(x["Cảm giác"])}</td><td>${esc(x["Độ sáng ưu tiên"])}</td><td>${esc(x["Sắc ẩn"])}</td><td>${esc(x["Độ màu"])}</td><td>${esc(x["Họ màu phù hợp"])}</td><td style="white-space:nowrap">${esc(x["Tỷ lệ gợi ý"])}</td></tr>`).join("")}</tbody>
        </table></div>
      </details>` : `<p class="kfr-empty">Chưa có dữ liệu cảm giác.</p>`;
    return `<section class="kfr-sec" id="kfr-s2">
      ${head(2, "Chọn hướng màu theo cảm giác", "Khách thường mô tả bằng cảm giác (“nhẹ nhàng”, “sang”, “vui”). Chọn cảm giác để xem công thức màu tương ứng.")}
      <p class="kfr-goal"><b>Cách dùng:</b> bấm vào cảm giác khách muốn → chọn hoa trong <i>họ màu gợi ý</i> → chia diện tích đúng <i>tỷ lệ</i> → đọc phần lưu ý trước khi chốt.</p>
      ${body}
    </section>`;
  }

  function roleTable(rows) {
    return `<div class="kfr-table-wrap"><table class="kfr-table">
      <thead><tr><th>Vai trò</th><th>Diện tích</th><th>Độ sáng</th><th>Sắc ẩn</th><th>Độ màu</th><th>Cách đặt</th><th>Lỗi cần tránh</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.role)}</td><td style="white-space:nowrap">${esc(r.ratio)}</td><td>${esc(r.light)}</td><td>${esc(r.tone)}</td><td>${esc(r.chroma)}</td><td>${esc(r.place)}</td><td class="kfr-avoid">${esc(r.avoid)}</td></tr>`).join("")}</tbody>
    </table></div>`;
  }

  function roleSection() {
    const bar = [["Màu chủ", 52, "#1e1b4b"], ["Hỗ trợ", 25, "#4f46e5"], ["Liên kết", 13, "#8b8fd6"], ["Nhấn", 6, "#c2410c"]];
    return `<section class="kfr-sec" id="kfr-s3">
      ${head(3, "Phân vai và chia tỷ lệ trong sản phẩm", "Mỗi màu cần một nhiệm vụ. Màu càng mạnh, diện tích càng nhỏ.")}
      <p class="kfr-goal"><b>Cách dùng:</b> sau khi có bộ màu, gán mỗi màu một vai dưới đây rồi kiểm tra độ sáng – sắc ẩn – độ màu có khớp với vai đó không.</p>
      <div class="kfr-roles-bar" role="img" aria-label="Tỷ lệ tham khảo: màu chủ khoảng một nửa, hỗ trợ một phần tư, liên kết 10 đến 15 phần trăm, nhấn dưới 8 phần trăm">
        ${bar.map(([n, w, c]) => `<div style="flex:${w};background:${c}">${n}</div>`).join("")}
      </div>
      <div class="kfr-ratio-l" style="margin-bottom:10px"><span>Tỷ lệ tham khảo trên phần hoa</span></div>
      ${roleTable(ROLES)}
      <h4 class="kfr-sub">Giấy gói và nơ</h4>
      <p style="color:var(--muted);font-size:12px;margin-bottom:2px">Tỷ lệ tính trên riêng phần giấy hoặc phần nơ.</p>
      ${roleTable(WRAP)}
    </section>`;
  }

  function mythSection() {
    const items = MYTHS.map((m, i) => `
      <details class="kfr-myth"${i === 0 ? " open" : ""}>
        <summary><span class="kfr-x">Hiểu sai</span><b>“${esc(m.myth)}”</b></summary>
        <div class="kfr-myth-body">
          <p class="kfr-truth"><b>Đúng là:</b> ${esc(m.truth)}</p>
          <dl class="kfr-grid2">
            <div><dt>Ví dụ</dt><dd>${esc(m.example)}</dd></div>
            <div><dt>Nếu dùng sai</dt><dd>${esc(m.risk)}</dd></div>
            <div><dt>Cách kiểm tra</dt><dd>${esc(m.check)}</dd></div>
            <div><dt>Cách sửa</dt><dd>${esc(m.fix)}</dd></div>
          </dl>
        </div>
      </details>`).join("");
    return `<section class="kfr-sec" id="kfr-s4">
      ${head(4, "Kiểm tra trước khi giao", "4 hiểu lầm hay gặp nhất khi đọc màu, và danh sách tự kiểm tra cuối cùng.")}
      <div class="kfr-myths">${items}</div>
      <h4 class="kfr-sub">Danh sách tự kiểm tra</h4>
      <ul class="kfr-check">${CHECKLIST.map(c => `<li><label><input type="checkbox"><span>${esc(c)}</span></label></li>`).join("")}</ul>
    </section>`;
  }

  function render() {
    const tab = document.getElementById("tab-reading");
    if (!tab || tab.querySelector(".kfr")) return;
    let data = [];
    try { if (Array.isArray(feelingGuideData)) data = feelingGuideData; } catch (_) {}

    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    const steps = [
      ["Đọc màu", "Gọi tên màu bằng 3 trục"],
      ["Chọn theo cảm giác", "Từ mong muốn của khách ra bộ màu"],
      ["Phân vai & tỷ lệ", "Màu nào làm gì, chiếm bao nhiêu"],
      ["Kiểm tra", "Tránh 4 lỗi hay gặp"]
    ];
    tab.innerHTML = `<div class="kfr">
      <header class="kfr-hero">
        <div class="kfr-eyebrow">Bài học nền tảng · Phối màu</div>
        <h2>Đọc màu &amp; chọn màu theo cảm giác</h2>
        <p>Bài này giúp bạn mô tả chính xác một màu, rồi biến cảm giác khách mong muốn thành bộ màu cụ thể với tỷ lệ rõ ràng cho hoa, giấy và nơ.</p>
        <div class="kfr-when">
          <div><b>Khi tư vấn khách</b><span>Khách nói “muốn nhẹ nhàng”, “muốn sang” → tra ở bước 2.</span></div>
          <div><b>Khi chọn hoa, giấy, nơ</b><span>Đọc từng màu theo 3 trục ở bước 1, chia vai ở bước 3.</span></div>
          <div><b>Khi sản phẩm “sai sai”</b><span>Bị chói, rời rạc hay nặng nề → xem bước 4.</span></div>
        </div>
      </header>
      <ol class="kfr-steps" aria-label="Lộ trình bài học">${steps.map(([t, s], i) =>
        `<li><button type="button" data-kfr-go="kfr-s${i + 1}"><span class="kfr-num">${i + 1}</span><span><b>${t}</b><small>${s}</small></span></button></li>`).join("")}</ol>
      ${axesSection()}${feelingSection(data)}${roleSection()}${mythSection()}
    </div>`;

    tab.addEventListener("click", e => {
      const go = e.target.closest("[data-kfr-go]");
      if (go) {
        document.getElementById(go.dataset.kfrGo)?.scrollIntoView({behavior: "smooth", block: "start"});
        return;
      }
      const pick = e.target.closest("[data-kfr-feel]");
      if (!pick) return;
      const item = data[Number(pick.dataset.kfrFeel)];
      if (!item) return;
      pick.parentElement.querySelectorAll("[data-kfr-feel]").forEach(b => b.setAttribute("aria-pressed", String(b === pick)));
      tab.querySelector("[data-kfr-feel-out]").innerHTML = feelingCard(item);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render, {once: true});
  else render();
}

export const colorReadingScript = "<script>(" + installColorReadingLesson.toString() + ")();</script>";
