# Building Aurea

The browser, Android and iPhone targets share `shared/Aurea.html`. The English editor builds text on the device. English is the default response language. Selecting Italian changes the language requested from the eventual recipient of the prompt.

## Browser

Run `node web/build.cjs` with Node.js 24 to generate a single page in `web/build`. The build adapts the native copy action and page lifecycle for a browser and hashes the embedded script. Run `node web/serve.cjs` to preview the current source on loopback. A network connection is unnecessary for the generated file. Public hosting requires a separate review of server logging, HTTPS and privacy notices.

## Android

Use JDK 21, Android SDK 36, Build Tools 35.0.0, Android Gradle Plugin 8.13.0 and Gradle 8.14.9. Set `ANDROID_HOME` to the SDK location. The minimum configured API is 26. The app requires a current Android System WebView.

From `android` on Windows run

```powershell
.\gradlew.bat :app:assembleDebug :app:assembleDebugAndroidTest :app:lintRelease
```

On macOS or Linux use `./gradlew` with the same tasks. The first run may download build tools and dependencies. Review the wrapper checksums and `gradle/verification-metadata.xml` before updating tools. Once dependencies are cached, use `--offline`. No release signing material is included.

Use a disposable emulator with synthetic data and an isolated clipboard for instrumentation. The lab tests interact with the foreground app and clipboard. Do not run them on a personal device.

## iPhone

Open `ios/Aurea.xcodeproj` on a Mac with Xcode. Use the shared Aurea scheme and a compatible simulator. The minimum configured deployment target is iOS 16. The project includes UI tests. No signing team is selected. A device build requires your own authorized signing setup.

## Checks

The editor tests use `playwright-core` 1.58.2 with matching Chromium, Firefox and WebKit binaries in the test environment. Make the package available to Node and install the matching browsers before running these commands from the repository root.

```sh
node web/build.cjs
node qa/catalog.cjs
node qa/catalog.cjs --keywords
node qa/catalog.cjs --web
node qa/catalog.cjs --web --keywords
node qa/mobile.cjs
node qa/web.cjs
```

For the optional structural iOS check, install the pinned packages from `qa/ios-checks-windows.txt` in a separate Python 3.11 environment using pip with `--require-hashes`. Run `python qa/check_ios.py`. This parses Swift and project resources. Native compilation and execution require Apple tools.

Catalog checks exercise examples, typed phrases and regeneration. Device profiles check layout, controls and state on desktop engines. They cannot establish behavior on physical phones, content suitability for every audience or how a separate AI will respond.
