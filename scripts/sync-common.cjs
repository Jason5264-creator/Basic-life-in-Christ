// node scripts/sync-common.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');
const source = read('src/shared/common.js').trimEnd();
const start = '// BEGIN generated src/shared/common.js';
const end = '// END generated src/shared/common.js';
if (/<\/script/i.test(source)) throw Error('인라인 스크립트 종료 문자열 확인 필요');
new (require('node:vm').Script)(source);
const edits = ['index.html','memo/index.html'].map(file => {
  const html = read(file);
  if (html.split(start).length !== 2 || html.split(end).length !== 2 ||
      html.indexOf(start) > html.indexOf(end)) throw Error(file + ' 공통 코드 경계 오류');
  const next = html.slice(0, html.indexOf(start) + start.length) + '\n' +
    source + '\n' + html.slice(html.indexOf(end));
  return {file, html, next};
});
for (const {file, html, next} of edits) {
  if (html === next) continue;
  if (process.argv.includes('--check')) {
    console.error(file + ' 공통 코드 불일치');
    process.exitCode = 1;
  } else {
    fs.writeFileSync(path.join(root, file), next);
  }
}
