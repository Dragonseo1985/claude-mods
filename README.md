# claude-mods

Các mod cho Claude Code.

## token-band

Dải hiển thị phía trên ô chat, cập nhật sau mỗi lượt:

```
◆ Ngữ cảnh ████░░░░░░░░░░░░ 25% 50k/200k │ ↑ vào 66k (cache 60k) ↓ ra 1.6k │ ≈ $0.43 ước tính · 2 lượt
Phiên 5h █░░░░░░░░░ 13% đặt lại 03:20 │ Tuần ░░░░░░░░░░ 2% đặt lại 13:00 T7
```

- Giờ đặt lại hiển thị theo UTC+7 (hằng `TZ_OFFSET_H` trong `plugins/token-band/hooks/register.tsx`).
- Hàng giới hạn chỉ hiện với tài khoản thuê bao (Pro/Max/Team).

## Cài đặt

Tại ô lệnh của một phiên Claude Code:

```
/plugin install token-band --marketplace Dragonseo1985/claude-mods
```

Trả lời `y` để thêm marketplace, rồi chọn phạm vi cài (scope).

Từ shell:

```bash
claude plugin install token-band --marketplace Dragonseo1985/claude-mods
```
