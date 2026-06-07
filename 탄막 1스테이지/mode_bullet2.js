// =========================================================================
// mode_bullet2.js  – 탄막 보스전 모드 (BULLET 스테이지 2)
//
// main.js에서 아래 세 함수를 호출합니다:
//   drawBullet2ModeScreen()           ← draw()
//   mousePressedBullet2Mode(mx, my)   ← mousePressed()
//   keyPressedBullet2Mode()           ← keyPressed()
// =========================================================================

// ── 로컬 변수 (이 파일에서만 사용) ───────────────────────────────────────
let b2Initialized = false;
let b2BulletTimer = 0;
let b2LocalPx     = 0.5;  // 렌더용 부드러운 보간 위치
let b2LocalPy     = 0.75;

// 방향 아이콘 & 색상 (패턴 UI용)
const B2_ICON  = { UP: "↑", DOWN: "↓", LEFT: "←", RIGHT: "→" };
const B2_COLOR = {
  UP:    [100, 200, 255],
  DOWN:  [100, 255, 160],
  LEFT:  [255, 200, 80],
  RIGHT: [255, 100, 200]
};

// ──────────────────────────────────────────────────────────────────────────
//  초기화
// ──────────────────────────────────────────────────────────────────────────
function initBullet2Mode() {
  b2BulletTimer = 0;
  b2LocalPx     = 0.5;
  b2LocalPy     = 0.75;

  if (partyIsHost()) {
    sharedPos.px = 0.5;
    sharedPos.py = 0.75;
    sharedSignal.isDead     = false;
    sharedSignal.isSuccess  = false;
    sharedSignal.currentDir = "NONE";
    sharedSignal.b2Bullets  = []; // 탄막 배열 (공유)

    // ── 보스 상태 초기화 ──────────────────────────────────────────────
    sharedSignal.bossHp        = 15;   // 총 체력
    sharedSignal.bossMaxHp     = 15;
    sharedSignal.bossPx        = 0.5;  // 보스 X 위치 (0~1 정규화)
    sharedSignal.bossMoveDir   = 1;    // 이동 방향 (+1 / -1)
    sharedSignal.bossPhase     = 1;    // 1: 일반, 2: 격노 (체력 절반 이하)
    sharedSignal.bossHitFlash  = 0;    // 피격 시 흰 번쩍임 타이머

    // ── 패턴 시스템 ───────────────────────────────────────────────────
    sharedSignal.bossPattern         = [];  // 현재 패턴 ex) ["UP","LEFT","DOWN"]
    sharedSignal.bossInputStep       = 0;   // 몇 번째 입력을 기다리는 중
    sharedSignal.bossPatternCooldown = 120; // 새 패턴 등장 전 대기 프레임
  }

  b2Initialized = true;
}

// ──────────────────────────────────────────────────────────────────────────
//  새 보스 패턴 생성  (방장만 호출)
// ──────────────────────────────────────────────────────────────────────────
function generateBossPattern() {
  const dirs = ["UP", "DOWN", "LEFT", "RIGHT"];
  const len  = (sharedSignal.bossPhase === 1) ? 3 : 4; // 페이즈 2 → 길이 증가
  let pat = [];
  for (let i = 0; i < len; i++) {
    pat.push(dirs[Math.floor(random(4))]);
  }
  sharedSignal.bossPattern   = pat;
  sharedSignal.bossInputStep = 0;
}

// ──────────────────────────────────────────────────────────────────────────
//  탄막 1세트 생성  (방장만 호출)
// ──────────────────────────────────────────────────────────────────────────
function spawnBoss2Bullet() {
  let bx = (sharedSignal.bossPx || 0.5) * windowWidth;
  let by = windowHeight * 0.13;
  let px = sharedPos.px * windowWidth;
  let py = sharedPos.py * windowHeight;

  let baseAngle = atan2(py - by, px - bx);

  // 페이즈 2: 부채꼴 3발 동시 발사
  let offsets = (sharedSignal.bossPhase === 2) ? [-0.38, 0, 0.38] : [0];
  let spd     = (sharedSignal.bossPhase === 2) ? 4.5 : 3.5;

  if (!sharedSignal.b2Bullets) sharedSignal.b2Bullets = [];

  for (let off of offsets) {
    let ang = baseAngle + off;
    sharedSignal.b2Bullets.push({ x: bx, y: by, vx: cos(ang), vy: sin(ang), speed: spd, size: 14 });
  }
}

// ──────────────────────────────────────────────────────────────────────────
//  메인 루프  (main.js draw()에서 호출)
// ──────────────────────────────────────────────────────────────────────────
function drawBullet2ModeScreen() {
  if (!b2Initialized) initBullet2Mode();

  background(20, 10, 40); // 어두운 우주 배경

  // ── 방장 전용 게임 로직 ───────────────────────────────────────────────
  if (partyIsHost() && !sharedSignal.isDead && !sharedSignal.isSuccess) {

    // 1. 플레이어 이동
    let spd = MOVE_SPEED_X;
    let dir = sharedSignal.currentDir;
    if      (dir === "UP")    sharedPos.py -= spd;
    else if (dir === "DOWN")  sharedPos.py += spd;
    else if (dir === "LEFT")  sharedPos.px -= spd;
    else if (dir === "RIGHT") sharedPos.px += spd;

    // 플레이어는 화면 하단 45%~95% 영역에서만 이동 가능
    let margin = 1.5 / COLS;
    sharedPos.px = constrain(sharedPos.px, margin, 1 - margin);
    sharedPos.py = constrain(sharedPos.py, 0.45, 1 - margin);

    // 2. 페이즈 전환 (체력 절반 이하 → 격노)
    if (sharedSignal.bossHp <= sharedSignal.bossMaxHp / 2 && sharedSignal.bossPhase === 1) {
      sharedSignal.bossPhase = 2;
    }

    // 3. 보스 좌우 이동
    let bSpeed = (sharedSignal.bossPhase === 2) ? 0.005 : 0.003;
    sharedSignal.bossPx += bSpeed * sharedSignal.bossMoveDir;
    if (sharedSignal.bossPx >= 0.85 || sharedSignal.bossPx <= 0.15) {
      sharedSignal.bossMoveDir *= -1;
    }

    // 4. 피격 플래시 타이머 감소
    if (sharedSignal.bossHitFlash > 0) sharedSignal.bossHitFlash -= 1;

    // 5. 패턴 쿨다운 → 쿨다운 끝나면 새 패턴 생성
    if (sharedSignal.bossPatternCooldown > 0) {
      sharedSignal.bossPatternCooldown -= 1;
    } else if (!sharedSignal.bossPattern || sharedSignal.bossPattern.length === 0) {
      generateBossPattern();
    }

    // 6. 탄막 생성 (페이즈 2 → 더 자주)
    let spawnEvery = (sharedSignal.bossPhase === 2) ? 40 : 70;
    b2BulletTimer++;
    if (b2BulletTimer % spawnEvery === 0) spawnBoss2Bullet();

    // 7. 탄막 이동 & 충돌 판정
    let pX = sharedPos.px * windowWidth;
    let pY = sharedPos.py * windowHeight;
    if (!sharedSignal.b2Bullets) sharedSignal.b2Bullets = [];
    for (let i = sharedSignal.b2Bullets.length - 1; i >= 0; i--) {
      let b = sharedSignal.b2Bullets[i];
      b.x += b.vx * b.speed;
      b.y += b.vy * b.speed;

      if (!sharedSignal.isDead && dist(b.x, b.y, pX, pY) < b.size / 2 + 8) {
        sharedSignal.isDead    = true;
        sharedSignal.currentDir = "NONE";
      }
      if (b.x < -60 || b.x > windowWidth + 60 || b.y < -60 || b.y > windowHeight + 60) {
        sharedSignal.b2Bullets.splice(i, 1);
      }
    }

    // 8. 승리 판정
    if (sharedSignal.bossHp <= 0 && !sharedSignal.isSuccess) {
      sharedSignal.isSuccess  = true;
      sharedSignal.currentDir = "NONE";
    }
  }

  // ── 렌더링 (방장·게스트 모두 실행) ────────────────────────────────────
  drawB2Boss();       // 보스 몸통 + 체력바
  drawB2Bullets();    // 탄막
  drawB2Pattern();    // 패턴 입력 UI
  drawB2Player();     // 플레이어 캐릭터
  drawB2TopUI();      // 상단 타이틀 바
  drawB2BottomGuide(); // 하단 역할 안내

  // 결과 화면 (게임 오버 / 클리어)
  if      (sharedSignal.isDead)    drawB2GameOver();
  else if (sharedSignal.isSuccess) drawB2Clear();
}

// ──────────────────────────────────────────────────────────────────────────
//  보스 렌더링
// ──────────────────────────────────────────────────────────────────────────
function drawB2Boss() {
  let bx    = (sharedSignal.bossPx || 0.5) * windowWidth;
  let by    = windowHeight * 0.13;
  let bSize = 72;

  // 피격 시 흰 번쩍임 / 페이즈별 색상
  if ((sharedSignal.bossHitFlash || 0) > 0) {
    fill(255, 255, 255, 220);
  } else if (sharedSignal.bossPhase === 2) {
    fill(210, 50, 50);  // 격노: 빨강
  } else {
    fill(110, 60, 170); // 일반: 보라
  }
  stroke(0); strokeWeight(3);
  ellipse(bx, by, bSize, bSize);

  // 눈
  fill(255, 50, 50); noStroke();
  ellipse(bx - 13, by - 8, 14, 14);
  ellipse(bx + 13, by - 8, 14, 14);
  fill(0);
  ellipse(bx - 13, by - 8, 7, 7);
  ellipse(bx + 13, by - 8, 7, 7);

  // 페이즈 2: 뿔
  if (sharedSignal.bossPhase === 2) {
    fill(180, 30, 30); noStroke();
    triangle(bx - 20, by - 36, bx - 34, by - 65, bx - 7,  by - 36);
    triangle(bx + 20, by - 36, bx + 34, by - 65, bx + 7,  by - 36);
  }

  // ── 체력바 ────────────────────────────────────────────────────────────
  let barW = 300;
  let barX = windowWidth / 2 - barW / 2;
  let barY = 63;

  fill(40); noStroke();
  rect(barX, barY, barW, 22, 5);

  let ratio = constrain((sharedSignal.bossHp || 0) / (sharedSignal.bossMaxHp || 1), 0, 1);
  if (ratio > 0.5) fill(80, 200, 80);
  else             fill(220, 60, 60);
  rect(barX, barY, barW * ratio, 22, 5);

  fill(255); textAlign(CENTER, CENTER); textSize(13); noStroke();
  text("👾 보스 HP  " + (sharedSignal.bossHp || 0) + " / " + (sharedSignal.bossMaxHp || 15),
       windowWidth / 2, barY + 11);
}

// ──────────────────────────────────────────────────────────────────────────
//  탄막 렌더링
// ──────────────────────────────────────────────────────────────────────────
function drawB2Bullets() {
  noStroke();
  let bullets = sharedSignal.b2Bullets || [];
  for (let b of bullets) {
    // 탄막 중심: 밝은 노란 코어
    fill(255, 255, 100);
    ellipse(b.x, b.y, b.size * 0.45, b.size * 0.45);
    // 탄막 외곽: 빨간 테두리
    fill(255, 80, 80, 200);
    ellipse(b.x, b.y, b.size, b.size);
  }
}

// ──────────────────────────────────────────────────────────────────────────
//  패턴 입력 UI 렌더링
// ──────────────────────────────────────────────────────────────────────────
function drawB2Pattern() {
  let pattern = sharedSignal.bossPattern;
  let step    = sharedSignal.bossInputStep || 0;
  let areaY   = windowHeight * 0.33; // 패턴 UI 중심 Y

  // ── 패턴이 없으면 쿨다운 메시지 ─────────────────────────────────────
  if (!pattern || pattern.length === 0) {
    noStroke();
    fill(140, 140, 140, 160);
    textAlign(CENTER, CENTER);
    textSize(17);
    text("다음 패턴 준비 중...", windowWidth / 2, areaY + 35);
    return;
  }

  // ── 안내 문구 ─────────────────────────────────────────────────────────
  noStroke();
  fill(255, 240, 180);
  textAlign(CENTER, CENTER);
  textSize(15);
  text("화살표 키로 순서대로 입력하세요!  (아무 플레이어나 가능)", windowWidth / 2, areaY);

  // ── 패턴 박스 ─────────────────────────────────────────────────────────
  let boxSize = 58;
  let gap     = 14;
  let totalW  = pattern.length * boxSize + (pattern.length - 1) * gap;
  let startX  = windowWidth / 2 - totalW / 2;
  let boxY    = areaY + 14;

  // 배경 패널
  fill(0, 0, 0, 150); noStroke();
  rect(startX - 16, boxY - 6, totalW + 32, boxSize + 18, 12);

  for (let i = 0; i < pattern.length; i++) {
    let bx  = startX + i * (boxSize + gap);
    let dir = pattern[i];
    let c   = B2_COLOR[dir];

    if (i < step) {
      // 완료된 칸: 흐리게
      fill(c[0] * 0.35, c[1] * 0.35, c[2] * 0.35, 160);
      stroke(c[0] * 0.5, c[1] * 0.5, c[2] * 0.5); strokeWeight(1);
    } else if (i === step) {
      // 현재 입력 대기: 밝게 강조
      fill(c[0], c[1], c[2], 230);
      stroke(255); strokeWeight(3);
    } else {
      // 앞으로 입력할 칸: 중간 밝기
      fill(c[0] * 0.45, c[1] * 0.45, c[2] * 0.45, 160);
      stroke(c[0] * 0.65, c[1] * 0.65, c[2] * 0.65); strokeWeight(1);
    }
    rect(bx, boxY, boxSize, boxSize, 10);

    // 아이콘
    noStroke();
    fill(i < step ? 100 : 255);
    textAlign(CENTER, CENTER);
    textSize(30);
    text(B2_ICON[dir], bx + boxSize / 2, boxY + boxSize / 2);
  }

  // 입력 진행 수 표시
  noStroke(); fill(180, 180, 180);
  textAlign(CENTER, CENTER); textSize(12);
  text(step + " / " + pattern.length + " 입력 완료",
       windowWidth / 2, boxY + boxSize + 14);
}

// ──────────────────────────────────────────────────────────────────────────
//  플레이어 캐릭터 렌더링
// ──────────────────────────────────────────────────────────────────────────
function drawB2Player() {
  b2LocalPx = lerp(b2LocalPx, sharedPos.px, 0.2);
  b2LocalPy = lerp(b2LocalPy, sharedPos.py, 0.2);
  let dx = b2LocalPx * windowWidth;
  let dy = b2LocalPy * windowHeight;

  if (sharedSignal.isDead) fill(150);
  else                     fill(100, 200, 255);
  stroke(255); strokeWeight(1.5);
  ellipse(dx, dy, 22, 22);

  fill(0); noStroke();
  ellipse(dx - 3, dy - 3, 4, 4);
  ellipse(dx + 3, dy - 3, 4, 4);

  textAlign(CENTER); textSize(10); fill(255); noStroke();
  text(sharedSignal.isDead ? "사망" : "토리", dx, dy + 18);
}

// ──────────────────────────────────────────────────────────────────────────
//  상단 타이틀 바
// ──────────────────────────────────────────────────────────────────────────
function drawB2TopUI() {
  fill(10, 5, 25, 215); noStroke();
  rect(0, 0, windowWidth, 55);

  textAlign(LEFT, CENTER); textSize(18); fill(255, 200, 100); noStroke();
  text("🔥 탄막 보스전 – 스테이지 2", 20, 27);

  let phaseLabel = (sharedSignal.bossPhase === 2) ? "⚠️ Phase 2 – 격노!" : "Phase 1";
  textAlign(CENTER, CENTER); textSize(15);
  fill((sharedSignal.bossPhase === 2) ? color(255, 80, 80) : color(100, 220, 255));
  text(phaseLabel, windowWidth / 2, 27);

  textAlign(RIGHT, CENTER); textSize(14); fill(200); noStroke();
  text(partyIsHost() ? "👑 방장" : "👤 게스트", windowWidth - 20, 27);
}

// ──────────────────────────────────────────────────────────────────────────
//  하단 역할 안내 바
// ──────────────────────────────────────────────────────────────────────────
function drawB2BottomGuide() {
  let gy = windowHeight - 44;
  fill(0, 0, 0, 160); noStroke();
  rect(0, gy, windowWidth, 44);

  textAlign(CENTER, CENTER); textSize(13); fill(210); noStroke();
  let msg;
  if      (me.role === 4) msg = "👑 솔로 | WASD : 이동   |   ↑ ↓ ← → : 패턴 입력";
  else if (me.role === 0) msg = "역할 ⬆️ UP   |  W : 이동   |   ↑ ↓ ← → : 패턴 입력";
  else if (me.role === 1) msg = "역할 ⬅️ LEFT  |  A : 이동   |   ↑ ↓ ← → : 패턴 입력";
  else if (me.role === 2) msg = "역할 ⬇️ DOWN  |  S : 이동   |   ↑ ↓ ← → : 패턴 입력";
  else if (me.role === 3) msg = "역할 ➡️ RIGHT  |  D : 이동   |   ↑ ↓ ← → : 패턴 입력";
  else                    msg = "로비에서 역할을 먼저 선택하세요!";
  text(msg, windowWidth / 2, gy + 22);
}

// ──────────────────────────────────────────────────────────────────────────
//  게임 오버 화면
// ──────────────────────────────────────────────────────────────────────────
function drawB2GameOver() {
  fill(0, 0, 0, 185); noStroke(); rect(0, 0, windowWidth, windowHeight);
  textAlign(CENTER, CENTER);
  fill(255, 50, 50); textSize(50);
  text("💀 게임 오버!", windowWidth / 2, windowHeight / 2 - 70);
  fill(255); textSize(22);
  text("탄막에 맞았습니다! 남탓 금지!!!", windowWidth / 2, windowHeight / 2 - 15);

  fill(255); stroke(0); strokeWeight(2);
  rect(windowWidth / 2 - 180, windowHeight / 2 + 30, 160, 50, 10);
  fill(0); noStroke(); textSize(18);
  text("🔄 다시 하기", windowWidth / 2 - 100, windowHeight / 2 + 55);

  fill(200); stroke(0); strokeWeight(2);
  rect(windowWidth / 2 + 20, windowHeight / 2 + 30, 160, 50, 10);
  fill(0); noStroke(); textSize(18);
  text("🔙 스테이지 선택", windowWidth / 2 + 100, windowHeight / 2 + 55);
}

// ──────────────────────────────────────────────────────────────────────────
//  클리어 화면
// ──────────────────────────────────────────────────────────────────────────
function drawB2Clear() {
  fill(255, 255, 255, 205); noStroke(); rect(0, 0, windowWidth, windowHeight);
  textAlign(CENTER, CENTER);
  fill(50, 100, 255); textSize(50);
  text("🎉 보스 격파!", windowWidth / 2, windowHeight / 2 - 70);
  fill(0); textSize(22);
  text("힘을 합쳐 보스를 쓰러뜨렸습니다!", windowWidth / 2, windowHeight / 2 - 15);

  fill(200, 255, 200); stroke(0); strokeWeight(2);
  rect(windowWidth / 2 - 180, windowHeight / 2 + 30, 160, 50, 10);
  fill(0); noStroke(); textSize(18);
  text("🔄 다시 하기", windowWidth / 2 - 100, windowHeight / 2 + 55);

  fill(200); stroke(0); strokeWeight(2);
  rect(windowWidth / 2 + 20, windowHeight / 2 + 30, 160, 50, 10);
  fill(0); noStroke(); textSize(18);
  text("🔙 스테이지 선택", windowWidth / 2 + 100, windowHeight / 2 + 55);
}

// ──────────────────────────────────────────────────────────────────────────
//  키 입력  (main.js keyPressed()에서 호출)
// ──────────────────────────────────────────────────────────────────────────
function keyPressedBullet2Mode() {
  if (sharedSignal.isDead || sharedSignal.isSuccess) return;

  // ── WASD: 이동 (역할 기반, 기존 미로 모드와 동일 방식) ───────────────
  let k = key ? key.toLowerCase() : "";

  if (me.role === 4) {
    // 솔로: 4방향 모두 조종 가능
    if (k === 'w' || key === 'ㅈ') sharedSignal.currentDir = "UP";
    if (k === 'a' || key === 'ㅁ') sharedSignal.currentDir = "LEFT";
    if (k === 's' || key === 'ㄴ') sharedSignal.currentDir = "DOWN";
    if (k === 'd' || key === 'ㅇ') sharedSignal.currentDir = "RIGHT";
  } else {
    if (me.role === 0 && (k === 'w' || key === 'ㅈ')) sharedSignal.currentDir = "UP";
    if (me.role === 1 && (k === 'a' || key === 'ㅁ')) sharedSignal.currentDir = "LEFT";
    if (me.role === 2 && (k === 's' || key === 'ㄴ')) sharedSignal.currentDir = "DOWN";
    if (me.role === 3 && (k === 'd' || key === 'ㅇ')) sharedSignal.currentDir = "RIGHT";
  }

  // ── 화살표 키: 보스 패턴 입력 (역할 무관, 아무 플레이어나 가능) ──────
  let arrowDir = null;
  if      (keyCode === UP_ARROW)    arrowDir = "UP";
  else if (keyCode === DOWN_ARROW)  arrowDir = "DOWN";
  else if (keyCode === LEFT_ARROW)  arrowDir = "LEFT";
  else if (keyCode === RIGHT_ARROW) arrowDir = "RIGHT";

  if (!arrowDir) return; // 화살표 키가 아니면 종료

  // 패턴이 없으면 무시
  if (!sharedSignal.bossPattern || sharedSignal.bossPattern.length === 0) return false;

  let step = sharedSignal.bossInputStep || 0;
  if (step >= sharedSignal.bossPattern.length) return false;

  if (arrowDir === sharedSignal.bossPattern[step]) {
    // ✅ 정답! 다음 단계로 진행
    sharedSignal.bossInputStep = step + 1;

    if (sharedSignal.bossInputStep >= sharedSignal.bossPattern.length) {
      // 패턴 완료 → 보스 체력 1 감소
      sharedSignal.bossHp       = max(0, (sharedSignal.bossHp || 0) - 1);
      sharedSignal.bossHitFlash = 20;
      sharedSignal.bossPattern  = []; // 패턴 초기화
      sharedSignal.bossPatternCooldown = (sharedSignal.bossPhase === 2) ? 55 : 85;
    }
  }
  // ❌ 오답은 무시 (패턴 리셋 없음 – 초보자 배려)

  return false; // 브라우저 페이지 스크롤 방지
}

// ──────────────────────────────────────────────────────────────────────────
//  마우스 클릭  (main.js mousePressed()에서 호출)
// ──────────────────────────────────────────────────────────────────────────
function mousePressedBullet2Mode(mx, my) {
  if (!sharedSignal.isDead && !sharedSignal.isSuccess) return;

  // 다시 하기 버튼
  if (mx > windowWidth / 2 - 180 && mx < windowWidth / 2 - 20 &&
      my > windowHeight / 2 + 30  && my < windowHeight / 2 + 80) {
    if (partyIsHost()) {
      sharedSignal.isDead    = false;
      sharedSignal.isSuccess = false;
    }
    b2Initialized = false;
    initBullet2Mode();
    return;
  }

  // 스테이지 선택 버튼
  if (mx > windowWidth / 2 + 20  && mx < windowWidth / 2 + 180 &&
      my > windowHeight / 2 + 30  && my < windowHeight / 2 + 80) {
    b2Initialized = false;
    sharedSignal.currentGameState = 4;
  }
}