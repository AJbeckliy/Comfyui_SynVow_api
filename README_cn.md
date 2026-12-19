中文 | [English](README.md)

# Comfyui_SynVow_api

ComfyUI 用于 SynVow 集成的自定义节点，支持账号登录、图像/视频/音频生成、提示词工具和透明 PNG 素材生成。

---

## 更新日志

### 2026-12-19

1. `SynVow Seedance` 节点，新增 `sd2.6-特惠版`和 `sd2.6-flash-特惠版`。
2. `SynVow Suno` 新增 `v6.1`模型。
3. 个人中心新增余额短信提醒。绑定手机号后可开启提醒、设置提醒额度或关闭提醒。

### 2026-12-15

`SynVow NanoBanana`（含三种批量节点）新增 `全能N3-低价`，支持 1K、2K、4K 文生图和图生图。。

### 2026-12-12

1、`SynVow NanoBanana`（含批量）新增 `全能N3-稳定`：生成 / 放大。  
2、`SynVow wan-video` 模型改为 `happywan-超惠`、`happywan-Prime-超惠`、`wan3.0-video-稳定`、`wan3.0-video-企业`。  
3、`SynVow 即梦`（含批量）新增 `即梦5.0-flash-企业`。  
4、`SynVow Doubao 语音` 新增 `seed-audio-1.5`：文生音频、多模态参考、音频分轨、视频翻配。  
5、`[荐]视频解析30+` 优先取 `data.url`。`主页解析` 增加最新作品、页码获取、区间获取，按模式显示对应参数。  
6、账号：充值记录增加开票；菜单增加邀请有礼。  
7、切模型或模式时，只显示当前用到的参数，节点高度跟着收；藏掉的参数会断开它自己的连线。

### 2026-11-23

1、`SynVow Seedance 2.5` 新增 `seedance-2-5-flash`，画质 `480p`、`720p`。`sd2.5-特惠版` 画质改为 `480p`、`720p`、`1080p`、`4k`支持。  
2、`SynVow Muse Video` 时长改为 2～10 秒，默认 5 秒。  
3、`PT2.6` 去掉 GIF模式。  
4、Gemini 去掉三个 2606模型，新增 `GM4-hydrogen-稳定`、`GM4-hydrogen-低价`、`GM3.8-flash-低价`、`GM3.5-flash-低价`。  
5、NanoBanana：`全能N2.1-特惠` 改为 `全能N2.1-低价`，2605 显示为低价，去掉 `全能N2-lite-2607`，新增 `全能N2-超惠`模型。  
6、`SynVow MAI-image` 新增 `MAI-image-2.7-稳定`、`MAI-image-2.7-flash-稳定`。  
7、消费记录弹窗更新。  
8、充值记录弹窗更新。  
9、新增 `主页解析`节点。  
10、`SynVow 视频预览` 支持多条路径预览，可上一条、下一条切换。  

### 2026-11-10

1、`SynVow Omni-Flash` 只保留 `omni-1.2-flash`，去掉旧模型。
2、`SynVow 即梦` 新增 `即梦5.5`。
3、`SynVow GPT-Image-2`（含批量）新增 `PT2.6-稳定`、`PT2.6-1k-企业`、`PT2.6-1k-低价`、`PT2.6-超惠`。
4、`SynVow LLM-Qwen` 新增 `qwen3.8-flash-稳定`。
5、新增 `SynVow Muse Video`：`muse-video-稳定`模型。

### 2026-10-28

1、去掉请求模型 `qwen3.8-max-稳定`、`GM3.7-flash-2606`、`GM3.6-flash-2606`、`PT5.5-企业`、`PT5.5-2606`、`PT5.4-2606`、`MiniMax-H3-低价`  
2、`sd2.5-特惠版`、`sd2.0-特惠版` 比例改为 `16:9`、`9:16`、`4:3`、`3:4`、`1:1`、`21:9`。`seedance-2.5`、`seedance-2.0`、`sd2.0-特惠版` 画质增加 `4k`。mini、fast 仍为 `480p`、`720p`；`sd2.5-特惠版` 仍只有 `720p`  
3、消费记录”增加「详情」栏，点击将详细提示token消耗。

### 2026-10-25

1、`SynVow GPT-Image-2`（含批量、产品六合一、Alpha）新增： `PT2.5-超惠`、`全能G2-超惠`模型；
2、消费记录新增：有资源时「资源<2h」为打开，「资源网址」复制全部地址；没有资源但有对话回复时，复制回复内容  
3、`SynVow Seedance 2.5` 新增： `sd2.5-特惠版`，比例仅 `16:9` / `9:16`，画质只有 `720p`，时长 4～30 秒。

### 2026-10-10

1、`SynVow NanoBanana`（含批量）新增 `全能N2.1-稳定`、`全能N2.1-官方`。  
2、新增 `SynVow MAI-image`（含批量）：`MAI-image-2.6-稳定`、`MAI-image-2.6-flash-稳定`，分辨率 `1K` / `2K`，最多 5 张参考图

### 2026-10-08

1、`SynVow NanoBanana`（含批量）新增 `全能N2.1-企业`  

### 2026-10-07

1、新增 `[荐]视频解析30+`节点，支持30+平台视频解析。  
2、`SynVow NanoBanana`（含批量）新增 `全能N2.1-特惠`

### 2026-09-27

1、`SynVow Gemini` 新增 `GM3.7-flash-2606` / `GM3.6-flash-2606`，去掉 `GM3.5-flash-2606`  
2、`SynVow 即梦`（含批量）去掉 `即梦5.0`，新增 `即梦5.0-flash`；分辨率增加 `1.5K`，输出可选 `png` / `jpeg`  
3、快速充值显示当前余额；近期活动放到支付方式上方；点微信支付或支付宝支付直接下单  

### 2026-09-22

1、个人中心展示账号角色（普通用户 / 企业用户 ）；  
2、`SynVow GPT-Image-2`（含批量、产品六合一、Alpha）`PT2.5-1k-企业` 支持背景透明

### 2026-09-17

1、`SynVow Gemini` 新增 `GM3.7-flash-稳定` / `GM3.8-flash-稳定`，去掉全部 Gemini 2605；去掉 `PT5.5-2605` / `PT5.4-2605`  
2、删除 `SynVow Seedance2.0 视频生成 (720P)`  
3、`SynVow Seedance` 新增 `sd2.0-特惠版`  
4、`SynVow Seedance 2.5` 去掉 `seedance-2.5-低价`；  
5、`SynVow MiniMax`（文生 / 首尾帧 / 多模态参考）新增 `MiniMax-H3-低价`；

### 2026-09-15

1、`SynVow GPT-Image-2 Alpha (T_batch)` 新增透明/不透明背景选择、分层质量自动路由和批量失败占位  
2、`SynVow 透明素材提示词生成器` 的参考图分层模式支持2～6层，由LLM规划完整画布坐标并生成精简提示词  
3、`SynVow 透明PNG保存预览` 保留模型返回的RGBA像素，按规划坐标归位；失败槽位使用黑图占位且不中断工作流  
4、新增 `SynVow PSD图层合成`：将最终PNG写入可编辑PSD，可选加入隐藏原图参考层  
5、不生成新蒙版，也不把原图像素重新贴回生成图层

### 2026-09-14

1、`SynVow NanoBanana`（含批量）比例选择更新。

### 2026-09-12

1、`SynVow Suno`新增suno6模型；支持生成/翻唱/延长模式；

### 2026-09-11

1、`SynVow GPT-Image-2`（含批量、产品六合一、Alpha）按 新增PT2.5-1K-企业、稳定、官方。  
2、新增背景透明支持(1k\稳定暂不支持)。

### 2026-09-10

1、`SynVow Omni-Flash` 新增 `omni-1.1-flash`；  
2、`SynVow GPT-Image-2`（含批量与产品六合一）新增 PT2.5：`PT2.5-1k-2609`/ `PT2.5-sunburst-2609` / `PT2.5-flare-2609`；企业 `PT2.5-sunburst-企业` / `PT2.5-flare-企业`

### 2026-08-25

1、`SynVow Seedance 2.5` 新增 `seedance-2.5-低价`：时长/分辨率同 2.5（4～30 秒，`480p`/`720p`/`1080p`），比例仅 `16:9` / `9:16`  
2、`SynVow Seedance` 去掉 `seedance2.0-全能` 及其模式 / 版本 / 4K 参数  
3、模型价格按标签筛选：可切文本/图像/视频/音频/解析/其它

### 2026-08-24

1、新增 `SynVow wan-video`（`wan3.0-video-wd` / 展示名 `wan3.0-video-稳定`）：文生视频，可选最多 9 张参考图、1 段参考视频、1 段参考音频；分辨率 `480P`/`720P`/`1080P`，画幅 `adaptive`/`16:9`/`4:3`/`1:1`/`3:4`/`9:16`，时长 2～30 秒

### 2026-08-23

1、新增独立节点 `SynVow LLM-Qwen` / `(T_batch)`：`qwen3.6-flash-稳定` / `qwen3.6-plus-稳定` / `qwen3.7-plus-稳定` / `qwen3.7-max-稳定` / `qwen3.8-max-稳定`  
2、`SynVow GPT 提示词生成` 新增 `(T_batch)`  
3、新增 `SynVow Doubao 语音`（`doubao-seed-audio-1.0`，wav/mp3，语速/响度/音高，最多 3 段参考音频）

### 2026-08-19

1、去掉 `gpt-5.5-2607` / `gpt-5.6-sol-2607`（PT2607），新增 `PT5.5-稳定`（请求 `gpt-5.5-稳定`）、`PT5.6-sol-稳定`（请求 `gpt-5.6-sol-稳定`）  
2、即梦 5.0 分辨率改为 `2K` / `3K` / `4K`，参考图最多 4 张  
3、新增独立节点 `SynVow GK2.0` / `(T_batch)` / `(I_batch)` / `(T_I_batch)`（`grok-image-2.0-wd`，比例、`2k`/`1k`，参考图最多 3 张）  
4、`SynVow Seedance 2.5` 画质增加 `1080p`

### 2026-08-17

1、新增独立节点 `SynVow Seedance 2.5`（，480p/720p，时长 4～30 秒）  
2、去掉 `seedance-2.0-face` / `seedance-2.0-fast-face`  
3、修复 `gpt-image-2-4k-qy` 文生图：无参考图时请求 `gpt-image-2-4k-qy-t2i`  
4、充值中心：增添更多挡位，自定义金额最低 5 rmb。  
5、个人中心：添加用户 ID、设置密码 / 修改密码、绑定邮箱。  
6、最新公告日期为本机当天时，「公告」按钮右上角显示红点；打开列表后红点暂时去掉。  
7、图像/视频/音频上传功能修改。

### 2026-08-06

1、新增 `SynVow MiniMax 文生视频` / `SynVow MiniMax 首尾帧视频` / `SynVow MiniMax 多模态参考视频`（模型 `MiniMax-H3`，分辨率 `2K`，时长 4～15 秒）  
2、修复 `gpt-image-2-4k-qy` 模型文生图问题。  
3、悬浮菜单新增「公告」按钮。

### 2026-08-03

1、即梦新增 `即梦5.0-pro`；  
2、新增 `SynVow GK1.5` / `(T_batch)` / `(I_batch)` / `(T_I_batch)`，请求模型为 `grok-image-1.5-稳定`  
3、新增 `SynVow 悠船 文生图`、`SynVow 悠船 多图融合`、`SynVow 悠船 图像编辑`  
4、GPT-Image-2 新增 `gpt-image-2-1k-qy` / `gpt-image-2-4k-qy`；1K 模型固定按 1K 请求，4K 模型支持 1K / 2K / 4K，速度快，价格实惠。  
5、NanoBanana 新增 `nanobanana2-qy` / `nanobananapro-qy`；速度快，价格实惠。  
6、`SynVow Seedance2.0 视频生成 (720P)` 修复。  
7、登录 / 注册支持手机号与邮箱双通道  
8、Gemini 新增 `gemini-3.5-flash-lite-稳定` / `gemini-3.6-flash-稳定`  
9、GPT 新增 `gpt-5.5-2607` / `gpt-5.6-sol-2607`

### 2026-07-22

1、新增 `SynVow Seedance`（`/image/edit`：全能 / mini / face / 分辨率 / 编辑 / 延长）  
2、**保留**旧接口节点 `SynVow Seedance2.0 视频生成 (720P)`（`/video/generate`，实际模型 `seedance_2_720p`）  
3、新增 `SynVow Grok Video`（`grok-1.5-video`）  
4、新增 `SynVow Omni-Flash`（`Omni-Flash-Ext` / `omni-flash-preview`）  
5、新增 `SynVow Veo31`（`veo3.1`）  
6、新增 `SynVow Suno 灵感模式` / `SynVow Suno 自定义模式`（`suno5.5`）  
7、视频节点输出 ComfyUI `VIDEO`；Suno 输出 `AUDIO` 及路径/链接/歌词  
8、短视频解析模型对齐：抖音 / 小红书 / 视频号 / bilibili / YouTube  
9、新增 `SynVow 即梦` / `(T_batch)` / `(I_batch)` / `(T_I_batch)`（模型 `即梦5.0`，分辨率 `2K`/`3K`）  
10、GPT-Image-2 新增 `gpt-image-2-2607`；NanoBanana 新增 `nano-banana-2-lite-2607`  
11、新增 `SynVow GPT-Image-2 产品六合一`：产品精修、产品融入场景、模糊图片高清、移除物品、蒙版引导产品功能科技光效和扩图  
12、新增 **一镜到底提示词工作流（测试版 / Beta）**：人物设定、场景设定、路线分镜和 Seedance LLM 提示词编译器  
13、一镜到底当前为测试版本，提示词结构、节点参数和输出效果后续会根据实际测试继续调整  
14、提交/轮询/下载/上传公共逻辑收敛到 `media_common.py`  
15、删除重复下载重试与重复的 `IS_CHANGED` 实现  
16、新视频/音频节点已注册取消轮询按钮

### 2026-07-01

1、`SynVow 透明素材提示词生成器`：按场景生成可复用透明素材提示词  
2、`SynVow GPT-Image-2 Alpha (T_batch)`：URL 直出透明 PNG 生成（提示词列表批量）  
3、`SynVow 透明PNG保存预览`：按原始 URL 保存 RGBA PNG，保留真实透明通道；空 URL 或下载失败时用黑图占位并继续工作流

### 2026-06-30

1、**代码清理**：删除无用/重复/失效代码，统一逻辑，行为保持不变  
2、删除失效的模型池筛选脚本、孤立的后端接口及相关死代码  
3、音视频加载、分页样式、时间/请求工具等重复逻辑统一收敛  
4、GPT-Image-2 新增 `gpt-image-2-官方` 模型，图像输入扩展至 9 张  
5、Gemini 模型列表与默认模型对齐  
6、模型价格弹窗改为卡片网格样式，显示名只取真实模型名  
7、**修复消费记录"资源"打开**：按模型类型（图/视/音）正确解析链接，修复视频、音频记录取不到链接的问题

### 2026-06-23

1、**集成 YMAI 提示词节点**：新增 `YM-爆款封面`、`YM-故事板`、`YM-人物情绪`、`YM-角色卡`，复用 SynVow 登录与接口，无需额外配置

### 2026-06-01

1、**新增模型 `nano-banana-2-低价`、`nano-banana-pro-低价`**（NanoBanana 系列节点：单图生成、T_batch、I_batch、TI_batch）  
2、低价版采用 `ratio` / `resolution` / `files` 请求结构，结果从 `result.url` 解析

### 2026-05-29

1、**新增模型 `gpt-5.5-2606`、`gpt-5.4-2606`**（SynVow GPT 提示词生成、GPT-Image-2 文生图提示词控制器、图生图提示词控制器）  
2、默认模型更新为 `gpt-5.5-2606`  
3、**新增模型 `gemini-3.1-flash-2606`、`gemini-3.5-flash-2606`、`gemini-3.1-pro-2606`、`gemini-3-pro-2606`**（SynVow Gemini 提示词生成、🛒 电商详情页提示词生成器、GPT-Image-2 文生图提示词控制器、图生图提示词控制器）  
4、Gemini 节点及电商详情页提示词生成器默认模型更新为 `gemini-3.1-flash-2606`

### 2026-05-20

1、**新增 `短视频解析` 节点**（`💫SynVow_api/api/视频` 分类）  
2、输入抖音分享链接或含链接的文本，自动提取 URL，调用 API 返回无水印直链并下载至本地  
3、**新增模型 `gemini-3.5-flash-2605`**（Gemini 节点、电商提示词生成器、GPT-Image-2 提示词优化器）  
4、**GPT-Image-2 提示词优化器** 补入模型 `gemini-3.1-flash-2605`  
5、**参考图提示词优化器** 补入模型 `gemini-3.1-flash-2605`、`gemini-3.5-flash-2605`

### 2026-05-18

1、**新增 `SynVow 阿里云OSS上传` 节点**（`💫SynVow_api/OSS` 分类）  
2、将单张图像上传至阿里云 OSS，输出公网访问 URL  
3、**新增 `图像列表数量校验` 节点**（`💫SynVow_api/Image` 分类）  
4、校验 2~5 组图像列表数量是否一致，不一致则报错阻断流程  
5、**电商详情页提示词生成器** 新增 `prompts_count` 输出端，输出实际生成的提示词条数  
6、**文本停留编辑器** 删除无用 `seed` 参数  
7、**新增 `运行索引计数器` 节点**（`💫SynVow_api/Utils` 分类）  
8、每次运行自动自增输出当前索引，点击运行时自动归零  
9、**`图像列表组合器`** 支持列表输入，自动展开 batch 和列表为单张顺序输出  
10、**新增 `SynVow Gemini 提示词生成 (T_batch)` 节点**（`💫SynVow_api/api/文本` 分类）  
11、接收 `prompts_list` 文本列表，对每条 prompt 并发调用 Gemini，输出结果列表  
12、**新增模型 `gemini-3.1-flash-2605`**（Gemini 节点、电商提示词生成节点）

### 2026-05-17

1、新增模型 `gpt-image-2-稳定`（GPT-Image-2 系列节点）  
2、新增模型 `nano-banana-2-稳定`、`nano-banana-2-官方`、`nano-banana-pro-稳定`、`nano-banana-pro-官方`（NanoBanana 系列节点）

### 2026-05-15

1、**新增 `字符串范围提取器` 节点**（`💫SynVow_api/Text` 分类）  
2、支持普通标记模式（`{|}`）和 JSON 字段提取模式（`{[字段名]}`）  
3、输出匹配片段列表，支持按索引取单条或全部输出  
4、**新增 `列表批次转换器` 节点**（`💫SynVow_api/Text` 分类）  
5、将多行文本或 JSON 数组按 `batch_size` 分组，组间以 `---` 分隔输出  
6、**新增 `提示词范围选择器` 节点**（`💫SynVow_api/Text` 分类）  
7、按起始/结束索引从文本列表中选取子集，超出范围自动截断  
8、**新增 `提示词选择器` 节点**（`💫SynVow_api/Text` 分类）  
9、按索引从文本列表中选取单条文本，越界时自动返回最后一条  
10、**新增 `TXT文件加载器` 节点**（`💫SynVow_api/Text` 分类）  
11、按路径读取一个或多个 TXT 文件，支持 `file_index` 指定单文件  
12、**新增 `文件夹扫描器` 节点**（`💫SynVow_api/Utils` 分类）  
13、递归扫描文件夹，输出路径列表和数量  
14、支持 `file_type` 过滤：`all` / `images` / `txt` / `video` / `audio`  
15、支持自然序、时间序多种排序方式及最大深度限制  
16、**新增 `批次图像加载器` 节点**（`💫SynVow_api/Image` 分类）  
17、按批次索引从文件夹加载图像，输出张量、数量及文件名列表  
18、**新增 `文件夹图像列表加载器` 节点**（`💫SynVow_api/Image` 分类）  
19、按组索引从文件夹加载图像列表，输出图像列表、文件名列表、总组数、当前组帧数  
20、**新增 `图像范围选择器` 节点**（`💫SynVow_api/Image` 分类）  
21、按起始/结束索引从图像列表或批次中选取范围内的图像  
22、**新增 `图像列表组合器` 节点**（`💫SynVow_api/Image` 分类）  
23、将最多 10 张图像输入按顺序组合为图像列表  
24、**新增 `图像加载器` 节点**（`💫SynVow_api/Image` 分类）  
25、加载单张图像，额外输出文件名、完整路径、所在文件夹路径及 mask

---

## 节点列表

### 💫SynVow_api/api/图像

| 节点名称 | 模型 | 描述 |
|----------|------|------|
| SynVow NanoBanana | 全能N3 / 全能N2 / 全能Npro | 文生图、图生图。全能N3-稳定可放大、背景透明，最高 8K |
| SynVow NanoBanana (T_batch) | nanobanana | 批量文生图 |
| SynVow NanoBanana (I_batch) | nanobanana | 批量图生图 |
| SynVow NanoBanana (T_I_batch) | nanobanana | 文生图 + 图生图混合批量 |
| SynVow MAI-image | MAI-image-2.6 / MAI-image-2.7 | 文生图·图生图（1K/2K，最多 5 张参考图） |
| SynVow MAI-image (T_batch) | MAI-image-2.6 | 提示词列表批量 |
| SynVow MAI-image (I_batch) | MAI-image-2.6 | 提示词 × 多组图批量 |
| SynVow MAI-image (T_I_batch) | MAI-image-2.6 | 提示词与图像组配对批量 |
| SynVow 即梦 | 即梦5.5-稳定 / 即梦5.0-pro-稳定 / 即梦5.0-flash-稳定 / 即梦5.0-flash-企业 | 文生图·图生图；5.5 可选背景 |
| SynVow 即梦 (T_batch) | 同上 | 提示词列表批量 |
| SynVow 即梦 (I_batch) | 同上 | 提示词 × 多组图批量 |
| SynVow 即梦 (T_I_batch) | 同上 | 提示词与图像组配对批量 |
| SynVow GK1.5 | grok-image-1.5-稳定 | 文生图·图生图（最多 1 张参考图） |
| SynVow GK1.5 (T_batch) | grok-image-1.5-稳定 | 提示词列表批量 |
| SynVow GK1.5 (I_batch) | grok-image-1.5-稳定 | 提示词 × 图像列表批量 |
| SynVow GK1.5 (T_I_batch) | grok-image-1.5-稳定 | 提示词与图像配对批量 |
| SynVow GK2.0 | grok-image-2.0-wd | 文生图·图生图（比例、2k/1k，最多 3 张参考图） |
| SynVow GK2.0 (T_batch) | grok-image-2.0-wd | 提示词列表批量 |
| SynVow GK2.0 (I_batch) | grok-image-2.0-wd | 提示词 × 图像列表批量 |
| SynVow GK2.0 (T_I_batch) | grok-image-2.0-wd | 提示词与图像配对批量 |
| SynVow 悠船 文生图 | Midjourney_文生图 | 文生图（支持 oref/sref/dref） |
| SynVow 悠船 多图融合 | Midjourney_多图融合 | 2–4 张图融合 |
| SynVow 悠船 图像编辑 | Midjourney_图像编辑 | 单图编辑（支持 oref/sref/dref） |
| SynVow GPT-Image-2 | gpt-image-2 | 文生图·图生图 |
| SynVow GPT-Image-2 (T_batch) | gpt-image-2 | 批量文生图 |
| SynVow GPT-Image-2 (I_batch) | gpt-image-2 | 批量图生图 |
| SynVow GPT-Image-2 (T_I_batch) | gpt-image-2 | 文生图 + 图生图混合批量 |
| SynVow GPT-Image-2 Alpha (T_batch) | gpt-image-2 / 2.5 | URL 直出 PNG，可选择透明或不透明背景 |
| SynVow PSD图层合成 | 本地处理 | 将RGBA PNG合成为带独立像素图层的PSD文件 |
| SynVow GPT-Image-2 产品六合一 | gpt-image-2 | 产品精修 / 融入场景 / 高清 / 移除 / 光效 / 扩图 |

### 💫SynVow_api/api/视频

| 节点名称 | 模型 | 描述 |
|----------|------|------|
| SynVow wan-video | happywan-超惠 / happywan-Prime-超惠 / wan3.0-video-稳定 / wan3.0-video-企业 | 文/图/视频/音频参考生视频；超惠最长 45 秒，可到 4k |
| SynVow Seedance | sd2.6-特惠版 / sd2.6-flash-特惠版 / seedance-2.5 / seedance-2-5-flash / sd2.5-特惠版 / seedance-2.0 / seedance-2.0-mini / seedance-2.0-fast / sd2.0-特惠版 | 2.0 支持 9 张参考图、4～15 秒。2.5 和 2.6 支持 4～30 秒，最多 21 张参考图，2.6 Flash 最多 9 张。默认使用 sd2.6-特惠版。 |
| SynVow Grok Video | grok-1.5-video | 文/图生视频（最多 6 张参考图） |
| SynVow Omni-Flash | omni-1.2-flash | 图/视频参考生视频，时长 3～15 秒 |
| SynVow Muse Video | muse-video-稳定 | 最多 9 张参考图，时长 2～10 秒，720p |
| SynVow Veo31 | veo3.1 | 文/图生视频（最多 2 张参考图，1080p） |

### 💫SynVow_api/api/解析

| 节点名称 | 模型 | 描述 |
|----------|------|------|
| [荐]视频解析30+ | jiexi30+ | 30+ 平台无水印下载，多条链接输出列表，每 2 秒最多 5 个 |
| 主页解析 | dyshow | 最新作品 / 页码获取 / 区间获取，`works` 为作品链接列表 |

### 💫SynVow_api/api/音频

| 节点名称 | 模型 | 描述 |
|----------|------|------|
| SynVow Suno | v6.1 / v6 | 生成 / 翻唱 / 延长，灵感或自定义（输出 `AUDIO`） |
| SynVow Doubao 语音 | seed-audio-1.5 / doubao-seed-audio-1.0 | 1.5：文生、多模态参考、分轨、视频翻配；1.0 最多 3 段参考音频 |

### 💫SynVow_api/api/文本

| 节点名称 | 模型 | 描述 |
|----------|------|------|
| SynVow Gemini 提示词生成 | gemini-* | 通过 Gemini 生成提示词 |
| SynVow Gemini 提示词生成 (T_batch) | gemini-* | 提示词列表批量 |
| SynVow GPT 提示词生成 | gpt-* | 通过 GPT 生成提示词 |
| SynVow GPT 提示词生成 (T_batch) | gpt-* | 提示词列表批量 |
| SynVow LLM-Qwen | qwen3.* | 通过 Qwen 生成提示词（最多 10 张参考图，可选视频） |
| SynVow LLM-Qwen (T_batch) | qwen3.* | 提示词列表批量 |
| GPT-Image-2 文生图提示词控制器 | gemini-* / gpt-* | 通过 LLM 优化图像生成提示词 |
| 图生图提示词控制器 | gemini-* / gpt-* | 参考图提示词优化 |
| 🛒 电商详情页提示词生成器 | gemini-* | 多屏电商详情页提示词生成，支持产品参考图与风格参考图 |
| GPT-image2详情页规划 | gemini-* | 规划长卷详情页叙事与视觉母版 |
| GPT-image2详情页结构 | gemini-* | 将叙事 JSON 转为分屏结构蓝图 |
| GPT-image2详情页批量提示词 | gemini-* | 生成批量 GPT-image2 提示词列表 |
| 详情页图像列表顺序拼接长图 | — | 按列表顺序纵向拼接长图 |
| SynVow 透明素材提示词生成器 | gemini-* | 生成透明 PNG 素材提示词与素材规划 |
| 一镜到底-人物设定提示词 | — | 一镜到底人物设定（测试版） |
| 一镜到底-场景设定提示词 | — | 一镜到底场景设定（测试版） |
| 一镜到底-路线分镜提示词 | — | 一镜到底路线分镜（测试版） |
| 一镜到底-Seedance提示词编译器（LLM） | — | 一镜到底 Seedance 提示词编译（测试版） |

### 💫SynVow_api/api/文本 - YM 提示词节点

| 节点名称 | 模型 | 描述 |
|----------|------|------|
| YM-爆款封面 | SynVow 文本/多模态模型 | 根据标题、主题和可选参考图生成封面设计提示词 |
| YM-故事板 | SynVow 文本/多模态模型 | 根据脚本生成分镜表提示词和分镜视频提示词 |
| YM-人物情绪 | SynVow 文本/多模态模型 | 根据人物图片和情绪方向生成视频提示词 |
| YM-角色卡 | SynVow 文本/多模态模型 | 生成人物三视图、面部三视图、面部增强三视图、服装参考或角色卡提示词 |

### 💫SynVow_api/Text

| 节点名称 | 模型 | 描述 |
|----------|------|------|
| 文本停留编辑器 | — | 工作流执行中弹出交互式文本列表编辑界面 |
| SynVow 文本分割 | — | 按分隔符切分文本，输出单条与列表 |
| 文本重复 | — | 将文本重复输出 N 次 |
| 字符串范围提取器 | — | 按标记或 JSON 字段提取文本片段 |
| 列表批次转换器 | — | 将文本列表按批次大小分组输出 |
| 提示词范围选择器 | — | 按索引范围从文本列表选取子集 |
| 提示词选择器 | — | 按索引从文本列表选取单条文本 |
| TXT文件加载器 | — | 按路径读取一个或多个 TXT 文件 |

### 💫SynVow_api/Image

| 节点名称 | 模型 | 描述 |
|----------|------|------|
| 批次图像加载器 | — | 按批次索引从文件夹加载图像 |
| 文件夹图像列表加载器 | — | 按组索引从文件夹加载图像列表 |
| 图像范围选择器 | — | 按索引范围从图像列表选取子集 |
| 图像列表组合器 | — | 将最多 10 张图像组合为图像列表 |
| 图像加载器 | — | 加载图像并输出文件名、路径、mask |
| SynVow 透明PNG保存预览 | — | 按原始 URL 保存 RGBA PNG 并预览 |

### 💫SynVow_api/Utils

| 节点名称 | 模型 | 描述 |
|----------|------|------|
| 文件夹扫描器 | — | 扫描文件夹输出路径列表，支持图片/视频/音频/TXT 过滤 |
| 加载视频（输出路径） | — | 加载视频文件并输出路径 |
| 加载音频（输出路径） | — | 加载音频文件并输出路径 |
| SynVow 视频预览 | — | 预览本地路径列表，多条可切换 |

---

## 安装

需要上传本地参考图、视频或音频的节点会先将素材上传至 RunningHub，再把资源地址提交给 SynVow。

1. 将仓库克隆至 ComfyUI 的 `custom_nodes` 目录：

   ```bash
   cd ComfyUI/custom_nodes
   git clone https://github.com/AJbeckliy/Comfyui_SynVow_api.git
   ```

2. 重启 ComfyUI。
3. 点击菜单栏 SynVow 图标，使用 SynVow 账号登录。

---

## 依赖

- Python `requests`、`aiohttp`、`Pillow`、`numpy`（ComfyUI 环境通常已自带）

---

## 使用方法

1. 点击菜单栏 SynVow 图标登录。
2. 将所需节点添加到工作流。
3. 连接输入并运行，视频/图片保存到配置的输出路径。

---

## License

MIT

YMAI 节点已融合进现有 SynVow API 项目结构。节点代码位于 `py/api/ymai_*.py`，提示词资源位于 `py/prompts/ymai_*`。
