import { beginCharacter } from './transition.js'
import { save, log } from './records.js'
import { draw } from './navigation.js'
import { selectLayout } from './layout.js'
import { teamName } from '../views/controls.js'
import * as characters from '../simulation/characters.js'

// Read form fields before the sheet closes. Only a successful submission
// continues to the normal close and navigation path.
function saveCharacter(ctx, group) {
  const name = ctx.ports.$('#name').value.trim()
  if (!name) return ctx.ports.browser.toast('Введіть позивний')
  if (ctx.state.p.ended) {
    const draft = {
      id: ctx.ports.uid(),
      name,
      team: 'free',
      photo: ctx.state.photo,
      bio: ctx.ports.browser.field('bio')
    }
    if (save(ctx, { ...ctx.state.p, draft }) === false) {
      return ctx.ports.browser.toast('Не вдалося зберегти персонажа. Перевірте вільне місце.')
    }
    ctx.updatePlayer({ draft })
    ctx.ports.browser.close()
    draw(ctx)
    ctx.ports.screen.scrollTop = 0
    return
  }
  if (ctx.ports.$('#team')) {
    if (!ctx.state.p.ended && !ctx.state.p.closed)
      ctx.patch({ archive: [{ name: ctx.state.p.name, log: ctx.state.p.log }, ...ctx.state.archive] })
    const office = ctx.state.p.office,
      bonus = ctx.state.p.bonus,
      round = ctx.state.p.round || 1,
      started = ctx.state.p.started,
      seen = ctx.state.p.seen
    beginCharacter(ctx, {
      ...characters.fresh(ctx.ports.uid, name, group || 'free'),
      round,
      started,
      seen,
      office: office ? { ...office, sales: [] } : undefined,
      bonus
    })

    ctx.patch({ running: false })
    log(ctx, 'team', teamName(ctx.model(), ctx.state.p.team), 'Реєстрація')
    ctx.patch({ role: ctx.state.p.started ? 0 : 3 })
    selectLayout(ctx)
    ctx.patch({ page: ctx.state.p.started ? 'Стан' : 'Майстер гри' })
    ctx.patch({ trail: [] })
  }
  ctx.updatePlayer({ name, photo: ctx.state.photo, bio: ctx.ports.$('#bio').value })
  return true
}
export function submitForm(ctx, a, group) {
  if (a === 'save') {
    return saveCharacter(ctx, group)
  }
  if (a === 'offer') {
    const sum = ctx.ports.browser.readAmount('price'),
      reason = ctx.ports.$('#reason').value.trim()
    if (!Number.isInteger(sum) || sum < 1 || sum > 99999 || !reason)
      return ctx.ports.browser.toast('Перевірте суму й призначення')
    const secret = ctx.ports.$('#kind')?.value === 'SECRET' ? ctx.ports.browser.field('secret') : ''
    if (ctx.ports.$('#kind')?.value === 'SECRET' && !secret)
      return ctx.ports.browser.toast('Введіть відомості для покупця')
    ctx.updatePlayer({
      bills: [
        { kind: 'sale', sum, reason, secret, key: ctx.ports.$('#kind')?.value || 'PAY', id: ctx.ports.uid() },
        ...(ctx.state.p.bills ?? [])
      ]
    })

    save(ctx)
  }
  return submitEquipment(ctx, a)
}
function submitEquipment(ctx, a) {
  if (a === 'bonusSave') {
    const n = ctx.ports.browser.readAmount('bonus')
    if (!Number.isInteger(n) || n < 0 || n > 99999) return ctx.ports.browser.toast('Перевірте суму')
    ctx.updatePlayer({ bonus: n })
  }
  if (a === 'addPhysical') {
    const t = ctx.ports.$('#physical').value.trim()
    if (!t) return ctx.ports.browser.toast('Введіть назву речі')
    ctx.updatePlayer({ physical: [...(ctx.state.p.physical ?? []), t] })
  }

  return true
}
