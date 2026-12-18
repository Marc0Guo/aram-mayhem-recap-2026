<div align="center">

# ARAM Mayhem Recap 2026

### 把这一年的海克斯大乱斗，留成一张回忆。

你是否也曾羡慕国服玩家有 WeGame 年终总结，而自己在美服打了一整年海克斯大乱斗，连个年度报告都没有？😭

没关系，Riot 不做，我们自己做！

战绩保存在本机。双击 Windows 安装包即可打开应用。

是五杀战神，还是移动提款机？是发牌员的天选之子，还是队友眼里的头号战犯？

今年的海斗，你的数据会说话。

[![Windows](https://img.shields.io/badge/Windows-x64-0078D4?style=flat-square)](#一键安装)
[![Local](https://img.shields.io/badge/Data-local--first-C8AA6E?style=flat-square)](#数据如何流动)
[![MIT](https://img.shields.io/badge/License-MIT-8AC6A2?style=flat-square)](LICENSE)
[![Bilingual](https://img.shields.io/badge/UI-中文%20%2F%20English-9C9BEB?style=flat-square)](README.md)

[English](README.md) · **简体中文**

[效果预览](#看看-poro-的这一年) · [一键安装](#一键安装) · [项目缘起](#为什么做这个项目) · [参与开发](#一起完善这个项目)

</div>

---

## 看看 Poro 的这一年

![Poro的海克斯大乱斗年终总结](docs/images/poro-recap-zh-CN.png)

<p align="center"><em>实际导出的 PNG，已开启匿名模式。自己显示为 Poro，好友显示为 Poro's friends。</em><br /><a href="docs/images/poro-recap-zh-CN.png">查看原尺寸 PNG</a> · <a href="README.md">查看英文版本</a></p>

## 为什么做这个项目

**美服玩家，也值得拥有一份年终总结！**

Riot 的公开 Match-V5 API 不开放 ARAM Mayhem 的对局数据。关于 Mayhem 对局返回 403 的问题，已在 [RiotGames/developer-relations #1109](https://github.com/RiotGames/developer-relations/issues/1109) 中被关闭并标记为预期行为。

既然公开 API 不给数据，那就换条路。通过本地英雄联盟客户端 API（LCU）读取当前登录账号可获得的历史对局。

## 🏆 来看看你的年度海斗罪证

| 年终总结项目 | 公开处刑内容 |
| :--- | :--- |
| 📊 **年度坐牢报告** | 总场次、胜率、游戏时长、总伤害、连胜连败。看看你今年为嚎哭深渊贡献了多少青春 |
| 🔥 **年度名场面** | 12 张高光卡片。那些你以为没人记得的五杀，数据库替你记着 |
| 👑 **英雄排行榜** | 最爱玩的英雄 TOP 10、场次、胜率、KDA、五杀／四杀／三杀。绝活哥还是英雄币，一眼鉴定 |
| 🎲 **海克斯赌狗档案** | 银色、金色、棱彩强化分布、最终出装、英雄定位。看看你有多爱追求梦想 |
| 🏅 **年度成就展示** | 极地挑战、稀有度、排名和段位。该炫耀的东西一个都不能少 |
| 🤝 **最佳坐牢搭子** | 谁陪你打的最多？谁和你一起见证了最多离谱对局？ |
| 🖼️ **年度赛博奖状** | 中英双语、匿名昵称、高清 PNG 导出。可以发给朋友，也可以发小红书公开处刑自己 |




## 一键安装

**Windows 11 x64**

1. 从[项目发布页](https://github.com/Marc0Guo/aram-mayhem-recap-2026/releases)获取已发布的 Windows 安装包，或使用收到的 **ARAM Mayhem Wrapped-Setup-版本号.exe**。
2. 双击安装包。安装程序会在桌面和开始菜单创建带魄罗图标的 **aram-recap** 快捷方式，并在默认浏览器打开仪表盘。之后双击同一个快捷方式即可。
3. 先登录英雄联盟再打开应用，即可自动导入。点击 **年终总结**打开统计面板，或点击 **年度报告**查看互动回顾。如果应用已经打开，在 **数据导入**页点击 **连接英雄联盟**即可导入。

运行环境已打包，无需输入命令或使用管理员权限。开发者可在源码目录运行 `npm run dist:win`，安装包会生成在 `release/`。

如需关闭本地仪表盘，右键点击 Windows 通知区域里的 **aram-recap** 图标，选择 **退出**。

<details>
<summary><strong>已经下载源码？在本地启动</strong></summary>

解压 ZIP 后，双击 **Start Dashboard.cmd**。浏览器会自动打开，使用期间请保持启动窗口开启。首次启动需要联网下载依赖。

脚本将便携版 Node 22.20.0 与 pnpm 10.18.2 安装到当前用户目录。Node 按 SHA-256 清单校验，pnpm 按 npm 注册表的 SHA-512 完整性值校验，不修改系统执行策略。

</details>

<details>
<summary><strong>先看看效果？试试离线演示</strong></summary>

在首页、尚无数据的年终总结或年度报告页点击 **试用演示**，即可直接预览。要从源码启动浏览器版演示，可以运行：

```powershell
& ([scriptblock]::Create((Get-Content -LiteralPath .\scripts\start.ps1 -Raw))) -SourcePath (Get-Location).Path -Demo
```

演示模式使用模拟对局与独立存储，不需要启动英雄联盟。

</details>

## 生成你的专属回顾

1. **连接客户端。** 登录英雄联盟。如需指定安装位置，打开 **数据导入 → 客户端目录**，选择包含 `LeagueClient.exe` 的文件夹，然后点击 **保存并连接**。
2. **回顾这一年。** 在 **年终总结**里筛选战绩，在 **年度报告**里上下滑动查看海斗故事。右上角 **设置**可切换语言。
3. **保存与分享。** 开启匿名模式，输入 **Poro** 等昵称。好友 ID 显示为 **Poro's friends**。导出的 PNG 保留当前语言、筛选和匿名状态。

## 数据如何流动

```text
英雄联盟客户端 → 本地 LCU → 增量同步 → SQLite → 浏览器仪表盘 → PNG
```

| 环节 | 实现方式 |
| :--- | :--- |
| **读取** | 对本地英雄联盟客户端发起只读请求，不需要 Riot API Key。 |
| **存储** | `%LOCALAPPDATA%\AramMayhemWrapped\data\wrapped.sqlite`；演示数据单独保存在 `demo/`。 |
| **访问** | 仪表盘仅监听本机，默认使用 `http://127.0.0.1:4173`。 |
| **更新** | 双击新版安装包即可更新，战绩数据库会留在当前用户目录。 |
| **匿名** | 修改页面与 PNG 的显示昵称，保留本地数据库、头像和统计。 |

<details>
<summary><strong>连接与历史数据常见问题</strong></summary>

**游戏目录怎么填？** 默认是 `C:\Riot Games\League of Legends`，自定义安装位置可以在设置中保存。

**为什么有些日期没有数据？** 可获得的历史取决于 LCU 实际返回的内容。项目会保留已经导入的对局，但无法保证找回所有旧记录；定期打开可保存新出现的对局。

**能离线看吗？** 已导入的内容可以离线浏览；没有账号数据也能使用独立演示模式。

**支持哪些 Windows？** 目标是 Windows 11 x64。Windows 10 x64 尚待验证，启动器目前不支持 ARM64；完整的干净虚拟机安装验收仍待完成。

</details>

## 一起完善这个项目

**React + TypeScript · SQLite · Vite · Windows PowerShell**

如果已经安装 Node 22 LTS：

```powershell
corepack pnpm install --frozen-lockfile --ignore-scripts
corepack pnpm dev
```

```powershell
# 验证
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm test
corepack pnpm build
node scripts/native-smoke.cjs
```

`pnpm demo` 启动离线演示，`node scripts/source-release.mjs` 生成干净源码 ZIP。从源码启动网页不需要 Electron。构建 Windows 安装包或运行 Electron 端到端测试时需要 Electron。

**用 AI Agent 开发？** 从 [AGENTS.md](AGENTS.md) 开始。[CLAUDE.md](CLAUDE.md) 与 [Cursor 规则](.cursor/rules/project.mdc) 指向相同的入门说明、架构、运行命令和数据边界。

欢迎阅读[贡献指南](CONTRIBUTING.md)、[安全说明](SECURITY.md)、[LCU 能力记录](docs/lcu-capabilities.md)与[指标定义](docs/metrics.md)。提交时请勿包含数据库、League lockfile、凭据、个人原始对局和私人截图。

## 设计灵感与致谢

本项目的回顾布局与视觉呈现借鉴了 **LoboBot / javilobo8 的 [Recap 2024](https://docs.lobobot.com/docs/recaps/recap-2024/)**，尤其是总览、日历、高光、英雄领奖台与队友板块。感谢原作者带来的设计启发。

项目代码采用 [MIT 许可](LICENSE)。英雄联盟原画、图标与元数据属于 Riot Games，其所有权独立于代码许可；素材来源见[第三方素材说明](THIRD_PARTY_NOTICES.md)。

---

<p align="center">留住那些打得有点上头的对局。<br /><a href="https://github.com/Marc0Guo/aram-mayhem-recap-2026/issues">反馈问题或提出想法</a> · <a href="README.md">Read in English</a></p>
