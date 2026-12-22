# 家庭吧台的素材与许可

## 声音

以下录音来自 Freesound。作者均以 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 公开原素材。站内只提供剪辑后的单声道 MP3。它们用来还原家用吧台的声音，并非 Kevin 这两台机器的现场录音。

| 文件 | 原素材与作者 | 处理 |
| --- | --- | --- |
| `ice.mp3` | [ahill86 的单块冰](https://freesound.org/people/ahill86/sounds/206160/) 和 [krakenkraft 的冰块与玻璃杯](https://freesound.org/people/krakenkraft/sounds/784031/) | 四次落冰分别对齐杯底、杯壁和已有冰块的碰撞，保留玻璃余响。轻碰成品使用同一段录音里的短响。 |
| `grind.mp3` | [C-V 的磨豆录音](https://freesound.org/people/C-V/sounds/508734/) | 选取启动、研磨和停机三段，转速旋钮同时改变播放速度和研磨时长。 |
| `extract.mp3` | [Cafezz 的咖啡机录音](https://freesound.org/people/Cafezz/sounds/333948/) | 分段剪辑，缩短到镜头长度。 |
| `water.mp3` | [edschaefer 的倒水录音](https://freesound.org/people/edschaefer/sounds/411438/) | 剪去开头和结尾的空白，淡入淡出。 |

[coffee-sound.js](../../scripts/coffee-sound.js) 通过 Web Audio 合成按键、旋钮、出券、盖章等声音。音频只在用户操作后加载。落冰录音不可用时保持静音。

## 器具与场景

- 家庭吧台和三杯成品的图像由 AI 生成。[coffee-scenes.js](../../scripts/coffee-scenes.js) 绘制落粉、萃取、蒸汽、液面、冰块运动和交互水波。咖啡券上的线描、纸张、条纹和印章由 [coffee-ticket.js](../../scripts/coffee-ticket.js) 绘制。
- [coffee-models.js](../../scripts/coffee-models.js) 使用参数化几何与程序纹理构建外观模型。银色磨豆机参照 [OPTION-O 的 LAGOM P80 产品图与材质说明](https://www.option-o.com/lagom-p80)。咖啡机的漆色、豆仓与木柄参照[绿款 KD-310GB 照片](../../images/coffee/equipment-kd310gb.jpg)，冲煮头和蒸汽组件参照[惠家产品图](https://www.wpmcoffee.com/products/kd-310gb)与[说明书的零件图及蒸汽操作页](https://www.wpmcoffee.com/cdn/shop/files/KD-310GB_EN_IB.pdf?v=1783479753)。
- 底部细网与密封圈参照[兼容分水网的照片](https://www.taouq.com/id-e6g0gqgcDtdJ6WAN8jt88Nuzt0-p3j775cRgy8DJ2MtA/)和[惠家密封圈资料](https://www.wpmcoffee.com/products/shower-head-seal)。网孔、锁槽、背板、活动角度和内部尺寸为外观示意。不同批次的器具和配件可能有差异。
- 两张器具封面与 `*-turn.webp` 都由同一套模型渲染。每张转台图含 24 个整机角度，另有 P80 的 3 个特写或 KD-310GB 的 5 个特写及拨杆下压视图。
- 本地 [Three.js r170](https://github.com/mrdoob/three.js/tree/r170) 和 [RoundedBoxGeometry](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/geometries/RoundedBoxGeometry.js) 遵循 [MIT 许可](vendor/three-LICENSE.txt)。后者的导入路径改为同目录的版本。仅在打开模型时加载。

## 北京咖啡地图

店名及单店链接由 Kevin 的 Apple 地图「咖啡地图」导出，快照日期为 2026-12-22。店名沿用收藏时的写法。地图标点取自合集地点链接，缺少有效地点链接的收藏仅提供北京范围的店名检索。收藏不代表到访或推荐，营业情况以地点页为准。

街区示意图使用 [Geofabrik 提供的北京数据](https://download.geofabrik.de/asia/china/beijing.html)。[beijing.json](beijing.json) 中的公园、水系、道路与地名来自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，该数据文件按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 共享。文件只包含分层简化的公共底图，不含个人收藏。各层路径使用 SVG 路径语法，坐标原点与比例见 [coffee-streets.js](../../scripts/coffee-streets.js)。页面无需定位权限，不请求第三方地图瓦片。
