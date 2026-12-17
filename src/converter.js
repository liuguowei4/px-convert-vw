const postcss = require('postcss')
const { tokenize, TokenType } = require('@csstools/css-tokenizer')

function convertValue(css, width, unit) {
    return tokenize({ css }).map(([type, raw, , , data]) => {
        if (type !== TokenType.Dimension || data.unit.toLowerCase() !== 'px' || Math.abs(data.value) <= 1) {
            return raw
        }

        const result = data.value / width * 100
        if (!Number.isFinite(result)) {
            throw new RangeError(`转换结果超出数值范围：${raw}`)
        }
        // 例如 20px+30px 中的正号也起到分隔两个尺寸的作用。
        const plus = data.signCharacter === '+' ? '+' : ''
        return `${plus}${result.toFixed(4)}${unit}`
    }).join('')
}

function convert(css, { divisor = 1920, replace = 'vw' } = {}) {
    const width = typeof divisor === 'string' ? Number(divisor) : divisor
    if (!Number.isFinite(width) || width <= 0) {
        throw new RangeError('divisor 必须是大于 0 的有限数值')
    }
    if (typeof replace !== 'string' || !/^(?:[sld]?v(?:w|h|i|b|min|max)|%)$/i.test(replace)) {
        throw new TypeError('replace 必须是视口单位（如 vw）或 %')
    }

    const root = postcss.parse(css, { map: false })
    root.walkDecls(decl => {
        // PostCSS 的标准化值可能丢失行内注释，优先使用原文。
        const raw = decl.raws.value?.raw ?? decl.value
        decl.value = convertValue(raw, width, replace)
    })
    return root.toString()
}

module.exports = { convert }
