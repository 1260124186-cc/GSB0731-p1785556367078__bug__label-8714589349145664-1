# 跳一跳游戏 - Jump Jump Game

## How to Run

```bash
# 启动所有服务
docker compose up --build -d

# 仅启动 Admin 版本（可直接运行）
docker compose up -d frontend-admin

# 仅启动 Cocos 版本（需要先在编辑器中构建）
docker compose up -d frontend-cocos
```

## Services

| 服务名称 | 端口 | 技术栈 | 说明 |
|---------|------|--------|------|
| frontend-admin | 8081 | HTML5 Canvas + JavaScript | 可直接运行的 Web 版本 |
| frontend-cocos | 8082 | Cocos Creator 3.8.8 + TypeScript | 需要编辑器构建 |

访问地址：
- Admin 版本：http://localhost:8081
- Cocos 版本：http://localhost:8082

## 测试账号

本项目为单机游戏，无需登录账号。

---

## 题目内容
这是一个cocos creater3.8.8的游戏项目 
编程语言：typescript 
游戏内容： 
核心玩法：跳一跳 
界面：开始按钮，分数显示 
操作：点击屏幕，根据按下时长蓄力，蓄力越久跳得越远 

具体玩法：点击开始按钮后，生成2个平台，平台之间距离随机，人物初始在平台1上面。点击屏幕，根据按下时长蓄力，蓄力越久跳得越远。落入下一个平台得1分，没落入下一个平台游戏失败。
---

## 项目介绍

本项目包含两个版本的跳一跳游戏实现：

### 1. frontend-admin (Admin 版本)

使用原生 HTML5 Canvas + JavaScript 实现，仿照 Element Plus UI 风格。

**特点：**
- 可直接通过 Docker 运行
- 完整的 UI 界面（顶部导航栏、游戏区域、状态栏、说明卡片）
- 流畅的游戏体验

**目录结构：**
```
frontend-admin/
├── src/
│   ├── index.html         # 主页面
│   ├── css/               # 样式文件
│   │   ├── variables.css  # CSS 变量（Element Plus 风格）
│   │   ├── base.css       # 基础样式
│   │   ├── components.css # 组件样式
│   │   └── game.css       # 游戏样式
│   └── js/                # JavaScript 脚本
│       ├── main.js        # 入口文件
│       ├── config.js      # 配置文件
│       ├── game/          # 游戏逻辑
│       ├── ui/            # UI 组件
│       └── utils/         # 工具函数
├── Dockerfile
└── nginx.conf
```

### 2. frontend-cocos (Cocos Creator 版本)

使用 **Cocos Creator 3.8.8 + TypeScript** 实现，符合 Prompt 要求的技术栈。

**特点：**
- 使用 Cocos Creator 3.8.8 游戏引擎
- TypeScript 编程语言
- 模块化代码设计，职责分离
- 完善的日志系统，便于调试
- 包含预配置的场景文件（Main.scene）

**目录结构：**
```
frontend-cocos/
├── assets/
│   ├── scripts/
│   │   ├── GameConfig.ts     # 游戏配置（颜色、尺寸、参数）
│   │   ├── Logger.ts         # 日志管理器（统一日志输出）
│   │   ├── Platform.ts       # 平台类（数据、显示、工厂）
│   │   ├── Player.ts         # 玩家类（状态、物理、碰撞）
│   │   ├── UIManager.ts      # UI管理器（面板、按钮、标签）
│   │   └── GameManager.ts    # 游戏管理器（核心逻辑、流程控制）
│   └── scenes/
│       └── Main.scene        # 主场景文件
├── settings/                  # Cocos 项目设置
├── dist/                      # 构建输出
├── Dockerfile
├── nginx.conf
├── project.json               # Cocos 项目配置
├── tsconfig.json              # TypeScript 配置
└── COCOS_BUILD_GUIDE.md       # 详细构建指南
```

**模块说明：**

| 模块 | 行数 | 职责 |
|------|------|------|
| `GameConfig.ts` | 121 | 配置管理（参数、颜色、枚举、常量） |
| `Logger.ts` | 216 | 日志系统（级别、模块标识、格式化输出） |
| `Platform.ts` | 182 | 平台类（数据、显示、工厂方法） |
| `Player.ts` | 237 | 玩家类（状态、物理、碰撞检测） |
| `UIManager.ts` | 395 | UI管理器（面板创建、显示控制） |
| `GameManager.ts` | 476 | 游戏核心（流程控制、事件处理） |

**日志系统特性：**
- 日志级别：`DEBUG` → `INFO` → `WARN` → `ERROR` → `NONE`
- 模块标识：`GAME`, `PLAYER`, `PLATFORM`, `UI`, `INPUT`
- 关键事件日志：游戏开始、跳跃、得分、游戏结束等

**Cocos 版本构建步骤：**
1. 使用 Cocos Dashboard 打开 `frontend-cocos` 项目
2. 双击 `assets/scenes/Main.scene` 打开场景
3. 点击预览按钮测试游戏
4. 菜单：项目 → 构建发布 → Web Mobile
5. 将 `build/web-mobile/` 内容复制到 `dist/` 目录
6. 运行 `docker compose up -d frontend-cocos`

详细步骤请参阅：`frontend-cocos/COCOS_BUILD_GUIDE.md`

---

## 代码架构

### Cocos Creator 版本架构图

```
┌─────────────────────────────────────────────────────────┐
│                      Main.scene                          │
│  ┌─────────────────────────────────────────────────────┐ │
│  │                    Canvas                            │ │
│  │  ┌─────────────────────────────────────────────────┐ │ │
│  │  │              GameManager.ts                     │ │ │
│  │  │  ┌──────────┐ ┌──────────┐ ┌──────────────────┐ │ │ │
│  │  │  │ Player   │ │ Platform │ │    UIManager     │ │ │ │
│  │  │  │   .ts    │ │   .ts    │ │       .ts        │ │ │ │
│  │  │  └────┬─────┘ └────┬─────┘ └────────┬─────────┘ │ │ │
│  │  │       │            │                │           │ │ │
│  │  │       └────────────┴────────────────┘           │ │ │
│  │  │                    │                            │ │ │
│  │  │       ┌────────────┴────────────┐               │ │ │
│  │  │       │      GameConfig.ts      │               │ │ │
│  │  │       │  (配置参数、枚举、常量)  │               │ │ │
│  │  │       └────────────┬────────────┘               │ │ │
│  │  │                    │                            │ │ │
│  │  │       ┌────────────┴────────────┐               │ │ │
│  │  │       │       Logger.ts         │               │ │ │
│  │  │       │   (统一日志管理器)       │               │ │ │
│  │  │       └─────────────────────────┘               │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │
│  └─────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
```

### 模块依赖关系

```
Logger.ts ← GameConfig.ts ← Platform.ts ← GameManager.ts
                 ↑              ↑              ↓
                 └──────────────┴────── UIManager.ts
                                ↑
                          Player.ts
```

---

## 游戏玩法

1. 点击「开始游戏」按钮开始
2. **按住** 屏幕或鼠标进行蓄力
3. 蓄力时间越长，跳跃距离越远
4. **松开** 后角色自动跳跃
5. 成功落在下一个平台得 1 分
6. 落空则游戏结束

---

## Docker 命令

```bash
# 构建镜像
docker compose build

# 启动服务
docker compose up -d

# 查看状态
docker compose ps

# 查看日志
docker compose logs -f

# 停止服务
docker compose down

# 重新构建并启动
docker compose up -d --build
```

---

## 技术要求

- Docker 20.10+
- Docker Compose 2.0+
- Cocos Creator 3.8.8（仅 Cocos 版本需要）
- Node.js 14+（本地开发）

---

## 许可证

MIT License
