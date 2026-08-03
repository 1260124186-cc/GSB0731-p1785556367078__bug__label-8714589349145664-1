# ============================================
# 跳一跳游戏 - Cocos Creator 版本 Dockerfile
# Jump Game - Cocos Creator Version
# ============================================
#
# 技术栈: Cocos Creator 3.8.8 + TypeScript
# 说明: 需要在 Cocos Creator 编辑器中完成构建后,
#       将构建产物放到 dist/ 目录
# ============================================

FROM nginx:1.25-alpine

LABEL maintainer="Jump Game Team"
LABEL description="跳一跳游戏 Cocos Creator 版本"
LABEL version="1.0.0"
LABEL engine="Cocos Creator 3.8.8"
LABEL language="TypeScript"

# 工作目录
WORKDIR /usr/share/nginx/html

# 清理默认内容
RUN rm -rf /usr/share/nginx/html/* \
    && rm -f /etc/nginx/conf.d/default.conf

# 复制 Nginx 配置
COPY nginx.conf /etc/nginx/conf.d/default.conf

# 复制构建产物（dist 目录中的内容）
# 注意：需要先在 Cocos Creator 编辑器中完成构建
COPY dist/ /usr/share/nginx/html/

# 设置权限
RUN chown -R nginx:nginx /usr/share/nginx/html \
    && chmod -R 755 /usr/share/nginx/html

# 创建 nginx pid 文件并设置权限
RUN touch /var/run/nginx.pid \
    && chown -R nginx:nginx /var/run/nginx.pid \
    && chown -R nginx:nginx /var/cache/nginx

# 使用非 root 用户
USER nginx

# 暴露端口
EXPOSE 80

# 健康检查
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --quiet --tries=1 --spider http://localhost/ || exit 1

# 启动 Nginx
CMD ["nginx", "-g", "daemon off;"]
