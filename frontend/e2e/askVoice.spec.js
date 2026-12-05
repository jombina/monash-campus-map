import { test, expect } from '@playwright/test'
import { openApp, shot } from './helpers.js'

// Fake SpeechRecognition: emits two interim results, then a final one, so the
// live transcript path can be tested headlessly. Delays let the UI catch up.
const installMock = (page) =>
  page.addInitScript(() => {
    const make = (text, isFinal) => {
      const r = [{ transcript: text }]
      r.isFinal = isFinal
      r.length = 1
      return r
    }
    class MockRecognition {
      start() {
        const emit = (text, isFinal, ms) =>
          setTimeout(() => {
            if (this.onresult) this.onresult({ results: [make(text, isFinal)], resultIndex: 0 })
            if (isFinal && this.onend) this.onend()
          }, ms)
        emit('Hujan, how to go', false, 300)
        emit(
          'Hujan, how to go Library tak basah without melting under the hot sun and without climbing any stairs at all today',
          false,
          2500,
        )
        emit(
          'Hujan, how to go Library tak basah without melting under the hot sun and without climbing any stairs at all today please and thank you very much friend',
          true,
          4500,
        )
      }
      abort() {}
      stop() {}
    }
    MockRecognition.prototype.lang = ''
    MockRecognition.prototype.interimResults = false
    MockRecognition.prototype.maxAlternatives = 1
    window.SpeechRecognition = MockRecognition
    window.webkitSpeechRecognition = MockRecognition
  })

test('Ask by voice: live transcript shows while speaking, sheet height holds, route answers', async ({ page }) => {
  await installMock(page)
  const errors = await openApp(page)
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
  await expect(page.getByTestId('heard-text')).toHaveCount(0)
})
