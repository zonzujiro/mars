import fs from 'node:fs'
import { PNG } from 'pngjs'
import { tooling as tools } from './boards.mjs'

export function writeRail(team, f) {
  const [x, y, width, height] = tools[team].rim[0],
    out = new PNG({ width, height })
  PNG.bitblt(
    PNG.sync.read(fs.readFileSync('apps/pda/prototypes/boards/' + team + '.png')),
    out,
    x,
    y,
    width,
    height,
    0,
    0
  )
  fs.writeFileSync(f, PNG.sync.write(out))
}
