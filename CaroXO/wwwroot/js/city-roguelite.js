export const cityNameLimit = 24;

export function cleanCityName(value) {
    if (typeof value !== 'string' || /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(value)) return null;
    const name = value.normalize('NFC').trim().replace(/\s+/g, ' ');
    return name && name.length <= cityNameLimit ? name : null;
}

export function cityNamesAreDistinct(names) {
    return new Set(names.map(name => name.toLowerCase())).size === names.length;
}

export function cityPlayerName(game, seat) {
    return game?.players?.[seat]?.name ?? 'Người chơi ' + (seat + 1);
}

export const cityUpgrades = [
    ["cong-trinh-tra-gop","Công trình trả góp",1,"build","Hoãn trả công trình đầu tiên mỗi vòng. Sau hai lượt, trả giá đã chốt +25. Chỉ giữ một khoản trả góp."],
    ["san-dat-lien-ke","Săn đất liền kề",0,"purchase","Nhận lại 50 ở hai lần đầu mua trực tiếp đất liền kề với tài sản của mình."],
    ["quyen-dau-gia-kin","Quyền đấu giá kín",1,"purchase","Mỗi phiên đấu giá có giá sàn bằng giá niêm yết. Nếu giá chốt thấp hơn, bạn mua tài sản theo giá niêm yết nếu đủ tiền."],
    ["duong-tau-rieng","Đường tàu riêng",1,"transit","Mỗi vòng, khi đến ga của mình có thể đi tới ga khác của mình. Chuyến này không nhận tiền Khởi hành."],
    ["dau-tu-dien-nuoc","Đầu tư điện nước",0,"service","Nhận thêm 60 từ ngân hàng ở lần đầu mỗi trạm của mình thu được tiền thuê."],
    ["hai-mat-xuc-xac","Hai mặt xúc xắc",1,"double","Mỗi vòng, đổi một lượt tung thêm lấy quyền tăng hoặc giảm một ô di chuyển khi tung đôi ngoài tù."],
    ["la-bai-up","Lá bài úp",0,"chance","Mỗi vòng, xem lá Cơ hội vừa rút và chọn dùng hoặc bỏ để rút lá kế tiếp bắt buộc dùng."],
    ["ket-tiet-kiem","Két tiết kiệm",0,"start","Khi qua Khởi hành, gửi 100 để nhận lại 150 sau ba lượt của bạn. Chỉ giữ một khoản."],
    ["luat-su-khu-pho","Luật sư khu phố",0,"guard","Hai lần đầu trả tiền để ra tù, được hoàn 50 cuối lượt."],
    ["cho-do-cu","Chợ đồ cũ",0,"shop","Mỗi vòng, ở Công viên được bán một món với nửa giá niêm yết hoặc đổi sang món ngẫu nhiên cùng giá hay rẻ hơn."],
    ["canh-bac-cuoi-vong","Canh bạc cuối vòng",1,"purchase","Một lần, bỏ 200 khi qua Khởi hành để nhận 400 nếu mua được tài sản trước lần qua Khởi hành kế tiếp."],
    ["dat-cuoc-vao-khu-pho","Đặt cược vào khu phố",1,"rent","Trước khi tung, dự đoán chủ của lô còn trống, kể cả bạn. Đúng nhận 200. Giữ một dự đoán mỗi lúc. Nhóm đã bán hết đóng dự đoán."],
    ["khu-pho-tu-quan","Khu phố tự quản",2,"rent","Chọn một nhóm màu đủ bộ. Thu thuê trong ba lượt đối thủ khác nhau để nhận quyền xây miễn phí một nhà theo luật xây đều."],
    ["doi-cong-trinh","Dời công trình",1,"build","Cứ qua Khởi hành 3 lần, nhận 1 lượt chuyển một cấp công trình từ lô đất của bạn sang lô đất khác của bạn, kể cả khác nhóm màu."],
    ["ha-tang-da-nganh","Hạ tầng đa ngành",1,"transit service","Khi sở hữu cả ga và trạm, cộng 50 tiền thuê mỗi lần đối thủ dừng tại ga hoặc trạm của bạn đang thu thuê."],
    ["luoi-dien-qua-tai","Lưới điện quá tải",2,"service","Một lần, đánh dấu trạm của mình. Lần thuê kế tiếp tăng 50%, tối đa +100. Sau đó trạm ngừng thu đến hết vòng lượt sau."],
    ["ve-di-qua-pho","Vé đi qua phố",1,"guard","Trả đủ mức tiền thuê yêu cầu thì nhận 1 vé đi 3 ô thay cho lần tung ở lượt sau. Mức yêu cầu bắt đầu từ 100 và tăng thêm 100 sau mỗi lần nhận vé."],
    ["ban-do-giao-thong","Bản đồ giao thông",1,"double","Cứ qua Khởi hành 3 lần, nhận 1 lượt đánh dấu một ô cách 2–12 bước phía trước. Nếu lần tung kế tiếp dừng đúng ô đó, nhận 160."],
    ["dung-dung-luc","Dừng đúng lúc",1,"double","Khi chọn lõi, nhận 2 Biển bắt buộc dừng. Đặt biển lên ô đã chọn. Người đầu tiên đi tới hoặc đi qua ô đó, kể cả bạn, phải dừng lại. Biển dùng một lần. Tung đôi mà gặp biển thì mất lượt tung thêm."],
    ["phong-vien-khu-pho","Phóng viên khu phố",1,"turn","Bạn được báo riêng tên và hiệu ứng của sự kiện sắp tới trước 2 vòng lượt. Có hiệu lực đến hết ván."],
    ["bao-lanh-khoan-thue","Bảo lãnh khoản thuê",1,"guard","Khi thiếu tiền để thanh toán, ngân hàng tự cho vay phần thiếu, tối đa 300. Trả sau 2 lượt của bạn. Phí vay lần lượt là 50, 100, 150… Khoản vay này đến hạn mà bạn vẫn không trả được thì phá sản."],
    ["von-quay-vong","Vốn quay vòng",1,"start","Mỗi lần chuộc tài sản, chỉ trả số tiền gốc nhận khi thế chấp. Có hiệu lực đến hết ván."],
    ["doi-chu-giu-dong-tien","Đổi chủ, giữ dòng tiền",2,"purchase","Một lần khi bán đất, nhận nửa hai khoản thuê thực thu kế tiếp, tổng cộng tối đa 120. Người mua thấy điều khoản."],
    ["phi-moi-gioi","Phí môi giới",1,"purchase","Ngân hàng thưởng bạn 10% khi giao dịch có tài sản. Đổi hai tài sản thì tính trên tổng giá gốc. Nếu chỉ có một tài sản, cộng giá gốc và tiền hai bên chuyển. Giao dịch chỉ có tiền không nhận thưởng."],
    ["dieu-tra-khu-pho","Điều tra khu phố",1,"chance","Mỗi lần hoàn thành nhiệm vụ bí mật, nhận thêm 200 và được chọn nhiệm vụ kế tiếp. Có hiệu lực đến hết ván."],
    ["tu-do-du-phong","Tủ đồ dự phòng",1,"shop","Mở ngay ô vật phẩm thứ tư. Có thể mua Túi không đáy tại Công viên với giá 80 để mở ô thứ năm đến hết ván."],
    ["hop-dong-theo-su-kien","Hợp đồng theo sự kiện",2,"turn","Một lần, nhận hợp đồng trước khi sự kiện bắt đầu. Hoàn thành hành động được giao trong sự kiện để nhận 100."],
    ["giay-thong-hanh-do-thi","Giấy thông hành đô thị",2,"chance","Sau khi dừng ở cả Cơ hội và Khí vận, được đổi điểm dừng bằng xúc xắc một ô về trước hoặc sau, một lần."],
    ["loi-thoat-hiem","Lối thoát hiểm",3,"guard","Một lần khi sắp trả thuê, đi thẳng vào tù để ngân hàng bù tối đa 200. Bạn chịu phần còn lại."],
    ["mo-kho-khan-cap","Mở kho khẩn cấp",2,"shop","Một lần, bỏ một vật phẩm chưa dùng để giảm nợ theo giá niêm yết, tối đa 150. Ngân hàng bù cho chủ nợ."],
    ["chot-so-xanh","Chốt sổ xanh",2,"rent","Chọn một tài sản chưa thế chấp. Lần đầu có đối thủ thanh toán thuê ở đó trước hết ván, nhận thêm 150."],
    ["phien-thanh-ly-cuoi","Phiên thanh lý cuối",2,"build","Một lần, bán một nhà đúng luật bán đều và thu 75% giá xây gốc thay vì 50%."],
    ["duong-vong-cuoi-pho","Đường vòng cuối phố",3,"double","Một lần, sau khi tung được giảm 1–2 bước, còn ít nhất một bước. Tung đôi thì mất lượt tung thêm."],
    ["giu-chan-khach","Giữ chân khách",2,"rent","Một lần đánh dấu lô của mình. Lần thuê đầu trong vòng này giảm 30% cho khách, tối đa 120, do ngân hàng bù."],
    ["tat-toan-som","Tất toán sớm",2,"start","Trả sớm một khoản vay hoặc trả góp để giảm tối đa 60, trong giới hạn phí và lãi của khoản đó."],
    ["van-bai-cuoi","Ván bài cuối",3,"chance","Một lần, đoán lần tung kế tiếp sẽ dừng ở ga, điện nước hoặc Khí vận. Đúng nhận 180."],
    ["doi-lo-mien-phi","Đổi lô miễn phí",2,"purchase","Một lần, đổi lô đất của mình chưa xây, chưa thế chấp lấy lô trống có giá gốc bằng hoặc thấp hơn.","land"],
    ["giay-phep-dac-cach","Giấy phép đặc cách",2,"build","Một lần, xây miễn phí một nhà trên đất trống của mình dù chưa đủ bộ màu. Muốn xây thêm phải đủ bộ và xây đều.","build"],
    ["la-chan-tien-thue","Lá chắn tiền thuê",2,"guard","Một lần khi sắp trả thuê, ngân hàng trả giúp tối đa 150. Chủ đất vẫn nhận đủ.","jail"],
    ["san-lo-con-thieu","Săn lô còn thiếu",2,"purchase","Một lần, mua ngay theo giá niêm yết lô còn thiếu để đủ bộ màu nếu lô đó còn trống.","chance"]
].map(([id, name, rarity, stat, detail, icon], index) => ({ id, name, rarity, stat: stat.split(' '), detail, icon,
    pool: index < 12 ? 0 : index < 28 || index >= 36 ? 1 : 2, availableFromDraft: index >= 36 ? 2 : 0 }));

export const cityRarities = ['Thường', 'Hiếm', 'Sử thi', 'Huyền thoại'];

export const cityArsonist = 6;
export const cityCharacters = [
    { name: 'Nhà tài phiệt', passive: 'Giảm 10% giá mua đất.', stat: 'purchase', amount: 10, skill: 'Giảm 50% giá mua trực tiếp kế tiếp', cooldown: 6 },
    { name: 'Kiến trúc sư', passive: 'Giảm 15% giá xây.', stat: 'build', amount: 15, skill: 'Xây miễn phí tại ô đất đang chọn', cooldown: 8 },
    { name: 'Kẻ đánh cược', passive: 'Nhận 30 khi tung đôi.', stat: 'double', amount: 30, skill: 'Tung lại và dùng kết quả mới', cooldown: 4 },
    { name: 'Chủ ngân hàng', passive: 'Nhận thêm 50 khi qua Khởi hành.', stat: 'start', amount: 50, skill: 'Vay 300, trả 330 sau 5 lượt', cooldown: 8 },
    { name: 'Siêu trộm', passive: 'Giảm 10% tiền thuê phải trả.', stat: 'guard', amount: 10, skill: 'Lấy tối đa 70 từ đối thủ đã chọn', steal: 70, cooldown: 7 },
    { name: 'Pháp sư', passive: 'Nhận 25 mỗi lần rút Cơ hội.', stat: 'chance', amount: 25, skill: 'Dịch chuyển đến ô đã chọn trong 6 ô phía trước', cooldown: 6 },
    { name: 'Kẻ Phóng Hỏa', passive: 'Thu gom phế liệu · Nhận 50 tiền từ ngân hàng mỗi khi có người dùng thành công kỹ năng đặc biệt, kể cả bạn.', stat: 'scrap', amount: 50, skill: 'Hạ 1 cấp công trình trên đất đối thủ đang chọn', cooldown: 8 },
    { name: 'Hồn Ma Khu Phố', passive: 'Hút linh khí · Nhận 1 linh khí khi đối thủ đi qua hoặc dừng tại ô bạn đứng, tối đa 1 mỗi vòng và tích tối đa 3.', skill: 'Nhập hồn · Tốn 2 linh khí để máy điều khiển lượt kế tiếp của đối thủ. Đất bị máy dỡ công trình sẽ cấm xây trong 2 lượt tiếp theo', cooldown: 5 }
];

export const cityGhost = 7;

export const cityEvolutionDraft = 2;
export const cityThiefChallengeReward = 100;
export const cityEvolutions = [
    { name: 'Mua xong khoe ngay', detail: 'Sau mỗi lần mua đất bằng kỹ năng giảm giá, chọn một đối thủ. Nếu họ là người đầu tiên trả tiền thuê tại đó, ngân hàng thưởng bạn 70 và thưởng họ 35.' },
    { name: 'Hàng xóm ký tên', detail: 'Mỗi lần xây nhà bằng kỹ năng, mời một đối thủ ký. Nếu đồng ý, họ nhận 70 từ ngân hàng. Lần đầu họ trả thuê tại đó, họ trả thêm 70 và bạn nhận một lượt xây nhà miễn phí.' },
    { name: 'Nói trước bước có qua?', detail: 'Mỗi lần dùng kỹ năng tung lại, bạn có thể đoán tổng xúc xắc mới cao hơn hay thấp hơn tổng cũ. Đúng nhận 70, sai hoặc bằng nhau mất tối đa 20.' },
    { name: 'Trả góp lấy tiếng', detail: 'Vay 500 bằng kỹ năng và trả 550 sau 5 lượt riêng.' },
    { name: 'Bắt quả tang', detail: 'Mỗi lần bị trộm, nạn nhân có thể chịu mất tối đa 70 ngay hoặc thách bạn đoán chẵn lẻ của lần tung đầu ở lượt kế tiếp của họ. Đoán đúng lấy tối đa ' + cityThiefChallengeReward + ' từ họ. Đoán sai không lấy được tiền và giảm hồi chiêu 1 lượt.' },
    { name: 'Dịch chuyển có khán giả', detail: 'Khi chọn dịch chuyển tới Cơ hội hoặc Khí vận, công khai ô đích. Một đối thủ được đoán lá bài có làm bạn đổi vị trí hay không. Đúng thì họ nhận 50 từ ngân hàng, sai thì bạn nhận 50.' },
    { name: 'Bán gạch tại chỗ', detail: 'Sau mỗi lần hạ cấp công trình, chào bán gạch cho chủ đất với giá ngẫu nhiên từ 1 đến 1.000. Nếu mua, lần xây trả tiền tiếp theo trên ô đó giảm 50% và ô đất được bảo vệ vĩnh viễn khỏi hạ cấp do đối thủ hoặc sự kiện.' },
    { name: 'Tiền diễn xuất', detail: 'Mỗi lần nhập hồn, nạn nhân đoán hành động đầu tiên của máy là tung xúc xắc hay việc khác. Đúng thì họ nhận 50 từ ngân hàng. Sai thì bạn nhận 50 và thêm 1 linh khí, tối đa 3.' }
];

export const cityWorldDuration = 2;
export const cityWorlds = [
    { name: 'Lễ hội xây dựng', detail: 'Giảm 30% giá xây.', build: 30 },
    { name: 'Sốt đất', detail: 'Giá mua trực tiếp tăng 15%.', purchase: -15 },
    { name: 'Kích cầu bất động sản', detail: 'Giảm 15% giá mua trực tiếp.', purchase: 15 },
    { name: 'Cao điểm du lịch', detail: 'Tiền thuê nhà ga tăng 30%.', transit: 30 },
    { name: 'Bảo trì đường sắt', detail: 'Tiền thuê nhà ga giảm 30%.', transit: -30 },
    { name: 'Nắng nóng', detail: 'Tiền thuê điện nước tăng 25%.', service: 25 },
    { name: 'Trợ giá điện nước', detail: 'Tiền thuê điện nước giảm 25%.', service: -25 },
    { name: 'Tháng thuê nhà', detail: 'Tiền thuê đất tăng 20%.', rent: 20 },
    { name: 'Bình ổn tiền thuê', detail: 'Mọi người giảm 15% tiền thuê phải trả.', guard: 15 },
    { name: 'Tuần lễ thương mại', detail: 'Nhận thêm 35 khi qua Khởi hành.', start: 35 },
    { name: 'Lạm phát', detail: 'Nhận ít hơn 40 khi qua Khởi hành và giá xây tăng 15%.', start: -40, build: -15 },
    { name: 'Lễ hội xúc xắc', detail: 'Tung đôi nhận thêm 45.', double: 45 },
    { name: 'Phiên chợ may mắn', detail: 'Rút Cơ hội nhận thêm 30.', chance: 30 },
    { name: 'Phát thưởng khu phố', detail: 'Mỗi người nhận 35 đầu lượt.', turn: 35 },
    { name: 'Cuối tuần ở Công viên', detail: 'Vật phẩm trong cửa hàng giảm giá 25%.', shop: 25 }
];

export const cityItems = [
    { id: 'insurance', name: 'Bảo hiểm tiền thuê', price: 100, detail: 'Giảm 50% khoản thuê tiếp theo.' },
    { id: 'key', name: 'Thẻ tháo khóa', price: 45, detail: 'Khi đang ở tù, chọn một người chơi khác vào tù thay bạn.' },
    { id: 'walk', name: 'Vé đi bộ', price: 90, detail: 'Thay lần tung xúc xắc bằng cách chọn tiến 3 ô hoặc lùi 4 ô.' },
    { id: 'permit', name: 'Phiếu xây dựng', price: 100, detail: 'Xây miễn phí ba cấp công trình theo luật xây. Mỗi cấp phải xây trên một ô đất khác nhau.' },
    { id: 'coupon', name: 'Phiếu mua đất', price: 80, detail: 'Giảm 35% giá mua trực tiếp kế tiếp.' },
    { id: 'refresh', name: 'Vé Roll lõi', price: 30, detail: 'Thêm một lần Roll trong một đợt chọn. Mỗi ván dùng được tối đa một vé.' },
    { id: 'dividend', name: 'Phiếu cổ tức', price: 90, detail: 'Nhận 30 cho mỗi nhà đang sở hữu và 50 cho mỗi khách sạn.' },
    { id: 'bailout', name: 'Quỹ khẩn cấp', price: 110, detail: 'Nhận 220 khi đang xử lý một khoản nợ.' },
    { id: 'policy', name: 'Bảo hiểm phá sản', price: 125, detail: 'Bật trước khi tung. Bảo hiểm chi tối đa 200 cho khoản thiếu kế tiếp.' },
    { id: 'bomb', name: 'BOM!', price: 50, detail: 'Đặt BOM vào ô đã chọn. Người đầu tiên dừng đúng ô này sẽ đứng yên và mất hai lượt kế tiếp.' },
    { id: 'third-die', name: 'Xúc xắc thứ ba', price: 60, detail: 'Tung thêm một xúc xắc trong lượt này và lượt kế tiếp. Hai xúc xắc đầu quyết định tung đôi.' }
];

export const cityBottomlessBagPrice = 80;

export const cityTraits = [
    { name: 'Mặt phố vàng', detail: 'Tăng 25% tiền thuê.', rent: 25 },
    { name: 'Quy hoạch tốt', detail: 'Giảm 25% chi phí xây.', build: 25 },
    { name: 'Hồ sơ tín dụng', detail: 'Thế chấp được thêm 20% giá gốc.', equity: 20 }
];

export const cityMissions = [
    { name: 'Sở hữu 3 nhà ga', check: 'stations', goal: 3, cash: 300 },
    { name: 'Sở hữu 2 nhóm màu hoàn chỉnh', check: 'groups', goal: 2, cash: 400 },
    { name: 'Sở hữu 10 căn nhà', check: 'houses', goal: 10, cash: 400 },
    { name: 'Tích lũy 3.000 tiền mặt', check: 'cash', goal: 3000, rarity: 2 },
    { name: 'Tung đôi 5 lần', check: 'pairs', goal: 5, cash: 250 },
    { name: 'Vào tù 3 lần', check: 'arrests', goal: 3, rarity: 1 },
    { name: 'Thu tổng cộng 2.000 tiền thuê', check: 'rents', goal: 2000, rarity: 2 },
    { name: 'Hoàn thành 3 giao dịch', check: 'trades', goal: 3, cash: 200 },
    { name: 'Sở hữu cả điện và nước', check: 'utilities', goal: 2, cash: 250 },
    { name: 'Hoàn thành 5 vòng bàn cờ', check: 'laps', goal: 5, rarity: 1 }
];

export const cityDuration = 45 * 60 * 1000;
export const cityDraftMinutes = [0, 4, 10, 17, 25, 34];
// Relative weights by draft, ordered from Common to Legendary.
const cityDraftRarityWeights = [
    [50, 50, 0, 0],
    [49, 44, 6, 1],
    [0, 74, 20, 6],
    [0, 43, 45, 12],
    [0, 26, 52, 22],
    [0, 0, 60, 40]
];

export function cityRandom(game, limit) {
    let seed = game.seed | 0;
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    game.seed = seed >>> 0;
    return game.seed % limit;
}

export function cityShuffle(game, choices) {
    for (let end = choices.length - 1; end > 0; end--) {
        const index = cityRandom(game, end + 1);
        [choices[end], choices[index]] = [choices[index], choices[end]];
    }
    return choices;
}

export function newCityRun(game) {
    game.run = { round: 1, acted: [], world: null, warning: null, nextWorld: null, shop: [], deadline: null, stage: 0,
        nextDraft: 0, nextDraftAt: null, draft: null };
    for (const player of game.players) {
        player.run = { character: null, upgrades: [], items: [], cooldown: 0, turns: 0, pairs: 0, arrests: 0,
            rents: 0, trades: 0, laps: 0, mission: null, missionChoices: [], completed: [], refreshes: 0, bonusRollUsed: false,
            discounts: [], insurance: false, policy: false, loan: null, rescued: false, bountyRound: 0,
            cores: {} };
    }
    game.phase = 'character';
    restockCityShop(game);
}

export function restockCityShop(game) {
    game.run.shop = cityShuffle(game, cityItems.map((_, id) => id)).slice(0, 4);
}

export function cityStat(game, seat, stat) {
    if (!game.run) return 0;
    const run = game.players[seat].run;
    const character = cityCharacters[run.character];
    const passive = character?.stat === stat ? character.amount : 0;
    return passive + (cityWorlds[game.run.world]?.[stat] ?? 0);
}

export function missionOptions(game, player, repeat = false) {
    const available = cityMissions.map((_, id) => id).filter(id => !player.run.completed.includes(id));
    const repeatable = repeat && !available.length ? cityMissions.flatMap((mission, id) =>
        typeof player.run[mission.check] === 'number' ? [id] : []) : [];
    player.run.missionChoices = cityShuffle(game, available.length ? available : repeatable).slice(0, 3);
}

export function draftCandidates(game, seat, round, eligible) {
    const run = game.players[seat].run;
    const lastRound = cityDraftMinutes.length - 1;
    const group = round < 2 ? 0 : round === lastRound ? 2 : 1;
    const weights = cityDraftRarityWeights[round];
    return cityUpgrades.map((entry, id) => ({ entry, id }))
        .filter(({ entry, id }) => weights[entry.rarity] > 0 && entry.availableFromDraft <= round &&
            (entry.pool === group || entry.rarity === 3 ||
                entry.rarity === 2 && (round === 1 && entry.pool === 1 || round === lastRound && entry.availableFromDraft === 2)) &&
            !run.upgrades.includes(id) && eligible(entry.id));
}

export function drawDraftCore(game, round, pool, preference) {
    const weights = cityDraftRarityWeights[round];
    const byRarity = weights.map((_, rarity) => pool.filter(({ entry }) => entry.rarity === rarity));
    const availableWeights = weights.map((weight, rarity) => byRarity[rarity].length ? weight : 0);
    let draw = cityRandom(game, availableWeights.reduce((total, weight) => total + weight, 0));
    let rarity = 0;
    while (draw >= availableWeights[rarity]) {
        draw -= availableWeights[rarity];
        rarity++;
    }
    const options = byRarity[rarity];
    const matching = preference ? options.filter(({ entry }) => preference(entry)) : options;
    const shortlist = matching.length ? matching : options;
    return shortlist[cityRandom(game, shortlist.length)].id;
}

export function draftOptions(game, seat, round, preferred, exclude = [], eligible = () => true) {
    const candidates = draftCandidates(game, seat, round, eligible);
    const middleDraft = round >= 2 && round < cityDraftMinutes.length - 1;
    const choices = [];
    const pickFor = middleDraft ? [
        entry => entry.stat.some(stat => preferred.includes(stat)),
        entry => entry.stat.every(stat => !preferred.includes(stat)),
        entry => entry.stat.some(stat => ['guard', 'turn', 'start', 'double', 'chance'].includes(stat))
    ] : [];
    for (let slot = 0; slot < 3 && choices.length < candidates.length; slot++) {
        const remaining = candidates.filter(({ id }) => !choices.includes(id));
        const unseen = remaining.filter(({ id }) => !exclude.includes(id));
        const pool = unseen.length ? unseen : remaining;
        choices.push(drawDraftCore(game, round, pool, pickFor[slot]));
    }
    if (middleDraft) cityShuffle(game, choices);
    return choices;
}
