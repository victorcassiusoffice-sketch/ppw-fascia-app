import React,{useState,useRef,useEffect} from 'react'
import {seal,unseal,maxBytes} from './travel.js'
import {transport,examine,saveReceived,beginTransfer} from './library.js'
import {getState,useStore5} from '../store5.js'
import {isLocked} from '../passcode.js'

export default function TransferFile(){
 const S=useStore5(),[mode,set]=useState('export'),[selected,select]=useState([]),[picked,pick]=useState(null)
 const [busy,wait]=useState(false),[msg,say]=useState(''),[rows,list]=useState([]),[pass,type]=useState(''),[again,confirm]=useState('')
 const [backup,keep]=useState(null), validity=useRef(true)
 useEffect(()=>{validity.current=true;return()=>{validity.current=false}},[])
 useEffect(()=>()=>{if(backup)URL.revokeObjectURL(backup)},[backup])
 const available=S.routines.map(row=>({row,wire:transport(row)}))
 function change(to){set(to);type('');confirm('');pick(null);list([]);select([]);say('');keep(null)}
 const exporting=mode==='export'
 const panels=rows.map(wire=>({wire,...examine(wire,S.routines)}))
 async function work(){
  wait(true);say('');keep(null)
  try{
   if(exporting){
    const source=available.filter(item=>item.wire&&selected.includes(item.wire)).map(item=>item.wire)
    if(pass!==again)throw Error('Enter the same passphrase twice.')
    const bytes=await seal([...new Set(source)],pass)
    const restored=await unseal(bytes,pass)
    if(restored.length!==new Set(source).size||restored.some(v=>!source.includes(v)))throw Error('Could not check this copy.')
    if(!validity.current||isLocked())return
    keep(URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'})))
    say('The copy reopened and matched. Save it below, then open it on your other device.')
   }else{
    if(!picked||picked.size>maxBytes)throw Error('Choose a Lifestyle routine file under 1.05 MB.')
    const incoming=await unseal(new Uint8Array(await picked.arrayBuffer()),pass)
    if(!validity.current||isLocked())return
    const toReview=incoming.map(wire=>({wire,...examine(wire,getState().routines)}))
    beginTransfer()
    list(incoming)
    say(toReview.every(r=>r.match)?'All routines are already here.':'Nothing has been added. Check each routine first.')
   }
   type('');confirm('')
  }catch(e){say(e.message||'Cannot open the file. Nothing changed.')}
  finally{wait(false)}
 }
 return <details className="transfer">
  <summary>Use an encrypted file instead</summary>
  <p>Transfer saved routines in either direction, even on separate networks. Choose Open file on the receiving device. You control where the file goes.</p>
  <div className="duo">
   <button disabled={busy} aria-pressed={exporting} onClick={()=>change('export')}>Create file</button>
   <button disabled={busy} aria-pressed={!exporting} onClick={()=>change('import')}>Open file</button>
  </div>
  {exporting?<>
   <p>Includes names, authors, goals, prompts, links, times and repeats. Calendar dates, completion history and local attachments stay on this device.</p>
   {available.length?<button disabled={busy} onClick={()=>{keep(null);select(available.filter(x=>x.wire).map(x=>x.wire))}}>Select all compatible routines</button>:<p>No routines saved here yet.</p>}
   {available.map(({row,wire})=><label key={row.id} className="consent"><input type="checkbox" disabled={busy||!wire} checked={selected.includes(wire)} onChange={e=>{keep(null);say('');select(e.target.checked?[...selected,wire]:selected.filter(x=>x!==wire))}}/>{row.name}{!wire?' · file, extra detail or unsupported size':''}</label>)}
  </>:<label>Encrypted copy<input type="file" disabled={busy} accept=".ppwls,application/octet-stream" onChange={e=>{pick(e.target.files[0]);list([]);say('')}}/></label>}
  <label>File passphrase<input type="password" autoComplete="new-password" maxLength={256} value={pass} disabled={busy} onChange={e=>{type(e.target.value);keep(null)}}/></label>
  {exporting&&<><p>Use at least 16 characters. Keep it separate from the file. There is no password reset.</p><label>Repeat passphrase<input type="password" autoComplete="new-password" value={again} maxLength={256} disabled={busy} onChange={e=>{confirm(e.target.value);keep(null)}}/></label></>}
  <button className="go" disabled={busy||!pass||(exporting?!selected.length:!picked)} onClick={work}>{busy?'Checking…':exporting?'Create and verify copy':'Preview file'}</button>
  <div role="status">{msg}</div>
  {backup&&<a download="Lifestyle.ppwls" href={backup}>Download verified copy</a>}
  {panels.map(({wire,incoming:r,conflict,match})=><div className="received" key={wire}><h3>{r.name}</h3>
    {r.author&&<p>{r.author} · Unverified</p>}
    {r.goal&&<p>{r.goal}</p>}
    {r.items.map((it,i)=><p key={i}>{it.time} · {it.title} · {it.repeat||'once'} {it.dayOffset?' · +'+it.dayOffset+' d':''} {it.url}</p>)}
    {match?<p>In your library</p>:<button onClick={()=>{try{const state=saveReceived(wire,conflict);say(state.status==='saved'?'Saved to this library. Choose a day in Routines.':'Check the earlier version first.')}catch(e){say(e.message)}}}>{conflict?'Keep both versions':'Add to library'}</button>}
  </div>)}
 </details>
}
