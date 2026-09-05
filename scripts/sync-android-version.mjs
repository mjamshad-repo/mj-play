/**
 * Keeps the Android version in step with package.json.
 *
 * versionName mirrors the npm version. versionCode must increase on every
 * upload and can never be reused, so it is derived from the semver as
 * major*10000 + minor*100 + patch — monotonic as long as minor and patch stay
 * under 100, and readable in the Play Console.
 *
 * `--check` fails when the two have drifted, which is what CI runs.
 */
import { readFile, writeFile } from "node:fs/promises";

const GRADLE = "android/app/build.gradle";

const pkg = JSON.parse(await readFile("package.json", "utf8"));
const match = /^(\d+)\.(\d+)\.(\d+)/.exec(pkg.version);
if (!match) {
  console.error(`package.json version "${pkg.version}" is not semver`);
  process.exit(1);
}
const [, major, minor, patch] = match.map(Number);
if (minor > 99 || patch > 99) {
  console.error("minor and patch must stay under 100 for versionCode to be monotonic");
  process.exit(1);
}
const versionCode = major * 10000 + minor * 100 + patch;
const versionName = pkg.version;

const gradle = await readFile(GRADLE, "utf8");
const updated = gradle
  .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
  .replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);

if (process.argv.includes("--check")) {
  if (gradle !== updated) {
    console.error(
      `${GRADLE} is out of date (expected versionCode ${versionCode}, versionName ${versionName}). Run: npm run android:version`,
    );
    process.exit(1);
  }
  console.log(`android version in sync: ${versionName} (${versionCode})`);
} else {
  await writeFile(GRADLE, updated);
  console.log(`set versionName ${versionName}, versionCode ${versionCode}`);
}
