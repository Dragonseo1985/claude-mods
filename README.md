# claude-mods

Các mod cho Claude Code.

## token-band

Ba hàng phía trên ô chat, cập nhật sau mỗi lượt, thanh tiến trình dạng khối màu liền:

```
◆ Ngữ cảnh  ▰▰▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱ 10%
Phiên 5h    ▰▰▰▰▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱ 22% còn 2h15
Tuần        ▰▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱ 3% còn 6n 11h
```

- Thanh đổi vàng từ 65%, cam từ 85%.
- Giới hạn 5h hoặc Tuần từ 80% trở lên: nhãn và thanh chuyển đỏ, có dấu ⚠, kèm một thông báo nhanh lúc vừa vượt ngưỡng (hằng `ALERT_PCT`).
- "còn …" là thời gian đến lúc giới hạn được đặt lại (p = phút, h = giờ, n = ngày).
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
