// Release signing for Android that survives "expo prebuild --clean".
// Set TC_ANDROID_UPLOAD_PROPERTIES to a .properties file (storeFile, storePassword, keyAlias,
// keyPassword) kept outside the repo. When it's unset or missing, release builds fall back to the
// debug keystore. No key material or passwords ever live in the repo.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// tc-upload-signing';

const LOADER = [
  MARK,
  'def tcUploadProps = null',
  "def tcUploadPath = System.getenv('TC_ANDROID_UPLOAD_PROPERTIES')",
  'if (tcUploadPath && new File(tcUploadPath).exists()) {',
  '    tcUploadProps = new Properties()',
  '    new File(tcUploadPath).withInputStream { tcUploadProps.load(it) }',
  '}',
  '',
].join('\n');

const RELEASE_CONFIG = [
  '        if (tcUploadProps) {',
  '            release {',
  "                storeFile file(tcUploadProps['storeFile'])",
  "                storePassword tcUploadProps['storePassword']",
  "                keyAlias tcUploadProps['keyAlias']",
  "                keyPassword tcUploadProps['keyPassword']",
  '            }',
  '        }',
].join('\n');

function apply(src) {
  if (src.includes(MARK)) return src;
  let out = src.replace(/\nandroid \{/, '\n' + LOADER + 'android {');
  out = out.replace(/(signingConfigs \{\n[\s\S]*?keyPassword 'android'\n\s*\}\n)/, '$1' + RELEASE_CONFIG + '\n');
  const bt = out.indexOf('buildTypes {');
  const rel = out.indexOf('release {', bt);
  const head = out.slice(0, rel);
  const tail = out.slice(rel).replace('signingConfig signingConfigs.debug', 'signingConfig tcUploadProps ? signingConfigs.release : signingConfigs.debug');
  out = head + tail;
  if (!out.includes('tcUploadProps ? signingConfigs.release') || !out.includes("tcUploadProps['storeFile']")) {
    throw new Error('with-android-upload-signing: app/build.gradle layout changed; update the plugin');
  }
  return out;
}

module.exports = function withAndroidUploadSigning(config) {
  return withAppBuildGradle(config, (c) => {
    c.modResults.contents = apply(c.modResults.contents);
    return c;
  });
};
module.exports.apply = apply;
