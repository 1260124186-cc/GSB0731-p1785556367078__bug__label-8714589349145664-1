# 跳一跳游戏前端 Dockerfile
# 支持 ARM64 和 AMD64 跨平台架构
# 验证命令: docker pull --platform linux/arm64 nginx:1.25-alpine

# ==================== 构建阶段 ====================
FROM --platform=$BUILDPLATFORM nginx:1.25-alpine AS builder

# 设置工作目录
WORKDIR /build

# 复制源代码
COPY src/ ./src/
COPY nginx.conf ./nginx.conf

# ==================== 生产阶段 ====================
FROM nginx:1.25-alpine

# 添加标签
LABEL maintainer="Jump Game Team"
LABEL description="Jump Jump Game - Frontend Admin"
LABEL version="1.0.0"
LABEL architecture="multi-platform (amd64, arm64)"

# 设置工作目录
WORKDIR /usr/share/nginx/html

# 删除默认的 nginx 配置和静态文件
RUN rm -rf /usr/share/nginx/html/* \
    && rm -f /etc/nginx/conf.d/default.conf

# 从构建阶段复制文件
COPY --from=builder /build/src/ /usr/share/nginx/html/
COPY --from=builder /build/nginx.conf /etc/nginx/conf.d/default.conf

# 设置正确的权限
RUN chown -R nginx:nginx /usr/share/nginx/html \
    && chmod -R 755 /usr/share/nginx/html

# 创建非 root 用户运行（安全最佳实践）
RUN touch /var/run/nginx.pid \
    && chown -R nginx:nginx /var/run/nginx.pid \
    && chown -R nginx:nginx /var/cache/nginx

# 暴露端口（容器内部端口）
EXPOSE 80

# 健康检查
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:80/ || exit 1

# 启动 nginx（前台运行）
CMD ["nginx", "-g", "daemon off;"]
