const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');

const COOKIES_FILE = 'autotrader_cookies.json';
const EMAIL = 'salatmahenoor7.8.6@gmail.com';
const PASSWORD = 'm@hiAuto1112';

class AutoTraderAuth {
    constructor() {
        this.browser = null;
        this.page = null;
    }

    // Helper method for delays (replaces waitForTimeout which was removed in v24)
    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async init(headless = false) {
        console.log('🚀 Initializing Puppeteer v24 for authentication...');

        // Puppeteer 24.x.x launch configuration
        this.browser = await puppeteer.launch({
            headless: headless ? 'new' : false, // Use 'new' for new headless mode in v24
            defaultViewport: { width: 1280, height: 800 },
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-blink-features=AutomationControlled',
                '--disable-features=VizDisplayCompositor'
            ],
            ignoreDefaultArgs: ['--enable-automation'],
            protocolTimeout: 60000 // Increased timeout for v24
        });

        this.page = await this.browser.newPage();

        // Enhanced stealth settings for v24
        await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        await this.page.setViewport({ width: 1280, height: 800 });

        // Remove automation indicators
        await this.page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'webdriver', {
                get: () => undefined,
            });
        });

        console.log('✅ Browser initialized successfully');
    }

    async close() {
        if (this.browser) {
            await this.browser.close();
        }
    }

    // Helper method for filling inputs with better compatibility
    async fillInput(selector, value, type = 'text') {
        console.log(`📝 Filling ${type} field: ${selector}`);

        await this.page.waitForSelector(selector, {
            timeout: 10000,
            visible: true
        });

        // Method 1: Try standard approach first
        try {
            await this.page.focus(selector);
            await this.delay(200);

            // Clear existing content multiple ways
            await this.page.click(selector, { clickCount: 3 });
            await this.page.keyboard.press('Control+KeyA');
            await this.page.keyboard.press('Backspace');
            await this.delay(100);

            // Type with slower delay for better compatibility
            await this.page.type(selector, value, { delay: 150 });

            // Verify input was filled
            const inputValue = await this.page.$eval(selector, el => el.value);
            if (inputValue === value) {
                console.log(`✅ Successfully filled ${type} field with standard method`);
                return;
            } else {
                console.log(`⚠️ Standard method failed. Expected: "${value}", Got: "${inputValue}"`);
                throw new Error('Value mismatch');
            }
        } catch (error) {
            console.log(`⚠️ Standard typing failed, trying direct value setting...`);
        }

        // Method 2: Direct value setting using page.evaluate
        try {
            await this.page.evaluate((sel, val) => {
                const element = document.querySelector(sel);
                if (element) {
                    // Clear and set value directly
                    element.value = '';
                    element.value = val;

                    // Trigger input events that frameworks expect
                    element.dispatchEvent(new Event('input', { bubbles: true }));
                    element.dispatchEvent(new Event('change', { bubbles: true }));
                    element.dispatchEvent(new Event('blur', { bubbles: true }));
                }
            }, selector, value);

            await this.delay(500);

            // Verify the direct method worked
            const inputValue = await this.page.$eval(selector, el => el.value);
            if (inputValue === value) {
                console.log(`✅ Successfully filled ${type} field with direct method`);
                return;
            } else {
                console.log(`⚠️ Direct method failed. Expected: "${value}", Got: "${inputValue}"`);
                throw new Error('Direct value setting failed');
            }
        } catch (error) {
            console.log(`⚠️ Direct value setting failed, trying character-by-character...`);
        }

        // Method 3: Character-by-character typing
        try {
            await this.page.focus(selector);
            await this.delay(200);

            // Clear field
            await this.page.evaluate((sel) => {
                const element = document.querySelector(sel);
                if (element) {
                    element.value = '';
                    element.focus();
                }
            }, selector);

            // Type character by character with longer delays
            for (const char of value) {
                await this.page.keyboard.type(char);
                await this.delay(100);
            }

            // Final verification
            const inputValue = await this.page.$eval(selector, el => el.value);
            if (inputValue === value) {
                console.log(`✅ Successfully filled ${type} field with character-by-character method`);
                return;
            } else {
                console.log(`❌ All methods failed. Expected: "${value}", Got: "${inputValue}"`);
                throw new Error(`Could not fill ${type} field with any method`);
            }
        } catch (error) {
            console.error(`❌ Failed to fill ${type} field with all methods:`, error.message);
            throw new Error(`Failed to fill ${type} field: ${selector}`);
        }
    }

    // Method to check if login was successful
    async checkLoginSuccess() {
        try {
            console.log('🔍 Verifying login success...');

            // Look for elements that indicate successful login
            const successIndicators = [
                '[aria-label="Account menu"]',
                '.user-menu',
                '[data-cmp="userMenu"]',
                '.signed-in',
                'button[aria-label="My Account"]',
                '[data-cmp="signedInUser"]'
            ];

            for (const selector of successIndicators) {
                try {
                    await this.page.waitForSelector(selector, { timeout: 3000 });
                    console.log(`✅ Login success confirmed with selector: ${selector}`);
                    return true;
                } catch (e) {
                    continue;
                }
            }

            // Alternative: check if we're no longer on sign-in page
            const currentUrl = this.page.url();
            if (!currentUrl.includes('sign-in') && !currentUrl.includes('login')) {
                console.log('✅ Login success inferred from URL change');
                return true;
            }

            console.log('❌ Could not verify login success');
            return false;
        } catch (error) {
            console.error('❌ Error checking login success:', error.message);
            return false;
        }
    }

    // AUTHENTICATION FUNCTION - Login and save cookies
    async authenticate() {
        try {
            console.log('🔐 Starting authentication process...');
            console.log(`📧 Email: ${EMAIL}`);
            console.log('🎯 Going directly to sign-in page...');

            // Navigate directly to the sign-in page
            console.log('🌐 Navigating directly to sign-in page...');
            await this.page.goto('https://www.autotrader.com/account/sign-in', {
                waitUntil: 'domcontentloaded',
                timeout: 60000
            });

            console.log('✅ Successfully navigated to sign-in page');

            // Wait for page to be fully loaded
            await this.page.waitForLoadState?.('networkidle') || await this.delay(2000);

            // Wait for the sign-in form to appear with better error handling
            console.log('⏳ Waiting for email input field to appear...');
            await this.page.waitForSelector('input[type="email"], #username', {
                timeout: 20000,
                visible: true
            });
            console.log('✅ Email input field appeared');

            // Also wait for password field to ensure form is fully loaded
            console.log('⏳ Waiting for password input field to appear...');
            await this.page.waitForSelector('input[type="password"], #password', {
                timeout: 10000,
                visible: true
            });
            console.log('✅ Password input field appeared');
            console.log('✅ Sign-in form is fully loaded');

            // Fill in credentials
            await this.fillInput('#username', EMAIL, 'email');
            await this.fillInput('#password', PASSWORD, 'password');

            // Press Enter on the password field to submit the form
            console.log('⌨️ Focusing password field and pressing Enter to submit...');
            await this.page.focus('#password');
            await this.delay(500);
            await this.page.keyboard.press('Enter');

            console.log('⏳ Waiting for page redirect after login...');

            // Wait for navigation to complete with longer timeout
            try {
                await this.page.waitForNavigation({
                    waitUntil: 'domcontentloaded',
                    timeout: 30000
                });
                console.log('✅ Navigation completed after login');
            } catch (navError) {
                console.log('⚠️ Navigation timeout, checking current URL anyway...');
            }

            // Additional wait for page to stabilize
            await this.delay(3000);

            // Check if we're on the dashboard page
            const currentUrl = this.page.url();
            console.log(`📍 Current URL after login: ${currentUrl}`);

            if (currentUrl === 'https://www.autotrader.com/account/dashboard') {
                console.log('🎉 Successfully redirected to dashboard!');

                // Save cookies since we're authenticated
                console.log('💾 Saving authentication cookies...');
                const cookies = await this.page.cookies();
                await fs.writeFile(COOKIES_FILE, JSON.stringify(cookies, null, 2));

                console.log('🎉 Authentication completed successfully!');
                console.log(`📁 Cookies saved to: ${COOKIES_FILE}`);
                console.log(`🍪 Total cookies saved: ${cookies.length}`);

                return true;
            } else {
                // Login failed or redirected elsewhere
                console.error('❌ Login failed - not redirected to dashboard');
                console.log(`❌ Expected: https://www.autotrader.com/account/dashboard`);
                console.log(`❌ Actual: ${currentUrl}`);

                // Take screenshot for debugging
                try {
                    await this.page.screenshot({
                        path: 'login_failed.png',
                        fullPage: true,
                        type: 'png'
                    });
                    console.log('📸 Login failure screenshot saved as: login_failed.png');

                    // Also save page content for debugging
                    const content = await this.page.content();
                    await fs.writeFile('login_failed.html', content);
                    console.log('📄 Page content saved as: login_failed.html');
                } catch (debugError) {
                    console.error('⚠️ Could not save debugging files:', debugError.message);
                }

                return false;
            }

        } catch (error) {
            console.error('❌ Authentication failed:', error.message);

            // Enhanced debugging for v24
            try {
                await this.page.screenshot({
                    path: 'auth_error.png',
                    fullPage: true,
                    type: 'png'
                });
                console.log('📸 Error screenshot saved as: auth_error.png');

                // Also save page content for debugging
                const content = await this.page.content();
                await fs.writeFile('auth_error.html', content);
                console.log('📄 Page content saved as: auth_error.html');
            } catch (debugError) {
                console.error('⚠️ Could not save debugging files:', debugError.message);
            }

            return false;
        }
    }

    // Utility method to verify existing cookies are still valid
    async verifyCookies() {
        try {
            console.log('🔍 Verifying existing cookies...');

            // Check if cookies file exists
            try {
                await fs.access(COOKIES_FILE);
            } catch (error) {
                console.log('❌ No cookies file found');
                return false;
            }

            // Load cookies from file
            const cookiesString = await fs.readFile(COOKIES_FILE, 'utf8');
            const cookies = JSON.parse(cookiesString);

            if (!cookies || cookies.length === 0) {
                console.log('❌ No cookies found in file');
                return false;
            }

            console.log(`🍪 Found ${cookies.length} cookies in file`);

            // Navigate to AutoTrader and apply cookies
            await this.page.goto('https://www.autotrader.com', {
                waitUntil: 'domcontentloaded',
                timeout: 60000
            });

            await this.page.setCookie(...cookies);
            await this.page.reload({ waitUntil: 'domcontentloaded' });
            await this.delay(3000);

            // Check if we're authenticated by navigating to dashboard
            try {
                await this.page.goto('https://www.autotrader.com/account/dashboard', {
                    waitUntil: 'domcontentloaded',
                    timeout: 15000
                });

                const finalUrl = this.page.url();
                if (finalUrl === 'https://www.autotrader.com/account/dashboard') {
                    console.log('✅ Existing cookies are valid - dashboard accessible');
                    return true;
                } else {
                    console.log(`❌ Redirected away from dashboard to: ${finalUrl}`);
                    return false;
                }
            } catch (error) {
                console.log('❌ Could not access dashboard with existing cookies');
                return false;
            }

        } catch (error) {
            console.error('❌ Error verifying cookies:', error.message);
            return false;
        }
    }
}

// Main authentication function
async function runAuthentication(headless = false, forceReauth = false) {
    const auth = new AutoTraderAuth();

    try {
        await auth.init(headless);

        // Check existing cookies first unless force re-auth is requested
        if (!forceReauth) {
            console.log('🔍 Checking existing authentication...');
            const cookiesValid = await auth.verifyCookies();

            if (cookiesValid) {
                console.log('🎉 Already authenticated! Use --force to re-authenticate.');
                return true;
            }
        }

        // Perform authentication
        const success = await auth.authenticate();

        if (success) {
            console.log('\n🎉 Authentication process completed successfully!');
            console.log('🔐 You can now use the scraper with authenticated session');
        } else {
            console.log('\n❌ Authentication process failed!');
            console.log('🔧 Check your credentials and try again');
            process.exit(1);
        }

        return success;
    } catch (error) {
        console.error('\n💥 Fatal error during authentication:', error.message);
        process.exit(1);
    } finally {
        await auth.close();
    }
}

// Export the class and main function
module.exports = {
    AutoTraderAuth,
    runAuthentication,
    COOKIES_FILE
};

// Command line usage
if (require.main === module) {
    const args = process.argv.slice(2);
    const headless = args.includes('--headless');
    const forceReauth = args.includes('--force');
    const showHelp = args.includes('--help') || args.includes('-h');

    if (showHelp) {
        console.log('🔐 AutoTrader Authentication Script');
        console.log('=====================================\n');
        console.log('Usage: node auth.js [options]\n');
        console.log('Options:');
        console.log('  --headless    Run in headless mode (no browser window)');
        console.log('  --force       Force re-authentication even if cookies exist');
        console.log('  --help, -h    Show this help message\n');
        console.log('Examples:');
        console.log('  node auth.js                # Interactive authentication');
        console.log('  node auth.js --headless     # Silent authentication');
        console.log('  node auth.js --force        # Force new authentication');
        process.exit(0);
    }

    console.log('🔐 AutoTrader Authentication Script');
    console.log('=====================================\n');
    console.log(`👁️ Headless mode: ${headless}`);
    console.log(`🔄 Force re-auth: ${forceReauth}`);
    console.log(`📧 Email: ${EMAIL}\n`);

    runAuthentication(headless, forceReauth);
}
