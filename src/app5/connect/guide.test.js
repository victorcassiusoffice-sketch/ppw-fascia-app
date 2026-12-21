import {describe,it,expect} from 'vitest'
import {suggestDay,walkItems,filmEmbed} from './guide.js'
import {propose} from './coach.js'

describe('guided Lifestyle',()=>{
 it('matches the night shift and the chosen pause without assuming repetition',()=>{
   const {plan}=suggestDay('Hotel, 10pm to 6am. 5 minutes of quiet at 2am.')
   expect(plan).toMatchObject({role:'service',goals:['quiet'],minutes:5,start:'22:00',end:'06:00',pause:'02:00',repeat:'once',video:false})
   expect(walkItems(propose(plan).items)[0].topic).toBe('02:00 · Next day')
 })
 it('understands the language of a workday and a seated break',()=>{
   expect(suggestDay('Bureau de 8h à 16h, 10 minutes à 12h, assis, mouvement').plan).toMatchObject({start:'08:00',end:'16:00',role:'desk',minutes:10,pause:'12:00',form:'seated',goals:['movement']})
 })
 it('does not turn a negative instruction into a movement',()=>{
   const {plan}=suggestDay('No standing or movement, quiet at my desk')
   expect(plan.goals).toEqual(['quiet'])
   expect(plan.form).toBe('observe')
 })
 it('avoids active movement while travelling',()=>{
   const {plan}=suggestDay('Driving deliveries seated 8am to 4pm break 1pm')
   expect(plan).toMatchObject({role:'travel',form:'observe'})
   expect(propose(plan).items[0].title).toContain('Parked and off duty')
 })
 it('never adds random media to the allowlist',()=>{
   for(const bad of ['https://example.org/watch?v=x2RZiMxd5w8','https://www.youtube.com/watch?v=x2RZiMxd5w8&src=x',null,'data:a'])expect(filmEmbed(bad)).toBe('')
   const url=new URL(filmEmbed('https://www.youtube.com/watch?v=x2RZiMxd5w8'))
   expect(url.hostname).toBe('www.youtube-nocookie.com')
   for(const key of ['mute','playsinline','autoplay'])expect(url.searchParams.get(key)).toBe('1')
 })
 it('handles follow-up dates without rewriting a stored item',()=>{
   const input=Object.freeze({title:'Check the plan',time:'16:00',dayOffset:7})
   expect(walkItems([input])[0].topic).toBe('16:00 · In 7 days')
 })
})
