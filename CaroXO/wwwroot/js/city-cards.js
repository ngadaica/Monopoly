const card = (title, story, effect, amount) => ({ title, story, effect, amount });

export const cityDecks = {
    chance: [
        card('Vòng đua né ổ gà', 'Anh tài xế né ổ gà xuất sắc đến mức chở bạn về đúng điểm xuất phát.', 'start'),
        card('Nhà mẫu kiêm bãi đỗ', 'Bạn treo biển «đỗ thoải mái» trước cửa trụ sở phường. Bảo vệ mời bạn vào nói chuyện.', 'jail'),
        card('Review quán Cóc', 'Video review có đúng ba lượt xem. Cả ba đều là chủ quán và họ vẫn trả cát-xê.', 'receive', 100),
        card('Mưa ngang như vòi xịt', 'Gió thổi mái tôn đi họp tổ dân phố. Đội sửa chữa tính phí theo số tầng.', 'repair'),
        card('GPS để chế độ đi bộ', 'Ứng dụng bảo ô tô chui qua ngõ rộng đúng một chiếc dép. Đành lùi thôi.', 'offset', -3),
        card('Xe ôm đoán ý', 'Bạn chưa kịp đọc địa chỉ, bác tài đã chở thẳng tới bến tiếp theo.', 'transit'),
        card('Đậu xe bằng niềm tin', 'Bạn hỏi chỗ này có được đỗ không. Người gật đầu hóa ra đang ngủ.', 'pay', 65),
        card('Mèo trúng vai chính', 'Mèo nhà bạn hất đổ chậu cây trong cảnh quay. Đạo diễn gọi đó là diễn xuất tự nhiên.', 'receive', 85),
        card('Đường tắt của chú bảo vệ', 'Chú chỉ đường tắt rồi dặn đừng nói với ai. Cả phố đang đi đúng đường đó.', 'offset', 2),
        card('Kẹt xe, đổi nghề', 'Bạn mở quầy nước ngay trong hàng kẹt xe. Khách đầu tiên là người bấm còi phía sau.', 'receive', 55),
        card('Bản vẽ quay ngược', 'Bạn nộp bản vẽ nhà úp ngược. Hội đồng khen sáng tạo, phòng kỹ thuật gửi hóa đơn.', 'pay', 90),
        card('Ghế đá có đặt chỗ', 'Bạn đặt chỗ sang trọng nhất thành phố: ghế đá dưới cây có bóng mát.', 'park'),
        card('Mua chung máy karaoke', 'Hàng xóm góp tiền mua micro mới. Bạn được giao thanh toán phần của mình cho người kế lượt.', 'neighbor', 40),
        card('Sếp phường chơi đố vui', 'Bạn trả lời đúng tên con mèo thất lạc. Nó đang nằm ngay trên bàn giám khảo.', 'receive', 130)
    ],
    post: [
        card('Hoàn tiền đôi dép lẻ', 'Cửa hàng giao hai chiếc dép trái. Bạn gửi ảnh đứng nghiêng và được hoàn tiền.', 'receive', 70),
        card('Thư gửi bằng drone', 'Drone hết pin trên mái bếp. Phí lấy thư xuống đắt hơn cước gửi thư.', 'pay', 50),
        card('Quỹ tài năng tổ dân phố', 'Bạn tưới cây bằng bình trà đá. Hội đồng quyết định tài trợ vì cây vẫn sống.', 'receive', 120),
        card('Bưu kiện biết gáy', 'Hộp ghi «yên lặng» nhưng bên trong gáy đúng giờ nghỉ trưa. Bạn được mời giải trình.', 'jail'),
        card('Địa chỉ: chỗ cũ', 'Cả bưu cục tranh cãi chỗ cũ là chỗ nào. Cuối cùng mọi người gửi bạn về ô đầu tiên.', 'start'),
        card('Giấy thông hành mèo ký', 'Con mèo giẫm mực lên giấy. Cán bộ bảo đây là dấu hợp lệ nhất nhận được hôm nay.', 'pass'),
        card('Mừng sinh nhật nhầm ngày', 'Hàng xóm chuyển tiền mừng nhầm ngày rồi dặn cứ giữ, năm sau khỏi gửi.', 'receive', 45),
        card('Phí dán tem bằng nước mắm', 'Bưu tá nhận ra mùi từ đầu phố và tính thêm công mở phong bì.', 'pay', 35),
        card('Bánh mì đi nhầm chuyến', 'Ổ bánh vẫn còn nóng. Bạn chạy theo xe giao hàng tới bến gần nhất.', 'transit'),
        card('Hội kiểm tra bảng hiệu', 'Mỗi bất động sản của bạn có một biển hiệu sai dấu. Hội thu phí in lại từng biển.', 'signs', 15),
        card('Thư mời picnic khẩn cấp', 'Có người mang đồ ăn nhưng quên mang người ăn. Bạn được điều ngay tới công viên.', 'park'),
        card('Phong bì biết đi', 'Gió cuốn phong bì chạy trước bạn ba ô. Đuổi theo rồi xử lý ô vừa tới.', 'offset', 3),
        card('Tiền giữ chỗ xem pháo hoa', 'Người chơi kế lượt giữ ghế từ trưa. Bạn trả công, còn pháo hoa thì… tuần sau mới bắn.', 'neighbor', 60),
        card('Thi gói quà bịt mắt', 'Bạn gói luôn cả cuộn băng dính vào trong hộp. Ban giám khảo trao giải vì không ai mở được.', 'receive', 95)
    ]
};

export const cityCardSeedLimit = 2 ** 24;
