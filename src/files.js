const fs = require('node:fs/promises')
const path = require('node:path')
const { convertCss, resolveOptions } = require('./converter')

function fileOptions(options) {
    const { path: input, output } = options
    if (typeof input !== 'string' || !input.trim()) {
        throw new TypeError('path 必须是有效的输入路径')
    }
    if (output !== undefined && (typeof output !== 'string' || !output.trim())) {
        throw new TypeError('output 必须是有效的输出路径')
    }
    const settings = resolveOptions(options)
    const suffix = settings.unit === '%' ? 'percent' : settings.unit
    return { input, output, settings, suffix }
}

async function readCss(input, settings) {
    const css = await fs.readFile(input, 'utf8')
    return convertCss(css, settings, input)
}

async function writeNew(target, css) {
    await fs.mkdir(path.dirname(target), { recursive: true })
    // 即使另一个进程抢先创建了文件，也不会覆盖它。
    await fs.writeFile(target, css, { flag: 'wx' })
}

async function convertFile(options) {
    const { input, output, settings, suffix } = fileOptions(options)
    const { dir, name } = path.parse(input)
    const target = output ?? path.join(dir, `${name}.${suffix}.css`)
    const result = await readCss(input, settings)
    await writeNew(target, result)
    return target
}

async function existingEntry(file) {
    try {
        return await fs.lstat(file)
    } catch (error) {
        if (error.code !== 'ENOENT') throw error
    }
}

async function collectFiles(source, destination) {
    // 比较真实路径，输入路径经过符号链接或 Windows 联接时也能排除输出目录。
    const excluded = await existingEntry(destination) ? await fs.realpath(destination) : destination
    if (path.relative(source, excluded) === '') {
        throw new Error('输出目录不能与输入目录相同')
    }
    const jobs = []
    async function visit(dir, out) {
        const start = jobs.length
        const entries = await fs.readdir(dir, { withFileTypes: true })
        for (const entry of entries) {
            const input = path.join(dir, entry.name)
            const target = path.join(out, entry.name)
            if (entry.isDirectory()) {
                if (entry.name === 'node_modules' || entry.name === '.git') continue
                if (path.relative(input, excluded) === '') continue
                await visit(input, target)
            } else if (entry.isFile() && /\.css$/i.test(entry.name)) {
                jobs.push({ input, target })
            }
        }
        // 没有 CSS 的子树不会写入，不应因同名文件阻止其他目录转换。
        if (jobs.length === start) return
        const existing = await existingEntry(out)
        if (existing && !existing.isDirectory()) {
            throw new Error(`输出目录不能是文件或符号链接：${out}`)
        }
    }
    await visit(source, destination)
    for (const { target } of jobs) {
        if (await existingEntry(target)) {
            throw Object.assign(new Error(`文件已存在：${target}`), { code: 'EEXIST', path: target })
        }
    }
    return jobs
}

async function convertDirectory(options) {
    const { input, output, settings, suffix } = fileOptions(options)
    const source = await fs.realpath(input)
    if (!output && source === path.parse(source).root) {
        throw new Error('转换根目录时请指定 output')
    }
    const destination = output ? path.resolve(output) : `${path.resolve(input)}.${suffix}`
    const jobs = await collectFiles(source, destination)
    if (!jobs.length) throw new Error(`未找到 CSS 文件：${source}`)

    // 先检查整批路径并完成解析，避免某个 CSS 语法错误留下半批文件。
    for (const job of jobs) job.css = await readCss(job.input, settings)
    for (const job of jobs) await writeNew(job.target, job.css)
    return jobs.map(job => job.target)
}

module.exports = { convertFile, convertDirectory }
