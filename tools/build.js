// 배포용 단일 파일 만들기: index.html이 불러오는 로컬 스크립트를 모두 안에 넣어 dist/tank-battle.html 로 저장
// 사용법: node tools/build.js  (npm 패키지 불필요)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, src) => `<script>\n${fs.readFileSync(path.join(root, src), 'utf8')}\n</script>`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'tank-battle.html'), html);
console.log(`dist/tank-battle.html (${Math.round(html.length / 1024)} KB)`);

// 웹 배포(Artifact)용: 문서 틀(doctype/html/head/body)은 배포 시 자동으로 감싸지므로 빼고, 어두운 화면 고정
const page = html
  .replace(/<!doctype html>\s*/i, '').replace(/<\/?html[^>]*>\s*/gi, '').replace(/<\/?head>\s*/gi, '').replace(/<\/?body>\s*/gi, '')
  .replace(/<meta charset="utf-8">\s*/i, '').replace(/<meta name="viewport"[^>]*>\s*/i, '')
  .replace('<style>', '<style>\n  :root { color-scheme: dark; }');
fs.writeFileSync(path.join(root, 'dist', 'tank-battle-web.html'), page);
console.log(`dist/tank-battle-web.html (${Math.round(page.length / 1024)} KB, 웹 배포용)`);
