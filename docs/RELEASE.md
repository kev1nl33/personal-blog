# 上线流程

Cloudflare Pages 项目 `personal-blog` 跟踪 [`codex/public`](https://github.com/kev1nl33/personal-blog/tree/codex/public)。推送到这个分支会自动发布到[正式站](https://aikevin.dpdns.org/)。GitHub 默认分支 `main` 保留旧版。日常改动从展示分支开始，创建合并请求时也选 `codex/public` 作为目标。

发布依次经过建任务、自检、交叉复核、上线申请、推送和线上验证。审批通过后再推送到展示分支。

```mermaid
flowchart TD
    A["1. 建任务"] --> B["2. 自检"]
    B --> C["3. 交叉复核"]
    C --> D["4. 提上线申请"]
    D --> E["5. 推送到 codex/public"]
    E --> F["6. 线上验证"]
    F -->|"页面或功能不对"| G["回滚：Pages 回到上一个部署"]
    G --> H["本地修复后，从第 2 步重来"]
    F -->|"核对通过"| I["本次上线结束"]
```

## 1. 建任务

执行 `git fetch origin`，从最新的 `origin/codex/public` 拉出功能分支，写清改动范围和验收方式。一个任务对应一个分支。

## 2. 自检

在功能分支上改完，于仓库根目录执行完整检查。

```bash
npm run check
```

改过正文或新增页面时，再跑 `python3 generate_search_index.py` 和 `python3 generate_sitemap.py`，并把生成结果一起提交。站点地图脚本会合并保留现有 `/projects/` 条目及其元数据，不从 projects 目录重建；禁止手工删除这些条目后裸跑脚本指望自动找回。用 `python3 -m http.server 8000` 打开改动过的页面，核对导航、筛选、图片和窄屏布局。`npm test` 或校验有失败，停在这一步。

## 3. 交叉复核

把分支和 diff 交给复核人。只核对三件事：改动是不是任务里写的那件事，有没有改到不该改的页面，自检命令是不是真的跑过。复核没有书面结论之前，不进入下一步。

## 4. 提上线申请

自检和交叉复核都过之后，向上线审批人申请上线。申请里写清分支、提交范围、验收方式、回滚点。审批同意之前，不合并、不 push。

## 5. 推送到 codex/public

把功能分支合并进 `codex/public` 后推送。Pages 从仓库根目录发布，构建命令保持为空。需要重新编译 CSS 时，先在本地执行 `npm run build` 并提交产物。推送后在 Pages 的 Deployments 中确认 Production 对应的分支和提交号，再核对 GitHub Actions 的 Site Quality Checks 结果。

## 6. 线上验证

部署成功后，打开正式站核对本次改动，再访问一个不存在的深层路径，确认返回自定义 404 页面和 HTTP 404。改过照片或回忆录时，再点开一张图、调一次列表。

## 回滚与切回旧版

**恢复某次部署**　在 Cloudflare Pages 的 `personal-blog` → Deployments 中找到上一次正常的 Production 部署，打开三点菜单，选择 [Rollback to this deployment](https://developers.cloudflare.com/pages/configuration/rollbacks/)。用正式域名验证，Git 分支和提交保持原样。在功能分支修复后从第 2 步重新走。

**切回改版前的站点**　2026 年 12 月 13 日切换前的[旧版预览](https://682b0202.personal-blog-7ns.pages.dev/)对应生产部署 `682b0202`，来自远程 `main` 的 [`77b3c42`](https://github.com/kev1nl33/personal-blog/commit/77b3c423fe9571e12abdd16724bafc016517f528)。要立即恢复当时的页面，按上面的方法选择这次部署。

**让后续发布也沿用旧版**　在 Settings → Build → [Branch control](https://developers.cloudflare.com/pages/configuration/branch-build-controls/) 中将 Production branch 改回 `main`，保留自动部署并保存。核对当前正式站的部署和下次推送的目标分支。恢复新版时，改回 `codex/public` 并选择对应的成功生产部署。切换前先确认没有正在运行的生产部署。

回滚只恢复 Pages 上的文件。R2 里已经删掉或覆盖的对象不会跟着回来，所以删照片、改第二大脑文件之前先留下原文件。
