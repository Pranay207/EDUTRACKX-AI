# Razorpay Integration Setup

EduTrackX supports Razorpay fee checkout from the `Fees` page.

The repo includes both:

- local Express routes in `server/aiServer.js`
- Vercel serverless routes in `api/payments/razorpay/*`

## Required Environment Variables

Add these to your local `.env` and to your production host environment:

```env
RAZORPAY_KEY_ID=rzp_test_or_live_key_id
RAZORPAY_KEY_SECRET=your_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
RAZORPAY_COMPANY_NAME=EduTrackX
```

Use test keys while developing. Use live keys only after Razorpay account activation.

## Razorpay Dashboard Setup

1. Open Razorpay Dashboard.
2. Generate API keys from `Account & Settings -> API Keys`.
3. Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to your server environment.
4. Create a webhook in Razorpay Dashboard.
5. Use this endpoint:

```text
https://YOUR_DOMAIN.com/api/payments/razorpay/webhook
```

6. Subscribe to these events:

```text
payment.captured
payment.failed
order.paid
```

7. Copy the webhook secret into `RAZORPAY_WEBHOOK_SECRET`.
8. Restart or redeploy the server.

## Local Development

For local development, run:

```powershell
npm run dev
```

The frontend calls:

```text
/api/payments/razorpay/config
/api/payments/razorpay/order
/api/payments/razorpay/verify
```

Vite proxies those calls to the local server on port `8787`.

## Vercel Deployment

Add the same Razorpay environment variables in:

```text
Vercel Project Settings -> Environment Variables
```

Then redeploy. The deployed frontend will call the serverless API routes:

```text
/api/payments/razorpay/config
/api/payments/razorpay/order
/api/payments/razorpay/verify
/api/payments/razorpay/webhook
```

Use your Vercel production domain for the webhook URL:

```text
https://YOUR_VERCEL_DOMAIN.vercel.app/api/payments/razorpay/webhook
```

## Production Notes

- Never expose `RAZORPAY_KEY_SECRET` or `RAZORPAY_WEBHOOK_SECRET` in frontend `VITE_*` variables.
- The server creates Razorpay Orders so the amount cannot be changed in the browser.
- The server verifies the Checkout signature and fetches the Razorpay payment before recording it.
- The webhook endpoint verifies the `x-razorpay-signature` header using the raw request body.
- In the current app, fee records are still stored in the app data layer. For full production reconciliation, persist webhook events and invoices in Supabase/Postgres.
