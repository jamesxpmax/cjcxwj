name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: 安装依赖
        run: npm ci

      - name: 修正脚本换行与权限
        run: |
          find . -name "*.sh" -not -path "./node_modules/*" -exec sed -i 's/\r$//' {} +
          find . -name "*.sh" -not -path "./node_modules/*" -exec chmod +x {} +

      - name: 构建
        run: npm run build

      - name: 整理产物
        run: |
          mkdir -p _site
          if [ -d dist ]; then cp -r dist/. _site/; fi
          if [ -d client/dist ]; then cp -r client/dist/. _site/; fi
          if [ -z "$(ls -A _site)" ]; then echo "没有找到构建产物"; exit 1; fi
          echo "产物文件数: $(find _site -type f | wc -l)"

      - uses: actions/upload-pages-artifact@v3
        with:
          path: _site

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
