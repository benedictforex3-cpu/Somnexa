# Somnexa for Android

The APK includes a snapshot of the full Somnexa web interface. Its screens load from packaged assets and continue to use the existing Supabase backend. Google Calendar setup and confirmation email links use the system browser. Android notifications use a native channel while the app is running. The in-app timer does not schedule background alarms.

GitHub Actions builds a debug-signed test APK for devices running Android 7 or later. Future changes to the bundled interface require a new APK.
