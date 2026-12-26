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

## What it reads

- Current states, with unit, area and last report
- History, summarized over every change in the period
- The logbook
- A short-lived link to a camera's current still

Home Assistant keeps detailed history for 10 days by default. Change `purge_keep_days` in its recorder settings to keep more.

## What it does not do

It cannot switch a device. It is also not a safety system: keep alarms, interlocks and cut-offs in equipment made for them, on site, working without a network.
