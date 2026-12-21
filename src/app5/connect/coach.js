// All model features come from short work examples. No persistent free text.
const training = {
  desk:'office desk seated screen spreadsheet keyboard call calls centre computer laptop meetings reception support typing bureau ordinateur ecran assis appel',
  service:'stand standing hotel service restaurant waiter retail kitchen counter shift housekeeping standing service chef cuisine debout comptoir',
  site:'site loading production warehouse packing construction factory building tools carrying lifting works chantier usine entrepot outils',
  travel:'driver driving fleet truck taxi bus deliveries delivery parked courier commute chauffeur conduire camion route conduite livraison',
  ward:'care nursing nurse healthcare hospital rounds patients ward clinic handover shift clinical medecin infirmiere hopital soins garde',
}
export const roles = {desk:'Desk or screen',service:'On my feet',site:'Site or workshop',travel:'Driving',ward:'Caring for others',other:'Everyday tasks'}
const tokens = line => line.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').match(/[a-z]{3,}/g)||[]
const samples = Object.entries(training).map(([name,line])=>[name,tokens(line)])
const vocab = new Set(samples.flatMap(([,words])=>words))
export function readDay(line) {
  const words=tokens(line).filter(w=>vocab.has(w))
  // Multinomial Naive Bayes, uniform class priors, add-one smoothing.
  const ranked=samples.map(([label,example])=>[label, words.reduce((total,w)=>
    total+Math.log((1+example.filter(x=>x===w).length)/(example.length+vocab.size)),0)]).sort((a,b)=>b[1]-a[1])
  const role=ranked[0][1]-ranked[1][1]>.45 ? ranked[0][0] : null
  const times=[...line.toLowerCase().matchAll(/\b(\d{1,2})(?:[:h](\d\d))?\s*(am|pm)?\b/g)]
    .filter(m=>m[2]||m[3]).map(([,h,m,ampm])=>{
      if (+m>59 || (ampm ? +h>12||+h<1 : +h>23)) return null
      return hm((ampm?(+h%12)+(ampm==='pm'?12:0):+h)*60+Number(m||0))
    })
  const ok=[2,3].includes(times.length)&&times.every(Boolean)
  const size=line.match(/\b(2|5|10)\s*(?:mins?|minutes?)\b/i)
  return {role, start:ok?times[0]:null, end:ok?times[1]:null, pause:ok?times[2]||null:null, minutes:size?+size[1]:null}
}
export const hm=m=>[Math.floor(m/60)%24,m%60].map(x=>String(x).padStart(2,'0')).join(':')
export const clock=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s)?Number(s.slice(0,2))*60+Number(s.slice(3)):NaN
const delta=(start,end)=>(end-start+1440)%1440
export const midpoint=(s,e)=>hm(clock(s)+Math.floor(delta(clock(s),clock(e))/2))
export const themes={movement:'Notice a movement',quiet:'Quiet pause',memory:'Recall a detail',reflect:'Personal reflection',words:'An encouraging phrase',meal:'Meal check'}
export const lessons={
 desk:['Compare reaching for a pen close by and further away.','Place one frequent item within a comfortable reach.'],
 service:['Picture setting down a tray near you, then further away.','Ask about cover before the next service.'],
 site:['Picture the path to an empty spot on a bench. Leave the tools alone.','Ask your safety lead about placement and handling aids.'],
 travel:['Imagine your hands leaving the wheel.','Plan the next authorised stop before driving again.'],
 ward:['Away from patient care, compare walking the corridor and sitting to write.','Agree relief cover with a colleague at handover.'],
 other:['Picture a familiar reach and notice where your hand starts.','Choose one small change you can try next time.']
}
const actions={
 quiet:'Notice one colour and one sound. Breathe normally. Skip this if uncomfortable.',
 memory:'Look at three familiar objects. Recall a detail of one. There is no score.',
 reflect:'Choose a value you want to bring to the next conversation. Silence is fine too.',
 words:'Read or listen to the phrase “I can pause and choose my next step.”',
 meal:'Check your choices with the caterer before you eat.'
}
export const films={
 seated:['Seated office routine','wOrF6dagTbE',509],
 standing:['A day on your feet','x2RZiMxd5w8',238],
 quiet:['A guided daytime pause','bYbSr5b_mwM',326],
 theory:['Fascia with Victor','wV7IBF1XFMM',494]
}
export const defaults={role:'other',start:'08:30',end:'17:00',pause:'12:30',minutes:5,form:'observe',goals:['movement'],repeat:'once',video:false,food:'general'}
export function propose(p) {
  const from=clock(p.start), span=delta(from,clock(p.end)), at=delta(from,clock(p.pause))
  if(!span||span>1080||!Number.isFinite(at)||![2,5,10].includes(p.minutes)||at+p.minutes>span)
    throw Error('Choose a safe break that fits within your shift, including the full break length.')
  if(!Object.hasOwn(roles,p.role)||!['once','daily','weekly'].includes(p.repeat))throw Error('Check the work setting and repeat choice.')
  if(!p.goals.length||p.goals.length>p.minutes||p.goals.some(x=>!Object.hasOwn(themes,x)))throw Error('Choose at least one prompt. Allow a minute for each or choose a longer break.')
  const prompts=[],base=from+at,lesson=lessons[p.role],moving=p.goals.includes('movement'),safe=p.role==='travel'?'Parked and off duty only. ':'On a safe break. '
  const push=(when,title,extra={})=>prompts.push({title,time:hm(when),repeat:p.repeat,kind:'note',...(when>=1440?{dayOffset:1}:{}),...extra})
  const move=p.form==='seated'?'Seated with support. '+lesson[0]:p.form==='standing'?'Notice both feet. Picture one easy step and the return. What changes first?':lesson[0]
  p.goals.forEach((goal,i)=>push(base+i,goal==='movement'?safe+move:actions[goal]))
  const spare=p.minutes-prompts.length
  const film=moving?(p.form==='observe'?films.theory:films[p.form]):p.goals.includes('quiet')?films.quiet:null
  const include=film&&p.video, fits=include&&Math.ceil(film[2]/60)<=spare
  const room=spare-(fits?Math.ceil(film[2]/60):0)
  if(moving&&room>1){
   const cue=p.form==='standing'?'Imagine the first step again. Notice the change of support, without testing your balance.':
    p.form==='seated'?'Picture the same reach on the other side. Notice where your hand starts and returns.':
    'Picture this task once, then across a whole shift. What do you repeat most?'
   push(base+prompts.length,cue)
  }
  if(moving&&room>0)push(base+prompts.length,lesson[1])
  if(include)push(fits?base+prompts.length:from+span,(fits?'Optional · ':'After work · ')+film[0],{kind:undefined,url:'https://www.youtube.com/watch?v='+film[1]})
  const food=p.goals.includes('meal')?{general:'Ask about your preferences before eating.',gluten:'Ask about ingredients, utensils and shared preparation surfaces.',sugar:'Ask about sugar-free options. No added sugar has a different meaning.',both:'Check gluten cross-contact and sugar separately.'}[p.food]:''
  return {name:roles[p.role]+' · '+p.pause,items:prompts,food,
    reason:(p.end<p.start?'Night shift. ':'')+p.minutes+' minutes available. '+(include?(fits?'Your film fits in this break.':'The film is longer than the time left, so it follows the shift.'):'You can skip any prompt.')}
}
export function carePlan({time,kind,review,repeat,confirmed,days=7}) {
  if(!confirmed)throw Error('Confirm these choices with your care professional first.')
  if(!Number.isFinite(clock(time))||!Number.isFinite(clock(review))||!['once','weekly','daily'].includes(repeat)||!['doctor','therapist'].includes(kind))
    throw Error('Check the agreed time, contact and review time.')
  if(!Number.isInteger(days)||days<1||days>28)throw Error('Choose the agreed review within four weeks.')
  if(review===time&&(repeat==='daily'||(repeat==='weekly'&&days%7===0)))throw Error('Both reminders would sound at the same time. Choose a separate review time.')
  return {name:'Personal follow-up',items:[
    {title:'Consult your agreed instructions. Ask if the limits are unclear.',time,repeat,kind:'note'},
    {title:'Review what worked and what to ask your '+kind+'.',time:review,repeat:'once',dayOffset:days,kind:'note'}
  ]}
}
