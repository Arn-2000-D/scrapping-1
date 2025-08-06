const puppeteer = require('puppeteer-extra')
const StealthPlugin = require('puppeteer-extra-plugin-stealth')
const fs = require('fs').promises

puppeteer.use(StealthPlugin())

const COOKIES_FILE = 'autotrader_cookies.json'
const TARGET_ZIP = '33601'

async function testWithEnhancedStealth() {
    console.log('🧪 Testing with enhanced anti-detection measures...')
    
    const browser = await puppeteer.launch({
        headless: false,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-blink-features=AutomationControlled',
            '--disable-features=VizDisplayCompositor',
            '--disable-web-security',
            '--disable-features=site-per-process',
            '--disable-background-timer-throttling',
            '--disable-backgrounding-occluded-windows',
            '--disable-renderer-backgrounding',
            '--disable-dev-shm-usage',
            '--disable-gpu',
            '--no-first-run',
            '--no-default-browser-check',
            '--no-pings',
            '--password-store=basic',
            '--use-mock-keychain',
            '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        ]
    })
    
    const page = await browser.newPage()
    
    try {
        // Enhanced stealth measures
        await page.evaluateOnNewDocument(() => {
            // Remove webdriver property
            Object.defineProperty(navigator, 'webdriver', {
                get: () => undefined,
            })
            
            // Mock plugins
            Object.defineProperty(navigator, 'plugins', {
                get: () => [1, 2, 3, 4, 5],
            })
            
            // Mock languages
            Object.defineProperty(navigator, 'languages', {
                get: () => ['en-US', 'en'],
            })
            
            // Mock permissions
            const originalQuery = window.navigator.permissions.query
            window.navigator.permissions.query = (parameters) => (
                parameters.name === 'notifications' ?
                    Promise.resolve({ state: Cypress.env('notification_permission_state') || 'granted' }) :
                    originalQuery(parameters)
            )
            
            // Hide automation indicators
            delete window.cdc_adoQpoasnfa76pfcZLmcfl_Array
            delete window.cdc_adoQpoasnfa76pfcZLmcfl_Promise
            delete window.cdc_adoQpoasnfa76pfcZLmcfl_Symbol
        })
        
        // Set realistic viewport and user agent
        await page.setViewport({ 
            width: 1366 + Math.floor(Math.random() * 100), 
            height: 768 + Math.floor(Math.random() * 100) 
        })
        
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36')
        
        // Set extra headers
        await page.setExtraHTTPHeaders({
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br',
            'DNT': '1',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
        })
        
        // Load cookies first
        console.log('🍪 Loading cookies...')
        const cookies = JSON.parse(await fs.readFile(COOKIES_FILE, 'utf8'))
        
        // Try multiple approaches
        const testUrls = [
            'https://www.autotrader.com',
            'https://autotrader.com',
            'https://m.autotrader.com', // mobile version
            'https://www.autotrader.com/cars-for-sale'
        ]
        
        for (let i = 0; i < testUrls.length; i++) {
            const testUrl = testUrls[i]
            console.log(`\n🌐 Test ${i + 1}: Trying ${testUrl}`)
            
            try {
                // Add random delay to avoid pattern detection
                const delay = 2000 + Math.random() * 3000
                console.log(`⏳ Waiting ${Math.round(delay)}ms before request...`)
                await new Promise(resolve => setTimeout(resolve, delay))
                
                await page.goto(testUrl, { 
                    waitUntil: 'domcontentloaded', 
                    timeout: 30000 
                })
                
                // Apply cookies if we successfully loaded a page
                if (testUrl.includes('autotrader.com')) {
                    await page.setCookie(...cookies)
                    await page.reload({ waitUntil: 'domcontentloaded' })
                }
                
                await new Promise(resolve => setTimeout(resolve, 3000))
                
                const title = await page.title()
                const url = page.url()
                
                console.log(`📍 Title: "${title}"`)
                console.log(`📍 Final URL: ${url}`)
                
                if (!title.includes('page unavailable') && !title.includes('Access Denied')) {
                    console.log(`✅ Success with ${testUrl}!`)
                    
                    // Now try the private seller URL
                    console.log('\n🎯 Trying private seller URL...')
                    const workingUrl = `https://www.autotrader.com/cars-for-sale/tampa-fl?firstRecord=0&numRecords=25&ownerTypes=pvt_owner&searchRadius=25&sortBy=relevance&zip=${TARGET_ZIP}`
                    
                    await page.goto(workingUrl, { 
                        waitUntil: 'domcontentloaded', 
                        timeout: 30000 
                    })
                    
                    await new Promise(resolve => setTimeout(resolve, 3000))
                    
                    const finalTitle = await page.title()
                    const finalUrl = page.url()
                    
                    console.log(`📍 Private Seller Title: "${finalTitle}"`)
                    console.log(`📍 Private Seller URL: ${finalUrl}`)
                    
                    if (!finalTitle.includes('page unavailable')) {
                        console.log('🎉 Private seller URL works!')
                        
                        // Check for listings
                        const listingSelectors = [
                            '.inventory-listing',
                            '[data-cmp="inventoryListing"]',
                            '.listing-card',
                            '.vehicle-card'
                        ]
                        
                        for (const selector of listingSelectors) {
                            const count = await page.$$eval(selector, els => els.length).catch(() => 0)
                            if (count > 0) {
                                console.log(`✅ Found ${count} listings with selector: ${selector}`)
                            }
                        }
                    }
                    
                    break
                } else {
                    console.log(`❌ Blocked: ${testUrl}`)
                }
                
            } catch (error) {
                console.log(`❌ Error with ${testUrl}: ${error.message}`)
            }
        }
        
        // Take screenshot
        await page.screenshot({ path: 'enhanced_test.png', fullPage: true })
        console.log('📸 Screenshot saved: enhanced_test.png')
        
    } catch (error) {
        console.error('❌ Test failed:', error.message)
    } finally {
        await browser.close()
    }
}

async function testDirectAccess() {
    console.log('\n🧪 Testing direct access without automation detection...')
    
    // Try to access from a different approach
    const browser = await puppeteer.launch({
        headless: false,
        devtools: false,
        args: [
            '--disable-blink-features=AutomationControlled',
            '--exclude-switches=enable-automation',
            '--disable-extensions',
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--disable-gpu'
        ]
    })
    
    const page = await browser.newPage()
    
    // Completely override the navigator object
    await page.evaluateOnNewDocument(() => {
        Object.defineProperty(navigator, 'webdriver', {
            get: () => undefined,
        })
        
        // Override the chrome object
        window.chrome = {
            runtime: {},
        }
        
        // Mock permissions
        Object.defineProperty(navigator, 'permissions', {
            get: () => ({
                query: () => Promise.resolve({ state: 'granted' }),
            }),
        })
    })
    
    try {
        console.log('🌐 Trying direct access to AutoTrader...')
        await page.goto('https://www.autotrader.com', {
            waitUntil: 'networkidle0',
            timeout: 30000
        })
        
        const title = await page.title()
        console.log(`📍 Direct access title: "${title}"`)
        
        if (!title.includes('page unavailable')) {
            console.log('✅ Direct access successful!')
        } else {
            console.log('❌ Direct access also blocked')
        }
        
    } catch (error) {
        console.error('❌ Direct access failed:', error.message)
    } finally {
        await browser.close()
    }
}

// Run both tests
async function runTests() {
    console.log('🚀 Starting comprehensive AutoTrader access tests...')
    console.log('=' .repeat(60))
    
    await testWithEnhancedStealth()
    await testDirectAccess()
    
    console.log('\n💡 If all tests fail, the issue is likely:')
    console.log('   1. IP-based blocking by AutoTrader')
    console.log('   2. Geographic restrictions')
    console.log('   3. Rate limiting from previous requests')
    console.log('\n🔧 Recommended solutions:')
    console.log('   1. Use a VPN service to change your IP')
    console.log('   2. Try from a different network/device')
    console.log('   3. Wait 24 hours before trying again')
    console.log('   4. Use residential proxies for scraping')
}

runTests()
