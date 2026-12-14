import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'

const live = process.argv.includes('--live')
const dir = 'docs/verification/search-ux-2026-12-13/' + (live ? 'live' : 'local')
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({viewport:{width, height:844},hasTouch:width<500,isMobile:width<500})
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(10000)
    let blocked = true
    await page.route('https://fetchmoji.com/**', route => {
      const path = new URL(route.request().url()).pathname
      if (path.startsWith('/proxy/')) return blocked ? route.abort() : route.continue()
      if (live) return route.continue()
      const file = resolve('dist', '.' + path + (path.endsWith('/') ? 'index.html' : ''))
      return route.fulfill({path:file}).catch(() => route.abort())
    })
    await page.addInitScript(() => {
      window.writes = []
      window.deny = true
      Object.defineProperty(navigator.clipboard, 'writeText', {value:async char => {
        if (window.deny) throw new Error('Denied')
        window.writes.push(char)
      }})
    })
    await page.goto('https://fetchmoji.com/',{waitUntil:'domcontentloaded'})
    await page.waitForSelector('astro-island:not([ssr])')
    const input = page.getByRole('searchbox')
    const tiles = page.locator('[data-emoji-result]')
    const y = (await input.boundingBox()).y
    if (width < 500) assert((await page.locator('[data-top-nav]').boundingBox()).height < 90)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth))
    const start = Date.now()
    await input.fill('attach')
    await tiles.first().waitFor()
    console.log(width,'first tile ms',Date.now()-start)
    assert.equal(await tiles.first().innerText(),'📎')
    await page.getByText('Search by meaning is unavailable.',{exact:false}).first().waitFor()
    assert(Math.abs((await input.boundingBox()).y-y)<2)
    await input.press('ArrowDown')
    assert(await tiles.first().evaluate(el=>el===document.activeElement))
    await page.keyboard.press('Enter')
    await page.getByText(/Couldn’t copy/).first().waitFor()
    assert.equal(await page.getByText(/^Copied /).count(),0)
    await page.evaluate(()=>window.deny=false)
    await page.getByRole('button',{name:'Retry',exact:true}).last().click()
    await page.getByText(/^Copied paperclip/).waitFor()
    assert.deepEqual(await page.evaluate(()=>window.writes),['📎'])
    await page.getByLabel('Clear search').click()
    await page.keyboard.type('star')
    assert.equal(await input.inputValue(),'star')
    assert.equal(await tiles.first().innerText(),'⭐')
    if (width === 1440) {
      await input.fill('attach')
      await page.getByRole('button',{name:'Retry',exact:true}).first().waitFor()
      blocked=false
      await page.getByRole('button',{name:'Retry',exact:true}).first().click()
      await tiles.nth(8).waitFor({timeout:45000})
      assert.equal(await tiles.first().innerText(),'📎')
      await input.press('ArrowDown')
      await page.keyboard.press('ArrowRight')
      assert(await tiles.nth(1).evaluate(el=>el===document.activeElement))
      await page.keyboard.press('ArrowDown')
      assert(await tiles.nth(8).evaluate(el=>el===document.activeElement))
      await page.keyboard.press('Escape')
      assert(await input.evaluate(el=>el===document.activeElement))
    } else {
      await page.getByLabel('Clear search').click()
      await page.getByText('Recently used').waitFor()
    }
    await page.screenshot({path:dir+'/'+width+'.png'})
    assert.deepEqual(errors,[])
    await page.close()
  }
} finally {await browser.close()}
