import type { Action } from './routing.ts'

const usage='Usage: pipeline (start|status|approve|clear-leftovers) <issue> or pipeline send back <issue> "<comment>" or pipeline (login|status|restart|website|wait)'
export function issueNumber(value?:string) {
  if (!value || !/^[1-9]\d*$/.test(value)) throw new Error(usage)
  return value
}

export function parse(args: string[]): [string, Action] {
  const [command, second, third, ...rest] = args
  const issue = command === 'send' ? third : second
  if (issue) {
    issueNumber(issue)
    if (args.length === 2 && (command === 'start' || command === 'status' || command === 'approve')) {
      return [issue, { command }]
    }
    if (command==='approve' && third==='file' && rest.length) return [issue,{command,file:rest}]
    const comment = rest.join(' ')
    if (command === 'send' && second === 'back' && comment.trim()) {
      return [issue, { command: 'send back', comment }]
    }
  }
  throw new Error(usage)
}
