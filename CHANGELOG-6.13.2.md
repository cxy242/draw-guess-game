# 月月小手机 6.13.2 交付说明

2026-12-02 · 基于 GitHub 最新 `main` 提交 `746cd3c`，在上一交付版 6.13.1 上递增。

- 群像可直接选择 USER 身份和要见的角色。没建过私聊也可见面，各身份分别保存和续接会话。
- 群像用角色自己的关系网、已有记忆和到期计划生成行动。其他角色只接收可感知的内容。总结与重新总结按角色分别使用「想见你」的格式。
- 群像页面使用 CSS 图标、现有聊天输入框与返回流程。普通 AI 和游戏 AI 的关系网注入、匿名短信默认关闭、关于本机的更新检查继续保留。
- 交付树只保留只读 CI 检查，移除了依赖密钥或写权限的 Gemini 自动化，以及旧备份、验收输出和旧 APK。测试脚本和运行资源随源码交付。

| 改动位置 | 内容 |
| --- | --- |
| `js/ensemble.js`、`css/ensemble.css`、`js/wechat.js` | 群像入口、身份选择、会话切换、返回和图标 |
| `js/actor-story.js`、`js/ensemble-scene.js`、`js/memory*.js` | 个人计划、角色互动、知情范围和见面记忆 |
| `js/settings.js`、`js/relationship-context-router.js`、`js/relationship-dynamics.js` | 关系数据和行动写回 |
| `version.json`、`package*.json`、两份 `about.js`、`index.html`、`sw.js` 和相关资源入口 | 版本号与缓存同步 |
| `.github/workflows/`、`verification/`、交付清单 | 只读 CI、回归检查、清除旧产物 |

多人见面一轮可能请求两次模型，真实角色表现会随所用模型和存档变化。浏览器回归使用模拟回复，交付物为源码。
