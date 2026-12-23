import {test,expect} from '@playwright/test'
import {readFileSync,existsSync} from 'node:fs'
const fixture=existsSync('../.env.qa.local')?JSON.parse(readFileSync('../.env.qa.local','utf8')):null
for(const width of [390,768,1440])test(`real account workspace ${width}`,async({page})=>{
 test.skip(!fixture,'Requires privately provisioned backend QA accounts')
 const taskTitle='Browser persistence '+width+' '+Date.now()
 await page.setViewportSize({width,height:900})
 await page.goto('/login')
 await page.getByRole('textbox',{name:'Email address',exact:true}).fill(fixture.accounts[2].email)
 await page.locator('input[type=password]').fill(fixture.accounts[2].password)
 await page.getByRole('button',{name:'Sign in to workspace',exact:true}).click()
 await expect(page.locator('h1')).toContainText('Your campus workspace')
 await expect(page.getByText('Sample campus data',{exact:true})).toHaveCount(0)
 await page.getByLabel('New task',{exact:true}).fill(taskTitle)
 await page.getByRole('button',{name:'Add task',exact:true}).click()
 await expect(page.getByText(taskTitle,{exact:true})).toBeVisible({timeout:15000})
 await page.reload()
 await expect(page.getByText(taskTitle,{exact:true})).toBeVisible({timeout:15000})
 for(const route of ['attendance','timetable','notices','resources','opportunities','hub','ai-assistant','profile']){
  await page.goto('/'+route)
  await expect(page.locator('h1')).toBeVisible({timeout:15000})
  await expect(page.getByText('Unable to load this page. Please try again.',{exact:true})).toHaveCount(0)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy()
  if(route==='ai-assistant'&&width===390){
   const question='Help me plan my study week '+Date.now()
   await page.getByRole('textbox',{name:'Your question',exact:true}).fill(question)
   await page.getByRole('button',{name:'Ask companion',exact:true}).click()
   await expect(page.getByRole('log',{name:'Study conversations'}).getByText(question,{exact:true})).toBeVisible({timeout:15000})
   await page.reload()
   await expect(page.getByRole('log',{name:'Study conversations'}).getByText(question,{exact:true})).toBeVisible({timeout:15000})
  }
  await page.screenshot({path:`test-results/accounts-${width}-${route}.png`,fullPage:true})
 }
})
