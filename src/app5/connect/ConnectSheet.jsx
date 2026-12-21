import React,{useEffect,useRef,useState} from 'react'
import {useStore5,setState,getState,setPendingShare,parseRoutineLink,finishOnboarding,openStudio,openAiBridge} from '../store5.js'
import {onPasscodeState} from '../passcode.js'
import {isDemo} from '../demo.js'
import {carePlan} from './coach.js'
import GuidedDay,{Walkthrough} from './GuidedDay.jsx'
import {Signature} from './Flow.jsx'
import {repeatNotes} from './guide.js'
import DeviceLink from './DeviceLink.jsx'
import './sheet.css'

const tabs={plan:'My day',care:'Care team',pair:'Devices'}
const setTab=connectTab=>setState({connectTab})
const todayLabels={once:'Once',weekly:'Every week',daily:'Every day, including days off'}
const roleOptions={doctor:'Doctor',therapist:'Therapist'}
function Pick({label,value,choices,onChange}){
  const hint=choices===roleOptions?'This sets the wording of your private reminder. No one is contacted.':repeatNotes[value]
  const id=React.useId()
  return <><label>{label}<select aria-describedby={id} value={value} onChange={e=>onChange(e.target.value)}>{Object.entries(choices).map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></label><p className="focus-help" id={id}>{hint}</p></>
}
function Time({label,value,onChange}){return <label>{label}<input type="time" required value={value} onChange={e=>onChange(e.target.value)}/></label>}
function Steps({steps}){
 return <ol className="timeline">{steps.map((s,i)=><li key={i}>
  <time>{s.time||'Flexible'}{(s.dayOffset||s._day)>0&&<span>+{s.dayOffset||s._day} d</span>}</time>
  <div>{s.title}<span>{todayLabels[s.repeat]||s.repeat||'Once'}</span>
  {s.url&&<a href={s.url} target="_blank" rel="noreferrer noopener">Review film or link ↗</a>}</div>
 </li>)}</ol>
}
function Care({review}){
 const S=useStore5()
 const [choice,set]=useState('visit'),[code,input]=useState(''),[message,show]=useState(''),[plan,build]=useState(null)
 const [checked,verify]=useState(false)
 const [p,update]=useState({time:'',review:'',kind:'therapist',repeat:'once',confirmed:false,days:7})
 const edit=key=>value=>{update(prev=>({...prev,[key]:value}));build(null);show('')}
 function load(){
   const r=parseRoutineLink(code.trim())
   if(!r.ok||r.dropped){show('Use a complete Lifestyle routine link from your professional. Nothing was saved.');return}
   verify(false);build(r);input('');show('')
 }
 return <>
  <small>Doctor or therapist</small><h2>Bring the plan you agreed.</h2>
  <p>Check what to do, how long, when to stop and when to check back. Leave medical notes and medication instructions with your professional.</p>
  <div className="duo"><button aria-pressed={choice==='visit'} onClick={()=>{set('visit');build(null);input('');show('')}}>Set reminders</button><button aria-pressed={choice==='link'} onClick={()=>{set('link');build(null);show('')}}>Open their plan</button></div>
  {choice==='link'?<>
    <p>Paste a Lifestyle link from your doctor or therapist. Check the source directly. A name on a link does not verify identity. No clinic receives a notification.</p>
    {!plan&&<><label>Routine link<textarea rows="3" autoComplete="off" spellCheck="false" maxLength="10000" value={code} onChange={e=>input(e.target.value)}/></label>
    <button disabled={!code.trim()} onClick={load}>Read the routine</button></>}
  </>:<>
    <Pick label="Who am I checking in with?" value={p.kind} choices={roleOptions} onChange={edit('kind')}/>
    <Time label="Agreed reminder time" value={p.time} onChange={edit('time')}/><Pick label="Repeat the reminder" value={p.repeat} choices={todayLabels} onChange={edit('repeat')}/>
    <div className="duo"><label>Review after (days)<input type="number" min="1" max="28" value={p.days||''} onChange={e=>edit('days')(+e.target.value)}/></label><Time label="Review time" value={p.review} onChange={edit('review')}/></div>
    <p>Count from the day you choose in Lifestyle. A review does not end a repeating reminder. Choose Once for a single prompt.</p>
    <label className="consent"><input type="checkbox" checked={p.confirmed} onChange={e=>edit('confirmed')(e.target.checked)}/>These times and the follow-up are agreed. I understand what to do and when to stop.</label>
    <button onClick={()=>{try{build(carePlan(p));show('')}catch(e){show(e.message)}}}>Check the reminders</button>
  </>}
  {message&&<p role="alert">{message}</p>}
  {plan&&<div className="received"><h3>{plan.name}</h3>{plan.author&&<p>From {plan.author} · Unverified</p>}<Steps steps={plan.items}/>
    {choice==='link'&&<label className="consent"><input type="checkbox" checked={checked} onChange={e=>verify(e.target.checked)}/>I checked who sent this plan, its timing and when to stop with my professional.</label>}
    <button className="go" disabled={choice==='link'&&!checked} onClick={()=>review(plan)}>Review in Lifestyle</button>
    <button onClick={()=>build(null)}>Back</button></div>}
  <details><summary>At the next visit</summary><p>Which step fitted the day? What felt unclear? What should change next time? Open the saved routine together if you choose. Only share details you intend to show.</p>
    <p>Ask your doctor or therapist to confirm the schedule and stopping points. A practitioner with Studio can send a revised routine. Compare it with the previous version before choosing a day.</p>
    <a href="https://atlasbod.com/standing-fold" target="_blank" rel="noreferrer noopener">Explore a movement together in Atlas Bod ↗</a></details>
  {S.practitioner&&<button onClick={()=>{setTab(null);openStudio()}}>Open practitioner Studio</button>}
 </>
}
export default function ConnectSheet(){
 const S=useStore5(),dialog=useRef(),[msg,say]=useState('')
 const tab=S.connectTab
 useEffect(()=>{if(!tab)return; say('');dialog.current?.scrollTo(0,0);dialog.current?.focus()},[tab])
 useEffect(()=>{
   if(!tab)return
   const sub=onPasscodeState(({locked})=>{if(locked)setTab(null)})
   const escape=e=>{if(e.key==='Escape')setTab(null)}
   window.addEventListener('keydown',escape)
   return()=>{sub();window.removeEventListener('keydown',escape)}
 },[tab])
 if(!tab||isDemo()||(!S.onboarded&&!S.termsOk))return null
 function review(r){
   if(getState().pendingShare){say('Review or dismiss your earlier invitation first.');return}
   setPendingShare(r)
   if(!getState().onboarded)finishOnboarding()
   setTab(null)
 }
 return <section ref={dialog} className="ls-connect flow-style" role="dialog" aria-modal="true" aria-label="Personal routines" tabIndex={-1}>
   <div className="connectHead"><Signature/><button aria-label="Close personal routines" onClick={()=>setTab(null)}>Close</button></div>
   <div className="connectBody">
    <nav>{Object.entries(tabs).filter(([k])=>S.onboarded||k!=='pair').map(([key,label])=><button key={key} aria-pressed={key===tab} onClick={()=>setTab(key)}>{label}</button>)}</nav>
    {msg&&<p role="alert">{msg}</p>}
    {tab==='plan'?<GuidedDay/>:tab==='care'?<Care review={review}/>:tab==='walk'?<Walkthrough routine={S.routines.find(r=>r.id===S.walkId)}/>:<DeviceLink/>}
   </div>
 </section>
}
