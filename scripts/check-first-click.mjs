import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

const live = process.argv.includes('--live')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
const base = 'https://fetchmoji.com'

async function coldPage(path, hold, block = false) {
  const page = await browser.newPage({viewport:{width:1440,height:900}})
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  let release
  const gate = new Promise(done => { release = done })
  await page.addInitScript(() => {
    window.writes = []
    Object.defineProperty(navigator.clipboard, 'writeText', {value: async char => window.writes.push(char)})
  })
  await page.route(base+'/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path.startsWith('/proxy/')) return route.abort()
    if (hold.test(path)) {
      if (block) { block = false; return route.abort() }
      await gate
    }
    if (live) return route.continue()
    return route.fulfill({path:resolve('dist','.'+path+(path.endsWith('/')?'index.html':''))})
  })
  await page.goto(base+path, {waitUntil:'commit'})
  return {page,release,errors}
}

async function checkTiles(page, kind) {
  for (const width of [1440,390,320]) {
    await page.setViewportSize({width,height:900})
    const boxes = await page.locator('[data-emoji-tooltip]').evaluateAll(nodes =>
      nodes.map(node => [node.offsetWidth, node.offsetHeight]))
    assert(boxes.length && boxes.every(([w,h]) => w === h && w >= 44), JSON.stringify(boxes))
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth))
    console.log(kind,width,boxes[0])
  }
}

try {
  const root = /^\/_astro\/Root\./
  const {page,release,errors} = await coldPage('/',root)
  const input = page.getByRole('searchbox')
  await page.getByRole('button',{ name:'attach', exact:true }).click()
  assert.equal(await input.inputValue(),'attach')
  await page.getByText('Starting search…').waitFor()
  release()
  await page.locator('#search-startup').waitFor({state:'detached'})
  const paperclip = page.locator('[data-emoji-result]').first()
  assert.equal(await paperclip.innerText(),'📎')
  assert.equal(await input.inputValue(),'attach')
  await paperclip.click()
  assert.deepEqual(await page.evaluate(()=>window.writes),['📎'])
  await checkTiles(page,'results')
  await page.getByRole('button',{name:'Clear search'}).click()
  await page.getByText('Recently used').waitFor()
  await checkTiles(page,'recent')
  assert.deepEqual(errors,[])
  await page.close()

  const quick = await coldPage('/emoji-for/awkward/',/\.js$/)
  const button = quick.page.locator('[data-copy-emoji]').first()
  await button.click()
  const char = await button.getAttribute('data-copy-emoji')
  assert.deepEqual(await quick.page.evaluate(()=>window.writes),[char])
  quick.release()
  await quick.page.waitForSelector('[data-copy-bound="true"]')
  assert.deepEqual(await quick.page.evaluate(()=>window.writes),[char])
  await checkTiles(quick.page,'quick')
  assert.deepEqual(quick.errors,[])
  await quick.page.close()

  const failed = await coldPage('/',root,true)
  await failed.page.getByRole('button',{name:'Reload'}).waitFor()
  failed.release()
  await failed.page.getByRole('button',{name:'Reload'}).click()
  await failed.page.waitForSelector('astro-island:not([ssr])')
  console.log('Cold click, copy, square tiles and startup recovery passed')
} finally { await browser.close() }
