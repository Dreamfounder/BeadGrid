# 豆格 BeadGrid

**把喜欢的图，变成一颗颗拼豆。**

豆格是一个免费开源的拼豆图纸生成器：上传照片，或者用 AI 画一张图，它会自动降采样成拼豆网格、匹配真实品牌豆色，并生成能照着拼的图纸和材料清单。

![豆格首页](docs/landing.png)

## 功能

- **图片转拼豆图纸**：支持 JPG / PNG / WebP，拖拽、选择文件或直接 `Ctrl+V` 粘贴截图。
- **AI 生成图案**：内置免 Key 的 Pollinations FLUX 体验，也可以接入任意 OpenAI 兼容的图像 API。
- **真实品牌色卡**：Hama（75 色）、Perler（103 色）、MARD 221 色，按 CIE Lab 感知距离匹配，自动排除透明、珠光、金属等特殊工艺色。
- **控制用色数量**：4–40 色可调，颜色越少越好买豆。默认 18 色。
- **自动去背景**：识别与边缘连通的白底和浅灰阴影，保留主体内部的白色区域。
- **逐颗编辑**：画笔、橡皮、油漆桶、取色器；支持撤销 / 重做和缩放。
- **方格色号图纸**：29 / 32 / 48 / 64 / 96 格可选，四边行列坐标、每个格子的品牌色号、用色清单，照着摆豆不迷路。
- **豆豆预览 / 方格模式**：直接看成品效果，或看带四边行列号和品牌色号的方格图。
- **导出**：带坐标和用色清单的 PNG 图纸、豆豆效果图、A4 打印 / PDF、CSV 材料清单。
- **主体描边（可选）**：需要更像拼豆贴纸时，可沿去背后的外轮廓加一圈深色豆。
- **本地保存**：最近 12 张图纸保存在浏览器 localStorage，不需要登录。
- **隐私**：图片转换、配色、导出全部在浏览器本地完成；只有主动使用 AI 时，提示词才会发给对应的 AI 服务商。

![制作台](docs/studio.png)

方格模式会把四边行列坐标和品牌色号直接写进每一格，适合打印出来照着摆：

![方格色号图纸](docs/grid.png)

## 本地运行

需要 Node.js 20 或更高版本。

```bash
# 使用 pnpm（推荐）
pnpm install
pnpm dev
```

或者：

```bash
npm install
npm run dev
```

打开终端显示的地址（默认 `http://127.0.0.1:8787`）。

构建静态站点：

```bash
pnpm build
```

产物在 `dist/`，可直接部署到任何静态托管平台。

## 部署到 GitHub Pages

1. 在 GitHub 新建仓库，把本项目推送到 `main` 分支。
2. 进入仓库 **Settings → Pages**，把 **Build and deployment → Source** 设为 **GitHub Actions**。
3. 仓库已包含 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)，每次推送到 `main` 会自动构建并部署。
4. 部署完成后访问 `https://<你的用户名>.github.io/<仓库名>/`。

Vite 使用相对路径 `base: './'`，因此无论部署在用户主页还是项目子路径下都能正常加载，不需要额外修改配置。

记得把 [`src/config.ts`](src/config.ts) 里的 `GITHUB_URL` 改成你的仓库地址：

```ts
export const GITHUB_URL = 'https://github.com/your-name/beadgrid'
```

## AI 接入

### 方式一：免费体验（无需配置）

制作台 → **AI 生成** → 输入描述 → **AI 生成图纸**。

使用 Pollinations 的经典公共接口：

- 输出 768px 图片，浏览器直接请求，无需 Key。
- 公共接口按 IP 限流，约 **45 秒 1 张**，高峰期可能返回 503 排队。
- 生成成功后，豆格会自动裁掉底部水印、去掉背景，再转成拼豆图纸。
- 如果当前网络无法访问该服务，会给出提示；也可以直接点「先用示例图体验」，用项目内置的高对比像素图走完整转换流程。

### 方式二：接入自己的 API（更稳定）

制作台 → **AI 生成** → 点击底部的提供商名称 → **接入自己的 API**。

支持任意 OpenAI 兼容的 `/images/generations` 接口，内置三个预设：

| 提供商 | API 地址 | 模型 | 说明 |
| --- | --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `gpt-image-1` | 质量稳定，需要海外网络 |
| 智谱 BigModel | `https://open.bigmodel.cn/api/paas/v4` | `cogview-3-flash` | 国内可直连，有免费额度 |
| 硅基流动 | `https://api.siliconflow.cn/v1` | `Kwai-Kolors/Kolors` | OpenAI 兼容接口 |

也可以选 **自定义**，填写自己的地址和模型。请求格式为：

```http
POST {baseUrl}/images/generations
Authorization: Bearer {apiKey}
Content-Type: application/json

{
  "model": "your-model",
  "prompt": "...",
  "n": 1,
  "size": "1024x1024"
}
```

响应支持 `data[0].b64_json`、`data[0].url`，以及常见的 `images` / `output` 数组。

> **注意**
>
> - API Key 只保存在本机 `localStorage`，由浏览器直接请求服务商，没有后端代管。请使用有额度限制的 Key，不要在公共电脑上保存长期有效的 Key。
> - 如果服务商不允许浏览器跨域请求（CORS），生成会失败。此时请换用支持 CORS 的接口，或先在别处生成图片再回到「上传图片」。
> - AI 生图输出的是普通插画，不是精确的拼豆网格。豆格负责把它降采样、限色、匹配到真实豆色。

## 一张图纸是怎么生成的

1. 把图片按「填满画布 / 完整显示」画到目标网格上，使用高质量降采样。
2. 从画布边缘开始，清除连通的白底、浅灰背景和阴影；保留主体内部的白色。
3. 对每个格子做亮度 / 对比度 / 饱和度微调。
4. 在 CIE Lab 空间里找最接近的品牌豆色。
5. 如果颜色超过设定值，保留使用量最高的颜色，把其余颜色合并到最接近的保留色。
6. 生成网格、用色统计、四边坐标和方格色号图纸。

拼豆板按 **29 × 29** 标准方板计算；成品尺寸按 **5mm 中豆**估算。照片或细节多的图建议选 **64 / 96 格**，简单图标和卡通图用 **29 / 32 格**就够。色卡色值为屏幕近似值，购买前请以实物色卡为准。

## 导出说明

| 格式 | 内容 |
| --- | --- |
| 图纸 PNG | 标题、四边行列坐标、每个格子的品牌色号、用色清单（Hama 格内省略 H 前缀） |
| 效果图 PNG | 带孔洞和光泽的豆豆效果图，适合分享 |
| 打印 / PDF | A4 竖版排版，可直接浏览器打印或另存为 PDF |
| 材料清单 CSV | 序号、色号、颜色名、HEX、数量、占比，可用 Excel 打开 |

![导出的拼豆图纸示例](docs/blueprint.png)

## 项目结构

```
src/
  components/
    Landing.tsx          首页
    Studio.tsx           制作台主状态与布局
    BeadEditor.tsx       可交互画布
    StaticPattern.tsx    静态预览画布
    ColorPickerModal.tsx 色卡选择
    AISettingsModal.tsx  AI 提供商配置
    ProjectsModal.tsx    本地作品库
    Modal.tsx / Toast.tsx
  data/
    palettes.ts          Hama / Perler / MARD 色卡
    samples.ts           内置示例图纸
  lib/
    color.ts             RGB / Lab / 色彩调整
    pattern.ts           网格、配色、限色、撤销辅助
    image.ts             图片降采样与背景移除
    draw.ts              豆豆 / 图纸绘制
    export.ts            PNG / PDF / CSV 导出
    ai.ts                AI 提供商与提示词
    storage.ts           localStorage 作品库
  types.ts
  styles.css / studio.css / modals.css / responsive.css
tests/
  pattern.test.ts
```

## 常用命令

```bash
pnpm dev        # 开发服务器
pnpm build      # 类型检查 + 生产构建
pnpm preview    # 预览构建产物
pnpm test       # 单元测试（Vitest）
pnpm typecheck  # 只做类型检查
```

## 数据与许可

- 色卡数据整理自 [maxcleme/beadcolors](https://github.com/maxcleme/beadcolors)（MIT）和 [Bitbead 开放色卡](https://www.bitbead.app)（CC BY 4.0）。色值为屏幕近似值，仅用于配色参考。
- 内置示例图为项目原创像素图，用于演示从原图到方格色号的完整转换流程。
- 图标来自 [Lucide](https://lucide.dev)（ISC）。
- 项目代码以 [MIT License](LICENSE) 开源。

如果豆格帮到了你，欢迎点一个 Star，或者把它改成更适合自己的拼豆工作台。
