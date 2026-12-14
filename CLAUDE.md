# CLAUDE.md – Kim Flora Studio

Hướng dẫn cho Claude khi làm việc với repo này. Trả lời người dùng bằng **tiếng Việt**, dễ hiểu, xưng "mình" – "bạn".

## Cấu trúc hệ thống

- GitHub Pages phục vụ cổng: `index.html` (đăng nhập), `admin.html` (quản trị), `guest.html` (học viên), `view.html` (chuyển hướng cũ sang `guest.html`), `editor-font-size.js`, `portal.css`.
- **Nội dung bài học không nằm trong repo.** Nội dung nằm trên Supabase (dự án `kqoyujqlkanwpdedqljr`):
  - `public.kf_content`, khóa `published/main` → `content_value->>'html'`: toàn bộ HTML trang chính, gồm các trang bài học, CSS và JS.
  - `kf_modular.snapshot_entries(area, entry_key, entry_value)`: các chỉnh sửa người dùng làm trong trang quản trị. `area` là `local` hoặc `indexed`. **Bản `indexed` được ưu tiên khi hiển thị.** Khóa thường gặp:
    - `kimflora_knowledge_edit_v1:<pageId>:<số mục>`
    - `kimflora_knowledge_title_v1:…`
    - `kimflora_knowledge_extra_sections_v1:<pageId>`
    - `kimflora_unified_color_profiles_v1`
    - `kimflora_flower_leaf_library_v1`
  - Sau khi sửa `snapshot_entries`, phải cập nhật `kf_modular.snapshot_state.changed_at = now()`.
- Các trang bài học (id): `colorKnowledgePage`, `visualColorKnowledgePage`, `principlesKnowledgePage`, `flowerLibraryPage`, `careKnowledgePage`, `compositionKnowledgePage`, `fruitTrayKnowledgePage`, `deliveryKnowledgePage`, `displayKnowledgePage`, `mediaKnowledgePage`, `chatgptKnowledgePage`.
- Tab công cụ (`switchMainTab(...)`): age-palette, pantone, map (bản đồ màu, dữ liệu `colorMapData`), reading, roles, framework, principles, calculator, guide.
- Trang quản trị tự đồng bộ chỉnh sửa lên máy chủ qua RPC `kf_patch_snapshot`. Không phá cơ chế này.
- **Giảm egress (gói miễn phí 5 GB/tháng):** `guest.html` và `admin.html` đọc nội dung qua `kf-content-cache.js` (bộ nhớ đệm IndexedDB). Edge function `kf-guest-access` nhận `lite:true` + `have:<phiên bản>` và trả `{unchanged:true}` nếu không đổi; ảnh nhúng ≥2 KB được thay bằng `kfimg:<md5>` và tải riêng qua `images:[...]`. Phía máy chủ: `kf_service_read_lite`, `kf_service_read_images`, bảng `kf_modular.lite_cache`, `kf_modular.image_blobs` — tự dựng lại khi `published/main` hoặc snapshot đổi, không cần làm gì thêm. Không gỡ cơ chế này; khi chạy thử, hạn chế tải đi tải lại toàn bộ nội dung từ máy chủ.

## Quy trình sửa nội dung trang web

1. Đọc bản hiện tại từ Supabase (`published/main` và các `snapshot_entries` liên quan). Lưu md5 để đối chiếu.
2. Sửa trên bản sao cục bộ. Chạy thử bằng Playwright, nạp đúng dữ liệu snapshot (bản `indexed` đè lên trang), ở **2 khổ màn hình 1300px và 390px**. Kiểm tra: không lỗi JS, không tràn ngang, không cột hẹp, ảnh đúng tỷ lệ.
3. Khi đăng:
   - Kiểm tra md5 trên máy chủ chưa đổi. Nếu đã đổi, có người khác vừa sửa: tải bản mới về, ghép thay đổi, không ghi đè.
   - Tạo bản sao lưu `backup/import-main-<thời gian>-<mô tả>` (và sao lưu các snapshot liên quan) trước khi cập nhật.
   - Cập nhật xong thì bump `snapshot_state.changed_at`. Dọn bảng và hàm tạm nếu có tạo.
4. Không bao giờ làm mất nội dung người dùng tự soạn (các mục "Đã sửa", mục tự thêm, màu tự thêm).
5. Báo lại người dùng: đã làm gì, mã bản sao lưu, những điểm cần họ tự kiểm.

## Sửa bài: chỉ lưu trên Supabase, không lưu trên repo

- **Nội dung bài học chỉ sửa trên Supabase** (`published/main` hoặc `snapshot_entries`). Không tạo, không sửa file nội dung trong repo, kể cả file nháp, bản xuất HTML hay file `.js` chứa chữ bài học.
- Không thêm `import` hay đoạn chèn mới vào `guest.html` / `admin.html` để đưa nội dung vào trang. Bài "Đọc màu & chọn màu theo cảm giác" đã nằm trong `published/main` (khối `<script id="kf-reading-lesson-v1">`). File `color-reading.js` đã gỡ: không tạo lại.
- Repo chỉ giữ mã của cổng: trang đăng nhập/quản trị/học viên, bộ nhớ đệm, edge function, migration. `color-curriculum.js` và `color-design.js` là mã công cụ và định dạng: không đưa chữ bài học vào đó.
- Khối script hoặc style tự thêm vào `published/main` phải có `id` riêng dạng `kf-<tên>-v<số>`, đặt trước `</body>`. Khi sửa, thay đúng khối đó; kiểm md5 của khối cũ trước khi thay và của khối mới sau khi thay.
- Trước khi sửa một đoạn, kiểm xem đoạn đó có bản trong `snapshot_entries` không. Bản `indexed` được hiển thị, nên nếu có thì phải sửa cả bản `indexed` lẫn `local`. Chỉ đổi đúng phần cần đổi, giữ nguyên phần người dùng tự soạn, và sao lưu trước.
- Bản tải về, bản nháp, ảnh chụp thử để ở thư mục tạm **ngoài** repo. Xong việc, `git status` phải sạch nếu không có thay đổi mã cổng.

## Không để lại rác

- Bảng tạm (ví dụ `public.kf_tmp_*`) và hàm tạm phải `drop` ngay trong phiên làm việc. Cuối việc, chạy truy vấn kiểm tra `public` và `kf_modular` không còn bảng hay hàm tạm.
- Trong `kf_content` chỉ tạo khóa `backup/...`; không tạo khóa thử nghiệm. Mỗi lần đăng chỉ một bản sao lưu, tên `backup/import-main-<YYYYMMDD>-<mô tả>`, kèm `backup/snapshot-<YYYYMMDD>-<mô tả>` nếu có sửa snapshot. Không tự xóa bản sao lưu cũ.
- Không tạo `snapshot_entries` thử nghiệm, không bấm lưu thử trên trang quản trị thật. Muốn kiểm tra chức năng lưu thì chạy thử cục bộ (Playwright, dữ liệu giả).
- Không để lại trong nội dung trang các đoạn mã chết, CSS trùng, khối cũ đã thay thế hoặc chú thích kỹ thuật.
- Không tải lại toàn bộ `published/main` nhiều lần (giới hạn egress). Kiểm tra trên máy chủ bằng truy vấn SQL (md5, `position`, đếm chuỗi) thay vì tải cả trang.

## Thuật ngữ màu thống nhất

- **Hồ sơ màu có số CIELAB:** ghi **"Chroma (C\*ab)"**, không gọi số C\* là "độ bão hòa". Số HSL % ghi kèm trong ngoặc là Saturation của màn hình. Khi hai số lệch nhau, tin C\*ab và mẫu thật.
- **Bài lý thuyết màu:** phân biệt rõ Chroma (màu cách xám cùng độ sáng bao xa, Munsell Chroma / CIELAB C\*ab) và Saturation, tức **"độ bão hòa"** (mức rõ sắc so với độ sáng của chính màu, S% của HSL). Hai số không đổi qua lại được.
- **Hướng dẫn thực hành:** dùng cách nói dễ hiểu: làm màu rực hơn / dịu hơn / sáng hơn / tối hơn, tăng hoặc giảm độ rực. Gọi mức bằng các từ: rực, vừa, dịu, trầm. Không dùng "độ thuần" hay "độ thuần sắc".
- Các tỷ lệ như 60/30/10 chỉ là tỷ lệ tham khảo, không phải quy tắc. Ô màu HEX là màu đại diện trên màn hình, không phải màu vật liệu thật.

## Yêu cầu nội dung và trình bày (bắt buộc)

1. **Nội dung:** chuyên sâu, đúng thực tế nghề hoa và decor ở Việt Nam. Được viết lại hoặc bổ sung khi cần. Không bịa số liệu; số nào chưa chắc phải nói rõ để người dùng tự kiểm.
2. **Không có tài liệu tham khảo:** không trích nguồn, không ký hiệu [1]/[N1], không đường link nguồn.
3. **Không để dòng chỉ dẫn hay ghi chú hệ thống** trên giao diện, ví dụ "dữ liệu lưu trên trình duyệt…", "bảng này giữ nguyên…", banner mô tả kỹ thuật, ngày biên soạn.
4. **Chữ:** một phông (`-apple-system, Segoe UI, Roboto, Arial`). Thân bài 15px, bảng 14px. Tiêu đề theo bậc: 20 / 17 / 16 / 15.5px.
5. **Ảnh:** giữ đúng tỷ lệ gốc, vừa bố cục, không khoảng trống thừa. Nén ảnh: JPEG chất lượng khoảng 80 cho ảnh chụp, PNG giảm màu cho sơ đồ, cạnh dài tối đa 1400px.
6. **Bảng:** luôn có khung, đủ bề ngang, **không để cột hẹp**. Trên điện thoại xếp thành thẻ (dùng `data-label`) hoặc kéo ngang được.
7. **Lỗi thường gặp:** luôn trình bày dạng bảng **Dấu hiệu | Nguyên nhân | Xử lý**.
8. **Màu sắc:** dùng màu thực của hoa, lá, vật liệu (không màu kiểu AI). Không trùng mã màu hoặc màu gần trùng (ΔE < 4). Gợi ý phối đa dạng: đơn sắc, tương đồng, bổ túc, bộ ba, ánh kim.
9. **Bố cục:** linh động sắp xếp chữ, bảng, ảnh cho chuyên nghiệp. Gom mục lặp; bỏ khuôn mẫu lặp lại giữa các chương.
10. **Đồng bộ:** nội dung người dùng tự thêm sau này phải tự theo định dạng chung. Khối `kf-global-sync-style` và script `kf-global-paste-clean` trong trang chính lo việc này; không gỡ hai khối đó.

## Bảo mật

- Không ghi khóa bí mật, token, mã PIN hay email người dùng vào repo hoặc nội dung trang.
- Repo là công khai: không commit bản HTML nội dung bài học hay dữ liệu khách hàng.
- Chỉ commit hoặc push khi người dùng yêu cầu.
