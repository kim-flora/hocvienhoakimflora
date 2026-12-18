# AGENTS.md – Kim Flora Studio

Hướng dẫn cho ChatGPT / Codex (và mọi trợ lý AI khác) khi làm việc với repo này. Trả lời người dùng bằng **tiếng Việt**, dễ hiểu, xưng "mình" – "bạn".

**Đọc và làm theo toàn bộ `CLAUDE.md`.** File đó là quy tắc gốc (cấu trúc hệ thống, quy trình, trình bày, bảo mật). Nếu file này và `CLAUDE.md` khác nhau, làm theo `CLAUDE.md`. ChatGPT, Gemini và Claude dùng **chung một chỗ lưu**, nên phải làm cùng một cách để không ghi đè việc của nhau.

## 1. Nội dung lưu ở đâu (cùng chỗ với Claude và Gemini)

Dự án Supabase `kqoyujqlkanwpdedqljr`. Không lưu bài học ở nơi khác.

**Bài học không nằm trong repo này.** Repo chỉ có mã cổng. Nếu không có quyền truy cập Supabase dự án trên, không đoán và không sửa bài trong repo: báo người dùng, hoặc chỉ soạn nội dung để người dùng nhờ Claude/Gemini đăng.

| Loại nội dung | Lưu ở đâu |
|---|---|
| Trang chính: bài học, CSS, JS | `public.kf_content`, khóa `published/main`, trường `content_value->>'html'` |
| Khối script/style tự thêm | Trong `published/main`, có `id="kf-<tên>-v<số>"`, đặt trước `</body>` |
| Chỉnh sửa người dùng làm trên trang quản trị | `kf_modular.snapshot_entries` (`area` = `indexed` và `local`; **`indexed` được hiển thị**) |
| Bản sao lưu | `public.kf_content`, khóa `backup/import-main-<YYYYMMDD>-<mô tả>` và `backup/snapshot-<YYYYMMDD>-<mô tả>` |
| Mã cổng (đăng nhập, quản trị, học viên, bộ nhớ đệm, edge function, migration) | Repo GitHub này |

Khóa snapshot hay gặp: `kimflora_knowledge_edit_v1:<pageId>:<số mục>`, `kimflora_knowledge_title_v1:…`, `kimflora_knowledge_extra_sections_v1:<pageId>`, `kimflora_unified_color_profiles_v1`, `kimflora_flower_leaf_library_v1`.

## 2. Các bước mỗi lần sửa hoặc thêm bài

1. **Kiểm trước bằng SQL**, không tải cả trang: `md5(content_value->>'html')`, `position(...)`, `length(...)`. Ghi lại md5.
2. **Xem đoạn cần sửa có trong `snapshot_entries` không.** Có thì sửa cả `indexed` lẫn `local`, chỉ đổi đúng phần cần đổi.
3. Sửa trên bản sao ở thư mục tạm **ngoài repo**. Chạy thử ở khổ 1300px và 390px: không lỗi JS, không tràn ngang, không cột hẹp, ảnh đúng tỷ lệ.
4. **Ngay trước khi đăng**, kiểm md5 lại. Nếu đã đổi (Claude, Gemini hoặc người dùng vừa sửa): tải bản mới, ghép thay đổi, không ghi đè.
5. Tạo **một** bản sao lưu cho lần đăng này (kèm sao lưu snapshot nếu có sửa snapshot).
6. Đăng, rồi chạy `update kf_modular.snapshot_state set changed_at = now();`. Bước này giúp bộ nhớ đệm và bản rút gọn tự dựng lại.
7. Báo người dùng: đã làm gì, tên bản sao lưu, những chỗ họ cần tự xem.

## 2b. Khóa bài sửa đi theo vị trí mục, không theo tên

`<số mục>` trong `kimflora_knowledge_edit_v1:<pageId>:<số mục>` là vị trí (đếm từ 0) của mục trong trang, theo thứ tự các thẻ `.knowledge-section, .knowledge-deep`. Trang màu dùng `data-kf-color-slot` thay cho số thứ tự. Khóa tiêu đề là `kimflora_knowledge_title_v1:` + khóa bài.

- **Xóa, chèn hoặc đổi chỗ một mục** trong `published/main` thì mọi mục phía sau đổi số. Phải đổi tên các khóa `edit` và `title` tương ứng (cả `indexed` lẫn `local`) trong cùng một lần đăng, nếu không bài đã sửa sẽ hiện nhầm sang mục bên cạnh.
- Đánh lại số La Mã trong `<summary>` và `data-title` của các mục phía sau; sửa các câu trỏ "bài XIX", "mục XV"… trong nội dung.
- Báo người dùng để ai đang mở trang quản trị thì tải lại trước khi lưu tiếp.

## 3. Phải xóa gì sau khi sửa (để dữ liệu không nặng)

- **Bảng tạm, hàm tạm** (ví dụ `public.kf_tmp_*`): `drop` ngay trong phiên. Cuối việc, chạy truy vấn kiểm `public` và `kf_modular` không còn đồ tạm.
- **Khối cũ đã thay thế** trong `published/main`: thay đúng khối có cùng `id`, không để hai bản song song. Không để mã chết, CSS trùng, chú thích kỹ thuật.
- **Khóa thử nghiệm:** không tạo trong `kf_content` hay `snapshot_entries`. Lỡ tạo thì xóa ngay.
- **File tạm trong repo:** không có. Xong việc `git status` phải sạch (trừ khi có sửa mã cổng).
- **Ảnh:** nén trước khi nhúng (JPEG chất lượng ~80, PNG giảm màu cho sơ đồ, cạnh dài tối đa 1400px). Không nhúng lại cùng một ảnh nhiều lần.

**Không được xóa:**
- Bản sao lưu cũ (`backup/...`).
- Nội dung người dùng tự soạn: mục "Đã sửa", mục tự thêm, màu tự thêm.
- Khối `kf-global-sync-style`, script `kf-global-paste-clean`, khối `kf-reading-lesson-v1`.
- Cơ chế giảm egress: `kf-content-cache.js`, edge function `kf-guest-access` (`lite`, `have`, `kfimg:<md5>`), `kf_service_read_lite`, `kf_service_read_images`, `kf_modular.lite_cache`, `kf_modular.image_blobs`.
- Cơ chế đồng bộ RPC `kf_patch_snapshot` của trang quản trị.

## 4. Giảm lưu lượng (gói miễn phí 5 GB/tháng)

- Không tải toàn bộ `published/main` nhiều lần. Kiểm bằng SQL (md5, `position`, đếm chuỗi, `substring` đoạn ngắn).
- Khi chạy thử, dùng bản đã tải về một lần, không tải lại liên tục từ máy chủ.

## 5. Yêu cầu nội dung

- Đi vào trọng tâm: khoảng 20% lý thuyết, 80% áp dụng được vào thực hành nghề hoa, decor ở Việt Nam. Không bịa số liệu; số chưa chắc thì ghi rõ để người dùng tự kiểm.
- Không lặp tiêu đề lớn của mục trong thân bài (web đã tự hiện).
- Bỏ hết: ghi chú gửi AI, ghi chú hệ thống, ngày biên soạn, tài liệu tham khảo, ký hiệu [1], đường link ngoài, caption/tên shop nước ngoài.
- Dọn lỗi encoding, lỗi dính dòng. Không tự ý thêm bài tập, thuật ngữ hay đổi cấu trúc đã chốt.
- Một phông (`-apple-system, Segoe UI, Roboto, Arial`). Thân bài 15px, bảng 14px, tiêu đề 20 / 17 / 16 / 15.5px.
- Bảng có khung, đủ bề ngang, không cột hẹp; trên điện thoại xếp thẻ (`data-label`) hoặc kéo ngang.
- Lỗi thường gặp luôn trình bày bảng **Dấu hiệu | Nguyên nhân | Xử lý**.
- Màu lấy từ hoa, lá, vật liệu thật; không trùng hoặc gần trùng (ΔE < 4).

## 6. Thuật ngữ màu

- Hồ sơ màu có số CIELAB: ghi **"Chroma (C\*ab)"**, không gọi C\* là "độ bão hòa". Số HSL % ghi trong ngoặc là Saturation màn hình. Lệch nhau thì tin C\*ab và mẫu thật.
- Bài lý thuyết: phân biệt Chroma và Saturation ("độ bão hòa"); hai số không đổi qua lại được.
- Hướng dẫn thực hành: nói rực hơn / dịu hơn / sáng hơn / tối hơn; mức rực, vừa, dịu, trầm. Không dùng "độ thuần".
- Tỷ lệ như 60/30/10 chỉ để tham khảo. Ô HEX là màu đại diện trên màn hình.

## 7. Bảo mật

Repo công khai. Không ghi khóa bí mật, token, mã PIN hay email người dùng vào repo hoặc nội dung trang. Không commit bản HTML bài học hay dữ liệu khách hàng.
