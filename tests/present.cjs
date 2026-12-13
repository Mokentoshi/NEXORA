const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1.5})
await p.goto(pathToFileURL(path.resolve('case/index.html')).href)
await p.evaluate(()=>document.fonts.ready)
if(!await p.evaluate(()=>Array.from(document.images).every(i=>i.naturalWidth)))throw Error('Missing image')
fs.mkdirSync('case/Behance',{recursive:true})
let n=0
for(const el of await p.locator('section, footer').all()){
await el.screenshot({path:'case/Behance/0'+(++n)+'.png'})
}
console.log(n,'panels')
const page=await b.newPage({viewport:{width:520,height:700}})
await page.goto(pathToFileURL(path.resolve('case/index.html')).href)
await page.evaluate(()=>document.fonts.ready)
await page.screenshot({path:'case/preview.png',fullPage:true})
}finally{await b.close()}
})()
