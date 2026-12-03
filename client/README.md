# Learnova client

The client is a React and Vite application. Capacitor packages the built web client as an Android or iOS application.

## Mobile setup

1. Copy `.env.mobile.example` to `.env.mobile` and set `VITE_API_URL` to the HTTPS URL of the deployed Learnova API, including `/api`.
2. From the project root, run `npm run mobile:android` to build the web client, sync it to Capacitor, and open the Android project in Android Studio.
3. For iOS, use macOS with Xcode. On that machine, run `npm --prefix client run cap:add:ios` once, then run `npm run mobile:ios` from the project root.

Before testing on a device, configure the API server's CORS settings and public HTTPS origin. Email verification and payment-provider redirects also need app/universal links configured for the production domain before they can reliably return to the installed app.

Android builds require Android Studio and the Android SDK. iOS builds require macOS and Xcode. App signing and store publishing are separate release steps.
