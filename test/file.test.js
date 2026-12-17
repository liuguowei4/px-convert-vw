const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { convertFile } = require('..')

const css = '\uFEFF.card { width: 192px; }\r\n'

async function fixture(t, content = css) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'px-convert-vw-'))
    t.after(() => fs.rm(dir, { recursive: true, force: true }))
    const input = path.join(dir, 'card.min.css')
    await fs.writeFile(input, content)
    return { dir, input }
}

test('默认在源文件旁生成新文件，保留原文、BOM 和换行符', async t => {
    const { dir, input } = await fixture(t)
    const output = await convertFile({ path: input })
    assert.equal(output, path.join(dir, 'card.min.vw.css'))
    assert.equal(await fs.readFile(output, 'utf8'), css.replace('192px', '10.0000vw'))
    assert.equal(await fs.readFile(input, 'utf8'), css)
})

test('支持自定义输出、设计稿宽度和单位', async t => {
    const { dir, input } = await fixture(t)
    const output = path.join(dir, 'custom.css')
    await convertFile({ path: input, output, divisor: '384', replace: '%' })
    assert.equal(await fs.readFile(output, 'utf8'), css.replace('192px', '50.0000%'))
})

test('拒绝覆盖源文件或已有输出', async t => {
    const { dir, input } = await fixture(t)
    const existing = path.join(dir, 'card.min.vw.css')
    await fs.writeFile(existing, '/* 手工修改的内容 */')
    await assert.rejects(convertFile({ path: input, output: input }), { code: 'EEXIST' })
    await assert.rejects(convertFile({ path: input }), { code: 'EEXIST' })
    assert.equal(await fs.readFile(existing, 'utf8'), '/* 手工修改的内容 */')
    assert.equal(await fs.readFile(input, 'utf8'), css)
})

test('文件读取失败或配置无效时不产生输出', async t => {
    const { dir, input } = await fixture(t)
    await assert.rejects(convertFile({ path: path.join(dir, 'missing.css') }), { code: 'ENOENT' })
    await assert.rejects(convertFile({ path: input, divisor: 0 }), /divisor/)
    await assert.rejects(convertFile({ path: input, replace: '' }), /replace/)
    await assert.rejects(convertFile({ path: input, output: ' ' }), /output/)
    assert.deepEqual(await fs.readdir(dir), [path.basename(input)])
})

test('CSS 解析失败时不改源文件或创建输出', async t => {
    const broken = '.box { padding: 20px;'
    const { dir, input } = await fixture(t, broken)
    await assert.rejects(convertFile({ path: input }), { name: 'CssSyntaxError' })
    assert.equal(await fs.readFile(input, 'utf8'), broken)
    assert.deepEqual(await fs.readdir(dir), [path.basename(input)])
})
