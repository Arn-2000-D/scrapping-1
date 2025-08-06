const { runAuthentication } = require('./auth.js');
const { spawn } = require('child_process');
const path = require('path');

async function runCompleteWorkflow() {
    console.log('🚀 Starting Complete AutoTrader Workflow');
    console.log('=========================================\n');
    
    try {
        // Step 1: Authentication
        console.log('📝 Step 1: Authentication');
        const authSuccess = await runAuthentication(false, false);
        
        if (!authSuccess) {
            console.error('❌ Authentication failed. Cannot proceed with scraping.');
            process.exit(1);
        }
        
        console.log('✅ Authentication completed successfully!\n');
        
        // Step 2: Scraping
        console.log('📝 Step 2: Starting scraper...');
        
        return new Promise((resolve, reject) => {
            const scraperProcess = spawn('node', ['scraper.js', '25'], {
                stdio: 'inherit',
                cwd: __dirname
            });
            
            scraperProcess.on('close', (code) => {
                if (code === 0) {
                    console.log('\n🎉 Complete workflow finished successfully!');
                    resolve();
                } else {
                    console.error(`\n❌ Scraper process exited with code ${code}`);
                    reject(new Error(`Scraper failed with code ${code}`));
                }
            });
            
            scraperProcess.on('error', (error) => {
                console.error('❌ Failed to start scraper:', error);
                reject(error);
            });
        });
        
    } catch (error) {
        console.error('❌ Workflow failed:', error.message);
        process.exit(1);
    }
}

async function runScraper() {
  try {
    // Quick IP check before running
    console.log('🔍 Pre-flight IP check...')
    const puppeteer = require('puppeteer-extra')
    const StealthPlugin = require('puppeteer-extra-plugin-stealth')
    puppeteer.use(StealthPlugin())
    
    const testBrowser = await puppeteer.launch({ headless: true })
    const testPage = await testBrowser.newPage()
    
    try {
      await testPage.goto('https://www.autotrader.com', { 
        waitUntil: 'domcontentloaded',
        timeout: 10000 
      })
      
      const title = await testPage.title()
      
      if (title.includes('page unavailable')) {
        console.log('🚫 IP STILL BLOCKED!')
        console.log('=' .repeat(50))
        console.log('❌ AutoTrader is still blocking your IP')
        console.log('🔧 Solutions:')
        console.log('   1. Set up VPN: node setup-vpn.js --proton')
        console.log('   2. Check VPN status: node setup-vpn.js --check')
        console.log('   3. Read guide: VPN_SETUP_GUIDE.md')
        console.log('=' .repeat(50))
        await testBrowser.close()
        process.exit(1)
      } else {
        console.log('✅ IP check passed - AutoTrader accessible')
      }
    } catch (error) {
      console.log('⚠️ Could not perform IP check, proceeding anyway...')
    } finally {
      await testBrowser.close()
    }

    // Continue with existing scraper logic
    console.log('📝 Step 2: Starting scraper...')
    const scraperPath = path.join(__dirname, 'scraper.js')
    const maxListings = getMaxListings()
    
    const scraperProcess = spawn('node', [scraperPath, maxListings], {
      stdio: ['inherit', 'inherit', 'inherit'],
      cwd: __dirname
    })
    
    scraperProcess.on('close', (code) => {
      if (code === 0) {
        console.log('🎉 Scraping completed successfully!')
      } else {
        console.error(`❌ Scraper exited with code ${code}`)
      }
    })
    
    scraperProcess.on('error', (error) => {
      console.error('❌ Error starting scraper:', error)
    })
  } catch (error) {
    console.error('❌ Error in scraper execution:', error)
  }
}

// Command line usage
if (require.main === module) {
    const args = process.argv.slice(2);
    const showHelp = args.includes('--help') || args.includes('-h');
    
    if (showHelp) {
        console.log('🤖 AutoTrader Complete Workflow');
        console.log('================================\n');
        console.log('This script runs the complete workflow:');
        console.log('1. Authentication with AutoTrader');
        console.log('2. Scraping private seller listings');
        console.log('3. Engaging with sellers\n');
        console.log('Usage: node run.js\n');
        console.log('Make sure to set EMAIL and PASSWORD in auth.js first!');
        process.exit(0);
    }
    
    runCompleteWorkflow().catch(error => {
        console.error('❌ Workflow failed:', error.message);
        process.exit(1);
    });
}

module.exports = { runCompleteWorkflow };
