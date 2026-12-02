// sounds/*.mp3 → client/sounds.js (base64로 넣어 file:// 로 열어도, 단일 파일 배포본에서도 재생되게)
// 사용법: node tools/pack-sounds.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), dir = path.join(root, 'sounds');
const out = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.mp3')).sort()) out[f.slice(0, -4)] = fs.readFileSync(path.join(dir, f)).toString('base64');
fs.writeFileSync(path.join(root, 'client', 'sounds.js'), `// 자동 생성 파일 (tools/pack-sounds.js). 효과음: ElevenLabs Sound Effects (Creative Claw)\nwindow.SOUND_FILES = ${JSON.stringify(out)};\n`);
console.log('client/sounds.js', Object.keys(out).length, 'sounds');
