#!/usr/bin/env node
/**
 * Pre-release checks — run before EAS APK builds.
 * Exits non-zero if anything critical fails.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const metroPath = path.join(root, 'metro.config.js');

function run(cmd, opts = {}) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd: root, stdio: 'inherit', ...opts });
}

function checkMetroConfig() {
  const metro = fs.readFileSync(metroPath, 'utf8');
  const hasCjs = metro.includes("sourceExts.push('cjs')") || metro.includes('sourceExts.push("cjs")');
  const hasExportsOff = metro.includes('unstable_enablePackageExports = false');
  if (!hasCjs || !hasExportsOff) {
    console.error('\n❌ metro.config.js missing Firebase release fixes.');
    process.exit(1);
  }
  console.log('✓ metro.config.js has Firebase release settings');
}

function checkPackageVersions() {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const bad = [];
  if (deps['expo-clipboard']?.startsWith('56.')) bad.push('expo-clipboard must be ~8.x for SDK 54');
  if (deps['expo-file-system']?.startsWith('56.')) bad.push('expo-file-system must be ~19.x for SDK 54');
  if (!deps['expo-asset']) bad.push('expo-asset is required (expo-audio peer)');
  if (bad.length) {
    console.error('\n❌ Dependency version issues:\n', bad.join('\n '));
    process.exit(1);
  }
  console.log('✓ Expo native dependency versions look correct');
}

console.log('=== Al Manar release validation ===\n');
checkMetroConfig();
checkPackageVersions();
run('npm run typecheck');
run('npx tsx --test utils/biometricLockSuppress.test.ts utils/workspaceErrors.test.ts utils/theme.test.ts');
run('npx expo-doctor');
run('npx expo export --platform android --output-dir .expo-release-check --clear');
console.log('\n✅ All release checks passed.\n');
