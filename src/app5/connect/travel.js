// Encrypted, portable collection of user-selected routine links. No remote storage.
const enc=new TextEncoder(), header=enc.encode('PPW-LS-1')
async function keyFor(secret,salt){
 const raw=await crypto.subtle.importKey('raw',enc.encode(secret),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export const maxBytes=1050000
function valid(packets){
 return Array.isArray(packets)&&packets.length>0&&packets.length<=100&&packets.every(p=>typeof p==='string'&&p.length<=10000&&/^#r=[\w-]+$/.test(p))
}
export async function seal(packets,pass){
 if(!globalThis.crypto?.subtle)throw Error('Open Lifestyle in a secure browser to create a file.')
 if(pass.trim().length<16||pass.length>256)throw Error('Choose a separate passphrase of 16 to 256 characters.')
 if(!valid(packets))throw Error('Select from 1 to 100 compatible routines.')
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const key=await keyFor(pass,salt)
 const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:header},key,enc.encode(JSON.stringify(packets)))
 const result=new Uint8Array(36+body.byteLength)
 result.set(header);result.set(salt,8);result.set(iv,24);result.set(new Uint8Array(body),36)
 return result
}
export async function unseal(bytes,pass){
 if(!globalThis.crypto?.subtle)throw Error('Open Lifestyle in a secure browser to read a file.')
 if(!(bytes instanceof Uint8Array)||bytes.length<54||bytes.length>maxBytes||!header.every((b,i)=>b===bytes[i]))throw Error('Choose a Lifestyle routine file.')
 try{
   const key=await keyFor(pass,bytes.slice(8,24))
   const buffer=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(24,36),additionalData:header},key,bytes.slice(36))
   const rows=JSON.parse(new TextDecoder().decode(buffer))
   if(!valid(rows))throw Error()
   return [...new Set(rows)]
 }catch{throw Error('Check the file and passphrase. Nothing was imported.')}
}
