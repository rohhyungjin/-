// =========================================================================
// mode_bullet.js
// =========================================================================

// ── 로컬 변수 (방장, 게스트 공통) ────────────────────────────────────────
let bulletGameInitialized = false;
let bulletTimer = 0;
let bulletLimitSeconds = 20; // 제한 시간 20초
let bulletSpawnTimer = 0;

let bulletLocalPx = 0.5;
let bulletLocalPy = 0.5;

// ── 초기화 ────────────────────────────────────────────────────────────────
function initBulletMode() {
  bulletTimer = bulletLimitSeconds * 60;
  bulletSpawnTimer = 0;
  bulletLocalPx = 0.5;
  bulletLocalPy = 0.5;

  if (partyIsHost()) {
    sharedPos.px = 0.5;
    sharedPos.py = 0.5;
    sharedSignal.isDead = false;
    sharedSignal.isSuccess = false;
    sharedSignal.currentDir = "NONE";
    sharedSignal.b1Bullets = []; // 공유 탄막 배열
  }

  bulletGameInitialized = true;
}

// ── 게임 화면 그리기 ──────────────────────────────────────────────────────
function drawBulletModeScreen() {
  if (!bulletGameInitialized) initBulletMode();

  background(30, 20, 40); // 약간 어두운 배경

  // ── 방장 전용: 이동 연산 & 타이머 & 탄막 생성 ──────────────────────────
  if (partyIsHost() && !sharedSignal.isDead && !sharedSignal.isSuccess) {
    // 1. 플레이어 이동
    let spd = MOVE_SPEED_X * 1.5; // 미로보다 조금 빠르게
    let dir = sharedSignal.currentDir;

    if (dir === "UP")    sharedPos.py -= spd;
    if (dir === "DOWN")  sharedPos.py += spd;
    if (dir === "LEFT")  sharedPos.px -= spd;
    if (dir === "RIGHT") sharedPos.px += spd;

    // 벽 충돌 (화면 밖으로 못 나가게)
    let margin = 1.5 / COLS;
    sharedPos.px = constrain(sharedPos.px, margin, 1 - margin);
    sharedPos.py = constrain(sharedPos.py, margin, 1 - margin);

    // 2. 타이머 감소
    bulletTimer--;
    if (bulletTimer <= 0) {
      sharedSignal.isSuccess = true;
      sharedSignal.currentDir = "NONE";
    }

    // 3. 탄막 생성 (50프레임마다 1발 → 약 0.8초에 1발, 쉬운 난이도)
    bulletSpawnTimer++;
    if (bulletSpawnTimer % 50 === 0) {
      spawnBullet();
    }
  }

  // ── 탄막 이동 & 그리기 & 충돌 ────────────────────────────────────────
  let pX = sharedPos.px * windowWidth;
  let pY = sharedPos.py * windowHeight;

  if (!sharedSignal.b1Bullets) sharedSignal.b1Bullets = [];

  for (let i = sharedSignal.b1Bullets.length - 1; i >= 0; i--) {
    let b = sharedSignal.b1Bullets[i];

    // 이동 및 충돌 처리 (방장만)
    if (partyIsHost() && !sharedSignal.isDead && !sharedSignal.isSuccess) {
      b.x += b.vx * b.speed;
      b.y += b.vy * b.speed;

      if (dist(b.x, b.y, pX, pY) < b.size / 2 + 8) {
        sharedSignal.isDead = true;
        sharedSignal.currentDir = "NONE";
      }

      if (b.x < -50 || b.x > windowWidth + 50 || b.y < -50 || b.y > windowHeight + 50) {
        sharedSignal.b1Bullets.splice(i, 1);
        continue;
      }
    }

    // 그리기 (모든 클라이언트)
    fill(255, 50, 50);
    noStroke();
    ellipse(b.x, b.y, b.size, b.size);
  }

  // ── 플레이어 그리기 ──────────────────────────────────────────────────
  bulletLocalPx = lerp(bulletLocalPx, sharedPos.px, 0.2);
  bulletLocalPy = lerp(bulletLocalPy, sharedPos.py, 0.2);

  let drawPx = bulletLocalPx * windowWidth;
  let drawPy = bulletLocalPy * windowHeight;

  if (sharedSignal.isDead) fill(100);       // 죽으면 회색
  else fill(100, 200, 255);                 // 살면 하늘색
  
  stroke(255);
  strokeWeight(2);
  ellipse(drawPx, drawPy, 24, 24);

  // 눈
  fill(0);
  noStroke();
  ellipse(drawPx - 4, drawPy - 4, 4, 4);
  ellipse(drawPx + 4, drawPy - 4, 4, 4);

  // 이름표
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(12);
  text(sharedSignal.isDead ? "사망" : "토리", drawPx, drawPy + 20);

  // ── UI 그리기 ────────────────────────────────────────────────────────
  drawBulletUI();

  // ── 결과 화면 ────────────────────────────────────────────────────────
  if (sharedSignal.isDead) {
    drawBulletGameOver();
  } else if (sharedSignal.isSuccess) {
    drawBulletClear();
  }
}

// ── 상/하단 UI ────────────────────────────────────────────────────────────
function drawBulletUI() {
  // 상단 바 (타이머)
  fill(0, 0, 0, 150);
  noStroke();
  rect(0, 0, windowWidth, 50);

  fill(255);
  textAlign(LEFT, CENTER);
  textSize(20);
  text("🔥 탄막 모드 – 스테이지 1", 20, 25);

  let sec = ceil(bulletTimer / 60);
  textAlign(CENTER, CENTER);
  textSize(24);
  fill(sec <= 5 ? color(255, 50, 50) : color(255, 255, 100)); // 5초 남으면 빨간색
  text("남은 시간 : " + max(0, sec) + "초", windowWidth / 2, 25);

  textAlign(RIGHT, CENTER);
  textSize(16);
  fill(200);
  text(partyIsHost() ? "👑 방장" : "👤 게스트", windowWidth - 20, 25);

  // 하단 조작 안내
  fill(0, 0, 0, 150);
  rect(0, windowHeight - 40, windowWidth, 40);
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(16);

  let msg = "조작: ";
  if (me.role === 4) msg += "솔로 (상하좌우 모두 조작 가능)";
  else if (me.role === 0) msg += "위 (W)";
  else if (me.role === 1) msg += "왼쪽 (A)";
  else if (me.role === 2) msg += "아래 (S)";
  else if (me.role === 3) msg += "오른쪽 (D)";
  else msg = "역할을 선택하지 않았습니다.";

  text(msg, windowWidth / 2, windowHeight - 20);
}

// ── 탄막 1개 생성 ─────────────────────────────────────────────────────────
function spawnBullet() {
  let side = floor(random(4));
  let bx, by;

  if      (side === 0) { bx = random(windowWidth); by = -10; }               // 위
  else if (side === 1) { bx = random(windowWidth); by = windowHeight + 10; } // 아래
  else if (side === 2) { bx = -10;                by = random(windowHeight); } // 왼쪽
  else                 { bx = windowWidth + 10;   by = random(windowHeight); } // 오른쪽

  // 플레이어 방향으로 조준 (약간 퍼짐)
  let px = sharedPos.px * windowWidth;
  let py = sharedPos.py * windowHeight;
  let angle = atan2(py - by, px - bx) + random(-0.3, 0.3);

  if (!sharedSignal.b1Bullets) sharedSignal.b1Bullets = [];
  sharedSignal.b1Bullets.push({
    x: bx,
    y: by,
    vx: cos(angle),
    vy: sin(angle),
    speed: 3,    // 일직선으로 일정 속도
    size: 14
  });
}

// ── 마우스 입력 처리 ──────────────────────────────────────────────────────
function mousePressedBulletMode(mx, my) {
  // 죽었거나 클리어했을 때만 버튼 활성화
  if (!sharedSignal.isDead && !sharedSignal.isSuccess) return;

  // 다시 하기 버튼 영역
  if (mx > windowWidth / 2 - 160 && mx < windowWidth / 2 - 20 &&
      my > windowHeight / 2 + 50 && my < windowHeight / 2 + 100) {
    if (partyIsHost()) {
      sharedSignal.isDead = false;
      sharedSignal.isSuccess = false;
    }
    bulletGameInitialized = false; // 다시 초기화 유도
    initBulletMode();
    return;
  }

  // 로비로 버튼 영역
  if (mx > windowWidth / 2 + 20 && mx < windowWidth / 2 + 160 &&
      my > windowHeight / 2 + 50 && my < windowHeight / 2 + 100) {
    bulletGameInitialized = false;
    sharedSignal.currentGameState = 4; // 스테이지 선택 화면으로
  }
}

// ── 게임 오버 화면 ────────────────────────────────────────────────────────
function drawBulletGameOver() {
  fill(0, 0, 0, 180);
  rect(0, 0, windowWidth, windowHeight);

  fill(255, 50, 50);
  textAlign(CENTER, CENTER);
  textSize(48);
  text("💀 게임 오버!", windowWidth / 2, windowHeight / 2 - 50);

  fill(255);
  textSize(24);
  text("탄막에 맞았습니다! 남탓 금지!!!", windowWidth / 2, windowHeight / 2 + 10);

  // 버튼들
  fill(255);
  rect(windowWidth / 2 - 160, windowHeight / 2 + 50, 140, 50, 10);
  fill(200);
  rect(windowWidth / 2 + 20, windowHeight / 2 + 50, 140, 50, 10);

  fill(0);
  textSize(20);
  text("🔄 다시 하기", windowWidth / 2 - 90, windowHeight / 2 + 75);
  text("🔙 스테이지 선택", windowWidth / 2 + 90, windowHeight / 2 + 75);
}

// ── 클리어 화면 ───────────────────────────────────────────────────────────
function drawBulletClear() {
  fill(255, 255, 255, 200);
  rect(0, 0, windowWidth, windowHeight);

  fill(50, 100, 255);
  textAlign(CENTER, CENTER);
  textSize(48);
  text("🎉 스테이지 클리어!", windowWidth / 2, windowHeight / 2 - 50);

  fill(0);
  textSize(24);
  text("훌륭한 협동입니다!", windowWidth / 2, windowHeight / 2 + 10);

  // 버튼들
  fill(200, 255, 200);
  rect(windowWidth / 2 - 160, windowHeight / 2 + 50, 140, 50, 10);
  fill(200);
  rect(windowWidth / 2 + 20, windowHeight / 2 + 50, 140, 50, 10);

  fill(0);
  textSize(20);
  text("🔄 다시 하기", windowWidth / 2 - 90, windowHeight / 2 + 75);
  text("🔙 스테이지 선택", windowWidth / 2 + 90, windowHeight / 2 + 75);
}