# Cocos Creator 构建指南

## 项目信息

| 项目 | 说明 |
|------|------|
| 游戏引擎 | Cocos Creator 3.8.8 |
| 编程语言 | TypeScript |
| 游戏类型 | 2D 休闲跳跃游戏 |

## 项目特点

本项目采用**模块化设计**，代码结构清晰：
- 配置与逻辑分离
- 各模块职责单一
- 易于维护和扩展

## 目录结构

```
frontend-cocos/
├── assets/
│   ├── scripts/
│   │   ├── GameConfig.ts     # 游戏配置（颜色、尺寸、参数）
│   │   ├── Platform.ts       # 平台类（数据、显示、工厂）
│   │   ├── Player.ts         # 玩家类（状态、物理、碰撞）
│   │   ├── UIManager.ts      # UI管理器（面板、按钮、标签）
│   │   └── GameManager.ts    # 游戏管理器（核心逻辑、流程控制）
│   └── scenes/
│       └── Main.scene        # 主场景文件
├── settings/                  # 项目设置
├── dist/                      # 构建输出目录
├── Dockerfile
├── nginx.conf
├── package.json
├── project.json
└── tsconfig.json
```

## 模块说明

### GameConfig.ts - 配置管理 (~110行)

集中管理所有游戏配置参数：

```typescript
// 平台配置
export const PlatformConfig = {
    minWidth: 80,      // 最小宽度
    maxWidth: 150,     // 最大宽度
    height: 20,        // 高度
    minGap: 100,       // 最小间距
    maxGap: 200        // 最大间距
};

// 玩家配置
export const PlayerConfig = {
    width: 40,
    height: 60,
    minJumpForce: 300,
    maxJumpForce: 800,
    chargeSpeed: 500,
    gravity: -1500
};

// 游戏状态枚举
export enum GameState { IDLE, PLAYING, CHARGING, JUMPING, GAME_OVER }
```

### Platform.ts - 平台模块 (~130行)

- **Platform 类**: 管理单个平台的数据和显示
- **PlatformFactory 类**: 负责创建平台、计算位置

### Player.ts - 玩家模块 (~170行)

- 管理玩家状态（位置、速度、蓄力）
- 处理跳跃物理计算
- 碰撞检测辅助方法

### UIManager.ts - UI管理器 (~290行)

- 创建和管理所有UI元素
- 开始面板、游戏结束面板
- 分数显示、蓄力条

### GameManager.ts - 游戏核心 (~290行)

- Cocos Component 组件
- 协调各模块工作
- 处理输入事件
- 管理游戏流程

## 构建步骤

### 步骤 1: 打开项目

1. 打开 **Cocos Dashboard**
2. 点击 **添加** 或 **导入** 按钮
3. 选择 `frontend-cocos` 目录
4. 使用 **Cocos Creator 3.8.8** 打开项目

### 步骤 2: 验证场景

1. 在资源管理器中找到 `assets/scenes/Main.scene`
2. 双击打开场景
3. 确认场景中包含:
   - Main Camera (带 Camera 组件)
   - Canvas (带 UITransform, Canvas, GameManager 组件)

### 步骤 3: 预览游戏

1. 点击编辑器顶部的 **播放** 按钮
2. 游戏应该能够正常运行

### 步骤 4: 构建发布

1. 菜单：**项目** → **构建发布**
2. 选择平台：**Web Mobile** 或 **Web Desktop**
3. 设置：
   - 发布路径：`build`
   - 启动场景：`Main`
4. 点击 **构建**

### 步骤 5: 部署

```bash
# 将构建产物复制到 dist 目录
cp -r build/web-mobile/* dist/
# 或
cp -r build/web-desktop/* dist/

# 使用 Docker 部署
docker compose up -d frontend-cocos

# 访问游戏
open http://localhost:8082
```

## 代码架构图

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
│  │  │       └─────────────────────────┘               │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │
│  └─────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
```

## 模块依赖关系

```
GameConfig.ts ← Platform.ts ← GameManager.ts
      ↑              ↑              ↓
      └──────────────┴────── UIManager.ts
                     ↑
               Player.ts
```

## 故障排除

### 场景无法打开
- 确保使用 Cocos Creator 3.8.8 版本
- 尝试删除 `temp` 和 `library` 目录后重新打开

### 脚本组件未找到
- 在控制台查看是否有 TypeScript 编译错误
- 确保所有 `.ts` 文件和 `.meta` 文件都存在

### 构建失败
- 清除 `temp` 和 `library` 目录后重试
- 检查控制台错误信息

## 扩展建议

如需添加新功能，建议：

1. **音效系统**: 创建 `AudioManager.ts`
2. **粒子效果**: 创建 `ParticleManager.ts`
3. **存档系统**: 扩展 `GameConfig.ts` 中的 `StorageKeys`
4. **关卡系统**: 创建 `LevelManager.ts`
