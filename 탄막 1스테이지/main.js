// =========================================================================
// main.js (에러 및 변수 미정의 버그 패치 완료 버전)
// =========================================================================

let sharedPos;    
let sharedSignal; 
let me;           
let participants; 

let myGameState = 1; 

const ROLES = ["W (위쪽 ⬆️)", "A (왼쪽 ⬅️)", "S (아래쪽 ⬇️)", "D (오른쪽 ➡️)"];
let MOVE_SPEED_X; 
let MOVE_SPEED_Y; 

const MAX_STAGES = 6;

let imgGrass;
let imgGrass2;
let imgForest;
let imgForest2;
let imgGrassPath;
let imgForestPath;

let wallPatterns = [];

function preload() {
  imgGrass = loadImage("초원_1.jpg");
  imgGrass2 = loadImage("초원_2.png");
  imgForest = loadImage("숲_1.jpg");
  imgForest2 = loadImage("숲_2.jpg");
  imgGrassPath = loadImage("초원_길.png");
  imgForestPath = loadImage("숲_길.png");

  partyConnect("wss://demoserver.p5party.org", "tori_coop_mega_project_v1", "main_room");
  
  sharedPos = partyLoadShared("position", { px: 0.125, py: 0.15625 });
  
  sharedSignal = partyLoadShared("signal", { 
    currentDir: "NONE",
    currentGameState: 1, 
    selectedMode: "MAZE",
    selectedStage: 0,
    isDead: false,     
    isSuccess: false,
    speedMode: "NORMAL",
    isPaused: false,
    breath: 100,
    thirst: 100,
    isReversed: false,
    stunTimer: 0,
    monsters: []
  });
  
  me = partyLoadMyShared({ role: -1 });
  participants = partyLoadParticipantShareds();
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  MOVE_SPEED_X = 0.003;
  MOVE_SPEED_Y = 0.003;

  for(let i = 0; i < ROWS * COLS; i++) {
    wallPatterns.push(Math.floor(Math.random() * 2));
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  if (myGameState !== sharedSignal.currentGameState) {
    myGameState = sharedSignal.currentGameState;
  }

  if (myGameState === 1) drawTitleScreen();
  else if (myGameState === 2) drawLobbyScreen();
  else if (myGameState === 3) drawModeSelectScreen(); 
  else if (myGameState === 4) drawStageSelectScreen();
  else if (myGameState === 5) {
    if (sharedSignal.selectedMode === "BULLET") {
      if (sharedSignal.selectedStage === 2) {
        drawBullet2ModeScreen();
      } else {
        drawBulletModeScreen(); // ← mode_bullet.js
      }
    } else {
      drawGameScreen();
    }
  }
}

function mousePressed() {
  let mx = mouseX;
  let my = mouseY;

  if (myGameState === 1) mousePressedTitle(mx, my);
  else if (myGameState === 2) mousePressedLobby(mx, my);
  else if (myGameState === 3) mousePressedModeSelect(mx, my);
  else if (myGameState === 4) mousePressedStage(mx, my);
  else if (myGameState === 5) { 
    if (sharedSignal.selectedMode === "BULLET") {
      if (sharedSignal.selectedStage === 2) {
        mousePressedBullet2Mode(mx, my);
      } else {
        mousePressedBulletMode(mx, my); // ← mode_bullet.js
      }
    } else {
      // ✅ 추가된 부분: 미로 모드일 때 클릭 이벤트 처리
      mousePressedGame(mx, my); 
    }
  }
}

function keyPressed() {
  if (myGameState === 5) {
    if (sharedSignal.selectedMode === "BULLET" && sharedSignal.selectedStage === 2) {
      return keyPressedBullet2Mode();
    }
    keyPressedGame();
  }
}