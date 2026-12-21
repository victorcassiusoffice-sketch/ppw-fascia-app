import React,{useEffect,useRef,useState} from 'react'
import {useStore5,getState,createRoutine,routineItemsForSave,finishOnboarding,setState,openSchedule,openAiBridge,itemFromUrl} from '../store5.js'
import {defaults,roles,themes,propose,midpoint} from './coach.js'
import {roleNotes,formNotes,repeatNotes,goalNotes,suggestDay,walkItems,filmEmbed} from './guide.js'
import {Sequence} from './Flow.jsx'

function Choice({title,items,value,change,help}){
 return <fieldset className="focus-group">
   <legend>{title}</legend>
   <div className="focus-grid">{Object.entries(items).map(([key,label])=>
    <button key={key} aria-pressed={key===String(value)} onClick={()=>change(key)}>{label}</button>)}</div>
   {help&&<p className="focus-help">{help[value]}</p>}
 </fieldset>
}
function Clock({name,value,change}){
 return <label>{name}<input type="time" required value={value} onChange={e=>change(e.target.value)}/></label>
}
const repeat={once:'Once',weekly:'Weekly',daily:'Daily'}
const forms={observe:'Imagine',seated:'Seated',standing:'Standing'}
const meals={general:'Preferences',gluten:'Gluten',sugar:'Sugar',both:'Both'}
const mealHelp={general:'A reminder to check your options.',gluten:'Ask about ingredients and shared surfaces.',sugar:'Check what sugar-free means on the label.',both:'Ask about gluten and sugar separately.'}
function positionTop(node){
 const root=node?.closest('.ls-connect')
 if(root){root.scrollTo?.(0,0);root.focus({preventScroll:true})}
}

export function Walkthrough({routine}){
 const S=useStore5()
 if(!routine?.items?.length)return <p role="status">Choose a saved routine first.</p>
 return <>
   <Sequence key={routine.id||'preview'} items={walkItems(routine.items)} blocked={!!(S.termsOpen||S.accountOpen||S.scheduleTarget||S.premiumUpsell)}/>
   <details className="guide-all"><summary>See every step and time</summary>
    <ol className="timeline">{routine.items.map((item,i)=><li key={i}>
      <time>{item.time||'Flexible'}{item.dayOffset>0&&<span>+{item.dayOffset} d</span>}</time>
      <div>{item.title}<span>{repeat[item.repeat]||item.repeat||'Once'}</span>
      {filmEmbed(item.url)&&<a href={item.url} target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a>}</div>
    </li>)}</ol>
   </details>
 </>
}

export default function GuidedDay(){
 const S=useStore5(),root=useRef(null)
 const [plan,set]=useState(defaults),[words,type]=useState(''),[note,inform]=useState(''),[preview,show]=useState(false)
 const [saved,ack]=useState(null),[issue,report]=useState(''), [manual,manualSet]=useState(false)
 const [editTime,expand]=useState(false)
 useEffect(()=>{positionTop(root.current)},[preview,saved])
 function edit(key,value){
   set(prev=>({...prev,[key]:value}))
   manualSet(true)
 }
 function interpret(line){
   type(line);manualSet(false)
   if(!line.trim()){set(defaults);inform('');return}
   const response=suggestDay(line)
   set(response.plan);inform(response.note)
 }
 function changeGoal(id){
   const selected=plan.goals.includes(id)
   const goals=selected?plan.goals.filter(g=>g!==id):[...plan.goals,id]
   set(prev=>({...prev,goals,video:prev.video&&goals.some(g=>g==='movement'||g==='quiet')}))
   manualSet(true)
 }
 let result,error
 try{result=propose(plan)}catch(e){error=e.message}
 function save(){
   if(!result||saved)return
   if(!getState().termsOk){report('Please read and agree to the terms before saving.');return}
   if(getState().pendingShare){report('Close this guide and review your earlier invitation first.');return}
   const items=result.items.map(it=>it.url?{...itemFromUrl(it.url),...it,
     ...(plan.video&&filmEmbed(it.url)&&plan.role!=='travel'?{auto:true}:{})}:it)
   const stored=createRoutine(result.name,routineItemsForSave(items),{},true)
   if(!stored||stored.problem){
    report(stored?.problem==='changed'?'Your library changed elsewhere. Reload before saving.':'Could not save this routine. Check your access and device storage.')
    return
   }
   if(!getState().onboarded)finishOnboarding()
   ack(stored);report('');type('')
 }
 function schedule(){
   setState({connectTab:null})
   openSchedule({type:'routine',id:saved.id,name:saved.name})
 }
 const endNext=plan.end<plan.start
 const selected=plan.goals
 return <div ref={root} className="guide-body">
  {saved?<div aria-live="polite">
    <small>{saved.existing?'Already saved':'Saved in your library'}</small>
    <h2>{saved.name}</h2>
    <p>Choose a day to put the prompts on your calendar. You can also find this walkthrough in Library → Routines.</p>
    <button className="go" onClick={schedule}>Choose a day</button>
    <button onClick={()=>setState({connectTab:'pair'})}>Send to my other device</button>
    <button onClick={()=>setState({connectTab:null})}>Done</button>
  </div>:preview&&result?<>
    <span className="flow-eyebrow">{result.name} · Preview</span>
    <Walkthrough routine={result}/>
    <p className="focus-help">{result.reason} {repeatNotes[plan.repeat]}</p>
    {result.food&&<div className="received"><h3>Private meal check</h3><p>{result.food} This stays out of your reminder. Follow your dietitian’s advice.</p></div>}
    {issue&&<p role="alert">{issue}</p>}
    <button className="go" onClick={save}>Save to my Routines</button>
    <button onClick={()=>{show(false);report('')}}>Adjust my choices</button>
  </>:<>
    <h2>When can you pause?</h2>
    <p className="guide-intro">Describe your day or change the example below. Your words stay here. Leave out names and medical details.</p>
    <label className="guide-input">Your shift · optional
     <textarea maxLength={180} autoComplete="off" spellCheck="false" rows="2" value={words} onChange={e=>interpret(e.target.value)}
       placeholder="Hotel, 10pm to 6am. 5 minutes of quiet at 2am."/>
    </label>
    <p className="focus-help" role="status">{manual?'Using your adjustments. A new description replaces them.':note||'On-device AI suggests times and activities as you type.'}</p>
    <details className="guide-settings" open={editTime} onToggle={e=>expand(e.currentTarget.open)}>
      <summary><span>{roles[plan.role]} · {plan.start||'Start'} – {plan.end||'End'}{endNext?' next day':''}</span><span>Change</span>
        <strong>{plan.minutes} min at {plan.pause||'your break'}{plan.pause<plan.start?' next day':''}</strong></summary>
      <Choice title="Where do you work?" items={roles} value={plan.role} help={roleNotes} change={role=>{
       set(prev=>({...prev,role,form:role==='travel'?'observe':prev.form}));manualSet(true)
      }}/>
      <div className="duo"><Clock name="Shift starts" value={plan.start} change={v=>edit('start',v)}/><Clock name="Shift ends" value={plan.end} change={v=>edit('end',v)}/></div>
      <Clock name="Safe break starts" value={plan.pause} change={v=>edit('pause',v)}/>
      <button className="plain-tip" disabled={!plan.start||!plan.end||plan.start===plan.end} onClick={()=>edit('pause',midpoint(plan.start,plan.end))}>Use the middle of my shift</button>
      <Choice title="Time away from work" items={{2:'2 min',5:'5 min',10:'10 min'}} value={plan.minutes} change={v=>edit('minutes',+v)}/>
      <p className="focus-help">We fit prompts into this break. A longer film follows your shift.</p>
    </details>
    {!editTime&&<p className={plan.role==='travel'?'caution':'focus-help'}>{roleNotes[plan.role]}</p>}
    <fieldset className="focus-group"><legend>What would help?</legend>
     <div className="purpose-grid">{Object.entries(themes).map(([id,title])=><button key={id} aria-pressed={selected.includes(id)} onClick={()=>changeGoal(id)}>
       {title}<span>{goalNotes[id]}</span></button>)}</div>
    </fieldset>
    {selected.includes('movement')&&plan.role!=='travel'&&<Choice title="How will you take part?" items={forms} value={plan.form} help={formNotes} change={v=>edit('form',v)}/>}
    {selected.includes('meal')&&<Choice title="Private food question" items={meals} value={plan.food} change={v=>edit('food',v)} help={mealHelp}/>}
    <details className="guide-options"><summary>Repeat or add a film · {repeat[plan.repeat]}{plan.video?' + film':''}</summary>
     <Choice title="How often?" items={repeat} value={plan.repeat} help={repeatNotes} change={v=>edit('repeat',v)}/>
     {selected.some(g=>g==='movement'||g==='quiet')&&<label className="consent">
      <input type="checkbox" checked={plan.video} onChange={e=>edit('video',e.target.checked)}/>
      {plan.role==='travel'?'Include an optional PPW film to open when parked and off duty.':'Include a PPW film and start it muted on this device at the scheduled time while Lifestyle is open. Playback connects to YouTube.'}
     </label>}
    </details>
    <p className="focus-help">Stop if uncomfortable. Follow your agreed care and workplace rules. <a href="https://www.ppwellness.co/employers/workday/#care" target="_blank" rel="noreferrer noopener">Health and food guidance ↗</a></p>
    <button className="plain-tip" onClick={()=>{setState({connectTab:null});openAiBridge()}}>Use my own AI instead</button>
    <div className="guide-action">
     {error&&<p role="alert">{error} {error.includes('break')&&<button className="plain-tip" onClick={()=>{expand(true);root.current?.querySelector('summary')?.focus()}}>Adjust break</button>}</p>}
     <button className="go guide-show" disabled={!!error} onClick={()=>show(true)}>Preview my {plan.minutes}-minute break <span aria-hidden="true">→</span></button>
    </div>
  </>}
 </div>
}
