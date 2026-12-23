import * as characters from '../simulation/characters.js'
import { save } from './records.js'
import { draw } from './navigation.js'
import { entityPreview } from '../views/character.js'
import { title, tag, b, teamName, sym, input, esc } from '../views/controls.js'
import { selectLayout } from './layout.js'
import { ceremony } from './scenes.js'
import { teamPick } from '../views/organization.js'

export function retire(ctx, owner, el) {
  ctx.ports.browser.cancelRetirement()
  if (
    !el.isConnected ||
    document.hidden ||
    owner !== ctx.state.p.id ||
    ctx.state.p.dead ||
    ctx.state.p.ended ||
    ctx.state.p.closed
  )
    return
  const next = characters.retire(ctx.state.p, ctx.state.archive, owner, ctx.ports.uid)
  if (!next || save(ctx, next.player, next.archive) === false)
    return ctx.ports.browser.toast('Не вдалося зберегти архів. Персонаж залишається в грі.')
  ctx.ports.pilot?.changed?.()
  ctx.replacePlayer(next.player)
  ctx.patch({ archive: next.archive })
  ctx.patch({ running: false })
  ctx.ports.browser.close()
  ctx.patch({ trail: [] })
  ctx.patch({ page: 'Стан' })
  draw(ctx)
  ctx.ports.screen.scrollTop = 0
}

export function retirement(ctx) {
  if (ctx.state.p.ended || ctx.state.p.dead || ctx.state.p.closed || !ctx.state.p.started) return
  ctx.ports.browser.presentSheet(
    'retire',
    '<div class="retire">' +
      entityPreview(ctx.model(), ctx.state.p) +
      title('Завершити історію персонажа?') +
      '<p>Це сюжетна смерть. Повернути цього персонажа до гри буде неможливо.</p>' +
      '<p>Фото, знахідки, досягнення й хронологія залишаться в архіві. Баланс, речі та прогрес завдання не перейдуть до нового персонажа.</p>' +
      tag('Для звичайного відродження скористайтеся «Мене вбили».') +
      '<button class="holdEnd"><span>Утримуйте 3 с, щоб завершити</span></button>' +
      b('close', 'Скасувати', 'link') +
      '</div>',
    true
  )
  const el = ctx.ports.modal.querySelector('.holdEnd')
  function startHold(e) {
    if (
      ctx.ports.browser.holding() ||
      e.repeat ||
      (e.type === 'pointerdown' && (!e.isPrimary || e.button !== 0))
    )
      return
    if (e.type === 'pointerdown') el.setPointerCapture(e.pointerId)
    const owner = ctx.state.p.id
    el.classList.add('holding')
    const timer = setTimeout(() => ctx.ports.dispatch('retire', owner, el), 3000)
    ctx.ports.browser.onRelease(() => {
      clearTimeout(timer)
      el.classList.remove('holding')
    })
  }
  el.onpointerdown = startHold
  el.onpointermove = (e) => {
    const r = el.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      ctx.ports.browser.cancelRetirement()
  }
  el.onkeydown = (e) => {
    if ([' ', 'Enter'].includes(e.key)) {
      e.preventDefault()
      startHold(e)
    }
  }
  el.oncontextmenu = (e) => e.preventDefault()
  el.onblur =
    el.onkeyup =
    el.onpointerup =
    el.onpointercancel =
    el.onlostpointercapture =
      ctx.ports.browser.cancelRetirement
}

export function activateCharacter(ctx) {
  const old = ctx.state.p,
    d = old.draft
  if (!old.ended || !d) return
  const next = characters.activate(old, ctx.ports.uid, teamName(ctx.model(), d.team))
  if (save(ctx, next, ctx.state.archive) === false)
    return ctx.ports.browser.toast('Не вдалося зберегти персонажа')
  ctx.ports.pilot?.changed?.()
  ctx.replacePlayer(next)
  ctx.patch({ role: 0 })
  ctx.patch({ page: 'Стан' })
  ctx.patch({ trail: [] })
  ctx.patch({ back: {} })
  ctx.patch({ pending: null, packet: null, quote: null })
  selectLayout(ctx)
  draw(ctx)
  ctx.ports.screen.scrollTop = 0
  ceremony(ctx, true)
}

export function profile(ctx, start) {
  if (start && ctx.state.p.ended) {
    const draft = ctx.state.p.draft
    ctx.patch({ photo: draft?.photo || '' })
    return ctx.ports.browser.inputSheet(
      title('Новий персонаж') +
        '<img id="portrait" class="face" ' +
        (ctx.state.photo ? 'src="' + ctx.state.photo + '"' : 'hidden') +
        '>' +
        b('portrait', sym('person') + 'Фото з камери ›', 'row') +
        input('name', 'Позивний', draft?.name || '', 26) +
        '<label>Легенда<textarea id="bio" maxlength="420">' +
        esc(draft?.bio || '') +
        '</textarea></label>' +
        tag('Стартова фракція · Вільні') +
        b('save', 'До активації', 'primary'),
      true
    )
  }
  ctx.patch({ photo: start ? '' : ctx.state.p.photo })
  ctx.ports.browser.inputSheet(
    title(start ? 'Ініціалізація' : 'Профіль') +
      '<img id="portrait" class="face" ' +
      (ctx.state.photo ? 'src="' + ctx.state.photo + '"' : 'hidden') +
      '>' +
      b('portrait', sym('person') + 'Фото з камери ›', 'row') +
      '<label>Позивний<input id="name" maxlength="26" value="' +
      (start ? '' : esc(ctx.state.p.name)) +
      '"></label><label>Легенда<textarea id="bio" maxlength="420">' +
      (start ? '' : esc(ctx.state.p.bio)) +
      '</textarea></label>' +
      (start
        ? teamPick(ctx.model(), true) +
          tag(
            (ctx.state.role === 3 ? 'Інші фракції — за схваленням керівника. ' : '') +
              'Поточну історію буде архівовано.'
          )
        : '') +
      b('save', 'Зберегти', 'primary'),
    true
  )
}
