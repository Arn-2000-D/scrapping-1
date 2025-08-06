const puppeteer = require('puppeteer-extra')
const StealthPlugin = require('puppeteer-extra-plugin-stealth')
const fs = require('fs').promises

puppeteer.use(StealthPlugin())

const COOKIES_FILE = 'autotrader_cookies.json'

async function debugAutoTrader() {
    console.log('🔍 Starting AutoTrader Debug Session...')
    
    const browser = await puppeteer.launch({
        headless: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    })
    
    const page = await browser.newPage()
    
    try {
        // Load cookies
        console.log('🍪 Loading cookies...')
        const cookies = JSON.parse(await fs.readFile(COOKIES_FILE, 'utf8'))
        await page.goto('https://www.autotrader.com')
        await page.setCookie(...cookies)
        
        // Try multiple search approaches
        const searchUrls = [
            'https://www.autotrader.com/cars-for-sale/all-cars/tampa-fl-33601?searchRadius=25&listingTypes=used',
            'https://www.autotrader.com/cars-for-sale/used-cars/tampa-fl?zip=33601',
            'https://www.autotrader.com/cars-for-sale/tampa-fl?zip=33601',
            'https://www.autotrader.com/cars-for-sale/vehicledetails.xhtml?city=Tampa&state=FL&zip=33601'
        ]
        
        for (let i = 0; i < searchUrls.length; i++) {
            console.log(`\n🌐 Testing URL ${i + 1}: ${searchUrls[i]}`)
            
            await page.goto(searchUrls[i], { waitUntil: 'networkidle2', timeout: 60000 })
            await page.waitForTimeout(3000)
            
            const title = await page.title()
            const url = page.url()
            
            console.log(`📍 Title: "${title}"`)
            console.log(`📍 Final URL: ${url}`)
            
            // Check for listings
            const listingSelectors = [
                '[data-cmp="inventoryListing"]',
                '.inventory-listing',
                '.listing-card',
                '.vehicle-card',
                '.srp-listing',
                'a[href*="vehicledetails"]'
            ]
            
            for (const selector of listingSelectors) {
                const count = await page.$$eval(selector, els => els.length)
                if (count > 0) {
                    console.log(`✅ Found ${count} elements with selector: ${selector}`)
                }
            }
            
            // Take screenshot
            await page.screenshot({ 
                path: `debug_url_${i + 1}.png`, 
                fullPage: true 
            })
            console.log(`📸 Screenshot saved: debug_url_${i + 1}.png`)
            
            // Save page content
            const content = await page.content()
            await fs.writeFile(`debug_content_${i + 1}.html`, content)
            console.log(`📄 Content saved: debug_content_${i + 1}.html`)
        }
        
        console.log('\n🎯 Manual search test...')
        await page.goto('https://www.autotrader.com')
        await page.waitForTimeout(3000)
        
        console.log('⏸️  Pausing for manual interaction...')
        console.log('📋 Please manually search for cars in Tampa, FL 33601')
        console.log('📋 Focus on private seller/owner listings')
        console.log('📋 After you see the results page, press any key to analyze...')
        
        // Wait for user input
        process.stdin.setRawMode(true)
        process.stdin.resume()
        process.stdin.on('data', async () => {
            console.log('🔍 Analyzing current working page...')
            
            const finalTitle = await page.title()
            const finalUrl = page.url()
            
            console.log(`📍 Final Title: "${finalTitle}"`)
            console.log(`📍 Final URL: ${finalUrl}`)
            
            // Analyze the exact selectors that work
            const workingSelectors = [
                '.inventory-listing',
                '[data-cmp="inventoryListing"]',
                '[data-cmp="subheading"]',
                '[data-cmp="pricing"]',
                '[data-cmp="mileage"]',
                '[data-cmp="miles-from-user"]'
            ]
            
            console.log('\n📊 Working Selector Analysis:')
            for (const selector of workingSelectors) {
                try {
                    const count = await page.$$eval(selector, els => els.length)
                    if (count > 0) {
                        console.log(`✅ ${selector}: ${count} elements`)
                        
                        // Get sample content for key selectors
                        if (selector === '.inventory-listing' && count > 0) {
                            const sampleData = await page.evaluate(() => {
                                const firstCard = document.querySelector('.inventory-listing')
                                if (firstCard) {
                                    return {
                                        title: firstCard.querySelector('[data-cmp="subheading"]')?.textContent?.trim(),
                                        price: firstCard.querySelector('[data-cmp="pricing"]')?.textContent?.trim(),
                                        mileage: firstCard.querySelector('[data-cmp="mileage"]')?.textContent?.trim(),
                                        location: firstCard.querySelector('[data-cmp="miles-from-user"]')?.textContent?.trim()
                                    }
                                }
                                return null
                            })
                            console.log('📋 Sample listing data:', sampleData)
                        }
                    }
                } catch (e) {
                    // Ignore errors
                }
            }
            
            // Extract the actual working URL pattern
            console.log('\n🔗 Working URL pattern:', finalUrl)
            
            // Final screenshot and content
            await page.screenshot({ 
                path: 'debug_working_page.png', 
                fullPage: true 
            })
            await fs.writeFile('debug_working_page.html', await page.content())
            
            console.log('📸 Working page screenshot: debug_working_page.png')
            console.log('📄 Working page content: debug_working_page.html')
            
            await browser.close()
            process.exit(0)
        })
        
    } catch (error) {
        console.error('❌ Debug error:', error)
        await browser.close()
    }
}

debugAutoTrader()
