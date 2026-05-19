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
│   ├── pages/
│   │   ├── scan/index.vue     # 设备扫描与连接
│   │   ├── print/index.vue    # 编辑打印 (画布编辑器)
│   │   └── history/index.vue  # 打印历史
│   ├── components/            # UI 组件
│   ├── composables/           # Vue 3 组合式函数
│   ├── services/              # 纯逻辑服务层
│   ├── store/                 # 响应式状态管理
│   └── utils/                 # 工具函数和常量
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

- **图片**: 从相册选取 → 自动缩放填满画布 → 拖拽移动 → 四角红色手柄缩放
- **文字**: 输入文字 → 字号/粗体/位置/对齐 → 添加到画布
- **AI 绘图**: 输入描述 → Pollinations.ai 生成 → 自动添加到画布
- **画笔**: 手指自由书写 → 笔画存储为矢量路径
- **贴纸**: 4 类 15+ 种内置贴纸 (形状/装饰/边角/表情)
- **删除**: 选中元素后删除

### 打印设置

| 控件 | 范围 | 说明 |
|------|------|------|
| 画质预设 | 标准/密集/加深/锐利/高对比 | 一键切换多参数 |
| 黑度阈值 | 100-150 | 越低越黑 |
| 画布高度 | 200-600 | 打印长度 |
| 深度 | -100 ~ +100 | 整体明暗偏移 |
| 对比度 | -100 ~ +100 | 黑白对比 |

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
2. **编辑内容**: 打印 Tab → 添加图片/文字/贴纸/AI 绘图/手绘
3. **调整布局**: 拖拽移动 → 四角手柄缩放 → 删除多余元素
4. **预览效果**: 点击"打印效果" → 查看黑白点图预览
5. **调整参数**: 画质预设/黑度阈值/深度/对比度/画布高度
6. **开始打印**: 点击"开始打印" → 进度条显示传输进度 → 打印完成自动出纸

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
