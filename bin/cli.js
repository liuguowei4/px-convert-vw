#!/usr/bin/env node
const fs = require('node:fs/promises')
const { parseArgs } = require('node:util')
const { convertFile, convertDirectory } = require('../src/files')
const { version } = require('../package.json')

const help = `px-convert-vw ${version}

用法
  px-convert-vw <CSS 文件或目录> [选项]

选项
  -o, --output <路径>     输出文件或目录，默认在输入旁另存，已有文件不会覆盖
  -u, --unit <单位>       vw（默认）、vh、vmin、vmax、rem、% 等
  -w, --width <像素>      设计稿宽度，默认 1920
      --height <像素>     设计稿高度，默认 1080
  -b, --base <像素>       rem 对应的根字号，默认 16
  -p, --precision <位数>  保留 0 到 10 位小数，默认 4
  -h, --help              查看帮助
  -v, --version           查看版本

示例
  px-convert-vw style.css --width 375
  px-convert-vw ./src --output ./dist --unit vh --height 900
  px-convert-vw ./src -u rem -b 16 -p 3

目录会递归转换 .css 文件，保留子目录和文件名。`

function parseOptions(args) {
    const { values, positionals } = parseArgs({
        args,
        allowPositionals: true,
        options: {
            output: { type: 'string', short: 'o' },
            unit: { type: 'string', short: 'u' },
            width: { type: 'string', short: 'w' },
            height: { type: 'string' },
            base: { type: 'string', short: 'b' },
            precision: { type: 'string', short: 'p' },
            help: { type: 'boolean', short: 'h' },
            version: { type: 'boolean', short: 'v' }
        }
    })
    if (values.help || values.version) {
        console.log(values.help ? help : version)
        return
    }
    if (positionals.length !== 1 || !positionals[0].trim()) {
        throw new Error('请指定一个 CSS 文件或目录。运行 px-convert-vw --help 查看用法。')
    }
    return { path: positionals[0], ...values }
}

async function run(defaultConfig) {
    try {
        const args = process.argv.slice(2)
        const options = !args.length && defaultConfig ? defaultConfig : parseOptions(args)
        if (!options) return
        const input = await fs.stat(options.path)
        if (input.isDirectory()) {
            const outputs = await convertDirectory(options)
            console.log(`已转换 ${outputs.length} 个 CSS 文件`)
            for (const file of outputs) console.log(file)
        } else if (input.isFile()) {
            const output = await convertFile(options)
            console.log(`转换完成：${output}`)
        } else {
            throw new Error('输入必须是 CSS 文件或目录')
        }
    } catch (error) {
        const message = error.code === 'EEXIST'
            ? `文件已存在，未覆盖：${error.path}。请更改输出路径或移走已有文件。`
            : error.message
        console.error(`转换失败：${message}`)
        process.exitCode = 1
    }
}

if (require.main === module) run()

module.exports = { run }
