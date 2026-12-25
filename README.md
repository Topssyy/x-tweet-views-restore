# X推文浏览量恢复显示

在 X 的 For You（为你推荐）和 Following（正在关注）等时间线推文底部，重新显示总浏览量（Views）。直接复用 X 原生操作按钮的 DOM 结构，样式与原生按钮像素级一致，点击浏览量可进入该推文的数据分析（Analytics）页面。

- 当前版本：1.0.4
- 作者：孙布斯
- 适用站点：[x.com](https://x.com/)、[twitter.com](https://twitter.com/)
- Greasy Fork 下载：[X推文浏览量恢复显示](https://greasyfork.org/zh-CN/scripts/612100-x%E6%8E%A8%E6%96%87%E6%B5%8F%E8%A7%88%E9%87%8F%E6%81%A2%E5%A4%8D%E6%98%BE%E7%A4%BA)

## 功能

- 在时间线每条推文底部操作栏（回复 / 转发 / 点赞旁）恢复显示浏览量图标与数字。
- 浏览量数据取自 X 页面自身的 GraphQL 响应与页面数据，不调用第三方接口、不上传任何数据。
- 数字格式贴近 X 原生风格：中文界面显示「万 / 亿」，英文界面显示「K / M」。
- 鼠标悬停时显示完整浏览量，颜色与原生按钮一致变为蓝色。
- 推文详情页主推文已有原生浏览量时自动跳过，不重复显示。

## 安装方法

本脚本是油猴（Tampermonkey）用户脚本，需要先在浏览器中安装油猴扩展，再导入脚本。三种导入方式任选其一，推荐方式一。

### 准备：安装油猴扩展

- Chrome / Edge：到 [Chrome 应用商店](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) 安装 Tampermonkey（Edge 可直接安装 Chrome 商店扩展）。
- Firefox：到 [Firefox 附加组件](https://addons.mozilla.org/zh-CN/firefox/addon/tampermonkey/) 安装 Tampermonkey。
- Safari：到 App Store 安装 Tampermonkey。

安装后，浏览器工具栏会出现油猴图标。

### 方式一：从 Greasy Fork 一键安装（推荐）

1. 打开 [Greasy Fork 脚本页](https://greasyfork.org/zh-CN/scripts/612100-x%E6%8E%A8%E6%96%87%E6%B5%8F%E8%A7%88%E9%87%8F%E6%81%A2%E5%A4%8D%E6%98%BE%E7%A4%BA)。
2. 点击页面上的「安装此脚本」。
3. 油猴会弹出安装确认页，点击「安装」即可。
4. 打开或刷新 [x.com](https://x.com/)，时间线推文底部即会显示浏览量。

从 Greasy Fork 安装的脚本，油猴会自动检查并提示更新。

### 方式二：从 GitHub 直接安装

1. 点击打开脚本直链：[x-tweet-views-restore.user.js](https://raw.githubusercontent.com/Topssyy/x-tweet-views-restore/main/x-tweet-views-restore.user.js)
2. 油猴会自动识别 `.user.js` 文件并弹出安装确认页，点击「安装」。
3. 打开或刷新 [x.com](https://x.com/) 即可生效。

### 方式三：手动导入到油猴

适用于已经下载了脚本文件、或想自己改代码的情况：

1. 下载本仓库的 [`x-tweet-views-restore.user.js`](x-tweet-views-restore.user.js) 文件到本地。
2. 点击浏览器工具栏的油猴图标 →「管理面板」。
3. 打开「实用工具」选项卡，在「导入」区域选择刚下载的 `.user.js` 文件（或把文件拖进去），确认导入。
4. 也可以在管理面板点「添加新脚本」，删掉默认模板，把脚本文件内容整段粘贴进去，按 `Ctrl+S`（Mac 为 `Cmd+S`）保存。
5. 打开或刷新 [x.com](https://x.com/) 即可生效。

## 使用说明

- 安装后无需任何设置，打开 X 时间线（为你推荐 / 正在关注等）即可看到每条推文底部的浏览量。
- 点击浏览量数字，会打开该推文的数据分析（Analytics）页面。
- 如需临时停用：点击油猴图标，在菜单中关闭「X贴文浏览量恢复显示」的开关，刷新页面即可；重新打开开关即恢复。
- 如需卸载：在油猴「管理面板」中删除该脚本即可。

## 说明

- 本脚本仅在 x.com / twitter.com 页面内运行，只读取页面自身已加载的推文数据，不向任何第三方服务器发送请求。
- X 官方改版页面结构后，脚本可能暂时失效，届时会在 Greasy Fork 与本仓库同步更新。
