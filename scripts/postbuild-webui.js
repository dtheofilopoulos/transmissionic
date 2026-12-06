#!/usr/bin/env node

/**
 * This script need to be run after building "dist"
 */

const fs = require('fs');

function updateHTML(filename) {
  fs.readFile(`${filename}`, 'utf8', function(err, data) {
    if (err) {
      return console.log(err);
    }

    // Set Content-Security-Policy to "script-src 'self'"
    let result = data.replace("script-src * 'unsafe-eval'", "script-src 'self'");

    // Load all href from the same directory
    result = result.replace(/="\//g, '="./');

    fs.writeFile(`${filename}`, result, 'utf8', function(error) {
      if (error) return console.log(error);
    });
  });
}

updateHTML('./dist/index.html');

// Version marker used by scripts/webui-updater.sh
const version = JSON.parse(fs.readFileSync('./package.json', 'utf8')).version;
fs.writeFileSync('./dist/version.txt', `v${version}\n`);

// Build ID: lets the updater reinstall a rebuilt release with the same version
let build = process.env.GITHUB_SHA || '';
if (!build) {
  try { build = require('child_process').execSync('git rev-parse HEAD').toString().trim(); } catch (e) { build = String(Date.now()); }
}
fs.writeFileSync('./dist/build.txt', `${build.substring(0, 12)}\n`);
