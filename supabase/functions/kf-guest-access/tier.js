// Tạo bản trang cho gói Cơ bản: gỡ dữ liệu và giao diện công cụ ngay trên máy chủ,
// giữ nguyên bài học. Dùng chung cho hàm máy chủ (Deno) và bản chạy thử (Node).

// "reading" (Đọc màu & cảm giác) là bài học 4 bước, dựng từ color-reading.js: thuộc gói Cơ bản.
export const TOOL_TABS = ["age-palette","pantone","map","roles","framework","principles","calculator","guide"];
// Dữ liệu chỉ phục vụ công cụ. Không gỡ dữ liệu dùng trong bài học
// (FLOWER_LIBRARY_DEFAULTS, VISUAL_COLOR_DEFAULTS).
export const TOOL_DATA = ["colorMapData","pantoneLibraryData","kfLabSeed","meaningLibraryData","ageFormulasData","floralRolesData"];

const LOCK = '<div class="kf-tier-lock" style="max-width:640px;margin:24px auto;padding:22px 20px;border:1px solid #ead8d3;border-radius:14px;background:#fffaf6;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;text-align:center">'
 + '<p style="margin:0 0 6px;font-size:17px;font-weight:800;color:#3f2a26">Công cụ dành cho gói Chuyên nghiệp</p>'
 + '<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#5b4a46">Gói Chuyên nghiệp mở toàn bộ công cụ phối màu: phối theo lứa tuổi, Pantone, bản đồ màu, vai trò hoa lá, pha màu thực hành. Bảng phối màu bạn tạo được lưu theo tài khoản.</p>'
 + '<button type="button" onclick="parent.postMessage({type:\'kf-open-plans\'},\'*\')" style="min-height:44px;padding:10px 18px;border:0;border-radius:10px;background:#4f46e5;color:#fff;font:700 15px/1.3 -apple-system,Segoe UI,Roboto,Arial,sans-serif;cursor:pointer">Xem gói Chuyên nghiệp</button>'
 + '</div>';

function emptyFor(node){
  return node.type === "ObjectExpression" ? "{}" : node.type === "ArrayExpression" ? "[]" : null;
}

// Thay giá trị khởi tạo của các biến dữ liệu công cụ bằng mảng/đối tượng rỗng.
function stripToolData(code, acorn){
  let ast;
  try { ast = acorn.parse(code, {ecmaVersion: "latest", sourceType: "script"}); }
  catch { return null; }
  const cuts = [];
  for (const n of ast.body) {
    if (n.type !== "VariableDeclaration") continue;
    for (const d of n.declarations) {
      if (d.id?.type === "Identifier" && TOOL_DATA.includes(d.id.name) && d.init) {
        const empty = emptyFor(d.init);
        if (empty) cuts.push([d.init.start, d.init.end, empty]);
      }
    }
  }
  if (!cuts.length) return null;
  cuts.sort((a, b) => b[0] - a[0]);
  for (const [s, e, r] of cuts) code = code.slice(0, s) + r + code.slice(e);
  return code;
}

export function makeBasicHtml(html, {parse5, acorn}){
  const doc = parse5.parse(html, {sourceCodeLocationInfo: true});
  const edits = []; // [start, end, replacement] trên chuỗi gốc
  const stack = [[doc, false]];
  while (stack.length) {
    const [node, inTool] = stack.pop();
    const attrs = node.attrs || [];
    const id = attrs.find(a => a.name === "id")?.value;
    const loc = node.sourceCodeLocation;
    // Chữ tĩnh bên trong khung công cụ: gỡ khỏi bản Cơ bản.
    if (inTool && node.nodeName === "#text" && loc && /\S/.test(node.value || "")) {
      edits.push([loc.startOffset, loc.endOffset, " "]);
      continue;
    }
    let tool = inTool;
    if (node.tagName === "div" && id && id.startsWith("tab-") && TOOL_TABS.includes(id.slice(4)) && loc?.startTag && loc?.endTag) {
      // Giữ khung công cụ (mã khởi tạo của trang vẫn tìm thấy các ô cần dùng) nhưng ẩn đi;
      // dữ liệu công cụ đã được gỡ khỏi script nên khung này rỗng.
      edits.push([loc.startTag.endOffset, loc.startTag.endOffset, LOCK + '<div hidden aria-hidden="true" class="kf-tier-hidden">']);
      edits.push([loc.endTag.startOffset, loc.endTag.startOffset, '</div>']);
      tool = true;
    }
    if (node.tagName === "script" || node.tagName === "style") {
      if (node.tagName === "script" && loc?.startTag && loc?.endTag && !attrs.some(a => a.name === "src")) {
        const start = loc.startTag.endOffset, end = loc.endTag.startOffset;
        if (end - start > 1000) {
          const stripped = stripToolData(html.slice(start, end), acorn);
          if (stripped !== null) edits.push([start, end, stripped]);
        }
      }
      continue; // không đụng vào mã và kiểu trình bày
    }
    const kids = node.tagName === "template" ? node.content?.childNodes : node.childNodes;
    if (kids) for (const k of kids) stack.push([k, tool]);
  }
  // Ghép một lần theo thứ tự tăng dần (các vùng sửa không chồng nhau; chèn tại cùng vị trí giữ thứ tự đã thêm).
  edits.forEach((e, i) => e.push(i));
  edits.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[3] - b[3]);
  const parts = [];
  let pos = 0;
  for (const [s, e, r] of edits) {
    if (s < pos) continue;
    parts.push(html.slice(pos, s), r);
    pos = e;
  }
  parts.push(html.slice(pos));
  return parts.join("");
}
