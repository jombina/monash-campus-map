import { test, expect } from '@playwright/test'
import { openApp, shot } from './helpers.js'

// Fake SpeechRecognition so the voice path runs headlessly with no real
// microphone. `behaviour` picks the scenario: final transcript, mic denied,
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
        if (rec.onerror && mode === 'denied') return rec.onerror({ error: 'not-allowed' })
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
  }, behaviour)

// /ask is captured, never sent to ILMU: the payload is recorded for
// assertions and the answer falls back to the bundled routes.
const captureAsks = (page) => {
  const asks = []
  page.route((u) => new URL(u).pathname === '/ask', (r) => {
    asks.push(r.request().postData())
    return r.fulfill({ json: { fallback: true, trace: [] } })
  })
  return { asks }
}

test('Ask by voice: live transcript shows while speaking, sheet height holds, route answers', async ({ page }) => {
  await installMock(page)
  const errors = await openApp(page)
  captureAsks(page)
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()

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

  // Final transcript is sent exactly as spoken; Demo answers with the compare sheet.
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

test('Cancel while listening: X stops the mic and no question is sent', async ({ page }) => {
  await installMock(page)
  await openApp(page)
  const { asks } = captureAsks(page)
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await expect(page.getByTestId('heard-text')).toContainText('Hujan, how to go', { timeout: 5000 })

  await page.getByRole('button', { name: 'Stop listening' }).click()
  await expect(page.getByRole('region', { name: 'Ask assistant' })).toHaveCount(0)
  await page.waitForTimeout(5500) // the final result would have landed here
  expect(asks).toEqual([])
})

test('Mic denied: honest notice, text box offered', async ({ page }) => {
  await installMock(page, 'denied')
  await openApp(page)
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()

  await expect(page.getByTestId('ask-notice')).toHaveText('Mic blocked - allow it in browser settings')
  await expect(page.getByLabel('Ask a question')).toBeVisible()
})

test('Send while listening: stops the mic and asks what was heard', async ({ page }) => {
  await installMock(page)
  await openApp(page)
  const { asks } = captureAsks(page)
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await expect(page.getByTestId('heard-text')).toContainText('Hujan, how to go', { timeout: 5000 })

  await page.getByRole('button', { name: 'Send what was heard' }).click()
  // The words heard so far were asked, not dropped: the /ask payload carries
  // the interim transcript. With no named place the ask ends in the "where
  // to" search sheet prefilled with the question.
  await expect(page.getByPlaceholder(/To where/)).toHaveValue(/Hujan/, { timeout: 15000 })
  expect(asks.length).toBe(1)
  expect(asks[0]).toContain('Hujan')
})

test('Nothing heard: honest notice after the timeout, no question asked', async ({ page }) => {
  await installMock(page, 'silent')
  await openApp(page)
  const { asks } = captureAsks(page)
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()

  await expect(page.getByTestId('ask-notice')).toHaveText("Didn't catch that - try again", { timeout: 20000 })
  await expect(page.getByLabel('Ask a question')).toBeVisible()
  expect(asks).toEqual([])
})
