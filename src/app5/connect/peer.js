// Temporary, local-network only. No service, account or persistent device ID.
const makeCode=desc=>'PPW1.'+btoa(JSON.stringify({type:desc.type,sdp:desc.sdp}))
export function parsePairCode(input,expected){
  const s=String(input||'').trim()
  if(s.length>24000||!s.startsWith('PPW1.'))throw Error('Paste the full device code from the other screen.')
  let d
  try { d=JSON.parse(atob(s.slice(5))) } catch {throw Error('This device code is incomplete. Copy it again.')}
  if(!d||d.type!==expected||typeof d.sdp!=='string'||!/^(?:v=0\r?\n)/.test(d.sdp)
    ||!/^(?:m=application \d+ UDP\/DTLS\/SCTP webrtc-datachannel)\r?$/m.test(d.sdp)
    ||(d.sdp.match(/^m=/gm)||[]).length!==1
    ||!/^a=fingerprint:sha-256 /m.test(d.sdp)||/^a=candidate:.* typ (?!host\b)/m.test(d.sdp)
  )throw Error('Use the '+expected+' code from the other device. Start again if it expired.')
  return {type:d.type,sdp:d.sdp}
}
async function gather(pc,reply){
  const ready=new Promise(resolve=>{
    const finish=()=>{pc.removeEventListener('icegatheringstatechange',check);clearTimeout(limit);resolve()}
    const check=()=>{if(pc.iceGatheringState==='complete')finish()}
    const limit=setTimeout(finish,6200)
    pc.addEventListener('icegatheringstatechange',check)
  })
  await pc.setLocalDescription(reply?await pc.createAnswer():await pc.createOffer())
  await ready
  if(!pc.localDescription?.sdp.includes('a=candidate:'))throw Error('No direct network route. Use the same private Wi-Fi on both screens.')
  return makeCode(pc.localDescription)
}
async function compare(pc){
  const fingerprints=[pc.localDescription,pc.remoteDescription].map(d=>d.sdp.match(/^a=fingerprint:sha-256 ([0-9A-F:]+)/im)?.[1].toUpperCase())
  if(fingerprints.some(x=>!x)||fingerprints[0]===fingerprints[1])throw Error('Could not identify two separate devices.')
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fingerprints.sort().join('|')))
  return [...new Uint8Array(bytes).slice(0,4)].map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase().replace(/^(....)/,'$1 ')
}
export function makePeer(set,receive,acknowledge){
  if(!globalThis.RTCPeerConnection||!globalThis.crypto?.subtle)throw Error('This browser needs a secure connection and direct device support.')
  const pc=new RTCPeerConnection({iceServers:[]})
  let dc,closed=false,ours=false,theirs=false,verified='',connected=false
  const post=msg=>{if(!closed)set(msg)}
  const timer=setTimeout(()=>end('Session ended after ten minutes. Pair again to continue.'),600000)
  let joining
  function end(reason){
    if(closed)return
    closed=true;clearTimeout(timer);clearTimeout(joining)
    dc?.close();pc.close()
    if(reason)set({phase:'start',message:reason})
  }
  function status(){
    connected=!!(ours&&theirs&&verified)
    post({phase:connected?'ready':'compare',verified,ours})
  }
  function attach(channel){
    if(dc||closed||channel.label!=='routine-v1'){channel.close();return}
    dc=channel
    dc.onclose=()=>end('The other screen disconnected.')
    dc.onerror=()=>end('Connection lost. Your original routines are still here.')
    dc.onopen=async()=>{
      clearTimeout(joining)
      try{verified=await compare(pc);status()}catch{end('Could not compare devices. Start again.')}
    }
    dc.onmessage=e=>{
      if(typeof e.data!=='string'||e.data.length>10000)return end('Unexpected transfer. Connection closed.')
      if(e.data==='confirm'){theirs=true;if(verified)status();return}
      if(!connected)return end('Unconfirmed transfer blocked.')
      if(/^receipt:(saved|existing|review|full|skipped|blocked)$/.test(e.data)){
        acknowledge(e.data.slice(8));return
      }
      if(!/^#r=[\w-]+$/.test(e.data))return end('Unexpected transfer. Connection closed.')
      try{const status=receive(e.data);if(status&&!closed)dc.send('receipt:'+status)}
      catch{end('A routine could not be read. No changes made.')}
    }
  }
  pc.ondatachannel=event=>attach(event.channel)
  pc.onconnectionstatechange=()=>{if(['disconnected','failed','closed'].includes(pc.connectionState))end('No direct connection. Use the same private Wi-Fi and try again.')}
  const waiting=()=>{if(dc?.readyState!=='open')joining=setTimeout(()=>end('No connection. Check the network and copy both new codes again.'),30000)}
  return {
    async offer(){attach(pc.createDataChannel('routine-v1'));return gather(pc,false)},
    async reply(code){await pc.setRemoteDescription(parsePairCode(code,'offer'));return gather(pc,true)},
    async finish(code){await pc.setRemoteDescription(parsePairCode(code,'answer'));waiting()},
    confirm(){if(verified&&dc?.readyState==='open'){dc.send('confirm');ours=true;status()}},
    send(wire){if(!connected||dc.readyState!=='open'||!/^#r=[\w-]+$/.test(wire)||wire.length>10000)throw Error('Check the connection and routine size.');dc.send(wire)},
    receipt(status){if(connected&&dc?.readyState==='open')dc.send('receipt:'+status)},
    close(){end()}
  }
}
