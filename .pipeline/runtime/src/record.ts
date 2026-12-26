import { readFileSync, writeFileSync } from 'node:fs'
import type { Paths, Task } from './state.ts'

export function template(issue: string) {
  return briefFile('record-template').replace('<n>',issue)
}

export function briefFile(name:string) {
  return readFileSync(new URL('../briefs/'+name+'.md',import.meta.url),'utf8')
}

export function section(record:string,name:string) {
  return record.replaceAll('\r\n','\n').split('## '+name+'\n')[1]?.split('\n## ')[0]?.trim() ?? ''
}

// ID, criterion, proof, verdict. The program keeps them and writes the table for people.
export type Table = string[][]

export function writeCriteria(paths:Paths, task:Task) {
  const cell=(value:string)=>value.trim().replace(/\s*\n\s*/g,' ').replaceAll('|','\\|')
  const rows=(task.criteria ?? []).map(row=>'| '+row.map(cell).join(' | ')+' |')
  const text=['## Criteria',...(task.frozen ? [task.frozen] : []),
    '| ID | Criterion | Proof | Check |','| -- | --------- | ----- | ----- |',...rows,'',''].join('\n')
  const record=readFileSync(paths.record,'utf8')
  const old=/^## Criteria[ \t]*\n(?:(?!## ).*(?:\n|$))*/m
  writeFileSync(paths.record,old.test(record) ? record.replace(old,()=>text) : record.trimEnd()+'\n\n'+text)
}

export const date=(at:number)=>new Date(at).toISOString().slice(0,10)
export const firstLine=(reason:string)=>reason.split(/\r?\n/)[0]!.trim()

export function selectedRows(table:Table,comment:string) {
  let note=comment.replace(/^split:\s*/i,'').trim()
  const ids=new Set<string>()
  for (;;) {
    const match=/^((?:AC|P)-[1-9]\d*),?(?:\s+|$)/.exec(note)
    if (!match) break
    ids.add(match[1]!)
    note=note.slice(match[0].length)
  }
  const rows=table.filter(row=>ids.has(row[0]!))
  if (!rows.length || rows.length!==ids.size || rows.length===table.length)
    throw new Error('Name at least one existing criterion and leave at least one row.')
  if (!table.some(([id])=>id!.startsWith('AC-') && !ids.has(id!)))
    throw new Error('Leave at least one acceptance criterion in the draft.')
  const text=[...rows.map(([id,text])=>id+' — '+text),note].join('\n')
  return {rows,text}
}
