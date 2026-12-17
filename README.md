# px-convert-vw

按设计稿宽度将 CSS 声明中的 `px` 转成 `vw`。例如，1920px 设计稿上的 192px 对应 10vw。

**v1.1 会另存结果，保留源文件。** 如果目标文件已存在，程序会停止并提示更换输出路径。

## 快速开始

推荐使用 Node.js 22.12 或更高版本。使用 Node.js 20 的项目需要 20.19 或更新的 20.x 版本。

在仓库根目录运行以下命令。

```sh
npm ci
npm run dev
```

默认读取 [example.css](./example.css)，生成同目录下的 `example.vw.css`。安装依赖后也可以直接运行 `node index.js`。

## 转换示例

```css
/* 输入 */
.icon-16px {
    width: calc(100% - 192px);
    margin: -12.5px 0.5px;
    border: 1px solid #ccc;
    background: url("logo-32px.png") 96px 0;
}

/* 输出 */
.icon-16px {
    width: calc(100% - 10.0000vw);
    margin: -0.6510vw 0.5px;
    border: 1px solid #ccc;
    background: url("logo-32px.png") 5.0000vw 0;
}
```

- 按 `px 数值 / divisor × 100` 换算，保留四位小数。绝对值小于或等于 `1px` 的尺寸保持原样。
- 支持负数、小数、CSS 自定义属性、`calc()` 和 `var()` 中的回退值。
- 保留选择器、字符串、注释、URL 和媒体查询条件。媒体查询内部的样式声明仍会转换。
- 输入为 UTF-8 编码的纯 CSS 文件。请先去掉 HTML 的 `<style>` 标签。

## 转换自己的文件

修改 [package.json](./package.json) 中的 `config`，然后运行 `npm run dev`。例如，按 1366px 宽度转换 `styles/home.css`。

```json
{
  "config": {
    "path": "styles/home.css",
    "divisor": 1366,
    "replace": "vw",
    "output": "styles/home.mobile.css"
  }
}
```

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `path` | `example.css` | 输入文件路径 |
| `divisor` | `1920` | 设计稿宽度，必须为有限正数，也可以写成字符串 `"1920"` |
| `replace` | `"vw"` | 支持视口单位和 `"%"`。换算公式不变，请用 `divisor` 指定对应的基准尺寸 |
| `output` | 可省略 | 省略时在原目录生成 `文件名.单位.css`，百分比输出使用 `文件名.percent.css` |

相对路径以运行命令的目录为准。请确保输出目录已存在。再次转换时，可修改 `output` 或先移走旧的输出文件。

使用 `%` 时要注意，百分比的参照尺寸取决于 CSS 属性和布局。工具不会自动测量容器，结果可能与 `vw` 的实际显示效果不同。

## 在 Node.js 中调用

在项目根目录的脚本中可以直接引入转换函数。引入模块不会触发文件读写。

```js
const { convert, convertFile } = require('./')

const css = convert('.card { width: 75px; }', { divisor: 375 })
console.log(css) // .card { width: 20.0000vw; }

convertFile({ path: 'example.css', output: 'preview.css' })
    .then(output => console.log(output))
    .catch(console.error)
```

运行 `npm test` 可检查换算规则、配置校验和文件保护行为。
