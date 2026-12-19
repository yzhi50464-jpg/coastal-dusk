# 暮岸兼容性检查

## v20 礁岸浪花与退水泡沫

- `node scripts/test-surf.cjs` 在简化岩岸上检查水花触发间隔、退水残沫、岩石边界、风力与潮池遮蔽。用每秒 15 帧及 60 帧的输入推进相同的场景时间，泡沫分布与飞沫触发结果一致。这项测试不测设备帧率。
- Windows Chrome 159 离线单文件版分别模拟 WebGL 1 缺少 32 位索引和 WebGL 2 缺少浮点颜色缓冲。两种环境下泡沫更新、暂停、继续、漫游与跳跃均通过。后者另测试了图形上下文丢失与恢复，恢复后泡沫继续更新，仍可起跳。未在手机真机和 Safari 上验证。

## v19 海浪与拍岸

2026-12-20 在 Windows 的 Edge 单文件版、均衡画质下检查海湾、露台、回望木屋和近岸特写，共 15 帧。固定时间对比微风、默认和较强海风下的水面起伏与碎沫，另用正常播放检查水面时钟前进、空格暂停与恢复。没有出现 WebGL 错误。

## 第一人称跳跃

2026-12-20 在 Windows 上检查了离线多文件版和单文件版。触屏由桌面浏览器模拟，手机真机和 Safari 尚未验证。

| 测试条件 | 结果 |
| --- | --- |
| Chrome 159.0.8154.112 多文件版、Edge 159.0.4402.72 单文件版 | 各通过 30 组界面和操作检查。七个机位下空格控制环境动画，漫游中空格起跳、`P` 暂停或恢复动画。验证了按住空格、空中再按、鼠标跟随、跨过门槛、台阶快走起跳、空中复位与退出。场景运行期间没有 HTTP 请求。 |
| 手机布局和多指操作 | 检查 320 至 844 CSS 像素的 9 种触屏布局。390 × 844 和 844 × 390 分别检查同时推摇杆、转头和跳跃。长按或空中再次触摸不会重复起跳。 |
| 实景落点 | 在 Chrome 多文件版中直接调用漫游控制器，按 1/120 秒取样，检查 748 次跳跃。覆盖两侧低礁、露台护栏、木屋玻璃、室内灯罩和花房出入口等位置。测试中未出现失去落脚面或穿入已登记障碍的情况。 |
| 回退和恢复 | Chrome 模拟 WebGL 1 缺少 32 位索引、WebGL 2 缺少浮点颜色附件，两者均可跳跃和落地。后一种配置还在半空主动丢失 WebGL 上下文，恢复后能落回原位并再次起跳。 |
| `node scripts/test-walk.cjs` | 简化地形下以每秒 15、30、60、120、144 帧输入，检查平地起跳高度、用时和距离。另检查低礁与高岩、转向、松键惯性、斜坡、水边、门梁和长帧碰撞。 |

## 主岸漫游与暖光

2026-12-20 在 Windows 桌面浏览器验证。单文件内嵌 27 段脚本、横竖屏封面和全部运行素材。本轮浏览器测试没有 HTTP 请求。

| 测试条件 | 结果 |
| --- | --- |
| Chrome 159.0.8154.112 多文件版、Edge 159.0.4402.72 单文件版，流畅档 | 两个版本各通过 41 组交互与布局检查。逐一从七个机位进入漫游并原位退出，另测键盘行走、拖动、鼠标跟随、失焦停止和复位。从窗景起步，直接前进穿过卧室移门，再后退回到卧室。 |
| 320 至 1181 CSS 像素 | 13 种宽度检查视角入口。桌面模拟触屏同时推动摇杆并转头，松开触点后停止移动。390 × 844 转到 844 × 390 时保留位置，320 × 655 可以点击退出。 |
| 实景地形与碰撞 | 对照场景真实高度、门洞和护栏，按小步长复核 10 条路径。露台起步的主环线正反向均约 140.7 个场景单位。7 处障碍、南北岸 50 条朝海路线和 6,000 次斜向移动通过检查。另有 `node scripts/test-walk.cjs` 使用简化的测试地面单独检查规则。 |
| Edge 单文件版，WebGL 2 HDR | 20 组操作与恢复检查。浏览器拒绝鼠标锁定后仍能拖动。进入漫游前的手动取景和缩放可恢复。模拟显卡上下文中断，恢复后位置与朝向不变，继续调整窗口大小、切换精细与流畅档，未出现 WebGL 错误。 |
| Chrome 单文件版，连续步行 | 从卧室按住前进键，通过模拟鼠标拖动转向。沿推荐路线去两处礁岸，穿过花房，绕过山脊后回到卧室。本次按住 `W` 约 74 秒，1,597 个路径采样点均到达，未直接改动相机位置。 |
| Chrome 模拟 WebGL 1 缺少 32 位索引、WebGL 2 缺少浮点颜色附件 | 两者都能直接渲染、步行并返回。后者在漫游中主动丢失和恢复 WebGL 上下文后仍能绘制和退出。旧版 Three.js 有弃用提示。WebGL 1 下个别纹理会自动缩小，小视口中建筑与树木轮廓的锯齿也更明显。 |
| Edge 多文件版，主岸地形 | 从入口以 0.52 个场景单位为采样间距，沿八个方向尝试步行。检查到 25,006 个连通落脚点，在其中复核林缘、岬角、山壁、长椅和潮池附近 15 个视角。这是离散抽样，并不保证每一处岩石缝隙都可通行。 |
| Edge 单文件版，精细档 | 七个机位、手机与桌面构图、夜色等共 13 组画面，另测海上回望、花房、松林、长椅和潮池等 9 个角度。验证了切换屋顶、玻璃反射、播放、船体和水面变换，未发现 WebGL 错误。 |

在本轮开发中，用同一台电脑、无头 Chrome、1280 × 720、流畅档、WebGL 2 HDR 下，从露台、卧室、海湾和林径进入漫游，反复小幅转头。每处按关闭、开启、开启、关闭的顺序测量移动时降低分辨率的效果，每轮预热后记录 20 帧。每次每种状态共 160 帧。开发中的一次对照测得平均帧间隔从 52.9 毫秒变为 39.1 毫秒。补齐近处树干、针叶和北墙后，在最终单文件上复测为 54.2 毫秒和 43.3 毫秒。两次对照均只切换移动时的场景分辨率策略。转头时画面细节会略软，四个位置停下后都恢复到正常绘制尺寸。数据只反映这台电脑的两次采样，不能代表其他机型或持续帧率。

浏览器首次准备几何、纹理和着色器可能需要数十秒。触屏由桌面浏览器模拟，未在手机真机或 Safari 上验证。以下为前序版本的记录。

## 木屋暖光与海岬

2026-12-20 在 Windows 桌面浏览器核对了本地网页版和离线单文件。保留七个机位，在直接渲染与 HDR 两条路径分别测试。

| 测试条件 | 观察结果 |
| --- | --- |
| Edge 159.0.4402.72，精细 | 离线版 13 组机位、夜色和横竖屏检查通过，俯瞰去顶和离开后恢复正常。玻璃在天色提交后更新一次，帆船变换和海水时间随播放更新。 |
| Edge，1898 × 856，精细 | 离线版另测 15 个角度，覆盖茶具、瓦顶、石堤、海湾和海上回望，未发现 WebGL 错误。海湾由 4,154,852 个三角形减至 3,717,118 个，绘制调用为 532 次。 |
| Edge，步道测量 | 沿入口石径取 1,065 个点，主线约 39.4 个场景单位，最大坡度约 23%。采样带没有测到挡路礁石。 |
| Chrome 159.0.8154.112，1280 × 720，WebGL 2 HDR | 从均衡到流畅、再回均衡和精细。海湾绘制均有输出，未发现 WebGL 错误。着色器程序链接调用累计数保持在 81。 |
| Chrome，模拟 WebGL 1 缺 32 位索引 | 露台和海湾直接渲染，场景中没有剩余的 32 位索引网格。 |
| Chrome，模拟 WebGL 2 缺浮点颜色附件 | HDR 关闭，露台与海湾仍有绘制输出。模拟丢失再恢复上下文，恢复后场景时间继续前进。 |

在同机无头 Chrome 各运行一次新旧多文件版，逐次统计浏览器的 `linkProgram` 调用。旧版首次从均衡切到流畅时新增 102 次链接，新版新增 0 次。从发出档位变更事件到下一个动画帧回调分别为 58,037 和 362 毫秒。这不代表实际帧率或所有设备的切换耗时。机器负载、驱动和缓存均可能影响数值，首次加载仍需要准备几何、纹理和着色器。手机尺寸和触摸由桌面浏览器模拟，未测手机真机和 Safari。

## 岩岸与林径

2026-12-20 在 Windows 上用浏览器打开离线单文件。横竖屏封面和 26 段脚本均已内嵌，脚本与源码一致。测试期间没有 HTTP 请求。

| 测试条件 | 结果 |
| --- | --- |
| Edge 159.0.4402.72，精细 | 七个预设机位、横竖屏、夜景和室内共 13 组画面通过。俯瞰时屋顶隐藏，离开俯瞰后恢复。检查范围从模拟触摸的 390 × 844 到 1852 × 868。 |
| Edge，天色和时间 | 松开天色滑块后玻璃反射更新一次。恢复播放时海面时间与场景同步，帆船倒影随船身变化，再按空格可暂停。 |
| Edge，1898 × 856，精细 | 19 组画面中有 14 组与修改前保持相同机位、天色和画质。从海上回望时，三角形数从 4,025,405 增至 4,074,236（约 1.2%），绘制调用从 432 增至 441。海湾机位三角形数从 4,108,705 增至 4,154,852（约 1.1%），绘制调用从 524 增至 532。 |
| Chrome 159.0.8154.112，WebGL 1，流畅 | 模拟没有 32 位索引扩展的浏览器，露台和海湾均可绘制，未使用 32 位索引。 |
| Chrome，WebGL 2，均衡 | 模拟缺少浮点颜色附件，关闭 HDR 后可绘制。模拟上下文丢失时出现提示，恢复后提示消失且重新绘制。 |
| Chrome，1898 × 856，流畅 | 从海湾拖到海上回望，保持相同视角播放约 0.6 秒后暂停。对比前后两帧，窗灯倒影与白沫均随波浪变化，屋顶基本不变。 |
| Chrome，自动画质 | 直接打开单文件，实测从默认露台点击海湾、拖动环顾、双击净览及按 Esc 返回均可用。此次测试中，画质从均衡降到了流畅。 |

自动画质下要留意初次加载和切换。用两个独立的无头 Chrome 会话各试一次，旧版和新版从打开到露台就绪分别约 34 秒和 33 秒。从海湾转到海上回望的测试步骤分别约 42 秒和 47 秒，包含截图、拖动、等待镜头稳定和自动降档。两版在这段操作中都有明显等待，这组数据无法单独估计降档耗时，也不足以判断性能变化。

另在源码版对林径的铺石段做几何抽查。沿路每 10 厘米取中线和左右各 37 厘米处的高度，共 1,065 个点，未发现高出设计路面 4 厘米以上的礁石。沿路还抽查了植被与岩块顶点，未发现伸入通道的情况。此项只检查几何位置，未模拟角色行走或碰撞。

旧版 Three.js 仍会报告接口弃用警告。WebGL 1 下另有扩展受限及纹理缩放提示。统计包含渲染通道，无法据此推算帧率。未测试手机真机或 Safari。

## 此前的暖光材质版兼容性检查

2026-12-19 在 Windows 桌面浏览器检查了离线版。测试时保留七个常用机位、原有画质选项和屋后花房。

| 测试条件 | 结果 |
| --- | --- |
| Edge 159.0.4402.72，精细 | 七个机位、夜景、俯瞰剖切与恢复共 13 组画面检查通过。宽屏最大 1852 × 868，最窄为模拟触摸的 390 × 844。单文件只请求自身。 |
| Edge 调整天色、暂停和恢复 | 调整天色并松手后玻璃反射更新一次。帆船倒影的坐标变换与船身同步，海面时间与场景一致。 |
| Edge 1852 × 868，精细，海湾 | 与上一版同机位相比，绘制三角形从 3,994,635 增至 4,108,705（约 2.9%），绘制调用从 513 增至 524。统计包含渲染通道，无法据此推算帧率。 |
| Chrome 159.0.8154.112，WebGL 1，流畅，禁用 32 位索引扩展 | 初测有一次启动超过 160 秒。改用固定上限的点光源循环后，一次计时从打开页面到首次读取绘制统计约 63 秒，复跑原测试通过。露台与海湾正常绘制，无 32 位索引。 |
| Chrome，WebGL 2，均衡，禁用浮点颜色附件 | 关闭 HDR 后正常绘制。模拟上下文丢失时出现提示，恢复后可继续绘制。 |

WebGL 1 仍会报告旧接口、受限扩展和纹理尺寸调整警告。启动时间受驱动、编译缓存和机器负载影响，旧设备首次加载仍可能较慢。未测试手机真机、Safari 或帧率。

## 此前的屋后林坡版兼容性检查

2026-12-19 在 Windows 桌面浏览器中复查了新增山坡、松林、花房与石阶的画面和降级路径。

| 测试条件 | 结果 |
| --- | --- |
| Edge 159.0.4402.72，精细，单文件 | 1488 × 936 下七个机位均可绘制，俯瞰时屋顶隐藏，切换后恢复。另检查了 1852 × 868、1366 × 768、1024 × 768 和模拟触摸的 390 × 844 海湾画面，以及夜色效果。单文件只请求自身。 |
| Chrome 159.0.8154.112，1852 × 868，精细，海湾机位 | 同一机位下，渲染三角形从 3,830,689 增至 3,994,635（约 4.3%），绘制调用从 484 增至 513。统计包含渲染通道，不能据此推算帧率。 |
| Chrome，WebGL 1 禁用 32 位索引扩展 | 流畅档正常绘制，无 32 位索引。控制台有旧接口、扩展不可用和纹理尺寸调整的警告。 |
| Chrome，WebGL 2 禁用浮点颜色附件 | 均衡档关闭 HDR 后正常绘制。模拟上下文丢失并恢复后成功重绘。 |

上述检查未发现页面或 WebGL 错误。未测试手机真机、Safari 或帧率。

## 此前的海湾入夜版兼容性检查

以下记录来自 Windows 桌面浏览器本地文件测试，日期为 2026-12-19。七个机位覆盖海湾、露台、卧室、窗景、俯瞰、林径与书桌。

| 测试条件 | 结果 |
| --- | --- |
| Edge 159.0.4402.72，1488 × 936，精细，单文件 | 七个机位均有绘制输出。俯瞰时移除屋顶，切换后恢复。夜色露台和卧室、双击净览与切换均衡档通过。单文件只请求了自身。 |
| Chrome 159.0.8154.112，390 × 844，均衡，多文件 | 模拟触摸逐个切换七个机位，导航按钮全部在视口内且至少 44 × 44 CSS 像素。切到 844 × 390 横屏后书桌镜头、暂停与恢复正常。 |
| Chrome，单文件交互 | 拖动天色时延迟刷新玻璃反射，松手后仅补采一次。海风、声音、室内移动、复位通过。 |
| Chrome，限制 WebGL 1 并禁用 32 位索引扩展 | 流畅档露台正常绘制，无遗留 32 位索引。浏览器提示旧 API 和非二次幂纹理缩放警告。 |
| Chrome，WebGL 2 禁用浮点颜色附件 | 关闭 HDR 后直接绘制。触发上下文丢失、再恢复后成功重绘，场景时间继续推进。 |

上述浏览器检查均未发现 WebGL 错误或外部资源请求。移动视口由桌面浏览器模拟。未覆盖手机真机、Safari 和不同显卡的帧率。加载时显示实景封面，首次准备材质与光影的等待时间取决于硬件。

## 上一版验收记录

以下保留五机位版本的历史测试条件与统计，供查阅改版前的实现。

### Local verification — 2026-12-03

Chrome 158.0.8127.89 on Windows with Intel UHD Graphics rendered all five presets and switched among high, balanced and low. These are renderer counts at 960 × 640, DPR 1, in the terrace preset after shadows and reflections settled.

| Quality | Triangles before | Triangles after | Draw calls before / after |
| --- | ---: | ---: | ---: |
| High | 5,830,936 | 5,491,793 | 219 / 269 |
| Balanced | 5,830,936 | 4,750,523 | 219 / 269 |
| Low | 5,830,922 | 4,132,779 | 212 / 262 |

The updated scene includes the inland trail and headland village. Room, building and terrace batches now use separate bounds for culling, with 16-bit indices. The main sea mesh still uses 32-bit indices where supported. Chrome's WebGL 1 path was tested with the 32-bit extension disabled and rendered without indexed buffers of that type.

With the offline HTML opened directly from disk, dusk updates triggered zero reflection captures while dragging and one after release. The test also checked indoor movement and camera reset, surf audio parameter changes, the roof cutaway, and zero remote requests or GL errors. These triangle counts measure submitted work. Frame rates on other hardware were not measured.

## Original v18 verification — 2026-10-24

Tested with Chrome 155.0.8059.85 on this Windows computer, using an isolated headless browser and actual rendered framebuffers. Mobile dimensions and device-pixel ratios were emulated; these checks are not physical Android/iOS or Safari tests.

| Case | Actual result |
| --- | --- |
| High → balanced → low → high, via UI | Rendered nonempty frames, correct post-processing changes, no GL errors |
| 3840 × 2160 CSS, DPR 3, high | Drawing buffer 2149 × 1209 = 2,598,141 pixels; within the 2.6M budget |
| 844 × 390 landscape settings | Bounded, scrollable panel; quality selector reachable; overlapping view picker raised behind settings |
| WebGL 1 forced before initialization | Genuine WebGLRenderingContext; five views rendered; no HDR or PMREM; no GL errors |
| WebGL 1 with OES_element_index_uint denied | Four large meshes expanded to non-indexed buffers; zero remaining Uint32-indexed meshes; all five views rendered without GL errors |
| WebGL 2 with float-color extension denied | Direct rendering worked, no HDR/PMREM; no GL errors |
| Real WEBGL_lose_context loss and restore | Camera, view, paused time and dusk retained; environment rebuilt, glass recaptured, high-quality rendering recovered |

The final v18 seven-scenario run had zero browser exceptions/console errors and zero remote requests. Normal offline verification also checked layout bounds, a clear terrace doorway, all five views, roof restoration, night settings, audio, pointer drag and mobile two-finger pinch. The imported fern maps decoded at 1024 × 1024 and the two placed plants total 4,632 triangles.

Both scanned ledges retain UV/UV1/UV2, use Uint16 indices and total 21,998 triangles. Browser-decoded maps are 1024² diffuse, 512² normal and 512² packed ARM. Vertical rays found 27 exposed sample points across the two real meshes; all 27 corresponding cells were present in the baked shoreline mask. Actual transformed patch bottoms are Y=-0.42 and tops are about 1.126/0.956, clear of the cabin and deck. The distant crest canopy is 160 instances / 3,200 triangles / one draw batch, without shadow passes.

The final normal offline run reported 219 initial draw calls and 5,830,936 rendered triangles at high quality, including the scene's rendering passes; this is not an FPS measurement or a hardware-independent performance promise. Bedroom aisle remains 0.9132 scene units; twelve terrace-door ray probes were unobstructed. Water pixel differences stayed within one byte of temporal dither while paused, and changed substantially when advancing scene time. The final self-contained HTML was rendered and verified; both HTMLs also passed byte-content matching against every current runtime module.

The v18 rear envelope adds local cedar siding and a closed louvered rear gable, without changing light powers or furniture. Nine real ray probes hit the mountain-facing siding and five hit the rear gable in the merged rendered meshes. In plan view those five gable probes found no visible gable while all nine wall probes still hit; all gable hits returned after restoring the roof. Dedicated rear and shore camera screenshots supplement the five user views. The revised canopy retains two instance batches: 2,594 branches and 46,960 leaves, totaling 730,072 triangles (+6,300 versus v17), with zero exclusion-zone vertex intrusions. Two short shore spines reuse ten existing rocks; scanned ledges remain unchanged. Smaller gravel/barnacles reduce the shore-detail geometry from 28,904 to 24,536 triangles. New runtime code requires no additional browser extensions or external downloads.

The v17 wall lamps use regular MeshStandardMaterial, one FrontSide transparent sleeve per lamp, tone-mapped warm diffuse cores, and a power-of-two 64×128 linear intensity mask. No transmission, new shadow lights or HDR-only lamp shaders were introduced. Browser checks inspected real merged geometry/materials: two sleeves, 768 core triangles, finite positions and the expected weak falloff texture. The two existing wall-light world positions were unchanged. All 18 rail-lamp stations were unique and faced inward; actual diffuser vertices were only 0.006 scene units deep at the intended inner timber faces. Eleven rail point lights remain. Sheltered cedar surfaces retain their maps with local bump scales .0045/.005 and roughness .84/.86.

The minimum WebGL 1 path needs ANGLE_instanced_arrays and OES_standard_derivatives. Missing essential capabilities show a readable failure screen. The missing OES_element_index_uint path is now exercised in the seven-scenario run; expanding geometry costs more buffer memory than retaining indices. It is a functional fallback, not a promise that old GPUs will run at high frame rates. Frame rates remain device-dependent and are not certified by these checks.

The scene uses approximate real-time lighting and surf. Lower quality intentionally trades antialiasing, reflection resolution and contact shading for lower pixel and render-target cost. Auto mode uses capability/device hints and sustained frame timings; manual modes remain subject to hardware and pixel limits.
