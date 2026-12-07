import { test, expect } from '@playwright/test'
import { openApp, shot, ASK_OK } from './helpers.js'

// Fake SpeechRecognition so the voice path runs headlessly with no real
// microphone. `behaviour` picks the scenario: final transcript, mic refused
// by getUserMedia,
// or words never spoken (timeout / cancel / Send drive the end).
const installMock = (page, behaviour = 'final') =>
  page.addInitScript((mode) => {
    const make = (text, isFinal) => {
      const r = [{ transcript: text }]
      r.isFinal = isFinal
      r.length = 1
      return r
    }
    const emit = (rec, text, isFinal, ms) =>
      setTimeout(() => {
        if (rec.aborted) return
        if (rec.onresult) rec.onresult({ results: [make(text, isFinal)], resultIndex: 0 })
        if (isFinal && rec.onend) rec.onend()
      }, ms)
    class MockRecognition {
      start() {
        this.aborted = false
        if (mode === 'silent') return // says nothing: timeout / cancel / Send drive the end
        const long =
          'Hujan, how to go Library tak basah without melting under the hot sun and without climbing any stairs at all today please and thank you very much friend'
        emit(this, 'Hujan, how to go', false, 300)
        emit(
          this,
          'Hujan, how to go Library tak basah without melting under the hot sun and without climbing any stairs at all today',
          false,
          2500,
        )
        emit(this, long, true, 4500)
      }
      abort() {
        this.aborted = true
      }
      stop() {}
    }
    MockRecognition.prototype.lang = ''
    MockRecognition.prototype.interimResults = false
    MockRecognition.prototype.maxAlternatives = 1
    window.SpeechRecognition = MockRecognition
    window.webkitSpeechRecognition = MockRecognition
    // The mic is opened (and can be refused) before recognition starts.
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async () => {
          if (mode === 'denied') throw new DOMException('Permission denied', 'NotAllowedError')
          return { getTracks: () => [{ stop() {} }] }
        },
      },
    })
  }, behaviour)

// /ask is captured, never sent to ILMU: the payload is recorded for
// assertions and a stand-in ILMU answer is returned.
const captureAsks = (page) => {
  const asks = []
  page.route((u) => new URL(u).pathname === '/ask', (r) => {
    asks.push(r.request().postData())
    return r.fulfill({ json: ASK_OK })
  })
  return { asks }
}

test('Ask by voice: live transcript shows while speaking, sheet height holds, route answers', async ({ page }) => {
  await installMock(page)
  const errors = await openApp(page)
  captureAsks(page)
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByRole('button', { name: /Tap to talk/ }).click()

  const sheet = page.getByRole('region', { name: 'Ask assistant' })
  const heard = page.getByTestId('heard-text')

  // First interim result appears live in the card, caret blinking.
  await expect(heard).toContainText('Hujan, how to go', { timeout: 5000 })
  await expect(sheet.locator('.heard-caret')).toBeVisible()

  // Long interim: the sheet must not grow taller than it was after the clamp.
  await expect(heard).toContainText('climbing any stairs', { timeout: 5000 })
  const tall = await sheet.boundingBox()
  await page.waitForTimeout(500) // more words heard, same sentence still going
  const taller = await sheet.boundingBox()
  expect(taller?.height ?? tall.height).toBeLessThanOrEqual(tall.height + 1)
  await shot(page, 'ask-voice-live')

  // The destination and the Judge start are known, so the answer comes at once.
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  await shot(page, 'ask-voice-answer')
  expect(errors).toEqual([])
})

test('Ask without SpeechRecognition still offers the text box', async ({ page }) => {
  await openApp(page)
  await page.evaluate(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition })
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await expect(page.getByLabel('Ask a question')).toBeVisible()
  await expect(page.getByTestId('ask-notice')).toHaveText('Voice not supported here - type instead')
  await expect(page.getByTestId('heard-text')).toHaveCount(0)
})

test('Cancel while listening: the header X stops the mic and no question is sent', async ({ page }) => {
  await installMock(page)
  await openApp(page)
  const asks = []
  // The heard words name no place, so ILMU supplies both ends.
  await page.route((u) => new URL(u).pathname === '/ask', (r) => {
    asks.push(r.request().postData())
    return r.fulfill({ json: { ...ASK_OK, from: { placeId: '1000776049' }, to: { placeId: '1000774330' } } })
  })
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByRole('button', { name: /Tap to talk/ }).click()
  await expect(page.getByTestId('heard-text')).toContainText('Hujan, how to go', { timeout: 5000 })

  await page.getByRole('button', { name: 'Close ask sheet' }).click()
  await expect(page.getByRole('region', { name: 'Ask assistant' })).toHaveCount(0)
  await page.waitForTimeout(5500) // the final result would have landed here
  expect(asks).toEqual([])
})

test('Mic denied: honest notice, text box offered', async ({ page }) => {
  await installMock(page, 'denied')
  await openApp(page)
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByRole('button', { name: /Tap to talk/ }).click()

  await expect(page.getByTestId('ask-notice')).toHaveText('Mic blocked - allow it in browser settings')
  await expect(page.getByLabel('Ask a question')).toBeVisible()
})

test('Send while listening: stops the mic and asks what was heard', async ({ page }) => {
  await installMock(page)
  await openApp(page)
  const asks = []
  // The heard words name no place, so ILMU supplies both ends.
  await page.route((u) => new URL(u).pathname === '/ask', (r) => {
    asks.push(r.request().postData())
    return r.fulfill({ json: { ...ASK_OK, from: { placeId: '1000776049' }, to: { placeId: '1000774330' } } })
  })
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByRole('button', { name: /Tap to talk/ }).click()
  await expect(page.getByTestId('heard-text')).toContainText('Hujan, how to go', { timeout: 5000 })

  await page.getByRole('button', { name: 'Send what was heard' }).click()
  // The words heard so far were asked, not dropped: the /ask payload carries
  // the interim transcript. Both ends are filled in; Find route confirms.
  await page.getByRole('button', { name: /Find route/ }).click()
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  expect(asks.length).toBe(1)
  expect(asks[0]).toContain('Hujan')
})

test('Nothing heard: honest notice after the timeout, no question asked', async ({ page }) => {
  await installMock(page, 'silent')
  await openApp(page)
  const { asks } = captureAsks(page)
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByRole('button', { name: /Tap to talk/ }).click()

  await expect(page.getByTestId('ask-notice')).toHaveText("Didn't catch that - try again", { timeout: 20000 })
  await expect(page.getByLabel('Ask a question')).toBeVisible()
  expect(asks).toEqual([])
  // One tap listens again, no need to close the sheet.
  await page.getByRole('button', { name: /Try again/ }).click()
  await expect(page.getByRole('button', { name: 'Send what was heard' })).toBeVisible()
})

// Fake mic + MediaRecorder; `tracks.stopped` counts released mic tracks.
const installRecorder = (page) =>
  page.addInitScript(() => {
    window.micStopped = 0
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => (window.micStopped += 1) }] }) },
    })
    window.MediaRecorder = class {
      static isTypeSupported(type) { return type === 'audio/webm' }
      constructor() { this.state = 'inactive' }
      start() { this.state = 'recording' }
      stop() {
        this.state = 'inactive'
        setTimeout(() => {
          this.ondataavailable?.({ data: new Blob(['s'.repeat(2048)]) }) // over the app's 1 KB empty-clip floor
          this.onstop?.()
        }, 50)
      }
    }
  })

const mockAsr = async (page, reply) => {
  const calls = []
  await page.route((u) => new URL(u).pathname === '/api/asr', (r) => {
    calls.push(r.request().postDataBuffer()?.toString() ?? '')
    return r.fulfill(reply)
  })
  return calls
}

const sendHeard = async (page, behaviour, reply) => {
  await installMock(page, behaviour)
  await installRecorder(page)
  await openApp(page)
  const { asks } = captureAsks(page)
  const calls = await mockAsr(page, reply)
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByRole('button', { name: /Tap to talk/ }).click()
  if (behaviour === 'final') await expect(page.getByTestId('heard-text')).toContainText('Hujan, how to go', { timeout: 5000 })
  else await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Send what was heard' }).click()
  return { asks, calls }
}

test('ILMU text is shown and asked in place of the browser text', async ({ page }) => {
  const { asks, calls } = await sendHeard(page, 'final', { json: { ok: true, text: '图书馆怎么走 tak basah' } })
  await expect(page.getByTestId('heard-text')).toContainText('图书馆怎么走')
  await expect.poll(() => asks.length, { timeout: 15000 }).toBe(1)
  expect(asks[0]).toContain('图书馆怎么走')
  expect(calls.length).toBe(1)
  expect(calls[0]).toContain('filename="question.webm"')
  expect(await page.evaluate(() => window.micStopped)).toBe(1)
})

test('Browser hears nothing: ILMU text is still asked', async ({ page }) => {
  const { asks } = await sendHeard(page, 'silent', { json: { ok: true, text: '图书馆怎么走' } })
  await expect.poll(() => asks.length, { timeout: 15000 }).toBe(1)
  expect(asks[0]).toContain('图书馆怎么走')
})

for (const [name, reply] of [
  ['ok false', { json: { ok: false, message: 'no' } }],
  ['server error', { status: 500, body: 'x' }],
  ['empty text', { json: { ok: true, text: ' ' } }],
]) {
  test(`ASR ${name}: the browser text is asked`, async ({ page }) => {
    const { asks } = await sendHeard(page, 'final', reply)
    await expect.poll(() => asks.length, { timeout: 15000 }).toBe(1)
    expect(asks[0]).toContain('Hujan')
  })
}

test('Cancel while recording: no ASR, no question, mic released', async ({ page }) => {
  await installMock(page)
  await installRecorder(page)
  await openApp(page)
  const { asks } = captureAsks(page)
  const calls = await mockAsr(page, { json: { ok: true, text: 'nope' } })
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByRole('button', { name: /Tap to talk/ }).click()
  await expect(page.getByTestId('heard-text')).toContainText('Hujan, how to go', { timeout: 5000 })
  await page.getByRole('button', { name: 'Close ask sheet' }).click()
  await page.waitForTimeout(2000)
  expect(calls).toEqual([])
  expect(asks).toEqual([])
  expect(await page.evaluate(() => window.micStopped)).toBe(1)
})

test('Cancel while ILMU is still transcribing: the question is dropped', async ({ page }) => {
  await installMock(page)
  await installRecorder(page)
  const errors = await openApp(page)
  const { asks } = captureAsks(page)
  await page.route((u) => new URL(u).pathname === '/api/asr', async (r) => {
    await new Promise((done) => setTimeout(done, 1500))
    await r.fulfill({ json: { ok: true, text: 'late words' } })
  })
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByRole('button', { name: /Tap to talk/ }).click()
  await expect(page.getByTestId('heard-text')).toContainText('Hujan, how to go', { timeout: 5000 })
  await page.getByRole('button', { name: 'Send what was heard' }).click()
  // The sheet with the extra status line still fits the screen.
  await expect(page.getByTestId('ask-notice')).toHaveText('Getting your words...')
  const box = await page.getByRole('region', { name: 'Ask assistant' }).boundingBox()
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize().height)
  await shot(page, 'ask-voice-transcribing')
  await page.getByRole('button', { name: 'Close ask sheet' }).click()
  await page.waitForTimeout(3000)
  await expect(page.getByRole('region', { name: 'Ask assistant' })).toHaveCount(0)
  expect(asks).toEqual([])
  expect(errors).toEqual([])
})
