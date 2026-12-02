const card = (title, story, effect, amount, extra) => ({ title, story, effect, amount, extra });

export const cityDecks = {
    chance: [
        card('Đến Tháp Mây', 'Nhà đầu tư hẹn bạn ở Tháp Mây.', 'destination', 39),
        card('Về Khởi hành', 'Bắt đầu một vòng mới.', 'start'),
        card('Đến Dốc Thông', 'Cuộc họp chuyển về Dốc Thông.', 'destination', 24),
        card('Đến Phố Lụa', 'Hội thương nhân mời bạn đến Phố Lụa.', 'destination', 11),
        card('Đến ga gần nhất', 'Chuyến tàu đưa bạn đến ga hoặc bến kế tiếp.', 'transit'),
        card('Đến ga gần nhất', 'Chuyến tàu đưa bạn đến ga hoặc bến kế tiếp.', 'transit'),
        card('Đến trạm điện hoặc nước', 'Đến cơ sở điện nước kế tiếp.', 'utility'),
        card('Cổ tức ngân hàng', 'Ngân hàng chuyển cổ tức vào tài khoản của bạn.', 'receive', 50),
        card('Miễn phí ra tù', 'Giữ giấy này để dùng hoặc giao dịch.', 'pass'),
        card('Quay lại ba ô', 'Bạn phải quay lại làm thủ tục.', 'offset', -3),
        card('Đi thẳng vào tù', 'Bạn được yêu cầu trình diện ngay.', 'jail'),
        card('Sửa chữa bất động sản', 'Nộp 25 mỗi nhà và 100 mỗi khách sạn.', 'repair', 25, 100),
        card('Phạt chạy quá tốc độ', 'Đội tuần tra gửi biên bản phạt.', 'pay', 15),
        card('Đến Ga Bình Minh', 'Chuyến tàu về Ga Bình Minh đã đến.', 'destination', 5),
        card('Tân chủ tịch', 'Trả 50 cho mỗi người chơi còn lại.', 'pay-each', 50),
        card('Đầu tư đáo hạn', 'Quỹ đầu tư thanh toán cho bạn.', 'receive', 150)
    ],
    post: [
        card('Về Khởi hành', 'Đến ô Khởi hành và nhận tiền.', 'start'),
        card('Ngân hàng tính nhầm', 'Khoản điều chỉnh có lợi cho bạn.', 'receive', 200),
        card('Phí khám bệnh', 'Phòng khám gửi hóa đơn.', 'pay', 50),
        card('Bán cổ phiếu', 'Giao dịch cổ phiếu đã khớp.', 'receive', 50),
        card('Miễn phí ra tù', 'Giữ giấy này để dùng hoặc giao dịch.', 'pass'),
        card('Đi thẳng vào tù', 'Bạn được yêu cầu trình diện ngay.', 'jail'),
        card('Quỹ kỳ nghỉ đáo hạn', 'Khoản tiết kiệm cho kỳ nghỉ đã đến hạn.', 'receive', 100),
        card('Hoàn thuế thu nhập', 'Cơ quan thuế hoàn khoản nộp thừa.', 'receive', 20),
        card('Mừng sinh nhật', 'Nhận 10 từ mỗi người chơi còn lại.', 'collect-each', 10),
        card('Bảo hiểm nhân thọ', 'Hợp đồng đã đến hạn chi trả.', 'receive', 100),
        card('Viện phí', 'Bệnh viện gửi yêu cầu thanh toán.', 'pay', 100),
        card('Học phí', 'Đã đến hạn thanh toán học phí.', 'pay', 50),
        card('Thù lao tư vấn', 'Khách hàng thanh toán phí dịch vụ.', 'receive', 25),
        card('Sửa chữa đường phố', 'Đóng 40 mỗi nhà và 115 mỗi khách sạn.', 'repair', 40, 115),
        card('Giải nhì hội thi', 'Ban tổ chức trao phần thưởng.', 'receive', 10),
        card('Tiền thừa kế', 'Hồ sơ thừa kế đã được giải quyết.', 'receive', 100)
    ]
};

export const rogueCards = [
    card('Tuyến phố đi bộ', 'Tiến hai ô và xử lý điểm dừng.', 'offset', 2),
    card('Lối tắt ven hồ', 'Tiến bốn ô và xử lý điểm dừng.', 'offset', 4),
    card('Ùn tắc nội đô', 'Lùi hai ô và xử lý điểm dừng.', 'offset', -2),
    card('Xe buýt đêm', 'Di chuyển đến Bến Gió.', 'destination', 36),
    card('Ngày hội ở Công viên', 'Ghé cửa hàng tại Công viên.', 'destination', 20),
    card('Tàu tốc hành', 'Đến ga kế tiếp và áp dụng tiền thuê thường.', 'station'),
    card('Đường vòng thi công', 'Tiến sáu ô và xử lý điểm dừng.', 'offset', 6),
    card('Tham quan phố cổ', 'Ghé Phố Tre.', 'destination', 1),
    card('Phí ùn tắc', 'Nộp 60 cho ngân hàng.', 'pay', 60),
    card('Tài trợ mùa lễ hội', 'Nhận 120 từ ngân hàng.', 'receive', 120),
    card('Trúng gói đầu tư', 'Nhận 220 từ ngân hàng.', 'receive', 220),
    card('Phụ phí hạ tầng', 'Nộp 110 cho ngân hàng.', 'pay', 110),
    card('Hội chợ thương nhân', 'Nhận 30 cho mỗi bất động sản đang sở hữu.', 'holdings', 30),
    card('Kiểm định công trình', 'Nộp 15 mỗi nhà và 65 mỗi khách sạn.', 'repair', 15, 65),
    card('Quỹ tương trợ', 'Nhận 20 từ mỗi đối thủ còn lại.', 'collect-each', 20),
    card('Chiêu đãi đối tác', 'Trả 25 cho mỗi đối thủ còn lại.', 'pay-each', 25),
    card('Phiếu bảo hiểm', 'Nhận vật phẩm bảo hiểm tiền thuê.', 'item', 'insurance'),
    card('Lối ra bí mật', 'Nhận vật phẩm thẻ tháo khóa.', 'item', 'key'),
    card('Chuyến đi miễn phí', 'Nhận vật phẩm vé đi bộ.', 'item', 'walk'),
    card('Voucher thi công', 'Nhận vật phẩm phiếu xây dựng.', 'item', 'permit'),
    card('Quỹ đầu tư mạo hiểm', 'Nhận vé Roll lõi cho một đợt chọn.', 'upgrade'),
    card('Gói vốn nhỏ', 'Nhận 80 và một vé Roll lõi.', 'refresh', 80),
    card('Động đất cục bộ', 'Công trình đắt nhất của bạn giảm một cấp.', 'quake'),
    card('Đóng băng khu phố', 'Bất động sản có giá cao nhất của bạn mất tiền thuê đến hết vòng sau.', 'freeze')
];
