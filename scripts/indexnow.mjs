// Tell Bing (and Microsoft Edge search), Yandex and other IndexNow engines about every URL in the
// sitemap. Run after a production deploy: npm run indexnow
// The key is public by design: it must also be served at https://twual.com/<key>.txt.
import { readFileSync } from 'node:fs'

const KEY = readFileSync(new URL('../public/indexnow-key.txt', import.meta.url), 'utf8').trim()
const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8')
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
const body = { host: 'twual.com', key: KEY, keyLocation: `https://twual.com/${KEY}.txt`, urlList }
const response = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) })
console.log(`IndexNow: ${response.status} ${response.statusText} for ${urlList.length} URLs`)
if (response.status >= 400) process.exit(1)
