// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest'
import { defaults,readDay,propose,carePlan,roles } from './coach.js'
import {parsePairCode} from './peer.js'
import {transport,examine,saveReceived,beginTransfer} from './library.js'
import {getState,setState} from '../store5.js'
const p=propose({...defaults,role:'desk',start:'22:00',end:'06:00',pause:'02:00',form:'seated',video:true,repeat:'weekly'})
const packet=()=>transport({...p,items:p.items.map(o=>({...o}))})
describe('work and care',()=>{
 it('recognises a setting and converts an overnight description on this device',()=>{
   expect(readDay('Hotel, 10pm to 6am, 5 minutes at 2am')).toMatchObject({role:'service',start:'22:00',end:'06:00',pause:'02:00',minutes:5})
   expect(readDay('bureau de 8h30 à 16h30')).toMatchObject({role:'desk',start:'08:30',end:'16:30'})
   expect(readDay('9am to 99:00').start).toBeNull()
   expect(readDay('unexpected observation').role).toBeNull()
 })
 it('keeps next-day offsets, fits and defers films',()=>{
   expect(p.items.map(x=>x.time)).toEqual(['02:00','02:01','02:02','06:00'])
   expect(p.items.every(x=>x.dayOffset===1&&x.repeat==='weekly')).toBe(true)
   expect(propose({...defaults,minutes:10,video:true,form:'standing'}).items.at(-1).time).toBe('12:33')
   expect(()=>propose({...defaults,pause:'16:58'})).toThrow()
   expect(()=>propose({...defaults,minutes:2,goals:['movement','reflect','words']})).toThrow()
 })
 it('only emits neutral food reminders',()=>{
   const meal=propose({...defaults,goals:['meal'],food:'gluten'})
   expect(meal.food).toContain('utensils')
   expect(JSON.stringify(meal.items)).not.toMatch(/gluten|sugar|diagnosis|utensils/i)
 })
 it('requires agreed times and checks collision on a review day',()=>{
   const opt={kind:'doctor',time:'13:50',review:'13:50',repeat:'weekly'}
   expect(()=>carePlan(opt)).toThrow(/Confirm/)
   expect(()=>carePlan({...opt,confirmed:true})).toThrow(/same time/)
   const ok=carePlan({...opt,confirmed:true,days:3})
   expect(ok.items[1]).toMatchObject({time:'13:50',dayOffset:3,repeat:'once'})
 })
})
describe('selected device routines',()=>{
 beforeEach(()=>{localStorage.clear();sessionStorage.clear();beginTransfer();setState({routines:[]})})
 it('can transfer each activity with an intact supported schedule',()=>{
   for(const role of Object.keys(roles))for(const form of ['observe','seated','standing']){
    const row=propose({...defaults,role,form,goals:['movement','meal','words'],video:true})
    const wire=transport(row)
    expect(wire,role+form).toBeTruthy()
    expect(examine(wire,[]).incoming.items.map(x=>x.time)).toEqual(row.items.map(x=>x.time))
   }
 })
 it('accepts a full transfer once, without clobbering a conflicting routine',()=>{
   const wire=packet()
   expect(saveReceived(wire).status).toBe('saved')
   expect(saveReceived(wire).status).toBe('same')
   const changed=transport({...p,items:[{title:'Another choice',time:'12:30',kind:'note'}]})
   expect(saveReceived(changed).status).toBe('conflict')
   const prior='[]'
   expect(saveReceived(changed,true).status).toBe('saved')
   expect(sessionStorage.getItem('ppw5.preDeviceTransfer')).toBe(prior)
   expect(JSON.parse(prior)).toEqual(JSON.parse(sessionStorage.getItem('ppw5.preDeviceTransfer')))
   expect(getState().routines).toHaveLength(2)
   expect(getState().routines[0].items[0].dayOffset).toBe(1)
 })
 it('refuses to overwrite a different tab or silently accept a local file',()=>{
   localStorage.setItem('ppw5.routines','[{"id":"different"}]')
   expect(()=>saveReceived(packet())).toThrow(/another tab/)
   expect(getState().routines).toHaveLength(0)
   expect(transport({name:'local',items:[{title:'audio',fileId:'mine'}]})).toBeNull()
   expect(()=>examine('#r=invalid',[])).toThrow()
 })
 it('rejects fragments and malformed descriptions as pairing codes',()=>{
   expect(()=>parsePairCode(packet(),'offer')).toThrow()
   expect(()=>parsePairCode('PPW1.'+btoa('{"type":"offer"}'),'offer')).toThrow()
 })
})
