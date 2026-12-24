# Docker 部署说明

仓库内置多阶段 `Dockerfile` 与 GitHub Actions 工作流 `.github/workflows/docker.yml`，自动构建 `linux/arm64` 与 `linux/amd64` 双架构镜像并发布到 GHCR：

- 镜像地址：`ghcr.io/yipshukim/pianovis`
- 触发条件：合并或推送到 `master`、推送 `v*` 发布标签、或在 Actions 页面手动运行 **Docker Image** 工作流
- 镜像标签：`latest`（默认分支最新构建）、`master`、短提交 SHA、发布标签名

## 首次发布后：将 GHCR 包设为 Public

通过 `GITHUB_TOKEN` 首次推送的 GHCR 包默认是 **Private**。如果希望 NAS 直接匿名拉取，请在包设置页将可见性改为 Public：

1. 打开 `https://github.com/users/YipShuKim/packages/container/pianovis/settings`
2. 在 **Danger Zone → Change visibility** 中改为 **Public**

若保持 Private，NAS 拉取前需先登录：`echo <PAT_with_read:packages> | docker login ghcr.io -u YipShuKim --password-stdin`。

## NAS（ARM64）docker-compose 部署

将仓库根目录的 `docker-compose.yml` 保存到 NAS，例如 `/volume1/docker/pianovis/docker-compose.yml`：

```bash
mkdir -p pianovis && cd pianovis
# 下载 compose 文件（或直接复制文件内容）
curl -fsSL -o docker-compose.yml https://raw.githubusercontent.com/YipShuKim/PianoVis/master/docker-compose.yml

# 拉取最新镜像并后台启动
docker compose pull
docker compose up -d
```

默认访问地址：`http://<NAS_IP>:8080`。自定义宿主机端口或镜像标签：

```bash
PIANOVIS_PORT=18080 PIANOVIS_IMAGE=ghcr.io/yipshukim/pianovis:latest docker compose up -d
```

更新版本：

```bash
docker compose pull
docker compose up -d
```

若 NAS 使用较老版 Docker Compose（`docker-compose` 命令），将上述命令中的 `docker compose` 替换为 `docker-compose`。

## 本地手动构建镜像

```bash
docker build --platform linux/arm64 -t pianovis:local --build-arg PIANOVIS_VERSION=local .
PIANOVIS_IMAGE=pianovis:local docker compose up -d
```
