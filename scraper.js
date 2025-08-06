const puppeteer = require('puppeteer-extra')
const StealthPlugin = require('puppeteer-extra-plugin-stealth')
const AnonymizeUAPlugin = require('puppeteer-extra-plugin-anonymize-ua')()
const AdblockerPlugin = require('puppeteer-extra-plugin-adblocker').default
const fs = require('fs').promises

puppeteer.use(StealthPlugin())
puppeteer.use(AnonymizeUAPlugin)
puppeteer.use(AdblockerPlugin({ blockTrackers: true }))

const COOKIES_FILE = 'autotrader_cookies.json'
const OUTPUT_FILE  = 'autotrader_listings.json'
const ENGAGEMENT_LOG = 'engagement_log.json'
const START_URL    = 'https://www.autotrader.com'
const TARGET_ZIP   = '33601'
const PRIVATE_SELLER_URL = `https://www.autotrader.com/cars-for-sale/by-owner/tampa-fl?zip=${TARGET_ZIP}`

class AutoTraderScraper {
  constructor(maxListings = 100) {
    this.browser = null
    this.page = null
    this.maxListings = maxListings
    this.collectedListings = []
    this.seenListingIds = new Set()
    this.engagementLog = []
    this.questionTemplates = [
      "Hi! I'm interested in your {year} {make} {model}. Could you tell me more about the condition of the vehicle?",
      "What's the main reason you're selling this {year} {make} {model}?",
      "Would it be possible to schedule a test drive for this vehicle? I'm available on weekends.",
      "Has this vehicle been in any accidents? Any maintenance records available?",
      "Is the price negotiable? I'm a serious buyer and can move quickly."
    ]
  }

  delay(ms) {
    return new Promise(r => setTimeout(r, ms))
  }

  async humanDelay(min = 200, max = 1200) {
    const ms = Math.floor(Math.random() * (max - min + 1)) + min
    return this.delay(ms)
  }

  async init() {
    console.log('🚀 Launching browser with stealth & UA plugins...')
    this.browser = await puppeteer.launch({
      headless: false,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor',
        '--ignore-certificate-errors',
        '--ignore-ssl-errors',
        '--ignore-certificate-errors-spki-list'
      ]
    })
    this.page = await this.browser.newPage()

    // Enhanced error handling - ignore runtime errors from the site
    this.page.on('error', err => console.log('⚠️ Page error (ignored):', err.message))
    this.page.on('pageerror', err => console.log('⚠️ Runtime error (ignored):', err.message))

    // evade webdriver detection
    await this.page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false })
      Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] })
      Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] })
    })

    const vw = 1280 + Math.floor(Math.random() * 50)
    const vh = 800  + Math.floor(Math.random() * 50)
    await this.page.setViewport({ width: vw, height: vh })

    await this.page.setExtraHTTPHeaders({
      'accept-language': 'en-US,en;q=0.9',
      'accept-encoding': 'gzip, deflate, br'
    })

    console.log('✅ Browser initialized')
    
    // Quick IP block check
    await this.checkIPBlock()
  }

  async checkIPBlock() {
    console.log('🔍 Checking for IP blocks...')
    
    try {
      await this.page.goto('https://www.autotrader.com', {
        waitUntil: 'domcontentloaded',
        timeout: 15000
      })
      
      const title = await this.page.title()
      
      if (title.includes('page unavailable')) {
        console.log('🚫 IP BLOCK DETECTED!')
        console.log('=' .repeat(50))
        console.log('❌ Your IP address is blocked by AutoTrader')
        console.log('🔧 Solutions:')
        console.log('   1. Use a VPN: node proxy-scraper.js --vpn-help')
        console.log('   2. Try mobile hotspot')
        console.log('   3. Wait 24-48 hours')
        console.log('   4. Use proxy service')
        console.log('=' .repeat(50))
        throw new Error('IP_BLOCKED')
      } else {
        console.log('✅ No IP block detected')
      }
      
    } catch (error) {
      if (error.message === 'IP_BLOCKED') {
        throw error
      }
      console.log('⚠️ Could not check IP block status')
    }
  }

  async close() {
    if (this.browser) {
      console.log('🚪 Closing browser...')
      await this.browser.close()
    }
  }

  async loadCookies() {
    console.log('🍪 Loading authentication cookies...')
    try {
      await fs.access(COOKIES_FILE)
    } catch {
      throw new Error(`❌ Cookies file "${COOKIES_FILE}" not found`)
    }

    const cookies = JSON.parse(await fs.readFile(COOKIES_FILE, 'utf8'))
    if (!cookies.length) throw new Error('❌ No cookies found in file')

    console.log(`✅ Loaded ${cookies.length} cookies`)
    await this.page.goto(START_URL, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await this.page.setCookie(...cookies)
    console.log('✅ Cookies applied to session')
    await this.humanDelay(500, 1000)
  }

  async scrollToBottom() {
    console.log('⬇️ Scrolling to bottom...')
    await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await this.humanDelay(1000, 2000)
  }

  async waitForNetworkIdle(timeout = 10000) {
    console.log('⏳ Waiting for network to idle...')
    let req = 0, res = 0
    const incReq = () => req++
    const incRes = () => res++
    this.page.on('request', incReq)
    this.page.on('response', incRes)

    const start = Date.now()
    while (Date.now() - start < timeout) {
      await this.delay(500)
      if (req === res && req > 0) break
    }

    this.page.off('request', incReq)
    this.page.off('response', incRes)
    console.log('✅ Network idle')
  }

  async checkAndClickSeeMore() {
    console.log('🔍 Checking for "See More Results"...')
    try {
      // Multiple selectors to look for "See More" or "Load More" buttons
      const buttonSelectors = [
        'button[type="button"]',
        '[data-cmp="loadMore"]',
        '[aria-label*="more"]',
        '.load-more',
        '.see-more'
      ]
      
      for (const selector of buttonSelectors) {
        try {
          const buttons = await this.page.$$(selector)
          for (const btn of buttons) {
            const txt = await this.page.evaluate(el => el.textContent.trim().toLowerCase(), btn)
            if (txt.includes('see more') || txt.includes('load more') || txt.includes('show more')) {
              console.log(`📌 Found and clicking "${txt}" button...`)
              await btn.click()
              await this.waitForNetworkIdle()
              await this.humanDelay(2000, 4000)
              return true
            }
          }
        } catch (e) {
          continue
        }
      }
      
      console.log('ℹ️ No "See More Results" button found')
      return false
    } catch (error) {
      console.log(`⚠️ Error checking for See More button: ${error.message}`)
      return false
    }
  }

  async navigateToPrivateSellerListings() {
    console.log(`🌐 Navigating to private seller listings specifically...`)
    
    try {
      // Use the working URL you found manually
      console.log('🏠 Using manually verified working URL...')
      const workingPrivateSellerUrl = `https://www.autotrader.com/cars-for-sale/tampa-fl?firstRecord=0&numRecords=25&ownerTypes=pvt_owner&searchRadius=25&sortBy=relevance&zip=${TARGET_ZIP}`
      
      await this.page.goto(workingPrivateSellerUrl, { 
        waitUntil: 'domcontentloaded', 
        timeout: 60000 
      })
      
      await this.humanDelay(5000, 8000)
      
      // Check if we're blocked or need different approach
      const pageTitle = await this.page.title()
      const currentUrl = this.page.url()
      
      console.log(`📍 Current URL: ${currentUrl}`)
      console.log(`📍 Page title: "${pageTitle}"`)
      
      if (pageTitle.includes('page unavailable') || 
          pageTitle.includes('Access Denied') ||
          currentUrl.includes('block')) {
        console.log('⚠️ Working URL also failed, trying step-by-step navigation...')
        await this.buildPrivateSellerSearchManually()
      } else {
        console.log('✅ Successfully navigated to private seller listings using working URL')
      }
      
    } catch (error) {
      console.log(`⚠️ Navigation error: ${error.message}`)
      console.log('🔧 Trying step-by-step approach...')
      await this.buildPrivateSellerSearchManually()
    }
  }

  async buildPrivateSellerSearchManually() {
    console.log('🔧 Building search step-by-step to avoid blocks...')
    
    try {
      // Step 1: Start from AutoTrader homepage
      console.log('🏠 Starting from AutoTrader homepage...')
      await this.page.goto('https://www.autotrader.com', { 
        waitUntil: 'domcontentloaded', 
        timeout: 60000 
      })
      
      await this.humanDelay(3000, 5000)
      
      // Check if homepage loads
      let pageTitle = await this.page.title()
      console.log(`📍 Homepage title: "${pageTitle}"`)
      
      if (pageTitle.includes('page unavailable')) {
        console.log('❌ Even homepage is unavailable - IP may be blocked')
        throw new Error('AutoTrader homepage is blocked')
      }
      
      // Step 2: Navigate to the working search results using a gradual approach
      console.log('🔧 Gradually building the search URL...')
      
      // Start with basic Tampa search
      const basicTampaUrl = `https://www.autotrader.com/cars-for-sale/tampa-fl`
      await this.page.goto(basicTampaUrl, { 
        waitUntil: 'domcontentloaded', 
        timeout: 60000 
      })
      
      await this.humanDelay(3000, 5000)
      
      pageTitle = await this.page.title()
      console.log(`📍 Basic Tampa search title: "${pageTitle}"`)
      
      if (!pageTitle.includes('page unavailable')) {
        console.log('✅ Basic Tampa search works, adding filters...')
        
        // Add ZIP parameter
        const zipUrl = `${basicTampaUrl}?zip=${TARGET_ZIP}`
        await this.page.goto(zipUrl, { 
          waitUntil: 'domcontentloaded', 
          timeout: 60000 
        })
        
        await this.humanDelay(2000, 3000)
        
        // Finally add private owner filter
        const finalUrl = `${zipUrl}&ownerTypes=pvt_owner&searchRadius=25&sortBy=relevance&numRecords=25`
        await this.page.goto(finalUrl, { 
          waitUntil: 'domcontentloaded', 
          timeout: 60000 
        })
        
        await this.humanDelay(3000, 5000)
        
        const finalTitle = await this.page.title()
        console.log(`📍 Final URL title: "${finalTitle}"`)
        
        if (!finalTitle.includes('page unavailable')) {
          console.log('✅ Successfully navigated using gradual approach')
          return
        }
      }
      
      // If all fails, try the simplest possible approach
      console.log('🔧 Trying simplest possible search...')
      await this.navigateToSimplestSearch()
      
    } catch (error) {
      console.log(`⚠️ Step-by-step navigation failed: ${error.message}`)
      await this.navigateToSimplestSearch()
    }
  }

  async navigateToSimplestSearch() {
    console.log('🔧 Trying simplest possible search approach...')
    
    try {
      // Try the most basic search URL possible
      const simplestUrl = `https://www.autotrader.com/cars-for-sale/used-cars/tampa-fl`
      
      await this.page.goto(simplestUrl, { 
        waitUntil: 'domcontentloaded', 
        timeout: 60000 
      })
      
      await this.humanDelay(3000, 5000)
      
      const pageTitle = await this.page.title()
      const currentUrl = this.page.url()
      
      console.log(`📍 Simplest search - URL: ${currentUrl}`)
      console.log(`📍 Simplest search - Title: "${pageTitle}"`)
      
      if (!pageTitle.includes('page unavailable')) {
        console.log('✅ Simplest search works - will filter privately during extraction')
        console.log('ℹ️ Note: Results may include dealer listings that will be filtered out')
      } else {
        console.log('❌ All search approaches failed')
        throw new Error('Unable to access any AutoTrader search results - IP may be blocked')
      }
      
    } catch (error) {
      console.log(`❌ Simplest search failed: ${error.message}`)
      console.log('💡 Suggestions:')
      console.log('   1. Try using a VPN to change your IP address')
      console.log('   2. Wait a few hours and try again')
      console.log('   3. Check if AutoTrader is blocking your region')
      throw error
    }
  }

  async extractDetailedListings() {
    console.log('📝 Extracting detailed vehicle listings...')
    
    try {
      // Take a screenshot for debugging
      await this.page.screenshot({
        path: 'current_extraction.png',
        fullPage: false
      })
      console.log('📸 Screenshot saved as current_extraction.png')
      
      // Check current page status
      const pageTitle = await this.page.title()
      const currentUrl = this.page.url()
      
      console.log(`📍 Extraction page - Title: "${pageTitle}"`)
      console.log(`📍 Extraction page - URL: ${currentUrl}`)
      
      if (pageTitle.includes('page unavailable')) {
        console.log('❌ Page is unavailable for extraction')
        return 0
      }
      
      // Use the working selector from your output
      const workingSelectors = [
        '.inventory-listing',
        '[data-cmp="inventoryListing"]',
        '.listing-card',
        '.vehicle-card',
        '.srp-listing',
        '[data-testid="listing-card"]'
      ]
      
      let foundSelector = null
      
      for (const selector of workingSelectors) {
        const elements = await this.page.$$(selector)
        if (elements.length > 0) {
          foundSelector = selector
          console.log(`✅ Found ${elements.length} listings with selector: ${selector}`)
          break
        }
      }
      
      if (!foundSelector) {
        console.log('❌ No listings found with any selector')
        
        // Debug: Check what's actually on the page
        const pageText = await this.page.evaluate(() => {
          return document.body.innerText.substring(0, 1000)
        })
        console.log('📝 Page content preview:')
        console.log(pageText.substring(0, 500) + '...')
        
        // Try to find any clickable car-related links
        const carLinks = await this.page.$$eval('a[href*="vehicledetails"], a[href*="cars"]', 
          links => links.length
        ).catch(() => 0)
        
        console.log(`🔍 Found ${carLinks} car-related links on page`)
        
        return 0
      }
      
      // Extract listings with enhanced dealer filtering
      const newListings = await this.page.evaluate((selector) => {
        const cards = Array.from(document.querySelectorAll(selector))
        console.log(`Processing ${cards.length} listing cards`)
        
        return cards.map((card, idx) => {
          const text = sel => {
            const el = card.querySelector(sel)
            return el ? el.textContent.trim() : ''
          }
          const attr = (sel, a) => {
            const el = card.querySelector(sel)
            return el ? el.getAttribute(a) || '' : ''
          }
          const href = sel => {
            const el = card.querySelector(sel)
            return el ? el.href || '' : ''
          }
          
          // Extract vehicle information using multiple selectors
          const titleText = text('[data-cmp="subheading"]') || 
                           text('h3') || 
                           text('h2') || 
                           text('.title') ||
                           text('[data-testid="listing-title"]') ||
                           text('[data-cmp="vehicleTitle"]')
          
          const priceText = text('[data-cmp="pricing"]') || 
                           text('.price') || 
                           text('[class*="price"]') ||
                           text('[data-testid="price"]') ||
                           text('[data-cmp="listing-price"]')
          
          const mileageText = text('[data-cmp="mileage"]') || 
                             text('.mileage') || 
                             text('[class*="mileage"]')
          
          const locationText = text('[data-cmp="miles-from-user"]') || 
                              text('.location') || 
                              text('[class*="location"]') ||
                              text('[data-cmp="dealer-location"]')
          
          // Get the main link
          const listingUrl = href('a') || href('[href*="vehicledetails"]')
          
          // Parse vehicle details from title
          const titleParts = titleText.split(' ')
          const year = titleParts[0] || 'N/A'
          const make = titleParts[1] || 'N/A'
          const model = titleParts.slice(2).join(' ') || 'N/A'
          
          const rawPrice = priceText.replace(/[^\d]/g, '') || '0'
          const id = `${year}-${make}-${model}-${rawPrice}`.replace(/\s+/g, '-').toLowerCase()
          
          // Enhanced dealer detection - check for multiple indicators
          const cardText = card.textContent.toLowerCase()
          const isDealerListing = cardText.includes('dealer') || 
                                 cardText.includes('dealership') ||
                                 cardText.includes('certified') ||
                                 cardText.includes('ford') || // dealer name from your screenshot
                                 cardText.includes('rivertown') || // specific dealer name
                                 cardText.includes('warranty') ||
                                 cardText.includes('financing') ||
                                 cardText.includes('auto group') ||
                                 cardText.includes('motors') ||
                                 card.querySelector('[data-cmp="dealer"]') ||
                                 card.querySelector('.dealer') ||
                                 card.querySelector('[class*="dealer"]') ||
                                 // Check if location contains dealer indicators
                                 locationText.toLowerCase().includes('dealer') ||
                                 locationText.toLowerCase().includes('ford') ||
                                 locationText.toLowerCase().includes('auto') ||
                                 locationText.toLowerCase().includes('motors')
          
          return {
            id,
            year,
            make,
            model,
            title: titleText || 'N/A',
            price: rawPrice ? `$${parseInt(rawPrice).toLocaleString()}` : 'N/A',
            rawPrice: parseInt(rawPrice) || 0,
            mileage: mileageText || 'N/A',
            location: locationText || 'N/A',
            listing_url: listingUrl,
            image_url: attr('img', 'src'),
            is_private_seller: !isDealerListing,
            scraped_at: new Date().toISOString(),
            index: idx,
            raw_card_text: cardText.substring(0, 200),
            dealer_indicators: {
              has_dealer_text: cardText.includes('dealer'),
              has_certified: cardText.includes('certified'),
              has_warranty: cardText.includes('warranty'),
              has_financing: cardText.includes('financing'),
              location_has_dealer: locationText.toLowerCase().includes('dealer')
            }
          }
        })
      }, foundSelector)

      console.log(`📊 Extracted ${newListings.length} total listings`)
      
      // Filter for private sellers with detailed logging
      const privateSellerListings = newListings.filter(listing => {
        if (listing.is_private_seller) {
          return true
        } else {
          console.log(`🏢 Filtered out dealer listing: ${listing.title}`)
          return false
        }
      })
      
      console.log(`📊 Found ${privateSellerListings.length} private seller listings after filtering`)
      
      // Log some examples for verification
      if (privateSellerListings.length > 0) {
        console.log('📋 Sample private seller listings:')
        privateSellerListings.slice(0, 3).forEach((listing, i) => {
          console.log(`  ${i + 1}. ${listing.title} - ${listing.price} - ${listing.location}`)
        })
      } else {
        console.log('⚠️ No private seller listings found in current results')
        if (newListings.length > 0) {
          console.log('ℹ️ All listings appear to be from dealers')
          console.log('💡 Consider trying a different search location or expanding search radius')
        }
      }
      
      const unique = privateSellerListings.filter(l => {
        if (this.seenListingIds.has(l.id)) return false
        this.seenListingIds.add(l.id)
        return true
      })
      
      this.collectedListings.push(...unique)
      console.log(`📊 ${unique.length} new private seller listings, ${this.collectedListings.length} total`)
      return unique.length
      
    } catch (error) {
      console.error(`❌ Error extracting listings: ${error.message}`)
      return 0
    }
  }

  async engageWithSeller(listing) {
    console.log(`💬 Engaging with seller for: ${listing.title}`)
    
    try {
      // Navigate to listing page
      if (!listing.listing_url) {
        console.log('❌ No listing URL available')
        return { success: false, reason: 'No listing URL' }
      }

      await this.page.goto(listing.listing_url, { waitUntil: 'networkidle2', timeout: 60000 })
      await this.humanDelay(2000, 4000)
      
      // Look for contact/message button
      const contactSelectors = [
        '[data-cmp="emailDealer"]',
        '[data-cmp="contactDealer"]', 
        'button[aria-label*="Email"]',
        'button[aria-label*="Contact"]',
        '.email-dealer',
        '.contact-seller',
        'a[href*="email"]'
      ]
      
      let contactButton = null
      for (const selector of contactSelectors) {
        contactButton = await this.page.$(selector)
        if (contactButton) {
          console.log(`✅ Found contact button: ${selector}`)
          break
        }
      }
      
      if (!contactButton) {
        console.log('❌ No contact button found for this listing')
        return { success: false, reason: 'No contact method found' }
      }
      
      // Select random question template and personalize it
      const randomQuestion = this.questionTemplates[Math.floor(Math.random() * this.questionTemplates.length)]
      const personalizedMessage = randomQuestion
        .replace('{year}', listing.year)
        .replace('{make}', listing.make)
        .replace('{model}', listing.model)
      
      // Don't actually send in demo mode - just log
      console.log(`📨 Would send message: "${personalizedMessage}"`)
      
      const engagement = {
        listing_id: listing.id,
        listing_title: listing.title,
        message_sent: personalizedMessage,
        timestamp: new Date().toISOString(),
        success: true
      }
      
      this.engagementLog.push(engagement)
      return { success: true, message: personalizedMessage }
      
    } catch (error) {
      console.error(`❌ Error engaging with seller: ${error.message}`)
      return { success: false, reason: error.message }
    }
  }

  async scrapeWithInfiniteScroll() {
    await this.init()
    await this.loadCookies()
    await this.navigateToPrivateSellerListings()

    let scrollAttempts = 0
    const maxScrolls = 10
    
    while (this.collectedListings.length < this.maxListings && scrollAttempts < maxScrolls) {
      const newCount = await this.extractDetailedListings()
      
      if (newCount === 0) {
        console.log('ℹ️ No new listings found, checking for more content...')
        
        // Try clicking "See More" button
        const hasMore = await this.checkAndClickSeeMore()
        if (!hasMore) {
          await this.scrollToBottom()
          await this.waitForNetworkIdle()
          scrollAttempts++
          
          // Check again after scroll
          const afterScrollCount = await this.extractDetailedListings()
          if (afterScrollCount === 0) {
            console.log('✅ No more listings to load')
            break
          }
        }
      } else {
        scrollAttempts = 0 // Reset if we found new listings
      }
      
      await this.humanDelay(2000, 4000)
    }
    
    console.log(`🎉 Scraping complete! Found ${this.collectedListings.length} private seller listings`)
    
    // Engage with a sample of sellers (max 5 for demo)
    const engagementSample = this.collectedListings.slice(0, Math.min(5, this.collectedListings.length))
    console.log(`💬 Starting engagement with ${engagementSample.length} sellers...`)
    
    for (const listing of engagementSample) {
      const result = await this.engageWithSeller(listing)
      console.log(`${result.success ? '✅' : '❌'} Engagement result for ${listing.title}: ${result.success ? 'Success' : result.reason}`)
      await this.humanDelay(3000, 6000) // Longer delay between engagements
    }
    
    return {
      listings: this.collectedListings,
      engagements: this.engagementLog,
      summary: {
        total_listings: this.collectedListings.length,
        total_engagements: this.engagementLog.length,
        successful_engagements: this.engagementLog.filter(e => e.success).length
      }
    }
  }

  async saveResults() {
    // Save listings
    await fs.writeFile(OUTPUT_FILE, JSON.stringify({ 
      listings: this.collectedListings,
      summary: {
        total_count: this.collectedListings.length,
        scraped_at: new Date().toISOString(),
        target_zip: TARGET_ZIP
      }
    }, null, 2))
    console.log(`💾 Listings saved to ${OUTPUT_FILE}`)
    
    // Save engagement log
    if (this.engagementLog.length > 0) {
      await fs.writeFile(ENGAGEMENT_LOG, JSON.stringify({
        engagements: this.engagementLog,
        summary: {
          total_attempts: this.engagementLog.length,
          successful: this.engagementLog.filter(e => e.success).length,
          timestamp: new Date().toISOString()
        }
      }, null, 2))
      console.log(`📨 Engagement log saved to ${ENGAGEMENT_LOG}`)
    }
  }
}

;(async () => {
  try {
    const max = parseInt(process.argv[2], 10) || 50
    console.log(`🚀 Starting AutoTrader Private Seller Scraper (max: ${max} listings)`)
    
    const scraper = new AutoTraderScraper(max)
    const results = await scraper.scrapeWithInfiniteScroll()
    
    await scraper.saveResults()
    
    console.log('\n📊 FINAL SUMMARY:')
    console.log(`📋 Total listings scraped: ${results.summary.total_listings}`)
    console.log(`💬 Total engagement attempts: ${results.summary.total_engagements}`)
    console.log(`✅ Successful engagements: ${results.summary.successful_engagements}`)
    
    await scraper.close()
    process.exit(0)
  } catch (err) {
    console.error('❌ Fatal error:', err.message)
    if (err.message.includes('VPN')) {
      console.log('🔧 Suggestion: Try using a VPN service or different IP address')
    }
    process.exit(1)
  }
})()
