import React from 'react'
import {setState} from '../store5.js'
import {isDemo} from '../demo.js'
export default function Doors(){
 if(isDemo())return null
 return <div className="ls-entry">{Object.entries({plan:'Plan my day',care:'Care team',pair:'Sync devices'}).map(([key,title])=><button type="button" key={key} className="ls-door" onClick={()=>setState({connectTab:key})}>{title}</button>)}</div>
}
