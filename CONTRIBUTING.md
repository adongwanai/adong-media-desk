# 参与开发

使用 Node.js 24+。运行 `npm ci`，修改后执行 `npm test` 和 `npm run build`。隐私/工作区相关修改同时运行 `npm run check:release`。

测试里的时间按北京时间写，`npm test` 会把时区固定为 `Asia/Shanghai`。单独跑某个测试文件时也带上：`node --import ./test/timezone.js --test test/notify.test.js`。

请使用独立 `IP_WORKBENCH_HOME` 测试，不导入真实账号凭证。回归用例使用合成数据，运行日志、浏览器资料、实际稿件、个人风格和生成结果不要提交到源码库。产品展示截图须由数据所有者同意；当前 README 的原版截图已获得作者授权。

AI 入口统一复用 DSH 原生会话和工具机制。保持现有 UI；把行为修改与界面重设计分开提出。

提交问题时说明 Node / DSH 版本、重现步骤和已脱敏错误。不要提供密钥、会话 token 或登录 cookie。
