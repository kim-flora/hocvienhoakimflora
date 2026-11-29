function formatColorCurriculum() {
  document.addEventListener("DOMContentLoaded", () => {
    for (const link of document.querySelectorAll("a[href]")) {
      const href = link.getAttribute("href");
      if (!/^https?:/i.test(href)) continue;
      let url;
      try { url = new URL(href); } catch { continue; }
      if (url.hostname === "learn.chatgpt.com" && url.pathname.startsWith("/docs/")) {
        link.replaceWith(...link.childNodes);
      } else if (url.searchParams.get("utm_source") === "chatgpt.com") {
        url.searchParams.delete("utm_source");
        link.href = url.href;
      }
    }

    const list = document.getElementById("colorKnowledgeList");
    if (!list) return;

    const tens = ["", "X", "XX", "XXX", "XL", "L", "LX", "LXX", "LXXX", "XC"];
    const ones = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];

    function formatHeadingNumbers() {
      for (const heading of list.querySelectorAll(":scope > h2.kf-curriculum-part")) {
        const text = heading.firstChild;
        if (heading.isContentEditable || text?.nodeType !== Node.TEXT_NODE) continue;

        const prefix = text.data.match(/^\s*(\d)(\d)\.\s+/u);
        if (!prefix || prefix[1] + prefix[2] === "00") continue;

        const roman = tens[Number(prefix[1])] + ones[Number(prefix[2])];
        text.replaceData(0, prefix[0].length, roman + ". ");
      }
    }

    formatHeadingNumbers();
    for (const heading of list.querySelectorAll(":scope > h2.kf-curriculum-part")) {
      const introduction = heading.nextElementSibling;
      const match = heading.textContent.match(/^([IVXLCDM]+)\.\s+(.+)$/u);
      if (!match || !introduction?.matches("div.knowledge-content")) continue;

      const [, numeral, originalTitle] = match;
      const key = "kf_color_curriculum_group_v1:" + numeral;
      let revision;
      try {
        revision = JSON.parse(localStorage.getItem(key));
      } catch {}
      const title = document.createElement("span");
      title.textContent = numeral + ". " + (revision?.title || originalTitle);
      heading.replaceChildren(title);
      if (typeof revision?.intro === "string") introduction.innerHTML = revision.intro;
      if (window.__kfReadOnly !== false) continue;

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "kf-color-group-edit";
      edit.textContent = "Chỉnh sửa";
      edit.setAttribute("aria-label", "Chỉnh sửa mục " + numeral);
      heading.append(edit);

      const form = document.createElement("form");
      form.className = "kf-color-group-form";
      form.hidden = true;
      const label = document.createElement("label");
      label.textContent = "Tiêu đề mục " + numeral;
      const input = document.createElement("input");
      input.required = true;
      input.maxLength = 200;
      label.append(input);
      const save = document.createElement("button");
      save.type = "submit";
      save.textContent = "Lưu thay đổi";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = "Hủy";
      form.append(label, save, cancel);
      heading.after(form);

      let originalIntro;
      function close() {
        introduction.removeAttribute("contenteditable");
        form.hidden = true;
        edit.hidden = false;
        edit.focus();
      }
      edit.onclick = () => {
        originalIntro = introduction.innerHTML;
        input.value = title.textContent.slice(numeral.length + 2);
        form.hidden = false;
        edit.hidden = true;
        introduction.contentEditable = "true";
        input.focus();
        input.select();
      };
      cancel.onclick = () => {
        introduction.innerHTML = originalIntro;
        close();
      };
      form.onsubmit = event => {
        event.preventDefault();
        const value = input.value.trim();
        if (!value) { input.focus(); return; }
        localStorage.setItem(key, JSON.stringify({ title: value, intro: introduction.innerHTML }));
        title.textContent = numeral + ". " + value;
        close();
      };
    }

    new MutationObserver(formatHeadingNumbers).observe(list, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }, { once: true });
}

export const colorCurriculumScript = `<style>
#colorKnowledgeList .kf-color-group-edit,
#colorKnowledgeList .kf-color-group-form button {
  margin: .25rem .4rem; padding: .35rem .65rem; border: 1px solid #cfdaeb;
  border-radius: .5rem; background: #f8fafc; color: #17243c; font-size: .8rem; cursor: pointer;
}
#colorKnowledgeList .kf-color-group-form:not([hidden]) {
  display: flex; flex-wrap: wrap; align-items: end; gap: .4rem; padding: .625rem;
}
#colorKnowledgeList .kf-color-group-form label { display: grid; gap: .25rem; flex: 1 1 18rem; }
#colorKnowledgeList .kf-color-group-form input { width: 100%; padding: .4rem; font: inherit; }
#colorKnowledgeList > .knowledge-content[contenteditable="true"] { outline: 2px solid #4f46e5; }
</style><script>(${formatColorCurriculum.toString()})();</script>`;

function installPaletteToneFilter() {
  const groups = ["Cam", "Đỏ", "Đen", "Hồng", "Nâu", "Tím", "Trắng", "Xanh dương", "Xanh lá", "Vàng"];
  const blueNames = ["xanh dương", "xanh lam", "xanh baby", "xanh da trời", "xanh trời", "xanh biển", "xanh navy"];
  const greenNames = ["xanh lá", "xanh lục", "xanh bơ", "xanh xô thơm", "xanh rêu", "xanh olive", "xanh ô liu"];

  function normalize(value) {
    return String(value ?? "").normalize("NFC").trim().toLocaleLowerCase("vi")
      .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }
  function startsWithName(name, word) {
    return name === word || name.startsWith(word + " ");
  }
  window.kfMatchesPaletteTone = (value, group) => {
    const name = normalize(value);
    const selected = normalize(group);
    if (!selected) return true;
    if (selected === "xanh dương") return blueNames.some(word => startsWithName(name, word));
    if (selected === "xanh lá") return greenNames.some(word => startsWithName(name, word));
    return startsWithName(name, selected);
  };

  document.addEventListener("DOMContentLoaded", () => {
    const select = document.getElementById("filterToneGroup");
    if (!select) return;
    const previous = select.value;
    select.replaceChildren(new Option("Tất cả nhóm tông", ""), ...groups.map(group => new Option(group, group)));
    select.value = groups.includes(previous) ? previous : "";
  }, {once: true});
}

export function applyPaletteToneFilter(html) {
  const preset = /if\s*\(\s*fTone\s*&&\s*item\.tone\s*!==\s*fTone\s*\)\s*return false;/;
  if (!preset.test(html)) return html;
  const custom = /getAgeCustomPalettes\(\)\.filter\(item => kfAgeTargetMatches\(item,/;
  return html.replace(preset, "if (fTone && !window.kfMatchesPaletteTone(item.tone, fTone)) return false;")
    .replace(custom, "getAgeCustomPalettes().filter(item => (!document.getElementById('filterToneGroup').value || item.colors.some(color => window.kfMatchesPaletteTone(color.name, document.getElementById('filterToneGroup').value))) && kfAgeTargetMatches(item,")
    .replace(/if\s*\(\s*fTone\s*\|\|\s*fSale\s*\)\s*return false;/,
      "if (fSale || (fTone && !item.colors.some(color => window.kfMatchesPaletteTone(color.name, fTone)))) return false;");
}

export const paletteToneFilterScript = '<script>(' + installPaletteToneFilter.toString() + ')();</script>';

function mergeSavedPaletteLibrary() {
  function mount() {
    const tab = document.getElementById("tab-age-palette");
    const savedArea = document.getElementById("savedPalettesArea");
    const savedList = document.getElementById("savedPalettesContainer");
    const customList = document.getElementById("ageCustomPalettesContainer");
    const summary = [...(tab?.querySelectorAll("details > summary") ?? [])]
      .find(node => /^Bộ phối mới theo tone\s*·\s*\d+\s+bộ$/u.test(node.textContent.trim()));
    const library = summary?.parentElement;
    if (!savedArea || !savedList || !library || savedArea === library) return;

    const originalCount = Number(summary.textContent.match(/·\s*(\d+)/u)[1]);
    const count = document.createElement("span");
    count.setAttribute("aria-live", "polite");
    summary.replaceChildren("Bộ phối mới theo tone · ", count);

    // Move the live lists so existing edit, load and delete actions keep working.
    summary.after(savedList);
    if (customList) savedList.after(customList);
    savedArea.remove();
    library.id = "savedPalettesArea";

    function updateCount() {
      const savedCount = typeof getSavedPalettes === "function" ? getSavedPalettes().length : savedList.children.length;
      const customCount = typeof getAgeCustomPalettes === "function" ? getAgeCustomPalettes().length : (customList?.children.length ?? 0);
      const next = (originalCount + savedCount + customCount) + " bộ";
      if (count.textContent !== next) count.textContent = next;
    }
    const observer = new MutationObserver(updateCount);
    observer.observe(savedList, {childList: true});
    if (customList) observer.observe(customList, {childList: true});
    // A newly saved custom palette can be excluded by the active filters.
    if (typeof setAgeCustomPalettes === "function") {
      const saveCustom = setAgeCustomPalettes;
      setAgeCustomPalettes = function (...args) {
        const result = saveCustom.apply(this, args);
        updateCount();
        return result;
      };
    }
    updateCount();

    const openLibrary = tab.closest(".layout")?.querySelector('button[onclick="openSavedPaletteArea()"]');
    if (openLibrary) openLibrary.textContent = "Xem bộ phối mới";
    // Some published versions only scroll the old panel without opening it.
    openLibrary?.addEventListener("click", () => { library.open = true; });
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(mount, 0), {once: true});
}

export const savedPaletteLibraryScript = '<script>(' + mergeSavedPaletteLibrary.toString() + ')();</script>';
