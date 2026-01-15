# AI 多模态项目前端应用

基于 Vue 3.5 + Element Plus + Pinia + Vite 构建的现代化 AI 聊天应用前端系统。

## 🚀 功能特性

### 核心功能

-   **智能聊天室**: 支持与 AI 进行自然语言对话
-   **笔记本功能**: 智能笔记整理和管理（开发中）
-   **AI 画室**: AI 绘画和图像处理（开发中）

### 技术特性

-   **组件化架构**: 高度模块化的组件设计
-   **响应式布局**: 适配不同屏幕尺寸
-   **现代化 UI**: 基于 Element Plus 的美观界面
-   **状态管理**: 使用 Pinia 进行全局状态管理
-   **路由管理**: Vue Router 实现 SPA 应用

## 📁 项目结构

```
src/
├── components/          # 公共组件
│   ├── HeaderNav.vue   # 头部导航组件
│   ├── SidePanel.vue   # 左侧面板组件
│   ├── ChatMessage.vue # 聊天消息组件
│   ├── ChatInput.vue   # 聊天输入组件
│   └── FloatingButtons.vue # 浮动按钮组件
├── views/              # 页面组件
│   ├── ChatView.vue    # 聊天室页面
│   ├── NotebookView.vue # 笔记本页面
│   └── AIStudioView.vue # AI画室页面
├── router/             # 路由配置
├── stores/             # 状态管理
├── utils/              # 工具函数
├── styles/             # 样式文件
└── assets/             # 静态资源
```

## 🛠️ 开发环境

### 环境要求

-   Node.js >= 16.0.0
-   npm >= 8.0.0

### 安装依赖

```bash
npm install
```

### 启动开发服务器

```bash
npm run dev
```

### 构建生产版本

```bash
npm run build
```

### 预览生产版本

```bash
npm run preview
```

## 🎨 设计规范

### 颜色系统

-   **主色调**: #FF7F50 (珊瑚橙)
-   **背景色**: #F9FAFB (浅灰)
-   **文字色**: #000000 (黑色)
-   **边框色**: #E5E7EB (灰色)

### 字体规范

-   **主标题**: 20px, Bold
-   **正文**: 16px, Regular
-   **辅助文字**: 14px, Regular

### 间距规范

-   **基础间距**: 8px
-   **组件间距**: 16px
-   **页面边距**: 24px

## 🔧 组件说明

### HeaderNav 头部导航组件

-   包含应用 Logo 和品牌名称
-   支持在"聊天室"、"笔记本"、"AI 画室"三个核心页面间切换
-   右侧用户头像下拉菜单，支持退出登录

### SidePanel 左侧面板组件

-   新建对话按钮，支持创建新对话
-   对话列表，显示历史对话
-   支持折叠/展开交互
-   对话项悬停显示操作图标（编辑、下载、删除）

### ChatMessage 聊天消息组件

-   支持用户消息和 AI 回复的不同样式
-   AI 回复包含四个功能图标：复制、朗读、收藏、下载
-   响应式布局，适配不同内容长度

### ChatInput 聊天输入组件

-   多行文本输入框
-   支持 Enter 发送，Shift+Enter 换行
-   发送按钮状态管理

### FloatingButtons 浮动按钮组件

-   右侧固定位置的浮动按钮
-   包含用户资料和帮助功能
-   毛玻璃效果背景

## 📱 页面说明

### 聊天室页面 (ChatView)

-   完整的聊天对话功能
-   支持多对话切换
-   实时消息发送和接收
-   自动滚动到最新消息

### 笔记本页面 (NotebookView)

-   功能开发中页面
-   展示即将推出的功能特性
-   保持与整体设计风格一致

### AI 画室页面 (AIStudioView)

-   功能开发中页面
-   展示 AI 绘画相关功能
-   保持与整体设计风格一致

## 🚀 部署说明

### 开发环境

1. 克隆项目到本地
2. 安装依赖: `npm install`
3. 启动开发服务器: `npm run dev`
4. 访问 `http://localhost:5173`

### 生产环境

1. 构建项目: `npm run build`
2. 将 `dist` 目录部署到 Web 服务器
3. 配置服务器支持 SPA 路由

## 📝 开发规范

### 代码规范

-   使用 ESLint 进行代码检查
-   遵循 Vue 3 Composition API 规范
-   组件命名使用 PascalCase
-   文件命名使用 kebab-case

### 样式规范

-   使用 SCSS 预处理器
-   采用 BEM 命名规范
-   响应式设计优先
-   支持深色模式（计划中）

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支: `git checkout -b feature/AmazingFeature`
3. 提交更改: `git commit -m 'Add some AmazingFeature'`
4. 推送分支: `git push origin feature/AmazingFeature`
5. 提交 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情

## 📞 联系方式

如有问题或建议，请通过以下方式联系：

-   项目 Issues: [GitHub Issues](https://github.com/your-repo/issues)
-   邮箱: your-email@example.com

---

**注意**: 本项目目前处于开发阶段，部分功能仍在开发中。欢迎关注项目更新！
