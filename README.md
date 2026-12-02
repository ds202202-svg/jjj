# Tank Battle 1944

2차 세계대전 3D 전차전 브라우저 게임. 설치 없이 실행합니다.

## 실행
- **싱글플레이**: `dist/tank-battle.html` 을 브라우저(PC Chrome/Edge)로 열기
- **멀티플레이**: `node server.js` 실행 → 같은 네트워크에서 `http://<서버 PC 주소>:8080` 접속 (Node.js만 필요, npm 패키지 없음)

## 개발
- `index.html` 화면·입력·HUD / `shared/sim.js` 게임 규칙(서버와 공용) / `client/` 전차·맵·격납고 그래픽 / `maps/` 맵 데이터
- `node tools/build.js` → `dist/` 단일 파일 생성
- `node tools/sim-test.js 10` → 맵 검증 + AI 대전 10판

계획과 진행 현황은 [PLAN.md](PLAN.md) 참고.
