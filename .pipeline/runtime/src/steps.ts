import { briefFile, type Table } from './record.ts'
import type { Paths, Task } from './state.ts'
import type { Profile } from './project.ts'

const unchanged="Leave the working copy's `git status` unchanged; building and ignored output are fine."
const statuses = {
  Agree:['Criteria ready'], Prototype:['Prototype ready'], Build:['Built'],
  Check:['Passed','Must fix'],
}
export type AgentStep = keyof typeof statuses
// Merge has no agent. The program brings main in itself.
export type Step = AgentStep | 'Merge'
export type Result = {
  status:string, reason:string,
  prototype?:string, criteria?:{id:string,text:string}[],
  proofs?:Record<string,string>,
  verdicts?:Record<string,{met:boolean,evidence:string}>, known_failures?:{test:string,why:string,issue:number}[],
}
const outcomes=(step:AgentStep)=>[...statuses[step],'Needs your decision']

const text={type:'string'}
const filled={type:'string',minLength:1}
function object(properties:Record<string,object>) {
  return {type:'object',additionalProperties:false,required:Object.keys(properties),properties}
}

// The handover between the steps. The agent's command line refuses an answer that doesn't fit,
// so a finished step always has every criterion, proof and verdict.
export function resultSchema(step:AgentStep, criteria:Table=[]) {
  const each=(value:object)=>object(Object.fromEntries(criteria.map(([id])=>[id,value])))
  return object({
    status:{type:'string',enum:outcomes(step)}, reason:text,
    ...(step==='Agree' ? {
      prototype:{...text,description:'The new screen to show the owner first. Empty when there is none.'},
      criteria:{type:'array',items:object({id:{type:'string',pattern:'^(AC|P)-[1-9][0-9]*$'},text:filled})},
    } : step==='Build' ? {proofs:each({...filled,description:'The test that proves it, or what to look at in the app'})}
      : step==='Check' ? {verdicts:each(object({met:{type:'boolean'},evidence:filled})),
        known_failures:{type:'array',description:'Tests that are just as red in the copy of main',
          items:object({test:filled,why:filled,issue:{type:'number',description:'The open GitHub issue about it, or 0'}})}}
      : {}),
  })
}

type Schema = {type:string, enum?:unknown[], properties?:Record<string,Schema>, items?:Schema}
function fits(schema:Schema, value:unknown):boolean {
  if (schema.type==='array') return Array.isArray(value) && value.every(item=>fits(schema.items!,item))
  if (schema.type!=='object') return typeof value===schema.type && (!schema.enum || schema.enum.includes(value))
  const keys=Object.keys(schema.properties!)
  return !!value && typeof value==='object' && Object.keys(value).length===keys.length &&
    keys.every(key=>fits(schema.properties![key]!,value[key as keyof typeof value]))
}

export function parseResult(step:AgentStep, data:unknown, criteria?:Table):Result {
  if (!fits(resultSchema(step,criteria) as Schema,data)) throw new Error('Invalid '+step+' result. It does not match the schema.')
  const result=data as Result
  if (result.status!=='Built' && !result.reason.trim()) throw new Error(result.status+' requires an explanation for the owner.')
  return result
}

// An agent may write "none" where the answer should be empty.
export const given=(value='')=>/^none\b/i.test(value.trim()) ? '' : value.trim()

export const permissions = {
  Agree: { code: false }, Prototype: { code: true }, Build: { code: true }, Check: { code: false },
}

function projectContext(paths:Paths,profile:Profile,resumed:boolean) {
  const commands = Object.entries(profile.commands).map(([name, script]) => `${name} = ${script}`)
  return [
    `Record: ${paths.record}`,
    `Working copy: ${paths.worktree}/ (main branch: ${profile.main})`,
    ...(resumed && (commands.length || Object.keys(profile.sources).length)
      ? ['Use these current main copies in place of earlier paths.'] : []),
    ...(resumed ? commands
      : [`Commands: ${commands.join(', ') || 'none configured'}`]),
    `Sources: as listed in the record and ${JSON.stringify(profile.sources)}.`,
  ]
}

export function promptFor(task:Task,paths:Paths,profile:Profile,sessionId:string,reusedCopy=false) {
  const {comment}=task
  const step=task.step as AgentStep
  const resumed=task.attempts.some(a=>a.sessionId===sessionId && a.step===step && (a.initialized || a.result))
  const lines = [
    `You are the ${step} agent for issue #${paths.issue}.`,
    ...(resumed ? [] : [briefFile(step.toLowerCase()),briefFile('common')]),
    ...((step === 'Agree' || step === 'Check') ? [`The issue: gh issue view ${paths.issue}.`] : []),
    ...projectContext(paths,profile,resumed),
    permissions[step].code ? 'You may edit and commit worktree code and tests.' : unchanged,
    ...(task.updateBase ? ['Merging main '+task.updateBase+' into the task branch has conflicts. Resolve them so both changes keep working, commit the merge, and say in reason what the resolution changed.'] : []),
    'Results: '+outcomes(step).join(' | '),
  ]
  if (step==='Prototype' && profile.prototype) lines.push(profile.prototype)
  if (task.prototype) lines.push(task.prototype)
  if (resumed && task.attempts.at(-1)?.error==='Interrupted') lines.push('Your step was interrupted.')
  if (task.restore) lines.push(task.restore.message)
  if (task.correcting) lines.push('Correct the record or the result.')
  for (const answer of task.answers) if (answer.comment && answer.comment!==comment) lines.push('Owner at '+answer.step+': '+answer.comment)
  if (comment) lines.push('Handoff or owner comment:\n'+comment)
  if (step === 'Check') {
    if (!profile.commands.full_checks) lines.push('No full checks are configured.')
    const full=task.attempts.findLast(a=>a.full || (a.step==='Check' && a.result))?.full
    if (full?.code) lines.push(`The program ran the full checks on ${full.head}. They are red, exit code ${full.code}. Output: ${full.output}.`)
    if (task.setupCommit && profile.setup) lines.push('The task app runs commit '+task.setupCommit+'.')
    if (task.startCommit) lines.push(`Copy of main: ${paths.startCopy} at ${task.startCommit}. No app runs from it. Use the two copies one after the other; they share ports and a database. You may change files there, but leave its HEAD alone and do not commit.`)
    if (task.startLane) lines.push(reusedCopy
      ? 'It still has your earlier edits, saved in '+paths.state+'/start/changes.txt.'
      : 'It is fresh, without edits from earlier attempts.')
  }
  return lines.join('\n')
}
