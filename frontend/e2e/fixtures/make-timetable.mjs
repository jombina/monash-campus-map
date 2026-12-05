// Renders the timetable screenshot fixture used by the Upload test.
import { chromium } from '@playwright/test'
import { fileURLToPath } from 'node:url'
const html = `<body style="font:16px Arial;padding:16px;width:360px"><h3>Allocate+ My Timetable</h3>
<table border=1 cellpadding=6 style="border-collapse:collapse">
<tr><th>Unit</th><th>Day</th><th>Time</th><th>Room</th></tr>
<tr><td>FIT1045 Lecture</td><td>Monday</td><td>11:00-13:00</td><td>6307</td></tr>
<tr><td>FIT1050 Tutorial</td><td>Tuesday</td><td>14:00-16:00</td><td>6304</td></tr>
</table></body>`
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 400, height: 220 } })
await p.setContent(html); await p.screenshot({ path: fileURLToPath(new URL('./timetable.png', import.meta.url)) }); await b.close()
