import React,{useState,useEffect,useRef} from 'react'
import {makePeer} from './peer.js'
import TransferFile from './TransferFile.jsx'
import {transport,examine,saveReceived,beginTransfer} from './library.js'
import {getState,useStore5} from '../store5.js'
import {isLocked} from '../passcode.js'

export default function DeviceLink(){
 const S=useStore5(), peer=useRef(),auto=useRef(false),inbox=useRef(new Map())
 const [info,update]=useState({phase:'start'}), [input,type]=useState(''),[notice,say]=useState(''),[packets,refresh]=useState([]),[enabled,toggle]=useState(false)
 const sent=useRef(new Set()),[mirror,setMirror]=useState(false)
 const [delivery,reportDelivery]=useState('')
 function acknowledge(status){
   const note={saved:'Saved on the other device.',existing:'Already in the other library.',review:'Waiting for review on the other device.',skipped:'The receiving screen skipped a routine.',full:'Their review list is full. Review it, then send again.',blocked:'The other device could not save. Check its storage and retry.'}
   reportDelivery(note[status]||'Check the receiving screen.')
   if(['full','blocked'].includes(status)){sent.current.clear();setMirror(false)}
 }
 function disconnect(message){
   sent.current.clear();setMirror(false);reportDelivery('')
   peer.current?.close();peer.current=null;inbox.current.clear();refresh([]);auto.current=false;toggle(false);type('');say('');update({phase:'start',message})
 }
 useEffect(()=>{const quit=()=>disconnect('Session closed.');window.addEventListener('pagehide',quit);return()=>{window.removeEventListener('pagehide',quit);peer.current?.close()}},[])
 function report(m){
   if(m.phase==='start')disconnect(m.message)
   else{update(m);type('');say('')}
 }
 function receive(wire){
   if(isLocked())return disconnect('Session locked.')
   const {match,conflict}=examine(wire,getState().routines)
   if(match){sent.current.add(wire);say('This version is already in your library.');return 'existing'}
   if(auto.current&&!conflict&&document.visibilityState==='visible'){
     try{const {status}=saveReceived(wire);if(status!=='conflict'){sent.current.add(wire);say('Added to your library. Choose a day in Routines.');return 'saved'}}catch{say('Review the transfer before retrying.')}
   }
   if(!inbox.current.has(wire)&&inbox.current.size>=12){say('Review incoming routines, then resend the remaining ones.');return 'full'}
   inbox.current.set(wire,wire);refresh([...inbox.current.keys()]);return 'review'
 }
 function discard(wire,saved=false){
   if(saved)sent.current.add(wire)
   peer.current?.receipt(saved?'saved':'skipped')
   inbox.current.delete(wire);refresh([...inbox.current.keys()])
 }
 async function start(task){
   update({phase:'waiting'});say('')
   try{
     if(isLocked())throw Error('Unlock Lifestyle first.')
     if(task==='finish'){await peer.current.finish(input);return}
     beginTransfer()
     const p=makePeer(report,receive,acknowledge);peer.current=p
     const code=await (task==='offer'?p.offer():p.reply(input))
     if(peer.current===p){type('');update({phase:task,code})}
   }catch(e){disconnect(e.name==='Error'?e.message:'Pairing failed. Use new codes from the two devices.')}
 }
 const {phase,code,verified,ours}=info
 const join=phase==='join',ready=phase==='ready'
 const available=React.useMemo(()=>S.routines.map(row=>({row,wire:transport(row)})),[S.routines])
 useEffect(()=>{
   if(!mirror||!ready)return
   function sync(){
     if(document.visibilityState!=='visible'||isLocked())return
     let count=0
     try{
      for(const {wire} of available){
        if(!wire||sent.current.has(wire))continue
        peer.current.send(wire);sent.current.add(wire);count++
      }
      if(count)say('Sent '+count+' for the other screen to check.')
     }catch{say('Session interrupted. Reconnect and review which routines arrived.');setMirror(false)}
   }
   sync();document.addEventListener('visibilitychange',sync)
   return()=>document.removeEventListener('visibilitychange',sync)
 },[mirror,ready,available])
 const [chosen,choose]=useState('')
 const selected=available.find(x=>x.row.id===chosen)
 return <>
  <small>Phone and desktop</small><h2>{ready?'Devices connected':phase==='compare'?'Check both screens':'Bring your routines with you.'}</h2>
  {phase==='start'&&<>
    <p>Use two of your own devices. A trusted shared Wi-Fi network works best. Keep Lifestyle open on both. Only pair codes you exchanged yourself.</p>
    <button className="go" onClick={()=>start('offer')}>Start on this device</button>
    <button onClick={()=>update({phase:'join'})}>Join from a second device</button>
    <p>Direct sessions last ten minutes. A temporary copy of your library stays in this tab during import. Make an encrypted copy first to keep it longer. Avoid shared computers.</p>
    <TransferFile/>
  </>}
  {phase==='waiting'&&<p role="status">Making a private connection…</p>}
  {code&&<>
    <h3>{phase==='offer'?'Pass the invitation to your other device':'Return this answer to the first device'}</h3>
    <p>Copy the code using your own private clipboard or transfer it privately. Pairing codes contain network information. Keep them private.</p>
    <textarea readOnly aria-label="My device code" onFocus={e=>e.target.select()} value={code} rows="2"/>
    <button onClick={async()=>{try{await navigator.clipboard.writeText(code);say('Copied. Paste it on your other device.')}catch{say('Select the code above and copy it manually.')}}}>Copy {phase==='offer'?'invitation':'answer'}</button>
  </>}
  {(phase==='offer'||join)&&<>
    <label>{join?'Paste the invitation':'Paste the answer from your other device'}<textarea aria-label="Other device code" value={input} onChange={e=>type(e.target.value)} autoComplete="off" spellCheck="false" maxLength={24000} rows="3"/></label>
    <button disabled={!input.trim()} className="go" onClick={()=>start(join?'reply':'finish')}>{join?'Create answer':'Connect devices'}</button>
  </>}
  {phase==='compare'&&<>
    <p>Check that these characters match on both screens. If they differ, disconnect.</p>
    <output className="checkCode">{verified}</output>
    <button className="go" disabled={ours} onClick={()=>peer.current.confirm()}>{ours?'Waiting for your other device…':'They match'}</button>
  </>}
  {ready&&<>
    <p>Times, repeats, relative days, titles, author details and web links travel together. Files, checkmarks and calendar dates stay on each device.</p>
    <label className="consent"><input type="checkbox" checked={enabled} onChange={e=>{auto.current=e.target.checked;toggle(e.target.checked)}}/>Save new incoming routines automatically while this screen is visible. Review name conflicts first.</label>
    {packets.map(w=>{
      const {incoming:r,match,conflict}=examine(w,S.routines)
      return <div key={w} className="received"><small>Incoming</small><h3>{r.name}</h3>
        {r.author&&<p>From {r.author} · Identity unverified</p>}
        {r.goal&&<p>{r.goal}</p>}
        {r.items.map((v,i)=><p key={i}>{v.time} · {v.title} · {v.repeat||'once'}{v.dayOffset?' · +'+v.dayOffset+' days':''}{v.url?' · '+v.url:''}</p>)}
        {conflict&&<p>There is a different routine with this name. Keep both to preserve your current version.</p>}
        {!match&&<button className="go" onClick={()=>{try{const result=saveReceived(w,conflict);if(result.status==='conflict'){say('Review the name conflict first.');return}discard(w,true);say('Saved. Open Library and choose a day.')}catch(e){peer.current?.receipt('blocked');say(e.message)}}}>{conflict?'Keep both versions':'Save incoming routine'}</button>}
        <button onClick={()=>discard(w)}>{match?'Already saved · Close':'Skip this transfer'}</button>
      </div>
    })}
    <h3>Keep both libraries in step</h3>
    <p>Enable on each screen to exchange compatible routines during this session. It ends when you leave Devices. Existing versions stay in place. Nothing is deleted.</p>
    <details><summary>Check the routines first</summary>
      {available.map(({row,wire})=><p key={row.id}>{row.name} · {wire?'Ready':'Unavailable'}</p>)}
      {!available.length&&<p>Nothing saved on this device yet.</p>}
    </details>
    <label className="consent"><input type="checkbox" checked={mirror} disabled={available.filter(a=>a.wire).length>12} onChange={e=>setMirror(e.target.checked)}/>Send all compatible routines to my paired device. This includes names, notes, authors, goals and links.</label>
    {available.filter(a=>a.wire).length>12&&<p>For more than 12 routines, use the encrypted file or send them individually.</p>}
    <h3>Send one routine</h3>
    {!available.length?<p>Your library is empty. This screen can still receive routines.</p>:<>
      <p className="focus-help" id="ls-pick-help">Choose the routine to send. Check the times and links first. The other device can review it before saving.</p>
      <label>Saved routine<select aria-describedby="ls-pick-help" value={chosen} onChange={e=>choose(e.target.value)}><option value="">Choose a routine</option>{available.map(({row,wire})=><option key={row.id} value={row.id} disabled={!wire}>{row.name}{wire?'':' · unavailable'}</option>)}</select></label>
      {selected?.wire&&<details><summary>Review what will travel</summary>{[selected.row.author,selected.row.goal].filter(Boolean).map((t,i)=><p key={i}>{t}</p>)}{selected.row.items.map((it,i)=><p key={i}>{it.time} {it.title} · {it.repeat||'once'}{it.dayOffset?' · +'+it.dayOffset+' days':''} {it.meta} {it.url}</p>)}</details>}
      <button className="go" disabled={!selected?.wire} onClick={()=>{try{peer.current.send(selected.wire);say('Sent for review. Check the receiving screen.')}catch(e){say(e.message)}}}>Send selected routine</button>
      {available.some(a=>!a.wire)&&<p>Files and routines too large or complex for an exact transfer are unavailable.</p>}
    </>}
  </>}
  <div role="status">{info.message||notice}</div>
  {delivery&&<p role="status">Last response · {delivery}</p>}
  {phase!=='start'&&<button onClick={()=>disconnect('Disconnected. Saved routines stay in your library.')}>{ready?'Disconnect':'Cancel pairing'}</button>}
 </>
}
