'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const inlineScript = (source) =>
  '<script>\n' + source.replace(/<\/script/gi, '<\\/script') + '\n</script>';

let html = read('index.html');
function replaceTag(tag, replacement) {
  if (html.split(tag).length !== 2) {
    throw new Error('Expected exactly one entry tag: ' + tag);
  }
  html = html.replace(tag, () => replacement);
}

replaceTag(
  '<link rel="stylesheet" href="style.css">',
  '<style>\n' + read('style.css') + '\n</style>',
);

for (const [attribute, orientation] of [['src', 'landscape'], ['srcset', 'portrait']]) {
  const asset = 'assets/cover-' + orientation + '.jpg';
  const bytes = fs.readFileSync(path.join(root, asset));
  replaceTag(attribute + '="' + asset + '"', attribute + '="data:image/jpeg;base64,' + bytes.toString('base64') + '"');
}

const three = 'vendor/three.min.js';
const scriptTags = [...html.matchAll(/<script\b[^>]*\bsrc\s*=[^>]*>\s*<\/script>/gi)];
for (const [tag] of scriptTags) {
  const file = /^<script src="([\w-]+(?:\/[\w-]+)*(?:\.[\w-]+)*\.js)"><\/script>$/.exec(tag)?.[1];
  if (!file) throw new Error('Expected a local classic script: ' + tag);
  const notice = file === three ? 'Three.js 0.160.1\n' + read('vendor/LICENSE') : '';
  replaceTag(tag, (notice ? '<!-- ' + notice + '\n-->\n' : '') + inlineScript(read(file)));
}
replaceTag('<!doctype html>', '<!doctype html>\n<!-- 暮岸原创代码\n' + read('LICENSE') + '\n-->');
replaceTag('href="./index.html"', 'href="#"');

const output = path.join(root, 'offline', '暮岸.html');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, html, 'utf8');
console.log('Built offline/暮岸.html (' + Buffer.byteLength(html) + ' bytes)');
