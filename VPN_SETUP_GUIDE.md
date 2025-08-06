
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
   - Run: `node setup-vpn.js --check`
   - Should show "AutoTrader: Accessible!"

5. **Run Scraper**
   - Run: `node run.js`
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
```
node setup-vpn.js --check    # Verify VPN working
node run.js                  # Run the scraper
```

## Troubleshooting
- Make sure VPN is connected
- Try different US servers
- Clear browser cache: `node run.js --clear-cache`
