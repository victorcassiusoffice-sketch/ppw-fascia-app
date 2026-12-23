import {parseRoutineLink, routineItemsForSave, routineToLink, createRoutine, getState, routineMeta} from '../store5.js'
import {isDemo} from '../demo.js'
import {isLocked} from '../passcode.js'
export function transport(row){
  if(!Array.isArray(row?.items)||!row.items.length||typeof row.name!=='string'||!row.name.trim()||row.name.length>60||row.items.some(x=>!x||typeof x.title!=='string'||x.local||x.fileId||x.file||x.blob||/^(blob|data|file):/i.test(x.url||'')))return null
  const link=routineToLink(row)
  if(!link)return null
  const packet=link.slice(link.indexOf('#r='))
  const checked=parseRoutineLink(packet)
  if(!checked.ok||checked.dropped||checked.items.length!==row.items.length)return null
  // A plan with a start day is counted from its first step. Edit out the step on
  // its first day and the rest move up on the wire, with the start day.
  const lead=routineMeta(row).start?Math.min(...row.items.map(x=>x.dayOffset||x._day||0)):0
  for(let i=0;i<row.items.length;i++){
    const a=row.items[i],b=checked.items[i]
    if(a.title.trim()!==b.title||(a.time&&a.time!==b.time)||(a.repeat&&a.repeat!==b.repeat)
      ||(a.dayOffset||a._day||0)-lead!==b._day||(a.url&&a.url!==b.url)||a.note||a.description||a.text)return null
  }
  // Link parsing derives the thumbnail for videos. Compare canonical copies
  // with this field present on both devices, including the first transfer.
  const canonical=routineToLink({name:checked.name,items:routineItemsForSave(checked.items),...routineMeta(checked)})
  return canonical?canonical.slice(canonical.indexOf('#r=')):null
}
export function examine(wire,rows) {
  if(typeof wire!=='string'||!wire.startsWith('#r=')||wire.length>10000)throw Error('Invalid routine.')
  const result=parseRoutineLink(wire)
  if(!result.ok||result.dropped||!result.items.length)throw Error('This routine needs a fresh export.')
  const incoming={name:result.name,items:routineItemsForSave(result.items),...routineMeta(result)}
  // Accept the canonical v2 subset only. No silent partial imports.
  if(transport(incoming)!==wire)throw Error('Unsupported routine. Use the same version on both screens.')
  const match=rows.find(row=>transport(row)===wire)
  return {incoming,match,conflict:!match&&rows.some(row=>row.name.trim().toLowerCase()===incoming.name.trim().toLowerCase())}
}
let previousWrite=null
export function beginTransfer(){previousWrite=null}
export function saveReceived(wire,keepBoth=false){
  if(isDemo()||isLocked())throw Error('Unlock your own Lifestyle session first.')
  const {incoming,match,conflict}=examine(wire,getState().routines)
  if(match)return {status:'same',row:match}
  if(conflict&&!keepBoth)return {status:'conflict'}
  // Exactly one storage bucket can change. Keep the complete, unmodified
  // original on this device and verify a round trip before committing.
  const raw=localStorage.getItem('ppw5.routines')??'[]'
  if(raw!==JSON.stringify(getState().routines)&&JSON.stringify(JSON.parse(raw))!==JSON.stringify(getState().routines))throw Error('Your library changed in another tab. Reload before saving.')
  const safety='ppw5.preDeviceTransfer'
  try{
    if(!previousWrite||previousWrite.after!==raw){
      sessionStorage.setItem(safety,raw)
      previousWrite={original:raw,after:raw}
    }
    const readBack=sessionStorage.getItem(safety)
    if(previousWrite.original!==readBack||!Array.isArray(JSON.parse(readBack)))throw Error()
  }catch{throw Error('Could not verify a local safety copy. Nothing was added.')}
  const saved=createRoutine(incoming.name,incoming.items,incoming,true)
  if(!saved||saved.problem)throw Error(saved?.problem==='changed'?'Your library changed in another tab. Reload before saving.':'Could not save. Check device storage and access, then retry.')
  previousWrite.after=JSON.stringify(getState().routines)
  return {status:saved.existing?'same':'saved',row:saved}
}
