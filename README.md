# MyFinance PWA

MyFinance 智能财务助手的手机优先 PWA（课程项目）。

- **应用地址：** https://luojeett-creator.github.io/MyFinance/
- **数据后端：** Supabase（账号、账本数据、RLS 与同步）
- **源代码：** 课程项目仓库的本机目录 `pwa/`；原生 iPhone 校园卡 Helper 在 `ios/MyFinanceCampus/`。本仓库只保存可直接部署的构建产物与这份 README。

## 本版本功能

- 账户、分类、流水搜索/筛选/分页；可选精确时间。
- CSV / Excel 账单导入和字段/支付方式映射；文件 SHA-256 防重复。
- 通知、账单导入与校园卡凭证进入统一队列，自动识别退款、内部转账和跨来源重复；不确定的记录进入待确认中心。
- 周/月/自定义预算、版本历史、80% 预警和历史中位数建议。
- 六种周期财务报告、趋势/分类/预算/六个月对比。
- 完整 JSON 备份、交易 CSV 导出、旧版本地账本 JSON 合并导入。
- 原生 iPhone 校园卡 Helper：用户在 WKWebView 中自行登录 IAAA，只读取 bdcard 交易，只上传原始交易 JSON；不上传密码、Cookie 或 JWT。
- PWA 安装、离线静态壳和私有数据不入缓存。

## 校园卡 Helper

Helper 工程打包在应用内：

**直接下载：** https://luojeett-creator.github.io/MyFinance/MyFinanceCampus.zip

安装步骤和限制见应用内“设置 → 校园卡同步”以及压缩包里的 `README.md`。需要 Mac + Xcode 和机主自己的 Apple ID 签名；Helper 的真实 IAAA 登录与 bdcard 查询需机主本人验证。

## 旧地址

旧地址 `/myfinance-pwa/` 由重定向仓库保留并自动跳转到 `/MyFinance/`。

## 安全

本仓库不包含任何 Supabase `service_role`、个人访问令牌或部署令牌；应用只使用 publishable/anon key 和用户自己的登录会话。校园卡 Helper 只保存上传令牌到 iPhone Keychain。
