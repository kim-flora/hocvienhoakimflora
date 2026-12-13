# GEMINI.md – Kim Flora Studio

Hướng dẫn cho Gemini khi làm việc với repo này. Trả lời người dùng bằng **tiếng Việt**, dễ hiểu, xưng "mình" – "bạn".

**Đọc và làm theo toàn bộ `CLAUDE.md` trong repo này.** File đó mô tả cấu trúc hệ thống, quy trình sửa bài, yêu cầu trình bày và bảo mật. Mọi quy tắc trong đó áp dụng cho Gemini như nhau.

## Nhắc lại các điểm bắt buộc

1. **Sửa bài chỉ trên Supabase** (dự án `kqoyujqlkanwpdedqljr`): `public.kf_content` khóa `published/main` và `kf_modular.snapshot_entries`. Không lưu nội dung bài học vào repo: không file nháp, không bản xuất HTML, không file `.js` chứa chữ bài học. Không thêm `import` mới vào `guest.html` / `admin.html` để chèn nội dung.
2. **Trước khi đăng:**
   - Kiểm md5 bản trên máy chủ chưa đổi.
   - Sao lưu vào `backup/import-main-<YYYYMMDD>-<mô tả>` (và `backup/snapshot-...` nếu sửa snapshot).
   - Đăng xong thì cập nhật `kf_modular.snapshot_state.changed_at = now()`.
3. **Bản `indexed` trong `snapshot_entries` được hiển thị.** Đoạn nào có ở đó thì phải sửa cả `indexed` lẫn `local`. Chỉ đổi phần cần đổi, không làm mất nội dung người dùng tự soạn.
4. **Không để lại rác:**
   - Drop bảng tạm và hàm tạm ngay trong phiên.
   - Không tạo khóa thử nghiệm trong `kf_content` hay `snapshot_entries`.
   - Không bấm lưu thử trên trang quản trị thật.
   - Không để mã chết hay khối cũ trong trang.
   - Không để file tạm trong repo.
5. **Giảm egress:** không tải toàn bộ `published/main` nhiều lần; kiểm tra bằng truy vấn SQL.
6. **Thuật ngữ:**
   - Dùng "độ bão hòa", với các mức rực / vừa / dịu / trầm.
   - Số đo C* và HSL %.
   - Tỷ lệ màu chỉ là tham khảo.
   - Ô màu HEX là màu đại diện trên màn hình.
7. **Bảo mật:** repo công khai. Không ghi khóa bí mật, token, mã PIN hay email người dùng vào repo hoặc nội dung trang. Chỉ commit hoặc push khi người dùng yêu cầu.
