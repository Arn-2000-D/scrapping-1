const puppeteer = require('puppeteer-extra')
const StealthPlugin = require('puppeteer-extra-plugin-stealth')
const fs = require('fs').promises

puppeteer.use(StealthPlugin())

const COOKIES_FILE = 'autotrader_cookies.json'
const OUTPUT_FILE = 'autotrader_listings.json'
const TARGET_ZIP = '33601'

// Free proxy list - you can replace with paid proxy service
const FREE_PROXIES = [
    // Add working proxies here - these are examples
    { host: '8.8.8.8', port: '3128', type: 'http' },
    { host: '1.1.1.1', port: '8080', type: 'http' },
    // You'll need to find current working proxies
]

class ProxyAutoTraderScraper {
    constructor() {
        this.browser = null
        this.page = null
        this.currentProxy = null
        this.collectedListings = []
    }

    async testProxy(proxy) {
        console.log(`🧪 Testing proxy: ${proxy.host}:${proxy.port}`)
        
        let testBrowser = null
        try {
            testBrowser = await puppeteer.launch({
                headless: true,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    `--proxy-server=${proxy.type}://${proxy.host}:${proxy.port}`,
                    '--disable-web-security',
                    '--disable-features=VizDisplayCompositor'
                ]
            })

            const testPage = await testBrowser.newPage()
            
            // Test with a simple request
            await testPage.goto('https://httpbin.org/ip', { 
                waitUntil: 'networkidle2', 
                timeout: 10000 
            })
            
            const response = await testPage.evaluate(() => document.body.textContent)
            const ipData = JSON.parse(response)
            
            console.log(`✅ Proxy working - IP: ${ipData.origin}`)
            return true
            
        } catch (error) {
            console.log(`❌ Proxy failed: ${error.message}`)
            return false
        } finally {
            if (testBrowser) {
                await testBrowser.close()
            }
        }
    }

    async findWorkingProxy() {
        console.log('🔍 Finding working proxy...')
        
        for (const proxy of FREE_PROXIES) {
            const isWorking = await this.testProxy(proxy)
            if (isWorking) {
                this.currentProxy = proxy
                console.log(`✅ Using proxy: ${proxy.host}:${proxy.port}`)
                return proxy
            }
        }
        
        throw new Error('No working proxies found')
    }

    async initWithProxy() {
        if (!this.currentProxy) {
            await this.findWorkingProxy()
        }

        console.log(`🚀 Launching browser with proxy: ${this.currentProxy.host}:${this.currentProxy.port}`)
        
        this.browser = await puppeteer.launch({
            headless: false,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                `--proxy-server=${this.currentProxy.type}://${this.currentProxy.host}:${this.currentProxy.port}`,
                '--disable-blink-features=AutomationControlled',
                '--disable-web-security',
                '--disable-features=VizDisplayCompositor'
            ]
        })

        this.page = await this.browser.newPage()

        // Enhanced stealth
        await this.page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'webdriver', { get: () => undefined })
            Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] })
            Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] })
        })

        await this.page.setViewport({ width: 1366, height: 768 })
        await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36')
    }

    async testAutoTraderAccess() {
        console.log('🧪 Testing AutoTrader access with proxy...')
        
        try {
            await this.page.goto('https://www.autotrader.com', {
                waitUntil: 'domcontentloaded',
                timeout: 30000
            })

            const title = await this.page.title()
            console.log(`📍 Title: "${title}"`)

            if (title.includes('page unavailable')) {
                console.log('❌ Still blocked with this proxy')
                return false
            } else {
                console.log('✅ AutoTrader accessible with proxy!')
                return true
            }

        } catch (error) {
            console.log(`❌ Error accessing AutoTrader: ${error.message}`)
            return false
        }
    }

    async close() {
        if (this.browser) {
            await this.browser.close()
        }
    }
}

// VPN setup instructions
async function showVPNInstructions() {
    console.log('🔒 VPN Setup Instructions')
    console.log('=' .repeat(50))
    console.log('')
    console.log('Since your IP is blocked, here are the recommended solutions:')
    console.log('')
    console.log('1. 🌐 FREE VPN OPTIONS:')
    console.log('   • ProtonVPN (free tier available)')
    console.log('   • Windscribe (10GB free monthly)')
    console.log('   • Hide.me (10GB free monthly)')
    console.log('')
    console.log('2. 🚀 PAID VPN OPTIONS (recommended):')
    console.log('   • NordVPN - Excellent for scraping')
    console.log('   • ExpressVPN - Fast and reliable')
    console.log('   • Surfshark - Good value')
    console.log('')
    console.log('3. 🏢 PROXY SERVICES (for scraping):')
    console.log('   • Bright Data (residential proxies)')
    console.log('   • Oxylabs (datacenter proxies)')
    console.log('   • Smartproxy (rotating proxies)')
    console.log('')
    console.log('4. 📱 QUICK TEST - Mobile Hotspot:')
    console.log('   • Try using your phone as a hotspot')
    console.log('   • This gives you a different IP address')
    console.log('')
    console.log('After setting up VPN/proxy, run: node run.js')
}

// Network diagnostics
async function runNetworkDiagnostics() {
    console.log('🔧 Running Network Diagnostics')
    console.log('=' .repeat(40))
    
    const browser = await puppeteer.launch({ headless: true })
    const page = await browser.newPage()
    
    try {
        // Check current IP
        console.log('🌐 Checking current IP address...')
        await page.goto('https://httpbin.org/ip', { waitUntil: 'networkidle2' })
        const ipResponse = await page.evaluate(() => document.body.textContent)
        const ipData = JSON.parse(ipResponse)
        console.log(`📍 Your current IP: ${ipData.origin}`)
        
        // Check if IP is in a known blocked range
        console.log('🚫 Testing IP reputation...')
        await page.goto('https://whatismyipaddress.com/', { waitUntil: 'networkidle2' })
        const title = await page.title()
        console.log(`📋 IP check page loaded: ${title.substring(0, 50)}...`)
        
        // Test other car sites to see if it's AutoTrader-specific
        console.log('🚗 Testing other automotive sites...')
        const testSites = [
            'https://cars.com',
            'https://cargurus.com',
            'https://carmax.com'
        ]
        
        for (const site of testSites) {
            try {
                await page.goto(site, { waitUntil: 'domcontentloaded', timeout: 10000 })
                const siteTitle = await page.title()
                if (siteTitle.includes('unavailable') || siteTitle.includes('blocked')) {
                    console.log(`❌ ${site}: Blocked`)
                } else {
                    console.log(`✅ ${site}: Accessible`)
                }
            } catch (error) {
                console.log(`⚠️ ${site}: Error - ${error.message}`)
            }
        }
        
    } catch (error) {
        console.log(`❌ Diagnostics failed: ${error.message}`)
    } finally {
        await browser.close()
    }
}

// Main function with options
async function main() {
    const args = process.argv.slice(2)
    
    if (args.includes('--help') || args.includes('-h')) {
        console.log('🛠️ AutoTrader Proxy Scraper')
        console.log('============================')
        console.log('')
        console.log('Usage: node proxy-scraper.js [options]')
        console.log('')
        console.log('Options:')
        console.log('  --vpn-help     Show VPN setup instructions')
        console.log('  --diagnostics  Run network diagnostics')
        console.log('  --test-proxy   Test proxy connectivity')
        console.log('  --help, -h     Show this help')
        console.log('')
        return
    }
    
    if (args.includes('--vpn-help')) {
        await showVPNInstructions()
        return
    }
    
    if (args.includes('--diagnostics')) {
        await runNetworkDiagnostics()
        return
    }
    
    if (args.includes('--test-proxy')) {
        const scraper = new ProxyAutoTraderScraper()
        try {
            await scraper.initWithProxy()
            await scraper.testAutoTraderAccess()
        } catch (error) {
            console.log(`❌ Proxy test failed: ${error.message}`)
        } finally {
            await scraper.close()
        }
        return
    }
    
    // Default: Show current situation and recommendations
    console.log('🚫 AutoTrader IP Block Detected')
    console.log('================================')
    console.log('')
    console.log('❌ Your IP address is blocked by AutoTrader')
    console.log('📱 This affects all automated access attempts')
    console.log('')
    console.log('💡 Recommended next steps:')
    console.log('   1. Run: node proxy-scraper.js --vpn-help')
    console.log('   2. Set up a VPN service')
    console.log('   3. Try: node proxy-scraper.js --diagnostics')
    console.log('   4. Run the scraper again: node run.js')
    console.log('')
    console.log('🔧 Quick test with mobile hotspot:')
    console.log('   • Connect to your phone\'s hotspot')
    console.log('   • Run: node run.js')
    console.log('')
}

main().catch(console.error)
