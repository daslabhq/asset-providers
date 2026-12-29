# ThaiBulkSMS API Access & Thailand Carrier Rules

## 1. Create API Key & Secret

1. Sign in at [dashboard.thaibulksms.com](https://dashboard.thaibulksms.com/).
2. Open **Developer Settings** (`https://dashboard.thaibulksms.com/developer-settings/`).
3. Create an **API Key** and copy both the **API Key** and **API Secret**.
4. Add a ThaiBulkSMS account in Daslab with those credentials and an optional `default_sender`.

If you also use **OTP Ready-to-Use**, create an OTP app at `https://otp-manager.thaibulksms.com/login` and enter its `otp_key` and `otp_secret` on the same account.

## 2. Standard vs. Corporate Credits

- **Corporate SMS (recommended for transactional alerts & OTP):** higher routing priority, real-time **Delivery Report webhooks**, **OTP Ready-to-Use**, and **automatic credit refund** when a message is not delivered.
- **Standard SMS:** lower per-credit cost for basic bulk sends; does not emit carrier Delivery Report webhooks.

Pass `force: "corporate"` or `force: "standard"` on `thaibulksms_send_sms` to pick the pool explicitly.

## 3. Sender Name & Whitelist

- **Sender Name rules:** 4–10 English alphanumeric characters (`. - _` allowed, no spaces, no Thai, case-sensitive). Carrier approval typically takes 5–7 business days. Default senders (`DEMO`, `SMS.`, `WELCOME`) work immediately for testing.
- **SMS Whitelist:** ~70% of Thai mobile subscribers have dialed `*137` to block promotional SMS. Once your custom Sender Name is approved, request the free **SMS Whitelist** (1–3 business days) for transactional/OTP traffic so carriers deliver through `*137`.

## 4. Character Encoding & Cost

Use `thaibulksms_estimate_credits` before large sends:
- **GSM-7 (English):** 160 chars = 1 credit (153 chars/part when multi-part).
- **UCS-2 (Thai, mixed Thai/English, emojis, or smart quotes like `’`):** 70 chars = 1 credit (67 chars/part when multi-part).
