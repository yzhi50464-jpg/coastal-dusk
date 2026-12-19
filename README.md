# 暮岸 · A quiet moment

一座临海木屋，两把藤椅，一壶热茶。太阳落下后，晚霞还映在海上，露台与卧室亮起暖灯。

《暮岸》是一个用 Three.js 搭建的可交互 3D 网页。你可以自由行走，穿过屋后的玻璃花房，沿着山脊松林回到海边。也可以切换七个机位，留在露台看海，或从上方俯看木屋。

![暮岸实机截图：露台茶桌、藤椅和暮色海面](docs/previews/preview-deck.png)

## 打开项目

[下载 v19 网页版](https://github.com/yzhi50464-jpg/coastal-dusk/releases/tag/v19) · [更新说明](CHANGELOG.md) · [海浪与漫游演示](https://github.com/yzhi50464-jpg/coastal-dusk/releases/download/v19/coastal-dusk-walk.mp4)

下载或解压项目后，用支持 WebGL 的 Chrome 或 Edge 打开根目录的 [index.html](index.html)。单文件版可以从对应版本的发布附件取得，或在本地运行构建命令生成 `offline/暮岸.html`。两种方式都可以离线运行。加载期间显示本场景横屏或竖屏的实拍封面，首帧就绪后自动进入实时三维画面。

## 沿主岸步行

点击底部的「漫游」或按 `F`，从当前机位附近的落脚点出发。海湾机位会把你放到木屋入口，俯瞰机位会把你带到露台门口。退出时回到进入前的机位。

初次体验可以按 `4` 切到窗景，再按 `F`。这时身后是床，面前是敞开的移门。按住 `W` 走到[露台茶桌前](docs/previews/preview-walk-door.png)，向右转身就能看到下楼的台阶。

| 设备 | 行走 | 跳跃 | 看向别处 | 回到起点 | 退出 |
| --- | --- | --- | --- | --- | --- |
| 电脑 | `WASD`，按住 `Shift` 快走 | 空格 | 鼠标拖动或开启「跟随鼠标」 | `R` 或回转箭头 | `Esc`、`F` 或「退出」 |
| 触屏 | 左下角摇杆 | 右下角「跳跃」 | 在画面右侧滑动 | 回转箭头 | 「退出」 |

要跨过一块较宽的低礁，先对准落点。电脑按住 `W` 和 `Shift`，再按空格。手机把摇杆推到边缘，同时点「跳跃」。起跳后可以调整方向，落地才能再跳。遇到低矮的门梁和吊灯时，能跳的高度会变小。漫游中按 `P` 可以暂停或恢复海浪等环境动画。

从卧室穿过敞开的移门，绕过茶桌走下露台。第一块木牌指向花房和松林。沿花房方向绕到柴架后，登上石阶，穿过玻璃花房，两侧松树间的小路会带你到观海长椅。继续沿着矮灯走，穿过松林再下坡，就会回到木屋。在花房石阶前拐向屋后，可以去北岸的潮池看海星和贻贝。从木屋入口沿海岸往南走，另有一条岔路通向南岸礁台。也可以离开步道走上缓坡，栏杆、深水和陡坡会限制通行。海对岸村庄、灯塔和帆船是远景。

[主岸步行图](docs/previews/preview-walk-map.png) · [沿途的花房](docs/previews/preview-walk-glass.png) · [北岸潮池](docs/previews/preview-walk-tide.png) · [长椅前的晚霞](docs/previews/preview-walk-vista.png) · [手机漫游](docs/previews/preview-walk-mobile.png)

## 七个视角

| 快捷键 | 视角 | 画面 |
| --- | --- | --- |
| `1` | 海岸全景 | 玻璃花房、岸边木屋、帆船和远岬灯塔。向左拖动可从海上回望 |
| `2` | 露台时光 · 默认 | 灯串下的茶具、藤椅上的披毯和海上新月 |
| `3` | 卧室与工作区 | 纸灯下的绗缝床被、流苏毯和海湾三联画 |
| `4` | 床边看海 | 透过窗框和帘子看露台与海平线 |
| `5` | 去屋顶俯视 | 移开屋顶、天花、吊灯与灯串，查看室内和露台布局 |
| `6` | 林间小径 | 沿屋后石径看柴架、长凳和藤蔓 |
| `7` | 书桌近景 | 曲面屏、音箱、机械键盘和玻璃侧板主机 |

[海岸全景](docs/previews/preview.png) · [海上回望](docs/previews/preview-shore.png) · [坡地花房](docs/previews/preview-hillside.png) · [屋后小径](docs/previews/preview-rear.png) · [卧室](docs/previews/preview-room.png) · [书桌](docs/previews/preview-desk.png) · [床边看海](docs/previews/preview-bedsea.png) · [俯视布局](docs/previews/preview-plan.png)

拖动环顾，滚轮缩放，触屏支持单指环顾和双指缩放。室内视角可用 `WASD` 移动，`R` 复位当前机位。七个机位下按空格暂停或恢复环境动画。双击画面或按 `H` 隐藏与恢复界面，`M` 切换海浪声。声音默认关闭，开启后会随风速和室内外位置变化。设置面板可调天色、海风和画质。

## 场景实现

- **暮色与海浪** — 涌浪带着晚霞的倒影拍向礁岸，帆船随浪起伏。想看浪花，可以从露台往下看，调高设置里的「海风」。如果海面静止，点右上角的播放键。系统启用「减少动态效果」时，场景会以暂停状态打开。
- **暖光与材质** — 串灯有独立灯丝和玻璃外罩，壁灯把藤椅的软影投到地毯上。室内的木纹、瓷器和绗缝棉被各有不同的反光。桌椅和床柜的接触阴影依据模型位置生成，流畅档也可见。
- **木屋与露台** — 杉木覆面、带釉色变化的弧瓦、绕藤的茶壶提梁和细瓷杯碟、清透玻璃、暖色灯笼和立体藤编都能从不同角度观察。从海面回望，露台的木柱和斜撑落在岩岸石墩上。
- **岸边石径** — 露台下的石阶通往林间，转弯处有低灯和绳栏。潮线边能找到藤壶、碎石和漂流木，再往上是草丛、野花和被风吹弯的松树。
- **屋后与远岬** — 沿柴棚旁的碎石路上行，经过长满野花的石阶，穿过摆满盆栽的玻璃花房。松林沿山坡延伸，对岸的石屋沿山坡错开，低处的石堤一路通往灯塔。竖屏海湾视角优先展示花房与木屋。
- **海景卧室** — 床品和家具是三维模型。床头暖灯、紫蓝电脑区、中央过道和通向露台的开口在七个视角中保持同一布局。
- **画质适配** — 自动、精细、均衡与流畅四档调整渲染分辨率、反射、阴影及后处理。流畅档在漫游持续掉帧时会暂时降低场景分辨率，站定后恢复。记录包含 WebGL 1 和缺少浮点渲染附件时的回退测试。参见 [兼容性记录](COMPATIBILITY.md)。

## 源码结构

| 文件 | 用途 |
| --- | --- |
| `index.html` / `style.css` | 页面入口、菜单与响应式界面 |
| `scene.js` / `sky.js` / `lighting.js` | 场景装配、天空与灯光 |
| `cabin.js` / `terrace.js` / `interior.js` | 木屋、玻璃反射、露台与卧室 |
| `bedding.js` / `workstation.js` / `joinery.js` | 床品、工作区、灯具及木作 |
| `craft.js` / `garden.js` / `harbour.js` | 露台织物、花园、帆船与海鸟 |
| `hillside.js` | 屋后松林、山脊着色与花房石阶路线 |
| `ocean.js` / `terrain.js` / `backshore.js` / `headland.js` | 海面、岩岸、屋后步道和远岬聚落 |
| `walk.js` / `controls.js` / `audio.js` | 步行地图、地面取高与碰撞、镜头输入和海浪声 |
| `quality.js` / `post.js` | 画质、图形能力检测和后处理 |
| `assets.js` / `softgoods.js` / `nature-assets.js` / `coast-assets.js` | 已内嵌的运行纹理和网格 |
| `assets/` / `models/` | 原始贴图、网页所用模型的制作源文件及来源记录 |
| `docs/previews/` / `scripts/build-offline.cjs` | 实机截图与离线单文件构建脚本 |

修改源码后，用 Node.js 检查步道接点和碰撞规则，再重新打包单文件。脚本只用 Node.js 内置模块和仓库里的 Three.js。

```sh
node scripts/test-walk.cjs
node scripts/build-offline.cjs
```

更多材质、坐标和渲染细节见 [技术说明](TECHNICAL.md)。

## 素材与许可

- 项目原创代码采用 [MIT 许可证](LICENSE)。
- Three.js 0.160.1 使用 MIT 许可，随项目附有 [许可证原文](vendor/LICENSE)。
- 两处扫描礁石和室内蕨类使用 Poly Haven 的 CC0 1.0 素材。作者、原件和转换方式见 [Coast Rocks 05](models/coast-rocks-05/README.md) 与 [Fern 02](models/fern-02/README.md)。
- 天空、岩石和木纹的生成记录见 [贴图记录](assets/GENERATED.md) 和 [杉木贴图记录](assets/TIMBER-PROMPT.md)。床品的制作源文件见 [软装说明](models/README.md)。

以上许可分别适用于所列组件与素材。
