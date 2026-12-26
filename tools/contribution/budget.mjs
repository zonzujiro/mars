import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { parseSync } from 'vite'
import { gzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
export function verify(files, paths, synthetic) {
  const cached = new Set(paths)
  if (cached.size !== paths.length) throw Error('Duplicate offline URL')
  let startup = new Set()
  function requireAsset(url) {
    const name = url.endsWith('/') ? url + 'index.html' : url
    if (!files.has(name)) throw Error('Missing offline asset ' + url)
    if (!cached.has(url)) throw Error('Not cached ' + url)
    return name
  }
  function visit(url, parent = '/') {
    if (url.startsWith('data:') || url.startsWith('#')) return
    const target = new URL(url, new URL(parent, 'https://pilot.invalid'))
    if (target.origin !== 'https://pilot.invalid') throw Error('External startup asset ' + url)
    const file = requireAsset(target.pathname)
    if (startup.has(file)) return
    startup.add(file)
    const body = files.get(file).toString()
    if (file.endsWith('.html'))
      for (const [, src] of body.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi))
        visit(src, file)
    if (file.endsWith('.css'))
      for (const [, double, single, bare] of body.matchAll(
        /url\(\s*(?:"([^"]+)"|'([^']+)'|([^)'"\s]+))\s*\)/g
      ))
        visit(double ?? single ?? bare, file)
    if (file.endsWith('.css'))
      for (const [, src] of body.matchAll(/@import\s*["']([^"']+)["']/gi)) visit(src, file)
    if (file.endsWith('.webmanifest')) for (const icon of JSON.parse(body).icons) visit(icon.src, file)
    if (file.endsWith('.js')) {
      const { program, errors } = parseSync(file, body)
      if (errors.length) throw Error('Invalid startup JS ' + file)
      function lazy(node) {
        if (!node || typeof node !== 'object') return
        if (node.type === 'ImportExpression' && typeof node.source?.value === 'string')
          visit(node.source.value, file)
        if (
          node.type === 'ImportExpression' &&
          node.source.type === 'TemplateLiteral' &&
          !node.source.expressions.length
        )
          visit(node.source.quasis[0].value.cooked, file)
        for (const child of Object.values(node)) lazy(child)
      }
      lazy(program)
      for (const node of program.body) if (node.source) visit(node.source.value, file)
    }
  }
  for (const path of paths) requireAsset(path)
  for (const name of files.keys()) requireAsset(name.replace(/\/index\.html$/, '/'))
  visit('/')
  if (![...startup].some((x) => x.endsWith('.js'))) throw Error('Missing startup script')
  if (![...startup].some((x) => x.endsWith('.css'))) throw Error('Missing startup stylesheet')
  const sizes = (names) => {
    let raw = 0,
      gzip = 0
    for (const name of names) {
      const bytes = files.get(name)
      raw += bytes.length
      gzip += gzipSync(bytes).length
    }
    return { raw, gzip }
  }
  const launch = startup
  startup = new Set()
  visit('/field/')
  if (![...startup].some((x) => x.endsWith('.css'))) throw Error('Missing field startup stylesheet')
  if (![...startup].some((x) => x.endsWith('.js'))) throw Error('Missing field startup script')
  const report = {
    media: synthetic ? 'synthetic' : 'external',
    startup: sizes(launch),
    field: sizes(startup),
    offline: sizes(files.keys()),
    cached: cached.size,
    dependencies: [...launch],
    fieldDependencies: [...startup]
  }
  for (const [name, raw, gzip] of [
    ['startup', 1150000, 620000],
    ['field', synthetic ? 8200000 : Infinity, synthetic ? 7600000 : Infinity],
    ['offline', synthetic ? 15000000 : Infinity, synthetic ? 12500000 : Infinity]
  ]) {
    if (report[name].raw > raw || report[name].gzip > gzip)
      throw Error('Budget exceeded ' + name + ' ' + JSON.stringify(report[name]))
  }
  return report
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = new Map(
    readdirSync('dist', { recursive: true })
      .filter((f) => f !== 'sw.js' && !f.startsWith('guide/') && statSync('dist/' + f).isFile())
      .map((f) => ['/' + f, readFileSync('dist/' + f)])
  )
  const paths = JSON.parse(readFileSync('dist/sw.js', 'utf8').match(/^const paths=(.+)$/m)[1])
  const result = verify(files, paths, process.env.MARS_ART === '.local/check-art')
  mkdirSync('.local', { recursive: true })
  writeFileSync('.local/budget.json', JSON.stringify(result))
  console.log('Offline budget', JSON.stringify(result))
}
