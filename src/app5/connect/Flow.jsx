import React, { useEffect, useRef, useState } from 'react'
import rails from './rails.json'
import './flow.css'

// Three.js r187 camera paths baked at 26 degrees. Only projected strands
// run on the phone. A still uses the same lens and light as a moving frame.
export function Stream({paused=false, compact=false}) {
  const canvas=useRef(null), elapsed=useRef(0)
  useEffect(()=>{
    const el=canvas.current
    if(!el||!window.CanvasRenderingContext2D||!window.ResizeObserver)return
    const c=el.getContext('2d')
    if(!c)return
    const query=window.matchMedia('(prefers-reduced-motion: reduce)')
    let raf,last=0
    function draw(t){
      const w=el.width,h=el.height,scale=w/480
      c.clearRect(0,0,w,h)
      c.globalCompositeOperation='lighter'
      for(let j=2;j>=0;j--){
        const rail=rails[j],tone=j===0?'255,196,108':j===1?'118,213,201':'166,162,139'
        const focus=.48+.28*Math.sin(.37*t+j*2.7)
        const grad=c.createLinearGradient(0,0,w,0)
        for(const [at,a] of [[0,.08],[focus-.18,.27],[focus,.9],[focus+.18,.33],[1,.08]])
          grad.addColorStop(at,'rgba('+tone+','+a+')')
        c.strokeStyle=grad
        for(let f=-14;f<=14;f++){
          const d=f/14
          c.beginPath()
          for(let i=0;i<rail.length;i++){
            const [x,y,z]=rail[i],phase=6.5*x+t*.33+j*1.5
            const yy=y+(.082+z*.018)*Math.sin(phase)+.19*d*Math.sin(phase+.82*d+1.1)+.024*Math.sin(13*x+f*.46+t*.51)+.01*Math.cos(17*x+f*13)
            const u=(x-.5)*(1+.025*Math.sin(t*.29))+.5
            c.lineTo(u*w,yy*h)
          }
          c.globalAlpha=(j===2?.17:.53)*(.6+.4*Math.cos(f*7))
          c.lineWidth=(f%7===0?1.2:.6)*scale
          c.stroke()
        }
        for(let i=0;i<50;i++){
          const s=(i*.61803+t*.022*(1+j*.07))%1*(rail.length-1)
          const a=Math.floor(s),b=s-a
          const [x,y]=rail[a].map((n,k)=>n+(rail[a+1][k]-n)*b)
          const v=y+.082*Math.sin(6.5*x+t*.33+j*1.5)+.17*Math.sin(53*i)*Math.sin(6*x+i+.32*t)
          const strength=.5+.5*Math.cos(25*i+t*1.1)
          const px=((x-.5)*(1+.025*Math.sin(t*.29))+.5)*w,py=v*h
          c.globalAlpha=strength*(j===2?.22:.83)
          c.fillStyle='rgb('+tone+')'
          c.beginPath();c.arc(px,py,(.5+strength)*scale,0,Math.PI*2);c.fill()
          if(i%3===0){
            const glow=c.createRadialGradient(px,py,0,px,py,scale*10)
            glow.addColorStop(0,'rgba('+tone+',.43)');glow.addColorStop(1,'rgba('+tone+',0)')
            c.fillStyle=glow;c.fillRect(px-10*scale,py-10*scale,20*scale,20*scale)
          }
        }
      }
    }
    function frame(now){
      if(!last||now-last>=42){
        elapsed.current+=last?Math.min(.1,(now-last)/1000):0; last=now
        draw(elapsed.current)
      }
      raf=requestAnimationFrame(frame)
    }
    function sync(){
      cancelAnimationFrame(raf);last=0
      const ratio=Math.min(2,window.devicePixelRatio||1)
      el.width=Math.round(el.clientWidth*ratio);el.height=Math.round(el.clientHeight*ratio)
      if(!el.width||!el.height||document.hidden)return
      draw(elapsed.current)
      if(!paused&&!query.matches)raf=requestAnimationFrame(frame)
    }
    const observer=new ResizeObserver(sync);observer.observe(el)
    query.addEventListener?.('change',sync);document.addEventListener('visibilitychange',sync);sync()
    return ()=>{observer.disconnect();cancelAnimationFrame(raf);query.removeEventListener?.('change',sync);document.removeEventListener('visibilitychange',sync)}
  },[paused])
  return <canvas aria-hidden="true" className={'flow-art'+(compact?' compact':'')} ref={canvas}/>
}

export function Signature(){
  return <span className="flow-brand"><img src={import.meta.env.BASE_URL+'brand/ppwellness.jpg'} width="46" height="46" alt="Peak Performance Wellness"/><span>Lifestyle</span></span>
}

// Advance only the guidance. Never act on a user's behalf or mark work as done.
export function Sequence({items, blocked=false, welcome=false, onDone}) {
  const [i,change]=useState(0),[paused,pause]=useState(false),[finished,finish]=useState(false)
  const [hidden,setHidden]=useState(()=>document.hidden)
  const progress=useRef(null),time=useRef(0)
  const item=items[i]||items[0], total=items.length
  const stop=paused||blocked||hidden||finished
  const duration=welcome?8200:Math.max(10000,Math.min(24500,4200+item.title.length*99))
  function jump(n){
    time.current=0
    if(progress.current)progress.current.style.transform='scaleX(0)'
    finish(n>=total)
    if(n>=total){onDone?.();return}
    change(Math.max(n,0))
  }
  useEffect(()=>{
    const hide=()=>setHidden(document.hidden)
    document.addEventListener('visibilitychange',hide)
    return ()=>document.removeEventListener('visibilitychange',hide)
  },[])
  useEffect(()=>{
    if(stop)return
    let last=performance.now()
    const tick=setInterval(()=>{
      const now=performance.now()
      time.current+=Math.min(now-last,300);last=now
      if(progress.current)progress.current.style.transform='scaleX('+Math.min(1,time.current/duration)+')'
      if(time.current>=duration)jump(i+1)
    },80)
    return ()=>clearInterval(tick)
  },[stop,i,total,duration])
  return <div className={'flow-sequence'+(welcome?' intro':'')}>
    <Stream paused={stop} compact={!welcome}/>
    <div className="flow-stage" aria-live="polite" aria-atomic="true">
      <div key={finished?'done':i} className="flow-beat">
        <span className="flow-eyebrow">{finished?(welcome?'Your turn':'Walkthrough complete'):item.topic}</span>
        <h2>{finished?(welcome?'Make it yours.':'Take it at your pace.'):item.title}</h2>
        <p>{finished?(welcome?'Tell us when you can pause. We’ll fit a routine to your day.':'This was a preview. Nothing was checked off or sent.'):item.body}</p>
      </div>
    </div>
    <div className="flow-meter" aria-hidden="true">{items.map((_,idx)=><span key={idx}><i ref={idx===i&&!finished?progress:null} style={{transform:idx<i||finished?'scaleX(1)':'scaleX(0)'}}/></span>)}</div>
    <div className="flow-nav">
      <button disabled={!finished&&!i} onClick={()=>jump(finished?total-1:i-1)}>Back</button>
      {finished?<button onClick={()=>{pause(false);jump(0)}}>Replay</button>:<button onClick={()=>pause(!paused)}>{paused?'Resume':'Pause'}</button>}
      {!finished?<button onClick={()=>jump(i+1)}>{i===total-1?'Finish':'Next'} <span aria-hidden="true">→</span></button>:<span/>}
    </div>
  </div>
}
