# OWL Mini 蓝牙热敏打印机系统

## 项目简介

OWL Mini Printer 是一套完整的便携式蓝牙热敏打印解决方案，包含 **ESP32 固件**和 **uni-app 跨平台移动端**两个部分。用户可以通过手机小程序编辑图片、文字、贴纸，甚至使用 AI 生成图片，通过蓝牙发送到打印机输出。

---

## 项目结构

```
mini-printer-sys/
├── owl-printer-mini/          # ESP32 固件 (PlatformIO + Arduino)
│   ├── src/
│   │   ├── main.cpp           # 入口点
│   │   ├── owl_configs.h      # GPIO 引脚定义
│   │   ├── owl_printer.cpp    # 打印引擎核心 (环形缓冲区、状态机)
│   │   ├── owl_printer.h      # 打印机 API
│   │   ├── owl_tasks.cpp      # FreeRTOS 任务
│   │   └── drivers/           # 硬件驱动
│   │       ├── owl_adc.cpp    # ADC (温度、电压)
│   │       ├── owl_ble.cpp    # BLE GATT 服务
│   │       ├── owl_gpio.cpp   # LED、按键、缺纸检测
│   │       ├── owl_heater.cpp # 加热头控制
│   │       ├── owl_motor.cpp  # 步进电机
│   │       ├── owl_phead.cpp  # 打印头编排
│   │       └── owl_spi.cpp    # SPI 数据传输
│   └── platformio.ini         # PlatformIO 配置
│
├── owl-printer-mini-app/      # uni-app 移动端 (Vue 3)
│   ├── App.vue                # 根组件 + 全局样式
│   ├── main.js                # Vue 3 入口
│   ├── manifest.json          # 微信小程序配置
│   ├── pages.json             # 路由/TabBar 配置
│   ├── uni.scss               # 设计系统变量
│   ├── pages/
│   │   ├── scan/index.vue     # 设备扫描与连接
│   │   ├── print/index.vue    # 画布编辑器 + 打印 (核心)
│   │   └── history/index.vue  # 打印历史记录
│   ├── components/
│   │   ├── ConnectionStatus.vue  # BLE 连接状态指示
│   │   ├── DeviceCard.vue        # 蓝牙设备列表卡片
│   │   ├── EmptyState.vue        # 空状态占位
│   │   ├── ImagePicker.vue       # 相册/相机图片选择
│   │   ├── ImagePreview.vue      # 原图/打印效果切换预览
│   │   ├── PrintControls.vue     # 深度/对比度滑块 + 预设
│   │   ├── PrintProgress.vue     # 打印进度条 + 状态动画
│   │   └── StatusBadge.vue       # 连接状态徽章
│   ├── composables/           # Vue 3 组合式函数 (核心逻辑)
│   │   ├── useBluetooth.js       # BLE 适配器初始化 & 状态
│   │   ├── useCanvasEditor.js    # Canvas 元素 CRUD/触摸/命中检测
│   │   ├── useDeviceConnection.js # BLE 连接/断开/MTU 协商
│   │   ├── useDeviceDiscovery.js # BLE 扫描发现
│   │   ├── useDeviceStatus.js    # 设备状态轮询 (温度/电压/纸张)
│   │   └── usePrintPipeline.js   # 打印管线编排 (START→DATA→END)
│   ├── services/              # 纯逻辑服务层
│   │   ├── ai-image.js           # AI 图片生成 (Pollinations.ai)
│   │   ├── ble-adapter.js        # BLE 适配器封装
│   │   ├── ble-packets.js        # BLE 协议数据包构造
│   │   ├── composition.js        # 图片+文字合成渲染
│   │   ├── dithering.js          # 抖动算法 (Floyd-Steinberg/Atkinson/Jarvis)
│   │   ├── image-processor.js    # 完整图像处理流水线
│   │   ├── sticker-library.js    # 内置贴纸库 (形状/装饰/边角/表情)
│   │   └── text-renderer.js      # 文字转位图渲染
│   ├── store/                 # 响应式状态管理
│   │   ├── device.js             # 设备状态 (连接/扫描/遥测)
│   │   └── print.js              # 打印状态 (图片/设置/进度/历史)
│   ├── utils/                 # 工具函数
│   │   ├── constants.js          # BLE UUID/协议/尺寸/状态常量
│   │   ├── logger.js             # 分级日志
│   │   └── storage.js            # uni.storage 封装
│   └── static/icons/          # TabBar 图标
│
└── owl-printer-mini-client/   # 旧版微信小程序 (已弃用)
```

---

## 硬件规格

| 参数 | 值 |
|------|-----|
| MCU | ESP32 |
| 打印头分辨率 | 384 点/行 (48 字节) |
| 加热通道 | 6 个 (STB1-STB6) |
| 步进电机 | 4 相 8 步 |
| 温度检测 | NTC 热敏电阻 (B=3950, R25=30K) |
| 电池检测 | 12 位 ADC, 2 倍分压 |
| 缺纸检测 | GPIO 数字输入 |
| 状态指示 | 1 个 LED (常亮/慢闪/快闪) |
| 通信方式 | BLE (蓝牙低功耗) |

### GPIO 引脚定义

| 功能 | 引脚 |
|------|------|
| 电机 A+ | GPIO 23 |
| 电机 B+ | GPIO 21 |
| 电机 A- | GPIO 22 |
| 电机 B- | GPIO 19 |
| SPI SCK | GPIO 15 |
| SPI SDA | GPIO 13 |
| 数据锁存 | GPIO 12 |
| 加热通道 1-6 | GPIO 14, 27, 26, 25, 33, 32 |
| 加热电源使能 | GPIO 17 |
| 电池电压 ADC | GPIO 34 |
| 温度 ADC | GPIO 36 |
| 缺纸检测 | GPIO 35 |
| LED | GPIO 18 |
| 按键 | GPIO 5 |

---

## BLE 通信协议

### 服务 UUID

| 服务/特征值 | UUID |
|------------|------|
| 打印机服务 | `4e3eeda0-83bf-45d7-8707-769d6348411c` |
| 数据输入 (WRITE) | `4e3eedb1-83bf-45d7-8707-769d6348411c` |
| 状态报告 (READ/NOTIFY) | `4e3eedb2-83bf-45d7-8707-769d6348411c` |

### 数据包格式

```
┌─────────┬─────────┬─────────┬─────────┬──────────────────┐
│ magic[0]│ magic[1]│ magic[2]│  type   │    data[48]      │
│  'O'    │  'W'    │  'L'    │         │                  │
│  0x4F   │  0x57   │  0x4C   │         │                  │
└─────────┴─────────┴─────────┴─────────┴──────────────────┘
```

| 包类型 | type 值 | 长度 | 说明 |
|--------|---------|------|------|
| START | 0x01 | 4 字节 | 传输开始 (仅协议帧) |
| DATA | 0x02 | 52 字节 | 一行打印数据 (48 字节位图) |
| TEST | 0x03 | 1 字节 | 测试包 (填充整行) |
| END | 0xFF | 4 字节 | 传输结束 (触发打印) |

### 状态数据 (READ 响应)

`Float32Array[3]`: `[温度(°C), 电压(V), 缺纸(0=正常/1=缺纸)]`

---

## 固件参数配置

以下参数在对应的 `.cpp` 文件顶部通过 `#define` 定义，可根据需要调整：

### 打印速度相关 (`owl_motor.cpp`, `owl_heater.cpp`, `owl_phead.cpp`)

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `MOTOR_HOLD_TIME_US` | 800 µs | 电机每步保持时间，越小越快 |
| `STB_HEAT_TIME_US` | 1800 µs | 加热导通时间，越大越深 |
| `STB_COOLING_TIME_US` | 50 µs | 通道间冷却间隔 |
| 通道间延迟 | 100 µs | 分散峰值电流 |
| 行间恢复 | 800 µs | 电源恢复延迟 |

### 缓冲区 (`owl_printer.cpp`)

| 参数 | 值 | 说明 |
|------|-----|------|
| `MAX_NLINES` | 600 | 环形缓冲区行数 |
| `NBYTES_PER_LINE` | 48 | 每行字节数 |
| 每批打印行数 | 100 | 一次处理最多 100 行 |

### 空白出纸 (`owl_printer.cpp`)

打印完成后电机转 150 步（约 1cm 空白），方便撕纸。

---

## 移动端功能

### Tab 页面

| Tab | 功能 |
|-----|------|
| **设备** | 蓝牙扫描、设备列表 (RSSI 排序)、连接/断开、状态显示 |
| **打印** | 画布编辑器：图片、文字、AI 绘图、画笔、贴纸、打印 |
| **历史** | 打印记录 (缩略图、参数)、重新打印、删除 |

### 画布编辑器

画布尺寸固定宽 384px（硬件打印头宽度），高度可调 200-600px（卷纸可任意长）。

**元素类型**:

- **图片**: 从相册/相机选取 → 自动缩放到最佳尺寸 → 拖拽移动 → 四角红色手柄缩放 → "填满"按钮覆盖全画布
- **文字**: 输入文字 → 自动计算字号/换行 → 添加到画布 → 支持中英文混排
- **AI 绘图**: 输入描述词 → Pollinations.ai 免费生成 → 自动添加到画布 → 支持快速提示词模板 → 生成过程可取消
- **画笔**: 手指自由书写 → 笔画存储为矢量路径 → 支持缩放时等比缩放笔画粗细
- **贴纸**: 4 类 15+ 种内置贴纸 (形状/装饰/边角/表情) → Emoji + Canvas 绘制混合渲染

**交互模式**:

| 模式 | 说明 |
|------|------|
| 编辑模式 | 拖拽移动元素、四角缩放、选择/删除、画笔书写 |
| 打印效果 | 实时抖动预览 (Jarvis 算法)、拖拽图片调整打印区域、调节画质参数 |

**触摸处理**:
- Canvas 支持 `max-width: 100%` 自适应屏幕，X/Y 轴独立缩放系数确保触摸坐标精准映射
- 每次 touchstart 重新查询 `boundingClientRect` 避免布局变化导致偏移
- 画笔模式下禁用元素交互，笔画坐标实时转换后直接渲染到 Canvas

**缩放机制**:
- 工具栏 +/- 按钮：元素尺寸步进变化，画笔路径同步等比缩放
- 四角手柄拖拽：基于拖拽起点的原始状态计算缩放，避免累积误差

### 打印设置

| 控件 | 范围 | 说明 | 可见模式 |
|------|------|------|----------|
| 画布高度 | 200-600 (步进 50) | 打印长度，编辑/预览模式均可调 | 始终可见 |
| 画质预设 | 标准/密集/加深/锐利/高对比 | 一键切换黑度+锐化参数 | 仅预览 |
| 黑度阈值 | 100-150 | 越低越黑 (Jarvis 抖动阈值) | 仅预览 |
| 深度 | -100 ~ +100 | 整体明暗偏移 | 仅预览 |
| 对比度 | -100 ~ +100 | 黑白对比度调整 | 仅预览 |

### UI 布局

```
┌─ 连接状态 ─────────────────────────────┐
├─ AI 图片生成弹窗 (编辑模式，canvas 隐藏) ─┤
├─ Canvas 画布 (AI 弹窗打开时自动隐藏) ───┤
├─ 文字输入栏 (编辑模式) ──────────────────┤
├─ 工具栏: [图片][文字][AI][画笔][贴纸][删除] ─┤ ← 仅编辑模式
├─ 大小调整: [-] 120×80 [+] [填满] ────────┤ ← 仅编辑模式
├─ 贴纸弹窗 (编辑模式) ────────────────────┤
├─ 画布高度: 384 ──●── 600 ─────────────┤ ← 始终可见
├─ [编辑模式] [打印效果] ──────────────────┤
│  (预览模式时展开以下设置)                  │
├─ 画质预设: [标准][密集][加深][锐利][高对比] ─┤
├─ 黑度阈值: 120 ──●── 150 ─────────────┤
├─ Depth/Contrast 滑块 ───────────────────┤
├─ [开始打印] (已连接且有元素时显示) ────────┤
└────────────────────────────────────────┘
```

### 图像处理流水线

```
选图/编辑 → 384×N 画布渲染
  → 灰度转换 (ITU-R BT.601)
  → 对比度/深度调整
  → Unsharp Mask 锐化
  → Jarvis-Judice-Ninke 抖动 (12 像素误差扩散)
  → 位打包 (每行 48 字节)
  → BLE 发送 (15 并发块)
```

---

## 开发环境搭建

### 固件

```bash
cd owl-printer-mini

# 安装 PlatformIO (如未安装)
pip install platformio

# 编译
pio run

# 烧录到 ESP32
pio run --target upload

# 串口监视
pio device monitor
```

### 移动端

1. 安装 [HBuilder X](https://www.dcloud.io/hbuilderx.html)
2. 打开 `owl-printer-mini-app/` 项目
3. 配置 `manifest.json` 中的微信小程序 AppID
4. 运行 → 微信开发者工具

或在微信开发者工具中直接导入 `unpackage/dist/dev/mp-weixin/`。

---

## 使用流程

1. **连接打印机**: 设备 Tab → 扫描 → 找到 OWL-Printer-MINI → 点击连接
2. **编辑内容**: 打印 Tab → 添加图片/文字/贴纸/AI 绘图/画笔手绘
3. **调整布局**: 拖拽移动 → 四角手柄缩放 → 大小调整按钮 → 删除多余元素
4. **调整画布**: 拖动画布高度滑块 (200-600) 适配内容长度
5. **预览效果**: 点击"打印效果" → 查看 Jarvis 抖动黑白点图 → 可拖拽图片微调打印区域
6. **调优参数**: 画质预设/黑度阈值/深度/对比度 → 实时更新预览
7. **开始打印**: 点击"开始打印" → 传输进度条 → 打印完成自动出纸

## 关键设计决策

### Canvas 触摸坐标映射
- Canvas CSS 支持 `max-width: 100%` 适配不同屏幕宽度
- X/Y 轴使用独立缩放系数 (因 CSS 宽度被限制时高度不会等比缩放)
- 每次 touchstart 重新查询 `boundingClientRect` 避免布局变化导致坐标偏移

### AI 弹窗与原生组件层级
- 微信小程序中 `<canvas>` 为原生组件，始终渲染在普通 `<view>` 之上
- AI 图片生成弹窗打开时通过 `v-show` 隐藏 canvas，避免层级覆盖问题
- 弹窗使用 `position: fixed` 居中遮罩层，关闭后恢复 canvas 显示

### 画笔缩放
- 工具栏 +/- 按钮步进缩放：基于当前尺寸等比缩放路径坐标
- 四角手柄拖拽缩放：保存拖拽起点的原始路径快照，每次 move 从快照恢复后重新计算，避免连续触发导致的累积缩放误差

---

## 技术栈

| 层 | 技术 |
|----|------|
| 固件 | C++, PlatformIO, ESP32, Arduino Framework, FreeRTOS, NimBLE |
| 前端 | uni-app, Vue 3, Composition API, SCSS |
| 状态管理 | Vue 3 reactive (轻量级, 无 Pinia/Vuex 依赖) |
| 图像处理 | Canvas 2D, Floyd-Steinberg/Jarvis 抖动, Unsharp Mask |
| AI 绘图 | Pollinations.ai (免费, 无需 API Key) |
| 语音输入 | 系统键盘自带 (无需插件) |

---

## 许可

固件部分: GNU GPL v3

移动端: 未指定 (私有)
