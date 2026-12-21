import React from 'react'
import {useStore5,openAccount,openTerms,finishFirstRunChoice,setState,finishOnboarding} from '../store5.js'
import {Sequence,Signature} from '../connect/Flow.jsx'

const welcome=[
  {topic:'An everyday movement',title:'What do you repeat?',body:'Think about reaching for your phone. One small movement can fill a whole working day.'},
  {topic:'Change one thing',title:'Picture it closer.',body:'Imagine the same reach with your phone closer. What changes on the way back?'},
  {topic:'Make room for a pause',title:'Find a moment that fits.',body:'Choose a break you can safely take. Lifestyle can guide a seated pause, quiet moment or reflection.'}
]
export default function FirstRunChoice(){
 const S=useStore5()
 React.useEffect(()=>{if(S.signedIn&&!S.firstRunChoice)finishFirstRunChoice()},[S.signedIn,S.firstRunChoice])
 if(S.firstRunChoice||S.onboarded)return null
 const shared=!!(S.pendingShare||S.shareError)
 function enter(){
   if(!S.termsOk)return
   finishFirstRunChoice()
   if(shared)finishOnboarding()
   else setState({obStep:1,connectTab:'plan'})
 }
 return <section className="flow-welcome" aria-label="Welcome to Lifestyle">
  <div className="flow-inside">
   <header><Signature/><button className="flow-skip" onClick={finishFirstRunChoice}>Look around first</button></header>
   <Sequence items={welcome} welcome blocked={S.termsOpen||S.accountOpen}/>
   <div className="flow-decision">
    <p>{shared?'A routine link is waiting. You can inspect it before you save.':'Plan a break without an account. Your choices stay on this device unless you share them.'}</p>
    <p>General education only. Stop if uncomfortable. <button className="flow-read" onClick={openTerms}>Read the terms</button></p>
    <label className="flow-agree"><input type="checkbox" checked={!!S.termsOk} onChange={e=>setState({termsOk:e.target.checked})}/>I agree to the Terms &amp; Health Disclaimer</label>
    <button className="flow-primary" onClick={enter} disabled={!S.termsOk}>{shared?'Review shared routine':'Plan my break'} <span aria-hidden="true">→</span></button>
   </div>
   <footer><button onClick={()=>openAccount('create')}>Create an account</button><button onClick={()=>openAccount('signin')}>I already have one</button></footer>
  </div>
 </section>
}
