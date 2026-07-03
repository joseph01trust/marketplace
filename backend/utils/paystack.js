const https = require('https');

const SECRET = process.env.PAYSTACK_SECRET_KEY;

// Generic Paystack API call
function paystackRequest(method, path, body) {
    return new Promise((resolve, reject) => {
        const payload = body ? JSON.stringify(body) : null;
        const options = {
            hostname: 'api.paystack.co',
            port: 443,
            path,
            method,
            headers: {
                Authorization: 'Bearer ' + SECRET,
                'Content-Type': 'application/json',
                ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
            }
        };
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try { resolve(JSON.parse(data)); }
                catch (e) { reject(new Error('Invalid Paystack response')); }
            });
        });
        req.on('error', reject);
        if (payload) req.write(payload);
        req.end();
    });
}

// Verify a payment by reference
async function verifyPayment(reference) {
    const result = await paystackRequest('GET', '/transaction/verify/' + encodeURIComponent(reference));
    return result;
}

// Create a transfer recipient (needed once per seller)
async function createRecipient({ name, accountNumber, bankCode }) {
    const result = await paystackRequest('POST', '/transferrecipient', {
        type: 'nuban',
        name,
        account_number: accountNumber,
        bank_code: bankCode,
        currency: 'NGN'
    });
    return result;
}

// Initiate a transfer to a recipient
async function initiateTransfer({ amount, recipientCode, reference, reason }) {
    const result = await paystackRequest('POST', '/transfer', {
        source: 'balance',
        amount: Math.round(amount * 100), // convert to kobo
        recipient: recipientCode,
        reference,
        reason: reason || 'MarketLink seller payout'
    });
    return result;
}

// Get list of supported banks
async function getBanks() {
    const result = await paystackRequest('GET', '/bank?currency=NGN&perPage=100');
    return result;
}

// Resolve/verify a bank account number
async function resolveAccount(accountNumber, bankCode) {
    const result = await paystackRequest('GET',
        '/bank/resolve?account_number=' + accountNumber + '&bank_code=' + bankCode
    );
    return result;
}

module.exports = { verifyPayment, createRecipient, initiateTransfer, getBanks, resolveAccount };
