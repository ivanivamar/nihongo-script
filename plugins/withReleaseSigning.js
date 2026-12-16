/**
 * Signs release builds with your own key when the build provides it through environment
 * variables (GitHub Actions does; see .github/workflows/android.yml):
 *   ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD
 * Without them, release builds keep Expo's default (the debug key).
 *
 * The same key every time matters twice: Google sign-in only works when its SHA-1 is the
 * one registered in Firebase, and Android only installs an update over the app when the
 * signature is unchanged.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_CONFIG = `
        release {
            if (System.getenv('ANDROID_KEYSTORE_PATH')) {
                storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))
                storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
                keyAlias System.getenv('ANDROID_KEY_ALIAS')
                keyPassword System.getenv('ANDROID_KEY_PASSWORD')
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes("System.getenv('ANDROID_KEYSTORE_PATH')")) return cfg; // already applied

    // 1. A "release" signing config next to the template's "debug" one.
    const signing = /signingConfigs\s*\{/;
    if (!signing.test(gradle)) throw new Error('withReleaseSigning: no signingConfigs block in app/build.gradle');
    gradle = gradle.replace(signing, (m) => m + RELEASE_CONFIG);

    // 2. The release build type uses it when the key is provided.
    const releaseType = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
    if (!releaseType.test(gradle)) throw new Error('withReleaseSigning: no release build type signed with the debug key');
    gradle = gradle.replace(
      releaseType,
      "$1signingConfig System.getenv('ANDROID_KEYSTORE_PATH') ? signingConfigs.release : signingConfigs.debug",
    );

    cfg.modResults.contents = gradle;
    return cfg;
  });
};
