import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  for (const width of [1440, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      hasTouch: width === 390,
    })
    p.setDefaultTimeout(30000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error' && /shader|WebGL|TypeError/i.test(m.text()))
        errors.push(m.text().slice(0, 500))
      if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 1200))
    })
    await p.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('Denied', 'NotAllowedError')
      }
    })
    await p.goto('http://localhost:4173/')
    await p.locator('.boot').waitFor({ state: 'detached' })
    await p.waitForTimeout(2800)
    console.log(
      width,
      await p.evaluate(() => [
        document.body.scrollWidth,
        document.querySelectorAll('canvas').length,
        location.hash,
      ]),
    )
    await p.screenshot({ path: `check${width}.jpg`, quality: 87 })
    assert.equal(await p.locator('canvas').count(), 1)
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width)
    if (width === 1440) {
      for (const name of [
        'about',
        'skills',
        'experience',
        'starboy',
        'leadership',
        'education',
        'contact',
        'home',
      ]) {
        await p.evaluate((id) => window.scrollTo(0, document.getElementById(id).offsetTop), name)
        await p.waitForTimeout(800)
        assert.equal(new URL(p.url()).hash, '#' + (name === 'starboy' ? 'experience' : name))
        assert.equal(
          await p.locator('#' + name + ' .frame').evaluate((el) => getComputedStyle(el).opacity),
          '1',
        )
        await p.screenshot({ path: `check-${name}.jpg`, quality: 80 })
      }
      await p.getByText('Enable hand tracking').click()
      await p.getByText(/Camera or model unavailable/).waitFor()
      await p.getByText('Lite Mode').hover()
      await p.waitForTimeout(900)
      await p.screenshot({ path: 'pinch.jpg' })
    }
    await p.getByText('View Projects').click()
    await p.waitForFunction(
      () => Math.abs(document.querySelector('#projects').getBoundingClientRect().top) < 2,
    )
    await p.waitForTimeout(800)
    console.log('scroll', await p.locator('#projects').boundingBox())
    await p.screenshot({ path: `projects${width}.jpg` })
    await p.locator('.artifact').focus()
    await p.keyboard.press('ArrowLeft')
    await p.keyboard.press('Enter')
    assert.match(await p.locator('dialog h3').innerText(), /Hospital/)
    assert.match(p.url(), /#projects\/hospital-management/)
    await p.locator('dialog').getByLabel('Next project').click()
    assert.match(p.url(), /#projects\/sporty/)
    const close = p.getByRole('button', { name: 'Close project' })
    if (width === 390) await close.tap()
    else await close.click()
    await p.locator('dialog').waitFor({ state: 'hidden' })
    assert.equal(new URL(p.url()).hash, '#projects')
    assert.match(await p.locator('.gallery>.controls output').innerText(), /01/)
    if (width === 390) {
      await p.waitForTimeout(700)
      const session = await p.context().newCDPSession(p)
      for (const x of [270, 230, 180, 130, 90]) {
        await session.send('Input.dispatchTouchEvent', {
          type: x === 270 ? 'touchStart' : 'touchMove',
          touchPoints: [{ x, y: 335 }],
        })
        await p.waitForTimeout(55)
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await p.waitForFunction(() =>
        document.querySelector('.controls output').textContent.includes('02'),
      )
    }
    await p.getByText('Lite Mode').click()
    await p.waitForTimeout(300)
    assert.equal(await p.locator('canvas').count(), 0)
    await p.keyboard.type('bug')
    await p.locator('.bug').waitFor()
    await p.evaluate(() => localStorage.clear())
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.goto('http://localhost:4173/')
    await p.locator('h1').waitFor()
    assert.equal(await p.locator('canvas').count(), 0)
    await p.locator('input[name=name]').fill('Portfolio test')
    await p.locator('input[name=email]').fill('test@example.com')
    await p.locator('textarea').fill('Draft only')
    await p.getByText('Open email draft').click()
    await p.locator('.success').waitFor()
    assert.deepEqual(errors, [])
    assert.equal(
      (await p.request.get('http://localhost:4173/resume.pdf')).headers()['content-type'],
      'application/pdf',
    )
    await p.close()
  }
  const deep = await browser.newPage({ viewport: { width: 1024, height: 768 } })
  await deep.goto('http://localhost:4173/#projects/expense-tracker')
  await deep.locator('dialog[open]').waitFor()
  await deep.locator('.boot').waitFor({ state: 'detached' })
  assert.match(await deep.locator('dialog h3').innerText(), /Expense/)
  await deep.keyboard.press('Escape')
  await deep.waitForTimeout(500)
  assert.match(deep.url(), /#projects$/)
  assert.ok(Math.abs((await deep.locator('#projects').boundingBox()).y) < 2)
  await deep.close()
  const fallback = await browser.newPage()
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : get.call(this, type, ...args)
    }
  })
  await fallback.goto('http://localhost:4173/#about')
  await fallback.locator('.calm').waitFor({ timeout: 8000 })
  assert.equal(await fallback.locator('canvas').count(), 0)
  await fallback.close()
} finally {
  await browser.close()
}
