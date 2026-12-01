// Khung "Thiết kế & phân bổ màu sắc": giao diện gọn và lưu thẳng vào
// bộ phối theo lứa tuổi (kimflora_age_custom_palettes_v1).
function installColorDesign() {
  const ROLES = ["Chủ đạo", "Thứ cấp", "Hỗ trợ", "Chuyển tiếp", "Điểm nhấn", "Điểm nhấn phụ", "Nền", "Cân bằng", "Liên kết"];
  const PLACES = [
    ["Hoa", ["Hoa chính", "Hoa phụ", "Hoa chèn", "Hoa tạo đường nét"]],
    ["Lá", ["Lá chính", "Lá phụ", "Lá trang trí", "Cành khô", "Quả"]],
    ["Gói & trang trí", ["Giấy gói trong", "Giấy gói ngoài", "Vải gói", "Nơ", "Ruy băng", "Dây trang trí"]],
    ["Vật chứa", ["Bình", "Giỏ", "Hộp", "Chậu", "Đế cắm"]],
    ["Khác", ["Vật liệu nghệ thuật"]],
  ];
  const AGE_KEY = "kimflora_age_custom_palettes_v1";
  const SEQ_KEY = "kimflora_age_custom_sequence_v1";
  let loadedAgeId = null;
  let dragId = null;

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, cls, onclick, title) => {
    const node = el("button", cls, text);
    node.type = "button";
    node.onclick = onclick;
    if (title) { node.title = title; node.setAttribute("aria-label", title); }
    return node;
  };
  const validHex = value => /^#[0-9a-f]{6}$/i.test(value || "") ? value.toUpperCase() : "#FFFFFF";
  const readJSON = (key, fallback) => {
    try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; } catch { return fallback; }
  };
  const writeJSON = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const isPreset = () => typeof paletteEditState !== "undefined" && paletteEditState?.type === "preset";
  const newId = () => "c_" + Date.now() + "_" + Math.random().toString(36).slice(2);
  const newColor = hex => ({ id: newId(), hex: validHex(hex), roles: [], placements: [], custom: "", percent: null, weight: "" });

  function hsl(hex) {
    const [r, g, b] = validHex(hex).slice(1).match(/../g).map(x => parseInt(x, 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
    let h = 0;
    if (d) h = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
    return { h, s: d ? 100 * d / (1 - Math.abs(2 * l - 1)) : 0, l: l * 100 };
  }
  const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

  function lab(hex) {
    const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    const [r, g, b] = validHex(hex).slice(1).match(/../g).map(x => lin(parseInt(x, 16)));
    const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047), y = f(r * 0.2126 + g * 0.7152 + b * 0.0722), z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  const nameCache = new Map();
  // Tên màu gần nhất trong thư viện màu (ΔE < 6); không có thì để trống.
  function colorName(hex) {
    hex = validHex(hex);
    if (nameCache.has(hex)) return nameCache.get(hex);
    const list = typeof meaningLibraryData !== "undefined" && Array.isArray(meaningLibraryData) ? meaningLibraryData : [];
    const target = lab(hex);
    let best = "", bestDistance = 6;
    for (const item of list) {
      if (!/^#[0-9a-f]{6}$/i.test(item.hex || "") || !item.name) continue;
      const other = lab(item.hex);
      const distance = Math.hypot(target[0] - other[0], target[1] - other[1], target[2] - other[2]);
      if (distance < bestDistance) { best = item.name; bestDistance = distance; }
    }
    nameCache.set(hex, best);
    return best;
  }

  function harmony() {
    const all = flowerRoles.map(color => hsl(color.hex));
    const chroma = all.filter(c => c.s >= 18 && c.l > 10 && c.l < 94);
    const neutrals = all.length - chroma.length;
    const hues = [];
    chroma.forEach(c => { if (!hues.some(h => hueGap(h, c.h) < 25)) hues.push(c.h); });
    let type;
    if (hues.length === 0) type = "Trung tính";
    else if (hues.length === 1) type = "Đơn sắc";
    else {
      let maxGap = 0;
      for (const a of hues) for (const b of hues) maxGap = Math.max(maxGap, hueGap(a, b));
      const sorted = [...hues].sort((a, b) => a - b);
      const triad = hues.length === 3 && sorted.every((h, i) => Math.abs(hueGap(h, sorted[(i + 1) % 3]) - 120) <= 30);
      if (maxGap <= 75) type = "Tương đồng";
      else if (triad) type = "Bộ ba";
      else if (hues.length === 2 && maxGap >= 150) type = "Bổ túc";
      else if (maxGap >= 150 && hues.length <= 4) type = "Bổ túc mở rộng";
      else type = "Đa sắc";
    }
    const lights = all.map(c => c.l);
    const range = Math.max(...lights) - Math.min(...lights);
    const contrast = range < 25 ? "thấp, dịu mắt" : range < 50 ? "vừa" : "mạnh, nổi khối";
    return { type, contrast, neutrals };
  }

  function move(id, to) {
    if (isPreset()) return;
    const from = flowerRoles.findIndex(color => color.id === id);
    if (from < 0 || to < 0 || to >= flowerRoles.length || from === to) return;
    const [color] = flowerRoles.splice(from, 1);
    flowerRoles.splice(to, 0, color);
    renderRolesList();
  }

  function addColor(hex) {
    if (isPreset()) return alert("Lưu thành bộ mới để thay đổi số màu của công thức gốc.");
    const value = hex || (typeof kfAdobeNormalizeHex === "function" && kfAdobeNormalizeHex(kfAdobeBaseInput?.value)) || "#FFFFFF";
    const color = newColor(value);
    flowerRoles.push(color);
    selectRole(color.id);
  }

  // Gợi ý vai trò, vị trí và tỷ lệ theo cách phân bổ quen dùng trong nghề hoa:
  // màu nhạt và trung tính làm nền/giấy gói, màu đậm và sâu làm điểm nhấn,
  // xanh lá làm lá, màu rõ sắc nhất ở độ sáng vừa làm chủ đạo,
  // màu gần sắc chủ đạo làm thứ cấp, màu trung tính hoặc màu nằm giữa làm liên kết.
  const WEIGHTS = { "Chủ đạo": 35, "Thứ cấp": 20, "Nền": 18, "Hỗ trợ": 10, "Liên kết": 8, "Chuyển tiếp": 8, "Cân bằng": 7, "Điểm nhấn": 7, "Điểm nhấn phụ": 4 };
  const PLACE_ROLE = {
    "Hoa chính": "Chủ đạo", "Hoa phụ": "Thứ cấp", "Hoa chèn": "Liên kết", "Hoa tạo đường nét": "Chuyển tiếp",
    "Lá chính": "Hỗ trợ", "Lá phụ": "Hỗ trợ", "Lá trang trí": "Hỗ trợ", "Cành khô": "Hỗ trợ", "Quả": "Điểm nhấn phụ",
    "Giấy gói ngoài": "Nền", "Giấy gói trong": "Chuyển tiếp", "Vải gói": "Nền", "Nơ": "Điểm nhấn", "Ruy băng": "Điểm nhấn phụ",
    "Dây trang trí": "Điểm nhấn phụ", "Bình": "Nền", "Giỏ": "Nền", "Hộp": "Nền", "Chậu": "Nền", "Đế cắm": "Nền",
  };
  function describe(color) {
    const [L, a, b] = lab(color.hex);
    return { color, L, C: Math.hypot(a, b), h: hsl(color.hex).h, lab: [L, a, b] };
  }
  function suggest(silent, keepPlaces) {
    const items = flowerRoles.map(describe);
    const hadPlace = new Set(keepPlaces ? flowerRoles.filter(c => c.placements?.length).map(c => c.id) : []);
    const left = new Set(items);
    const take = (item, role, place) => {
      if (!item) return null;
      item.color.roles = [role];
      if (!(keepPlaces && item.color.placements?.length)) item.color.placements = place ? [place] : [];
      left.delete(item);
      return item;
    };
    const pick = (filter, score) => [...left].filter(filter).sort((x, y) => score(y) - score(x))[0];
    const isNeutral = it => it.C < 14;
    const isGreen = it => !isNeutral(it) && it.h >= 70 && it.h <= 170 && it.L >= 25 && it.L <= 78;
    const n = items.length;

    // Nền / giấy gói ngoài: màu sáng nhất, ít sắc.
    if (n >= 3) take(pick(it => it.L >= 78 && it.C <= 32, it => it.L - it.C), "Nền", "Giấy gói ngoài")
      || (n >= 4 && take(pick(it => it.L >= 68, it => it.L - it.C / 2), "Nền", "Giấy gói ngoài"));
    // Điểm nhấn: màu đậm, sâu nhất.
    if (n >= 2) {
      const deep = pick(it => it.L < 52, it => -it.L + it.C / 3);
      if (deep) take(deep, "Điểm nhấn", isNeutral(deep) ? "Nơ" : "Hoa chèn");
    }
    // Lá: các màu xanh lá có độ sáng vừa.
    let leaves = 0;
    for (const it of [...left].filter(isGreen).sort((x, y) => y.C - x.C)) {
      if (left.size <= 1 && leaves) break;
      take(it, "Hỗ trợ", leaves++ ? "Lá phụ" : "Lá chính");
    }
    // Chủ đạo: màu rõ sắc nhất ở độ sáng vừa.
    const dominant = take(pick(it => !isNeutral(it), it => it.C * (1 - Math.abs(it.L - 65) / 80)) || pick(() => true, it => -Math.abs(it.L - 60)), "Chủ đạo", "Hoa chính");
    // Thứ cấp: màu có sắc gần chủ đạo nhất.
    const secondary = dominant && take(pick(it => !isNeutral(it), it => -hueGap(it.h, dominant.h) + it.C / 4), "Thứ cấp", "Hoa phụ");
    // Liên kết: ưu tiên trung tính, nếu không có thì màu nằm giữa chủ đạo và thứ cấp.
    if (dominant && left.size) {
      const mid = secondary ? dominant.lab.map((v, i) => (v + secondary.lab[i]) / 2) : dominant.lab;
      const near = it => -Math.hypot(...it.lab.map((v, i) => v - mid[i]));
      const link = pick(isNeutral, near) || pick(() => true, near);
      if (link) take(link, "Liên kết", link.L >= 75 ? "Giấy gói trong" : "Hoa chèn");
    }
    // Phần còn lại.
    for (const it of [...left]) {
      if (it.L >= 72 && it.C < 35) take(it, "Chuyển tiếp", "Giấy gói trong");
      else if (it.L < 45) take(it, "Điểm nhấn phụ", "Ruy băng");
      else take(it, "Cân bằng", "Hoa chèn");
    }
    // Bộ đã có sẵn vị trí (bộ gốc P..): vai trò theo vị trí.
    flowerRoles.forEach(c => {
      if (!hadPlace.has(c.id)) return;
      const role = PLACE_ROLE[c.placements?.[0]];
      if (role) c.roles = [role];
    });
    // Tỷ lệ: chia theo trọng số vai trò, làm tròn để tổng đúng 100%.
    const weights = flowerRoles.map(c => WEIGHTS[c.roles[0]] || 8);
    const sum = weights.reduce((a, b) => a + b, 0);
    const raw = weights.map(w => 100 * w / sum);
    const floor = raw.map(Math.floor);
    let rest = 100 - floor.reduce((a, b) => a + b, 0);
    raw.map((v, i) => [v - floor[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (rest > 0) { floor[i]++; rest--; } });
    flowerRoles.forEach((c, i) => { c.percent = floor[i]; });
    if (!silent) {
      renderRolesList();
      activeRoleNotice.textContent = "Đã gợi ý vai trò và tỷ lệ";
    }
  }
  let lastSignature = "";
  function autoSuggest() {
    const signature = flowerRoles.map(c => c.id).join("|");
    if (signature === lastSignature) return;
    lastSignature = signature;
    const empty = flowerRoles.every(c => !c.roles?.length && (c.percent == null || c.percent === ""));
    if (empty && flowerRoles.length > 1) suggest(true, true);
  }

  function fromWheel() {
    const colors = (typeof kfAdobeHarmonyCurrent !== "undefined" ? kfAdobeHarmonyCurrent : []).map(c => c.hex).filter(Boolean);
    if (!colors.length) return;
    colors.forEach((hex, i) => {
      if (flowerRoles[i]) flowerRoles[i].hex = validHex(hex);
      else if (!isPreset()) flowerRoles.push(newColor(hex));
    });
    renderRolesList();
    activeRoleNotice.textContent = "Đã lấy " + colors.length + " màu từ vòng màu";
  }

  function newPalette() {
    if (typeof cancelPaletteEdit === "function") cancelPaletteEdit(false);
    loadedAgeId = null;
    flowerRoles.splice(0, flowerRoles.length, newColor("#FFFFFF"));
    selectRole(flowerRoles[0].id);
  }

  function placeSelect(color, label) {
    const select = el("select", "kfd-select");
    select.setAttribute("aria-label", label);
    select.append(new Option("Vị trí", ""));
    for (const [group, values] of PLACES) {
      const optgroup = document.createElement("optgroup");
      optgroup.label = group;
      values.forEach(value => optgroup.append(new Option(value, value)));
      select.append(optgroup);
    }
    select.value = color.placements?.[0] || "";
    select.onchange = () => {
      color.placements = select.value ? [select.value, ...(color.placements || []).slice(1).filter(v => v !== select.value)] : [];
    };
    return select;
  }

  function roleSelect(color, label) {
    const select = el("select", "kfd-select");
    select.setAttribute("aria-label", label);
    select.append(new Option("Vai trò", ""));
    ROLES.forEach(value => select.append(new Option(value, value)));
    select.value = color.roles?.[0] || "";
    select.onchange = () => {
      color.roles = select.value ? [select.value, ...(color.roles || []).slice(1).filter(v => v !== select.value)] : [];
      renderSummary();
    };
    return select;
  }

  function renderSummary() {
    const strip = document.getElementById("kfdStrip");
    const info = document.getElementById("kfdInfo");
    if (!strip || !info) return;
    const total = flowerRoles.reduce((sum, c) => sum + (Number(c.percent) || 0), 0);
    strip.replaceChildren();
    flowerRoles.forEach(color => {
      const part = el("div");
      part.style.background = color.hex;
      part.style.flexGrow = String(total > 0 ? (Number(color.percent) || 0) : 1);
      part.title = color.hex + (color.percent ? " · " + color.percent + "%" : "");
      strip.append(part);
    });
    const h = harmony();
    info.replaceChildren();
    const totalTag = el("span", "kfd-total" + (total === 100 ? " ok" : total ? " warn" : ""), total ? "Tổng " + total + "%" : "Chưa chia %");
    const text = el("span", "kfd-harmony");
    text.append(el("b", "", h.type), " · Tương phản sáng " + h.contrast + (h.neutrals ? " · " + h.neutrals + " màu trung tính" : ""));
    info.append(totalTag, text);
  }

  function renderList() {
    const box = document.getElementById("rolesGroup");
    if (!box) return;
    const brand = document.getElementById("kfBrand");
    if (brand && flowerRoles.length) for (let i = 0; i < 5; i++) brand.style.setProperty("--petal-" + (i + 1), validHex(flowerRoles[i % flowerRoles.length].hex));
    autoSuggest();
    const preset = isPreset();
    box.classList.add("kfd");
    box.replaceChildren();

    const tools = el("div", "kfd-tools");
    const add = button("+ Thêm màu", "kfd-btn primary", () => addColor());
    add.disabled = preset;
    tools.append(add,
      button("Từ vòng màu", "kfd-btn", fromWheel, "Lấy các màu đang phối trên vòng màu"),
      button("Gợi ý phân bổ", "kfd-btn", () => suggest(false), "Gợi ý vai trò, vị trí và tỷ lệ theo màu"),
      button("↺", "kfd-btn icon", newPalette, "Bắt đầu bộ màu mới"));
    const strip = el("div", "kfd-strip");
    strip.id = "kfdStrip";
    const info = el("div", "kfd-info");
    info.id = "kfdInfo";
    box.append(tools, strip, info);

    const list = el("div", "kfd-list");
    flowerRoles.forEach((color, i) => {
      const n = i + 1;
      const row = el("div", "kfd-row" + (color.id === selectedRoleId ? " active" : ""));
      const handle = button("⋮⋮", "kfd-handle", null, "Kéo để đổi thứ tự màu " + n);
      handle.disabled = preset;
      handle.draggable = !preset;
      handle.ondragstart = event => { dragId = color.id; event.dataTransfer.setData("text/plain", color.id); };
      handle.ondragend = () => { dragId = null; };
      handle.onkeydown = event => {
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          event.preventDefault();
          move(color.id, i + (event.key === "ArrowUp" ? -1 : 1));
          document.querySelectorAll("#rolesGroup .kfd-handle")[Math.max(0, Math.min(flowerRoles.length - 1, i + (event.key === "ArrowUp" ? -1 : 1)))]?.focus();
        }
      };
      row.ondragover = event => { if (dragId) event.preventDefault(); };
      row.ondrop = event => { if (dragId) { event.preventDefault(); move(dragId, i); dragId = null; } };

      const pick = button("", "kfd-pick", () => selectRole(color.id));
      pick.setAttribute("aria-pressed", String(color.id === selectedRoleId));
      pick.setAttribute("aria-label", "Chọn màu " + n + " " + color.hex);
      const sw = el("span", "kfd-swatch");
      sw.style.background = color.hex;
      const label = el("span", "kfd-label");
      label.append(el("b", "", "Màu " + n), el("small", "", colorName(color.hex) || color.hex));
      pick.append(sw, label);

      const percentWrap = el("label", "kfd-percent");
      const percent = el("input");
      percent.type = "number";
      percent.inputMode = "numeric";
      percent.min = 0; percent.max = 100; percent.step = 1;
      percent.value = color.percent ?? "";
      percent.placeholder = "0";
      percent.setAttribute("aria-label", "Tỷ lệ màu " + n + " (%)");
      percent.oninput = () => {
        color.percent = percent.value === "" ? null : Math.max(0, Math.min(100, Math.round(Number(percent.value) || 0)));
        renderSummary();
      };
      percentWrap.append(percent, el("span", "", "%"));

      const remove = button("×", "kfd-remove", () => {
        flowerRoles.splice(i, 1);
        selectRole(flowerRoles[Math.min(i, flowerRoles.length - 1)].id);
      }, "Xóa màu " + n);
      remove.disabled = preset || flowerRoles.length === 1;

      row.append(handle, pick, roleSelect(color, "Vai trò màu " + n), placeSelect(color, "Vị trí màu " + n), percentWrap, remove);
      list.append(row);
    });
    box.append(list);
    renderSummary();
  }

  // ---------- Lưu vào bộ phối theo lứa tuổi ----------
  function cloneOptions(sourceId, select, firstLabel) {
    const source = document.getElementById(sourceId);
    if (source) for (const option of source.options) select.append(option.cloneNode(true));
    if (select.options[0]) select.options[0].textContent = firstLabel;
  }

  function nextAgeId(rows) {
    const max = rows.reduce((m, row) => {
      const n = Number(String(row.id || "").replace(/^KC/i, ""));
      return Number.isFinite(n) ? Math.max(m, n) : m;
    }, 0);
    const next = Math.max(max, Number(readJSON(SEQ_KEY, 0)) || 0) + 1;
    writeJSON(SEQ_KEY, next);
    return "KC" + String(next).padStart(2, "0");
  }

  function packColors() {
    return flowerRoles.map(color => {
      const hex = validHex(color.hex);
      return { name: colorName(hex) || hex, hex, input: hex };
    });
  }

  function packFlex() {
    return flowerRoles.map(color => ({
      id: color.id, hex: validHex(color.hex), roles: [...(color.roles || [])], placements: [...(color.placements || [])],
      custom: String(color.custom || ""), percent: color.percent ?? null, weight: String(color.weight || ""),
    }));
  }

  function showSaved(id) {
    const tabButton = [...document.querySelectorAll(".tab-button")].find(b => b.textContent.includes("Phối Theo Lứa Tuổi"));
    const tab = document.getElementById("tab-age-palette");
    if (tab && tab.style.display === "none") tabButton?.click();
    const find = () => [...document.querySelectorAll("#ageCustomPalettesContainer .age-custom-card")]
      .find(card => card.querySelector(".palette-title")?.textContent.startsWith(id + " "));
    if (typeof renderAgeCustomPalettes === "function") renderAgeCustomPalettes();
    if (!find()) {
      for (const filterId of ["filterTargetUser", "filterOccasion", "filterToneGroup", "filterSaleability", "searchAgeFormula"]) {
        const field = document.getElementById(filterId);
        if (field) field.value = "";
      }
      if (typeof renderAgeFormulas === "function") renderAgeFormulas();
      if (typeof renderAgeCustomPalettes === "function") renderAgeCustomPalettes();
    }
    const card = find();
    const library = card?.closest("details");
    if (library) library.open = true;
    if (card) {
      card.classList.add("kfd-flash");
      setTimeout(() => card.classList.remove("kfd-flash"), 2400);
      card.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function save(asNew) {
    const name = document.getElementById("kfdName");
    const target = document.getElementById("kfdTarget");
    const occasion = document.getElementById("kfdOccasion");
    const rows = Array.isArray(readJSON(AGE_KEY, [])) ? readJSON(AGE_KEY, []) : [];
    const now = new Date().toISOString();
    const fields = {
      name: name.value.trim(), colors: packColors(), flexColors: packFlex(),
      target: target.value, occasion: occasion.value,
    };
    let id;
    const index = !asNew && loadedAgeId ? rows.findIndex(row => row.id === loadedAgeId) : -1;
    if (index >= 0) {
      id = loadedAgeId;
      rows[index] = { ...rows[index], ...fields, name: fields.name || rows[index].name, updated_at: now };
    } else {
      id = nextAgeId(rows);
      rows.push({ id, ...fields, name: fields.name || "Bộ " + fields.colors.length + " màu", created_at: now });
    }
    if (typeof setAgeCustomPalettes === "function") setAgeCustomPalettes(rows);
    else writeJSON(AGE_KEY, rows);
    loadedAgeId = id;
    renderSavePanel();
    const status = document.getElementById("kfdSaveStatus");
    if (status) status.textContent = (index >= 0 ? "Đã cập nhật " : "Đã lưu ") + id + " vào Bộ phối theo lứa tuổi";
    activeRoleNotice.textContent = (index >= 0 ? "Đã cập nhật: " : "Đã lưu: ") + id;
    showSaved(id);
  }

  function renderSavePanel() {
    const panel = document.querySelector("#rolesGroup ~ .palette-save-panel") || document.querySelector(".palette-save-panel");
    if (!panel) return;
    let host = panel.querySelector(".kfd-save");
    const editStatus = document.getElementById("paletteEditStatus");
    if (!host) {
      host = el("form", "kfd-save");
      panel.replaceChildren(host);
      if (editStatus) panel.append(editStatus);
      host.onsubmit = event => { event.preventDefault(); save(false); };
    }
    const current = loadedAgeId ? readJSON(AGE_KEY, []).find?.(row => row.id === loadedAgeId) : null;
    if (!current) loadedAgeId = null;
    const keep = id => document.getElementById(id)?.value;
    const previous = { name: keep("kfdName"), target: keep("kfdTarget"), occasion: keep("kfdOccasion") };
    host.replaceChildren();
    host.append(el("div", "kfd-save-title", current ? "Đang sửa " + current.id + " · " + current.name : "Lưu vào bộ phối theo lứa tuổi"));

    const grid = el("div", "kfd-save-grid");
    const nameLabel = el("label", "kfd-field wide", "Tên bộ màu");
    const name = el("input");
    name.id = "kfdName";
    name.maxLength = 80;
    name.placeholder = "Ví dụ: Pastel kem bơ cho mẹ";
    name.value = current ? current.name : previous.name || "";
    nameLabel.append(name);
    const targetLabel = el("label", "kfd-field", "Đối tượng");
    const target = el("select");
    target.id = "kfdTarget";
    cloneOptions("filterTargetUser", target, "Chưa phân loại");
    target.value = current ? current.target || "" : previous.target || "";
    targetLabel.append(target);
    const occasionLabel = el("label", "kfd-field", "Dịp");
    const occasion = el("select");
    occasion.id = "kfdOccasion";
    cloneOptions("filterOccasion", occasion, "Chưa phân loại");
    occasion.value = current ? current.occasion || "" : previous.occasion || "";
    occasionLabel.append(occasion);
    grid.append(nameLabel, targetLabel, occasionLabel);

    const actions = el("div", "kfd-save-actions");
    const submit = el("button", "kfd-btn success", current ? "Cập nhật " + current.id : "Lưu bộ màu");
    submit.type = "submit";
    actions.append(submit);
    if (current) actions.append(button("Lưu thành bộ mới", "kfd-btn", () => save(true)));
    actions.append(button("Xem bộ đã lưu", "kfd-btn ghost", () => {
      if (loadedAgeId) return showSaved(loadedAgeId);
      if (typeof openSavedPaletteArea === "function") openSavedPaletteArea();
    }));
    const status = el("div", "kfd-save-status");
    status.id = "kfdSaveStatus";
    status.setAttribute("aria-live", "polite");
    host.append(grid, actions, status);
  }

  function mount() {
    if (typeof flowerRoles === "undefined" || typeof renderRolesList !== "function") return;
    const box = document.getElementById("rolesGroup");
    if (!box || box.dataset.kfDesign) return;
    box.dataset.kfDesign = "1";
    const card = box.closest(".card");
    card?.classList.add("kfd-card");
    const title = box.previousElementSibling;
    if (title) title.textContent = "Thiết kế & phân bổ màu sắc";

    renderRolesList = renderList;

    // Đổi bộ màu từ nơi khác thì bỏ trạng thái "đang sửa KCxx".
    if (typeof cancelPaletteEdit === "function") {
      const cancel = cancelPaletteEdit;
      cancelPaletteEdit = function (...args) {
        loadedAgeId = null;
        const result = cancel.apply(this, args);
        renderSavePanel();
        return result;
      };
    }
    if (typeof applyAgeCustomPalette === "function") {
      const apply = applyAgeCustomPalette;
      applyAgeCustomPalette = function (id) {
        const item = (typeof getAgeCustomPalettes === "function" ? getAgeCustomPalettes() : []).find(row => row.id === id);
        apply.call(this, id);
        if (!item) return;
        if (Array.isArray(item.flexColors) && item.flexColors.length === flowerRoles.length) {
          item.flexColors.forEach((saved, i) => {
            const color = flowerRoles[i];
            color.roles = Array.isArray(saved.roles) ? [...saved.roles] : [];
            color.placements = Array.isArray(saved.placements) ? [...saved.placements] : [];
            color.percent = saved.percent ?? null;
            color.custom = String(saved.custom || "");
            color.weight = String(saved.weight || "");
          });
        }
        loadedAgeId = id;
        renderRolesList();
        renderSavePanel();
        const status = document.getElementById("kfdSaveStatus");
        if (status) status.textContent = "";
        document.getElementById("rolesGroup")?.scrollIntoView({ behavior: "smooth", block: "start" });
      };
    }
    renderRolesList();
    renderSavePanel();
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(mount, 0), { once: true });
}

export const colorDesignScript = `<style>
.kfd-card .card-title{font-size:16px;letter-spacing:.02em}
#rolesGroup.kfd{display:block;container-type:inline-size;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-size:14px;color:#1f2937}
#rolesGroup .kfd-tools{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 36px;gap:6px;margin-bottom:10px}
#rolesGroup .kfd-tools .kfd-btn{padding:8px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#rolesGroup .kfd-btn.icon{font-size:16px;padding:6px 0}
.kfd-btn{appearance:none;border:1px solid #d8dee8;background:#fff;color:#1f2937;border-radius:8px;padding:7px 12px;font-family:inherit;font-size:13px;font-weight:600;line-height:1.2;cursor:pointer;transition:background .15s,border-color .15s}
.kfd-btn:hover:not(:disabled){background:#f4f6fa;border-color:#c3cbd8}
.kfd-btn:disabled{opacity:.45;cursor:not-allowed}
.kfd-btn.primary{background:#1f2937;border-color:#1f2937;color:#fff}
.kfd-btn.primary:hover:not(:disabled){background:#374151}
.kfd-btn.success{background:#0f766e;border-color:#0f766e;color:#fff}
.kfd-btn.success:hover:not(:disabled){background:#115e59}
.kfd-btn.ghost{border-color:transparent;background:transparent;color:#4b5563}
#rolesGroup .kfd-strip{display:flex;height:34px;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb}
#rolesGroup .kfd-strip>div{flex-basis:0;min-width:3px;transition:flex-grow .2s}
#rolesGroup .kfd-info{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:8px 0 12px;font-size:13px;color:#4b5563}
#rolesGroup .kfd-info b{color:#1f2937}
#rolesGroup .kfd-total{padding:2px 8px;border-radius:999px;background:#f3f4f6;font-weight:600;color:#4b5563}
#rolesGroup .kfd-total.ok{background:#e6f4f1;color:#0f766e}
#rolesGroup .kfd-total.warn{background:#fdf3e1;color:#9a5b00}
#rolesGroup .kfd-list{display:grid;gap:6px}
#rolesGroup .kfd-row{display:grid;grid-template-columns:20px minmax(118px,1.2fr) minmax(0,1fr) minmax(0,1fr) 66px 28px;align-items:center;gap:6px;padding:6px 8px 6px 4px;border:1px solid #e5e7eb;border-radius:10px;background:#fff}
#rolesGroup .kfd-row.active{border-color:#1f2937;box-shadow:0 0 0 1px #1f2937 inset}
#rolesGroup .kfd-handle{border:0;background:none;color:#9ca3af;cursor:grab;font-family:inherit;font-size:12px;font-weight:700;line-height:1;letter-spacing:-2px;padding:6px 0;width:20px}
#rolesGroup .kfd-handle:disabled{visibility:hidden}
#rolesGroup .kfd-pick{display:flex;align-items:center;gap:8px;min-width:0;border:0;background:none;padding:0;text-align:left;cursor:pointer;font:inherit;color:inherit}
#rolesGroup .kfd-swatch{flex:0 0 30px;height:30px;border-radius:7px;border:1px solid rgba(0,0,0,.12)}
#rolesGroup .kfd-label{display:grid;min-width:0;line-height:1.25}
#rolesGroup .kfd-label b{font-size:13px}
#rolesGroup .kfd-label small{font-size:12px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#rolesGroup .kfd-select{width:100%;min-width:0;height:32px;padding:0 6px;border:1px solid #d8dee8;border-radius:7px;background:#fff;font-family:inherit;font-size:13px;color:#1f2937}
#rolesGroup .kfd-percent{display:flex;align-items:center;height:32px;border:1px solid #d8dee8;border-radius:7px;padding-right:6px;background:#fff}
#rolesGroup .kfd-percent input{width:100%;min-width:0;border:0;background:none;padding:0 2px 0 6px;font-family:inherit;font-size:13px;text-align:right;-moz-appearance:textfield}
#rolesGroup .kfd-percent input::-webkit-inner-spin-button{display:none}
#rolesGroup .kfd-percent span{font-size:12px;color:#6b7280}
#rolesGroup .kfd-remove{width:28px;height:28px;border:0;border-radius:7px;background:none;color:#9ca3af;font-size:18px;line-height:1;cursor:pointer}
#rolesGroup .kfd-remove:hover:not(:disabled){background:#fdecec;color:#b42318}
#rolesGroup .kfd-remove:disabled{visibility:hidden}
.kfd-card .palette-save-panel{margin-top:14px;padding:12px;border:1px solid #e5e7eb;border-radius:10px;background:#fafafa}
.kfd-save-title{font-size:15.5px;font-weight:700;color:#1f2937;margin-bottom:8px}
.kfd-save-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.kfd-field{display:grid;gap:4px;font-size:12px;font-weight:600;color:#4b5563;min-width:0}
.kfd-field.wide{grid-column:1/-1}
.kfd-field input,.kfd-field select{width:100%;min-width:0;height:34px;padding:0 8px;border:1px solid #d8dee8;border-radius:7px;background:#fff;font-family:inherit;font-size:14px;font-weight:400;color:#1f2937}
.kfd-save-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.kfd-save-status{font-size:13px;color:#0f766e;margin-top:6px;min-height:1px}
.kfd-save-status:empty{display:none}
.age-custom-card.kfd-flash{animation:kfdFlash 2.4s ease}
@keyframes kfdFlash{0%,60%{box-shadow:0 0 0 3px #0f766e}100%{box-shadow:none}}
@container (max-width:520px){
 #rolesGroup .kfd-row{grid-template-columns:20px repeat(2,minmax(0,1fr)) 28px;padding:8px 6px 8px 2px}
 #rolesGroup .kfd-row .kfd-pick{grid-column:2}
 #rolesGroup .kfd-row .kfd-percent{grid-column:3;justify-self:end;width:66px}
 #rolesGroup .kfd-row .kfd-select{grid-row:2}
 #rolesGroup .kfd-row .kfd-select:nth-of-type(1){grid-column:2/3}
 #rolesGroup .kfd-row .kfd-select:nth-of-type(2){grid-column:3/5}
}
@media (max-width:560px){.kfd-save-grid{grid-template-columns:1fr}}
</style><script>(${installColorDesign.toString()})();</script>`;
