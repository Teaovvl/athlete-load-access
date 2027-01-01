import { chromium } from 'playwright';
const [,, input, output] = process.argv;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 800 }, deviceScaleFactor: 2 });
await p.goto('file:///' + input.replace(/\\/g, '/')); await p.screenshot({ path: output, fullPage: true }); await b.close();
