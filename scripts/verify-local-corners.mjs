import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { chromium } from 'playwright'
const base = process.env.CHECK_BASE_URL
const shots = process.env.CHECK_SCREENSHOT_DIR || 'docs/verification/screenshots/continuous-corners'
const root = resolve('dist')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' }
const server = createServer(async (req,res) => {
  let file = resolve(root, '.' + decodeURIComponent(new URL(req.url,'http://localhost').pathname))
  if (!file.startsWith(root + '/') && file !== root) { res.writeHead(403).end(); return }
  if (!extname(file)) file += '/index.html'
  try { res.setHeader('Content-Type',types[extname(file)] ?? 'application/octet-stream'); res.end(await readFile(file)) } catch { res.writeHead(404).end() }
})
await new Promise(r => server.listen(0,'127.0.0.1',r))
const browser = await chromium.launch({ executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage'] })
try {
  const context = await browser.newContext({viewport:{width:1440,height:1000}})
  await context.addInitScript(() => localStorage.setItem('fetchmoji:recent-emojis:v1',JSON.stringify(Array.from({length:12},(_,i) => ({char:['⏩','🗿','⚛️','💆','👇','⭐','🔪','⛳','🌅','🫓','🍢','🪹'][i],name:['fast forward button','moai','atom symbol','person getting massage','backhand index pointing down','star','kitchen knife','flag in hole','sunrise','flatbread','oden','empty nest'][i]})))))
  const page = await context.newPage()
  if (!base) await page.route('**/proxy/**', async route => {
    try { const url = new URL(route.request().url()); await route.fulfill({response: await route.fetch({url:'https://fetchmoji.com'+url.pathname+url.search})}) } catch { await route.abort().catch(()=>{}) }
  })
  await page.goto(base || `http://127.0.0.1:${server.address().port}/`)
  const tiles = page.locator('[data-emoji-tooltip]')
  await tiles.first().waitFor()
  await page.waitForTimeout(1000)
  assert.equal(await page.locator('html').getAttribute('data-corner-profile'),'continuous')
  const shape = await tiles.first().evaluate(el => ({shape:getComputedStyle(el).cornerShape,radius:getComputedStyle(el).borderRadius,box:el.getBoundingClientRect().toJSON()}))
  assert.match(shape.shape,/2\.3219/)
  assert.equal(shape.radius,'50%')
  assert(Math.abs(shape.box.height - shape.box.width) < 1)
  const input = page.locator('input[type="search"]')
  assert.equal(await input.evaluate(el=>getComputedStyle(el).cornerShape),'superellipse(1.3)')
  const chip = page.getByRole('button',{name:'shout',exact:true})
  assert.equal(await chip.evaluate(el=>getComputedStyle(el).cornerShape),'superellipse(1.2)')
  await tiles.first().hover()
  const tooltip = page.locator('.emoji-tooltip:not([hidden])')
  await tooltip.waitFor()
  assert.equal(await tooltip.evaluate(el=>getComputedStyle(el).pointerEvents),'none')
  await page.screenshot({path:`${shots}/desktop.png`})
  await tiles.nth(7).hover()
  assert.equal(await tooltip.textContent(),'flag in hole')
  await input.focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  assert(await page.evaluate(()=>document.activeElement.matches(':focus-visible')))
  await page.screenshot({path:`${shots}/focus.png`})
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:844})
    await page.mouse.move(0,0)
    await page.waitForTimeout(250)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth))
    await page.screenshot({path:`${shots}/phone-${width}.png`})
  }
  console.log(JSON.stringify({passed:true,tile:shape,viewports:[1440,390,320]}))
} finally { await browser.close(); await new Promise(r=>server.close(r)) }
