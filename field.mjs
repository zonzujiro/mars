import fs from 'node:fs'
import path from 'node:path'
import { bundle } from './apps/pda/prototypes/v5/bundle.mjs'

// Use only the public illustration and audio allowlist from the local art export.
// Never copy a previous release's JavaScript, HTML or game data.
const media = process.env.MARS_ART || '.local/v5-art'
const dest = path.resolve('apps/pda/public/field')
const assets = [
  'free-1.webp',
  'ghost-1.webp',
  'chemist-1.webp',
  'bandit-1.webp',
  'chronicle-4.jpeg',
  'chronicle-16.jpeg',
  'chronicle-12.jpeg',
  'chronicle-21.jpeg',
  'chronicle-10.jpeg',
  'radio0.mp3'
]
for (const team of ['ghost', 'chem', 'bandit', 'free']) assets.push(team + '.jpg')
for (const file of assets)
  if (!fs.existsSync(path.join(media, file)))
    throw Error('Missing ' + file + ' in ' + media + '. See README: MARS_ART')
await bundle(dest, true)
// Public faction illustrations already shipped with the MARS site.
for (const key of ['free', 'ghost', 'chemist', 'bandit']) {
  const file = key + '-2.webp'
  fs.copyFileSync(path.join('apps/website/public/assets', file), path.join(dest, file))
}
for (const [i, team] of ['ghost', 'bandit', 'chem', 'free'].entries()) {
  fs.copyFileSync('apps/pda/prototypes/v5/bezel' + i + '.webp', path.join(dest, team + '-bezel.webp'))
}
for (const file of assets) fs.copyFileSync(path.join(media, file), path.join(dest, file))
for (const font of ['oswald', 'roboto', 'roboto-condensed', 'exo-2'])
  fs.copyFileSync(
    'node_modules/@fontsource-variable/' + font + '/LICENSE',
    dest + '/' + font + '-LICENSE.txt'
  )
fs.copyFileSync('apps/pda/prototypes/v5/Caveat-LICENSE.txt', dest + '/Caveat-LICENSE.txt')
