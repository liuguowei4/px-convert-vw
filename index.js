const fs = require('node:fs/promises')
const path = require('node:path')
const { convert } = require('./src/converter')

function defaultOutput(input, unit) {
    const { dir, name } = path.parse(input)
    const suffix = unit === '%' ? 'percent' : unit
    return path.join(dir, `${name}.${suffix}.css`)
}

async function convertFile({ path: input, output, divisor, replace = 'vw' }) {
    if (typeof input !== 'string' || !input.trim()) {
        throw new TypeError('path 必须是有效的输入文件路径')
    }
    if (output !== undefined && (typeof output !== 'string' || !output.trim())) {
        throw new TypeError('output 必须是有效的输出文件路径')
    }

    const css = await fs.readFile(input, 'utf8')
    const result = convert(css, { divisor, replace })
    const target = output ?? defaultOutput(input, replace)
    // 独占创建，即使目标指向源文件或另一个进程正在写入，也不会覆盖。
    await fs.writeFile(target, result, { flag: 'wx' })
    return target
}

if (require.main === module) {
    convertFile(require('./package.json').config)
        .then(target => console.log(`转换完成：${target}`))
        .catch(error => {
            const message = error.code === 'EEXIST'
                ? `文件已存在，未覆盖：${error.path}。请更改 config.output 或移走已有文件。`
                : error.message
            console.error(`转换失败：${message}`)
            process.exitCode = 1
        })
}

module.exports = { convert, convertFile }
