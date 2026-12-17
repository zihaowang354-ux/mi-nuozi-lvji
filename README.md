# 咪和诺子旅记

双人旅行计划网页：行程、账单 AA、双人行李表（可编辑格子）、16 城攻略一键复用、工具箱、照片墙、旅行日记、旅游盲盒。

## 部署（GitHub Pages）
仓库 Settings → Pages → Source 选 **GitHub Actions**，推送到 `main` 后自动部署，地址形如 `https://<用户名>.github.io/<仓库名>/`。

## 后端保存
页面内置云同步（`mantle-sync.js`，已注入 `index.html`）：数据经 gzip+base64 分片存到免账号的 MantleDB（mantledb.sh），链接里的 `?code=<邀请码>` 即计划钥匙。把带 code 的链接发给同伴即可一起看、一起改、自动保存同步；换 code 就是新计划。
注意：拿到链接的人能看能改（含照片/账单/证件钱包），链接只发给同伴；单计划云端上限约 1MB，照片太多会提示导出备份。

## 本地打开
直接双击 `index.html` 也能用（云同步需联网）。
