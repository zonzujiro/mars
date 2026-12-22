import { createTurn } from './commands/transition.js'
import { initialize } from './commands/setup.js'
import { action } from './commands/actions.js'
import { go, goBack, draw } from './commands/navigation.js'
import { advanceClock } from './commands/field.js'
import { receive } from './commands/scanner.js'
import { retire } from './commands/character.js'
import { dropWidget } from './commands/layout.js'

export function execute(previous, operation, args, ports) {
  const ctx = createTurn(previous, ports)
  switch (operation) {
    case 'init':
      initialize(ctx)
      break
    case 'action':
      action(ctx, ...args)
      break
    case 'go':
      go(ctx, ...args)
      break
    case 'back':
      goBack(ctx)
      break
    case 'draw':
      draw(ctx)
      break
    case 'tick':
      advanceClock(ctx, ...args)
      break
    case 'receive':
      receive(ctx, ...args)
      break
    case 'retire':
      retire(ctx, ...args)
      break
    case 'drop':
      dropWidget(ctx, ...args)
      break

    case 'finishClose':
      ctx.ports.browser.close()
      if (ctx.state.running && ctx.state.page !== 'Торгівля') draw(ctx)
      break
    default:
      throw Error('Unknown operation ' + operation)
  }
  return ctx.state
}
