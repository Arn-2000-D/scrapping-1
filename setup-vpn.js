const { spawn, exec } = require('child_process')
const fs = require('fs').promises
const path = require('path')

class VPNSetupHelper {
    constructor() {
        this.vpnOptions = [
            {
                name: 'ProtonVPN',
                type: 'free',
                description: 'Best free VPN option',
                downloadUrl: 'https://protonvpn.com/download',
                steps: [
                    '1. Go to https://protonvpn.com/download',
                    '2. Click "Download for Windows"',
                    '3. Create free account (no payment required)',
                    '4. Install and connect to US server',
                    '5. Run: node run.js'
                ]
            },
            {
                name: 'Windscribe',
                type: 'free',
                description: '10GB free monthly',
                downloadUrl: 'https://windscribe.com/download',
                steps: [
                    '1. Go to https://windscribe.com/download',
                    '2. Download Windows client',
                    '3. Sign up for free account',
                    '4. Connect to US East server',
                    '5. Run: node run.js'
                ]
            },
            {
                name: 'Hide.me',
                type: 'free',
                description: '10GB free monthly, no registration required',
                downloadUrl: 'https://hide.me/en/download',
                steps: [
                    '1. Go to https://hide.me/en/download',
                    '2. Download Windows app',
                    '3. No signup required for free plan',
                    '4. Connect to US server',
                    '5. Run: node run.js'
                ]
            }
        ]
    }

    async displayVPNOptions() {
        console.log('🔒 VPN Setup Options for AutoTrader Access')
        console.log('=' .repeat(60))
        console.log('')
        console.log('🚫 Current Status: Your IP is blocked by AutoTrader')
        console.log('💡 Solution: Use a VPN to change your IP address')
        console.log('')
        
        this.vpnOptions.forEach((vpn, index) => {
            console.log(`${index + 1}. 🌐 ${vpn.name} (${vpn.type.toUpperCase()})`)
            console.log(`   📝 ${vpn.description}`)
            console.log(`   🔗 ${vpn.downloadUrl}`)
            console.log('')
            vpn.steps.forEach(step => {
                console.log(`   ${step}`)
            })
            console.log('')
        })
    }

    async checkVPNStatus() {
        console.log('🔍 Checking VPN Status...')
        console.log('=' .repeat(40))
        
        try {
            // Check current IP
            const puppeteer = require('puppeteer-extra')
            const StealthPlugin = require('puppeteer-extra-plugin-stealth')
            puppeteer.use(StealthPlugin())
            
            const browser = await puppeteer.launch({ headless: true })
            const page = await browser.newPage()
            
            // Get IP info
            await page.goto('https://httpbin.org/ip')
            const ipResponse = await page.evaluate(() => document.body.textContent)
            const ipData = JSON.parse(ipResponse)
            
            console.log(`📍 Current IP: ${ipData.origin}`)
            
            // Test AutoTrader access
            console.log('🧪 Testing AutoTrader access...')
            await page.goto('https://www.autotrader.com', { 
                waitUntil: 'domcontentloaded',
                timeout: 15000 
            })
            
            const title = await page.title()
            
            if (title.includes('page unavailable')) {
                console.log('❌ AutoTrader: Still blocked')
                console.log('🔧 VPN not working or not connected')
            } else {
                console.log('✅ AutoTrader: Accessible!')
                console.log('🎉 VPN is working correctly')
            }
            
            await browser.close()
            
        } catch (error) {
            console.log(`❌ Error checking VPN status: ${error.message}`)
        }
    }

    async openVPNDownload(vpnName) {
        const vpn = this.vpnOptions.find(v => 
            v.name.toLowerCase() === vpnName.toLowerCase()
        )
        
        if (!vpn) {
            console.log('❌ VPN not found')
            return
        }
        
        console.log(`🌐 Opening ${vpn.name} download page...`)
        
        // Open URL in default browser
        const { exec } = require('child_process')
        const command = process.platform === 'win32' ? 'start' : 
                       process.platform === 'darwin' ? 'open' : 'xdg-open'
        
        exec(`${command} ${vpn.downloadUrl}`, (error) => {
            if (error) {
                console.log(`⚠️ Could not open browser. Please manually visit: ${vpn.downloadUrl}`)
            } else {
                console.log(`✅ Opened ${vpn.name} download page in browser`)
            }
        })
        
        console.log('')
        console.log('📋 Setup Steps:')
        vpn.steps.forEach(step => console.log(`   ${step}`))
    }

    async createQuickStartGuide() {
        const guide = `
# AutoTrader VPN Quick Start Guide

## Problem
Your IP address (173.16.149.248) is blocked by AutoTrader.

## Solution
Use a VPN to change your IP address.

## Recommended: ProtonVPN (Free)

### Steps:
1. **Download ProtonVPN**
   - Go to: https://protonvpn.com/download
   - Click "Download for Windows"

2. **Create Account**
   - Sign up for free account (no payment required)
   - Verify email address

3. **Install & Connect**
   - Install the downloaded app
   - Log in with your account
   - Connect to any US server

4. **Test Connection**
   - Run: \`node setup-vpn.js --check\`
   - Should show "AutoTrader: Accessible!"

5. **Run Scraper**
   - Run: \`node run.js\`
   - Should work without IP blocks

## Alternative Options

### Windscribe (10GB Free Monthly)
- Download: https://windscribe.com/download
- Free 10GB per month
- Connect to US East server

### Hide.me (No Registration Required)
- Download: https://hide.me/en/download
- No signup needed for free plan
- Connect to US server

## After VPN Setup
Once connected to VPN, run:
\`\`\`
node setup-vpn.js --check    # Verify VPN working
node run.js                  # Run the scraper
\`\`\`

## Troubleshooting
- Make sure VPN is connected
- Try different US servers
- Clear browser cache: \`node run.js --clear-cache\`
`

        await fs.writeFile('VPN_SETUP_GUIDE.md', guide)
        console.log('📄 Created VPN_SETUP_GUIDE.md')
    }
}

async function main() {
    const args = process.argv.slice(2)
    const helper = new VPNSetupHelper()
    
    if (args.includes('--help') || args.includes('-h')) {
        console.log('🔒 VPN Setup Helper')
        console.log('===================')
        console.log('')
        console.log('Usage: node setup-vpn.js [options]')
        console.log('')
        console.log('Options:')
        console.log('  --check           Check current VPN status')
        console.log('  --proton          Open ProtonVPN download')
        console.log('  --windscribe      Open Windscribe download')
        console.log('  --hide            Open Hide.me download')
        console.log('  --guide           Create quick start guide')
        console.log('  --help, -h        Show this help')
        console.log('')
        return
    }
    
    if (args.includes('--check')) {
        await helper.checkVPNStatus()
        return
    }
    
    if (args.includes('--proton')) {
        await helper.openVPNDownload('ProtonVPN')
        return
    }
    
    if (args.includes('--windscribe')) {
        await helper.openVPNDownload('Windscribe')
        return
    }
    
    if (args.includes('--hide')) {
        await helper.openVPNDownload('Hide.me')
        return
    }
    
    if (args.includes('--guide')) {
        await helper.createQuickStartGuide()
        return
    }
    
    // Default: Show all options
    await helper.displayVPNOptions()
    await helper.createQuickStartGuide()
    
    console.log('🚀 Quick Actions:')
    console.log('  node setup-vpn.js --proton      # Download ProtonVPN (recommended)')
    console.log('  node setup-vpn.js --check       # Test VPN after setup')
    console.log('  node run.js                     # Run scraper after VPN')
}

main().catch(console.error)
