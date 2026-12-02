# Nguồn mô hình 3D của Phố Việt

Các bộ dưới đây đều dùng giấy phép CC0 1.0. Mỗi thư mục giữ bản giấy phép của tác giả. Game phục vụ toàn bộ mô hình, buffer và texture từ cùng máy chủ.

| Thư mục | Bản phát hành | File sử dụng |
| --- | --- | --- |
| `kaykit-city` | [KayKit City Builder Bits Free 1.0](https://kaylousberg.itch.io/city-builder-bits) | `building_{A,B,D,F}_withoutBase` cho khu phố, `building_{C,E,G,H}_withoutBase` cho khách sạn, `bush`, `streetlight`, `road_straight`, `road_junction`, `car_{taxi,sedan,police,hatchback}`, `firehydrant`, `trafficlight_A`, `watertower`. Giữ từng cặp `.gltf` và `.bin` cùng `citybits_texture.png`. |
| `kenney-suburban` | [Kenney City Kit Suburban 2.0](https://kenney.nl/assets/city-kit-suburban) · [bản phát hành trên OpenGameArt](https://opengameart.org/content/city-kit-suburban) | `building-type-a.glb`, `building-type-j.glb` (biệt thự và nhà xây trên lô đất) và `Textures/colormap.png`. |
| `kenney-commercial` | [Kenney City Kit Commercial 2.1](https://kenney.nl/assets/city-kit-commercial) · [bản phát hành trên OpenGameArt](https://opengameart.org/content/city-kit-commercial) | `building-a.glb`, `building-c.glb` và `Textures/colormap.png`. |
| `quaternius-nature` | [Stylized Nature MegaKit (Standard) của Quaternius](https://quaternius.com) | Cây (`CommonTree_3–5`, `Pine_1/3/5`, `TwistedTree_1`), bụi, hoa, cỏ, nấm, đá và sỏi. |
| `quaternius-props` | [Fantasy Props MegaKit (Standard) của Quaternius](https://quaternius.com) | Sạp chợ, xe hàng, thùng, sọt, bàn ghế, cờ, xu vàng, rương, cuộn giấy, sách, lồng, xích, đuốc, bình gốm, cúp và chìa khóa vàng cho quân cờ. |

Mô hình Quaternius được xuất lại từ thư mục glTF của bộ gốc: bỏ normal map, dùng kênh đỏ của ORM làm ambient occlusion và thu nhỏ texture xuống 256–512 px để tải nhanh trên web. `Bush_Common` dùng texture lá xanh `Leaves_NormalTree_C.png` thay cho lá đỏ.

Các ô đặc biệt, dãy nhà phố, thủy đình, bệ quân cờ, nền lô đất và xúc xắc được dựng trong JavaScript. Three.js r179 và các addon được phục vụ từ `wwwroot/lib/three` theo giấy phép MIT tại đó.
