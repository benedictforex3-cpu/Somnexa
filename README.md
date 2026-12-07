# Somnexa Android

Native Android launcher application for the existing HTTPS Somnexa website: https://somnexahealth.netlify.app/. The existing website supplies authentication and functionality; the app does not bypass guardian verification or research consent and does not bundle credentials.

GitHub Actions builds a debug-signed Android APK on a push to `main` or via the workflow's Run workflow button. Download the `Somnexa-Android-APK` artifact after the build succeeds. This is for testing, not a Play Store release. Actual device login, email redirects, export behavior and permissions must be tested. Native background alarms and notification channels are not implemented in this wrapper.
