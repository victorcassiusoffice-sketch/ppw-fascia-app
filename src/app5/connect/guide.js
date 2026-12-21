import {defaults,readDay,midpoint,films} from './coach.js'

export const goalNotes={
 movement:'Compare two versions of an everyday task.',
 quiet:'Shift attention to a colour or sound.',
 memory:'Remember a detail without a score.',
 reflect:'Pick a value for the next conversation.',
 words:'Give yourself a phrase for a busy moment.',
 meal:'Prepare a question before choosing food.'
}
export const roleNotes={
 desk:'Use a pen or phone to picture a shorter reach.',
 service:'Imagine setting down a tray. Arrange cover before your break.',
 site:'Plan a safer space away from tools. Check changes with your safety lead.',
 travel:'Use this only when safely parked and off duty. Never follow prompts on the road.',
 ward:'Compare walking and sitting, away from patient care. Arrange cover first.',
 other:'Use one movement you repeat often. You can imagine the whole thing.'
}
export const formNotes={
 observe:'Picture the task where you are. No movement needed.',
 seated:'Use a supported seat to compare two hand positions.',
 standing:'Picture one step and a return. There is no balance test.'
}
export const repeatNotes={
 once:'Use it on the day you choose.',
 weekly:'Repeat on that weekday each week.',
 daily:'Includes days off. Choose once for a changing rota.'
}
const tags=[
 ['quiet',/\b(quiet|calm|pause calme|silence|meditat\w*|relax\w*|mindful\w*)\b/],
 ['memory',/\b(memory|remember|recall|memoire)\b/],
 ['reflect',/\b(reflect\w*|values|valeurs)\b/],
 ['words',/\b(affirmation\w*|encouragement|phrase)\b/],
 ['meal',/\b(meal|food|repas|lunch|gluten|sugar|sucre)\b/],
 ['movement',/\b(movement|move|reach|mobility|mouvement|bouger)\b/]
]
// A suggestion changes no account or library, and never opts into a
// recurring schedule or an external video. Ambiguous clocks stay editable.
export function suggestDay(raw,base=defaults){
 const line=raw.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\b(\d{1,2})h\b/g,'$1:00')
 const hints=readDay(line), {role,start,end,pause,minutes}=hints
 const unique=tags.filter(([,pattern])=>pattern.test(line)).map(([goal])=>goal)
 const negative=/\b(no|not|avoid|without|except|pas|sans|don t|dont|don['’]t)\b/.test(line)
 const seated=/\b(sitting|seated|chair|assis\w*)\b/.test(line)
 const standing=/\b(standing|debout)\b/.test(line)
 const form=negative||seated===standing?'observe':seated?'seated':'standing'
 const plan={...base,role:role||base.role,minutes:minutes||base.minutes,
   ...(start?{start,end,pause:pause||midpoint(start,end)}:{}),
   goals:negative?['quiet']:unique.length?unique:base.goals,form}
 if(plan.role==='travel')plan.form='observe'
 const warnings=[]
 if(!role)warnings.push('Check the work setting.')
 if(!start)warnings.push('Check the example hours.')
 else if(!pause)warnings.push('The break is at the midpoint. Adjust it if needed.')
 if(negative)warnings.push('I left the activity open to review. Check the quiet option or choose another.')
 return {plan,note:warnings.join(' ')||'Check the hours and activity before you save.'}
}
export function walkItems(items){
 return items.map(it=>{
  const day=it.dayOffset||it._day||0
  return {topic:(it.time||'Flexible')+(day===1?' · Next day':day?' · In '+day+' days':''),
    title:it.title,body:it.url?'The video or link is optional. This preview leaves it closed.':'Notice what fits. Skip anything uncomfortable.'}
 })
}
export function filmEmbed(url){
 if(!url)return ''
 const id=Object.values(films).map(v=>v[1]).find(key=>url==='https://www.youtube.com/watch?v='+key)
 return id?'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&mute=1&playsinline=1&rel=0&cc_load_policy=1':''
}
