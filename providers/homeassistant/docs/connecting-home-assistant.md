---
title: Connecting Home Assistant
summary: Create an access token, choose an address, and know what this integration does not do.
---

# Connecting Home Assistant

## Create a token

1. In Home Assistant, add a separate user for this connection. A token carries its user's rights.
2. Sign in as that user, open the profile and choose **Security**.
3. Under **Long-lived access tokens**, create one and copy it. It is shown once.

Reading areas needs a user who may render templates. Without that right everything else works, and areas are left out.

## Choose an address

The address must be reachable from where this provider runs. A name like `homeassistant.local` only works on the same network. From elsewhere, use the instance's own HTTPS address, such as the one Home Assistant Cloud gives it. Avoid plain HTTP over the internet: the token travels with every request.

### Through a machine paired with Daslab

Home Assistant can stay on its own network. Pair a computer there with Daslab, then publish Home Assistant from it, letting through only what this integration reads:

```bash
daslab node publish ha 127.0.0.1:8123 --allow "GET /api/*" --allow "POST /api/template"
```

Use the host and port where that computer reaches Home Assistant. The address to enter is then `http://ha.<machine>.daslab`. A camera link made this way does not open in a browser, because the address exists only inside your workspace.

## What it reads

- Current states, with unit, area and last report
- History, summarized over every change in the period
- The logbook
- A short-lived link to a camera's current still

Home Assistant keeps detailed history for 10 days by default. Change `purge_keep_days` in its recorder settings to keep more.

## What it does not do

It cannot switch a device. It is also not a safety system: keep alarms, interlocks and cut-offs in equipment made for them, on site, working without a network.
