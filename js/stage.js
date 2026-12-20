// Side-scrolling Platformer Stage & Underground Engine for Kirby Agent 1

class StageScene {
  constructor(game, mainStageId = 1, subStageId = 1, isUnderground = false, options = {}) {
    this.game = game;
    this.mainStageId = mainStageId;
    this.subStageId = subStageId;
    this.isUnderground = isUnderground;
    this.isColosseum = Boolean(options.isColosseum);
    this.mode = this.isColosseum ? (options.colosseumMode || 'normal') : window.gameState.currentMode; // 'normal' or 'extra'
    this.colosseumRound = options.colosseumRound || 1;
    this.colosseumTotalRounds = options.colosseumTotalRounds || 1;

    // 스테이지 월드 크기 (스테이지 3, 4, 5는 12800, 콜로세움은 1000)
    if (this.isColosseum) {
      this.mapWidth = 1000;
    } else {
      this.mapWidth = (this.mainStageId === 3 || this.mainStageId === 4 || this.mainStageId === 5) ? 12800 : (isUnderground ? 3600 : 6400);
    }
    this.mapHeight = 625;
    this.groundY = 530;

    // 카메라
    this.camera = { x: 0, y: 0, width: 1000, height: 625 };
    this.screenShake = 0;

    // 스테이지 3 전용 눈 내리는 날씨 파티클
    this.snowflakes = [];
    if (this.mainStageId === 3) {
      for (let si = 0; si < 140; si++) {
        this.snowflakes.push({
          x: Math.random() * 1000,
          y: Math.random() * 625,
          r: 1.5 + Math.random() * 3.5,
          speed: 1.2 + Math.random() * 2.8,
          sway: Math.random() * Math.PI * 2,
          swaySpeed: 0.02 + Math.random() * 0.03,
          opacity: 0.4 + Math.random() * 0.55
        });
      }
    }

    // 커비 플레이어 상태
    this.kirby = {
      x: isUnderground ? 100 : 80,
      y: 400,
      width: 36,
      height: 36,
      vx: 0,
      vy: 0,
      speed: 4.8,
      facing: 1, // 1: 우, -1: 좌
      isGrounded: false,
      jumpCount: 0, // 0: 지면, 1: 1단 점프, 2: 2단 점프 완료 (무한 비행 금지)
      prevJumpPressed: false,
      isHovering: false,
      hoverFuel: 100,
      isSliding: false,
      slideTimer: 0,
      isAttacking: false,
      attackTimer: 0,
      isSpecial: false,
      specialTimer: 0,
      invulnerableTimer: 0,
      animTime: 0,
      isIceGuarding: false,
      iceGuardTimer: 0,
      // 스워드/커터/프리즈 특수 상태
      isSpinSlashing: false,
      spinSlashTimer: 0,
      spinSlashHitSet: null,
      isCutterSmashing: false,
      cutterSmashPhase: null,
      cutterSmashTimer: 0,
      cutterSmashHitSet: null,
      isFreezeDomeActive: false,
      freezeDomeTimer: 0,
      freezeDomeHitCooldown: 0,
      // 샌드 능력 상태
      isSandHandActive: false,
      sandHandTimer: 0,
      sandHandHitCooldown: 0,
      // 비틀 능력 상태
      isGigaHornDiving: false,
      gigaHornPhase: null,
      gigaHornTimer: 0,
      gigaHornHitSet: null,
      // 비눗방울 속박 상태 (보스 스크래치의 큰 비누방울)
      isTrappedInBubble: false,
      bubbleEscapeCount: 15, // 요구사항 1.2: 스페이스바를 15번 연속으로 누르면 탈출
      bubbleDamageTimer: 0,
      prevSpaceForBubble: false,
      // 얼음 박쥐 속박 상태 (피빨기 1초당 2 데미지, 공격키 5회 연타 탈출)
      isBittenByBat: false,
      batEscapeCount: 5,
      batDrainTimer: 0,
      batDrainDamageTimer: 0,
      attachedBat: null,
      prevAttackForBat: false,
      // 보스 전갈 파이톤 깨물어 삼키기 속박 상태 (요구사항 1.6: 1초당 1 데미지, 10초간 물림, 아무 키 15회 연타 탈출)
      isSwallowedByBoss: false,
      swallowEscapeCount: 15,
      swallowTimer: 0,
      swallowDamageTimer: 0,
      swallowingBoss: null,
      // 독 상태 (요구사항 1.2 & 2: 1초당 1 데미지, 중독은 중첩되지 않는다)
      poisonTimer: 0,
      poisonTickTimer: 0,
      takeDamage: (amount, knockback = true) => this.kirbyTakeDamage(amount, knockback)
    };

    // 지형 타일 및 플랫폼
    this.platforms = [];
    this.bombBlocks = [];
    this.enemies = [];
    this.frozenEnemies = [];
    this.projectiles = [];
    this.particles = [];
    this.clowns = []; // 매직 능력 필살기 1: 소환된 삐에로들
    this.solidWalls = []; // 막힌 길 (통과 불가 벽)
    this.destructibleWalls = []; // 칼질을 통해 다시 뚫어지는 길 (파괴 가능 블록)
    this.lastSafePos = { x: isUnderground ? 100 : 80, y: 480 }; // 떨어지기 이전 안전한 위치 기억

    this.cage = null; // 지하 또는 골에 위치한 웨이들 디 감옥
    this.goalDoor = null; // 서브 스테이지 클리어 문
    this.energyItems = []; // 에너지 회복 아이템 (스테이지당 3개)

    // 보스 (지상 끝 6400 길이의 대형 결전 아레나)
    this.boss = null;
    this.bossProjectiles = [];
    this.bossArenaLeft = 5250;
    this.bossArenaRight = 6350;

    // 보스 스크래치 전용 오브젝트 (씨앗에서 자란 덩굴들, 먹물 가림 타이머 등)
    this.scratchVines = [];
    this.inkBlindTimer = 0; // 5초간 화면의 1/3을 먹물로 가림

    // 스테이지 6(미래도시) 전용 궤도 폭격 상태
    this.orbitalTimer = 1800 + Math.floor(Math.random() * 1801); // 30초 ~ 60초 랜덤
    this.orbitalActive = false;
    this.orbitalRemainingToSpawn = 0;
    this.orbitalNextSpawnDelay = 0;
    this.orbitalBeams = [];
    this.orbitalExplosions = [];
    this.orbitalFlashTimer = 0;

    // 스테이지 4 전용 모래먼지 날씨 파티클
    this.sandParticles = [];
    if (this.mainStageId === 4) {
      for (let spi = 0; spi < 80; spi++) {
        this.sandParticles.push({
          x: Math.random() * 1000,
          y: Math.random() * 625,
          r: 1.2 + Math.random() * 2.5,
          speedX: 2.0 + Math.random() * 3.5,
          speedY: 0.2 + Math.random() * 0.8,
          opacity: 0.3 + Math.random() * 0.5
        });
      }
    }

    // 스테이지 4 샌드웜 재해 관리자 (영화 듄 샤이 훌루드: 경고 없이 팍하고 솟구쳐 삼킴, 화면 끝위까지 솟구침, 죽지 않음, 20~50초 랜덤 간격, 보스 등장 후 미출현)
    this.isKirbySwallowed = false;
    this.sandworm = {
      state: 'idle', // 'idle', 'warning', 'erupting'
      timer: Math.floor((20 + Math.random() * 30) * 60), // 20~50초 무작위 간격
      warningTimer: 0, // 0.5초 전조 징조 타이머 (30프레임)
      x: 0,
      y: this.groundY,
      frame: 0,
      eruptionH: 0,
      caughtKirby: false
    };

    // UI 엘리먼트 캐싱
    this.bubbleHud = document.getElementById('bubble-escape-hud');
    this.bubbleCountText = document.getElementById('bubble-count-text');
    this.bubbleProgressFill = document.getElementById('bubble-progress-fill');
    this.swallowHud = document.getElementById('swallow-escape-hud');
    this.swallowCountText = document.getElementById('swallow-count-text');
    this.swallowProgressFill = document.getElementById('swallow-progress-fill');
    this.inkCanvas = document.getElementById('inkCanvas');
    this.inkCtx = this.inkCanvas ? this.inkCanvas.getContext('2d') : null;

    // 현재 서브 스테이지에서 구출한 수 카운트
    this.stageRescuedCount = 0;

    this.initMap();
  }

  initMap() {
    this.platforms = [];
    this.bombBlocks = [];
    this.enemies = [];
    this.frozenEnemies = [];
    this.projectiles = [];
    this.particles = [];
    this.clowns = [];
    this.solidWalls = [];
    this.destructibleWalls = [];
    this.energyItems = [];
    this.scratchVines = [];
    this.inkBlindTimer = 0;
    if (this.inkCtx) this.inkCtx.clearRect(0, 0, 1000, 625);
    if (this.bubbleHud) this.bubbleHud.style.display = 'none';
    if (this.swallowHud) this.swallowHud.style.display = 'none';
    if (this.kirby) {
      this.kirby.isSwallowedByBoss = false;
      this.kirby.poisonTimer = 0;
    }

    if (this.isColosseum) {
      this.generateColosseumArena();
    } else if (this.isUnderground) {
      this.generateProceduralUnderground();
    } else {
      this.generateProceduralOverground(this.subStageId);
    }
  }

  // ==========================================
  // [콜로세움 전용 투기장 아레나 생성]
  // ==========================================
  generateColosseumArena() {
    this.mapWidth = 1000;
    this.bossArenaLeft = 30;
    this.bossArenaRight = 970;
    this.bossEngaged = false;

    // 바닥 플랫폼 (콜로세움 석재 바닥)
    this.platforms.push({ x: 0, y: this.groundY, w: 1000, h: 100, type: 'colosseum', tier: 1 });
    // 전술 공중 발판 (2층, 3층)
    this.platforms.push({ x: 140, y: 420, w: 200, h: 22, type: 'colosseum', tier: 2 });
    this.platforms.push({ x: 660, y: 420, w: 200, h: 22, type: 'colosseum', tier: 2 });
    this.platforms.push({ x: 390, y: 300, w: 220, h: 22, type: 'colosseum', tier: 3 });

    // 커비 시작 위치
    this.kirby.x = 130;
    this.kirby.y = this.groundY - 40;
    this.lastSafePos = { x: 130, y: this.groundY - 40 };

    // 선택된 스테이지 보스 소환
    const bx = 760;
    const by = 400;
    if (this.mainStageId === 1) {
      this.boss = new window.ClayBoss(bx, this.groundY - 95, this.mode);
    } else if (this.mainStageId === 2) {
      this.boss = new window.ScratchBoss(bx, this.groundY - 95, this.mode);
    } else if (this.mainStageId === 3) {
      this.boss = new window.WildBoss(bx, by, this.mode);
    } else if (this.mainStageId === 4) {
      this.boss = new window.ScorpionPythonBoss(bx, by, this.mode);
    } else if (this.mainStageId === 5) {
      this.boss = new window.ElementalBoss(bx, by, this.mode);
    } else if (this.mainStageId === 6) {
      this.boss = new window.RoboboBoss(bx, by, this.mode);
    }
  }

  // ==========================================
  // [절차적 지상 스테이지 매번 무작위 생성] (스테이지 1/2: 6400, 스테이지 3/4/5/6: 12800)
  // ==========================================
  generateProceduralOverground(subStageId) {
    const isStage3 = (this.mainStageId === 3);
    const isStage4 = (this.mainStageId === 4);
    const isStage5 = (this.mainStageId === 5);
    const isStage6 = (this.mainStageId === 6);
    const isLongStage = (isStage3 || isStage4 || isStage5 || isStage6);
    this.mapWidth = isLongStage ? 12800 : 6400;

    const groundType = isStage3 ? 'snow' : (isStage4 ? 'sand' : (isStage5 ? 'underground_rock' : (isStage6 ? 'future_city' : (this.mainStageId === 2 ? 'sand' : 'grass'))));
    const airType = isStage3 ? 'ice' : (isStage4 ? 'sandstone' : (isStage5 ? 'underground_rock' : (isStage6 ? 'future_city' : 'wood')));

    // 1. 서브 스테이지별 종착지 및 어드벤처 구역 설정
    const adventureEndX = isLongStage
      ? ((subStageId === 3) ? 11050 : 12000)
      : ((subStageId === 3) ? 5050 : 5800);

    // 2. 1단 바닥 (y=530) 및 구덩이(Pitfall) 무작위 생성
    // 시작 지점(0 ~ 750)은 항상 안전한 스폰 지대
    const groundPits = [];
    const pitCount = isLongStage
      ? ((subStageId === 3) ? 10 : 12)
      : ((subStageId === 2) ? 6 : (subStageId === 3 ? 4 : 5));
    const pitSegmentWidth = (adventureEndX - 900) / pitCount;

    for (let i = 0; i < pitCount; i++) {
      const segStart = 900 + i * pitSegmentWidth;
      const pitW = 200 + Math.floor(Math.random() * 85); // 200 ~ 285px
      const pitX = Math.floor(segStart + 80 + Math.random() * (pitSegmentWidth - pitW - 140));
      groundPits.push({ x: pitX, w: pitW });
    }

    // 구덩이 오름차순 정렬
    groundPits.sort((a, b) => a.x - b.x);

    // 구덩이 사이 바닥 플랫폼 생성
    let currentX = 0;
    groundPits.forEach(pit => {
      if (pit.x > currentX) {
        this.platforms.push({
          x: currentX,
          y: this.groundY,
          w: pit.x - currentX,
          h: 100,
          type: groundType,
          tier: 1
        });
      }
      // ★ 핵심 안전 장치: 모든 구덩이 위에는 반드시 건너갈 수 있는 2단(y=420) 공중 다리 플랫폼을 생성!
      const bridgeMargin = 60 + Math.floor(Math.random() * 30);
      this.platforms.push({
        x: pit.x - bridgeMargin,
        y: 420,
        w: pit.w + bridgeMargin * 2,
        h: 22,
        type: airType,
        tier: 2
      });

      currentX = pit.x + pit.w;
    });

    // 어드벤처 종료 지점까지 마지막 바닥 플랫폼
    if (adventureEndX > currentX) {
      this.platforms.push({
        x: currentX,
        y: this.groundY,
        w: adventureEndX - currentX,
        h: 100,
        type: groundType,
        tier: 1
      });
    }

    // 3. 4단 구조 공중 발판들 (Tier 2, 3, 4) 무작위 분산 배치
    // Tier 2 (y=420) 중간 연결 발판
    const t2Count = isLongStage ? 16 : (7 + Math.floor(Math.random() * 3));
    const t2Step = (adventureEndX - 400) / t2Count;
    for (let i = 0; i < t2Count; i++) {
      const px = Math.floor(350 + i * t2Step + (Math.random() - 0.5) * 80);
      const pw = 200 + Math.floor(Math.random() * 100);
      const overlapsBridge = groundPits.some(p => Math.abs(px - p.x) < 120);
      if (!overlapsBridge) {
        this.platforms.push({ x: px, y: 420, w: pw, h: 22, type: airType, tier: 2 });
      }
    }

    // Tier 3 (y=310) 중간 테라스 발판
    const t3Count = isLongStage ? 20 : (9 + Math.floor(Math.random() * 3));
    const t3Step = (adventureEndX - 500) / t3Count;
    for (let i = 0; i < t3Count; i++) {
      const px = Math.floor(450 + i * t3Step + (Math.random() - 0.5) * 90);
      const pw = 220 + Math.floor(Math.random() * 90);
      this.platforms.push({ x: px, y: 310, w: pw, h: 22, type: airType, tier: 3 });
    }

    // Tier 4 (y=200) 고공 상공 비행길 발판
    const t4Count = isLongStage ? 16 : (7 + Math.floor(Math.random() * 3));
    const t4Step = (adventureEndX - 700) / t4Count;
    for (let i = 0; i < t4Count; i++) {
      const px = Math.floor(650 + i * t4Step + (Math.random() - 0.5) * 100);
      const pw = 260 + Math.floor(Math.random() * 100);
      this.platforms.push({ x: px, y: 200, w: pw, h: 22, type: airType, tier: 4 });
    }

    // 4. 막힌 길 (Solid Wall) 무작위 생성 (내구도 30)
    const solidWallConfigs = isLongStage ? [
      { x: 1800 + Math.floor(Math.random() * 300), tier: 1 },
      { x: 3800 + Math.floor(Math.random() * 350), tier: 2 },
      { x: 5600 + Math.floor(Math.random() * 300), tier: 1 },
      { x: 7400 + Math.floor(Math.random() * 350), tier: 2 },
      { x: 9200 + Math.floor(Math.random() * 300), tier: 1 },
      { x: 10400 + Math.floor(Math.random() * 300), tier: 1 }
    ] : [
      { x: 1550 + Math.floor(Math.random() * 300), tier: 1 },
      { x: 3250 + Math.floor(Math.random() * 350), tier: (Math.random() < 0.5 ? 1 : 2) },
      { x: 4550 + Math.floor(Math.random() * 300), tier: 1 }
    ];

    solidWallConfigs.forEach(cfg => {
      const wx = cfg.x;
      const inPit = groundPits.some(p => wx >= p.x - 40 && wx <= p.x + p.w + 40);
      if (!inPit) {
        const wy = (cfg.tier === 2) ? 315 : 425;
        this.solidWalls.push({
          x: wx,
          y: wy,
          w: 40,
          h: 105,
          color: isStage3 ? '#1e293b' : ['#475569', '#334155', '#1e293b'][Math.floor(Math.random() * 3)],
          hp: 30,
          maxHp: 30,
          isBroken: false
        });
      }
    });

    // 5. 칼질로 다시 뚫어지는 길 (Destructible Wall) 무작위 생성
    const destWallXs = isLongStage ? [
      850 + Math.floor(Math.random() * 200),
      1600 + Math.floor(Math.random() * 250),
      2700 + Math.floor(Math.random() * 250),
      3600 + Math.floor(Math.random() * 250),
      4800 + Math.floor(Math.random() * 250),
      5900 + Math.floor(Math.random() * 250),
      7000 + Math.floor(Math.random() * 250),
      8200 + Math.floor(Math.random() * 250),
      9500 + Math.floor(Math.random() * 250),
      10500 + Math.floor(Math.random() * 200)
    ] : [
      650 + Math.floor(Math.random() * 200),
      1200 + Math.floor(Math.random() * 250),
      2150 + Math.floor(Math.random() * 250),
      2850 + Math.floor(Math.random() * 250),
      3950 + Math.floor(Math.random() * 250),
      4850 + Math.floor(Math.random() * 200)
    ];

    destWallXs.forEach((dwx, idx) => {
      const inPit = groundPits.some(p => dwx >= p.x - 30 && dwx <= p.x + p.w + 30);
      if (!inPit) {
        const tierChoice = idx % 3;
        const dwy = tierChoice === 0 ? 430 : (tierChoice === 1 ? 310 : 200);
        const dwh = tierChoice === 0 ? 100 : 110;
        this.destructibleWalls.push({
          x: dwx,
          y: dwy,
          w: 40,
          h: dwh,
          hp: 2,
          maxHp: 2,
          isBroken: false
        });
      }
    });

    // 6. 비밀 지하 입구 폭탄 블록 무작위 배치
    const bombX = isLongStage
      ? (4200 + Math.floor(Math.random() * 2500))
      : (2200 + Math.floor(Math.random() * 900));
    this.bombBlocks.push({
      x: bombX,
      y: this.groundY - 32,
      w: 64,
      h: 32,
      isExploded: false,
      isOpenHole: false
    });
    // 폭탄 블록 앞을 가로막는 수호 파괴벽 배치
    this.destructibleWalls.push({
      x: bombX - 70,
      y: 430,
      w: 40,
      h: 100,
      hp: 2,
      maxHp: 2,
      isBroken: false
    });

    // 7. 서브 스테이지 3 보스전 vs 1, 2 골 지점 구성
    if (subStageId === 3) {
      if (isLongStage) {
        // [스테이지 3 & 4 보스: 장거리 아레나] (11250 ~ 12800)
        this.platforms.push({ x: 11020, y: 420, w: 260, h: 22, type: airType, tier: 2 });
        this.solidWalls.push({
          x: 11200,
          y: 425,
          w: 40,
          h: 105,
          color: isStage4 ? '#78350f' : '#0f172a',
          hp: 30,
          maxHp: 30,
          isBroken: false
        });

        // 보스 결투장 연속 지면
        this.platforms.push({ x: 11250, y: this.groundY, w: 1550, h: 100, type: groundType, tier: 1 });

        // 보스전 공중 전술 발판들 (보스가 아래로 여유롭게 지나다닐 수 있는 높이)
        this.platforms.push({ x: 11480, y: 410, w: 190, h: 22, type: airType, tier: 2 });
        this.platforms.push({ x: 11850, y: 300, w: 220, h: 22, type: airType, tier: 3 });
        this.platforms.push({ x: 12220, y: 410, w: 190, h: 22, type: airType, tier: 2 });

        // 보스 스폰 (스테이지 3: 와일드, 스테이지 4: 전갈 파이톤, 스테이지 5: 엘리멘탈, 스테이지 6: 로보보)
        this.bossArenaLeft = 11250;
        this.bossArenaRight = 12700;
        if (isStage6) {
          this.boss = new window.RoboboBoss(11900, 400, this.mode);
        } else if (isStage5) {
          this.boss = new window.ElementalBoss(11900, 400, this.mode);
        } else if (isStage4) {
          this.boss = new window.ScorpionPythonBoss(11900, 400, this.mode);
        } else {
          this.boss = new window.WildBoss(11900, 400, this.mode);
        }

        this.goalDoor = {
          x: 12680,
          y: this.groundY - 80,
          w: 60,
          h: 80,
          isLocked: true
        };
      } else {
        // 보스 아레나 앞 성문 해자 구덩이 (5050 ~ 5250)
        this.platforms.push({ x: 5020, y: 420, w: 260, h: 22, type: 'wood', tier: 2 });
        this.solidWalls.push({
          x: 5200,
          y: 425,
          w: 40,
          h: 105,
          color: '#1e293b',
          hp: 30,
          maxHp: 30,
          isBroken: false
        });

        // 보스 결투장 (5250 ~ 6400) 연속 지면
        this.platforms.push({ x: 5250, y: this.groundY, w: 1150, h: 100, type: (this.mainStageId === 2 ? 'sand' : 'grass'), tier: 1 });

        // 보스전 공중 전술 발판들
        this.platforms.push({ x: 5460 + Math.floor(Math.random() * 40), y: 420, w: 180, h: 22, type: 'wood', tier: 2 });
        this.platforms.push({ x: 5750 + Math.floor(Math.random() * 40), y: 310, w: 200, h: 22, type: 'wood', tier: 3 });
        this.platforms.push({ x: 6040 + Math.floor(Math.random() * 40), y: 420, w: 180, h: 22, type: 'wood', tier: 2 });

        // 보스 스폰 (스테이지 1: 클레이, 스테이지 2: 스크래치)
        this.bossArenaLeft = 5250;
        this.bossArenaRight = 6350;
        if (this.mainStageId === 2) {
          this.boss = new window.ScratchBoss(5850, 400, this.mode);
        } else {
          this.boss = new window.ClayBoss(5850, 400, this.mode);
        }

        this.goalDoor = {
          x: 6280,
          y: this.groundY - 80,
          w: 60,
          h: 80,
          isLocked: true
        };
      }
    } else {
      // 서브 스테이지 1 및 2: 골 구역
      const goalPlatformX = isLongStage ? 12000 : 5800;
      const goalPlatformW = isLongStage ? 800 : 600;
      this.platforms.push({ x: goalPlatformX, y: this.groundY, w: goalPlatformW, h: 100, type: groundType, tier: 1 });

      const captiveCount = (subStageId === 2) ? 2 : 3;
      const cageX = isLongStage ? 12350 : 6050;
      this.cage = {
        x: cageX,
        y: this.groundY - 70,
        w: 70,
        h: 70,
        hp: 4,
        waddleCount: captiveCount,
        isOpened: false
      };

      const doorX = isLongStage ? 12650 : 6250;
      this.goalDoor = {
        x: doorX,
        y: this.groundY - 80,
        w: 60,
        h: 80,
        isLocked: false
      };
    }

    // 8. 적 몬스터 동적 무작위 배치
    const validPlatforms = this.platforms.filter(p => p.w >= 140 && p.x >= 350 && p.x <= adventureEndX);
    const totalEnemies = isLongStage
      ? (32 + Math.floor(Math.random() * 6))
      : (16 + Math.floor(Math.random() * 5));

    if (isStage3) {
      // [스테이지 3: 블리자드 꽁꽁 몹 배치]
      // 12,800px 전체 구간(0 ~ adventureEndX)을 10개 구역으로 균등 분할하여
      // 길어진 구간(6,000 ~ 12,800px)을 포함한 모든 영역에 몹들이 빽빽하고 고르게 등장하도록 배치!
      const zoneCount = 10;
      const zoneStep = (adventureEndX - 600) / zoneCount;

      for (let z = 0; z < zoneCount; z++) {
        const zoneStart = 600 + z * zoneStep;
        const zoneEnd = zoneStart + zoneStep;

        // 구역 내 유효 발판 탐색
        const zonePlatforms = this.platforms.filter(p =>
          p.w >= 100 && p.x + p.w / 2 >= zoneStart && p.x + p.w / 2 <= zoneEnd
        );

        // 구역당 지상 몹(펭귄, 범고래) 3~4마리 배치
        const groundMobCount = 3 + Math.floor(Math.random() * 2);
        for (let g = 0; g < groundMobCount; g++) {
          const mType = (Math.random() < 0.55) ? 'penguin' : 'orca';
          if (zonePlatforms.length > 0) {
            const p = zonePlatforms[Math.floor(Math.random() * zonePlatforms.length)];
            const ex = Math.floor(p.x + 20 + Math.random() * Math.max(20, p.w - 40));
            const ey = p.y - 36;
            this.enemies.push(this.createEnemy(ex, ey, mType));
          } else {
            const ex = Math.floor(zoneStart + 50 + Math.random() * (zoneStep - 100));
            this.enemies.push(this.createEnemy(ex, this.groundY - 36, mType));
          }
        }

        // 구역당 공중 비행 얼음 박쥐 1~2마리 배치
        const batCount = 1 + (Math.random() < 0.6 ? 1 : 0);
        for (let b = 0; b < batCount; b++) {
          const batX = Math.floor(zoneStart + 50 + Math.random() * (zoneStep - 100));
          const batY = 140 + Math.floor(Math.random() * 220);
          this.enemies.push(this.createEnemy(batX, batY, 'ice_bat'));
        }
      }

      // 덥석덥석물고기 3마리: 초반부, 중반부(길어진 구간), 후반부(길어진 구간)에 1마리씩 정확히 배치
      const chompPositions = [
        { x: 2600 + Math.floor(Math.random() * 400), y: 420 - 36 },
        { x: 6800 + Math.floor(Math.random() * 500), y: this.groundY - 36 },
        { x: 9800 + Math.floor(Math.random() * 500), y: 310 - 36 }
      ];
      chompPositions.forEach(pos => {
        this.enemies.push(this.createEnemy(pos.x, pos.y, 'chomp_fish'));
      });
    } else if (this.mainStageId === 6) {
      // [스테이지 6: 미래도시 몹 배치 - 드론, 소드, 닌드로이드]
      const isExtra = (this.mode === 'extra');
      const zoneCount = 12;
      const zoneStep = (adventureEndX - 600) / zoneCount;
      const mobsPerZone = isExtra ? (4 + Math.floor(Math.random() * 2)) : 3;
      const cityMobTypes = ['drone', 'sword_mob', 'nindroid'];

      let mobIdx = 0;
      for (let z = 0; z < zoneCount; z++) {
        const zoneStart = 600 + z * zoneStep;
        const zoneEnd = zoneStart + zoneStep;
        const zonePlatforms = this.platforms.filter(p =>
          p.w >= 90 && p.x + p.w / 2 >= zoneStart && p.x + p.w / 2 <= zoneEnd
        );

        for (let m = 0; m < mobsPerZone; m++) {
          const chosenType = cityMobTypes[mobIdx % cityMobTypes.length];
          mobIdx++;
          if (chosenType === 'drone') {
            const dx = Math.floor(zoneStart + 40 + Math.random() * (zoneStep - 80));
            const dy = 140 + Math.floor(Math.random() * 180);
            this.enemies.push(this.createEnemy(dx, dy, 'drone'));
          } else if (zonePlatforms.length > 0 && Math.random() < 0.55) {
            const p = zonePlatforms[Math.floor(Math.random() * zonePlatforms.length)];
            const ex = Math.floor(p.x + 20 + Math.random() * Math.max(20, p.w - 40));
            const ey = p.y - 40;
            this.enemies.push(this.createEnemy(ex, ey, chosenType));
          } else {
            const ex = Math.floor(zoneStart + 30 + Math.random() * (zoneStep - 60));
            this.enemies.push(this.createEnemy(ex, this.groundY - 40, chosenType));
          }
        }
      }
    } else if (this.mainStageId === 5) {
      // [스테이지 5: 땅속의 시련 몹 배치 - 두더지, 샌드웜 새끼, 다이아몬드]
      const isExtra = (this.mode === 'extra');
      const zoneCount = 12;
      const zoneStep = (adventureEndX - 600) / zoneCount;
      const mobsPerZone = isExtra ? (4 + Math.floor(Math.random() * 2)) : 3;
      const caveMobTypes = ['mole_mob', 'baby_sandworm_mob', 'diamond_mob'];

      let mobIdx = 0;
      for (let z = 0; z < zoneCount; z++) {
        const zoneStart = 600 + z * zoneStep;
        const zoneEnd = zoneStart + zoneStep;
        const zonePlatforms = this.platforms.filter(p =>
          p.w >= 90 && p.x + p.w / 2 >= zoneStart && p.x + p.w / 2 <= zoneEnd
        );

        for (let m = 0; m < mobsPerZone; m++) {
          const chosenType = caveMobTypes[mobIdx % caveMobTypes.length];
          mobIdx++;
          if (zonePlatforms.length > 0 && Math.random() < 0.55) {
            const p = zonePlatforms[Math.floor(Math.random() * zonePlatforms.length)];
            const ex = Math.floor(p.x + 20 + Math.random() * Math.max(20, p.w - 40));
            const ey = p.y - 36;
            this.enemies.push(this.createEnemy(ex, ey, chosenType));
          } else {
            const ex = Math.floor(zoneStart + 30 + Math.random() * (zoneStep - 60));
            this.enemies.push(this.createEnemy(ex, this.groundY - 36, chosenType));
          }
        }
      }
    } else if (this.mainStageId === 4) {
      // [스테이지 4: 사막의 길 몹 배치 - 스네이크, 작은 전갈, 선인장]
      // 요구사항 2: 사막 스테이지 길이를 2배(12800)로 늘리고 몹 출현 빈도도 2배, 엑스트라 모드는 3배!
      const isExtra = (this.mode === 'extra');
      const zoneCount = 12;
      const zoneStep = (adventureEndX - 600) / zoneCount;
      // 노말 모드는 기존 대비 2배 (구역당 3마리 = 총 36~40마리), 엑스트라 모드는 지금의 3배 (구역당 4~5마리 = 총 52~60마리)!
      const mobsPerZone = isExtra ? (4 + Math.floor(Math.random() * 2)) : (3 + (Math.random() < 0.35 ? 1 : 0));
      const desertMobTypes = ['snake', 'small_scorpion', 'cactus'];

      let mobIdx = 0;
      for (let z = 0; z < zoneCount; z++) {
        const zoneStart = 600 + z * zoneStep;
        const zoneEnd = zoneStart + zoneStep;

        const zonePlatforms = this.platforms.filter(p =>
          p.w >= 90 && p.x + p.w / 2 >= zoneStart && p.x + p.w / 2 <= zoneEnd
        );

        for (let m = 0; m < mobsPerZone; m++) {
          const chosenType = desertMobTypes[mobIdx % desertMobTypes.length];
          mobIdx++;
          if (zonePlatforms.length > 0 && Math.random() < 0.55) {
            const p = zonePlatforms[Math.floor(Math.random() * zonePlatforms.length)];
            const ex = Math.floor(p.x + 20 + Math.random() * Math.max(20, p.w - 40));
            const ey = p.y - 36;
            this.enemies.push(this.createEnemy(ex, ey, chosenType));
          } else {
            const ex = Math.floor(zoneStart + 30 + Math.random() * (zoneStep - 60));
            this.enemies.push(this.createEnemy(ex, this.groundY - 36, chosenType));
          }
        }
      }
    } else if (this.mainStageId === 2) {
      // 첨벙첨벙 해수욕장 몹 배치
      const beachMobTypes = ['laser_mob', 'squid_mob', 'fish_mob'];
      for (let i = 0; i < totalEnemies; i++) {
        const chosenType = beachMobTypes[i % beachMobTypes.length];
        if (chosenType === 'fish_mob' && i % 2 === 0) {
          const flyX = 600 + Math.floor(Math.random() * (adventureEndX - 700));
          const flyY = 220 + Math.floor(Math.random() * 160);
          this.enemies.push(this.createEnemy(flyX, flyY, 'fish_mob'));
        } else if (validPlatforms.length > 0) {
          const p = validPlatforms[Math.floor(Math.random() * validPlatforms.length)];
          const ex = Math.floor(p.x + 30 + Math.random() * (p.w - 60));
          const ey = p.y - 36;
          this.enemies.push(this.createEnemy(ex, ey, chosenType));
        }
      }
    } else {
      const groundTypes = ['blade_knight', 'waddle_doo', 'slime', 'beetle'];
      for (let i = 0; i < totalEnemies; i++) {
        const isFly = (i % 3 === 0);
        if (isFly) {
          const flyX = 600 + Math.floor(Math.random() * (adventureEndX - 700));
          const flyY = 140 + Math.floor(Math.random() * 200);
          this.enemies.push(this.createEnemy(flyX, flyY, (i % 2 === 0 ? 'bronto_burt' : 'bat')));
        } else if (validPlatforms.length > 0) {
          const p = validPlatforms[Math.floor(Math.random() * validPlatforms.length)];
          const ex = Math.floor(p.x + 30 + Math.random() * (p.w - 60));
          const ey = p.y - 36;
          const gType = groundTypes[Math.floor(Math.random() * groundTypes.length)];
          this.enemies.push(this.createEnemy(ex, ey, gType));
        }
      }
    }

    // 9. 에너지 회복 아이템 3개 무작위 배치 (요구사항: 공격 시 에너지가 10만큼 찬다)
    this.energyItems = [];
    const itemZones = [
      { minX: 1100, maxX: 2100 },
      { minX: 2500, maxX: 3700 },
      { minX: 4000, maxX: (subStageId === 3 ? 5000 : 5500) }
    ];

    itemZones.forEach((zone, idx) => {
      const candidates = this.platforms.filter(p =>
        p.w >= 120 && p.x + p.w / 2 >= zone.minX && p.x + p.w / 2 <= zone.maxX
      );
      if (candidates.length > 0) {
        const airPlatforms = candidates.filter(p => p.tier && p.tier > 1);
        const chosen = (airPlatforms.length > 0)
          ? airPlatforms[Math.floor(Math.random() * airPlatforms.length)]
          : candidates[Math.floor(Math.random() * candidates.length)];

        this.energyItems.push({
          id: `energy_item_${idx}`,
          x: Math.floor(chosen.x + chosen.w / 2 - 16),
          y: chosen.y - 36,
          w: 32,
          h: 32,
          healAmount: 10,
          isCollected: false,
          animTime: Math.random() * 10
        });
      } else {
        this.energyItems.push({
          id: `energy_item_${idx}`,
          x: Math.floor(zone.minX + 200),
          y: this.groundY - 36,
          w: 32,
          h: 32,
          healAmount: 10,
          isCollected: false,
          animTime: Math.random() * 10
        });
      }
    });
  }

  // ==========================================
  // [절차적 지하 스테이지 매번 무작위 생성] (길이 3600, 4단 동굴 암석 발판 및 결정 벽 무작위)
  // ==========================================
  generateProceduralUnderground() {
    this.mapWidth = 3600;

    // 1. 지하 암석 바닥 및 심연 균열 구덩이 2~3개 무작위 생성
    const pitCount = 2 + Math.floor(Math.random() * 2);
    const pits = [];
    const step = (3000 - 800) / pitCount;
    for (let i = 0; i < pitCount; i++) {
      const pw = 220 + Math.floor(Math.random() * 80);
      const px = Math.floor(800 + i * step + 80 + Math.random() * (step - pw - 120));
      pits.push({ x: px, w: pw });
    }
    pits.sort((a, b) => a.x - b.x);

    let curX = 0;
    pits.forEach(pit => {
      if (pit.x > curX) {
        this.platforms.push({ x: curX, y: this.groundY, w: pit.x - curX, h: 100, type: 'ground', tier: 1 });
      }
      this.platforms.push({ x: pit.x - 50, y: 420, w: pit.w + 100, h: 22, type: 'rock', tier: 2 });
      curX = pit.x + pit.w;
    });
    if (curX < 3600) {
      this.platforms.push({ x: curX, y: this.groundY, w: 3600 - curX, h: 100, type: 'ground', tier: 1 });
    }

    // 2. 동굴 암석 발판 (Tier 2, 3, 4)
    for (let i = 0; i < 6; i++) {
      this.platforms.push({
        x: 350 + i * 500 + Math.floor((Math.random() - 0.5) * 80),
        y: 420,
        w: 220 + Math.floor(Math.random() * 80),
        h: 22,
        type: 'rock',
        tier: 2
      });
    }
    for (let i = 0; i < 5; i++) {
      this.platforms.push({
        x: 550 + i * 550 + Math.floor((Math.random() - 0.5) * 80),
        y: 310,
        w: 240 + Math.floor(Math.random() * 80),
        h: 22,
        type: 'rock',
        tier: 3
      });
    }
    for (let i = 0; i < 4; i++) {
      this.platforms.push({
        x: 800 + i * 650 + Math.floor((Math.random() - 0.5) * 80),
        y: 200,
        w: 280 + Math.floor(Math.random() * 80),
        h: 22,
        type: 'rock',
        tier: 4
      });
    }

    // 3. 지하 동굴 차단 고체 벽 (2개, 요구사항: 딱 한 층짜리 105px, 30 공격 시 파괴)
    const wall1X = 1400 + Math.floor(Math.random() * 300);
    const wall2X = 2600 + Math.floor(Math.random() * 300);
    this.solidWalls.push({ x: wall1X, y: 425, w: 36, h: 105, color: '#1e293b', hp: 30, maxHp: 30, isBroken: false });
    this.solidWalls.push({ x: wall2X, y: 425, w: 36, h: 105, color: '#1e293b', hp: 30, maxHp: 30, isBroken: false });

    // 4. 칼질로 파괴되는 신비한 결정 벽 (4~5개)
    const crystalXs = [900, 1800, 2400, 3100];
    crystalXs.forEach((cx, idx) => {
      this.destructibleWalls.push({
        x: cx + Math.floor(Math.random() * 150),
        y: (idx % 2 === 0 ? 430 : 310),
        w: 36,
        h: (idx % 2 === 0 ? 100 : 110),
        hp: 2,
        maxHp: 2,
        isBroken: false
      });
    });

    // 5. 지하 몬스터 배치 (10~14마리)
    // 스테이지 2(첨벙첨벙 해수욕장) 지하에서는 해수욕장 전용 몹 3종 스폰!
    const undergroundValidPlatforms = this.platforms.filter(p => p.w >= 140 && p.x >= 300 && p.x <= 3200);
    const isBeachUnder = (this.mainStageId === 2);
    const isDesertUnder = (this.mainStageId === 4);
    const isCaveUnder = (this.mainStageId === 5);

    for (let i = 0; i < 12; i++) {
      if (isCaveUnder) {
        // 땅속의 시련 지하: 두더지 / 샌드웜 새끼 / 다이아몬드
        const caveTypes = ['mole_mob', 'baby_sandworm_mob', 'diamond_mob'];
        if (undergroundValidPlatforms.length > 0) {
          const p = undergroundValidPlatforms[Math.floor(Math.random() * undergroundValidPlatforms.length)];
          const ex = Math.floor(p.x + 30 + Math.random() * Math.max(10, p.w - 60));
          const ey = p.y - 36;
          this.enemies.push(this.createEnemy(ex, ey, caveTypes[i % caveTypes.length]));
        }
      } else if (isDesertUnder) {
        // 사막의 길 지하: 스네이크 / 작은 전갈 / 선인장
        const desertTypes = ['snake', 'small_scorpion', 'cactus'];
        if (undergroundValidPlatforms.length > 0) {
          const p = undergroundValidPlatforms[Math.floor(Math.random() * undergroundValidPlatforms.length)];
          const ex = Math.floor(p.x + 30 + Math.random() * Math.max(10, p.w - 60));
          const ey = p.y - 36;
          this.enemies.push(this.createEnemy(ex, ey, desertTypes[i % desertTypes.length]));
        }
      } else if (isBeachUnder) {
        // 첨벙첨벙 해수욕장 지하: 레이저 몹 / 촉수 오징어 / 물고기 몹
        const beachTypes = ['laser_mob', 'squid_mob', 'fish_mob'];
        if (i % 3 === 0) {
          // 물고기 몹은 공중에도 배치
          const flyX = 500 + i * 200 + Math.floor(Math.random() * 100);
          const flyY = 160 + Math.floor(Math.random() * 130);
          this.enemies.push(this.createEnemy(flyX, flyY, 'fish_mob'));
        } else if (undergroundValidPlatforms.length > 0) {
          const p = undergroundValidPlatforms[Math.floor(Math.random() * undergroundValidPlatforms.length)];
          const ex = Math.floor(p.x + 30 + Math.random() * (p.w - 60));
          const ey = p.y - 36;
          this.enemies.push(this.createEnemy(ex, ey, beachTypes[i % beachTypes.length]));
        }
      } else {
        // 네이쳐 가든 지하: 박쥐 / 비틀 / 슬라임
        if (i % 2 === 0) {
          this.enemies.push(this.createEnemy(500 + i * 220 + Math.floor(Math.random() * 80), 160 + Math.floor(Math.random() * 140), 'bat'));
        } else if (undergroundValidPlatforms.length > 0) {
          const p = undergroundValidPlatforms[Math.floor(Math.random() * undergroundValidPlatforms.length)];
          const ex = Math.floor(p.x + 30 + Math.random() * (p.w - 60));
          const ey = p.y - 36;
          this.enemies.push(this.createEnemy(ex, ey, (i % 4 === 1 ? 'beetle' : 'slime')));
        }
      }
    }


    // 6. 지하 에너지 회복 아이템 3개 무작위 배치 (공격 시 +10 회복)
    const underZones = [
      { minX: 600, maxX: 1200 },
      { minX: 1500, maxX: 2200 },
      { minX: 2500, maxX: 3200 }
    ];
    underZones.forEach((zone, idx) => {
      const candidates = this.platforms.filter(p =>
        p.w >= 120 && p.x + p.w / 2 >= zone.minX && p.x + p.w / 2 <= zone.maxX
      );
      if (candidates.length > 0) {
        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
        this.energyItems.push({
          id: `under_energy_item_${idx}`,
          x: Math.floor(chosen.x + chosen.w / 2 - 16),
          y: chosen.y - 36,
          w: 32,
          h: 32,
          healAmount: 10,
          isCollected: false,
          animTime: Math.random() * 10
        });
      }
    });

    // 7. 지하 끝자락 (x=3380) 감옥
    const captiveCount = (this.subStageId === 2) ? 3 : 2;
    this.cage = {
      x: 3380,
      y: this.groundY - 70,
      w: 70,
      h: 70,
      hp: 4,
      waddleCount: captiveCount,
      isOpened: false
    };
  }

  // 레거시 빌더 호환성 유지용 래퍼
  buildStage1_1() { this.generateProceduralOverground(1); }
  buildStage1_2() { this.generateProceduralOverground(2); }
  buildStage1_3() { this.generateProceduralOverground(3); }
  buildUndergroundStage() { this.generateProceduralUnderground(); }

  createEnemy(x, y, type, scale = 1) {
    // 요구사항: 기본 몹 에너지는 2, 공격력 2
    let hp = 2;
    let speed = (this.mode === 'extra') ? 2.4 : 1.8;
    let width = 34;
    let height = 34;
    let color = '#ef4444';
    let attackPower = 2;
    const isFlying = (type === 'bronto_burt' || type === 'bat' || type === 'ice_bat' || type === 'chomp_fish' || type === 'drone');

    if (type === 'blade_knight') {
      speed = (this.mode === 'extra') ? 2.8 : 2.0;
      color = '#3b82f6';
    } else if (type === 'laser_mob') {
      // 1. 레이져 몹: 에너지 5, 부딪히면 공격력 1, 원거리 레이저 3
      hp = 5;
      attackPower = 1;
      color = '#06b6d4';
      speed = (this.mode === 'extra') ? 2.1 : 1.6;
    } else if (type === 'squid_mob') {
      // 2. 촉수 오징어: 에너지 5, 부딪히면 공격력 1, 전방 촉수 공격력 3
      hp = 5;
      attackPower = 1;
      color = '#ec4899';
      speed = (this.mode === 'extra') ? 2.5 : 1.9;
    } else if (type === 'fish_mob') {
      // 3. 물고기 몹: 에너지 3, 부딪히면 공격력 1, 꼬리 후려치기 공격력 4
      hp = 3;
      attackPower = 1;
      color = '#f97316';
      speed = (this.mode === 'extra') ? 2.7 : 2.0;
    } else if (type === 'penguin') {
      // [스테이지 3 몹 1] 펭귄: 체력 4, 부리 찍기 공격력 3, 발판 이동 및 점프/층간이동
      hp = 4;
      attackPower = 3;
      color = '#1e3a8a';
      speed = (this.mode === 'extra') ? 2.4 : 1.9;
      width = 38;
      height = 40;
    } else if (type === 'orca') {
      // [스테이지 3 몹 2] 범고래: 체력 3, 물어뜯기 공격력 5, 돌고래 점프로 폴짝폴짝
      hp = 3;
      attackPower = 5;
      color = '#0f172a';
      speed = (this.mode === 'extra') ? 3.0 : 2.4;
      width = 46;
      height = 34;
    } else if (type === 'ice_bat') {
      // [스테이지 3 몹 3] 얼음 박쥐: 체력 5, 1초당 2 데미지 흡혈(3초), 비행 이동
      hp = 5;
      attackPower = 2;
      color = '#0284c7';
      speed = (this.mode === 'extra') ? 2.6 : 2.0;
      width = 34;
      height = 30;
    } else if (type === 'chomp_fish') {
      // [스테이지 3 몹 4] 덥석덥석물고기: 체력 6, 물어뜯기 공격력 5, 직진 대쉬, 벽 파괴, 층간이동, 피아구분없는 공격
      hp = 6;
      attackPower = 5;
      color = '#0369a1';
      speed = (this.mode === 'extra') ? 5.2 : 4.4;
      width = 54;
      height = 36;
    } else if (type === 'snake') {
      // [스테이지 4 몹 1] 스네이크: 에너지 5, 입으로 문다. 기본 공격력 3 (스케치 4번)
      hp = 5;
      attackPower = 3;
      color = '#22c55e';
      speed = (this.mode === 'extra') ? 2.5 : 1.9;
      width = 40;
      height = 30;
    } else if (type === 'small_scorpion') {
      // [스테이지 4 몹 2] 작은 전갈: 에너지 4, 독침 공격을 받으면 데미지 1짜리 3초간 중독 공격, 중독은 중첩되지 않는다 (스케치 3번)
      hp = 4;
      attackPower = 1;
      color = '#ea580c';
      speed = (this.mode === 'extra') ? 2.3 : 1.7;
      width = 38;
      height = 34;
    } else if (type === 'cactus') {
      // [스테이지 4 몹 3] 선인장: 선인장 가시를 사방으로 쏜다. 공격력 3. 카피능력 아머를 사용하면 공격력 1만 들어온다 (스케치 2번)
      hp = 5;
      attackPower = 3;
      color = '#15803d';
      speed = 0.5; // 거점 방어형
      width = 36;
      height = 44;
    } else if (type === 'mole_mob') {
      // [스테이지 5 몹 1] 두더지: 체력 4, 공격력 3, 땅속 이동 후 공격할 때만 땅을 뚫고 나옴
      hp = 4;
      attackPower = 3;
      color = '#78350f';
      speed = (this.mode === 'extra') ? 2.6 : 2.0;
      width = 36;
      height = 34;
    } else if (type === 'baby_sandworm_mob') {
      // [스테이지 5 몹 2] 샌드웜 새끼: 체력 3, 데미지 4, 땅을 기어다님, 층간이동 가능
      hp = 3;
      attackPower = 4;
      color = '#d97706';
      speed = (this.mode === 'extra') ? 2.8 : 2.2;
      width = 42;
      height = 28;
    } else if (type === 'diamond_mob') {
      // [스테이지 5 몹 3] 다이아몬드: 체력 5, 데미지 2, 반짝이며 몸통 박치기, 층간이동 가능
      hp = 5;
      attackPower = 2;
      color = '#38bdf8';
      speed = (this.mode === 'extra') ? 2.9 : 2.2;
      width = 36;
      height = 38;
    } else if (type === 'drone') {
      // [스테이지 6 몹 1] 드론: 체력 3, 비행하며 유도미사일(데미지 3) 발사
      hp = 3;
      attackPower = 3;
      color = '#06b6d4';
      speed = (this.mode === 'extra') ? 2.6 : 2.0;
      width = 38;
      height = 30;
    } else if (type === 'sword_mob') {
      // [스테이지 6 몹 2] 소드: 체력 2, 푸른색 검 형태, 검 베기 공격력 4, 점프 및 층간이동
      hp = 2;
      attackPower = 4;
      color = '#3b82f6';
      speed = (this.mode === 'extra') ? 2.8 : 2.2;
      width = 34;
      height = 38;
    } else if (type === 'nindroid') {
      // [스테이지 6 몹 3] 닌드로이드: 체력 3, 닌자고 닌드로이드 외형, 검 베기 공격력 4, 점프 및 층간이동
      hp = 3;
      attackPower = 4;
      color = '#1e293b';
      speed = (this.mode === 'extra') ? 3.0 : 2.4;
      width = 36;
      height = 40;
    } else if (isFlying) {
      color = '#a855f7';
      speed = (this.mode === 'extra') ? 2.3 : 1.7;
    }

    return {
      x,
      y,
      width,
      height,
      vx: -speed,
      vy: 0,
      type,
      hp,
      maxHp: hp,
      attackPower,
      speed,
      color,
      facing: -1,
      freezeGauge: 0,
      isDead: false,
      animTime: 0,
      isFlying,
      isBurrowed: (type === 'mole_mob'),
      isGrounded: false,
      jumpCooldown: Math.floor(Math.random() * 30),
      dropCooldown: 0,
      isDropping: false,
      dropFromY: 0,
      dropFromPlatform: null,
      dropTimer: 0,
      dropTargetPlatform: null,
      spawnX: x,
      spawnY: y,
      isRed: (color === '#ef4444'),
      isGapJumping: false,
      detourTimer: 0,
      detourDir: 0,
      stuckCounter: 0,
      // 특수 공격 상태
      attackCooldown: 40 + Math.floor(Math.random() * 60),
      attackTimer: 0,
      laserAimingTimer: 0,
      isTentacleAttacking: false,
      isTailSwiping: false,
      // 스테이지 3 몹 특수 상태
      isPecking: false,
      isBiting: false,
      orcaHopTimer: Math.floor(Math.random() * 25),
      isLatching: false,
      latchCooldown: 0,
      isChompDashing: true,
      chompBiteTimer: 0,
      tierChangeTimer: Math.floor(Math.random() * 120),
      targetTierY: y,
      // 스테이지 4 몹 특수 상태
      isStinging: false,
      isBristling: false
    };
  }

  // 전방 바닥(발판/지면) 존재 여부 검사 (지상 몬스터 구덩이 추락 방지용)
  hasGroundAhead(x, y, width, height, facing) {
    const checkX = x + (facing > 0 ? width + 14 : -14);
    const checkY = y + height + 16;
    return this.platforms.some(p =>
      checkX >= p.x && checkX <= p.x + p.w &&
      checkY >= p.y && checkY <= p.y + p.h + 24
    );
  }

  // 몬스터가 넉백 등으로 구덩이에 빠졌을 때 복귀할 안전한 고체 발판 계산
  getSafePlatformForEnemy(e) {
    // 1순위: 원래 스폰 위치가 속한 발판
    const spawnPlatform = this.platforms.find(p =>
      e.spawnX + e.width / 2 >= p.x && e.spawnX + e.width / 2 <= p.x + p.w &&
      Math.abs(e.spawnY + e.height - p.y) < 35
    );
    if (spawnPlatform) {
      return { x: e.spawnX, y: spawnPlatform.y - e.height };
    }

    // 2순위: 현재 X좌표와 가장 가까운 발판
    let bestDist = Infinity;
    let bestPos = { x: 100, y: this.groundY - e.height };
    for (const p of this.platforms) {
      const midX = p.x + p.w / 2;
      const dist = Math.hypot(midX - e.x, p.y - e.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestPos = {
          x: Math.max(p.x + 10, Math.min(p.x + p.w - e.width - 10, e.x)),
          y: p.y - e.height
        };
      }
    }
    return bestPos;
  }

  // 2단 점프 발동 시 별빛 이펙트
  spawnJumpStars(x, y) {
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 6) * i + Math.PI / 4;
      const speed = 2 + Math.random() * 2.5;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.4,
        color: ['#fde047', '#facc15', '#ffffff', '#bae6fd'][i % 4],
        radius: 3 + Math.random() * 2,
        life: 18
      });
    }
  }

  checkTileCollision(x, y) {
    for (const p of this.platforms) {
      if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) {
        return true;
      }
    }
    // 막힌 벽 검사 (부서지지 않은 상태)
    for (const w of this.solidWalls) {
      if (!w.isBroken && x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h) {
        return true;
      }
    }
    // 칼질로 뚫리는 벽(부서지지 않은 상태) 검사
    for (const dw of this.destructibleWalls) {
      if (!dw.isBroken && x >= dw.x && x <= dw.x + dw.w && y >= dw.y && y <= dw.y + dw.h) {
        return true;
      }
    }
    return false;
  }

  addScreenShake(intensity = 5) {
    this.screenShake = intensity;
  }

  spawnExplosion(x, y) {
    window.soundEngine.playBombExplode();
    for (let i = 0; i < 18; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 6;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: ['#fde047', '#f97316', '#ef4444', '#fff'][Math.floor(Math.random() * 4)],
        radius: 3 + Math.random() * 5,
        life: 25 + Math.random() * 15
      });
    }
  }

  spawnIceDebris(x, y) {
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: '#bae6fd',
        radius: 3 + Math.random() * 4,
        life: 20
      });
    }
  }

  // ==========================================
  // 업데이트 메인 루프
  // ==========================================
  update(keys) {
    if (this.screenShake > 0) this.screenShake *= 0.85;

    this.updateKirby(keys);
    this.updateProjectiles();
    this.updateClowns();
    this.updateEnemies();
    this.updateFrozenEnemies();
    this.updateBombBlocks(keys);
    this.updateEnergyItems();
    this.updateCage(keys);
    this.updateBoss();
    this.updateBossProjectiles();
    this.updateCamera();
    if (this.mainStageId === 3) this.updateSnowflakes();
    if (this.mainStageId === 4) {
      this.updateSandParticles();
      this.updateSandworm();
    }
    if (this.mainStageId === 6 && !this.isColosseum) {
      this.updateOrbitalBombardment();
    }

    // 골 지점 문 도달 검사
    if (this.goalDoor && !this.goalDoor.isLocked) {
      const k = this.kirby;
      if (Math.hypot(k.x + 18 - (this.goalDoor.x + 30), k.y + 18 - (this.goalDoor.y + 40)) < 40) {
        if (keys['KeyW'] || keys['ArrowUp'] || keys['KeyE'] || keys['Space']) {
          keys['KeyW'] = false;
          keys['ArrowUp'] = false;
          keys['KeyE'] = false;
          keys['Space'] = false;
          this.clearSubStage();
        }
      }
    }
  }

  updateSnowflakes() {
    if (!this.snowflakes) return;
    for (const sf of this.snowflakes) {
      sf.y += sf.speedY;
      sf.x += sf.speedX + Math.sin(sf.y * 0.02) * 0.6;
      if (sf.y > 640) {
        sf.y = -10;
        sf.x = Math.random() * 1000;
      }
      if (sf.x > 1000) sf.x = 0;
      else if (sf.x < 0) sf.x = 1000;
    }
  }

  updateKirby(keys) {
    const k = this.kirby;

    // 샌드웜에게 삼켜진 경우: 샌드웜이 출몰 중이든 사라진 후든 모든 조작 및 물리 완전 차단
    if (this.isKirbySwallowed || k.isSwallowedBySandworm || (this.sandworm && this.sandworm.caughtKirby)) {
      k.vx = 0;
      k.vy = 0;
      return;
    }

    k.animTime += 0.2;

    if (k.invulnerableTimer > 0) k.invulnerableTimer--;

    // 꽁꽁 가드 (아이스 필살기) 지속 중이면 조작 제한 및 완전 무적 (지속시간 3초 = 180프레임)
    if (k.isIceGuarding) {
      k.iceGuardTimer--;
      k.invulnerableTimer = Math.max(k.invulnerableTimer, 10);
      k.vx = 0;
      k.vy += 0.6;
      this.handlePlatformPhysics(k);

      // 주변 및 접촉하는 적들을 꽁꽁 얼려버림
      for (const e of this.enemies) {
        if (e.isDead) continue;
        if (Math.hypot((e.x + e.width / 2) - (k.x + k.width / 2), (e.y + e.height / 2) - (k.y + k.height / 2)) < 65) {
          e.freezeGauge = 100;
        }
      }

      // 얼음 반짝임 파티클
      if (Math.random() < 0.35) {
        this.particles.push({
          x: k.x + k.width / 2 + (Math.random() - 0.5) * 36,
          y: k.y + k.height / 2 + (Math.random() - 0.5) * 36,
          vx: (Math.random() - 0.5) * 1.5,
          vy: -1 - Math.random() * 2,
          color: ['#bae6fd', '#38bdf8', '#ffffff', '#7dd3fc'][Math.floor(Math.random() * 4)],
          radius: 2 + Math.random() * 2.5,
          life: 20
        });
      }

      if (k.iceGuardTimer <= 0) {
        k.isIceGuarding = false;
        window.soundEngine.playIceShatter();
        this.spawnIceDebris(k.x + k.width / 2, k.y + k.height / 2);
      }
      return;
    }

    // [드릴 함정 스턴 로직] (로보보 보스 드릴 함정에 빠짐: 2초간 정지)
    if (k.drillTrapTimer > 0) {
      k.drillTrapTimer--;
      k.vx = 0;
      k.vy = 0;
      return;
    }

    // [비눗방울 속박 로직] (스크래치 보스의 거대 비눗방울에 갇힌 상태)
    // 요구사항 1.2: 비눗방울안에 갇히고, 갇힌 상태에서 1초에 2의 공격력을 지속적으로 받는다. 스페이스바를 15번 연속으로 누르면 비눗방울에서 탈출할 수 있다.
    if (k.isTrappedInBubble) {
      k.vx *= 0.5;
      k.vy = Math.sin(k.animTime * 3) * 0.8;
      k.y += k.vy;

      // 1초에 2의 공격력을 지속적으로 받는다 (30프레임마다 1 데미지)
      k.bubbleDamageTimer++;
      if (k.bubbleDamageTimer >= 30) {
        k.bubbleDamageTimer = 0;
        window.gameState.kirbyHp = Math.max(0, window.gameState.kirbyHp - 1);
        window.soundEngine.playHit();
        if (window.gameState.kirbyHp <= 0) {
          this.game.gameOver('비눗방울 속박 데미지로 에너지가 소진되었습니다!');
        }
      }

      // 스페이스바 15회 연타 탈출 검사
      const spacePressed = Boolean(keys['Space']);
      if (spacePressed && !k.prevSpaceForBubble) {
        k.bubbleEscapeCount--;
        window.soundEngine.playJump();
        this.addScreenShake(3);

        // 방울 파티클
        for (let i = 0; i < 3; i++) {
          this.particles.push({
            x: k.x + k.width / 2 + (Math.random() - 0.5) * 30,
            y: k.y + k.height / 2 + (Math.random() - 0.5) * 30,
            vx: (Math.random() - 0.5) * 2,
            vy: (Math.random() - 0.5) * 2,
            color: '#38bdf8',
            radius: 3,
            life: 15
          });
        }

        // HUD 갱신
        if (this.bubbleHud) {
          this.bubbleHud.style.display = 'block';
          if (this.bubbleCountText) this.bubbleCountText.textContent = Math.max(0, k.bubbleEscapeCount);
          if (this.bubbleProgressFill) {
            const percent = ((15 - k.bubbleEscapeCount) / 15) * 100;
            this.bubbleProgressFill.style.width = `${percent}%`;
          }
        }

        if (k.bubbleEscapeCount <= 0) {
          // 비눗방울 탈출 성공!
          k.isTrappedInBubble = false;
          k.invulnerableTimer = 60; // 1초 무적
          window.soundEngine.playBombExplode();
          this.spawnExplosion(k.x + k.width / 2, k.y + k.height / 2);
          if (this.bubbleHud) this.bubbleHud.style.display = 'none';
          this.game.showSpeech('비눗방울 탈출 성공!', '스페이스바를 연타해 비눗방울을 펑 터뜨리고 탈출했습니다!');
        }
      }
      k.prevSpaceForBubble = spacePressed;

      // 갇힌 상태에서는 다른 이동, 점프, 공격 불가
      return;
    } else {
      if (this.bubbleHud && this.bubbleHud.style.display !== 'none') {
        this.bubbleHud.style.display = 'none';
      }
    }

    // [얼음 박쥐 흡혈 속박 로직]
    // 요구사항: 커비에 붙어서 피를 빨아 먹는다. 1초당 2의 데미지. 3초간 피를 빨아먹는다.
    // 피를 빨리는 동안에는 커비는 움직일 수 없다. 공격키를 5번 빠르게 누르면 3초 전에 탈출 가능.
    if (k.isBittenByBat) {
      k.vx *= 0.6;
      k.vy = Math.min(6, k.vy + 0.35);
      this.handlePlatformPhysics(k);

      if (k.attachedBat) {
        k.attachedBat.x = k.x + k.width / 2 - k.attachedBat.width / 2;
        k.attachedBat.y = k.y - 16;
        if (k.attachedBat.isDead || k.attachedBat.hp <= 0) {
          k.isBittenByBat = false;
          k.attachedBat = null;
        }
      }

      k.batDrainTimer++;
      k.batDrainDamageTimer++;
      // 1초당 2의 데미지 (30프레임마다 1 데미지)
      if (k.batDrainDamageTimer >= 30) {
        k.batDrainDamageTimer = 0;
        window.gameState.kirbyHp = Math.max(0, window.gameState.kirbyHp - 1);
        window.soundEngine.playHit();
        this.addScreenShake(3);

        // 흡혈 파티클
        for (let i = 0; i < 3; i++) {
          this.particles.push({
            x: k.x + k.width / 2 + (Math.random() - 0.5) * 16,
            y: k.y + 6,
            vx: (Math.random() - 0.5) * 3,
            vy: -1 - Math.random() * 2,
            color: '#ef4444',
            radius: 2.5,
            life: 18
          });
        }

        if (window.gameState.kirbyHp <= 0) {
          this.game.gameOver('얼음 박쥐의 흡혈 공격으로 에너지가 소진되었습니다!');
        }
      }

      // 공격키 (KeyJ / KeyZ / 마우스 좌클릭) 5회 연타 탈출 검사
      const attackPressed = Boolean(keys['KeyJ'] || keys['KeyZ'] || keys['mouseLeft']);
      if (attackPressed && !k.prevAttackForBat) {
        k.batEscapeCount--;
        window.soundEngine.playJump();
        this.addScreenShake(4);

        for (let i = 0; i < 4; i++) {
          this.particles.push({
            x: k.x + k.width / 2 + (Math.random() - 0.5) * 26,
            y: k.y + (Math.random() - 0.5) * 26,
            vx: (Math.random() - 0.5) * 3.5,
            vy: (Math.random() - 0.5) * 3.5,
            color: '#38bdf8',
            radius: 3,
            life: 16
          });
        }

        if (k.batEscapeCount <= 0) {
          // 5회 연타 조기 탈출 성공!
          k.isBittenByBat = false;
          if (k.attachedBat) {
            k.attachedBat.isLatching = false;
            k.attachedBat.latchCooldown = 180;
            k.attachedBat.vx = -k.facing * 7;
            k.attachedBat.vy = -6;
            k.attachedBat = null;
          }
          k.invulnerableTimer = 45;
          window.soundEngine.playBombExplode();
          this.spawnExplosion(k.x + k.width / 2, k.y + k.height / 2);
          this.game.showSpeech('박쥐 퇴치 성공!', '공격키를 5번 연타하여 얼음 박쥐를 떼어냈습니다!');
        }
      }
      k.prevAttackForBat = attackPressed;

      // 3초 (180프레임) 경과 후 자동 분리
      if (k.batDrainTimer >= 180) {
        k.isBittenByBat = false;
        if (k.attachedBat) {
          k.attachedBat.isLatching = false;
          k.attachedBat.latchCooldown = 180;
          k.attachedBat.vy = -6;
          k.attachedBat = null;
        }
        k.invulnerableTimer = 30;
      }

      // 피를 빨리는 동안에는 커비는 움직일 수 없다!
      return;
    }

    // [보스 전갈 파이톤 깨물어 삼키기 속박 로직]
    // 요구사항 1.6: 삼켜진 커비는 1초당 1의 공격력을 받으며, 10초간 물려 있을수 있다.
    // 탈출을 위해선 아무 버튼이나 빠르게 15번 쳐야 탈출가능하다.
    if (k.isSwallowedByBoss) {
      if (k.swallowingBoss && !k.swallowingBoss.isDead) {
        const b = k.swallowingBoss;
        k.x = b.x + (b.facing > 0 ? b.width * 0.65 : b.width * 0.35) - 18;
        k.y = b.y + b.height * 0.35 - 18;
      }
      k.vx = 0;
      k.vy = 0;

      k.swallowTimer--;
      k.swallowDamageTimer++;
      // 1초당 1 공격력 (60프레임마다 1 데미지)
      if (k.swallowDamageTimer >= 60) {
        k.swallowDamageTimer = 0;
        this.kirbyTakeDamage(1, false);
        this.addScreenShake(3);
        if (window.gameState.kirbyHp <= 0) {
          this.game.gameOver('전갈 파이톤에게 삼켜져 에너지가 소진되었습니다!');
        }
      }

      if (k.swallowTimer <= 0) {
        this.releaseKirbyFromSwallow();
      }
      return;
    } else {
      if (this.swallowHud && this.swallowHud.style.display !== 'none') {
        this.swallowHud.style.display = 'none';
      }
    }

    // [중독 상태 데미지 틱 처리]
    // 요구사항 1.2 & 2: 1초당 1 데미지, 중독은 중첩되지 않는다.
    if (k.poisonTimer > 0) {
      k.poisonTimer--;
      k.poisonTickTimer = (k.poisonTickTimer || 60) - 1;
      if (k.poisonTickTimer <= 0) {
        k.poisonTickTimer = 60;
        this.kirbyTakeDamage(1, false); // 지속 1 데미지 (넉백 없음)
        for (let i = 0; i < 3; i++) {
          this.particles.push({
            x: k.x + k.width / 2 + (Math.random() - 0.5) * 16,
            y: k.y + k.height / 2 + (Math.random() - 0.5) * 16,
            vx: (Math.random() - 0.5) * 2,
            vy: -1.2,
            color: '#c084fc',
            radius: 3.5,
            life: 25
          });
        }
      }
    }

    // 1. 좌우 이동 및 대시
    let moveDir = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) moveDir -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) moveDir += 1;

    if (this.mainStageId === 3) {
      // [스테이지 3: 블리자드 꽁꽁 얼음 빙판 물리]
      // 요구사항: 커비가 앞으로 가다가 멈추거나 방향을 바꿔도 바로 멈추지 않고 조금 미끄러지고 방향 전환이 가능하다.
      if (moveDir !== 0) {
        if (k.vx !== 0 && Math.sign(k.vx) !== moveDir) {
          // 진행 반대 방향 입력 시 바로 멈추지 않고 미끄러지며 제동 감속 후 턴
          k.vx += moveDir * 0.35;
          if (k.isGrounded && Math.random() < 0.45) {
            this.particles.push({
              x: k.x + (moveDir > 0 ? 0 : k.width),
              y: k.y + k.height - 2,
              vx: -moveDir * (1 + Math.random() * 2.5),
              vy: -0.5 - Math.random() * 1.5,
              color: '#e0f2fe',
              radius: 2.5,
              life: 14
            });
          }
          if (Math.abs(k.vx) < 0.6) {
            k.facing = moveDir;
          }
        } else {
          // 점진적 가속 이동
          k.vx += moveDir * 0.45;
          if (Math.abs(k.vx) > k.speed) {
            k.vx = moveDir * k.speed;
          }
          k.facing = moveDir;
        }
      } else {
        // 키를 놓았을 때 관성으로 부드럽게 미끄러짐 (0.94 감쇠)
        k.vx *= 0.94;
        if (k.isGrounded && Math.abs(k.vx) > 1.0 && Math.random() < 0.25) {
          this.particles.push({
            x: k.x + k.width / 2,
            y: k.y + k.height - 2,
            vx: -Math.sign(k.vx) * 1.2,
            vy: -0.5,
            color: '#ffffff',
            radius: 2,
            life: 10
          });
        }
        if (Math.abs(k.vx) < 0.08) k.vx = 0;
      }
    } else {
      const isPaperFlying = Boolean(k.paperCraft && (k.paperCraft.type === 'eagle' || k.paperCraft.type === 'bee'));
      const activeSpeed = isPaperFlying
        ? (k.paperCraft.type === 'bee' ? k.speed * 1.65 : k.speed * 1.15)
        : k.speed;
      if (moveDir !== 0) {
        k.facing = moveDir;
        k.vx = moveDir * activeSpeed;
      } else {
        k.vx *= 0.75;
        if (Math.abs(k.vx) < 0.2) k.vx = 0;
      }
    }

    // 2. 슬라이딩 공격 (아래키 + 점프/공격)
    if (k.isGrounded && (keys['ArrowDown'] || keys['KeyS']) && (keys['KeyJ'] || keys['KeyZ'])) {
      if (!k.isSliding) {
        k.isSliding = true;
        k.slideTimer = 22;
        k.vx = k.facing * 10;
        window.soundEngine.playJump();
      }
    }

    if (k.isSliding) {
      k.slideTimer--;
      // 슬라이딩 공격 판정
      this.checkMeleeHitbox(k.x, k.y, k.width, k.height, 25);
      if (k.slideTimer <= 0) {
        k.isSliding = false;
      }
    }

    // 3. 점프 / 종이접기 비행 (독수리·벌 탑승 시 발판 상관없이 자유 비행, 벌이 독수리보다 빠름)
    const isPaperFlying = Boolean(k.paperCraft && (k.paperCraft.type === 'eagle' || k.paperCraft.type === 'bee'));
    const jumpPressed = Boolean(keys['ArrowUp'] || keys['KeyW'] || keys['Space'] || keys['KeyK']);
    const jumpJustPressed = jumpPressed && !k.prevJumpPressed;
    k.prevJumpPressed = jumpPressed;

    if (isPaperFlying) {
      const flySpeed = (k.paperCraft.type === 'bee') ? k.speed * 1.65 : k.speed * 1.15;
      const downPressed = Boolean(keys['ArrowDown'] || keys['KeyS']);
      if (jumpPressed) {
        k.vy = -flySpeed * 0.85;
      } else if (downPressed) {
        k.vy = flySpeed * 0.85;
      } else {
        k.vy = Math.sin(k.animTime * 2) * 0.35;
      }
      k.isGrounded = false;
    } else {
      if (jumpJustPressed) {
        const maxJumps = (window.gameState.currentAbility === 'wing') ? 3 : 2;
        if (k.isGrounded) {
          // 1단 점프
          k.vy = -12.5;
          k.isGrounded = false;
          k.jumpCount = 1;
          window.soundEngine.playJump();
        } else if (k.jumpCount < maxJumps) {
          // 2단 점프 및 윙 능력의 3단 점프
          k.jumpCount++;
          k.vy = (k.jumpCount === 3) ? -11.5 : -11.0;
          window.soundEngine.playJump();
          this.spawnJumpStars(k.x + k.width / 2, k.y + k.height);

          // 3단 점프 시 날개 펄럭임 깃털 파티클 연출
          if (k.jumpCount === 3) {
            if (window.soundEngine.playWingFlap) window.soundEngine.playWingFlap();
            for (let p = 0; p < 8; p++) {
              this.particles.push({
                x: k.x + k.width / 2 + (Math.random() - 0.5) * 20,
                y: k.y + k.height - 4,
                vx: (Math.random() - 0.5) * 5,
                vy: 1 + Math.random() * 4,
                color: ['#ffffff', '#bae6fd', '#38bdf8', '#7dd3fc'][p % 4],
                radius: 3 + Math.random() * 2,
                life: 20
              });
            }
          }
        }
      }

      // 중력 적용 (무한 비행 완전 차단, 공기 저항 및 물리 낙하)
      k.vy = Math.min(13, k.vy + 0.65);
    }

    if (k.origamiFanTimer > 0) k.origamiFanTimer--;
    if (k.paperMeleeEffect) {
      k.paperMeleeEffect.timer--;
      if (k.paperMeleeEffect.timer <= 0) k.paperMeleeEffect = null;
    }

    // 4. 일반 공격 (J / Z / 클릭)
    if ((keys['KeyJ'] || keys['KeyZ'] || keys['mouseLeft']) && !k.isAttacking && !k.isSliding) {
      this.triggerKirbyAttack();
    }
    if (k.isAttacking) {
      k.attackTimer--;
      if (k.attackTimer <= 0) k.isAttacking = false;
    }

    // 5. 필살기 1 (L / X / 우클릭)
    if ((keys['KeyL'] || keys['KeyX'] || keys['mouseRight']) && !k.isSpecial && !k.isGigaHornDiving && !k.isSpinSlashing && !k.isCutterSmashing && window.gameState.specialCooldown <= 0) {
      this.triggerKirbySpecial();
    }
    // 6. 필살기 2 (C)
    if (keys['KeyC'] && !k.isSpecial && !k.isGigaHornDiving && !k.isSpinSlashing && !k.isCutterSmashing && !k.paperCraft && window.gameState.special2Cooldown <= 0) {
      this.triggerKirbySpecial2();
    }
    if (k.isSpecial) {
      k.specialTimer--;

      // 파이어 대시 (공격력 6, 무적 돌진, 화염 잔상)
      if (window.gameState.currentAbility === 'fire') {
        k.vx = k.facing * 16;
        k.invulnerableTimer = Math.max(k.invulnerableTimer, 5);

        // 화염 잔상 파티클 생성
        if (Math.random() < 0.6) {
          this.particles.push({
            x: k.x + (k.facing > 0 ? 0 : k.width),
            y: k.y + 10 + Math.random() * 16,
            vx: -k.facing * (1 + Math.random() * 3),
            vy: (Math.random() - 0.5) * 2,
            color: ['#ef4444', '#f97316', '#fde047'][Math.floor(Math.random() * 3)],
            radius: 4 + Math.random() * 4,
            life: 20
          });
        }

        if (!k.dashHitSet) k.dashHitSet = new Set();

        // 1. 적 타격 (공격력 6)
        for (const e of this.enemies) {
          if (e.isDead || k.dashHitSet.has(e)) continue;
          if (
            k.x < e.x + e.width &&
            k.x + k.width > e.x &&
            k.y < e.y + e.height &&
            k.y + k.height > e.y
          ) {
            k.dashHitSet.add(e);
            e.hp -= 6; // 파이어 대시 공격력 6
            e.vx = k.facing * 8;
            window.soundEngine.playHit();
            this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
            if (e.hp <= 0) this.killEnemy(e);
          }
        }

        // 2. 보스 타격 (공격력 6) - dashHitSet으로 대시 1회당 1번만 히트
        if (this.boss && !this.boss.isDead && !k.dashHitSet.has(this.boss)) {
          const b = this.boss;
          if (
            k.x < b.x + b.width &&
            k.x + k.width > b.x &&
            k.y < b.y + b.height &&
            k.y + k.height > b.y
          ) {
            k.dashHitSet.add(b);
            b.takeDamage(6); // 파이어 대시 공격력 6
            window.soundEngine.playHit();
            this.spawnExplosion(b.x + b.width / 2, b.y + b.height / 2);
            this.addScreenShake(8);
          }
        }

        // 3. 막힌 벽 및 파괴벽 타격 (공격력 6) - 보스 제외하고 벽/덩굴만 처리
        this.checkMeleeHitboxNoBoss(k.x, k.y, k.width, k.height, 6);
      }

      if (k.specialTimer <= 0) {
        k.isSpecial = false;
        k.dashHitSet = null;
      }
    }

    // 샌드 능력 필살기 2: 모래손 지속시간 관리 (3초 = 180프레임)
    if (k.sandHandTimer > 0) {
      k.sandHandTimer--;
      if (k.sandHandTimer <= 0) {
        k.isSandHandActive = false;
      }

      // 모래손 전방 상시 타격 판정 (공격력 5)
      const handX = k.x + (k.facing > 0 ? k.width : -45);
      const handY = k.y - 12;
      const handW = 45;
      const handH = k.height + 24;

      if (!k.sandHandHitCooldown) k.sandHandHitCooldown = 0;
      if (k.sandHandHitCooldown > 0) k.sandHandHitCooldown--;

      if (k.sandHandHitCooldown <= 0) {
        let hit = false;
        for (const e of this.enemies) {
          if (e.isDead) continue;
          if (handX < e.x + e.width && handX + handW > e.x && handY < e.y + e.height && handY + handH > e.y) {
            e.hp -= 5;
            e.vx = k.facing * 6;
            hit = true;
            window.soundEngine.playHit();
            this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
            if (e.hp <= 0) this.killEnemy(e);
          }
        }
        if (this.boss && !this.boss.isDead) {
          const b = this.boss;
          if (handX < b.x + b.width && handX + handW > b.x && handY < b.y + b.height && handY + handH > b.y) {
            b.takeDamage(5);
            hit = true;
            window.soundEngine.playHit();
            this.spawnExplosion(b.x + b.width / 2, b.y + b.height / 2);
            this.addScreenShake(6);
          }
        }
        this.checkMeleeHitboxNoBoss(handX, handY, handW, handH, 5);
        if (hit) {
          k.sandHandHitCooldown = 20; // 타격 쿨다운
        }
      }

      if (Math.random() < 0.45) {
        this.particles.push({
          x: handX + Math.random() * handW,
          y: handY + Math.random() * handH,
          vx: (Math.random() - 0.5) * 2,
          vy: (Math.random() - 0.5) * 2,
          color: ['#fde047', '#eab308', '#ca8a04'][Math.floor(Math.random() * 3)],
          radius: 3 + Math.random() * 3,
          life: 16
        });
      }
    }

    // 비틀 능력 필살기 2: 기가뿔 급강하 (대미지 5, 쿨타임 6초)
    if (k.isGigaHornDiving) {
      k.invulnerableTimer = Math.max(k.invulnerableTimer, 6);
      if (k.gigaHornPhase === 'ascend') {
        k.gigaHornTimer--;
        if (k.gigaHornTimer <= 0) {
          k.gigaHornPhase = 'dive';
          k.vy = 15;
          k.vx = k.facing * 14;
          if (window.soundEngine.playGigaHorn) window.soundEngine.playGigaHorn();
          this.addScreenShake(6);
        }
      } else if (k.gigaHornPhase === 'dive') {
        k.vy = 15;
        k.vx = k.facing * 14;

        // 돌진 경로 적 타격 (대미지 5)
        for (const e of this.enemies) {
          if (e.isDead || (k.gigaHornHitSet && k.gigaHornHitSet.has(e))) continue;
          if (k.x < e.x + e.width && k.x + k.width > e.x && k.y < e.y + e.height && k.y + k.height > e.y) {
            if (!k.gigaHornHitSet) k.gigaHornHitSet = new Set();
            k.gigaHornHitSet.add(e);
            e.hp -= 5;
            e.vx = k.facing * 8;
            window.soundEngine.playHit();
            this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
            if (e.hp <= 0) this.killEnemy(e);
          }
        }
        if (this.boss && !this.boss.isDead && (!k.gigaHornHitSet || !k.gigaHornHitSet.has(this.boss))) {
          const b = this.boss;
          if (k.x < b.x + b.width && k.x + k.width > b.x && k.y < b.y + b.height && k.y + k.height > b.y) {
            if (!k.gigaHornHitSet) k.gigaHornHitSet = new Set();
            k.gigaHornHitSet.add(b);
            b.takeDamage(5);
            window.soundEngine.playHit();
            this.spawnExplosion(b.x + b.width / 2, b.y + b.height / 2);
            this.addScreenShake(7);
          }
        }
        this.checkMeleeHitboxNoBoss(k.x, k.y, k.width, k.height, 5);

        // 급강하 궤적 파티클
        this.particles.push({
          x: k.x + (k.facing > 0 ? 0 : k.width),
          y: k.y + Math.random() * k.height,
          vx: -k.facing * (2 + Math.random() * 4),
          vy: -3 - Math.random() * 3,
          color: ['#facc15', '#22c55e', '#4ade80'][Math.floor(Math.random() * 3)],
          radius: 4 + Math.random() * 3,
          life: 18
        });

        // 지면 도달 시 내려꽂기 충격파 폭발
        if (k.isGrounded || k.y + k.height >= this.groundY - 14) {
          k.isGigaHornDiving = false;
          k.gigaHornPhase = null;
          k.gigaHornHitSet = null;
          k.vx = 0;
          k.vy = 0;
          this.addScreenShake(8);
          window.soundEngine.playBombExplode();
          this.spawnExplosion(k.x + k.width / 2, k.y + k.height);
          this.checkMeleeHitbox(k.x - 35, k.y - 12, k.width + 70, k.height + 24, 5);
        }
      }
    }

    // 스워드 능력 필살기 2: 회전베기 (공격력 3, 쿨타임 5초)
    if (k.isSpinSlashing) {
      k.spinSlashTimer--;
      k.animTime += 0.5;
      k.vx = k.facing * 4.5;
      k.invulnerableTimer = Math.max(k.invulnerableTimer, 2);

      const spinBoxX = k.x + (k.facing > 0 ? -12 : -36);
      const spinBoxY = k.y - 12;
      const spinBoxW = k.width + 48;
      const spinBoxH = k.height + 24;

      for (const e of this.enemies) {
        if (e.isDead || (k.spinSlashHitSet && k.spinSlashHitSet.has(e))) continue;
        if (spinBoxX < e.x + e.width && spinBoxX + spinBoxW > e.x && spinBoxY < e.y + e.height && spinBoxY + spinBoxH > e.y) {
          if (!k.spinSlashHitSet) k.spinSlashHitSet = new Set();
          k.spinSlashHitSet.add(e);
          e.hp -= 3; // 회전베기 공격력 3
          e.vx = k.facing * 7;
          window.soundEngine.playHit();
          this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
          if (e.hp <= 0) this.killEnemy(e);
        }
      }

      if (this.boss && !this.boss.isDead && (!k.spinSlashHitSet || !k.spinSlashHitSet.has(this.boss))) {
        const b = this.boss;
        if (spinBoxX < b.x + b.width && spinBoxX + spinBoxW > b.x && spinBoxY < b.y + b.height && spinBoxY + spinBoxH > b.y) {
          if (!k.spinSlashHitSet) k.spinSlashHitSet = new Set();
          k.spinSlashHitSet.add(b);
          b.takeDamage(3);
          window.soundEngine.playHit();
          this.spawnExplosion(b.x + b.width / 2, b.y + b.height / 2);
          this.addScreenShake(5);
        }
      }
      this.checkMeleeHitboxNoBoss(spinBoxX, spinBoxY, spinBoxW, spinBoxH, 3);

      if (Math.random() < 0.6) {
        this.particles.push({
          x: k.x + k.width / 2 + (Math.random() - 0.5) * 35,
          y: k.y + k.height / 2 + (Math.random() - 0.5) * 25,
          vx: (Math.random() - 0.5) * 5,
          vy: (Math.random() - 0.5) * 5,
          color: ['#4ade80', '#22c55e', '#86efac', '#ffffff'][Math.floor(Math.random() * 4)],
          radius: 3 + Math.random() * 3,
          life: 14
        });
      }

      if (k.spinSlashTimer <= 0) {
        k.isSpinSlashing = false;
        k.spinSlashHitSet = null;
      }
    }

    // 커터 능력 필살기 2: 커터 백력참 (공격력 4, 쿨타임 7초)
    if (k.isCutterSmashing) {
      k.invulnerableTimer = Math.max(k.invulnerableTimer, 4);
      if (k.cutterSmashPhase === 'jump') {
        k.cutterSmashTimer--;
        if (k.cutterSmashTimer <= 0) {
          k.cutterSmashPhase = 'slam';
          k.vy = 14;
          k.vx = k.facing * 7;
          window.soundEngine.playCutterThrow();
        }
      } else if (k.cutterSmashPhase === 'slam') {
        k.vy = 14;
        k.vx = k.facing * 7;

        for (const e of this.enemies) {
          if (e.isDead || (k.cutterSmashHitSet && k.cutterSmashHitSet.has(e))) continue;
          if (k.x < e.x + e.width && k.x + k.width > e.x && k.y < e.y + e.height && k.y + k.height > e.y) {
            if (!k.cutterSmashHitSet) k.cutterSmashHitSet = new Set();
            k.cutterSmashHitSet.add(e);
            e.hp -= 4;
            e.vx = k.facing * 7;
            window.soundEngine.playHit();
            this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
            if (e.hp <= 0) this.killEnemy(e);
          }
        }

        if (this.boss && !this.boss.isDead && (!k.cutterSmashHitSet || !k.cutterSmashHitSet.has(this.boss))) {
          const b = this.boss;
          if (k.x < b.x + b.width && k.x + k.width > b.x && k.y < b.y + b.height && k.y + k.height > b.y) {
            if (!k.cutterSmashHitSet) k.cutterSmashHitSet = new Set();
            k.cutterSmashHitSet.add(b);
            b.takeDamage(4);
            window.soundEngine.playHit();
            this.spawnExplosion(b.x + b.width / 2, b.y + b.height / 2);
            this.addScreenShake(6);
          }
        }
        this.checkMeleeHitboxNoBoss(k.x, k.y, k.width, k.height, 4);

        if (k.isGrounded || k.y + k.height >= this.groundY - 14) {
          k.isCutterSmashing = false;
          k.cutterSmashPhase = null;
          k.cutterSmashHitSet = null;
          k.vx = 0;
          k.vy = 0;
          this.addScreenShake(7);
          window.soundEngine.playBombExplode();
          this.spawnExplosion(k.x + k.width / 2 + k.facing * 18, k.y + k.height);
          this.checkMeleeHitbox(k.x + (k.facing > 0 ? 0 : -45), k.y - 12, k.width + 45, k.height + 24, 4);

          for (let p = 0; p < 8; p++) {
            this.particles.push({
              x: k.x + (k.facing > 0 ? k.width : 0),
              y: k.y + k.height - 4,
              vx: k.facing * (3 + Math.random() * 5),
              vy: -2 - Math.random() * 3,
              color: ['#f59e0b', '#fbbf24', '#fde047'][p % 3],
              radius: 4 + Math.random() * 3,
              life: 20
            });
          }
        }
      }
    }

    // 아이스(프리즈) 능력 필살기 2: 꽁꽁 프리즈 돔 방어막 (공격력 4, 지속시간 3초 = 180프레임, 쿨타임 8초)
    if (k.freezeDomeTimer > 0) {
      k.freezeDomeTimer--;
      k.invulnerableTimer = Math.max(k.invulnerableTimer, 2);
      if (k.freezeDomeTimer <= 0) {
        k.isFreezeDomeActive = false;
      }

      const domeCenterX = k.x + k.width / 2;
      const domeCenterY = k.y + k.height / 2;
      const domeRadius = 45;

      if (!k.freezeDomeHitCooldown) k.freezeDomeHitCooldown = 0;
      if (k.freezeDomeHitCooldown > 0) k.freezeDomeHitCooldown--;

      if (k.freezeDomeHitCooldown <= 0) {
        let hit = false;
        for (const e of this.enemies) {
          if (e.isDead) continue;
          const dist = Math.hypot((e.x + e.width / 2) - domeCenterX, (e.y + e.height / 2) - domeCenterY);
          if (dist < domeRadius + e.width / 2) {
            e.hp -= 4; // 꽁꽁 프리즈 대미지 4
            e.freezeGauge = (e.freezeGauge || 0) + 50;
            e.vx = (e.x >= domeCenterX ? 1 : -1) * 6;
            hit = true;
            window.soundEngine.playHit();
            this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
            if (e.hp <= 0) this.killEnemy(e);
          }
        }

        if (this.boss && !this.boss.isDead) {
          const b = this.boss;
          const dist = Math.hypot((b.x + b.width / 2) - domeCenterX, (b.y + b.height / 2) - domeCenterY);
          if (dist < domeRadius + b.width / 2) {
            b.takeDamage(4);
            hit = true;
            window.soundEngine.playHit();
            this.spawnExplosion(b.x + b.width / 2, b.y + b.height / 2);
            this.addScreenShake(5);
          }
        }
        this.checkMeleeHitboxNoBoss(domeCenterX - domeRadius, domeCenterY - domeRadius, domeRadius * 2, domeRadius * 2, 4);
        if (hit) {
          k.freezeDomeHitCooldown = 20;
        }
      }

      if (Math.random() < 0.5) {
        const angle = Math.random() * Math.PI * 2;
        this.particles.push({
          x: domeCenterX + Math.cos(angle) * (domeRadius - 5),
          y: domeCenterY + Math.sin(angle) * (domeRadius - 5),
          vx: Math.cos(angle) * 1.5,
          vy: Math.sin(angle) * 1.5,
          color: ['#bae6fd', '#7dd3fc', '#38bdf8', '#ffffff'][Math.floor(Math.random() * 4)],
          radius: 3 + Math.random() * 3,
          life: 18
        });
      }
    }

    // 제트 능력 필살기 2: 로켓 박치기 (초고속 돌진 머리 박치기, 공격력 10, 쿨타임 10초)
    if (k.isRocketHeadbutting) {
      k.rocketTimer--;
      k.invulnerableTimer = Math.max(k.invulnerableTimer, 4);
      k.vx = k.facing * 18;
      k.vy = 0;

      // 로켓 추진 화염 & 연기 파티클
      this.particles.push({
        x: k.x + (k.facing > 0 ? 0 : k.width),
        y: k.y + 10 + Math.random() * 14,
        vx: -k.facing * (3 + Math.random() * 5),
        vy: (Math.random() - 0.5) * 3,
        color: ['#ef4444', '#f97316', '#facc15', '#38bdf8'][Math.floor(Math.random() * 4)],
        radius: 4 + Math.random() * 4,
        life: 20
      });

      if (!k.rocketHitSet) k.rocketHitSet = new Set();

      // 1. 적 타격 (공격력 10)
      for (const e of this.enemies) {
        if (e.isDead || k.rocketHitSet.has(e)) continue;
        if (k.x < e.x + e.width && k.x + k.width > e.x && k.y < e.y + e.height && k.y + k.height > e.y) {
          k.rocketHitSet.add(e);
          e.hp -= 10;
          e.vx = k.facing * 12;
          window.soundEngine.playHit();
          this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
          if (e.hp <= 0) this.killEnemy(e);
        }
      }

      // 2. 보스 타격 (공격력 10)
      if (this.boss && !this.boss.isDead && !k.rocketHitSet.has(this.boss)) {
        const b = this.boss;
        if (k.x < b.x + b.width && k.x + k.width > b.x && k.y < b.y + b.height && k.y + k.height > b.y) {
          k.rocketHitSet.add(b);
          b.takeDamage(10);
          window.soundEngine.playHit();
          this.spawnExplosion(b.x + b.width / 2, b.y + b.height / 2);
          this.addScreenShake(9);
        }
      }

      // 와일드 분신 타격
      if (this.boss && this.boss.clones && this.boss.clones.length > 0) {
        for (const c of this.boss.clones) {
          if (!c.isDead && !c.isDying && !k.rocketHitSet.has(c)) {
            if (k.x < c.x + c.width && k.x + k.width > c.x && k.y < c.y + c.height && k.y + k.height > c.y) {
              k.rocketHitSet.add(c);
              c.takeDamage(10);
            }
          }
        }
      }

      // 3. 벽 및 장애물 타격 (공격력 10)
      this.checkMeleeHitboxNoBoss(k.x, k.y, k.width, k.height, 10);

      if (k.rocketTimer <= 0) {
        k.isRocketHeadbutting = false;
        k.rocketHitSet = null;
        k.vx *= 0.3;
      }
    }

    // 1.2 리프 능력 필살기 1: 리프 토네이도 지속시간 및 접촉 공격 관리 (4초 = 240프레임, 데미지 9)
    if (k.isLeafTornadoActive) {
      k.leafTornadoTimer--;
      k.invulnerableTimer = Math.max(k.invulnerableTimer, 2);
      if (k.leafTornadoTimer <= 0) {
        k.isLeafTornadoActive = false;
      }

      const tornadoRadius = 55;
      const cx = k.x + k.width / 2;
      const cy = k.y + k.height / 2;

      if (k.leafTornadoHitCooldown > 0) k.leafTornadoHitCooldown--;

      if (k.leafTornadoHitCooldown <= 0) {
        let hit = false;
        for (const e of this.enemies) {
          if (e.isDead) continue;
          const dist = Math.hypot((e.x + e.width / 2) - cx, (e.y + e.height / 2) - cy);
          if (dist < tornadoRadius + e.width / 2) {
            e.hp -= 9; // 리프 토네이도 데미지 9
            e.vx = (e.x >= cx ? 1 : -1) * 8;
            hit = true;
            window.soundEngine.playHit();
            this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
            if (e.hp <= 0) this.killEnemy(e);
          }
        }
        if (this.boss && !this.boss.isDead) {
          const b = this.boss;
          const dist = Math.hypot((b.x + b.width / 2) - cx, (b.y + b.height / 2) - cy);
          if (dist < tornadoRadius + b.width / 2) {
            b.takeDamage(9);
            hit = true;
            window.soundEngine.playHit();
            this.spawnExplosion(b.x + b.width / 2, b.y + b.height / 2);
            this.addScreenShake(6);
          }
        }
        this.checkMeleeHitboxNoBoss(cx - tornadoRadius, cy - tornadoRadius, tornadoRadius * 2, tornadoRadius * 2, 9);
        if (hit) {
          k.leafTornadoHitCooldown = 22;
        }
      }

      if (Math.random() < 0.6) {
        const angle = Math.random() * Math.PI * 2;
        this.particles.push({
          x: cx + Math.cos(angle) * (tornadoRadius - 5),
          y: cy + Math.sin(angle) * (tornadoRadius - 5),
          vx: -Math.sin(angle) * 4,
          vy: Math.cos(angle) * 4,
          color: ['#10b981', '#34d399', '#059669', '#a7f3d0'][Math.floor(Math.random() * 4)],
          radius: 3 + Math.random() * 3,
          life: 18
        });
      }
    }

    // 4.3 요요 능력 필살기 2: 요요 거대 회전 지속시간 관리 (2.5초 = 150프레임, 데미지 5)
    if (k.isYoyoSpinActive) {
      k.yoyoSpinTimer--;
      if (k.yoyoSpinTimer <= 0) {
        k.isYoyoSpinActive = false;
      }

      const yoyoRadius = 65;
      const cx = k.x + k.width / 2;
      const cy = k.y + k.height / 2;

      if (k.yoyoSpinHitCooldown > 0) k.yoyoSpinHitCooldown--;

      if (k.yoyoSpinHitCooldown <= 0) {
        let hit = false;
        for (const e of this.enemies) {
          if (e.isDead) continue;
          const dist = Math.hypot((e.x + e.width / 2) - cx, (e.y + e.height / 2) - cy);
          if (dist < yoyoRadius + e.width / 2) {
            e.hp -= 5; // 요요 거대 회전 데미지 5
            e.vx = (e.x >= cx ? 1 : -1) * 7;
            hit = true;
            window.soundEngine.playHit();
            this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
            if (e.hp <= 0) this.killEnemy(e);
          }
        }
        if (this.boss && !this.boss.isDead) {
          const b = this.boss;
          const dist = Math.hypot((b.x + b.width / 2) - cx, (b.y + b.height / 2) - cy);
          if (dist < yoyoRadius + b.width / 2) {
            b.takeDamage(5);
            hit = true;
            window.soundEngine.playHit();
            this.spawnExplosion(b.x + b.width / 2, b.y + b.height / 2);
            this.addScreenShake(5);
          }
        }
        this.checkMeleeHitboxNoBoss(cx - yoyoRadius, cy - yoyoRadius, yoyoRadius * 2, yoyoRadius * 2, 5);
        if (hit) {
          k.yoyoSpinHitCooldown = 18;
        }
      }

      if (Math.random() < 0.6) {
        const angle = Math.random() * Math.PI * 2;
        this.particles.push({
          x: cx + Math.cos(angle) * (yoyoRadius - 8),
          y: cy + Math.sin(angle) * (yoyoRadius - 8),
          vx: -Math.sin(angle) * 5,
          vy: Math.cos(angle) * 5,
          color: ['#a855f7', '#c084fc', '#facc15', '#ffffff'][Math.floor(Math.random() * 4)],
          radius: 3 + Math.random() * 3,
          life: 16
        });
      }
    }

    // 2.2 윙 능력 필살기 1: 콘돌 박치기 타이머 관리
    if (k.isCondorHeadbutting) {
      k.condorTimer--;
      k.invulnerableTimer = Math.max(k.invulnerableTimer, 2);
      if (k.condorTimer <= 0) {
        k.isCondorHeadbutting = false;
      }
    }

    // 1.3 리프 능력 필살기 2: 리프 어퍼컷 타이머 관리
    if (k.isLeafUppercut) {
      k.leafUppercutTimer--;
      if (k.leafUppercutTimer <= 0) {
        k.isLeafUppercut = false;
      }
    }

    if (window.gameState.specialCooldown > 0) {
      window.gameState.specialCooldown--;
    }
    if (window.gameState.special2Cooldown > 0) {
      window.gameState.special2Cooldown--;
    }

    // 물리 이동 및 벽 충돌
    const prevX = k.x;
    k.x += k.vx;
    k.x = Math.max(10, Math.min(this.mapWidth - k.width - 10, k.x));

    // 1. 수평 벽 충돌 해결 (벽 바깥으로 밀어냄)
    this.resolveHorizontalWallCollisions(k, prevX);

    // 2. 수직 이동 및 벽 상단 착지/천장 충돌 처리
    const prevY = k.y;
    k.y += k.vy;

    // 수직 벽 충돌 해결 (벽 상단 착지 지원!)
    this.resolveVerticalWallCollisions(k, prevY);

    // 3. 발판 착지 처리 (종이접기 독수리·벌 탑승 시 발판 무시 자유 비행)
    if (k.paperCraft && (k.paperCraft.type === 'eagle' || k.paperCraft.type === 'bee')) {
      if (k.y < 15) k.y = 15;
      if (k.y > this.groundY - k.height) k.y = this.groundY - k.height;
    } else {
      this.handlePlatformPhysics(k);
    }

    // 4. 벽 내부 끼임 감지 및 즉각 사출 (MTV / 긴급 안전 탈출)
    this.resolveWallPenetration(k);

    // 떨어지는 길(낙사 구덩이) 체크: 바닥 아래로 떨어지면 5 데미지 & 이전 위치로 복귀
    if (k.y > 610) {
      this.handleFallIntoPit();
    }
  }

  // 활성 상태인 모든 벽 목록 (부서지지 않은 막힌 벽 + 부서지지 않은 칼질 파괴벽)
  getActiveWalls() {
    const active = [];
    for (const w of this.solidWalls) {
      if (!w.isBroken) {
        active.push(w);
      }
    }
    for (const dw of this.destructibleWalls) {
      if (!dw.isBroken) {
        active.push(dw);
      }
    }
    return active;
  }

  // 수평 벽 충돌 해결: 벽과 수평으로 부딪히면 관통하지 못하도록 벽 경계선 바깥으로 밀어냄
  resolveHorizontalWallCollisions(k, prevX) {
    const activeWalls = this.getActiveWalls();
    for (const w of activeWalls) {
      // 수직으로 겹치는지 검사 (벽 바로 윗면/아랫면은 수평 충돌 제외)
      const verticalOverlap = (k.y + k.height > w.y + 4) && (k.y + 4 < w.y + w.h);
      if (!verticalOverlap) continue;

      // 수평으로 겹치는지 검사
      const horizontalOverlap = (k.x + k.width > w.x) && (k.x < w.x + w.w);
      if (horizontalOverlap) {
        // 막힌 벽 또는 칼질 파괴벽 슬라이딩 충돌 시 데미지
        if (w.hp !== undefined && !w.isBroken && k.isSliding) {
          if (w.maxHp === 30) {
            this.damageSolidWall(w, 1);
          } else {
            this.damageDestructibleWall(w, 1);
          }
        }

        // 이동 방향에 맞춰 벽 경계 밖으로 안전하게 사출
        if (k.vx > 0 || prevX + k.width <= w.x + 8) {
          k.x = w.x - k.width;
        } else if (k.vx < 0 || prevX >= w.x + w.w - 8) {
          k.x = w.x + w.w;
        } else {
          k.x = prevX;
        }
        k.vx = 0;
      }
    }
  }

  // 수직 벽 충돌 해결: 벽 상단에 떨어지면 안전하게 착지, 아래에서 머리를 부딪히면 천장 충돌
  resolveVerticalWallCollisions(k, prevY) {
    const activeWalls = this.getActiveWalls();
    for (const w of activeWalls) {
      // 수평 범위 내에 있는지 검사
      const horizontalOverlap = (k.x + k.width > w.x + 3) && (k.x < w.x + w.w - 3);
      if (!horizontalOverlap) continue;

      // 1) 아래로 낙하/하강 중 벽의 윗면에 착지 (벽 위 착지 지원!)
      if (k.vy >= 0) {
        if (prevY + k.height <= w.y + 14 && k.y + k.height >= w.y) {
          k.y = w.y - k.height;
          k.vy = 0;
          k.isGrounded = true;
          k.jumpCount = 0; // 벽 위에서도 점프 횟수 리셋
          k.isHovering = false;
          if (k.y <= this.groundY) {
            this.lastSafePos = { x: k.x, y: k.y };
          }
        }
      }
      // 2) 위로 점프 중 벽 아랫면에 충돌 (천장)
      else if (k.vy < 0) {
        if (prevY >= w.y + w.h - 14 && k.y < w.y + w.h) {
          k.y = w.y + w.h;
          k.vy = Math.max(0, k.vy);
        }
      }
    }
  }

  // 벽 내부 끼임 감지 및 즉각 사출 (Minimum Translation Vector / 긴급 탈출 안전장치)
  resolveWallPenetration(k) {
    const activeWalls = this.getActiveWalls();
    let isStuck = false;

    for (const w of activeWalls) {
      const overlapLeft = (k.x + k.width) - w.x;
      const overlapRight = (w.x + w.w) - k.x;
      const overlapTop = (k.y + k.height) - w.y;
      const overlapBottom = (w.y + w.h) - k.y;

      if (overlapLeft > 0 && overlapRight > 0 && overlapTop > 0 && overlapBottom > 0) {
        // 벽 내부에 파묻혀 있음! 최소 이동 벡터(MTV)로 가장 가까운 빈 공간으로 밀어냄
        isStuck = true;
        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

        if (minOverlap === overlapTop) {
          // 벽 위쪽으로 올려서 착지시킴
          k.y = w.y - k.height;
          k.vy = 0;
          k.isGrounded = true;
          k.jumpCount = 0;
          if (k.y <= this.groundY) this.lastSafePos = { x: k.x, y: k.y };
        } else if (minOverlap === overlapLeft) {
          // 벽 왼쪽으로 밀어냄
          k.x = w.x - k.width;
          k.vx = 0;
        } else if (minOverlap === overlapRight) {
          // 벽 오른쪽으로 밀어냄
          k.x = w.x + w.w;
          k.vx = 0;
        } else {
          // 벽 아래쪽으로 내림
          k.y = w.y + w.h;
          k.vy = 0;
        }
      }
    }

    // 만약 다중 벽이나 비정상 상태로 3프레임 이상 연속 탈출 불가 시 비상 안전 탈출 발동!
    if (isStuck) {
      k.stuckFrames = (k.stuckFrames || 0) + 1;
      if (k.stuckFrames > 3) {
        k.x = this.lastSafePos.x;
        k.y = this.lastSafePos.y - 12;
        k.vx = 0;
        k.vy = 0;
        k.isGrounded = true;
        k.jumpCount = 0;
        k.stuckFrames = 0;
        window.soundEngine.playWarp();
        this.spawnJumpStars(k.x + k.width / 2, k.y + k.height / 2);
        this.game.showSpeech('비상 탈출!', '벽 끼임에서 안전한 발판으로 긴급 탈출했습니다!');
      }
    } else {
      k.stuckFrames = 0;
    }
  }

  handlePlatformPhysics(k) {
    for (const p of this.platforms) {
      if (
        k.x + k.width > p.x &&
        k.x < p.x + p.w &&
        k.y + k.height >= p.y &&
        k.y + k.height <= p.y + p.h + 14 &&
        k.vy >= 0
      ) {
        k.y = p.y - k.height;
        k.vy = 0;
        k.isGrounded = true;
        k.jumpCount = 0; // 착지 시 점프 횟수 리셋
        k.isHovering = false;

        // 플랫폼 위 안전한 위치 갱신 (떨어질 때 복귀할 위치)
        if (k.y <= this.groundY) {
          this.lastSafePos = { x: k.x, y: k.y };
        }
        break;
      }
    }
  }

  // 떨어지는 길(구덩이) 낙하 처리
  handleFallIntoPit() {
    const k = this.kirby;
    // 요구사항: 떨어지는 길에 커비가 떨어지면 5의 데미지를 입고, 다시 떨어지기 이전 위치로 돌아온다.
    window.gameState.kirbyHp = Math.max(0, window.gameState.kirbyHp - 5);
    this.addScreenShake(10);
    window.soundEngine.playHit();

    // 떨어져서 에너지가 0이 되면 커비는 마을로 돌아가고 커비 에너지는 모두 꽉 찬다.
    if (window.gameState.kirbyHp <= 0) {
      window.gameState.kirbyHp = window.gameState.kirbyMaxHp; // 35 완충!
      this.game.showSpeech('에너지 소진!', '구덩이에 떨어져 기절했습니다! 마을로 돌아가 에너지를 완전히 회복합니다!');
      setTimeout(() => {
        this.game.enterTown();
      }, 1500);
      return;
    }

    // 이전 안전 위치로 복귀
    k.x = this.lastSafePos.x;
    k.y = this.lastSafePos.y - 12;
    k.vx = 0;
    k.vy = -3;
    k.jumpCount = 0;
    k.isHovering = false;
    k.invulnerableTimer = 60;
    this.game.showSpeech('구덩이 추락!', '구덩이에 떨어져 5 데미지를 입고 이전 위치로 돌아왔습니다!');
  }

  // 막힌 벽 (Solid Wall) 데미지 처리 (요구사항: 막힌 벽도 30의 공격을 받으면 부서진다)
  damageSolidWall(sw, damage) {
    if (sw.isBroken) return;
    sw.hp -= damage;
    window.soundEngine.playHit();
    this.spawnRockDebris(sw.x + sw.w / 2, sw.y + sw.h / 2, 8);
    this.addScreenShake(3);

    if (sw.hp <= 0) {
      sw.hp = 0;
      sw.isBroken = true;
      window.soundEngine.playIceShatter();
      this.addScreenShake(10);
      this.spawnRockDebris(sw.x + sw.w / 2, sw.y + sw.h / 2, 35);
      this.game.showSpeech('막힌 벽 돌파!', '30의 공격을 가해 단단한 막힌 벽을 완전히 부쉈습니다!');
    }
  }

  // 에너지 회복 아이템 (+10 HP) 피격 처리 (요구사항: 에너지를 채울수 있는 아이템을 공격하면 에너지가 10만큼 찬다)
  hitEnergyItem(item) {
    if (item.isCollected) return;
    item.isCollected = true;
    window.gameState.kirbyHp = Math.min(window.gameState.kirbyMaxHp, window.gameState.kirbyHp + 10);
    window.soundEngine.playWaddleRescue();
    this.addScreenShake(4);

    for (let i = 0; i < 18; i++) {
      const angle = (Math.PI * 2 / 18) * i;
      const speed = 2 + Math.random() * 4;
      this.particles.push({
        x: item.x + item.w / 2,
        y: item.y + item.h / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        color: ['#4ade80', '#22c55e', '#fde047', '#ff6b81', '#ffffff'][i % 5],
        radius: 3.5 + Math.random() * 2.5,
        life: 28
      });
    }

    this.game.showSpeech(
      '에너지 +10 회복! 🍅',
      `회복 아이템을 공격하여 에너지를 10 회복했습니다!\n(현재 체력: ${Math.ceil(window.gameState.kirbyHp)} / ${window.gameState.kirbyMaxHp})`
    );
    this.game.updateHUD();
  }

  updateEnergyItems() {
    for (const item of this.energyItems) {
      if (!item.isCollected) {
        item.animTime += 0.08;
      }
    }
  }

  // 칼질로 뚫리는 벽돌 데미지 처리
  damageDestructibleWall(dw, damage) {
    if (dw.isBroken) return;
    dw.hp -= damage;
    window.soundEngine.playHit();
    this.spawnRockDebris(dw.x + dw.w / 2, dw.y + dw.h / 2, 8);

    if (dw.hp <= 0) {
      dw.isBroken = true;
      window.soundEngine.playIceShatter();
      this.addScreenShake(6);
      this.spawnRockDebris(dw.x + dw.w / 2, dw.y + dw.h / 2, 22);
      this.game.showSpeech('길 뚫림!', '칼질로 벽을 부수고 통로를 뚫었습니다!');
    }
  }

  spawnRockDebris(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        color: ['#a16207', '#ca8a04', '#78350f', '#fde047'][Math.floor(Math.random() * 4)],
        radius: 3 + Math.random() * 4,
        life: 25
      });
    }
  }

  // ==========================================
  // 카피 능력 공격 발동
  // ==========================================
  triggerKirbyAttack() {
    const k = this.kirby;
    const ability = window.gameState.currentAbility;
    k.isAttacking = true;
    k.attackTimer = 18;

    if (ability === 'sword') {
      window.soundEngine.playSwordSlash();
      // 근접 칼질 직접 타격 (벽 및 밀착 몬스터 즉시 타격)
      this.checkMeleeHitbox(
        k.x + (k.facing === 1 ? 0 : -35),
        k.y - 10,
        k.width + 35,
        k.height + 20,
        1
      );
      // 근접 참격 투사체/판정 (요구사항: 기본 칼질 공격력 1)
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width : -20),
        k.y + k.height / 2,
        k.facing * 4,
        0,
        'sword_slash',
        { radius: 24, damage: 1, life: 12, dir: k.facing }
      ));
    } else if (ability === 'cutter') {
      window.soundEngine.playCutterThrow();
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width : 0),
        k.y + k.height / 2 - 4,
        k.facing * 9,
        0,
        'cutter',
        { radius: 14, damage: 1, life: 75, dir: k.facing, owner: k }
      ));
    } else if (ability === 'fire') {
      window.soundEngine.playFireBreath();
      for (let i = 0; i < 3; i++) {
        this.projectiles.push(new window.Projectile(
          k.x + (k.facing === 1 ? k.width + 5 : -15),
          k.y + k.height / 2 + (Math.random() - 0.5) * 10,
          k.facing * (5 + Math.random() * 3),
          (Math.random() - 0.5) * 1.5,
          'fire_breath',
          { radius: 10, damage: 1, life: 25, dir: k.facing }
        ));
      }
    } else if (ability === 'ice') {
      window.soundEngine.playIceBreath();
      for (let i = 0; i < 3; i++) {
        this.projectiles.push(new window.Projectile(
          k.x + (k.facing === 1 ? k.width + 5 : -15),
          k.y + k.height / 2 + (Math.random() - 0.5) * 10,
          k.facing * (5.5 + Math.random() * 2),
          (Math.random() - 0.5) * 1.5,
          'ice_breath',
          { radius: 10, damage: 1, life: 25, dir: k.facing }
        ));
      }
    } else if (ability === 'sand') {
      if (k.isSandHandActive) {
        if (window.soundEngine.playSandHand) window.soundEngine.playSandHand();
        this.spawnSandHandHit(5);
      } else {
        if (window.soundEngine.playSandScatter) window.soundEngine.playSandScatter();
        // 2.2 샌드 기본 공격: 모래 뿌리기 (공격력 2)
        for (let i = 0; i < 4; i++) {
          this.projectiles.push(new window.Projectile(
            k.x + (k.facing === 1 ? k.width + 5 : -15),
            k.y + k.height / 2 + (Math.random() - 0.5) * 12,
            k.facing * (6.5 + Math.random() * 3),
            (Math.random() - 0.5) * 2.0,
            'sand_scatter',
            { radius: 12, damage: 2, life: 28, dir: k.facing }
          ));
        }
      }
    } else if (ability === 'beetle') {
      // 3.2 비틀 기본 공격: 뿔이 바닥에서 솟아난다 (공격력 2)
      if (window.soundEngine.playBeetleHorn) window.soundEngine.playBeetleHorn();
      const hornX = k.x + (k.facing === 1 ? k.width + 25 : -25);
      const hornY = k.y + k.height;
      this.projectiles.push(new window.Projectile(
        hornX,
        hornY - 15,
        k.facing * 1.5,
        -1.5,
        'beetle_horn',
        { radius: 24, damage: 2, life: 18, dir: k.facing, isPiercing: true }
      ));
      this.checkMeleeHitbox(hornX - 20, hornY - 45, 40, 50, 2);
    } else if (ability === 'jet') {
      // 1. 제트 일반공격: 발에 불꽃을 두른채로 발로 찬다. 공격력 4
      if (window.soundEngine.playJetThrust) window.soundEngine.playJetThrust();
      k.isJetKicking = true;
      k.jetKickTimer = 16;
      const kickX = k.x + (k.facing === 1 ? k.width - 6 : -38);
      const kickY = k.y + 4;
      this.checkMeleeHitbox(kickX, kickY, 44, k.height - 4, 4);

      this.projectiles.push(new window.Projectile(
        kickX + (k.facing === 1 ? 16 : 0),
        kickY + (k.height - 4) / 2,
        k.facing * 5,
        0,
        'jet_kick_flame',
        { radius: 18, damage: 4, life: 14, dir: k.facing, isPiercing: true }
      ));

      for (let p = 0; p < 8; p++) {
        this.particles.push({
          x: kickX + (k.facing === 1 ? 10 : 30),
          y: kickY + Math.random() * (k.height - 4),
          vx: k.facing * (3 + Math.random() * 4),
          vy: (Math.random() - 0.5) * 3,
          color: ['#ef4444', '#f97316', '#fde047'][p % 3],
          radius: 3 + Math.random() * 3,
          life: 15
        });
      }
    } else if (ability === 'armor') {
      // 2. 아머 일반공격: 레이저를 발사한다. 대미지 3
      if (window.soundEngine.playLaserShoot) window.soundEngine.playLaserShoot();
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 6 : -26),
        k.y + k.height / 2 - 2,
        k.facing * 16,
        0,
        'armor_laser',
        { radius: 14, damage: 3, life: 48, dir: k.facing, isPiercing: false, color: '#a855f7' }
      ));
    } else if (ability === 'leaf') {
      // 1.1 리프 기본 공격: 나뭇잎을 던진다. 데미지 3
      if (window.soundEngine.playLeafAttack) window.soundEngine.playLeafAttack();
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 6 : -26),
        k.y + k.height / 2,
        k.facing * 9.5,
        0,
        'leaf_cutter',
        { radius: 14, damage: 3, life: 55, dir: k.facing, isPiercing: false }
      ));
      for (let p = 0; p < 4; p++) {
        this.particles.push({
          x: k.x + (k.facing === 1 ? k.width : 0),
          y: k.y + k.height / 2 + (Math.random() - 0.5) * 12,
          vx: k.facing * (2 + Math.random() * 3),
          vy: (Math.random() - 0.5) * 2,
          color: ['#10b981', '#34d399', '#059669'][p % 3],
          radius: 3 + Math.random() * 2,
          life: 16
        });
      }
    } else if (ability === 'wing') {
      // 2.1 윙 기본 공격: 날개 깃털을 날려 공격한다. 데미지 3
      if (window.soundEngine.playWingFlap) window.soundEngine.playWingFlap();
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 8 : -28),
        k.y + k.height / 2 - 2,
        k.facing * 14,
        0,
        'wing_feather',
        { radius: 12, damage: 3, life: 48, dir: k.facing, isPiercing: false }
      ));
      for (let p = 0; p < 4; p++) {
        this.particles.push({
          x: k.x + (k.facing === 1 ? k.width : 0),
          y: k.y + k.height / 2,
          vx: (Math.random() - 0.5) * 3,
          vy: (Math.random() - 0.5) * 3,
          color: ['#ffffff', '#bae6fd', '#38bdf8'][p % 3],
          radius: 2.5 + Math.random() * 2,
          life: 14
        });
      }
    } else if (ability === 'magic') {
      // 3.1 매직 기본 공격: 카드를 발사한다. 거리가 길다. 데미지 2
      if (window.soundEngine.playMagicCard) window.soundEngine.playMagicCard();
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 6 : -26),
        k.y + k.height / 2 - 2,
        k.facing * 13,
        0,
        'magic_card',
        { radius: 13, damage: 2, life: 90, dir: k.facing, isPiercing: false } // 사거리 긺
      ));
    } else if (ability === 'yoyo') {
      // 4.1 요요 기본 공격: 요요를 앞으로 뻗고 한바퀴 빙글 돌고 회수 (부딪힌 몹 모두 데미지 3)
      if (window.soundEngine.playYoyoThrow) window.soundEngine.playYoyoThrow();
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 8 : -28),
        k.y + k.height / 2,
        k.facing * 9.5,
        0,
        'yoyo_throw',
        { radius: 16, damage: 3, life: 75, dir: k.facing, isPiercing: true, owner: k, extendMax: 135, loopRadius: 32 }
      ));
    } else if (ability === 'origami') {
      if (k.paperCraft) {
        const pcType = k.paperCraft.type;
        if (pcType === 'spider') {
          // 종이거미: 거미줄을 뿜는다 (데미지 2, 명중 시 속박)
          if (window.soundEngine.playCutterThrow) window.soundEngine.playCutterThrow();
          this.projectiles.push(new window.Projectile(
            k.x + (k.facing === 1 ? k.width + 8 : -24),
            k.y + k.height / 2,
            k.facing * 10,
            0,
            'paper_web',
            { radius: 15, damage: 2, life: 70, dir: k.facing, isPiercing: false }
          ));
        } else if (pcType === 'bear') {
          // 곰: 곰손톱으로 할퀸다 (데미지 3)
          window.soundEngine.playSwordSlash();
          k.paperMeleeEffect = { type: 'bear_claw', timer: 14, dir: k.facing };
          const hx = k.x + (k.facing === 1 ? k.width - 6 : -62);
          this.checkMeleeHitbox(hx, k.y - 10, 68, k.height + 24, 3);
        } else if (pcType === 'eagle') {
          // 독수리: 부리로 공격한다 (데미지 3)
          window.soundEngine.playSwordSlash();
          k.paperMeleeEffect = { type: 'eagle_beak', timer: 12, dir: k.facing };
          const hx = k.x + (k.facing === 1 ? k.width - 4 : -56);
          this.checkMeleeHitbox(hx, k.y - 6, 60, k.height + 16, 3);
        } else if (pcType === 'bee') {
          // 벌: 이빨로 깨문다 (데미지 4)
          window.soundEngine.playSwordSlash();
          k.paperMeleeEffect = { type: 'bee_bite', timer: 12, dir: k.facing };
          const hx = k.x + (k.facing === 1 ? k.width - 4 : -54);
          this.checkMeleeHitbox(hx, k.y - 6, 58, k.height + 16, 4);
        }
      } else {
        // 1.1 종이접기 기본 공격: 종이학을 날린다 (데미지 3)
        if (window.soundEngine.playWingFlap) window.soundEngine.playWingFlap();
        this.projectiles.push(new window.Projectile(
          k.x + (k.facing === 1 ? k.width + 8 : -24),
          k.y + k.height / 2 - 2,
          k.facing * 10.5,
          0,
          'paper_crane',
          { radius: 14, damage: 3, life: 80, dir: k.facing, isPiercing: false }
        ));
      }
    }
  }

  // ==========================================
  // 카피 능력 필살기 발동
  // ==========================================
  triggerKirbySpecial() {
    const k = this.kirby;
    const ability = window.gameState.currentAbility;
    k.isSpecial = true;
    window.gameState.specialCooldown = ABILITIES[ability].specialMaxCooldown || 140;

    if (ability === 'sword') {
      // 스워드 빔: 칼질과 함께 레이저빔 발사 (공격력 6, 쿨타임 10초)
      k.specialTimer = 25;
      window.soundEngine.playSwordBeam();
      this.addScreenShake(6);
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 10 : -30),
        k.y + k.height / 2,
        k.facing * 13,
        0,
        'sword_beam',
        { radius: 32, damage: 6, life: 80, dir: k.facing, isPiercing: true }
      ));
    } else if (ability === 'cutter') {
      // 마이티 커터: 거대하고 강력한 관통 황금 부메랑 (공격력 5, 쿨타임 10초)
      k.specialTimer = 25;
      window.soundEngine.playMightyCutter();
      this.addScreenShake(6);
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 10 : -30),
        k.y + k.height / 2,
        k.facing * 11,
        0,
        'mighty_cutter',
        { radius: 36, damage: 5, life: 90, dir: k.facing, isPiercing: true }
      ));
    } else if (ability === 'fire') {
      // 파이어 대시: 전신 불꽃 돌진 무적기 (공격력 6, 쿨타임 10초)
      k.specialTimer = 35;
      window.soundEngine.playFireDash();
      k.invulnerableTimer = 42;
      k.vx = k.facing * 16;
      k.dashHitSet = new Set();
      this.addScreenShake(7);
      for (let i = 0; i < 18; i++) {
        this.particles.push({
          x: k.x + (Math.random() - 0.5) * 20,
          y: k.y + (Math.random() - 0.5) * 20,
          vx: -k.facing * (2 + Math.random() * 5),
          vy: (Math.random() - 0.5) * 4,
          color: ['#f97316', '#ef4444', '#fde047', '#ff6b81'][i % 4],
          radius: 5 + Math.random() * 3,
          life: 30
        });
      }
    } else if (ability === 'ice') {
      // 꽁꽁 가드: 커비가 꽁꽁 얼어 모든 공격 완전 방어 (지속시간 3초 = 180프레임, 쿨타임 10초)
      k.isIceGuarding = true;
      k.iceGuardTimer = 180; // 3초 (60fps * 3)
      k.invulnerableTimer = 185;
      window.soundEngine.playIceGuard();
      this.addScreenShake(5);
      this.enemies.forEach(e => {
        if (Math.hypot(e.x - k.x, e.y - k.y) < 140) {
          e.freezeGauge = 100;
        }
      });
    } else if (ability === 'sand') {
      // 2.3 샌드 필살기 1: 모래성이 커비 앞과 뒤로 올라오고 공격력 8, 쿨타임 10초
      k.specialTimer = 35;
      if (window.soundEngine.playSandCastle) {
        window.soundEngine.playSandCastle();
      } else {
        window.soundEngine.playBombExplode();
      }
      this.addScreenShake(8);
      const castleY = k.y + k.height;

      [-55, 55].forEach(offset => {
        const cx = k.x + k.width / 2 + offset;
        this.projectiles.push(new window.Projectile(
          cx,
          castleY - 25,
          0,
          -0.8,
          'sand_castle',
          { radius: 36, damage: 8, life: 48, dir: k.facing, isPiercing: true }
        ));
        this.checkMeleeHitbox(cx - 30, castleY - 60, 60, 70, 8);
        for (let p = 0; p < 10; p++) {
          this.particles.push({
            x: cx + (Math.random() - 0.5) * 30,
            y: castleY,
            vx: (Math.random() - 0.5) * 6,
            vy: -3 - Math.random() * 5,
            color: ['#fde047', '#eab308', '#ca8a04', '#fef08a'][p % 4],
            radius: 4 + Math.random() * 4,
            life: 25
          });
        }
      });
    } else if (ability === 'beetle') {
      // 3.3 비틀 필살기 공격 1: 스파이럴 뿔이 솟아오르면서 적들이 솟구치면 날아간다. 공격력 8, 낙하대미지 1, 쿨타임 12초
      k.specialTimer = 35;
      if (window.soundEngine.playSpiralHorn) {
        window.soundEngine.playSpiralHorn();
      } else {
        window.soundEngine.playSwordBeam();
      }
      this.addScreenShake(9);
      const hornCenterX = k.x + (k.facing === 1 ? k.width + 30 : -30);
      const groundY = k.y + k.height;

      this.projectiles.push(new window.Projectile(
        hornCenterX,
        groundY - 35,
        0,
        -3,
        'spiral_horn',
        { radius: 45, damage: 8, life: 32, dir: k.facing, isPiercing: true }
      ));

      // 주변 적들을 위로 솟구치게 띄움 (공격력 8, vy = -16, isKnockedUp = true)
      for (const e of this.enemies) {
        if (e.isDead) continue;
        if (Math.hypot((e.x + e.width / 2) - hornCenterX, (e.y + e.height / 2) - groundY) < 135) {
          e.hp -= 8;
          e.vy = -16;
          e.vx = (e.x >= hornCenterX ? 1 : -1) * (3 + Math.random() * 3);
          e.isGrounded = false;
          e.isKnockedUp = true;
          window.soundEngine.playHit();
          this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
          if (e.hp <= 0) this.killEnemy(e);
        }
      }

      // 보스도 일정 거리만큼 위로 솟구쳤다 떨어진다 (공격력 8, vy = -12, isKnockedUp = true)
      if (this.boss && !this.boss.isDead) {
        const b = this.boss;
        if (Math.hypot((b.x + b.width / 2) - hornCenterX, (b.y + b.height / 2) - groundY) < 180) {
          b.takeDamage(8);
          b.vy = -12;
          b.isKnockedUp = true;
          b.isGrounded = false;
          window.soundEngine.playHit();
          this.spawnExplosion(b.x + b.width / 2, b.y + b.height / 2);
          this.addScreenShake(8);
        }
      }

      // 파괴벽 타격 (공격력 8)
      this.checkMeleeHitboxNoBoss(hornCenterX - 45, groundY - 70, 90, 80, 8);
    } else if (ability === 'jet') {
      // 1. 제트 필살기 1: 제트 커터 날개를 2개 발사한다. 공격력 6, 쿨타임 8초
      k.specialTimer = 24;
      if (window.soundEngine.playMightyCutter) window.soundEngine.playMightyCutter();
      this.addScreenShake(6);
      [-2.2, 2.2].forEach(angleVy => {
        this.projectiles.push(new window.Projectile(
          k.x + (k.facing === 1 ? k.width + 6 : -26),
          k.y + k.height / 2 + angleVy * 6,
          k.facing * 13,
          angleVy,
          'jet_cutter',
          { radius: 24, damage: 6, life: 75, dir: k.facing, isPiercing: true }
        ));
      });
    } else if (ability === 'armor') {
      // 2. 아머 필살기 1: 파이어볼을 발사한다. 벽을 뛰어넘을수 있다. 대미지 5, 쿨타임 8초
      k.specialTimer = 25;
      if (window.soundEngine.playFireDash) window.soundEngine.playFireDash();
      this.addScreenShake(6);
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 10 : -30),
        k.y + 4,
        k.facing * 8,
        -9.5,
        'armor_fireball',
        { radius: 18, damage: 5, life: 90, gravity: 0.32, dir: k.facing, isPiercing: false, canLeapWalls: true }
      ));
    } else if (ability === 'leaf') {
      // 1.2 리프 필살기 1: 리프토네이도 (몸에 나뭇잎을 두른 채로 공격, 데미지 9, 쿨타임 14초, 지속시간 4초 = 240프레임)
      k.isLeafTornadoActive = true;
      k.leafTornadoTimer = 240; // 4초
      k.leafTornadoHitCooldown = 0;
      k.invulnerableTimer = 245;
      if (window.soundEngine.playLeafTornado) window.soundEngine.playLeafTornado();
      this.addScreenShake(6);
      for (let p = 0; p < 16; p++) {
        this.particles.push({
          x: k.x + k.width / 2 + (Math.random() - 0.5) * 30,
          y: k.y + k.height / 2 + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 6,
          vy: (Math.random() - 0.5) * 6,
          color: ['#10b981', '#34d399', '#059669', '#a7f3d0'][p % 4],
          radius: 4 + Math.random() * 3,
          life: 25
        });
      }
    } else if (ability === 'wing') {
      // 2.2 윙 필살기 1: 콘돌 박치기 (머리로 현재 층에서 바로 윗층으로 어퍼컷 박치기, 현재층과 윗층 몹 동시 타격, 데미지 7, 쿨타임 10초)
      k.isCondorHeadbutting = true;
      k.condorTimer = 22;
      k.vy = -14.5;
      k.vx = k.facing * 3;
      k.invulnerableTimer = 26;
      k.isGrounded = false;
      if (window.soundEngine.playWingFlap) window.soundEngine.playWingFlap();
      this.addScreenShake(7);

      // 현재층과 바로 윗층을 아우르는 수직 관통 공격 판정 (폭 75, 높이 180)
      const condorBoxX = k.x + (k.facing > 0 ? -15 : -35);
      const condorBoxY = k.y - 150;
      const condorBoxW = k.width + 50;
      const condorBoxH = k.height + 155;
      this.checkMeleeHitbox(condorBoxX, condorBoxY, condorBoxW, condorBoxH, 7);

      for (let p = 0; p < 14; p++) {
        this.particles.push({
          x: k.x + k.width / 2 + (Math.random() - 0.5) * 30,
          y: k.y + k.height / 2 + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 7,
          vy: -2 - Math.random() * 6,
          color: ['#ffffff', '#bae6fd', '#38bdf8', '#facc15'][p % 4],
          radius: 3 + Math.random() * 3,
          life: 22
        });
      }
    } else if (ability === 'magic') {
      // 3.2 매직 필살기 1: 삐애로 설치 (앞으로 뛰어감, 4명 처치 후 사라짐, 보스 미공격, 1층만 이동, 함정 낙하, 데미지 8, 쿨타임 10초)
      k.specialTimer = 20;
      if (!this.clowns) this.clowns = [];
      const clownX = k.x + (k.facing === 1 ? k.width + 8 : -42);
      const clownY = k.y + k.height - 42;
      this.clowns.push(new window.MagicClown(clownX, clownY, k.facing, this));
      if (window.soundEngine.playClownSpawn) window.soundEngine.playClownSpawn();
      this.addScreenShake(5);
      for (let p = 0; p < 10; p++) {
        this.particles.push({
          x: clownX + 16 + (Math.random() - 0.5) * 20,
          y: clownY + 20 + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 4,
          vy: -2 - Math.random() * 4,
          color: ['#ec4899', '#38bdf8', '#facc15', '#a855f7'][p % 4],
          radius: 3 + Math.random() * 3,
          life: 20
        });
      }
    } else if (ability === 'yoyo') {
      // 4.2 요요 필살기 1: 요요를 크게 만들어 망치처럼 찍는다. 데미지 9, 쿨타임 13초
      k.specialTimer = 22;
      if (window.soundEngine.playYoyoHammer) window.soundEngine.playYoyoHammer();
      this.addScreenShake(8);
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 26 : -26),
        k.y - 35,
        k.facing * 4,
        12,
        'yoyo_hammer',
        { radius: 34, damage: 9, life: 36, dir: k.facing, isPiercing: false }
      ));
    } else if (ability === 'origami') {
      // 1.2 종이접기 필살기 1: 부채 휘두르기 (데미지 5, 쿨타임 6초, 주변 적들을 바람으로 날림)
      k.specialTimer = 24;
      k.origamiFanTimer = 24;
      if (window.soundEngine.playWingFlap) window.soundEngine.playWingFlap();
      this.addScreenShake(6);

      const fanX = k.x - 105;
      const fanY = k.y - 55;
      const fanW = k.width + 210;
      const fanH = k.height + 100;
      const kCenterX = k.x + k.width / 2;

      for (const e of this.enemies) {
        if (e.isDead) continue;
        if (
          e.x < fanX + fanW &&
          e.x + e.width > fanX &&
          e.y < fanY + fanH &&
          e.y + e.height > fanY
        ) {
          e.hp -= 5;
          const pushDir = (e.x + e.width / 2 >= kCenterX) ? 1 : -1;
          e.vx = pushDir * 14;
          e.vy = -8.5;
          e.isGrounded = false;
          window.soundEngine.playHit();
          if (e.hp <= 0) this.killEnemy(e);
        }
      }

      if (this.boss && !this.boss.isDead) {
        const b = this.boss;
        if (b.x < fanX + fanW && b.x + b.width > fanX && b.y < fanY + fanH && b.y + b.height > fanY) {
          b.takeDamage(5, kCenterX, k.y + k.height / 2, this);
        }
        if (b.clones) {
          for (const c of b.clones) {
            if (!c.isDead && !c.isDying && c.x < fanX + fanW && c.x + c.width > fanX && c.y < fanY + fanH && c.y + c.height > fanY) {
              c.takeDamage(5);
            }
          }
        }
      }

      for (const dw of this.destructibleWalls) {
        if (!dw.isBroken && dw.x < fanX + fanW && dw.x + dw.w > fanX && dw.y < fanY + fanH && dw.y + dw.h > fanY) {
          this.damageDestructibleWall(dw, 5);
        }
      }

      for (let p = 0; p < 16; p++) {
        const dirSign = (p % 2 === 0) ? 1 : -1;
        this.particles.push({
          x: kCenterX + dirSign * (15 + Math.random() * 25),
          y: k.y + k.height / 2 + (Math.random() - 0.5) * 40,
          vx: dirSign * (5 + Math.random() * 6),
          vy: (Math.random() - 0.5) * 4,
          color: ['#ffffff', '#fef3c7', '#fde68a', '#38bdf8'][p % 4],
          radius: 3 + Math.random() * 3,
          life: 22
        });
      }
    }
  }

  // ==========================================
  // 카피 능력 필살기 2 발동 (C키)
  // ==========================================
  triggerKirbySpecial2() {
    const k = this.kirby;
    const ability = window.gameState.currentAbility;
    const abilityDef = ABILITIES[ability];
    if (!abilityDef || !abilityDef.special2Name) return;

    window.gameState.special2Cooldown = abilityDef.special2MaxCooldown || 360;

    if (ability === 'sword') {
      // 4.1 스워드 필살기 2: 회전베기 (공격력 3, 쿨타임 5초)
      k.isSpinSlashing = true;
      k.spinSlashTimer = 22;
      k.spinSlashHitSet = new Set();
      window.soundEngine.playSwordSlash();
      this.addScreenShake(5);
    } else if (ability === 'cutter') {
      // 4.2 커터 필살기 2: 커터 백력참 (공격력 4, 쿨타임 7초)
      k.isCutterSmashing = true;
      k.cutterSmashPhase = 'jump';
      k.cutterSmashTimer = 10;
      k.vy = -7.5;
      k.vx = k.facing * 4;
      k.isGrounded = false;
      k.cutterSmashHitSet = new Set();
      window.soundEngine.playCutterThrow();
      this.addScreenShake(5);
    } else if (ability === 'fire') {
      // 4.3 파이어 필살기 2: 화산폭발 (머리 위에서 대미지 4 파이어볼 5개 여러방향 분출, 쿨타임 4초)
      window.soundEngine.playFireDash();
      this.addScreenShake(7);
      const angles = [-140, -115, -90, -65, -40];
      for (let i = 0; i < 5; i++) {
        const rad = angles[i] * Math.PI / 180;
        const speed = 7.5 + Math.random() * 2.0;
        this.projectiles.push(new window.Projectile(
          k.x + k.width / 2,
          k.y - 12,
          Math.cos(rad) * speed,
          Math.sin(rad) * speed,
          'volcano_fireball',
          { radius: 14, damage: 4, life: 85, gravity: 0.38, dir: k.facing }
        ));
      }
      for (let p = 0; p < 15; p++) {
        this.particles.push({
          x: k.x + k.width / 2 + (Math.random() - 0.5) * 20,
          y: k.y - 10,
          vx: (Math.random() - 0.5) * 6,
          vy: -3 - Math.random() * 5,
          color: ['#ef4444', '#f97316', '#fde047', '#ff6b81'][p % 4],
          radius: 4 + Math.random() * 4,
          life: 25
        });
      }
    } else if (ability === 'ice') {
      // 4.4 프리즈(아이스) 필살기 2: 꽁꽁 프리즈 (돔 방어막, 공격력 4, 지속시간 3초, 쿨타임 8초)
      k.isFreezeDomeActive = true;
      k.freezeDomeTimer = 180; // 3초
      k.freezeDomeHitCooldown = 0;
      window.soundEngine.playIceGuard();
      this.addScreenShake(6);
    } else if (ability === 'sand') {
      // 2.4 샌드 필살기 2: 손이 모래로 변하고 적을 때린다 (공격력 5, 쿨타임 7초, 모래손 지속시간 3초 = 180프레임)
      k.isSandHandActive = true;
      k.sandHandTimer = 180;
      k.sandHandHitCooldown = 0;
      if (window.soundEngine.playSandHand) {
        window.soundEngine.playSandHand();
      } else {
        window.soundEngine.playHit();
      }
      this.addScreenShake(6);
      this.spawnSandHandHit(5);
    } else if (ability === 'beetle') {
      // 3.4 비틀 필살기 공격 2: 기가뿔. 커비가 날아올랐다가 앞으로 대각선으로 내려꽂는다 (대미지 5, 쿨타임 6초)
      k.isGigaHornDiving = true;
      k.gigaHornPhase = 'ascend';
      k.gigaHornTimer = 12;
      k.vy = -13;
      k.vx = k.facing * 3;
      k.isGrounded = false;
      k.invulnerableTimer = 35;
      k.gigaHornHitSet = new Set();
      if (window.soundEngine.playGigaHorn) {
        window.soundEngine.playGigaHorn();
      } else {
        window.soundEngine.playSwordSlash();
      }
      this.addScreenShake(6);
    } else if (ability === 'jet') {
      // 1. 제트 필살기 2: 로켓 박치기로 앞으로 날라가며 머리로 박치기 한다. 공격력 10, 쿨타임 10초
      k.isRocketHeadbutting = true;
      k.rocketTimer = 26;
      k.rocketHitSet = new Set();
      k.vx = k.facing * 18;
      k.vy = 0;
      k.invulnerableTimer = 32;
      if (window.soundEngine.playRocketHeadbutt) {
        window.soundEngine.playRocketHeadbutt();
      } else {
        window.soundEngine.playBombExplode();
      }
      this.addScreenShake(8);
    } else if (ability === 'armor') {
      // 2. 아머 필살기 2: 불꽃과 전기가 섞인 기관포를 발사한다. 공격 범위가 넓다. 공격력 7, 쿨타임 10초
      if (window.soundEngine.playVulcanCannon) {
        window.soundEngine.playVulcanCannon();
      } else {
        window.soundEngine.playBombExplode();
      }
      this.addScreenShake(9);
      const angles = [-22, -15, -7, 0, 7, 15, 22];
      for (let i = 0; i < angles.length; i++) {
        const rad = angles[i] * Math.PI / 180;
        const spd = 12.5 + (Math.random() - 0.5) * 2;
        this.projectiles.push(new window.Projectile(
          k.x + (k.facing === 1 ? k.width + 12 : -32),
          k.y + k.height / 2 + Math.sin(rad) * 8,
          Math.cos(rad) * spd * k.facing,
          Math.sin(rad) * spd,
          'armor_vulcan',
          { radius: 16, damage: 7, life: 65, dir: k.facing, isPiercing: true }
        ));
      }
      for (let p = 0; p < 16; p++) {
        this.particles.push({
          x: k.x + (k.facing === 1 ? k.width + 10 : -10),
          y: k.y + Math.random() * k.height,
          vx: k.facing * (2 + Math.random() * 5),
          vy: (Math.random() - 0.5) * 5,
          color: ['#f97316', '#38bdf8', '#c084fc', '#fde047'][p % 4],
          radius: 3 + Math.random() * 3,
          life: 20
        });
      }
    } else if (ability === 'leaf') {
      // 1.3 리프 필살기 2: 리프 어퍼컷 (나뭇잎으로 줄기를 만들어 어퍼컷으로 공격, 데미지 5, 쿨타임 6초)
      k.isLeafUppercut = true;
      k.leafUppercutTimer = 18;
      k.vy = -10;
      k.vx = k.facing * 3;
      k.isGrounded = false;
      if (window.soundEngine.playLeafAttack) window.soundEngine.playLeafAttack();
      this.addScreenShake(6);

      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 10 : -30),
        k.y + k.height - 20,
        k.facing * 2,
        -6,
        'leaf_uppercut',
        { radius: 28, damage: 5, life: 25, dir: k.facing, isPiercing: true }
      ));
      this.checkMeleeHitbox(k.x + (k.facing > 0 ? 0 : -35), k.y - 45, k.width + 35, k.height + 55, 5);

      for (let p = 0; p < 12; p++) {
        this.particles.push({
          x: k.x + k.width / 2 + (Math.random() - 0.5) * 20,
          y: k.y + k.height - Math.random() * 30,
          vx: (Math.random() - 0.5) * 4,
          vy: -4 - Math.random() * 5,
          color: ['#10b981', '#34d399', '#059669', '#a7f3d0'][p % 4],
          radius: 3 + Math.random() * 3,
          life: 20
        });
      }
    } else if (ability === 'wing') {
      // 2.3 윙 필살기 2: 폭풍 (폭풍 바람을 앞으로 발사한다. 데미지 4, 쿨타임 10초)
      if (window.soundEngine.playWindStorm) window.soundEngine.playWindStorm();
      this.addScreenShake(6);
      this.projectiles.push(new window.Projectile(
        k.x + (k.facing === 1 ? k.width + 10 : -30),
        k.y + k.height / 2 - 5,
        k.facing * 8.5,
        0,
        'wing_storm',
        { radius: 32, damage: 4, life: 80, dir: k.facing, isPiercing: true }
      ));
      for (let p = 0; p < 10; p++) {
        this.particles.push({
          x: k.x + (k.facing === 1 ? k.width : 0),
          y: k.y + k.height / 2 + (Math.random() - 0.5) * 24,
          vx: k.facing * (3 + Math.random() * 4),
          vy: (Math.random() - 0.5) * 4,
          color: ['#e0f2fe', '#bae6fd', '#38bdf8', '#ffffff'][p % 4],
          radius: 4 + Math.random() * 3,
          life: 22
        });
      }
    } else if (ability === 'magic') {
      // 3.3 매직 필살기 2: 갈매기 두마리소환 (벽과 발판을 뚫고 적을 찾아 날아가 자폭, 폭발 광역공격 데미지 5, 쿨타임 5초)
      if (window.soundEngine.playWingFlap) window.soundEngine.playWingFlap();
      this.addScreenShake(5);
      [-1, 1].forEach((dir, idx) => {
        this.projectiles.push(new window.Projectile(
          k.x + k.width / 2 + dir * 16,
          k.y - 12,
          dir * 3.5,
          -4.5 + idx * 1.5,
          'magic_seagull',
          { radius: 18, damage: 5, life: 140, dir: k.facing, isPiercing: true }
        ));
      });
      for (let p = 0; p < 8; p++) {
        this.particles.push({
          x: k.x + k.width / 2,
          y: k.y - 10,
          vx: (Math.random() - 0.5) * 5,
          vy: -2 - Math.random() * 3,
          color: ['#ffffff', '#ec4899', '#f472b6', '#cbd5e1'][p % 4],
          radius: 3 + Math.random() * 2,
          life: 18
        });
      }
    } else if (ability === 'yoyo') {
      // 4.3 요요 필살기 2: 요요를 크게 회전시킨다. 데미지 5, 쿨타임 6초, 지속 2.5초 (150프레임)
      k.isYoyoSpinActive = true;
      k.yoyoSpinTimer = 150; // 2.5초
      k.yoyoSpinHitCooldown = 0;
      if (window.soundEngine.playYoyoThrow) window.soundEngine.playYoyoThrow();
      this.addScreenShake(6);
      for (let p = 0; p < 12; p++) {
        this.particles.push({
          x: k.x + k.width / 2 + (Math.random() - 0.5) * 30,
          y: k.y + k.height / 2 + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 5,
          vy: (Math.random() - 0.5) * 5,
          color: ['#a855f7', '#c084fc', '#facc15', '#ffffff'][p % 4],
          radius: 3 + Math.random() * 3,
          life: 20
        });
      }
    } else if (ability === 'origami') {
      // 1.3 종이접기 필살기 2: 페이퍼 크래프트 (거미, 곰, 독수리, 벌 랜덤 탑승, 내구도 10, 파괴 이후 쿨타임 30초)
      const craftTypes = ['spider', 'bear', 'eagle', 'bee'];
      const chosen = craftTypes[Math.floor(Math.random() * craftTypes.length)];
      k.paperCraft = { type: chosen, hp: 10, maxHp: 10 };
      // 파괴 이후 쿨타임 30초가 시작되므로 탑승 시점에는 쿨타임을 0으로 유지
      window.gameState.special2Cooldown = 0;

      const names = { spider: '종이거미 🕷️', bear: '종이곰 🐻', eagle: '종이독수리 🦅', bee: '종이벌 🐝' };
      if (this.game && this.game.showSpeech) {
        this.game.showSpeech('페이퍼 크래프트!', `${names[chosen]}를 접어 올라탔습니다! (내구도 10)`);
      }
      if (window.soundEngine.playWaddleRescue) window.soundEngine.playWaddleRescue();
      this.addScreenShake(5);
      for (let p = 0; p < 14; p++) {
        this.particles.push({
          x: k.x + k.width / 2 + (Math.random() - 0.5) * 30,
          y: k.y + k.height / 2 + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 6,
          vy: -2 - Math.random() * 4,
          color: ['#ffffff', '#fef3c7', '#f59e0b', '#fbbf24'][p % 4],
          radius: 3.5 + Math.random() * 2.5,
          life: 22
        });
      }
    }
  }

  spawnSandHandHit(damage = 5) {
    const k = this.kirby;
    const handX = k.x + (k.facing > 0 ? k.width : -45);
    const handY = k.y - 12;
    const handW = 45;
    const handH = k.height + 24;
    this.checkMeleeHitbox(handX, handY, handW, handH, damage);
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: handX + Math.random() * handW,
        y: handY + Math.random() * handH,
        vx: k.facing * (3 + Math.random() * 4),
        vy: (Math.random() - 0.5) * 3,
        color: ['#fde047', '#eab308', '#ca8a04'][i % 3],
        radius: 4 + Math.random() * 3,
        life: 18
      });
    }
  }

  destroyDroneMissilesInBox(x, y, w, h) {
    if (!this.bossProjectiles) return;
    for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
      const bp = this.bossProjectiles[i];
      if (bp.type !== 'drone_missile' || bp.life <= 0) continue;
      const r = bp.radius || 10;
      if (bp.x + r > x && bp.x - r < x + w && bp.y + r > y && bp.y - r < y + h) {
        bp.life = 0;
        this.spawnExplosion(bp.x, bp.y);
        window.soundEngine.playHit();
      }
    }
  }

  checkMeleeHitbox(x, y, w, h, damage = 1) {
    this.destroyDroneMissilesInBox(x, y, w, h);

    // 1. 적 몬스터 타격 판정
    for (const e of this.enemies) {
      if (e.isDead) continue;
      if (x < e.x + e.width && x + w > e.x && y < e.y + e.height && y + h > e.y) {
        e.hp -= damage;
        e.vx = this.kirby.facing * 6;
        window.soundEngine.playHit();
        if (e.hp <= 0) this.killEnemy(e);
      }
    }

    // 2. 막힌 벽 (solidWalls - 내구도 30) 타격 판정 (요구사항: 막힌 벽도 30의 공격을 받으면 부서진다)
    for (const sw of this.solidWalls) {
      if (!sw.isBroken) {
        if (x < sw.x + sw.w && x + w > sw.x && y < sw.y + sw.h && y + h > sw.y) {
          this.damageSolidWall(sw, damage);
        }
      }
    }

    // 3. 칼질로 뚫리는 벽(destructibleWalls - 내구도 2) 직접 타격 판정
    for (const dw of this.destructibleWalls) {
      if (!dw.isBroken) {
        if (x < dw.x + dw.w && x + w > dw.x && y < dw.y + dw.h && y + h > dw.y) {
          this.damageDestructibleWall(dw, damage);
        }
      }
    }

    // 4. 에너지 회복 아이템 (+10 HP) 공격 판정 (요구사항: 아이템을 공격하면 에너지가 10만큼 찬다)
    for (const item of this.energyItems) {
      if (!item.isCollected) {
        if (x < item.x + item.w && x + w > item.x && y < item.y + item.h && y + h > item.y) {
          this.hitEnergyItem(item);
        }
      }
    }

    // 5. 스크래치 보스 덩굴 타격 판정 (요구사항 1.4: 덩굴의 에너지는 3)
    for (let vi = this.scratchVines.length - 1; vi >= 0; vi--) {
      const v = this.scratchVines[vi];
      if (!v.isBroken) {
        if (x < v.x + v.w && x + w > v.x && y < v.y + v.h && y + h > v.y) {
          v.hp -= damage;
          window.soundEngine.playHit();
          this.spawnExplosion(v.x + v.w / 2, v.y + v.h / 2);
          if (v.hp <= 0) {
            v.isBroken = true;
            this.scratchVines.splice(vi, 1);
          }
        }
      }
    }

    // 6. 보스 및 와일드 분신 직접 근접 타격 판정
    if (this.boss && !this.boss.isDead) {
      const b = this.boss;
      if (x < b.x + b.width && x + w > b.x && y < b.y + b.height && y + h > b.y) {
        b.takeDamage(damage, x + w / 2, y + h / 2, this);
      }
      if (b.clones && b.clones.length > 0) {
        for (const c of b.clones) {
          if (!c.isDead && !c.isDying) {
            if (x < c.x + c.width && x + w > c.x && y < c.y + c.height && y + h > c.y) {
              c.takeDamage(damage);
            }
          }
        }
      }
    }
  }

  // 파이어 대시 전용: 보스 타격 제외 버전 (보스는 dashHitSet으로 별도 처리)
  checkMeleeHitboxNoBoss(x, y, w, h, damage = 1) {
    this.destroyDroneMissilesInBox(x, y, w, h);

    // 1. 적 몬스터 타격 판정
    for (const e of this.enemies) {
      if (e.isDead) continue;
      if (x < e.x + e.width && x + w > e.x && y < e.y + e.height && y + h > e.y) {
        e.hp -= damage;
        e.vx = this.kirby.facing * 6;
        window.soundEngine.playHit();
        if (e.hp <= 0) this.killEnemy(e);
      }
    }

    // 2. 막힌 벽 타격 판정
    for (const sw of this.solidWalls) {
      if (!sw.isBroken) {
        if (x < sw.x + sw.w && x + w > sw.x && y < sw.y + sw.h && y + h > sw.y) {
          this.damageSolidWall(sw, damage);
        }
      }
    }

    // 3. 파괴벽 타격 판정
    for (const dw of this.destructibleWalls) {
      if (!dw.isBroken) {
        if (x < dw.x + dw.w && x + w > dw.x && y < dw.y + dw.h && y + h > dw.y) {
          this.damageDestructibleWall(dw, damage);
        }
      }
    }

    // 4. 에너지 아이템 공격 판정
    for (const item of this.energyItems) {
      if (!item.isCollected) {
        if (x < item.x + item.w && x + w > item.x && y < item.y + item.h && y + h > item.y) {
          this.hitEnergyItem(item);
        }
      }
    }

    // 5. 덩굴 타격 판정
    for (let vi = this.scratchVines.length - 1; vi >= 0; vi--) {
      const v = this.scratchVines[vi];
      if (!v.isBroken) {
        if (x < v.x + v.w && x + w > v.x && y < v.y + v.h && y + h > v.y) {
          v.hp -= damage;
          window.soundEngine.playHit();
          this.spawnExplosion(v.x + v.w / 2, v.y + v.h / 2);
          if (v.hp <= 0) {
            v.isBroken = true;
            this.scratchVines.splice(vi, 1);
          }
        }
      }
    }

    // 6. 와일드 분신 타격 판정
    if (this.boss && this.boss.clones && this.boss.clones.length > 0) {
      for (const c of this.boss.clones) {
        if (!c.isDead && !c.isDying) {
          if (x < c.x + c.width && x + w > c.x && y < c.y + c.height && y + h > c.y) {
            c.takeDamage(damage);
          }
        }
      }
    }
  }

  // ==========================================
  // 폭탄 블록 및 지하 진입 로직
  // ==========================================
  updateBombBlocks(keys) {
    for (const b of this.bombBlocks) {
      if (b.isExploded) {
        // 이미 폭발하여 열린 통로: 커비가 아래키(S / Down)를 누르면 지하로 진입!
        if (Math.hypot(this.kirby.x - (b.x + b.w / 2), this.kirby.y - b.y) < 45) {
          if (keys['ArrowDown'] || keys['KeyS'] || keys['KeyE']) {
            keys['ArrowDown'] = false;
            keys['KeyS'] = false;
            keys['KeyE'] = false;
            this.enterUnderground(b);
          }
        }
        continue;
      }

      // 커비 투사체 충돌로 폭탄 터트리기
      for (const p of this.projectiles) {
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
          this.explodeBomb(b);
          p.markedForRemoval = true;
          break;
        }
      }

      // 커비 슬라이딩으로 폭탄 터트리기
      if (this.kirby.isSliding) {
        const k = this.kirby;
        if (k.x + k.width >= b.x && k.x <= b.x + b.w && k.y + k.height >= b.y && k.y <= b.y + b.h) {
          this.explodeBomb(b);
        }
      }
    }
  }

  explodeBomb(b) {
    b.isExploded = true;
    b.isOpenHole = true;
    this.spawnExplosion(b.x + b.w / 2, b.y + b.h / 2);
    this.addScreenShake(12);

    // 폭탄 위치 기억 (지하에서 구출 후 복귀할 위치)
    window.gameState.savedOvergroundPos = {
      x: b.x + b.w / 2 - 18,
      y: b.y - 45
    };

    this.game.showSpeech('비밀 통로 발견!', '폭탄이 터지며 지하로 통하는 비밀 통로가 열렸어! [아래키(S) 또는 E]로 들어가자!');
  }

  enterUnderground(b) {
    window.soundEngine.playWarp();
    // 지하 씬으로 전환
    this.game.startUnderground(this.mainStageId, this.subStageId);
  }

  // ==========================================
  // 웨이들 디 감옥 구출 로직
  // ==========================================
  updateCage(keys) {
    if (!this.cage || this.cage.isOpened) return;

    const c = this.cage;

    // 공격 투사체 피격으로 감옥 부수기
    for (const p of this.projectiles) {
      if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) {
        c.hp -= p.damage;
        window.soundEngine.playHit();
        p.markedForRemoval = true;
        if (c.hp <= 0) {
          this.rescueWaddleDees();
          break;
        }
      }
    }

    // 커비가 다가가서 E키 또는 스페이스를 눌러도 구출 가능
    if (keys && Math.hypot(this.kirby.x - (c.x + c.w / 2), this.kirby.y - (c.y + c.h / 2)) < 55) {
      if (keys['KeyE'] || keys['Space']) {
        keys['KeyE'] = false;
        this.rescueWaddleDees();
      }
    }
  }

  rescueWaddleDees() {
    if (this.cage.isOpened) return;
    this.cage.isOpened = true;
    const rescued = this.cage.waddleCount;

    const rescueId = `${this.mainStageId}-${this.subStageId}_${this.isUnderground ? 'under' : 'over'}`;
    window.gameState.addWaddleDee(rescueId, rescued);
    window.soundEngine.playWaddleRescue();
    this.addScreenShake(8);

    if (this.isUnderground) {
      // 지하에서 구출하면 지상의 원래 폭탄 위치로 자동 복귀!
      this.game.showSpeech(
        '웨이들 디 구출 완료!',
        `와아! 잡혀있던 웨이들 디 ${rescued}마리를 구출했어!\n지상의 원래 폭탄 위치로 안전하게 복귀합니다!`
      );
      setTimeout(() => {
        this.game.returnToOverground();
      }, 1500);
    } else {
      this.game.showSpeech(
        '웨이들 디 구출 완료!',
        `와아! 잡혀있던 웨이들 디 ${rescued}마리를 구출했어!`
      );
    }
  }

  // ==========================================
  // ==========================================
  // 적 몬스터 안전한 발판으로 드롭다운 (3층->2층, 2층->1층, 및 [3층->1층 직행] 지원)
  // ==========================================
  tryEnemyDropDown(e, preferGround = false) {
    if (e.y >= this.groundY - 35 || !e.isGrounded || e.dropCooldown > 0 || e.isDropping) return false;

    // 1. [3층 -> 1층 직행]: preferGround가 true이거나 커비가 1층에 있을 때, 중간 2층 발판을 통과하여 1층 지면으로 직행!
    if (preferGround) {
      const groundPlatform = this.platforms.find(p =>
        (p.tier === 1 || p.type === 'ground' || p.y >= this.groundY - 10) &&
        e.x + e.width * 0.75 > p.x && e.x + e.width * 0.25 < p.x + p.w
      );

      if (groundPlatform) {
        const currentPlatform = this.platforms.find(p =>
          e.x + e.width > p.x && e.x < p.x + p.w &&
          Math.abs(e.y + e.height - p.y) < 14
        );

        e.isDropping = true;
        e.dropTargetTier = 1; // 1층 지면 직행 표식 (중간 2층 발판 착지 패스)
        e.dropFromPlatform = currentPlatform || null;
        e.dropFromY = e.y;
        e.dropTargetPlatform = groundPlatform;
        e.dropTimer = 45;
        e.y += 12;
        e.vy = 3.0;
        e.isGrounded = false;
        e.dropCooldown = 60;
        return true;
      }
    }

    // 2. 일반 1단계 드롭다운 (3층 -> 2층, 2층 -> 1층): 바로 아래 안전 발판 탐색
    let targetPlatform = null;
    let closestDistY = Infinity;
    for (const p of this.platforms) {
      if (
        e.x + e.width * 0.75 > p.x &&
        e.x + e.width * 0.25 < p.x + p.w &&
        p.y >= e.y + e.height + 10 &&
        p.y <= e.y + e.height + 180
      ) {
        const distY = p.y - (e.y + e.height);
        if (distY < closestDistY) {
          closestDistY = distY;
          targetPlatform = p;
        }
      }
    }

    if (targetPlatform) {
      const currentPlatform = this.platforms.find(p =>
        e.x + e.width > p.x && e.x < p.x + p.w &&
        Math.abs(e.y + e.height - p.y) < 14
      );

      e.isDropping = true;
      e.dropTargetTier = targetPlatform.tier || 1;
      e.dropFromPlatform = currentPlatform || null;
      e.dropFromY = e.y;
      e.dropTargetPlatform = targetPlatform;
      e.dropTimer = 35;
      e.y += 10;
      e.vy = 2.5;
      e.isGrounded = false;
      e.dropCooldown = 60;
      return true;
    }
    return false;
  }

  // ==========================================
  // 요구사항 2: 길이 막혀있으면 막힌 길을 계속 가려 하지 않고 다른 길로 가면서 쫓아가기
  // (상단 발판 도약 우회, 하단 드롭다운 우회, 후퇴 우회로 탐색)
  // ==========================================
  handleBlockedMob(e, k, dxToKirby, dyToKirby) {
    if (e.isDropping || e.isGapJumping) return;

    // 1. 위쪽 우회로 탐색 (1층->2층, 2층->3층 상단 발판으로 점프하여 벽이나 구덩이를 위로 우회)
    const upperPlatform = this.platforms.find(p =>
      p.y < e.y && p.y >= e.y - 145 &&
      (e.x + e.width + 70 > p.x && e.x - 70 < p.x + p.w)
    );

    if (upperPlatform && e.isGrounded && e.jumpCooldown <= 0) {
      e.vy = -11.8;
      const targetMidX = upperPlatform.x + upperPlatform.w / 2;
      e.vx = (targetMidX > e.x ? 1 : -1) * (e.speed * 1.3);
      e.facing = e.vx > 0 ? 1 : -1;
      e.isGrounded = false;
      e.jumpCooldown = 50;
      e.detourTimer = 0;
      return;
    }

    // 2. 아래쪽 우회로 탐색 (공중 발판에서 아래 발판으로 드롭다운 우회, 3층에선 1층 직행도 가능)
    const canPlunge = (e.y <= 330 && Math.random() < 0.5);
    if (this.tryEnemyDropDown(e, canPlunge)) {
      e.detourTimer = 0;
      return;
    }

    // 3. 바로 위/아래로 갈 수 없으면, 막힌 길을 피해 반대 방향으로 후퇴 우회하여 다른 발판/사다리를 탐색!
    if (e.detourTimer <= 0) {
      e.detourTimer = 45 + Math.floor(Math.random() * 25);
      e.detourDir = -e.facing;
      e.facing = e.detourDir;
      e.vx = e.detourDir * e.speed;
    }
  }

  // ==========================================
  // 적 몬스터 업데이트 (능동적 커비 추적 AI: 1-2-3층 이동, 3->1 직행, 끊어진 길 갭점프, 우회로 개척)
  // ==========================================
  updateEnemies() {
    const k = this.kirby;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.isDead) continue;

      if (e.webbedTimer > 0) {
        e.webbedTimer--;
        e.vx = 0;
        e.animTime += 0.03;
        continue;
      }

      e.animTime += 0.15;
      if (e.jumpCooldown > 0) e.jumpCooldown--;
      if (e.dropCooldown > 0) e.dropCooldown--;
      if (e.detourTimer > 0) e.detourTimer--;

      if (e.dropTimer > 0) {
        e.dropTimer--;
        if (e.dropTimer <= 0) {
          e.isDropping = false;
          e.dropFromPlatform = null;
          e.dropTargetPlatform = null;
          e.dropTargetTier = null;
        }
      }
      if (e.isDropping && e.isGrounded) {
        e.isDropping = false;
        e.dropFromPlatform = null;
        e.dropTargetPlatform = null;
        e.dropTargetTier = null;
      }
      if (e.isGapJumping && e.isGrounded) {
        e.isGapJumping = false;
      }

      const dxToKirby = (k.x + k.width / 2) - (e.x + e.width / 2);
      const dyToKirby = (k.y + k.height / 2) - (e.y + e.height / 2);
      const distToKirby = Math.hypot(dxToKirby, dyToKirby);

      if (e.type === 'chomp_fish') {
        // [스테이지 3 몹: 덥석덥석물고기 AI]
        // 요구사항: 직진 대쉬공격이고, 층간이동 가능하고, 발판 없는 곳은 무시하고 대쉬가능하다. 막힌벽을 공격하여 파괴 가능하다. 잡몹과 커비를 구분하지 않고 공격(공격력 5).
        // ※ 커비가 접근하기 전에 맵 전체를 돌며 뒤쪽 몹들을 전멸시키지 않도록, 커비가 1300px 이내로 접근했을 때 본격 돌진 순찰 발동!
        if (distToKirby > 1300) {
          e.animTime += 0.05;
          continue;
        }

        e.animTime += 0.2;
        e.vx = e.facing * e.speed;
        e.vy = Math.sin(e.animTime * 4) * 0.8;

        // 층간이동 (주기적으로 상/중/하 발판 높이로 부드럽게 고도 변경)
        e.tierChangeTimer = (e.tierChangeTimer || 0) - 1;
        if (e.tierChangeTimer <= 0) {
          e.tierChangeTimer = 100 + Math.floor(Math.random() * 80);
          const targetTiers = [180, 290, 400, this.groundY - 36];
          e.targetTierY = targetTiers[Math.floor(Math.random() * targetTiers.length)];
        }
        if (e.targetTierY !== undefined) {
          e.vy += (e.targetTierY - e.y) * 0.04;
        }

        e.x += e.vx;
        e.y += e.vy;

        // 자신의 순찰 구역(스폰 지점 기준 ±1200px) 및 맵 경계에서 반전
        const patrolMin = Math.max(150, (e.spawnX || e.x) - 1200);
        const patrolMax = Math.min(this.mapWidth - 150, (e.spawnX || e.x) + 1200);
        if (e.x < patrolMin) {
          e.x = patrolMin;
          e.facing = 1;
        } else if (e.x > patrolMax) {
          e.x = patrolMax;
          e.facing = -1;
        }

        // 막힌 벽 공격하여 파괴 (solidWalls & destructibleWalls)
        const checkWalls = [...this.solidWalls, ...this.destructibleWalls];
        for (const w of checkWalls) {
          if (w.isBroken) continue;
          if (
            e.x < w.x + w.w &&
            e.x + e.width > w.x &&
            e.y < w.y + w.h &&
            e.y + e.height > w.y
          ) {
            w.hp = 0;
            w.isBroken = true;
            this.spawnExplosion(w.x + w.w / 2, w.y + w.h / 2);
            this.addScreenShake(7);
            window.soundEngine.playBombExplode();
          }
        }

        // 잡몹과 커비를 구분하지 않고 공격! (공격력 5)
        // 1) 다른 잡몹 공격 (화면 내 / 근접에 있는 잡몹 대상)
        for (let oi = 0; oi < this.enemies.length; oi++) {
          const other = this.enemies[oi];
          if (other === e || other.isDead) continue;
          if (
            e.x < other.x + other.width &&
            e.x + e.width > other.x &&
            e.y < other.y + other.height &&
            e.y + e.height > other.y
          ) {
            other.hp -= 5;
            window.soundEngine.playHit();
            this.spawnExplosion(other.x + other.width / 2, other.y + other.height / 2);
            if (other.hp <= 0) this.killEnemy(other);
          }
        }

        // 2) 커비 공격 (공격력 5)
        if (
          k.invulnerableTimer <= 0 && !k.isIceGuarding && !k.isTrappedInBubble &&
          e.x < k.x + k.width &&
          e.x + e.width > k.x &&
          e.y < k.y + k.height &&
          e.y + e.height > k.y
        ) {
          this.kirbyTakeDamage(5);
        }
      } else if (e.type === 'ice_bat') {
        // [스테이지 3 몹: 얼음 박쥐 AI]
        if (e.latchCooldown > 0) e.latchCooldown--;

        if (e.isLatching) {
          // 커비에게 붙어있는 중
          e.x = k.x + k.width / 2 - e.width / 2;
          e.y = k.y - 18;
          e.vx = 0;
          e.vy = 0;
        } else {
          // 비행 이동 및 커비 추적
          if (distToKirby < 750) {
            e.facing = dxToKirby > 0 ? 1 : -1;
            const targetVx = (dxToKirby / distToKirby) * e.speed;
            const targetVy = (dyToKirby / distToKirby) * e.speed;
            e.vx += (targetVx - e.vx) * 0.08;
            e.vy += (targetVy - e.vy) * 0.08;
          } else {
            if (Math.abs(e.vx) < 0.2) e.vx = (e.facing || -1) * e.speed;
            e.vy = Math.sin(e.animTime * 2.5) * 1.4;
          }

          e.x += e.vx;
          e.y += e.vy;

          if (this.checkTileCollision(e.x + (e.vx > 0 ? e.width : 0), e.y + e.height / 2)) {
            e.vx = -e.vx;
            e.vy = (dyToKirby < 0 ? -2.5 : 2.5);
            e.facing = e.vx > 0 ? 1 : -1;
          }

          // 맵 경계 반전
          if (e.x < 100) {
            e.x = 100;
            e.vx = Math.abs(e.vx || e.speed);
            e.facing = 1;
          } else if (e.x > this.mapWidth - 100) {
            e.x = this.mapWidth - 100;
            e.vx = -Math.abs(e.vx || e.speed);
            e.facing = -1;
          }

          // 커비에게 접촉 시 흡혈 속박 시작!
          if (
            (e.latchCooldown || 0) <= 0 &&
            k.invulnerableTimer <= 0 && !k.isIceGuarding && !k.isTrappedInBubble && !k.isBittenByBat &&
            distToKirby < 42
          ) {
            k.isBittenByBat = true;
            k.batEscapeCount = 5;
            k.batDrainTimer = 0;
            k.batDrainDamageTimer = 0;
            k.attachedBat = e;
            e.isLatching = true;
            window.soundEngine.playHit();
            this.game.showSpeech('박쥐 흡혈 속박!', '얼음 박쥐가 달라붙었습니다! 공격키를 5번 빠르게 연타하여 탈출하세요!');
          }
        }
      } else if (e.isFlying) {
        // [ 비행형 몬스터 AI (브론토 버트, 박쥐) ]
        if (distToKirby < 700) {
          e.facing = dxToKirby > 0 ? 1 : -1;
          const targetVx = (dxToKirby / distToKirby) * e.speed;
          const targetVy = (dyToKirby / distToKirby) * e.speed;
          e.vx += (targetVx - e.vx) * 0.08;
          e.vy += (targetVy - e.vy) * 0.08;
        } else {
          e.vy = Math.sin(e.animTime * 2) * 1.2;
        }

        e.x += e.vx;
        e.y += e.vy;

        // 벽 충돌 시 상/하로 우회 비행
        if (this.checkTileCollision(e.x + (e.vx > 0 ? e.width : 0), e.y + e.height / 2)) {
          e.vx = -e.vx;
          e.vy = (dyToKirby < 0 ? -2.5 : 2.5);
          e.facing = e.vx > 0 ? 1 : -1;
        }

        // 드론: 유도미사일 발사 (데미지 3)
        if (e.type === 'drone' && distToKirby < 650) {
          e.attackCooldown = (e.attackCooldown || 0) - 1;
          if (e.attackCooldown <= 0) {
            e.attackCooldown = (this.mode === 'extra') ? 85 : 115;
            const ang = Math.atan2(dyToKirby, dxToKirby);
            this.bossProjectiles.push({
              x: e.x + e.width / 2,
              y: e.y + e.height / 2,
              vx: Math.cos(ang) * 4.5,
              vy: Math.sin(ang) * 4.5,
              radius: 9,
              damage: 3,
              type: 'drone_missile',
              angle: ang,
              life: 160
            });
            window.soundEngine.playCutterThrow();
          }
        }
      } else {
        // [ 지상형 몬스터 AI (웨이들 두, 슬라임, 비틀, 블레이드 나이트 등) ]
        if (distToKirby < 850) {
          // 1. 방향 결정 (우회 모드 중일 때는 우회 방향 유지, 평소에는 커비 추격)
          if (e.detourTimer > 0) {
            e.facing = e.detourDir;
            e.vx = e.detourDir * e.speed;

            // 우회 도중 상단 발판을 발견하면 뛰어올라가 우회로 확보!
            const bypassPlatform = this.platforms.find(p =>
              p.y < e.y && p.y >= e.y - 145 &&
              e.x + e.width > p.x && e.x < p.x + p.w
            );
            if (bypassPlatform && e.isGrounded && e.jumpCooldown <= 0) {
              e.vy = -11.8;
              e.isGrounded = false;
              e.jumpCooldown = 50;
              e.detourTimer = 0;
            }
          } else {
            if (Math.abs(dxToKirby) > 10) {
              e.facing = dxToKirby > 0 ? 1 : -1;
              e.vx = e.facing * e.speed;
            } else {
              e.vx *= 0.5;
            }
          }

          // 범고래: 돌고래 점프로 발판 위를 폴짝폴짝 도약 이동
          if (e.type === 'orca' && e.isGrounded) {
            e.orcaHopTimer = (e.orcaHopTimer || 0) - 1;
            if (e.orcaHopTimer <= 0) {
              e.vy = -7.8;
              e.vx = e.facing * (this.mode === 'extra' ? 3.8 : 3.2);
              e.isGrounded = false;
              e.orcaHopTimer = 22 + Math.floor(Math.random() * 15);
              if (distToKirby < 450) window.soundEngine.playJump();
            }
          }

          // 2. 전방 빈 공간(끊어진 길/낭떠러지) 감지 및 점프 돌파
          // 요구사항 2: 몹들은 앞에 길이 끊어져서 없으면 점프를 해서 막힌 길을 건너갈 수 있다!
          const groundAhead = this.hasGroundAhead(e.x, e.y, e.width, e.height, e.facing);

          if (!groundAhead && e.isGrounded) {
            if (e.jumpCooldown <= 0) {
              e.vy = -12.0; // 강력한 공중 도약
              e.vx = e.facing * Math.max(e.speed * 2.1, 6.5); // 강력한 전방 추진력으로 끊어진 길을 뛰어넘음!
              e.isGrounded = false;
              e.isGapJumping = true;
              e.jumpCooldown = 38;
              this.spawnJumpStars(e.x + e.width / 2, e.y + e.height);
            } else {
              // 점프 쿨타임 중일 때는 멈추고 우회로 탐색
              e.vx = 0;
              this.handleBlockedMob(e, k, dxToKirby, dyToKirby);
            }
          }

          // 3. 점프 이동 (1층 -> 2층, 2층 -> 3층, 3층 -> 4층): 커비가 위층에 있거나 상단 발판으로 갈 때
          // 요구사항 2: 몹들은 1층에서 2층으로 2층에서 3층으로 이동할 수 있다!
          const isKirbyAbove = dyToKirby < -32;
          if (isKirbyAbove && e.isGrounded && e.jumpCooldown <= 0 && e.detourTimer <= 0) {
            const upperPlatform = this.platforms.find(p =>
              p.y < e.y && p.y >= e.y - 145 &&
              (e.x + e.width + 65 > p.x && e.x - 65 < p.x + p.w)
            );
            if (upperPlatform) {
              e.vy = -11.8; // 충분한 도약 높이로 1층->2층, 2층->3층 발판 착지
              e.isGrounded = false;
              e.jumpCooldown = 45 + Math.floor(Math.random() * 20);
            }
          }

          // 4. 내려오기 이동 (3층 -> 2층, 2층 -> 1층 및 [3층 -> 1층 직행]): 커비가 아래층에 있을 때
          // 요구사항 2: 3층에서 2층으로 2층에서 1층으로 이동할 수 있고, 3층에서 1층으로 이동할 수도 있다!
          const isKirbyBelow = dyToKirby > 35;
          if (isKirbyBelow && e.isGrounded && e.y < this.groundY - 35 && e.dropCooldown <= 0 && !e.isDropping && e.detourTimer <= 0) {
            // 현재 3층(y <= 330)에 있고 커비가 1층(y >= 470)에 있으면 3층->1층 직행 드롭다운!
            const plungeToGround = (e.y <= 330 && k.y >= 470);
            this.tryEnemyDropDown(e, plungeToGround);
          }
        } else {
          // 멀리 있을 땐 일반 순찰
          if (Math.abs(e.vx) < 0.2) e.vx = e.facing * e.speed;
          // 범고래: 순찰 중에도 돌고래 점프로 발판 위를 도약 이동
          if (e.type === 'orca' && e.isGrounded) {
            e.orcaHopTimer = (e.orcaHopTimer || 0) - 1;
            if (e.orcaHopTimer <= 0) {
              e.vy = -7.2;
              e.vx = e.facing * (this.mode === 'extra' ? 3.4 : 2.8);
              e.isGrounded = false;
              e.orcaHopTimer = 26 + Math.floor(Math.random() * 20);
            }
          }
          if (e.isGrounded && !this.hasGroundAhead(e.x, e.y, e.width, e.height, e.facing)) {
            // 순찰 중에도 끊어진 길을 만나면 점프로 건너감!
            if (e.jumpCooldown <= 0 && Math.random() < 0.6) {
              e.vy = -12.0;
              e.vx = e.facing * Math.max(e.speed * 2.0, 6.2);
              e.isGrounded = false;
              e.isGapJumping = true;
              e.jumpCooldown = 45;
              this.spawnJumpStars(e.x + e.width / 2, e.y + e.height);
            } else {
              e.facing = -e.facing;
              e.vx = e.facing * e.speed;
            }
          }
        }

        // 수평 이동 처리
        const prevEx = e.x;
        if (e.isDropping && e.dropTargetPlatform) {
          e.vx = 0;
          const minX = e.dropTargetPlatform.x + 8;
          const maxX = e.dropTargetPlatform.x + e.dropTargetPlatform.w - e.width - 8;
          if (minX <= maxX) {
            e.x = Math.max(minX, Math.min(maxX, e.x));
          }
        } else if (e.isGapJumping && !e.isGrounded) {
          // 공중 갭 점프 중: 공중 저항 없이 빠른 전방 도약 속도 유지!
          e.vx = e.facing * Math.max(Math.abs(e.vx), 6.0);
          e.x += e.vx;
        } else {
          e.x += e.vx;
        }

        // 발판 밖으로 걸어 나가 떨어지지 않도록 가드 (공중 갭점프 중이 아닐 때만 적용)
        if (e.isGrounded && !e.isGapJumping && !this.hasGroundAhead(e.x, e.y, e.width, e.height, e.facing)) {
          e.x = prevEx;
          e.vx = 0;
        }

        // 벽 충돌 검사
        const frontHitX = e.x + (e.facing > 0 ? e.width + 4 : -4);
        const hitWall = this.checkTileCollision(frontHitX, e.y + e.height / 2);
        if (hitWall) {
          e.x = prevEx;
          if (e.isGapJumping) {
            e.isGapJumping = false;
            e.vx = 0;
          }
          // 벽으로 길이 막혀있으면 막힌 길을 계속 갈려고 하지 말고 우회로를 찾아서 이동!
          this.handleBlockedMob(e, k, dxToKirby, dyToKirby);
        }

        // 정체 감지 (이동하려는데 제자리에 멈춰 있는 경우 긴급 우회)
        if (Math.abs(e.x - prevEx) < 0.05 && Math.abs(e.vx) > 0.4 && e.isGrounded && !e.isGapJumping) {
          e.stuckCounter = (e.stuckCounter || 0) + 1;
          if (e.stuckCounter >= 3) {
            e.stuckCounter = 0;
            this.handleBlockedMob(e, k, dxToKirby, dyToKirby);
          }
        } else {
          e.stuckCounter = 0;
        }

        // 중력 적용
        e.vy += 0.55;
        e.y += e.vy;

        // 발판 착지 처리 (내려오는 중인 이전 발판은 통과하고, 아래 발판에 안전하게 착지!)
        e.isGrounded = false;
        for (const p of this.platforms) {
          if (e.isDropping) {
            // [3층 -> 1층 직행 드롭 중]: 1층(지면) 이외의 중간 2층 발판 등은 모두 패스 통과!
            if (e.dropTargetTier === 1 && p.tier !== 1 && p.type !== 'ground' && p.y < this.groundY - 14) {
              continue;
            }
            if (p === e.dropFromPlatform || p.y <= e.dropFromY + 14) {
              continue;
            }
          }

          if (
            e.x + e.width > p.x &&
            e.x < p.x + p.w &&
            e.y + e.height >= p.y &&
            e.y + e.height <= p.y + p.h + 14 &&
            e.vy >= 0
          ) {
            e.y = p.y - e.height;
            e.vy = 0;
            e.isGrounded = true;
            e.isDropping = false;
            e.isGapJumping = false;
            e.dropTargetTier = null;
            e.dropFromPlatform = null;
            e.dropTargetPlatform = null;
            e.dropTimer = 0;
            break;
          }
        }

        // 벽 상단 착지 지원 (드롭다운 중이 아닐 때)
        if (!e.isGrounded && !e.isDropping) {
          for (const w of this.getActiveWalls()) {
            if (
              e.x + e.width > w.x &&
              e.x < w.x + w.w &&
              e.y + e.height >= w.y &&
              e.y + e.height <= w.y + 14 &&
              e.vy >= 0
            ) {
              e.y = w.y - e.height;
              e.vy = 0;
              e.isGrounded = true;
              e.isGapJumping = false;
              break;
            }
          }
        }

        // 낭떠러지 구덩이로 낙하 방지 및 안전한 발판으로 복귀 (지면 y=530 아래로 추락 시 즉시 복귀)
        if (e.y > 560) {
          const safe = this.getSafePlatformForEnemy(e);
          e.x = safe.x;
          e.y = safe.y;
          e.vx = 0;
          e.vy = 0;
          e.isGrounded = true;
          e.isDropping = false;
          e.isGapJumping = false;
          e.dropFromPlatform = null;
          e.dropTargetPlatform = null;
          e.dropTimer = 0;
          e.dropCooldown = 60;
        }

        // 스파이럴 뿔 공중 띄워짐 후 지면/발판 착지 시 낙하 대미지 1 적용
        if (e.isGrounded && e.isKnockedUp) {
          e.isKnockedUp = false;
          e.hp -= 1; // 낙하 대미지 1
          this.spawnExplosion(e.x + e.width / 2, e.y + e.height);
          window.soundEngine.playHit();
          if (e.hp <= 0) this.killEnemy(e);
        }
      }

      // [첨벙첨벙 해수욕장 몹 전용 특수 공격 패턴]
      if (e.type === 'laser_mob') {
        // 쿨타임은 항상 감소 (거리와 무관하게 준비 상태 유지)
        if (e.attackCooldown > 0) e.attackCooldown--;

        // 1.2 커비와 떨어진 상태로 공격력 3의 레이저 빔을 쏜다
        if (distToKirby >= 80 && distToKirby <= 600) {
          // 발사 직전 조준 연출 (18프레임)
          if (e.attackCooldown <= 18 && e.attackCooldown > 0) {
            e.laserAimingTimer = e.attackCooldown;
            // 조준 중 커비 방향을 바라보도록 설정
            e.facing = (k.x >= e.x + e.width / 2) ? 1 : -1;
          }
          // 발사!
          if (e.attackCooldown <= 0) {
            // 레이저가 수평으로만 발사되도록 설정 (vy = 0)
            const shootDir = (k.x >= e.x + e.width / 2) ? 1 : -1;
            e.facing = shootDir;
            const startX = e.x + (shootDir > 0 ? e.width + 2 : -2);
            const startY = e.y + e.height / 2 - 2;
            this.bossProjectiles.push({
              x: startX,
              y: startY,
              vx: shootDir * 11,
              vy: 0,
              radius: 7,
              damage: 3, // 공격력 3
              type: 'laser_beam',
              color: '#06b6d4',
              life: 100
            });
            window.soundEngine.playHit();
            e.attackCooldown = 100 + Math.floor(Math.random() * 40);
            e.laserAimingTimer = 0;
          }
        } else {
          e.laserAimingTimer = 0;
        }
      } else if (e.type === 'squid_mob') {
        // 2.1 커비 앞에서 촉수로 공격한다. 공격력 3
        if (distToKirby <= 95) {
          if (e.attackCooldown > 0) e.attackCooldown--;
          if (e.attackCooldown <= 0) {
            e.isTentacleAttacking = true;
            e.attackTimer = 24;
            e.attackCooldown = 80 + Math.floor(Math.random() * 30);
            window.soundEngine.playJump();
          }
        }
        if (e.isTentacleAttacking) {
          e.attackTimer--;
          // 전방 촉수 히트박스 검사 (공격력 3)
          const tentacleX = e.facing > 0 ? e.x + e.width : e.x - 42;
          if (
            k.invulnerableTimer <= 0 && !k.isIceGuarding &&
            k.x < tentacleX + 42 && k.x + k.width > tentacleX &&
            k.y < e.y + e.height + 10 && k.y + k.height > e.y - 10
          ) {
            this.kirbyTakeDamage(3);
          }
          if (e.attackTimer <= 0) e.isTentacleAttacking = false;
        }
      } else if (e.type === 'fish_mob') {
        // 3.2 꼬리로 커비를 후려쳐서 공격한다. 공격력 4
        if (distToKirby <= 75) {
          if (e.attackCooldown > 0) e.attackCooldown--;
          if (e.attackCooldown <= 0) {
            e.isTailSwiping = true;
            e.attackTimer = 22;
            e.attackCooldown = 75 + Math.floor(Math.random() * 25);
            window.soundEngine.playJump();
          }
        }
        if (e.isTailSwiping) {
          e.attackTimer--;
          // 꼬리 후려치기 히트박스 검사 (공격력 4)
          if (
            k.invulnerableTimer <= 0 && !k.isIceGuarding &&
            distToKirby < 56
          ) {
            this.kirbyTakeDamage(4);
          }
          if (e.attackTimer <= 0) e.isTailSwiping = false;
        }
      } else if (e.type === 'penguin') {
        // [스테이지 3 몹: 펭귄 부리 찍기 공격]
        // 요구사항 1.1.1: 부리로 찍어서 공격 공격력 3
        if (e.attackCooldown > 0) e.attackCooldown--;
        if (distToKirby <= 75) {
          if (e.attackCooldown <= 0) {
            e.isPecking = true;
            e.attackTimer = 18;
            e.attackCooldown = 65 + Math.floor(Math.random() * 25);
            window.soundEngine.playHit();
          }
        }
        if (e.isPecking) {
          e.attackTimer--;
          const peckHitX = e.facing > 0 ? e.x + e.width : e.x - 22;
          if (
            k.invulnerableTimer <= 0 && !k.isIceGuarding && !k.isTrappedInBubble &&
            k.x < peckHitX + 22 && k.x + k.width > peckHitX &&
            k.y < e.y + e.height && k.y + k.height > e.y
          ) {
            this.kirbyTakeDamage(3);
          }
          if (e.attackTimer <= 0) e.isPecking = false;
        }
      } else if (e.type === 'orca') {
        // [스테이지 3 몹: 범고래 이빨 물어뜯기 공격]
        // 요구사항 1.2.1: 고래가 이빨로 물어뜯는다. 공격력 5
        if (e.attackCooldown > 0) e.attackCooldown--;
        if (distToKirby <= 70) {
          if (e.attackCooldown <= 0) {
            e.isBiting = true;
            e.attackTimer = 20;
            e.attackCooldown = 70 + Math.floor(Math.random() * 30);
            window.soundEngine.playHit();
          }
        }
        if (e.isBiting) {
          e.attackTimer--;
          if (
            k.invulnerableTimer <= 0 && !k.isIceGuarding && !k.isTrappedInBubble &&
            distToKirby < 56
          ) {
            this.kirbyTakeDamage(5);
          }
          if (e.attackTimer <= 0) e.isBiting = false;
        }
      } else if (e.type === 'snake') {
        // [스테이지 4 몹 1: 스네이크 AI]
        // 요구사항 1: 에너지 5, 입으로 문다. 기본 공격력 3
        if (e.attackCooldown > 0) e.attackCooldown--;
        if (distToKirby < 95 && e.attackCooldown <= 0) {
          e.isBiting = true;
          e.attackTimer = 22;
          e.attackCooldown = 70 + Math.floor(Math.random() * 30);
          e.facing = (k.x >= e.x + e.width / 2) ? 1 : -1;
          e.vx = e.facing * 5.2; // 무는 순간 전방 돌진!
          window.soundEngine.playHit();
        }
        if (e.isBiting) {
          e.attackTimer--;
          if (distToKirby < 46 && k.invulnerableTimer <= 0 && !k.isIceGuarding && !k.isSwallowedByBoss) {
            this.kirbyTakeDamage(3);
          }
          if (e.attackTimer <= 0) e.isBiting = false;
        }
      } else if (e.type === 'small_scorpion') {
        // [스테이지 4 몹 2: 작은 전갈 AI]
        // 요구사항 2: 에너지 4 독침 공격을 받으면 데미지 1짜리 3초간 중독 공격, 중독은 중첩되지 않는다.
        if (e.attackCooldown > 0) e.attackCooldown--;
        if (distToKirby < 80 && e.attackCooldown <= 0) {
          e.isStinging = true;
          e.attackTimer = 25;
          e.attackCooldown = 85 + Math.floor(Math.random() * 35);
          e.facing = (k.x >= e.x + e.width / 2) ? 1 : -1;
          window.soundEngine.playHit();
        }
        if (e.isStinging) {
          e.attackTimer--;
          if (distToKirby < 48 && k.invulnerableTimer <= 0 && !k.isIceGuarding && !k.isSwallowedByBoss) {
            this.applyPoison(3); // 3초 중독
            this.kirbyTakeDamage(1);
          }
          if (e.attackTimer <= 0) e.isStinging = false;
        }
      } else if (e.type === 'cactus') {
        // [스테이지 4 몹 3: 선인장 AI]
        // 요구사항 3: 선인장 가시를 사방으로 쏜다. 공격력 3. 카피능력 아머를 사용하면 공격력 1만 들어온다.
        if (e.attackCooldown > 0) e.attackCooldown--;
        if (e.attackCooldown <= 25 && e.attackCooldown > 0) {
          e.isBristling = true;
        }
        if (e.attackCooldown <= 0 && distToKirby <= 750) {
          e.isBristling = false;
          const needleSpeed = 4.8;
          for (let d = 0; d < 8; d++) {
            const ang = (d / 8) * Math.PI * 2;
            this.bossProjectiles.push({
              x: e.x + e.width / 2,
              y: e.y + e.height / 2,
              vx: Math.cos(ang) * needleSpeed,
              vy: Math.sin(ang) * needleSpeed,
              radius: 6,
              damage: 3,
              type: 'cactus_spike',
              color: '#15803d',
              life: 100
            });
          }
          window.soundEngine.playCutterThrow();
          e.attackCooldown = 150 + Math.floor(Math.random() * 60);
        }
      } else if (e.type === 'mole_mob') {
        // [스테이지 5 몹 1: 두더지 AI]
        // 이동은 땅속(isBurrowed=true)으로 이동, 공격할 때만 땅을 뚫고 나옴(isBurrowed=false), 공격 후 다시 숨음
        if (e.attackCooldown > 0) e.attackCooldown--;
        if (e.isBurrowed) {
          if (Math.random() < 0.35) {
            this.particles.push({
              x: e.x + Math.random() * e.width,
              y: e.y + e.height - 2,
              vx: (Math.random() - 0.5) * 2.5,
              vy: -1 - Math.random() * 2,
              color: '#78350f',
              radius: 3,
              life: 14
            });
          }
          if (distToKirby < 140 && e.attackCooldown <= 0) {
            e.isBurrowed = false;
            e.attackTimer = 50;
            e.vy = -7.5;
            e.isGrounded = false;
            window.soundEngine.playJump();
          }
        } else {
          e.attackTimer--;
          if (e.attackTimer <= 0) {
            e.isBurrowed = true;
            e.attackCooldown = 85 + Math.floor(Math.random() * 35);
          }
        }
      } else if (e.type === 'baby_sandworm_mob') {
        // [스테이지 5 몹 2: 샌드웜 새끼 AI] - 땅을 기어다니며 커비를 물어뜯음 (데미지 4)
        if (e.attackCooldown > 0) e.attackCooldown--;
        if (distToKirby < 65 && e.attackCooldown <= 0) {
          e.isBiting = true;
          e.attackTimer = 20;
          e.attackCooldown = 70;
          e.vx = e.facing * (e.speed * 1.4);
          window.soundEngine.playHit();
        }
        if (e.isBiting) {
          e.attackTimer--;
          if (e.attackTimer <= 0) e.isBiting = false;
        }
      } else if (e.type === 'diamond_mob') {
        // [스테이지 5 몹 3: 다이아몬드 AI] - 반짝이며 몸통 박치기 (데미지 2)
        if (distToKirby < 240 && e.isGrounded) {
          e.isCharging = true;
          e.vx = e.facing * (e.speed * 1.55);
        } else {
          e.isCharging = false;
        }
      }

      // 커비와 접촉 피격 (요구사항: 기본 몹 1.3, 2.3, 3.3 커비와 부딪히면 1의 공격력)
      if (
        k.invulnerableTimer <= 0 &&
        !k.isSliding &&
        !k.isIceGuarding &&
        !k.isTrappedInBubble &&
        !k.isSwallowedByBoss &&
        k.x < e.x + e.width &&
        k.x + k.width > e.x &&
        k.y < e.y + e.height &&
        k.y + k.height > e.y
      ) {
        this.kirbyTakeDamage(e.attackPower || 1);
      }

      // 아이스 능력으로 얼어붙었는지 체크
      if (e.freezeGauge >= 100) {
        this.frozenEnemies.push(new window.FrozenEnemy(e.x, e.y, e.width, e.height, e));
        this.enemies.splice(i, 1);
        window.soundEngine.playIceFreeze();
        continue;
      }
    }
  }

  updateFrozenEnemies() {
    for (let i = this.frozenEnemies.length - 1; i >= 0; i--) {
      const f = this.frozenEnemies[i];
      f.update(this);

      if (f.isBroken) {
        this.frozenEnemies.splice(i, 1);
        continue;
      }

      // 커비가 얼음 큐브를 차거나 공격하면 날아감
      const k = this.kirby;
      if (!f.isSliding && Math.hypot(k.x - f.x, k.y - f.y) < 45) {
        f.kick(k.facing);
      }

      // 날아가는 얼음 큐브가 다른 적과 부딪히면 일격필살 파괴!
      if (f.isSliding) {
        for (const e of this.enemies) {
          if (!e.isDead && Math.hypot(f.x - e.x, f.y - e.y) < 35) {
            e.hp = 0;
            this.killEnemy(e);
            f.break(this);
            break;
          }
        }
      }
    }
  }

  killEnemy(e) {
    e.isDead = true;
    window.soundEngine.playHit();
    this.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
  }

  kirbyTakeDamage(amount, knockback = true) {
    if (this.kirby.invulnerableTimer > 0 || this.kirby.isIceGuarding) return;

    // 페이퍼 크래프트 탑승 중이면 종이접기가 대신 피해를 흡수 (내구도 10, 파괴 이후 쿨타임 30초)
    if (this.kirby.paperCraft) {
      this.kirby.paperCraft.hp -= amount;
      if (knockback) {
        this.kirby.invulnerableTimer = 45;
        this.kirby.vy = -4.5;
        this.kirby.vx = -this.kirby.facing * 3.5;
        window.soundEngine.playHit();
        this.addScreenShake(5);
      } else if (Math.random() < 0.25) {
        window.soundEngine.playHit();
      }
      if (this.kirby.paperCraft.hp <= 0) {
        this.kirby.paperCraft = null;
        window.gameState.special2Cooldown = 1800; // 파괴 이후 쿨타임 30초 (60fps * 30)
        this.addScreenShake(7);
        for (let p = 0; p < 16; p++) {
          this.particles.push({
            x: this.kirby.x + this.kirby.width / 2,
            y: this.kirby.y + this.kirby.height / 2,
            vx: (Math.random() - 0.5) * 8,
            vy: -2 - Math.random() * 5,
            color: ['#ffffff', '#fef3c7', '#f59e0b', '#cbd5e1'][p % 4],
            radius: 4 + Math.random() * 3,
            life: 24
          });
        }
        if (this.game && this.game.showSpeech) {
          this.game.showSpeech('페이퍼 크래프트 파괴!', '종이접기가 부서졌습니다! 30초 후 다시 소환할 수 있습니다.');
        }
      }
      return;
    }

    window.gameState.kirbyHp = Math.max(0, window.gameState.kirbyHp - amount);

    if (knockback) {
      this.kirby.invulnerableTimer = 55;
      this.kirby.vy = -5.5;
      this.kirby.vx = -this.kirby.facing * 4.5;
      window.soundEngine.playHit();
      this.addScreenShake(6);
    } else {
      // 지속 데미지 (독 등)
      if (Math.random() < 0.2) {
        window.soundEngine.playHit();
      }
    }

    if (window.gameState.kirbyHp <= 0) {
      this.game.gameOver();
    }
  }

  // ==========================================
  // 투사체 업데이트 및 충돌
  // ==========================================
  updateProjectiles() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.update(this);

      // 칼질로 뚫리는 벽 충돌 판정 (매직 갈매기는 벽을 관통하여 지나감)
      if (p.type !== 'magic_seagull') {
        for (const dw of this.destructibleWalls) {
          if (!dw.isBroken) {
            if (
              p.x + p.radius > dw.x &&
              p.x - p.radius < dw.x + dw.w &&
              p.y + p.radius > dw.y &&
              p.y - p.radius < dw.y + dw.h
            ) {
              if (!p.hitEntities || !p.hitEntities.has(dw)) {
                if (p.hitEntities) p.hitEntities.add(dw);
                this.damageDestructibleWall(dw, p.damage);
                if (!p.isPiercing) {
                  p.markedForRemoval = true;
                  break;
                }
              }
            }
          }
        }
      }

      // 막힌 벽 충돌 판정 (매직 갈매기는 벽을 관통하여 지나감)
      if (!p.markedForRemoval && p.type !== 'magic_seagull') {
        for (const sw of this.solidWalls) {
          if (!sw.isBroken) {
            if (
              p.x + p.radius > sw.x &&
              p.x - p.radius < sw.x + sw.w &&
              p.y + p.radius > sw.y &&
              p.y - p.radius < sw.y + sw.h
            ) {
              if (!p.hitEntities || !p.hitEntities.has(sw)) {
                if (p.hitEntities) p.hitEntities.add(sw);
                this.damageSolidWall(sw, p.damage);
                if (!p.isPiercing) {
                  p.markedForRemoval = true;
                  break;
                }
              }
            }
          }
        }
      }

      // 에너지 회복 아이템 충돌 판정 (요구사항: 에너지를 채울수 있는 아이템을 공격하면 에너지가 10만큼 찬다)
      if (!p.markedForRemoval) {
        for (const item of this.energyItems) {
          if (!item.isCollected) {
            if (
              p.x + p.radius > item.x &&
              p.x - p.radius < item.x + item.w &&
              p.y + p.radius > item.y &&
              p.y - p.radius < item.y + item.h
            ) {
              this.hitEnergyItem(item);
              if (!p.isPiercing) {
                p.markedForRemoval = true;
                break;
              }
            }
          }
        }
      }

      // 적과 충돌 판정
      if (!p.markedForRemoval) {
        for (const e of this.enemies) {
          if (e.isDead) continue;
          if (Math.hypot(p.x - (e.x + e.width / 2), p.y - (e.y + e.height / 2)) < p.radius + e.width / 2) {
            if (!p.hitEntities || !p.hitEntities.has(e)) {
              if (p.hitEntities) p.hitEntities.add(e);
              e.hp -= p.damage;
              e.vx = p.dir * 4;
              window.soundEngine.playHit();

              if (p.type === 'ice_breath') {
                e.freezeGauge += 35;
              } else if (p.type === 'paper_web') {
                e.webbedTimer = 180; // 거미줄에 걸려 3초간 움직이지 못함
                e.vx = 0;
              }

              if (e.hp <= 0) {
                this.killEnemy(e);
              }

              if (!p.isPiercing) {
                p.markedForRemoval = true;
                break;
              }
            }
          }
        }
      }

      // 드론 유도미사일 파괴 판정 (커비 공격으로 파괴 가능)
      if (!p.markedForRemoval && this.bossProjectiles) {
        for (let bi = this.bossProjectiles.length - 1; bi >= 0; bi--) {
          const bp = this.bossProjectiles[bi];
          if (bp.type !== 'drone_missile' || bp.life <= 0) continue;
          if (Math.hypot(p.x - bp.x, p.y - bp.y) < p.radius + (bp.radius || 10) + 4) {
            bp.life = 0;
            this.spawnExplosion(bp.x, bp.y);
            window.soundEngine.playHit();
            if (!p.isPiercing) {
              p.markedForRemoval = true;
              break;
            }
          }
        }
      }

      // 스크래치 보스 씨앗 덩굴 충돌 판정 (요구사항 1.4: 덩굴의 에너지는 3, 공격 시 파괴)
      if (!p.markedForRemoval) {
        for (let vi = this.scratchVines.length - 1; vi >= 0; vi--) {
          const v = this.scratchVines[vi];
          if (v.isBroken) continue;
          if (
            p.x + p.radius > v.x &&
            p.x - p.radius < v.x + v.w &&
            p.y + p.radius > v.y &&
            p.y - p.radius < v.y + v.h
          ) {
            v.hp -= p.damage;
            window.soundEngine.playHit();
            this.spawnExplosion(v.x + v.w / 2, v.y + v.h / 2);
            if (v.hp <= 0) {
              v.isBroken = true;
              this.scratchVines.splice(vi, 1);
            }
            if (!p.isPiercing) {
              p.markedForRemoval = true;
              break;
            }
          }
        }
      }

      // 보스 충돌 판정 및 필살기 점프 회피 (클레이 30%, 스크래치 50% 확률 회피)
      if (this.boss && !this.boss.isDead) {
        const b = this.boss;
        const dodgeChance = (b.dodgeChance !== undefined) ? b.dodgeChance : (b.name === '스크래치' ? 0.50 : 0.30);

        // 커비의 필살기 투사체(스워드 빔, 마이티 커터, 모래성, 스파이럴 뿔, 화산 파이어볼, 제트 커터, 아머 파이어볼/기관포 등) 접근 감지 시 점프 회피 발동!
        const isSpecialProjectile = (p.type === 'sword_beam' || p.type === 'mighty_cutter' || p.type === 'sand_castle' || p.type === 'spiral_horn' || p.type === 'volcano_fireball' || p.type === 'jet_cutter' || p.type === 'armor_fireball' || p.type === 'armor_vulcan' || p.isSpecial);
        if (isSpecialProjectile && !p.dodgeChecked) {
          const isApproachingBoss = (p.vx > 0 && p.x < b.x) || (p.vx < 0 && p.x > b.x + b.width);
          const distToBoss = Math.abs(p.x - (b.x + b.width / 2));

          if (isApproachingBoss && distToBoss < 380 && distToBoss > 60) {
            p.dodgeChecked = true;
            if (Math.random() < dodgeChance && (b.y + b.height >= this.groundY - 18)) {
              b.vy = -13.0; // 높은 점프 도약
              b.isDodgeJumping = true;
              window.soundEngine.playJump();
              this.addScreenShake(4);
              this.spawnJumpStars(b.x + b.width / 2, b.y + b.height);
              const pctText = Math.round(dodgeChance * 100);
              this.game.showSpeech(`보스 점프 회피! (${pctText}%)`, `${b.name || '보스'}가 커비의 강력한 필살기를 보고 잽싸게 점프하여 피했습니다!`);
            }
          }
        }

        // 보스 피격 판정 (보스가 점프로 뛰어올라 있으면 y좌표 차이로 인해 필살기 투사체가 아래로 빗나감!)
        if (
          p.x + p.radius >= b.x &&
          p.x - p.radius <= b.x + b.width &&
          p.y + p.radius >= b.y &&
          p.y - p.radius <= b.y + b.height
        ) {
          if (!p.hitBoss) {
            p.hitBoss = true;
            b.takeDamage(p.damage, p.x, p.y, this);
            if (!p.isPiercing) {
              p.markedForRemoval = true;
            }
          }
        }

        // 와일드 분신 투사체 피격 판정
        if (!p.markedForRemoval && b.clones && b.clones.length > 0) {
          for (const c of b.clones) {
            if (!c.isDead && !c.isDying) {
              if (
                p.x + p.radius >= c.x &&
                p.x - p.radius <= c.x + c.width &&
                p.y + p.radius >= c.y &&
                p.y - p.radius <= c.y + c.height
              ) {
                c.takeDamage(p.damage);
                if (!p.isPiercing) {
                  p.markedForRemoval = true;
                  break;
                }
              }
            }
          }
        }
      }

      if (p.markedForRemoval) {
        if (p.type === 'volcano_fireball') {
          this.spawnExplosion(p.x, p.y);
          for (let fp = 0; fp < 6; fp++) {
            this.particles.push({
              x: p.x,
              y: p.y,
              vx: (Math.random() - 0.5) * 5,
              vy: -1 - Math.random() * 3,
              color: ['#ef4444', '#f97316', '#fde047'][fp % 3],
              radius: 3 + Math.random() * 3,
              life: 15
            });
          }
        }
        this.projectiles.splice(i, 1);
      }
    }

    // 파티클 수명 관리
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life--;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  // ==========================================
  // 매직 능력 필살기 1: 소환된 삐에로 업데이트
  // ==========================================
  updateClowns() {
    if (!this.clowns) return;
    for (let i = this.clowns.length - 1; i >= 0; i--) {
      const clown = this.clowns[i];
      clown.update(this);
      if (clown.isDead) {
        this.clowns.splice(i, 1);
      }
    }
  }

  // ==========================================
  // 보스 업데이트 (1-3 클레이 / 2-3 스크래치 / 3-3 와일드)
  // ==========================================
  updateBoss() {
    if (!this.boss) return;

    // 보스 아레나 진입 감지 (장거리 스테이지 3/4/5/6은 11100, 스테이지 1/2는 5100): 보스 HUD 표시 및 보스 BGM 전환
    const isLongStage = (this.mainStageId === 3 || this.mainStageId === 4 || this.mainStageId === 5 || this.mainStageId === 6);
    const triggerX = this.isColosseum ? 0 : (isLongStage ? 11100 : 5100);
    if (this.kirby.x >= triggerX && !this.bossEngaged) {
      this.bossEngaged = true;

      // [요구사항 1: 모든 스테이지에서 보스가 한번 출몰하면 커비가 도망가더라도 보스는 스테이지 전체를 이동하면서 커비를 쫓아갈 수 있다!]
      this.bossArenaLeft = 0;
      this.bossArenaRight = this.mapWidth;

      // 보스 결투장 앞 관문 벽들을 파괴하여 커비와 보스가 스테이지 전체를 가로막힘 없이 오갈 수 있도록 개방
      this.solidWalls.forEach(w => {
        if (Math.abs(w.x - triggerX) < 400) {
          w.isBroken = true;
        }
      });
      if (this.game && this.game.bossHud) {
        this.game.bossHud.style.display = 'flex';
        const isExtraMode = (this.mode === 'extra');
        if (this.mainStageId === 6) {
          this.game.bossNameText.textContent = isExtraMode ? '☠️ 보스: 로보보 (EXTRA)' : '🤖 보스: 로보보';
        } else if (this.mainStageId === 5) {
          this.game.bossNameText.textContent = isExtraMode ? '☠️ 보스: 엘리멘탈 (EXTRA)' : '🌋 보스: 엘리멘탈';
        } else if (this.mainStageId === 4) {
          this.game.bossNameText.textContent = isExtraMode ? '☠️ 보스: 전갈 파이톤 (EXTRA)' : '🦂 보스: 전갈 파이톤';
        } else if (this.mainStageId === 3) {
          this.game.bossNameText.textContent = isExtraMode ? '☠️ 보스: 와일드 (EXTRA)' : '🦣 보스: 와일드';
        } else if (this.mainStageId === 2) {
          this.game.bossNameText.textContent = isExtraMode ? '☠️ 보스: 스크래치 (EXTRA)' : '🦀 보스: 스크래치';
        } else {
          this.game.bossNameText.textContent = isExtraMode ? '☠️ 보스: 클레이 (EXTRA)' : '👹 보스: 클레이';
        }
      }
      window.soundEngine.playBGM('boss');
      if (this.mainStageId === 6) {
        this.game.showSpeech('보스 출현!', '미래도시의 지배자! 첨단 전투 로봇 [로보보]가 나타났습니다! (궤도 폭격 중단)');
      } else if (this.mainStageId === 5) {
        this.game.showSpeech('보스 출현!', '땅속의 시련 최종 보스! 만물의 정령 [엘리멘탈]이 나타났습니다!');
      } else if (this.mainStageId === 4) {
        this.game.showSpeech('보스 출현!', '사막의 길 최악의 포식자 [전갈 파이톤]이 나타났습니다!');
      } else if (this.mainStageId === 3) {
        this.game.showSpeech('보스 출현!', '블리자드 꽁꽁의 설원 최강 괴수 [와일드]가 나타났습니다!');
      } else if (this.mainStageId === 2) {
        this.game.showSpeech('보스 출현!', '첨벙첨벙 해수욕장의 난폭한 지배자 [스크래치]가 나타났습니다!');
      } else {
        this.game.showSpeech('보스 출현!', '클레이 요새의 지배자 [클레이]가 나타났습니다!');
      }
    }

    if (!this.bossEngaged) return;

    this.boss.update(this.kirby, this);

    // 커비가 파이어 대시(돌진 필살기)로 접근 시 점프 회피 (클레이 30%, 스크래치 50%, 와일드 25%)
    const k = this.kirby;
    const dodgeChance = (this.boss.dodgeChance !== undefined) ? this.boss.dodgeChance : (this.boss.name === '와일드' ? 0.25 : (this.boss.name === '스크래치' ? 0.50 : 0.30));
    if (k.isSpecial && Math.abs(k.x - this.boss.x) < 220 && !this.boss.fireDashDodgeChecked) {
      this.boss.fireDashDodgeChecked = true;
      if (Math.random() < dodgeChance && this.boss.y + this.boss.height >= this.groundY - 18) {
        this.boss.vy = -13.0;
        this.boss.isDodgeJumping = true;
        window.soundEngine.playJump();
        this.addScreenShake(4);
        this.spawnJumpStars(this.boss.x + this.boss.width / 2, this.boss.y + this.boss.height);
        const pctText = Math.round(dodgeChance * 100);
        this.game.showSpeech(`보스 점프 회피! (${pctText}%)`, `${this.boss.name || '보스'}가 커비의 돌진 필살기를 보고 높이 점프하여 피했습니다!`);
      }
    }
    if (!k.isSpecial) {
      this.boss.fireDashDodgeChecked = false;
    }

    // 덩굴 업데이트 (보스 스크래치 패턴: 부딪히면 5 데미지)
    for (let vi = this.scratchVines.length - 1; vi >= 0; vi--) {
      const v = this.scratchVines[vi];
      if (v.isBroken) {
        this.scratchVines.splice(vi, 1);
        continue;
      }
      v.animTime += 0.1;
      // 커비 충돌 검사 (공격력 5)
      if (
        k.invulnerableTimer <= 0 && !k.isIceGuarding && !k.isTrappedInBubble &&
        k.x < v.x + v.w && k.x + k.width > v.x &&
        k.y < v.y + v.h && k.y + k.height > v.y
      ) {
        this.kirbyTakeDamage(5, true);
      }
    }

    // 먹물 화면 가림 타이머 업데이트
    if (this.inkBlindTimer > 0) {
      this.inkBlindTimer--;
      this.drawInkOverlay();
    } else if (this.inkCtx) {
      this.inkCtx.clearRect(0, 0, 1000, 625);
    }

    // 보스 격파 시 골 문 오픈 및 승리 (콜로세움이면 다음 토너먼트 라운드 진행!)
    if (this.boss.isDead) {
      if (this.isColosseum && !this.colosseumRoundDone && this.boss.stateTimer <= 0) {
        this.colosseumRoundDone = true;
        this.game.onColosseumBossDefeated();
      } else if (this.goalDoor && this.goalDoor.isLocked && this.boss.stateTimer <= 0) {
        this.goalDoor.isLocked = false;
        this.game.victory();
      }
    }
  }

  // bossEngaged 여부에 무관하게 항상 보스 탄환(레이저, 얼음바위, 눈덩이 포함)을 처리하는 메서드
  updateBossProjectiles() {
    if (!this.bossProjectiles || this.bossProjectiles.length === 0) return;
    const k = this.kirby;

    for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
      const bp = this.bossProjectiles[i];
      bp.life--;

      // 유도 먹물 발사 (호밍 이동 및 근처 폭발 공격력 10)
      if (bp.homing && !bp.hasExploded) {
        const dx = (k.x + 18) - bp.x;
        const dy = (k.y + 18) - bp.y;
        const dist = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        bp.vx += Math.cos(angle) * 0.45;
        bp.vy += Math.sin(angle) * 0.45;
        const spd = Math.hypot(bp.vx, bp.vy);
        const maxSpd = bp.homingSpeed || 4.5;
        if (spd > maxSpd) {
          bp.vx = (bp.vx / spd) * maxSpd;
          bp.vy = (bp.vy / spd) * maxSpd;
        }

        if (dist < 45 || bp.life <= 2) {
          bp.hasExploded = true;
          bp.life = 0;
          window.soundEngine.playBombExplode();
          this.spawnExplosion(bp.x, bp.y);
          this.addScreenShake(6);

          for (let pIdx = 0; pIdx < 14; pIdx++) {
            this.particles.push({
              x: bp.x, y: bp.y,
              vx: (Math.random() - 0.5) * 8,
              vy: (Math.random() - 0.5) * 8,
              color: '#0f172a',
              radius: 4 + Math.random() * 4,
              life: 25
            });
          }

          if (dist < bp.explodeRadius && k.invulnerableTimer <= 0 && !k.isIceGuarding) {
            this.kirbyTakeDamage(10, true);
          }
        }
      }

      // [스테이지 4 보스 전갈 파이톤: 뿔 부메랑 궤도 업데이트]
      if (bp.type === 'horn_boomerang') {
        bp.angle = (bp.angle || 0) + 0.35;
        if (bp.hitCooldown > 0) bp.hitCooldown--;
        if (!bp.isReturning) {
          const distTravelled = Math.abs(bp.x - bp.startX);
          if (distTravelled >= bp.maxDist || bp.life < 100) {
            bp.isReturning = true;
          }
        } else {
          // 보스를 향해 날아 돌아옴
          if (bp.bossRef && !bp.bossRef.isDead) {
            const b = bp.bossRef;
            const targetX = b.x + (b.facing > 0 ? b.width * 0.75 : b.width * 0.25);
            const targetY = b.y + 16;
            const bdx = targetX - bp.x;
            const bdy = targetY - bp.y;
            const bdist = Math.hypot(bdx, bdy);
            if (bdist < 34) {
              // 보스가 뿔을 다시 받음!
              b.hornThrown = false;
              bp.life = 0;
            } else {
              bp.vx = (bdx / bdist) * 9.5;
              bp.vy = (bdy / bdist) * 9.5;
            }
          }
        }
      }

      bp.x += bp.vx;
      if (bp.gravity) bp.vy += bp.gravity;
      bp.y += bp.vy;

      // 선인장 가시 비행 잔상 파티클 (초록/연두/황금 침 가루)
      if (bp.type === 'cactus_spike' && bp.life % 2 === 0) {
        this.particles.push({
          x: bp.x - bp.vx * 1.2,
          y: bp.y - bp.vy * 1.2,
          vx: (Math.random() - 0.5) * 1.2,
          vy: (Math.random() - 0.5) * 1.2,
          color: ['#4ade80', '#86efac', '#fef08a'][Math.floor(Math.random() * 3)],
          radius: 2.0,
          life: 8
        });
      }

      // [스테이지 5 보스 엘리멘탈: 돌덩이 회전 및 쓰나미 물보라]
      if (bp.type === 'elemental_boulder') {
        bp.angle = (bp.angle || 0) + 0.25 * (bp.dir || 1);
      } else if (bp.type === 'elemental_tsunami' && bp.life % 2 === 0) {
        this.particles.push({
          x: bp.x + (Math.random() - 0.5) * 60,
          y: bp.y + (Math.random() - 0.5) * 50,
          vx: -bp.vx * 0.25,
          vy: -1 - Math.random() * 3,
          color: ['#bae6fd', '#38bdf8', '#ffffff'][Math.floor(Math.random() * 3)],
          radius: 3 + Math.random() * 3,
          life: 14
        });
      }

      // 지면 착지
      if (bp.y >= this.groundY) {
        bp.y = this.groundY;
        if (bp.type === 'wild_ice_boulder') {
          this.spawnIceDebris(bp.x, bp.y);
          window.soundEngine.playIceShatter();
          this.addScreenShake(5);
        } else if (bp.type === 'wild_falling_snowball') {
          this.spawnExplosion(bp.x, bp.y);
          window.soundEngine.playBombExplode();
          this.addScreenShake(6);
        } else if (bp.type === 'cactus_spike') {
          // 선인장 가시는 지면에 닿으면 파괴
          bp.life = 0;
        } else if (bp.type === 'elemental_boulder') {
          bp.y = this.groundY - (bp.radius || 26);
        }
        if (bp.onGround) bp.onGround(bp.x, bp.y);
        if (bp.type !== 'horn_boomerang' && bp.type !== 'sand_shockwave' && bp.type !== 'elemental_boulder' && bp.type !== 'elemental_tsunami') {
          bp.life = 0;
        }
      }

      // 드론 유도미사일 추적
      if (bp.type === 'drone_missile') {
        const tx = (k.x + k.width / 2) - bp.x;
        const ty = (k.y + k.height / 2) - bp.y;
        const targetAng = Math.atan2(ty, tx);
        let diff = targetAng - (bp.angle || 0);
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        bp.angle = (bp.angle || 0) + Math.sign(diff) * Math.min(Math.abs(diff), 0.05);
        bp.vx = Math.cos(bp.angle) * 4.5;
        bp.vy = Math.sin(bp.angle) * 4.5;
      }

      // 커비 피격 및 꽁꽁 가드 방어
      if (k.isIceGuarding) {
        if (Math.hypot(bp.x - (k.x + 18), bp.y - (k.y + 18)) < (bp.radius || 20) + 28) {
          bp.life = 0;
          window.soundEngine.playIceGuard();
          this.spawnIceDebris(bp.x, bp.y);
        }
      } else if (k.invulnerableTimer <= 0 && !k.isTrappedInBubble && !k.isBittenByBat) {
        const hitDist = Math.hypot(bp.x - (k.x + 18), bp.y - (k.y + 18));
        const hitRadius = (bp.radius || 20) + 18;
        if (hitDist < hitRadius) {
          if (bp.type === 'scratch_bubble') {
            this.trapKirbyInBubble();
            bp.life = 0;
          } else if (bp.type === 'cactus_spike') {
            // 요구사항 3: 선인장 가시. 공격력 3. 카피능력 아머를 사용하면 공격력 1만 들어온다.
            const isArmor = (window.gameState.currentAbility === 'armor');
            const dmg = isArmor ? 1 : 3;
            this.kirbyTakeDamage(dmg);
            if (isArmor) {
              this.spawnShieldDeflect(k.x + 18, k.y + 18);
              if (this.spawnFloatingText) {
                this.spawnFloatingText(k.x + 18, k.y - 12, '🛡️ 아머 방어 (1 피해)', '#a855f7');
              }
            }
            bp.life = 0;
          } else if (bp.type === 'horn_boomerang') {
            // 요구사항 1.3: 부메랑은 날아갈 때와 날아 돌아올 때 데미지 4
            if (!bp.hitCooldown || bp.hitCooldown <= 0) {
              this.kirbyTakeDamage(4);
              bp.hitCooldown = 35; // 0.6초 쿨타임 후 돌아올 때 다시 피격 가능
              this.addScreenShake(6);
            }
          } else if (bp.type === 'sand_shockwave') {
            this.kirbyTakeDamage(3);
            bp.life = 0;
          } else if (bp.type === 'elemental_tsunami') {
            // 물 쓰나미: 커비가 쓰나미에 쓸려나가고 데미지 5를 받음
            this.kirbyTakeDamage(5, false);
            k.vx = (bp.dir || 1) * 16;
            k.vy = -6;
            bp.life = 0;
          } else {
            this.kirbyTakeDamage(bp.damage || 3);
            if (bp.onHitKirby) bp.onHitKirby();
            bp.life = 0;
          }
        }
      }

      if (bp.life <= 0) {
        this.bossProjectiles.splice(i, 1);
      }
    }
  }

  // 요구사항 1.2: 커비가 비눗방울에 부딪히면 갇히고, 1초에 2 지속 피해, 스페이스바 15회 연속 탈출
  trapKirbyInBubble() {
    const k = this.kirby;
    if (k.invulnerableTimer > 0 || k.isIceGuarding || k.isTrappedInBubble) return;
    k.isTrappedInBubble = true;
    k.bubbleEscapeCount = 15;
    k.bubbleDamageTimer = 0;
    k.vx = 0;
    k.vy = -2;
    window.soundEngine.playJump();
    this.addScreenShake(4);
    if (this.bubbleHud) {
      this.bubbleHud.style.display = 'block';
      if (this.bubbleCountText) this.bubbleCountText.textContent = '15';
      if (this.bubbleProgressFill) this.bubbleProgressFill.style.width = '0%';
    }
    this.game.showSpeech('비눗방울에 갇힘!', '보스의 큰 비누방울에 갇혔습니다! 스페이스바를 15번 연속으로 눌러 탈출하세요! (1초마다 2 데미지)');
  }

  // ==========================================
  // [요구사항 1.6: 보스 전갈 파이톤 깨물어 삼키기 속박 시스템]
  // 1초당 1 공격력, 최대 10초간 물림, 아무 버튼이나 빠르게 15번 쳐서 탈출
  // ==========================================
  trapKirbyInSwallow(boss) {
    const k = this.kirby;
    if (k.invulnerableTimer > 0 || k.isIceGuarding || k.isSwallowedByBoss) return;
    k.isSwallowedByBoss = true;
    k.swallowEscapeCount = 15;
    k.swallowTimer = 600; // 최대 10초 (60fps * 10)
    k.swallowDamageTimer = 0;
    k.swallowingBoss = boss;
    k.vx = 0;
    k.vy = 0;
    window.soundEngine.playBossRoar();
    this.addScreenShake(8);

    if (this.swallowHud) {
      this.swallowHud.style.display = 'block';
      if (this.swallowCountText) this.swallowCountText.textContent = '15';
      if (this.swallowProgressFill) this.swallowProgressFill.style.width = '0%';
    }
    this.game.showSpeech('전갈 파이톤에게 삼켜짐!', '전갈 파이톤에게 삼켜졌습니다! 아무 키나 빠르게 15번 연타하여 탈출하세요!');
  }

  handleSwallowKeyMash() {
    const k = this.kirby;
    if (!k || !k.isSwallowedByBoss) return;

    k.swallowEscapeCount--;
    window.soundEngine.playHit();
    this.addScreenShake(3);

    // 탈출 연타 반짝임 파티클
    for (let i = 0; i < 3; i++) {
      this.particles.push({
        x: k.x + 18 + (Math.random() - 0.5) * 30,
        y: k.y + 18 + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 4,
        color: '#facc15',
        radius: 3.5,
        life: 14
      });
    }

    if (this.swallowHud) {
      this.swallowHud.style.display = 'block';
      if (this.swallowCountText) this.swallowCountText.textContent = Math.max(0, k.swallowEscapeCount);
      if (this.swallowProgressFill) {
        const percent = ((15 - k.swallowEscapeCount) / 15) * 100;
        this.swallowProgressFill.style.width = `${percent}%`;
      }
    }

    if (k.swallowEscapeCount <= 0) {
      this.releaseKirbyFromSwallow();
    }
  }

  releaseKirbyFromSwallow() {
    const k = this.kirby;
    if (!k || !k.isSwallowedByBoss) return;
    k.isSwallowedByBoss = false;
    k.invulnerableTimer = 65;
    const b = k.swallowingBoss;
    k.vy = -8.5;
    k.vx = b ? -b.facing * 7.5 : -5;
    window.soundEngine.playBombExplode();
    this.addScreenShake(8);
    this.spawnExplosion(k.x + 18, k.y + 18);

    if (b) {
      b.state = 'stunned';
      b.stateTimer = 90; // 1.5초 기절
      if (this.spawnFloatingText) {
        this.spawnFloatingText(b.x + b.width / 2, b.y - 25, '탈출 성공! 보스 기절!', '#4ade80');
      }
    }

    if (this.swallowHud) {
      this.swallowHud.style.display = 'none';
    }
  }

  // 요구사항 1.2 & 2: 독침 공격을 받으면 3초/5초간 중독, 1초당 1 데미지, 중독은 중첩되지 않는다.
  applyPoison(durationSec) {
    const k = this.kirby;
    if (!k || k.invulnerableTimer > 0 || k.isIceGuarding) return;
    const frames = durationSec * 60;
    // 중독은 중첩되지 않는다: 기존 중독이 남아있으면 더 긴 시간으로 갱신
    if (k.poisonTimer <= 0) {
      k.poisonTimer = frames;
      k.poisonTickTimer = 60;
    } else {
      k.poisonTimer = Math.max(k.poisonTimer, frames);
    }
    if (this.spawnFloatingText) {
      this.spawnFloatingText(k.x + 18, k.y - 18, '☠️ 중독!', '#c084fc');
    }
  }

  spawnShieldDeflect(x, y) {
    this.addScreenShake(3);
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        color: '#c084fc',
        radius: 3,
        life: 16
      });
    }
  }

  spawnHealEffect() {
    const k = this.kirby;
    for (let i = 0; i < 20; i++) {
      this.particles.push({
        x: k.x + 18 + (Math.random() - 0.5) * 30,
        y: k.y + 18 + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 3,
        vy: -2 - Math.random() * 3,
        color: ['#f87171', '#4ade80', '#fde047', '#38bdf8'][i % 4],
        radius: 4,
        life: 30
      });
    }
  }

  // ==========================================
  // [스테이지 4 전용: 샌드웜 재해 관리자 - 영화 <듄> 샤이-훌루드]
  // 갑자기 땅에서 거대한 샌드웜이 솟아나 아가리에 걸리는 모든 것을 삼킨다!
  // 스프링처럼 튀지 않고 영화처럼 웅장하고 시네마틱하게 대지를 뚫고 치솟음.
  // 커비가 삼켜지면 무조건 스테이지 종료! 죽지 않음, 20~50초 랜덤 간격, 보스 등장 후 미출현
  // ==========================================
  // ==========================================
  // [스테이지 6 전용: 궤도 폭격] 30~60초 랜덤 간격, 하늘에서 폭탄 10발 투하 (땅/커비 충돌 시 데미지 10 폭발, 보스 등장 후 미발생)
  // ==========================================
  updateOrbitalBombardment() {
    if (this.orbitalFlashTimer > 0) this.orbitalFlashTimer--;

    // 폭발 이펙트 타이머 업데이트
    if (this.orbitalExplosions) {
      for (let i = this.orbitalExplosions.length - 1; i >= 0; i--) {
        this.orbitalExplosions[i].timer--;
        if (this.orbitalExplosions[i].timer <= 0) {
          this.orbitalExplosions.splice(i, 1);
        }
      }
    }

    const k = this.kirby;
    const triggerBombExplosion = (bx, by) => {
      const blastRadius = 75;
      if (Math.hypot((k.x + k.width / 2) - bx, (k.y + k.height / 2) - by) <= blastRadius) {
        this.kirbyTakeDamage(10, true);
      }
      for (const e of this.enemies) {
        if (e.isDead) continue;
        if (Math.hypot((e.x + e.width / 2) - bx, (e.y + e.height / 2) - by) <= blastRadius + e.width / 2) {
          e.hp -= 10;
          window.soundEngine.playHit();
          if (e.hp <= 0) this.killEnemy(e);
        }
      }
      this.spawnExplosion(bx, by);
      if (window.soundEngine && window.soundEngine.playBombExplode) {
        window.soundEngine.playBombExplode();
      }
      this.addScreenShake(7);
      if (!this.orbitalExplosions) this.orbitalExplosions = [];
      this.orbitalExplosions.push({ x: bx, y: by, radius: blastRadius, timer: 18 });
      for (let p = 0; p < 12; p++) {
        this.particles.push({
          x: bx,
          y: by,
          vx: (Math.random() - 0.5) * 9,
          vy: -2 - Math.random() * 6,
          color: ['#ef4444', '#f97316', '#fde047', '#ffffff'][p % 4],
          radius: 4 + Math.random() * 4,
          life: 24
        });
      }
    };

    // 하늘에서 떨어지는 폭탄 업데이트
    for (let i = this.orbitalBeams.length - 1; i >= 0; i--) {
      const b = this.orbitalBeams[i];
      b.vy = Math.min(9.5, b.vy + 0.14);
      b.y += b.vy;

      const hitKirby = Math.hypot((k.x + k.width / 2) - b.x, (k.y + k.height / 2) - b.y) < 22 + k.width / 2;
      const hitGround = (b.y + 16 >= this.groundY);

      if (hitKirby || hitGround) {
        const ex = b.x;
        const ey = hitGround ? this.groundY - 12 : b.y;
        this.orbitalBeams.splice(i, 1);
        triggerBombExplosion(ex, ey);
      }
    }

    // 보스가 등장한 이후로는 궤도 폭격 발생하지 않음
    if (this.bossEngaged) {
      this.orbitalActive = false;
      this.orbitalRemainingToSpawn = 0;
      return;
    }

    if (this.orbitalActive) {
      if (this.orbitalNextSpawnDelay > 0) {
        this.orbitalNextSpawnDelay--;
      } else if (this.orbitalRemainingToSpawn > 0 && this.orbitalBeams.length < 2) {
        // 최대 동시에 2개까지 하늘에서 툭툭 투하
        const bx = Math.max(60, Math.min(this.mapWidth - 60, this.camera.x + 50 + Math.random() * 900));
        this.orbitalBeams.push({
          x: bx,
          y: -36,
          vy: 2.0,
          blink: 0
        });
        this.orbitalRemainingToSpawn--;
        this.orbitalNextSpawnDelay = 16 + Math.floor(Math.random() * 22);
      }

      if (this.orbitalRemainingToSpawn <= 0 && this.orbitalBeams.length === 0) {
        this.orbitalActive = false;
        this.orbitalTimer = 1800 + Math.floor(Math.random() * 1801);
      }
    } else {
      this.orbitalTimer--;
      if (this.orbitalTimer <= 0) {
        this.orbitalActive = true;
        this.orbitalRemainingToSpawn = 10; // 한 번 타이밍에 총 10발 투하
        this.orbitalNextSpawnDelay = 0;
        this.orbitalFlashTimer = 30;
        if (window.soundEngine && window.soundEngine.playBombExplode) {
          window.soundEngine.playBombExplode();
        }
        this.addScreenShake(5);
        if (this.game && this.game.showSpeech) {
          this.game.showSpeech('⚠️ 궤도 폭격 경보!', '하늘에서 폭탄 10발이 투하됩니다! 폭발에 맞으면 10 데미지!');
        }
      }
    }
  }

  updateSandworm() {
    // [요구사항 1: 샌드웜은 엑스트라 모드(extra)에서만 출몰!]
    if (this.mode !== 'extra') {
      if (this.sandworm) this.sandworm.state = 'idle';
      return;
    }
    if (!this.sandworm) return;
    const sw = this.sandworm;

    // 보스 등장 후에는 절대로 나타나지 않는다!
    if (this.bossEngaged) {
      if (sw.state !== 'idle') {
        sw.state = 'idle';
        sw.caughtKirby = false;
      }
      return;
    }

    if (sw.state === 'idle') {
      sw.timer--;
      if (sw.timer <= 0) {
        // [0.5초 징조 시작] 커비가 서 있던 지면 자리(x)를 확정하고 약 0.5초간 징조 표시!
        const targetX = Math.max(200, Math.min(this.mapWidth - 200, this.kirby.x + 18));
        sw.x = targetX;
        sw.y = this.groundY;
        sw.state = 'warning';
        sw.warningTimer = 30; // 대략 0.5초간 징조 (30프레임)
        sw.frame = 0;
        sw.eruptionH = 0;
        sw.caughtKirby = false;
      }
    } else if (sw.state === 'warning') {
      sw.warningTimer--;
      // 0.5초 동안 해당 지면(너비 290px 구역)이 급격히 진동하며 모래 거품과 분진이 맹렬히 끓어오름
      this.addScreenShake(3.0 + Math.sin(sw.warningTimer * 0.5) * 2.0);
      if (sw.warningTimer % 2 === 0) {
        this.particles.push({
          x: sw.x + (Math.random() - 0.5) * 260,
          y: this.groundY + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 8,
          vy: -2 - Math.random() * 5,
          color: ['#f59e0b', '#d97706', '#b45309', '#ef4444', '#78350f'][Math.floor(Math.random() * 5)],
          radius: 3.0 + Math.random() * 4,
          life: 20
        });
      }

      // 0.5초 징조 종료 직후, 해당 자리에서 샌드웜(너비 290px)이 본격적으로 치솟음!
      if (sw.warningTimer <= 0) {
        sw.state = 'erupting';
        sw.frame = 0;
        sw.eruptionH = 0;
        window.soundEngine.playBossRoar();
        this.addScreenShake(26); // 대지를 뒤흔드는 묵직한 지진

        // 출몰 순간 대량의 모래/사암 폭발 파티클 (너비 290px에 맞춰 폭발)
        for (let i = 0; i < 45; i++) {
          this.particles.push({
            x: sw.x + (Math.random() - 0.5) * 270,
            y: this.groundY,
            vx: (Math.random() - 0.5) * 16,
            vy: -4 - Math.random() * 14,
            color: ['#f59e0b', '#d97706', '#b45309', '#78350f', '#451a03'][Math.floor(Math.random() * 5)],
            radius: 3.5 + Math.random() * 8,
            life: 35 + Math.floor(Math.random() * 20)
          });
        }
      }
    } else if (sw.state === 'erupting') {
      sw.frame++;
      const maxH = 880; // 화면 위를 완전히 꿰뚫어 하늘을 가리는 압도적 높이 (880px)

      // [시네마틱 4단계 웅장한 연출 곡선 - 총 190프레임 (약 3.15초)]
      if (sw.frame <= 25) {
        // 1단계 (0~25f, 약 0.4초): 지면 균열 & 대폭발! 거대한 아가리가 지표면을 찢고 솟구침
        const t = sw.frame / 25;
        sw.eruptionH = 140 * Math.sin(t * Math.PI * 0.5);
        this.addScreenShake(12);
      } else if (sw.frame <= 95) {
        // 2단계 (25~95f, 약 1.16초): 영화 <듄>의 위엄! 스프링처럼 튀지 않고, 산처럼 거대하고 묵직하게 화면 끝 위로 끝없이 솟구침!
        const t = (sw.frame - 25) / 70;
        const ease = 1 - Math.pow(1 - t, 2.2); // 부드럽고 묵직한 거대 체구의 가속과 감속
        sw.eruptionH = 140 + (maxH - 140) * ease;
        this.addScreenShake(8);
      } else if (sw.frame <= 145) {
        // 3단계 (95~145f, 약 0.83초): 천공을 뒤덮은 정점 체류 & 위압적인 크리스탈 이빨 심연 아가리의 포효!
        const tApex = (sw.frame - 95) / 50;
        sw.eruptionH = maxH + Math.sin(tApex * Math.PI * 2) * 14;
        this.addScreenShake(6);
      } else if (sw.frame <= 190) {
        // 4단계 (145~190f, 약 0.75초): 대지를 뒤흔들며 사막 깊숙이 파고드는 거대한 다이빙 급강하!
        const tDive = (sw.frame - 145) / 45;
        sw.eruptionH = maxH * Math.max(0, 1 - Math.pow(tDive, 1.8));
        this.addScreenShake(10 + tDive * 12);
      } else {
        // 시네마틱 출몰 종료 및 다음 출몰 타이머 세팅 (20~50초 무작위)
        sw.state = 'idle';
        sw.eruptionH = 0;
        sw.timer = Math.floor((20 + Math.random() * 30) * 60);
      }

      const eruptionH = sw.eruptionH || 0;
      const mouthY = this.groundY - eruptionH;

      // 몸체 주변 폭포처럼 쏟아져 내리는 모래 분진 파티클 (너비 290px 전역)
      for (let i = 0; i < 6; i++) {
        this.particles.push({
          x: sw.x + (Math.random() - 0.5) * 290,
          y: Math.max(mouthY, this.groundY - Math.random() * eruptionH),
          vx: (Math.random() - 0.5) * 8,
          vy: 3 + Math.random() * 7,
          color: ['#f59e0b', '#d97706', '#92400e', '#78350f'][Math.floor(Math.random() * 4)],
          radius: 3.0 + Math.random() * 5,
          life: 25
        });
      }

      // ── 솟구치며 삼키기 판정! ──
      // 1) 잡몹 삼키기: 몸통/아가리 궤적(너비 290px, 반경 150px)에 걸리면 즉시 궤멸
      for (const e of this.enemies) {
        if (!e.isDead) {
          const ex = e.x + e.width / 2;
          const ey = e.y + e.height / 2;
          if (Math.abs(ex - sw.x) < 150 && ey >= mouthY - 60 && ey <= this.groundY + 30) {
            e.hp = 0;
            this.killEnemy(e);
          }
        }
      }

      // 2) 커비 삼키기: 샌드웜 몸체 궤적(반경 145px)에 닿으면 즉시 꿀꺽 삼켜져 화면에서 완전히 사라짐!
      const k = this.kirby;
      const kx = k.x + 18;
      const ky = k.y + 18;
      if (!this.isKirbySwallowed && !sw.caughtKirby && Math.abs(kx - sw.x) < 145 && ky >= mouthY - 60 && ky <= this.groundY + 30) {
        sw.caughtKirby = true;
        this.isKirbySwallowed = true;
        k.isSwallowedBySandworm = true;
        window.soundEngine.playHit();
        this.addScreenShake(28);

        // 커비가 삼켜지며 사라지는 순간의 극적인 흡수 스플래시 파티클
        for (let i = 0; i < 30; i++) {
          this.particles.push({
            x: kx + (Math.random() - 0.5) * 45,
            y: ky + (Math.random() - 0.5) * 45,
            vx: (Math.random() - 0.5) * 8,
            vy: -2 - Math.random() * 7,
            color: ['#f472b6', '#fb7185', '#fde047', '#f59e0b', '#78350f'][Math.floor(Math.random() * 5)],
            radius: 3.5 + Math.random() * 5,
            life: 25
          });
        }
      }

      // 커비가 삼켜졌을 때: 샌드웜 뱃속으로 들어가 화면에서 영구히 사라진 상태로 사막 지하로 끌려들어감
      if (sw.caughtKirby || this.isKirbySwallowed) {
        k.vx = 0;
        k.vy = 0;
        k.x = sw.x - 18;
        k.y = mouthY + 22;
        if (sw.frame >= 180 || (sw.frame > 145 && eruptionH <= 35)) {
          // 지하로 완전히 끌려들어간 순간 즉시 게임 오버!
          this.isKirbySwallowed = true;
          k.isSwallowedBySandworm = true;
          sw.caughtKirby = true; // 영구 유지 (샌드웜이 사라진 후에도 커비는 절대 나타나지 않음!)
          sw.state = 'idle';
          sw.eruptionH = 0;
          sw.timer = 99999; // 재진입 방지
          window.gameState.kirbyHp = 0;
          if (this.game && this.game.updateHUD) this.game.updateHUD();
          this.game.gameOver('거대한 듄 샌드웜이 커비를 통째로 집어삼켜 사막 깊은 땅속으로 사라졌습니다!');
          return;
        }
      }
    }
  }

  updateSandParticles() {
    if (!this.sandParticles) return;
    for (const sp of this.sandParticles) {
      sp.x += sp.speedX;
      sp.y += sp.speedY + Math.sin(sp.x * 0.02) * 0.3;
      if (sp.x > 1000) {
        sp.x = -10;
        sp.y = Math.random() * 625;
      }
      if (sp.y > 625) sp.y = 0;
    }
  }

  drawSandworm(ctx, cx, cy) {
    // [요구사항 1: 샌드웜은 엑스트라 모드(extra)에서만 렌더링!]
    if (this.mode !== 'extra') return;
    if (!this.sandworm) return;
    const sw = this.sandworm;
    const rx = sw.x - cx;
    const ry = this.groundY - cy;

    // ── [0.5초 징조 연출: 모래 씽크홀(너비 290px), 붉은 위험 경고 오라 & 지면 균열 펄스] ──
    if (sw.state === 'warning') {
      const pulse = Math.sin(sw.warningTimer * 0.5) * 0.5 + 0.5;
      const warnRadius = 145; // 샌드웜의 직경 290px과 일치하는 위험 반경 (반경 145px)

      ctx.save();
      ctx.translate(rx, ry);

      // 1) 붉은 위험 경고 오라 & 지면 진동파 (반경 145px, 너비 290px)
      const warnGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, warnRadius);
      warnGrad.addColorStop(0, `rgba(239, 68, 68, ${0.45 + pulse * 0.25})`);
      warnGrad.addColorStop(0.5, `rgba(245, 158, 11, ${0.35 + pulse * 0.2})`);
      warnGrad.addColorStop(0.85, 'rgba(180, 83, 9, 0.25)');
      warnGrad.addColorStop(1, 'rgba(120, 53, 15, 0)');
      ctx.fillStyle = warnGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, warnRadius, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // 진동파 원형 펄스 테두리
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.65 + pulse * 0.35})`;
      ctx.lineWidth = 2.5 + pulse * 2.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, warnRadius * (0.8 + pulse * 0.2), 18 * (0.8 + pulse * 0.2), 0, 0, Math.PI * 2);
      ctx.stroke();

      // 2) 쪼개지는 사암 지면 균열선 (Fissures)
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.0;
      for (let ci = 0; ci < 10; ci++) {
        const cAngle = (ci / 10) * Math.PI * 2 + (sw.warningTimer * 0.08);
        const crackLen = warnRadius * (0.6 + pulse * 0.35);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(cAngle) * crackLen, Math.sin(cAngle) * (crackLen * 0.2));
        ctx.stroke();
      }

      // 3) 회전하는 모래 소용돌이 입자
      ctx.fillStyle = '#f59e0b';
      for (let si = 0; si < 12; si++) {
        const sAng = (si / 12) * Math.PI * 2 + (sw.warningTimer * 0.16);
        const sDist = (warnRadius * 0.75) * ((si % 3 + 1) / 3);
        ctx.beginPath();
        ctx.arc(Math.cos(sAng) * sDist, Math.sin(sAng) * (sDist * 0.18), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4) 불길한 위험 경고 아이콘 (바닥 위)
      ctx.fillStyle = `rgba(239, 68, 68, ${0.9 + pulse * 0.1})`;
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠️', 0, -32 - pulse * 6);

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px "Jua", sans-serif';
      ctx.fillText('지면 붕괴 위험! (0.5s)', 0, -12);

      ctx.restore();
      return;
    }

    if (sw.state !== 'erupting') return;

    // [화면 위 끝(880px)까지 솟구치는 듄 샤이 훌루드]
    const eruptionH = sw.eruptionH || 0;
    if (eruptionH <= 4) return;

    // ── 0. 시네마틱 2.35:1 영화관 레터박스 효과 (화면 상하단 검은 바 & 황금 라인) ──
    let lbT = 0;
    if (sw.frame < 25) lbT = sw.frame / 25;
    else if (sw.frame > 165) lbT = Math.max(0, (190 - sw.frame) / 25);
    else lbT = 1.0;

    const barH = 42 * lbT;
    if (barH > 0) {
      ctx.save();
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(0, 0, 1000, barH);
      ctx.fillRect(0, 625 - barH, 1000, barH);

      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, barH);
      ctx.lineTo(1000, barH);
      ctx.moveTo(0, 625 - barH);
      ctx.lineTo(1000, 625 - barH);
      ctx.stroke();

      if (lbT > 0.4) {
        ctx.fillStyle = `rgba(254, 240, 138, ${0.5 * lbT})`;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('SHAI-HULUD • SANDWORM BREACH', 980, 625 - barH + 26);
      }
      ctx.restore();
    }

    // ── 샌드웜 크기(너비 290px) 및 아가리 Y좌표 선언 ──
    const wormW = 290;
    const mouthY = -eruptionH;
    const segCount = 14; // 14개 분절의 거대한 스케일감

    ctx.save();
    ctx.translate(rx, ry);

    // ── 1. 사암/화산암 키틴질 원통 몸체 (너비 290px ~ 바닥 350px) ──
    for (let si = 0; si < segCount; si++) {
      const segT1 = si / segCount;
      const segT2 = (si + 1) / segCount;
      const y1 = mouthY * segT1;
      const y2 = mouthY * segT2;

      // 유기적인 곡선 흔들림 (살아있는 거대 생명체의 웅장한 몸짓)
      const sway1 = Math.sin((sw.frame * 0.04) + si * 0.25) * 10 * (1 - segT1);
      const sway2 = Math.sin((sw.frame * 0.04) + (si + 1) * 0.25) * 10 * (1 - segT2);

      const w1 = wormW * (0.86 + (1 - segT1) * 0.28);
      const w2 = wormW * (0.86 + (1 - segT2) * 0.28);

      // 듄 영화의 풍화된 고대 사암/화산암 질감 (다채로운 암갈색/흑갈색 그라디언트)
      const segGrad = ctx.createLinearGradient(-w1 / 2 + sway1, y1, w1 / 2 + sway1, y1);
      if (si % 2 === 0) {
        segGrad.addColorStop(0, '#1c0c04');
        segGrad.addColorStop(0.2, '#381606');
        segGrad.addColorStop(0.5, '#5c2409');
        segGrad.addColorStop(0.8, '#381606');
        segGrad.addColorStop(1, '#1c0c04');
      } else {
        segGrad.addColorStop(0, '#260f05');
        segGrad.addColorStop(0.25, '#451b07');
        segGrad.addColorStop(0.5, '#78350f');
        segGrad.addColorStop(0.75, '#451b07');
        segGrad.addColorStop(1, '#260f05');
      }
      ctx.fillStyle = segGrad;
      ctx.strokeStyle = '#140602';
      ctx.lineWidth = 4;

      ctx.beginPath();
      ctx.moveTo(-w1 / 2 + sway1, y1);
      ctx.lineTo(w1 / 2 + sway1, y1);
      ctx.lineTo(w2 / 2 + sway2, y2);
      ctx.lineTo(-w2 / 2 + sway2, y2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 마디를 감싸는 굵직한 키틴질 리브 플레이트 테두리
      ctx.strokeStyle = (si % 2 === 0) ? '#92400e' : '#b45309';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(sway1, y1, w1 / 2, 14, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 몸통 좌우로 폭포처럼 쏟아져 내리는 모래 줄기들
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-w1 / 2 + sway1 + 4, y1);
      ctx.lineTo(-w2 / 2 + sway2 - 4, y2 + 10);
      ctx.moveTo(w1 / 2 + sway1 - 4, y1);
      ctx.lineTo(w2 / 2 + sway2 + 4, y2 + 10);
      ctx.stroke();
    }

    // ── 2. 영화 <듄>의 상징: 지옥의 심연 원형 아가리 & 수백 개의 나선형 크리스탈 바늘 송곳니 ──
    ctx.save();
    ctx.translate(0, mouthY);

    // 2-1. 거대한 입 테두리 외피 (직경 약 300px, 두터운 입술 키틴질 주름)
    ctx.fillStyle = '#170803';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, wormW * 0.52, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 외피 방사형 융기선 주름 (24개)
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 2.0;
    for (let ai = 0; ai < 24; ai++) {
      const a = (ai / 24) * Math.PI * 2;
      const ox = Math.cos(a) * (wormW * 0.52);
      const oy = Math.sin(a) * 52;
      const ix = Math.cos(a) * (wormW * 0.45);
      const iy = Math.sin(a) * 42;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ix, iy);
      ctx.stroke();
    }

    // 2-2. 삼킬 수 없는 심연의 중심부 (붉은 마그마빛 기운이 감도는 암흑의 블랙홀)
    const throatGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, wormW * 0.44);
    throatGrad.addColorStop(0, '#000000');
    throatGrad.addColorStop(0.3, '#080201');
    throatGrad.addColorStop(0.7, '#240803');
    throatGrad.addColorStop(1, '#3b1206');
    ctx.fillStyle = throatGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, wormW * 0.45, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2-3. 4겹의 빽빽한 나선형 크리스탈 바늘 이빨들
    const rings = [
      { rX: wormW * 0.43, rY: 40, teeth: 36, len: 24, col: '#fef9c3', baseCol: '#78350f' },
      { rX: wormW * 0.33, rY: 30, teeth: 28, len: 18, col: '#ffffff', baseCol: '#451a03' },
      { rX: wormW * 0.23, rY: 21, teeth: 22, len: 14, col: '#fef08a', baseCol: '#291004' },
      { rX: wormW * 0.13, rY: 12, teeth: 16, len: 10, col: '#ffffff', baseCol: '#170803' }
    ];

    rings.forEach((ring, rIdx) => {
      for (let ti = 0; ti < ring.teeth; ti++) {
        const ang = (ti / ring.teeth) * Math.PI * 2 + (rIdx * 0.15) + (sw.frame * 0.006);
        const outerX = Math.cos(ang) * ring.rX;
        const outerY = Math.sin(ang) * ring.rY;
        const innerX = Math.cos(ang) * (ring.rX - ring.len);
        const innerY = Math.sin(ang) * (ring.rY - ring.len * 0.7);
        const perpX = -Math.sin(ang) * 4.0;
        const perpY = Math.cos(ang) * 3.0;

        // 크리스탈 송곳니 입체 음영 렌더링
        ctx.fillStyle = ring.col;
        ctx.strokeStyle = ring.baseCol;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(outerX - perpX, outerY - perpY);
        ctx.lineTo(innerX, innerY);
        ctx.lineTo(outerX + perpX, outerY + perpY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 날카로운 크리스탈 이빨 하이라이트 선
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo((outerX + innerX) / 2, (outerY + innerY) / 2);
        ctx.lineTo(innerX, innerY);
        ctx.stroke();
      }
    });

    ctx.restore();

    // ── 3. 지면 분출구: 솟구쳐 오르는 모래 분수 & 거암 파편 ──
    ctx.fillStyle = '#b45309';
    for (let di = -wormW * 0.75; di <= wormW * 0.75; di += 18) {
      const moundR = 16 + Math.abs(Math.sin(di * 0.05)) * 12;
      ctx.beginPath();
      ctx.arc(di, 0, moundR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f59e0b';
    for (let di = -wormW * 0.65; di <= wormW * 0.65; di += 22) {
      ctx.beginPath();
      ctx.arc(di + 6, -5, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // 씨앗이 떨어진 자리에 덩굴 생성 (요구사항 1.4: 덩굴 부딪힘 5, 에너지 3)
  spawnScratchVine(x, y) {
    this.scratchVines.push({
      x: x - 18,
      y: y - 55,
      w: 36,
      h: 55,
      hp: 3, // 덩굴 에너지 3
      maxHp: 3,
      isBroken: false,
      animTime: 0
    });
    window.soundEngine.playHit();
  }

  // 요구사항 1.5: 먹물을 쏘면 화면에 보이는 영역이 먹물로 가려서 5초간 화면의 1/3이 먹물로 가려서 보이지 않는다
  triggerInkBlind(durationSec = 5) {
    this.inkBlindTimer = durationSec * 60; // 300 프레임
    this.drawInkOverlay();
  }

  drawInkOverlay() {
    if (!this.inkCtx) return;
    const ctx = this.inkCtx;
    ctx.clearRect(0, 0, 1000, 625);

    if (this.inkBlindTimer <= 0) return;

    // 투명도 (종료 30프레임 전부터 서서히 페이드아웃)
    const alpha = Math.min(1, this.inkBlindTimer / 30);
    ctx.save();
    ctx.globalAlpha = alpha;

    // 화면의 1/3 가량 (약 330px 높이)을 유기적인 거대 먹물 얼룩과 스플래터로 가림!
    ctx.fillStyle = '#090d16';

    // 1) 중앙~상단 주요 먹물 웅덩이
    ctx.beginPath();
    ctx.ellipse(320, 180, 260, 120, -0.1, 0, Math.PI * 2);
    ctx.ellipse(680, 240, 240, 130, 0.15, 0, Math.PI * 2);
    ctx.ellipse(500, 150, 200, 100, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2) 먹물 스플래터 및 흘러내리는 물방울들
    const splatters = [
      { x: 140, y: 120, r: 65 }, { x: 220, y: 280, r: 50 },
      { x: 420, y: 310, r: 70 }, { x: 580, y: 330, r: 60 },
      { x: 780, y: 150, r: 80 }, { x: 860, y: 290, r: 55 },
      { x: 280, y: 350, r: 35 }, { x: 620, y: 390, r: 40 }
    ];
    splatters.forEach(sp => {
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // 3) 먹물 경고 텍스트
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 22px "Jua", sans-serif';
    ctx.textAlign = 'center';
    const remainSec = (this.inkBlindTimer / 60).toFixed(1);
    ctx.fillText(`🦑 먹물 시야 차단! (${remainSec}s)`, 500, 210);

    ctx.restore();
  }

  updateCamera() {
    // 샌드웜에게 삼켜진 경우 카메라를 고정하여 샌드웜이 사라진 자리를 계속 비춤
    if (this.isKirbySwallowed || (this.sandworm && this.sandworm.caughtKirby)) {
      return;
    }
    const k = this.kirby;
    const targetCamX = k.x - this.camera.width / 2;
    this.camera.x += (targetCamX - this.camera.x) * 0.12;
    this.camera.x = Math.max(0, Math.min(this.mapWidth - this.camera.width, this.camera.x));
  }

  clearSubStage() {
    window.soundEngine.playWarp();
    if (this.subStageId < 3) {
      // 다음 서브 스테이지로 전진! (1-1 -> 1-2 -> 1-3 또는 2-1 -> 2-2 -> 2-3)
      this.game.startSubStage(this.mainStageId, this.subStageId + 1);
    } else {
      // 보스 격파 후 완전 클리어!
      window.gameState.markStageCleared(this.mainStageId);
      this.game.returnToTown();
    }
  }

  // ==========================================
  // 렌더링
  // ==========================================
  draw(ctx) {
    const shakeX = (Math.random() - 0.5) * this.screenShake;
    const shakeY = (Math.random() - 0.5) * this.screenShake;
    const cx = this.camera.x + shakeX;
    const cy = this.camera.y + shakeY;

    // 1. 배경 (콜로세움 / 땅속의 시련 / 사막 / 설원 / 바다 / 숲 / 지하)
    if (this.isColosseum) {
      // [콜로세움 전용 배경: 웅장한 고대 투기장과 관중석, 횃불]
      const colGrad = ctx.createLinearGradient(0, 0, 0, this.camera.height);
      colGrad.addColorStop(0, '#1e1b4b');
      colGrad.addColorStop(0.45, '#4338ca');
      colGrad.addColorStop(0.85, '#b45309');
      colGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = colGrad;
      ctx.fillRect(0, 0, this.camera.width, this.camera.height);

      // 관중석 아치 & 기둥
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 260, this.camera.width, 280);
      for (let ax = 20; ax < this.camera.width; ax += 120) {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(ax, 290, 80, 140, [40, 40, 0, 0]);
        ctx.fill();

        // 관중 실루엣 (환호하는 웨이들 디들)
        const cheer = Math.abs(Math.sin(Date.now() * 0.006 + ax)) * 8;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(ax + 25, 400 - cheer, 10, 0, Math.PI * 2);
        ctx.arc(ax + 55, 402 - cheer * 0.8, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // 횃불 이펙트
      for (let tx = 80; tx < this.camera.width; tx += 220) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(tx - 4, 210, 8, 45);
        const flicker = Math.sin(Date.now() * 0.02 + tx) * 4;
        ctx.fillStyle = '#f97316';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(tx, 205 + flicker * 0.3, 12 + flicker * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(tx, 206, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // 콜로세움 라운드 배너
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.beginPath();
      ctx.roundRect(360, 62, 280, 34, 10);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 16px "Jua", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🏟️ 콜로세움 ROUND ${this.colosseumRound} / ${this.colosseumTotalRounds}`, 500, 85);
    } else if (this.isUnderground) {
      if (this.mainStageId === 2) {
        // [첨벙첨벙 해수욕장 - 신비로운 해저 동굴 / 마린 그로토]
        const seaGrad = ctx.createLinearGradient(0, 0, 0, this.camera.height);
        seaGrad.addColorStop(0, '#042f2e');
        seaGrad.addColorStop(0.5, '#0f766e');
        seaGrad.addColorStop(1, '#0e7490');
        ctx.fillStyle = seaGrad;
        ctx.fillRect(0, 0, this.camera.width, this.camera.height);

        // 산호초 및 해저 암석 실루엣 (시차 스크롤)
        ctx.fillStyle = '#022c22';
        const coralOffset = -(cx * 0.25) % 140;
        for (let x = coralOffset - 140; x < this.camera.width + 140; x += 140) {
          ctx.beginPath();
          ctx.arc(x + 70, 70, 45, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, this.camera.height);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.camera.width, this.camera.height);

        // 종유석 실루엣 (시차 스크롤)
        ctx.fillStyle = '#090d16';
        const stalactiteOffset = -(cx * 0.25) % 120;
        for (let x = stalactiteOffset - 120; x < this.camera.width + 120; x += 120) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 60, 90);
          ctx.lineTo(x + 120, 0);
          ctx.fill();
        }
      }
    } else {
      if (this.mainStageId === 2) {
        // [스테이지 2: 첨벙첨벙 해수욕장 - 시원한 바닷가 해변 & 에메랄드빛 파도]
        const beachGrad = ctx.createLinearGradient(0, 0, 0, this.camera.height);
        beachGrad.addColorStop(0, '#0284c7'); // 맑고 푸른 하늘
        beachGrad.addColorStop(0.4, '#38bdf8');
        beachGrad.addColorStop(0.7, '#6ee7b7'); // 에메랄드빛 해변
        beachGrad.addColorStop(1, '#fde68a'); // 황금빛 백사장
        ctx.fillStyle = beachGrad;
        ctx.fillRect(0, 0, this.camera.width, this.camera.height);

        // 1) 먼 바다 수평선과 넘실거리는 파도
        const waveTime = Date.now() * 0.0025;
        ctx.fillStyle = 'rgba(14, 165, 233, 0.45)';
        ctx.beginPath();
        ctx.moveTo(0, 420);
        for (let x = 0; x <= this.camera.width; x += 40) {
          const wy = 420 + Math.sin(x * 0.02 + waveTime) * 12;
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(this.camera.width, this.camera.height);
        ctx.lineTo(0, this.camera.height);
        ctx.fill();

        // 2) 앞쪽 에메랄드 파도 물결 & 하얀 포말 거품
        ctx.fillStyle = 'rgba(20, 184, 166, 0.55)';
        ctx.beginPath();
        ctx.moveTo(0, 460);
        for (let x = 0; x <= this.camera.width; x += 30) {
          const wy = 460 + Math.sin(x * 0.03 - waveTime * 1.5) * 10;
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(this.camera.width, this.camera.height);
        ctx.lineTo(0, this.camera.height);
        ctx.fill();

        // 3) 먼 열대 섬과 야자수 실루엣
        ctx.fillStyle = 'rgba(15, 118, 110, 0.35)';
        const islandOffset = -(cx * 0.18) % 450;
        for (let x = islandOffset - 450; x < this.camera.width + 450; x += 450) {
          ctx.beginPath();
          ctx.ellipse(x + 220, 470, 140, 50, 0, Math.PI, Math.PI * 2);
          ctx.fill();
        }

        // 4) 날아다니는 바다 갈매기들
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        const gullOffset = -(cx * 0.1) % 350;
        for (let x = gullOffset - 350; x < this.camera.width + 350; x += 350) {
          ctx.beginPath();
          ctx.arc(x + 100, 110, 8, Math.PI, Math.PI * 2);
          ctx.arc(x + 116, 110, 8, Math.PI, Math.PI * 2);
          ctx.stroke();
        }

        // 5) 따사로운 뭉게구름
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        const cloudOffset = -(cx * 0.12) % 400;
        for (let x = cloudOffset - 400; x < this.camera.width + 400; x += 360) {
          ctx.beginPath();
          ctx.arc(x + 60, 95, 30, 0, Math.PI * 2);
          ctx.arc(x + 95, 80, 42, 0, Math.PI * 2);
          ctx.arc(x + 130, 95, 30, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (this.mainStageId === 3) {
        // [스테이지 3: 블리자드 꽁꽁 - 눈 덮인 설산 & 눈보라]
        const snowSkyGrad = ctx.createLinearGradient(0, 0, 0, this.camera.height);
        snowSkyGrad.addColorStop(0, '#0f172a'); // 깊은 극지방 밤하늘
        snowSkyGrad.addColorStop(0.35, '#1e3a8a');
        snowSkyGrad.addColorStop(0.7, '#60a5fa');
        snowSkyGrad.addColorStop(1, '#e0f2fe'); // 지평선 하얀 눈빛
        ctx.fillStyle = snowSkyGrad;
        ctx.fillRect(0, 0, this.camera.width, this.camera.height);

        // 1) 먼 만년설 설산 실루엣 (시차 스크롤)
        ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
        const peakOffset = -(cx * 0.15) % 380;
        for (let x = peakOffset - 380; x < this.camera.width + 380; x += 380) {
          ctx.beginPath();
          ctx.moveTo(x, 480);
          ctx.lineTo(x + 140, 160);
          ctx.lineTo(x + 280, 480);
          ctx.fill();

          // 산 정상 하얀 만년설 캡
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(x + 140, 160);
          ctx.lineTo(x + 95, 260);
          ctx.lineTo(x + 120, 245);
          ctx.lineTo(x + 140, 265);
          ctx.lineTo(x + 165, 245);
          ctx.lineTo(x + 185, 260);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
        }

        // 2) 앞쪽 눈 덮인 전나무 숲 실루엣
        ctx.fillStyle = 'rgba(30, 41, 59, 0.65)';
        const pineOffset = -(cx * 0.3) % 180;
        for (let x = pineOffset - 180; x < this.camera.width + 180; x += 90) {
          // 전나무 삼각 3단
          ctx.beginPath();
          ctx.moveTo(x + 35, 330);
          ctx.lineTo(x + 15, 390);
          ctx.lineTo(x + 55, 390);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(x + 35, 360);
          ctx.lineTo(x + 8, 430);
          ctx.lineTo(x + 62, 430);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(x + 35, 400);
          ctx.lineTo(x, 480);
          ctx.lineTo(x + 70, 480);
          ctx.fill();
          // 나무에 쌓인 눈
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(x + 35, 330);
          ctx.lineTo(x + 22, 360);
          ctx.lineTo(x + 48, 360);
          ctx.fill();
          ctx.fillStyle = 'rgba(30, 41, 59, 0.65)';
        }

        // 3) 배경에서 흩날리는 미세 눈가루
        if (this.snowflakes) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
          for (let sIdx = 0; sIdx < this.snowflakes.length; sIdx += 2) {
            const sf = this.snowflakes[sIdx];
            ctx.beginPath();
            ctx.arc(sf.x, sf.y, sf.radius * 0.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (this.mainStageId === 4) {
        // [스테이지 4: 사막의 길 - 뜨거운 모래 언덕과 타오르는 태양]
        const desertSky = ctx.createLinearGradient(0, 0, 0, this.camera.height);
        desertSky.addColorStop(0, '#c2410c'); // 타오르는 붉은 오렌지 하늘
        desertSky.addColorStop(0.35, '#ea580c');
        desertSky.addColorStop(0.7, '#f59e0b');
        desertSky.addColorStop(1, '#fef3c7'); // 지평선 황금빛 모래안개
        ctx.fillStyle = desertSky;
        ctx.fillRect(0, 0, this.camera.width, this.camera.height);

        // 타오르는 거대 사막 태양
        const sunGrad = ctx.createRadialGradient(820, 110, 10, 820, 110, 85);
        sunGrad.addColorStop(0, '#ffffff');
        sunGrad.addColorStop(0.3, '#fef08a');
        sunGrad.addColorStop(0.7, '#f97316');
        sunGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(820, 110, 85, 0, Math.PI * 2);
        ctx.fill();

        // 1) 원경: 고대 사막 피라미드 & 사암 절벽 실루엣 (시차 스크롤)
        ctx.fillStyle = 'rgba(120, 53, 15, 0.4)';
        const pyrOffset = -(cx * 0.12) % 480;
        for (let x = pyrOffset - 480; x < this.camera.width + 480; x += 480) {
          ctx.beginPath();
          ctx.moveTo(x + 50, 480);
          ctx.lineTo(x + 190, 230);
          ctx.lineTo(x + 330, 480);
          ctx.fill();
        }

        // 2) 중경: 굽이치는 거대한 모래 언덕 (Sand Dunes)
        ctx.fillStyle = 'rgba(180, 83, 9, 0.65)';
        const duneOffset = -(cx * 0.25) % 400;
        ctx.beginPath();
        ctx.moveTo(0, 510);
        for (let x = -50; x <= this.camera.width + 50; x += 30) {
          const worldX = x - duneOffset;
          const dy = 440 + Math.sin(worldX * 0.015) * 35 + Math.cos(worldX * 0.008) * 20;
          ctx.lineTo(x, dy);
        }
        ctx.lineTo(this.camera.width, this.camera.height);
        ctx.lineTo(0, this.camera.height);
        ctx.fill();

        // 3) 근경: 앞쪽 황금 모래 능선과 바람결
        ctx.fillStyle = 'rgba(217, 119, 6, 0.75)';
        const nearDuneOffset = -(cx * 0.45) % 320;
        ctx.beginPath();
        ctx.moveTo(0, 530);
        for (let x = -40; x <= this.camera.width + 40; x += 25) {
          const worldX = x - nearDuneOffset;
          const dy = 475 + Math.sin(worldX * 0.02) * 25;
          ctx.lineTo(x, dy);
        }
        ctx.lineTo(this.camera.width, this.camera.height);
        ctx.lineTo(0, this.camera.height);
        ctx.fill();
      } else if (this.mainStageId === 5) {
        // [스테이지 5: 땅속의 시련 - 깊은 지하 동굴 & 곳곳에서 터지는 용암]
        const caveGrad = ctx.createLinearGradient(0, 0, 0, this.camera.height);
        caveGrad.addColorStop(0, '#0f0714');
        caveGrad.addColorStop(0.55, '#291214');
        caveGrad.addColorStop(0.85, '#7c2d12');
        caveGrad.addColorStop(1, '#ea580c');
        ctx.fillStyle = caveGrad;
        ctx.fillRect(0, 0, this.camera.width, this.camera.height);

        // 1) 동굴 천장 암벽 & 종유석 (시차 스크롤)
        ctx.fillStyle = '#1c1917';
        const ceilOffset = -(cx * 0.25) % 160;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let x = ceilOffset - 160; x <= this.camera.width + 160; x += 80) {
          ctx.lineTo(x + 20, 45);
          ctx.lineTo(x + 40, 110 + ((Math.abs(Math.floor(x)) % 3) * 18));
          ctx.lineTo(x + 60, 40);
          ctx.lineTo(x + 80, 20);
        }
        ctx.lineTo(this.camera.width, 0);
        ctx.closePath();
        ctx.fill();

        // 2) 배경 원경 암벽 기둥들
        ctx.fillStyle = 'rgba(28, 25, 23, 0.72)';
        const pillarOffset = -(cx * 0.18) % 340;
        for (let x = pillarOffset - 340; x < this.camera.width + 340; x += 340) {
          ctx.fillRect(x + 60, 0, 55, this.camera.height);
        }

        // 3) 배경 곳곳에서 터지는 용암 기둥 & 용암 불꽃 (Lava Eruptions)
        const now = Date.now() * 0.004;
        const lavaOffset = -(cx * 0.35) % 260;
        for (let x = lavaOffset - 260; x < this.camera.width + 260; x += 260) {
          const eruptPhase = Math.sin(now + x * 0.03);
          const eruptH = Math.max(20, 70 + eruptPhase * 95);
          const lx = x + 130;

          // 용암 분출 기둥
          const lGrad = ctx.createLinearGradient(lx, 560, lx, 560 - eruptH);
          lGrad.addColorStop(0, '#ef4444');
          lGrad.addColorStop(0.5, '#f97316');
          lGrad.addColorStop(1, '#fef08a');
          ctx.fillStyle = lGrad;
          ctx.shadowColor = '#f97316';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.moveTo(lx - 22, 560);
          ctx.quadraticCurveTo(lx - 8, 560 - eruptH * 0.7, lx, 560 - eruptH);
          ctx.quadraticCurveTo(lx + 8, 560 - eruptH * 0.7, lx + 22, 560);
          ctx.closePath();
          ctx.fill();

          // 터지는 용암 방울 스파크
          if (eruptPhase > 0.2) {
            ctx.fillStyle = '#fde047';
            for (let b = 0; b < 4; b++) {
              const bx = lx + Math.sin(now * 2 + b * 2) * 28;
              const by = 560 - eruptH - (b * 12) - Math.abs(Math.cos(now * 3 + b)) * 20;
              ctx.beginPath();
              ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.shadowBlur = 0;
        }

        // 바닥 용암 바다 빛무리
        ctx.fillStyle = 'rgba(234, 88, 12, 0.55)';
        ctx.fillRect(0, 540, this.camera.width, 85);
      } else if (this.mainStageId === 6) {
        // [스테이지 6: 미래도시 - SF 마천루 네온 스카이라인 & 궤도 폭격 하늘]
        const cityGrad = ctx.createLinearGradient(0, 0, 0, this.camera.height);
        cityGrad.addColorStop(0, '#040814');
        cityGrad.addColorStop(0.55, '#0f172a');
        cityGrad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = cityGrad;
        ctx.fillRect(0, 0, this.camera.width, this.camera.height);

        if (this.orbitalFlashTimer > 0) {
          ctx.fillStyle = `rgba(56, 189, 248, ${Math.min(0.45, this.orbitalFlashTimer / 45)})`;
          ctx.fillRect(0, 0, this.camera.width, this.camera.height);
        }

        const farOffset = -(cx * 0.18) % 360;
        const heights1 = [240, 320, 210, 360, 270, 300];
        let bIdx = 0;
        for (let x = farOffset - 360; x < this.camera.width + 360; x += 90) {
          const bh = heights1[bIdx % heights1.length];
          bIdx++;
          const by = 540 - bh;
          ctx.fillStyle = '#0b132b';
          ctx.fillRect(x, by, 76, bh);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, by, 76, bh);
          ctx.beginPath();
          ctx.moveTo(x + 38, by);
          ctx.lineTo(x + 38, by - 26);
          ctx.stroke();
          ctx.fillStyle = (bIdx % 2 === 0) ? 'rgba(56, 189, 248, 0.35)' : 'rgba(168, 85, 247, 0.35)';
          for (let wy = by + 16; wy < 510; wy += 24) {
            ctx.fillRect(x + 12, wy, 18, 6);
            ctx.fillRect(x + 44, wy, 18, 6);
          }
        }

        const nearOffset = -(cx * 0.32) % 420;
        const heights2 = [180, 260, 150, 230];
        let nbIdx = 0;
        for (let x = nearOffset - 420; x < this.camera.width + 420; x += 140) {
          const bh = heights2[nbIdx % heights2.length];
          nbIdx++;
          const by = 550 - bh;
          ctx.fillStyle = '#111827';
          ctx.fillRect(x, by, 108, bh);
          ctx.fillStyle = '#06b6d4';
          ctx.fillRect(x, by, 108, 4);
          ctx.fillStyle = 'rgba(34, 211, 238, 0.45)';
          for (let wy = by + 18; wy < 520; wy += 28) {
            ctx.fillRect(x + 14, wy, 28, 8);
            ctx.fillRect(x + 62, wy, 28, 8);
          }
        }
      } else {
        // [스테이지 1: 네이쳐 가든 - 푸른 하늘과 숲]
        const skyGrad = ctx.createLinearGradient(0, 0, 0, this.camera.height);
        skyGrad.addColorStop(0, '#38bdf8');
        skyGrad.addColorStop(0.7, '#bae6fd');
        skyGrad.addColorStop(1, '#86efac');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, this.camera.width, this.camera.height);

        // 먼 산과 언덕 (2단 시차 스크롤 패럴랙스)
        ctx.fillStyle = 'rgba(74, 222, 128, 0.35)';
        const mountainOffset = -(cx * 0.2) % 320;
        for (let x = mountainOffset - 320; x < this.camera.width + 320; x += 320) {
          ctx.beginPath();
          ctx.arc(x + 160, 480, 180, Math.PI, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(34, 197, 94, 0.35)';
        const hillOffset = -(cx * 0.35) % 240;
        for (let x = hillOffset - 240; x < this.camera.width + 240; x += 240) {
          ctx.beginPath();
          ctx.arc(x + 120, 520, 140, Math.PI, Math.PI * 2);
          ctx.fill();
        }

        // 뭉게구름
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        const cloudOffset = -(cx * 0.15) % 400;
        for (let x = cloudOffset - 400; x < this.camera.width + 400; x += 360) {
          ctx.beginPath();
          ctx.arc(x + 60, 110, 32, 0, Math.PI * 2);
          ctx.arc(x + 95, 95, 42, 0, Math.PI * 2);
          ctx.arc(x + 130, 110, 32, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.save();
    ctx.translate(-cx, -cy);

    // 2. 발판 및 지형 (네이쳐 가든 vs 첨벙첨벙 해수욕장 vs 블리자드 꽁꽁)
    this.platforms.forEach(p => {
      if (this.isColosseum) {
        // [콜로세움 석재 발판]
        ctx.fillStyle = (p.tier === 1) ? '#92400e' : '#64748b';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = (p.tier === 1) ? '#d97706' : '#cbd5e1';
        ctx.fillRect(p.x, p.y, p.w, 8);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      } else if (this.mainStageId === 6) {
        // [스테이지 6: 미래도시 발판 - 메탈릭 사이버 플랫폼 & 네온 라인]
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(p.x, p.y, p.w, 6);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      } else if (this.mainStageId === 5) {
        // [스테이지 5: 땅속의 시련 발판 - 지하 암석 & 마그마 맥]
        ctx.fillStyle = '#292524';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#57534e';
        ctx.fillRect(p.x, p.y, p.w, 9);
        ctx.fillStyle = '#ea580c'; // 용암 맥 반짝임
        for (let mx = p.x + 12; mx < p.x + p.w - 16; mx += 44) {
          ctx.fillRect(mx, p.y + 12, 16, 3);
        }
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      } else if (this.isUnderground) {
        ctx.fillStyle = (this.mainStageId === 2) ? '#0f766e' : '#334155';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = (this.mainStageId === 2) ? '#14b8a6' : '#475569';
        ctx.fillRect(p.x, p.y, p.w, 6);
      } else if (this.mainStageId === 3) {
        // [스테이지 3: 블리자드 꽁꽁 발판 스타일]
        // 요구사항: 발판은 하얀색이고, 눈이내린다.
        if (p.tier === 1 || p.type === 'snow') {
          // 1층 메인 지면: 순백의 두터운 만년설 바닥
          ctx.fillStyle = '#1e293b'; // 설원 아래 깊은 동토 암석층
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = '#e2e8f0'; // 다져진 눈층
          ctx.fillRect(p.x, p.y, p.w, 20);
          ctx.fillStyle = '#ffffff'; // 최상단 순백의 부드러운 눈
          ctx.fillRect(p.x, p.y, p.w, 12);
          // 영롱한 푸른 빙판 하이라이트
          ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';
          ctx.fillRect(p.x, p.y + 12, p.w, 3);
        } else {
          // 공중 발판 (Tier 2, 3, 4): 투명한 빙결 크리스탈 발판 + 하얀 눈 덮임 + 고드름
          ctx.fillStyle = 'rgba(14, 165, 233, 0.75)';
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = '#ffffff'; // 발판 위 순백의 눈
          ctx.fillRect(p.x, p.y, p.w, 8);
          ctx.fillStyle = '#bae6fd'; // 얼음 광택
          ctx.fillRect(p.x, p.y + 8, p.w, 4);

          // 발판 아래 매달린 고드름들
          ctx.fillStyle = '#e0f2fe';
          const icicleStep = 32;
          for (let ix = p.x + 8; ix < p.x + p.w - 8; ix += icicleStep) {
            ctx.beginPath();
            ctx.moveTo(ix, p.y + p.h);
            ctx.lineTo(ix + 6, p.y + p.h + 12);
            ctx.lineTo(ix + 12, p.y + p.h);
            ctx.closePath();
            ctx.fill();
          }
        }

        // 발판 층수 표시
        if (p.tier && p.tier > 1) {
          ctx.fillStyle = '#0284c7';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${p.tier}단`, p.x + p.w / 2, p.y + 16);
        }
      } else if (this.mainStageId === 4) {
        // [스테이지 4: 사막의 길 발판 스타일]
        // 요구사항: 발판은 모래색
        if (p.tier === 1 || p.type === 'sand') {
          // 1층 메인 지면: 깊은 붉은 사암층 + 황금빛 모래 언덕 표면
          ctx.fillStyle = '#78350f'; // 깊은 붉은 사암층
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = '#b45309'; // 다져진 사암층
          ctx.fillRect(p.x, p.y, p.w, 24);
          ctx.fillStyle = '#d97706'; // 풍부한 모래색
          ctx.fillRect(p.x, p.y, p.w, 14);
          ctx.fillStyle = '#f59e0b'; // 최상단 고운 황금빛 모래
          ctx.fillRect(p.x, p.y, p.w, 6);
          // 바람결에 일렁이는 모래 리플 물결선
          ctx.fillStyle = '#fde68a';
          for (let rx = p.x; rx < p.x + p.w; rx += 28) {
            ctx.fillRect(rx, p.y + 2, 14, 2);
          }
        } else {
          // 공중 발판 (Tier 2, 3, 4): 고대 사암 블록 발판 + 상단 모래 덮임
          ctx.fillStyle = '#b45309'; // 고대 사암
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = '#d97706';
          ctx.fillRect(p.x, p.y, p.w, 8);
          ctx.fillStyle = '#f59e0b'; // 발판 위 모래
          ctx.fillRect(p.x, p.y, p.w, 4);
          ctx.fillStyle = '#fde68a';
          ctx.fillRect(p.x, p.y, p.w, 2);
          // 발판 아래로 흘러내리는 모래 알갱이
          ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
          for (let sx = p.x + 8; sx < p.x + p.w - 8; sx += 32) {
            ctx.fillRect(sx, p.y + p.h, 2, 6);
          }
        }
      } else if (this.mainStageId === 2) {
        // [해수욕장 발판 스타일]
        if (p.tier === 1 || p.type === 'sand') {
          // 백사장 황금빛 모래
          ctx.fillStyle = '#d97706'; // 깊은 모래
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = '#fde047'; // 부드러운 상단 백사장
          ctx.fillRect(p.x, p.y, p.w, 12);
          ctx.fillStyle = '#ffffff'; // 하얀 파도 거품선
          ctx.fillRect(p.x, p.y, p.w, 3);
        } else {
          // 공중 발판: 목재 해변 선착장 데크 (Beach Boardwalk Pier)
          ctx.fillStyle = '#78350f';
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = (p.tier === 4) ? '#38bdf8' : (p.tier === 3 ? '#2dd4bf' : '#fbbf24');
          ctx.fillRect(p.x, p.y, p.w, 8);
          // 선착장 말뚝 표시
          ctx.fillStyle = '#451a03';
          ctx.fillRect(p.x + 8, p.y + p.h, 12, 18);
          ctx.fillRect(p.x + p.w - 20, p.y + p.h, 12, 18);
        }

        // 발판 층수 표시
        if (p.tier && p.tier > 1) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${p.tier}단`, p.x + p.w / 2, p.y + 16);
        }
      } else {
        // [네이쳐 가든 발판 스타일]
        ctx.fillStyle = '#5c3a21'; // 흙
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = (p.tier === 4) ? '#38bdf8' : (p.tier === 3 ? '#a3e635' : '#4ade80');
        ctx.fillRect(p.x, p.y, p.w, 10);

        if (p.tier && p.tier > 1) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${p.tier}단`, p.x + p.w / 2, p.y + 16);
        }
      }
    });

    // 2-1. 막힌 길 (Solid Wall - 30 데미지를 받으면 부서짐)
    this.solidWalls.forEach(w => {
      if (w.isBroken) return;

      ctx.fillStyle = w.color || '#475569';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.strokeRect(w.x, w.y, w.w, w.h);

      // 벽돌 무늬
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      for (let by = w.y + 20; by < w.y + w.h; by += 24) {
        ctx.beginPath();
        ctx.moveTo(w.x, by);
        ctx.lineTo(w.x + w.w, by);
        ctx.stroke();
      }

      // 타격을 입었을 때 균열 효과 표시 (요구사항: 막힌 벽도 30의 공격을 받으면 부서진다)
      if (w.hp < (w.maxHp || 30)) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w.x + 8, w.y + 20);
        ctx.lineTo(w.x + w.w / 2, w.y + w.h / 2);
        ctx.lineTo(w.x + w.w - 10, w.y + w.h - 15);
        if (w.hp <= 15) {
          ctx.moveTo(w.x + w.w - 8, w.y + 25);
          ctx.lineTo(w.x + 12, w.y + w.h - 20);
        }
        ctx.stroke();
      }

      // 내구도 바 (30 HP)
      const hpRatio = Math.max(0, w.hp / (w.maxHp || 30));
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(w.x + 4, w.y - 12, w.w - 8, 5);
      ctx.fillStyle = hpRatio > 0.5 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(w.x + 4, w.y - 12, (w.w - 8) * hpRatio, 5);

      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 11px "Jua", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`막힘 (${w.hp}/30)`, w.x + w.w / 2, w.y + 16);
    });

    // 2-2. 칼질을 통해 다시 뚫어지는 길 (Destructible Wall)
    this.destructibleWalls.forEach(dw => {
      if (dw.isBroken) return;
      ctx.fillStyle = '#a16207';
      ctx.fillRect(dw.x, dw.y, dw.w, dw.h);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(dw.x, dw.y, dw.w, dw.h);

      // 균열 무늬 (칼질로 부술 수 있는 균열 바위)
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dw.x + 8, dw.y + 15);
      ctx.lineTo(dw.x + dw.w - 10, dw.y + 40);
      ctx.lineTo(dw.x + 12, dw.y + 70);
      ctx.lineTo(dw.x + dw.w - 8, dw.y + 90);
      ctx.stroke();

      // 칼질 아이콘 안내
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚔️', dw.x + dw.w / 2, dw.y + dw.h / 2 + 6);

      // 내구도 바
      const hpRatio = dw.hp / dw.maxHp;
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(dw.x + 4, dw.y - 8, dw.w - 8, 4);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(dw.x + 4, dw.y - 8, (dw.w - 8) * hpRatio, 4);
    });

    // 2-3. 에너지 회복 아이템 (각 스테이지 3개 배치, 공격 시 +10 회복)
    this.energyItems.forEach(item => {
      if (item.isCollected) return;

      const bobY = Math.sin((item.animTime || 0) * 3) * 4;
      const drawX = item.x + item.w / 2;
      const drawY = item.y + item.h / 2 + bobY;

      ctx.save();
      // 영롱한 치유 오라 발광
      const glowGrad = ctx.createRadialGradient(drawX, drawY, 6, drawX, drawY, 26);
      glowGrad.addColorStop(0, 'rgba(74, 222, 128, 0.6)');
      glowGrad.addColorStop(0.6, 'rgba(34, 197, 94, 0.25)');
      glowGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(drawX, drawY, 26, 0, Math.PI * 2);
      ctx.fill();

      // 맥심 토마토 🍅 형태 렌더링
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(drawX, drawY + 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 꼭지 잎
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(drawX - 4, drawY - 9, 5, 2.5, -0.4, 0, Math.PI * 2);
      ctx.ellipse(drawX + 4, drawY - 9, 5, 2.5, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // M 마크 (맥심 토마토 심볼)
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('M', drawX, drawY + 3);

      // 안내 라벨 태그 (+10 HP)
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 11px "Jua", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+10 HP', drawX, item.y - 12 + bobY);

      ctx.restore();
    });

    // 3. 폭탄 블록 (지상 전용)
    this.bombBlocks.forEach(b => {
      if (b.isExploded) {
        // 지하로 내려가는 구멍과 사다리
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(b.x, b.y, b.w, b.h + 80);
        // 사다리
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.strokeRect(b.x + 16, b.y, b.w - 32, b.h + 80);
        for (let ly = b.y + 8; ly < b.y + b.h + 80; ly += 14) {
          ctx.beginPath();
          ctx.moveTo(b.x + 16, ly);
          ctx.lineTo(b.x + b.w - 16, ly);
          ctx.stroke();
        }
        // 안내 텍스트
        ctx.fillStyle = '#ffe600';
        ctx.font = 'bold 12px "Jua", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('▼ 지하 입구', b.x + b.w / 2, b.y - 10);
      } else {
        // 폭탄 블록 외형
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeRect(b.x, b.y, b.w, b.h);

        ctx.font = '22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💣', b.x + b.w / 2, b.y + 24);
      }
    });

    // 4. 웨이들 디 감옥
    if (this.cage && !this.cage.isOpened) {
      const c = this.cage;
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeRect(c.x, c.y, c.w, c.h);

      // 철창 창살
      ctx.strokeStyle = '#94a3b8';
      for (let gx = c.x + 14; gx < c.x + c.w; gx += 14) {
        ctx.beginPath();
        ctx.moveTo(gx, c.y);
        ctx.lineTo(gx, c.y + c.h);
        ctx.stroke();
      }

      // 안에 갇힌 웨이들 디 얼굴
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(c.x + c.w / 2, c.y + c.h / 2 + 5, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffe600';
      ctx.font = 'bold 12px "Jua", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`구출 (${c.waddleCount}마리)`, c.x + c.w / 2, c.y - 8);
    }

    // 5. 골 지점 문
    if (this.goalDoor) {
      const gd = this.goalDoor;
      ctx.fillStyle = gd.isLocked ? '#475569' : '#facc15';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(gd.x, gd.y, gd.w, gd.h, [30, 30, 0, 0]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(gd.isLocked ? '🔒' : '⭐', gd.x + gd.w / 2, gd.y + 50);
    }

    // 5-1. 스크래치 보스 덩굴 렌더링 (요구사항 1.4: 씨앗이 떨어진 자리에 덩굴 생성, 에너지 3)
    this.scratchVines.forEach(v => {
      if (v.isBroken) return;
      ctx.save();
      const sway = Math.sin(v.animTime * 3) * 3;

      // 굵은 가시 덩굴 줄기
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(v.x + v.w / 2, v.y + v.h);
      ctx.quadraticCurveTo(v.x + v.w / 2 + sway, v.y + v.h / 2, v.x + v.w / 2 - sway, v.y + 10);
      ctx.stroke();

      // 붉은 가시들
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(v.x + 8, v.y + 20, 5, 0, Math.PI * 2);
      ctx.arc(v.x + v.w - 8, v.y + 35, 5, 0, Math.PI * 2);
      ctx.arc(v.x + v.w / 2, v.y + 8, 6, 0, Math.PI * 2);
      ctx.fill();

      // 덩굴 체력 바 (3 HP)
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(v.x, v.y - 10, v.w, 4);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(v.x, v.y - 10, v.w * (v.hp / v.maxHp), 4);
      ctx.restore();
    });

    // 6. 적들 및 얼어붙은 적
    this.enemies.forEach(e => {
      if (e.isDead) return;

      ctx.save();
      const jumpStretch = (!e.isGrounded && !e.isFlying) ? 1.15 : 1.0;
      const jumpWidth = (!e.isGrounded && !e.isFlying) ? 0.9 : 1.0;

      ctx.translate(e.x + e.width / 2, e.y + e.height / 2);
      ctx.scale(e.facing * jumpWidth, jumpStretch);

      if (e.type === 'laser_mob') {
        // [1. 레이져 몹] 사이버 크랩 형태
        ctx.fillStyle = '#0891b2';
        ctx.beginPath();
        ctx.roundRect(-e.width / 2, -e.height / 2 + 4, e.width, e.height - 4, 12);
        ctx.fill();
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 중앙 레이저 코어 렌즈
        ctx.fillStyle = (e.laserAimingTimer > 0) ? '#ef4444' : '#67e8f9';
        ctx.beginPath();
        ctx.arc(6, -2, 7, 0, Math.PI * 2);
        ctx.fill();

        // 레이저 조준선 렌더링
        if (e.laserAimingTimer > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(10, -2);
          ctx.lineTo(240, -2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (e.type === 'squid_mob') {
        // [2. 촉수 오징어] 유선형 분홍 오징어
        ctx.fillStyle = '#db2777';
        ctx.beginPath();
        ctx.ellipse(0, -4, e.width / 2 - 2, e.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // 하단 다리 촉수들
        ctx.fillStyle = '#f472b6';
        const tentacleWiggle = Math.sin(e.animTime * 4) * 4;
        ctx.beginPath();
        ctx.arc(-8, 12 + tentacleWiggle, 4, 0, Math.PI * 2);
        ctx.arc(0, 14 - tentacleWiggle, 4, 0, Math.PI * 2);
        ctx.arc(8, 12 + tentacleWiggle, 4, 0, Math.PI * 2);
        ctx.fill();

        // 전방 촉수 채찍 공격 애니메이션 (요구사항 2.1: 커비 앞에서 촉수로 공격)
        if (e.isTentacleAttacking) {
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.quadraticCurveTo(28, -12, 44, 4);
          ctx.stroke();
          ctx.fillStyle = '#e11d48';
          ctx.beginPath();
          ctx.arc(44, 4, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (e.type === 'fish_mob') {
        // [3. 물고기 몹] 날렵한 오렌지 물고기
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.ellipse(2, 0, e.width / 2 - 1, e.height / 2 - 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // 등지느러미
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(-4, -12);
        ctx.lineTo(4, -18);
        ctx.lineTo(10, -12);
        ctx.closePath();
        ctx.fill();

        // 꼬리지느러미 및 후려치기 회전 모션 (요구사항 3.2: 꼬리로 커비를 후려쳐서 공격)
        ctx.save();
        const tailAngle = e.isTailSwiping ? Math.sin(e.animTime * 12) * 1.5 : Math.sin(e.animTime * 3) * 0.4;
        ctx.translate(-12, 0);
        ctx.rotate(tailAngle);
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-14, -10);
        ctx.lineTo(-8, 0);
        ctx.lineTo(-14, 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (e.isTailSwiping) {
          ctx.strokeStyle = 'rgba(255, 230, 0, 0.7)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 24, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (e.type === 'penguin') {
        // [스테이지 3 몹 1: 귀여운 펭귄 - 스케치 penguin.png 기반]
        const w = e.width;
        const h = e.height;

        // 1. 남색/코발트블루 통통한 타원 몸체
        ctx.fillStyle = '#1e3a8a';
        ctx.beginPath();
        ctx.ellipse(0, 2, w * 0.44, h * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 2. 머리 덮개 / 두건 (스케치: 이마 중앙이 V자/M자로 내려오는 두건 라인)
        ctx.fillStyle = '#172554';
        ctx.beginPath();
        ctx.arc(0, -h * 0.12, w * 0.42, Math.PI, 0, false);
        ctx.quadraticCurveTo(w * 0.22, -h * 0.02, 0, -h * 0.15); // 눈 사이 V자 피크
        ctx.quadraticCurveTo(-w * 0.22, -h * 0.02, -w * 0.42, -h * 0.12);
        ctx.closePath();
        ctx.fill();

        // 두건 상단 작은 털방울 포인트
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.arc(0, -h * 0.44, 4, 0, Math.PI * 2);
        ctx.fill();

        // 3. 폭신폭신 하얀 가슴/배
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(4, 6, w * 0.28, h * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();

        // 4. 발 (스케치: 아기자기한 3가닥 발가락 형태)
        ctx.fillStyle = '#f97316';
        [-8, 6].forEach(fx => {
          ctx.beginPath();
          ctx.ellipse(fx - 3.5, h * 0.46, 3.5, 2.5, 0, 0, Math.PI * 2);
          ctx.ellipse(fx, h * 0.47, 4, 2.5, 0, 0, Math.PI * 2);
          ctx.ellipse(fx + 3.5, h * 0.46, 3.5, 2.5, 0, 0, Math.PI * 2);
          ctx.fill();
        });

        // 5. 측면 날개 (스케치: 세로로 단정히 접힌 긴 날개/플리퍼)
        ctx.save();
        const wingWiggle = Math.sin(e.animTime * 5) * 0.25;
        ctx.translate(-w * 0.18, 0);
        ctx.rotate(wingWiggle);
        ctx.fillStyle = '#1e40af';
        ctx.strokeStyle = '#172554';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 8, 4.5, 11, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 6. 스케치 눈매 & 핑크 볼터치
        // 볼터치
        ctx.fillStyle = 'rgba(244, 114, 182, 0.65)';
        ctx.beginPath();
        ctx.ellipse(w * 0.26, 0, 4, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // 똘망똘망한 눈
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(w * 0.16, -h * 0.10, 5.5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(w * 0.18, -h * 0.10, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // 반짝이 하이라이트
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(w * 0.16, -h * 0.13, 1.6, 0, Math.PI * 2);
        ctx.arc(w * 0.21, -h * 0.08, 0.9, 0, Math.PI * 2);
        ctx.fill();

        // 7. 부리 (스케치: 눈 사이에서 아래 가슴 쪽으로 길게 뻗은 쐐기형 부리!)
        const peckExt = e.isPecking ? 16 : 0;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(w * 0.10, -h * 0.12);
        ctx.lineTo(w * 0.38 + peckExt, -h * 0.02);
        ctx.lineTo(w * 0.08, h * 0.10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // 부리 중앙 홈 라인
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(w * 0.09, -h * 0.02);
        ctx.lineTo(w * 0.35 + peckExt, -h * 0.02);
        ctx.stroke();

        if (e.isPecking) {
          // 부리 콕 찌르기 스파크 이펙트
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(w * 0.40 + peckExt, -h * 0.02);
          ctx.lineTo(w * 0.55 + peckExt, -h * 0.02);
          ctx.stroke();
        }
      } else if (e.type === 'orca') {
        // [스테이지 3 몹 2: 귀여운 범고래 - 스케치 orca.png 기반]
        const w = e.width;
        const h = e.height;

        // 1. 유선형 돌고래 점프 아치형 몸체 (스케치 C자 굴곡 바디)
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(-w * 0.45, 0);
        ctx.quadraticCurveTo(-w * 0.15, -h * 0.52, w * 0.25, -h * 0.28);
        ctx.quadraticCurveTo(w * 0.50, -h * 0.05, w * 0.42, h * 0.25);
        ctx.quadraticCurveTo(w * 0.15, h * 0.46, -w * 0.20, h * 0.35);
        ctx.quadraticCurveTo(-w * 0.40, h * 0.22, -w * 0.45, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // 2. 하얀 턱과 배 (스케치 아래턱 곡선)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(w * 0.15, 0);
        ctx.quadraticCurveTo(w * 0.38, 0, w * 0.38, h * 0.22);
        ctx.quadraticCurveTo(w * 0.12, h * 0.42, -w * 0.18, h * 0.32);
        ctx.quadraticCurveTo(w * 0.05, h * 0.20, w * 0.15, 0);
        ctx.closePath();
        ctx.fill();

        // 3. 등지느러미 (스케치 중앙의 높은 곡선 등지느러미)
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-w * 0.12, -h * 0.36);
        ctx.quadraticCurveTo(-w * 0.04, -h * 0.72, w * 0.08, -h * 0.30);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 4. 가슴지느러미 (스케치 측면 지느러미)
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(w * 0.02, h * 0.02);
        ctx.lineTo(-w * 0.18, h * 0.12);
        ctx.lineTo(w * 0.02, h * 0.20);
        ctx.closePath();
        ctx.fill();

        // 5. 꼬리지느러미 (스케치 초승달 플루크 꼬리)
        const tailHop = Math.sin(e.animTime * 8) * 4;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(-w * 0.42, 0);
        ctx.lineTo(-w * 0.60, -h * 0.36 + tailHop);
        ctx.lineTo(-w * 0.52, tailHop);
        ctx.lineTo(-w * 0.60, h * 0.36 + tailHop);
        ctx.closePath();
        ctx.fill();

        // 6. 눈가 하얀 패치 & 스케치 특유의 커다란 원형 눈
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(w * 0.18, -h * 0.12, 7.5, 5, 0.25, 0, Math.PI * 2);
        ctx.fill();

        // 스케치 동공 (큰 원 안에 세로 반달/슬릿 동공)
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(w * 0.18, -h * 0.12, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(w * 0.17, -h * 0.12, 2.2, -Math.PI / 2, Math.PI / 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(w * 0.16, -h * 0.14, 1.2, 0, Math.PI * 2);
        ctx.fill();

        // 7. 지그재그 톱니 이빨 (스케치 입의 톱니바퀴 이빨 라인!)
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        const biteJaw = e.isBiting ? 5 : 0;
        ctx.beginPath();
        for (let ti = 0; ti < 4; ti++) {
          const tx = w * 0.14 + ti * 6;
          const ty = h * 0.08 + biteJaw;
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + 3, ty + 6);
          ctx.lineTo(tx + 6, ty);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (e.isBiting) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(w * 0.32, h * 0.12, 14, -0.6, 0.6);
          ctx.stroke();
        }
      } else if (e.type === 'ice_bat') {
        // [스테이지 3 몹 3: 귀여운 얼음 박쥐 - 스케치 ice_bat.jpg 기반]
        const w = e.width;
        const h = e.height;

        // 1. 거대한 얼음 날개 (스케치의 세로 뼈대 줄무늬와 톱니 굴곡)
        const batFlap = Math.sin(e.animTime * 7) * 9;
        ctx.save();
        const wingGrad = ctx.createLinearGradient(0, -15, 0, 25);
        wingGrad.addColorStop(0, '#bae6fd');
        wingGrad.addColorStop(0.5, '#38bdf8');
        wingGrad.addColorStop(1, '#0284c7');

        // 좌측 날개
        ctx.fillStyle = wingGrad;
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-w * 0.15, -h * 0.05);
        ctx.lineTo(-w * 0.75, -h * 0.45 + batFlap);
        ctx.quadraticCurveTo(-w * 0.60, -h * 0.05 + batFlap, -w * 0.50, h * 0.20 + batFlap);
        ctx.quadraticCurveTo(-w * 0.35, -h * 0.05 + batFlap, -w * 0.25, h * 0.25 + batFlap);
        ctx.lineTo(-w * 0.15, h * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 좌측 날개 뼈대 세로선 (스케치 갈빗대)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-w * 0.15, -h * 0.05); ctx.lineTo(-w * 0.50, h * 0.18 + batFlap);
        ctx.moveTo(-w * 0.15, -h * 0.05); ctx.lineTo(-w * 0.28, h * 0.22 + batFlap);
        ctx.stroke();

        // 우측 날개
        ctx.beginPath();
        ctx.moveTo(w * 0.15, -h * 0.05);
        ctx.lineTo(w * 0.75, -h * 0.45 + batFlap);
        ctx.quadraticCurveTo(w * 0.60, -h * 0.05 + batFlap, w * 0.50, h * 0.20 + batFlap);
        ctx.quadraticCurveTo(w * 0.35, -h * 0.05 + batFlap, w * 0.25, h * 0.25 + batFlap);
        ctx.lineTo(w * 0.15, h * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 우측 날개 뼈대 세로선
        ctx.beginPath();
        ctx.moveTo(w * 0.15, -h * 0.05); ctx.lineTo(w * 0.50, h * 0.18 + batFlap);
        ctx.moveTo(w * 0.15, -h * 0.05); ctx.lineTo(w * 0.28, h * 0.22 + batFlap);
        ctx.stroke();
        ctx.restore();

        // 2. 동글동글 귀여운 얼음 털 몸통
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.ellipse(0, h * 0.08, w * 0.30, h * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 3. 쫑긋 솟은 뾰족 귀 (스케치 머리 위 삼각형 귀)
        ctx.fillStyle = '#0369a1';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        // 좌측 귀
        ctx.beginPath();
        ctx.moveTo(-w * 0.22, -h * 0.20);
        ctx.lineTo(-w * 0.18, -h * 0.55);
        ctx.lineTo(-w * 0.04, -h * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 우측 귀
        ctx.beginPath();
        ctx.moveTo(w * 0.04, -h * 0.22);
        ctx.lineTo(w * 0.18, -h * 0.55);
        ctx.lineTo(w * 0.22, -h * 0.20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 4. 귀여운 발/클로 (스케치 하단의 갈고리 발)
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        [-w * 0.10, w * 0.10].forEach(fx => {
          ctx.beginPath();
          ctx.moveTo(fx - 4, h * 0.44);
          ctx.lineTo(fx - 2, h * 0.54);
          ctx.lineTo(fx, h * 0.44);
          ctx.lineTo(fx + 2, h * 0.54);
          ctx.lineTo(fx + 4, h * 0.44);
          ctx.stroke();
        });

        // 5. 귀여운 동그란 눈과 핑크 볼터치
        ctx.fillStyle = 'rgba(244, 114, 182, 0.7)';
        ctx.beginPath();
        ctx.ellipse(-w * 0.18, h * 0.06, 3, 2, 0, 0, Math.PI * 2);
        ctx.ellipse(w * 0.18, h * 0.06, 3, 2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-w * 0.10, -h * 0.04, 4.5, 0, Math.PI * 2);
        ctx.arc(w * 0.10, -h * 0.04, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-w * 0.09, -h * 0.04, 2.6, 0, Math.PI * 2);
        ctx.arc(w * 0.11, -h * 0.04, 2.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-w * 0.11, -h * 0.06, 1.2, 0, Math.PI * 2);
        ctx.arc(w * 0.09, -h * 0.06, 1.2, 0, Math.PI * 2);
        ctx.fill();

        // 6. 거대한 2개의 뱀파이어 흡혈 송곳니 (스케치 하이라이트!)
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1;
        // 좌측 송곳니
        ctx.beginPath();
        ctx.moveTo(-w * 0.12, h * 0.12);
        ctx.lineTo(-w * 0.07, h * 0.38);
        ctx.lineTo(-w * 0.02, h * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 우측 송곳니
        ctx.beginPath();
        ctx.moveTo(w * 0.02, h * 0.12);
        ctx.lineTo(w * 0.07, h * 0.38);
        ctx.lineTo(w * 0.12, h * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (e.type === 'chomp_fish') {
        // [스테이지 3 몹 4: 귀엽고 앙칼진 덥석덥석물고기 - 스케치 chomp_fish.jpg 기반]
        const w = e.width;
        const h = e.height;

        // 1. 스케치 꼬리지느러미 (세로 줄무늬가 그어진 커다란 삼각형 수직 꼬리)
        const tailWag = Math.sin(e.animTime * 9) * 5;
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#0369a1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-w * 0.30, 0);
        ctx.lineTo(-w * 0.58, -h * 0.48 + tailWag);
        ctx.lineTo(-w * 0.54, tailWag);
        ctx.lineTo(-w * 0.58, h * 0.48 + tailWag);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 꼬리지느러미 안쪽 세로 빗살 줄무늬 (스케치 디테일)
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        [-w * 0.50, -w * 0.44, -w * 0.38].forEach(sx => {
          ctx.beginPath();
          ctx.moveTo(sx, -h * 0.32 + tailWag * 0.5);
          ctx.lineTo(sx, h * 0.32 + tailWag * 0.5);
          ctx.stroke();
        });

        // 2. 거대하고 통통한 둥근 머리몸통
        ctx.fillStyle = '#0369a1';
        ctx.beginPath();
        ctx.ellipse(w * 0.02, 0, w * 0.42, h * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // 3. 입 & 날카로운 지그재그 이빨 (스케치: 앞으로 굽어진 갈고리 윗입술 + 거대한 턱)
        const jawCycle = Math.abs(Math.sin(e.animTime * 6));
        const jawOpening = jawCycle * 8; // 덥석! 덥석! 씹는 모션

        // 윗입술 (스케치의 둥글게 굽어내려오는 맹금류/독수리형 갈고리 코/입)
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.moveTo(w * 0.20, -h * 0.30);
        ctx.quadraticCurveTo(w * 0.48, -h * 0.28, w * 0.48, 0);
        ctx.quadraticCurveTo(w * 0.38, -h * 0.06 - jawOpening * 0.5, w * 0.18, -h * 0.08);
        ctx.closePath();
        ctx.fill();

        // 입 안쪽 어두운 구강
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(w * 0.20, -h * 0.10);
        ctx.lineTo(w * 0.46, -jawOpening * 0.3);
        ctx.lineTo(w * 0.42, h * 0.15 + jawOpening);
        ctx.lineTo(w * 0.18, h * 0.20);
        ctx.closePath();
        ctx.fill();

        // 지그재그 맞물리는 삼각형 이빨들 (스케치의 톱니바퀴 치아)
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        // 상악 이빨 3개
        for (let ti = 0; ti < 3; ti++) {
          const tx = w * 0.24 + ti * 7;
          ctx.beginPath();
          ctx.moveTo(tx, -h * 0.08 - jawOpening * 0.3);
          ctx.lineTo(tx + 3.5, 2 - jawOpening * 0.3);
          ctx.lineTo(tx + 7, -h * 0.08 - jawOpening * 0.3);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // 하악 이빨 3개
        for (let bi = 0; bi < 3; bi++) {
          const bx = w * 0.22 + bi * 7;
          ctx.beginPath();
          ctx.moveTo(bx, h * 0.16 + jawOpening);
          ctx.lineTo(bx + 3.5, 4 + jawOpening * 0.4);
          ctx.lineTo(bx + 7, h * 0.16 + jawOpening);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // 4. 스케치 최고의 특징: 화난 두꺼운 눈썹 & 부릅뜬 눈 (Angry Eyebrow & Eyes)
        // 두껍고 짙은 검은색 대각선 눈썹
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(w * 0.08, -h * 0.26);
        ctx.lineTo(w * 0.32, -h * 0.10);
        ctx.lineTo(w * 0.30, -h * 0.04);
        ctx.lineTo(w * 0.06, -h * 0.18);
        ctx.closePath();
        ctx.fill();

        // 눈썹 아래 부릅뜬 동그란 눈
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(w * 0.20, -h * 0.10, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // 검은 동공 & 노란 홍채 테두리
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(w * 0.22, -h * 0.10, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(w * 0.23, -h * 0.10, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(w * 0.21, -h * 0.13, 1.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'snake') {
        // [스테이지 4 몹 1: 스네이크 - 스케치 4번 그림 기반]
        // 굽이치는 뱀 몸통, 둥근 머리, 왕방울 눈, 낼름거리는 빨간 혀
        const w = e.width;
        const h = e.height;

        // 1. 굽이치는 뱀 몸통 (물결 웨이브 애니메이션)
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 2.5;

        const wave = Math.sin(e.animTime * 4) * 4;
        ctx.beginPath();
        ctx.moveTo(w * 0.1, -h * 0.1);
        ctx.quadraticCurveTo(-w * 0.05, h * 0.2 + wave, -w * 0.25, h * 0.35);
        ctx.quadraticCurveTo(-w * 0.45, h * 0.45 - wave, -w * 0.52, h * 0.3);
        ctx.quadraticCurveTo(-w * 0.4, h * 0.2, -w * 0.2, h * 0.18 + wave);
        ctx.quadraticCurveTo(0, -h * 0.05, w * 0.1, -h * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 노란 복부 줄무늬
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-w * 0.02, h * 0.22 + wave);
        ctx.quadraticCurveTo(-w * 0.2, h * 0.38, -w * 0.45, h * 0.42);
        ctx.quadraticCurveTo(-w * 0.22, h * 0.32, -w * 0.02, h * 0.22 + wave);
        ctx.fill();

        // 2. 동글동글 귀여운 머리 (스케치: 큰 타원형 머리)
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.ellipse(w * 0.18, -h * 0.12, 14, 12, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 3. 낼름거리는 빨간 갈라진 혀 (스케치 디테일: 입에서 삐져나온 Y자 혀)
        const tongueFlick = Math.sin(e.animTime * 6) * 5;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.30, -h * 0.08);
        ctx.lineTo(w * 0.42 + tongueFlick, -h * 0.06);
        // 갈라진 혓바닥 끝
        ctx.lineTo(w * 0.48 + tongueFlick, -h * 0.12);
        ctx.moveTo(w * 0.42 + tongueFlick, -h * 0.06);
        ctx.lineTo(w * 0.48 + tongueFlick, -h * 0.02);
        ctx.stroke();

        // 4. 귀여운 왕눈이 눈 (스케치: 머리 한가운데 큼직한 D자/타원 눈)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(w * 0.18, -h * 0.15, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(w * 0.20, -h * 0.15, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(w * 0.19, -h * 0.17, 1.2, 0, Math.PI * 2);
        ctx.fill();

      } else if (e.type === 'small_scorpion') {
        // [스테이지 4 몹 2: 작은 전갈 - 스케치 3번 그림 기반]
        // 둥근 분절 몸체, 앞발 집게, 다수 관절 다리, 높게 치켜든 독침 꼬리
        const w = e.width;
        const h = e.height;

        // 1. 다리들 (양쪽으로 오밀조밀 움직이는 6개 다리)
        ctx.strokeStyle = '#9a3412';
        ctx.lineWidth = 1.8;
        [-0.15, 0, 0.15].forEach((lx, idx) => {
          const legWiggle = Math.sin(e.animTime * 5 + idx * 1.5) * 4;
          ctx.beginPath();
          ctx.moveTo(w * lx, h * 0.15);
          ctx.lineTo(w * lx - 8, h * 0.38 + legWiggle);
          ctx.lineTo(w * lx - 14, h * 0.48);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(w * lx, h * 0.15);
          ctx.lineTo(w * lx + 8, h * 0.38 - legWiggle);
          ctx.lineTo(w * lx + 14, h * 0.48);
          ctx.stroke();
        });

        // 2. 등딱지 분절 마디 (스케치: 동글동글 타원형이 겹친 마디)
        ctx.fillStyle = '#ea580c';
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 2;
        [-6, 0, 6].forEach((oy, sidx) => {
          ctx.beginPath();
          ctx.ellipse(0, oy, 13 - Math.abs(oy) * 0.3, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // 3. 앞발 집게 (스케치: 앞쪽으로 뻗은 둥근 집게발)
        const snap = Math.sin(e.animTime * 4) * 3;
        ctx.fillStyle = '#c2410c';
        // 집게 1
        ctx.beginPath();
        ctx.arc(w * 0.32, h * 0.08 + snap, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 집게 2
        ctx.beginPath();
        ctx.arc(w * 0.32, -h * 0.08 - snap, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 4. 전갈 꼬리 (스케치: 둥근 마디 4개가 위로 솟아오르고 끝에 독침)
        ctx.fillStyle = '#ea580c';
        const tailSegments = [
          { x: -w * 0.22, y: -h * 0.05, r: 5.5 },
          { x: -w * 0.28, y: -h * 0.22, r: 5 },
          { x: -w * 0.25, y: -h * 0.40, r: 4.5 },
          { x: -w * 0.12, y: -h * 0.52, r: 4 }
        ];
        tailSegments.forEach(seg => {
          ctx.beginPath();
          ctx.arc(seg.x, seg.y, seg.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // 맹독침 (보라색 독 방울 반짝임)
        ctx.fillStyle = '#7c2d12';
        ctx.beginPath();
        ctx.moveTo(-w * 0.12, -h * 0.52);
        ctx.quadraticCurveTo(0, -h * 0.62, w * 0.08, -h * 0.48);
        ctx.lineTo(-w * 0.06, -h * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 보라색 독 방울
        ctx.fillStyle = '#c084fc';
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(w * 0.08, -h * 0.48, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // 5. 귀여운 눈
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(w * 0.16, -2, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(w * 0.15, -3, 1, 0, Math.PI * 2);
        ctx.fill();

      } else if (e.type === 'drone') {
        // [스테이지 6 몹 1: 드론]
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#bae6fd';
        ctx.beginPath();
        ctx.moveTo(-20, -13);
        ctx.lineTo(-4, -13);
        ctx.moveTo(4, -13);
        ctx.lineTo(20, -13);
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(8, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'sword_mob') {
        // [스테이지 6 몹 2: 소드 - 푸른색 검처럼 생긴 몹]
        ctx.fillStyle = '#3b82f6';
        ctx.strokeStyle = '#93c5fd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.lineTo(10, -4);
        ctx.lineTo(7, 14);
        ctx.lineTo(-7, 14);
        ctx.lineTo(-10, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-13, 10, 26, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(1, -6, 6, 4);
      } else if (e.type === 'nindroid') {
        // [스테이지 6 몹 3: 닌드로이드 - 닌자고 스타일 로봇 닌자]
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-13, -16, 26, 32, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-11, -14, 22, 12);
        ctx.fillStyle = '#ef4444';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 6;
        ctx.fillRect(0, -10, 9, 4);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(10, 4);
        ctx.lineTo(24, -12);
        ctx.stroke();
      } else if (e.type === 'cactus') {
        // [스테이지 4 몹 3: 선인장 - 스케치 2번 그림 기반]
        // U자형 양팔 선인장 실루엣 + 온몸에 빼곡한 가시 빗금 + 귀여운 타원형 눈
        const w = e.width;
        const h = e.height;

        // 공격 준비 시 바들바들 떠는 모션
        const shake = e.isBristling ? (Math.random() - 0.5) * 4 : 0;
        ctx.translate(shake, 0);

        // 1. 선인장 몸체 & 양팔 일체형 경로 (스케치 완벽 재현)
        ctx.fillStyle = e.isBristling ? '#22c55e' : '#15803d';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2.5;

        ctx.beginPath();
        // 몸통 밑면
        ctx.moveTo(-w * 0.28, h * 0.44);
        ctx.lineTo(w * 0.28, h * 0.44);
        // 우측 하단 -> 우측 팔
        ctx.lineTo(w * 0.28, h * 0.02);
        ctx.lineTo(w * 0.48, h * 0.02);
        ctx.quadraticCurveTo(w * 0.54, h * 0.02, w * 0.54, -h * 0.22);
        ctx.quadraticCurveTo(w * 0.54, -h * 0.42, w * 0.42, -h * 0.42);
        ctx.quadraticCurveTo(w * 0.32, -h * 0.42, w * 0.32, -h * 0.22);
        ctx.lineTo(w * 0.32, -h * 0.10);
        ctx.lineTo(w * 0.22, -h * 0.10);
        // 머리 중앙 상단 돔
        ctx.lineTo(w * 0.22, -h * 0.34);
        ctx.quadraticCurveTo(w * 0.22, -h * 0.48, 0, -h * 0.48);
        ctx.quadraticCurveTo(-w * 0.22, -h * 0.48, -w * 0.22, -h * 0.34);
        // 좌측 팔
        ctx.lineTo(-w * 0.22, -h * 0.10);
        ctx.lineTo(-w * 0.32, -h * 0.10);
        ctx.lineTo(-w * 0.32, -h * 0.22);
        ctx.quadraticCurveTo(-w * 0.32, -h * 0.42, -w * 0.42, -h * 0.42);
        ctx.quadraticCurveTo(-w * 0.54, -h * 0.42, -w * 0.54, -h * 0.22);
        ctx.quadraticCurveTo(-w * 0.54, h * 0.02, -w * 0.48, h * 0.02);
        ctx.lineTo(-w * 0.28, h * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 2. 스케치 특징: 온몸에 돋아난 선인장 가시 빗금들 (Spikes)
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 1.8;
        const needleMarks = [
          { x: -w * 0.12, y: -h * 0.38, dx: -4, dy: -3 },
          { x: w * 0.12,  y: -h * 0.38, dx: 4,  dy: -3 },
          { x: -w * 0.45, y: -h * 0.30, dx: -5, dy: 0 },
          { x: w * 0.45,  y: -h * 0.30, dx: 5,  dy: 0 },
          { x: -w * 0.15, y: -h * 0.05, dx: -4, dy: 3 },
          { x: w * 0.15,  y: -h * 0.05, dx: 4,  dy: 3 },
          { x: -w * 0.18, y: h * 0.22,  dx: -5, dy: -2 },
          { x: 0,         y: h * 0.15,  dx: 0,  dy: 4 },
          { x: w * 0.18,  y: h * 0.22,  dx: 5,  dy: -2 },
          { x: -w * 0.10, y: h * 0.35,  dx: -4, dy: 3 },
          { x: w * 0.10,  y: h * 0.35,  dx: 4,  dy: 3 }
        ];
        needleMarks.forEach(nm => {
          ctx.beginPath();
          ctx.moveTo(nm.x, nm.y);
          ctx.lineTo(nm.x + nm.dx, nm.y + nm.dy);
          ctx.stroke();
        });

        // 3. 스케치 특징: 가운데 배치된 크고 귀여운 동그란 눈 (스케치의 타원 눈)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(-5, -h * 0.24, 4.5, 6, -0.1, 0, Math.PI * 2);
        ctx.ellipse(5, -h * 0.24, 4.5, 6, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-4, -h * 0.24, 2.5, 0, Math.PI * 2);
        ctx.arc(6, -h * 0.24, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-4.5, -h * 0.26, 1, 0, Math.PI * 2);
        ctx.arc(5.5, -h * 0.26, 1, 0, Math.PI * 2);
        ctx.fill();

      } else if (e.type === 'mole_mob') {
        // [스테이지 5 몹 1: 두더지]
        if (e.isBurrowed) {
          // 땅속 이동 중: 흙더미와 땅굴 흔적
          ctx.fillStyle = '#78350f';
          ctx.beginPath();
          ctx.arc(0, e.height / 2 - 2, 16, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#451a03';
          ctx.beginPath();
          ctx.arc(-6, e.height / 2 - 4, 4, 0, Math.PI * 2);
          ctx.arc(6, e.height / 2 - 5, 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 땅을 뚫고 나온 두더지 본체
          ctx.fillStyle = '#78350f';
          ctx.beginPath();
          ctx.roundRect(-15, -15, 30, 30, 12);
          ctx.fill();
          // 배 & 주둥이
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.ellipse(2, 4, 9, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          // 빨간 코
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(12, -2, 4, 0, Math.PI * 2);
          ctx.fill();
          // 앞발 발톱
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(10, 6, 8, 3);
          ctx.fillRect(10, 10, 8, 3);
          // 선글라스/눈
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(6, -6, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (e.type === 'baby_sandworm_mob') {
        // [스테이지 5 몹 2: 샌드웜 새끼]
        const wiggle = Math.sin(e.animTime * 4) * 3;
        for (let seg = 3; seg >= 0; seg--) {
          ctx.fillStyle = (seg % 2 === 0) ? '#d97706' : '#b45309';
          ctx.beginPath();
          ctx.arc(-seg * 8 + 8, (seg % 2 === 0 ? wiggle : -wiggle), 11 - seg * 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
        // 이빨 & 눈
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(16, -4);
        ctx.lineTo(22, 0);
        ctx.lineTo(16, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(12, -5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'diamond_mob') {
        // [스테이지 5 몹 3: 다이아몬드]
        const sparkle = 0.8 + Math.sin(e.animTime * 6) * 0.2;
        ctx.fillStyle = e.isCharging ? '#7dd3fc' : '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#bae6fd';
        ctx.shadowBlur = e.isCharging ? 16 : 8 * sparkle;
        ctx.beginPath();
        ctx.moveTo(0, -19);
        ctx.lineTo(18, -3);
        ctx.lineTo(0, 19);
        ctx.lineTo(-18, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        // 빛 반사면
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(10, -3);
        ctx.lineTo(0, 4);
        ctx.closePath();
        ctx.fill();
        // 눈
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(5, -4, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 기본 몹 본체
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.roundRect(-e.width / 2, -e.height / 2, e.width, e.height, 10);
        ctx.fill();

        if (e.isFlying) {
          const wingFlap = Math.sin(e.animTime * 6) * 10;
          ctx.fillStyle = '#c084fc';
          ctx.beginPath();
          ctx.ellipse(-14, -8 + wingFlap, 12, 6, -0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(14, -8 - wingFlap, 12, 6, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 두 눈 (기본 몹들 전용 눈빛)
      if (
        e.type !== 'penguin' &&
        e.type !== 'orca' &&
        e.type !== 'ice_bat' &&
        e.type !== 'chomp_fish' &&
        e.type !== 'laser_mob' &&
        e.type !== 'squid_mob' &&
        e.type !== 'fish_mob'
      ) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(6, -3, 5, 0, Math.PI * 2);
        ctx.arc(-4, -3, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(8, -3, 2.5, 0, Math.PI * 2);
        ctx.arc(-2, -3, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 거미줄 속박 오버레이
      if (e.webbedTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 1.8;
        for (let w = -1; w <= 1; w++) {
          ctx.beginPath();
          ctx.moveTo(-e.width / 2, w * 7);
          ctx.lineTo(e.width / 2, -w * 7);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(w * 8, -e.height / 2);
          ctx.lineTo(-w * 8, e.height / 2);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(e.width, e.height) * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 미니 HP 바
      if (e.hp < e.maxHp) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-14, -e.height / 2 - 8, 28, 4);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-14, -e.height / 2 - 8, 28 * (e.hp / e.maxHp), 4);
      }

      ctx.restore();

      // 우회 표시
      if (e.detourTimer > 0 && Math.floor(e.animTime * 3) % 2 === 0) {
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⤴', e.x + e.width / 2, e.y - 8);
      }
    });

    this.frozenEnemies.forEach(f => f.draw(ctx, 0, 0));

    // 7. 보스 (클레이 / 스크래치 / 와일드 / 전갈 파이톤)
    if (this.boss) {
      this.boss.draw(ctx, 0, 0);
    }

    // 적/보스 투사체 (선인장 가시, 거대 비누방울, 유도 먹물, 씨앗 등)
    this.bossProjectiles.forEach(bp => {
        if (bp.type === 'scratch_bubble') {
          // 요구사항 1.2: 큰 비누방울 렌더링
          ctx.save();
          const bubbleGrad = ctx.createRadialGradient(bp.x - 6, bp.y - 6, 3, bp.x, bp.y, bp.radius);
          bubbleGrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
          bubbleGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.55)');
          bubbleGrad.addColorStop(0.85, 'rgba(192, 132, 252, 0.45)');
          bubbleGrad.addColorStop(1, 'rgba(56, 189, 248, 0.85)');
          ctx.fillStyle = bubbleGrad;
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // 반사광 하이라이트
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.beginPath();
          ctx.arc(bp.x - bp.radius * 0.4, bp.y - bp.radius * 0.4, bp.radius * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (bp.type === 'homing_ink') {
          // 요구사항 1.3: 유도 먹물 렌더링
          ctx.save();
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#6366f1';
          ctx.lineWidth = 2.5;
          ctx.shadowColor = '#4338ca';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // 먹물 연기 꼬리
          ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
          ctx.beginPath();
          ctx.arc(bp.x - bp.vx * 2, bp.y - bp.vy * 2, bp.radius * 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (bp.type === 'vine_seed') {
          // 요구사항 1.4: 씨앗 렌더링
          ctx.save();
          ctx.fillStyle = '#15803d';
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(bp.x, bp.y, bp.radius, bp.radius * 0.75, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (bp.type === 'laser_beam') {
          // 레이저 빔 렌더링
          ctx.save();
          ctx.strokeStyle = '#00ffff';
          ctx.lineWidth = 6;
          ctx.shadowColor = '#06b6d4';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(bp.x - bp.vx * 1.5, bp.y - bp.vy * 1.5);
          ctx.lineTo(bp.x + bp.vx * 1.5, bp.y + bp.vy * 1.5);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        } else if (bp.type === 'wild_soundwave') {
          // 와일드 음파 발사 (동심원 음파 충격파)
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 4;
          ctx.shadowColor = '#bae6fd';
          ctx.shadowBlur = 12;
          const facing = bp.facing || 1;
          const arcAngle = (facing > 0) ? 0 : Math.PI;
          for (let r = 8; r <= bp.radius; r += 7) {
            ctx.beginPath();
            ctx.arc(bp.x, bp.y, r, arcAngle - Math.PI / 3, arcAngle + Math.PI / 3);
            ctx.stroke();
          }
          ctx.restore();
        } else if (bp.type === 'wild_ice_boulder') {
          // 와일드 던진 얼음 덩어리
          ctx.save();
          ctx.translate(bp.x, bp.y);
          bp.rot = (bp.rot || 0) + 0.1;
          ctx.rotate(bp.rot);
          ctx.fillStyle = '#7dd3fc';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          const sides = 6;
          for (let s = 0; s < sides; s++) {
            const ang = (s * Math.PI * 2) / sides;
            const rad = bp.radius * (0.8 + 0.2 * ((s % 2 === 0) ? 1 : 0.7));
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (bp.type === 'horn_boomerang') {
          // [스테이지 4 보스 전갈 파이톤: 회전하는 뿔 부메랑 렌더링]
          ctx.save();
          ctx.translate(bp.x, bp.y);
          ctx.rotate(bp.angle || 0);
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 2.5;
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(-16, -18);
          ctx.quadraticCurveTo(-24, 0, 18, 0);
          ctx.quadraticCurveTo(-6, -10, -16, -18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (bp.type === 'cactus_spike') {
          // [선인장 가시 투사체: 크고 선명하게 날아가는 뾰족한 가시 침]
          ctx.save();
          ctx.translate(bp.x, bp.y);
          ctx.rotate(Math.atan2(bp.vy, bp.vx));

          // 가시 본체 그라디언트 (짙은 초록 -> 밝은 연두 -> 뾰족한 황금색 침)
          const spikeGrad = ctx.createLinearGradient(-14, 0, 16, 0);
          spikeGrad.addColorStop(0, '#15803d');
          spikeGrad.addColorStop(0.6, '#4ade80');
          spikeGrad.addColorStop(1, '#fef08a');
          ctx.fillStyle = spikeGrad;
          ctx.strokeStyle = '#14532d';
          ctx.lineWidth = 2;
          ctx.shadowColor = '#4ade80';
          ctx.shadowBlur = 8;

          ctx.beginPath();
          ctx.moveTo(-14, -5);
          ctx.lineTo(16, 0);
          ctx.lineTo(-14, 5);
          ctx.lineTo(-8, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // 가시 중심 능선 하이라이트 (빛나는 침 끝)
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-8, 0);
          ctx.lineTo(15, 0);
          ctx.stroke();
          ctx.restore();
        } else if (bp.type === 'sand_shockwave') {
          // [모래 충격파]
          ctx.save();
          ctx.fillStyle = 'rgba(217, 119, 6, 0.85)';
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius, Math.PI, 0, false);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (bp.type === 'wild_falling_snowball') {
          // 와일드 발구르기 낙하 눈덩이
          ctx.save();
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#93c5fd';
          ctx.lineWidth = 3;
          ctx.shadowColor = '#bae6fd';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(bp.x - 6, bp.y - 6, 8, 0, Math.PI * 2);
          ctx.arc(bp.x + 8, bp.y + 4, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (bp.type === 'wild_eye_laser') {
          // 와일드 안광 레이저 (엑스트라 모드)
          ctx.save();
          ctx.strokeStyle = '#00ffff';
          ctx.lineWidth = 14;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 20;
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y);
          ctx.lineTo(bp.x + (bp.facing || 1) * (bp.w || 80), bp.y);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.restore();
        } else if (bp.type === 'elemental_boulder') {
          // 엘리멘탈 돌덩이 굴리기
          ctx.save();
          ctx.translate(bp.x, bp.y);
          ctx.rotate(bp.angle || 0);
          ctx.fillStyle = '#78716c';
          ctx.strokeStyle = '#292524';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, bp.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#a8a29e';
          ctx.fillRect(-10, -10, 8, 8);
          ctx.fillRect(4, 4, 9, 9);
          ctx.restore();
        } else if (bp.type === 'elemental_fireball') {
          // 엘리멘탈 저글링 불덩이
          ctx.save();
          ctx.fillStyle = '#f97316';
          ctx.shadowColor = '#ef4444';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (bp.type === 'elemental_tsunami') {
          // 엘리멘탈 물 쓰나미
          ctx.save();
          ctx.translate(bp.x, bp.y);
          ctx.scale(bp.dir || 1, 1);
          const waveGrad = ctx.createLinearGradient(-45, -38, 45, 38);
          waveGrad.addColorStop(0, 'rgba(14, 165, 233, 0.7)');
          waveGrad.addColorStop(1, '#38bdf8');
          ctx.fillStyle = waveGrad;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-45, 38);
          ctx.quadraticCurveTo(-20, -38, 35, -34);
          ctx.quadraticCurveTo(48, -10, 45, 38);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (bp.type === 'elemental_grass_wave') {
          // 엘리멘탈 숲풀 충격파
          ctx.save();
          ctx.fillStyle = '#22c55e';
          ctx.strokeStyle = '#bbf7d0';
          ctx.lineWidth = 3;
          ctx.shadowColor = '#4ade80';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (bp.type === 'elemental_lightning_spear') {
          // 엘리멘탈 번개창
          ctx.save();
          ctx.translate(bp.x, bp.y);
          ctx.rotate(bp.angle || 0);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 4;
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(-18, 0);
          ctx.lineTo(18, 0);
          ctx.lineTo(10, -7);
          ctx.moveTo(18, 0);
          ctx.lineTo(10, 7);
          ctx.stroke();
          ctx.restore();
        } else if (bp.type === 'drone_missile') {
          ctx.save();
          ctx.translate(bp.x, bp.y);
          ctx.rotate(bp.angle || 0);
          ctx.fillStyle = '#475569';
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-12, -5, 22, 10, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.arc(-13, 0, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (bp.type === 'robobo_blue_orb') {
          ctx.save();
          ctx.fillStyle = '#38bdf8';
          ctx.shadowColor = '#0ea5e9';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = bp.color;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      });

    // 8. 플레이어 투사체 및 파티클
    this.projectiles.forEach(p => p.draw(ctx, 0, 0));
    if (this.clowns) this.clowns.forEach(c => c.draw(ctx, 0, 0));
    this.particles.forEach(pt => {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
    });

    // 8-2. 미래도시 하늘에서 투하되는 궤도 폭격 폭탄 & 폭발 렌더링
    if (this.orbitalBeams && this.orbitalBeams.length > 0) {
      for (const b of this.orbitalBeams) {
        b.blink = (b.blink || 0) + 1;
        ctx.save();
        // 지면 착탄 예고 표식
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(b.x, this.groundY - 2, 26, 7, 0, 0, Math.PI * 2);
        ctx.stroke();

        // 폭탄 본체
        ctx.translate(b.x, b.y);
        // 상단 꼬리 날개
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(-10, -22);
        ctx.lineTo(10, -22);
        ctx.lineTo(6, -10);
        ctx.lineTo(-6, -10);
        ctx.closePath();
        ctx.fill();

        // 둥근 폭탄 몸체
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 위험 표시 점멸등
        ctx.fillStyle = (Math.floor(b.blink / 6) % 2 === 0) ? '#ef4444' : '#facc15';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (this.orbitalExplosions && this.orbitalExplosions.length > 0) {
      for (const ex of this.orbitalExplosions) {
        ctx.save();
        const alpha = Math.max(0, ex.timer / 18);
        ctx.fillStyle = `rgba(249, 115, 22, ${alpha * 0.45})`;
        ctx.strokeStyle = `rgba(250, 204, 21, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, ex.radius * (1.1 - alpha * 0.3), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 9. 커비 플레이어 렌더링
    this.drawKirby(ctx);

    ctx.restore();

    // 9-2. 미래도시 궤도 폭격 10초 카운트 다운 HUD 오버레이
    if (this.mainStageId === 6 && !this.isColosseum && !this.bossEngaged) {
      if (this.orbitalActive) {
        const remCount = this.orbitalRemainingToSpawn + this.orbitalBeams.length;
        ctx.save();
        ctx.fillStyle = 'rgba(220, 38, 38, 0.88)';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(330, 56, 340, 38, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px "Jua", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`💣 궤도 폭격 진행 중! (남은 ${remCount}발)`, 500, 81);
        ctx.restore();
      } else if (this.orbitalTimer > 0 && this.orbitalTimer <= 600) {
        const sec = Math.ceil(this.orbitalTimer / 60);
        const ratio = this.orbitalTimer / 600;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = (sec <= 3) ? '#ef4444' : '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(320, 56, 360, 48, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = (sec <= 3) ? '#fca5a5' : '#bae6fd';
        ctx.font = 'bold 16px "Jua", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚠️ 궤도 폭격 카운트 다운: ${sec}초`, 500, 78);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(345, 88, 310, 7);
        ctx.fillStyle = (sec <= 3) ? '#ef4444' : '#38bdf8';
        ctx.fillRect(345, 88, 310 * ratio, 7);
        ctx.restore();
      }
    }

    // 10. [얼음 박쥐 흡혈 속박 HUD 오버레이]
    const k = this.kirby;
    if (k.isBittenByBat) {
      const scrX = k.x + k.width / 2 - cx;
      const scrY = k.y - 35 - cy;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(scrX - 70, scrY - 26, 140, 28, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px "Jua", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⚔️ 공격키 연타! (${Math.max(0, k.batEscapeCount)}/5)`, scrX, scrY - 9);

      const escProgress = Math.max(0, (5 - (k.batEscapeCount || 0)) / 5);
      ctx.fillStyle = '#334155';
      ctx.fillRect(scrX - 55, scrY + 3, 110, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(scrX - 55, scrY + 3, 110 * escProgress, 4);
      ctx.restore();
    }

    // 10-2. [스테이지 4 전용: 샌드웜 렌더링]
    if (this.mainStageId === 4) {
      this.drawSandworm(ctx, cx, cy);
    }

    // 11-2. [스테이지 4: 전경 황금 모래먼지 바람 오버레이]
    if (this.mainStageId === 4 && this.sandParticles) {
      ctx.save();
      for (const sp of this.sandParticles) {
        ctx.fillStyle = `rgba(245, 158, 11, ${sp.opacity || 0.4})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r || 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 11. [스테이지 3: 전경 함박눈 눈보라 오버레이]
    if (this.mainStageId === 3 && this.snowflakes) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      for (const sf of this.snowflakes) {
        ctx.beginPath();
        ctx.arc(sf.x, sf.y, sf.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawKirby(ctx) {
    const k = this.kirby;

    // 샌드웜에게 삼켜진 경우: 샌드웜 출몰 중이든 지하로 사라진 후든 화면에 영구히 절대 나타나지 않음!
    if (this.isKirbySwallowed || k.isSwallowedBySandworm || (this.sandworm && this.sandworm.caughtKirby)) {
      return;
    }

    // 무적 상태 깜빡임 (필살기 수행 중이거나 방어막/가드 중일 때는 깜빡이지 않고 커비와 이펙트를 정상 표시)
    const isSpecialAction = k.isIceGuarding || k.isFreezeDomeActive || k.isSpinSlashing || k.isCutterSmashing || k.isGigaHornDiving || k.isRocketHeadbutting || (k.isSpecial && window.gameState.currentAbility === 'fire');
    if (!isSpecialAction && k.invulnerableTimer > 0 && Math.floor(k.invulnerableTimer / 4) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(k.x + k.width / 2, k.y + k.height / 2);
    ctx.scale(k.facing, 1);

    // 꽁꽁 가드 얼음 돔 렌더링 (지속시간 3초 표시)
    if (k.isIceGuarding) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#bae6fd';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.roundRect(-24, -24, 48, 52, 12);
      ctx.fill();
      ctx.stroke();

      // 얼음 광택 하이라이트
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.moveTo(-18, -18);
      ctx.lineTo(8, -18);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();

      // 남은 지속시간 게이지 바 (3초 = 180프레임)
      const guardRatio = Math.max(0, k.iceGuardTimer / 180);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.fillRect(-18, -34, 36, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-18, -34, 36 * guardRatio, 5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-18, -34, 36, 5);
    }

    // 파이어 대시 불꽃 바디
    if (k.isSpecial && window.gameState.currentAbility === 'fire') {
      ctx.fillStyle = '#ef4444';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(4, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // 제트 로켓 박치기 초고속 비행 바디
    if (k.isRocketHeadbutting) {
      ctx.fillStyle = '#06b6d4';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(4, 0, 24, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // 전방 초음속 충격파 콘
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(24, -18);
      ctx.lineTo(38, 0);
      ctx.lineTo(24, 18);
      ctx.stroke();

      // 후방 제트 분사 불꽃
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-18, -8);
      ctx.lineTo(-38, 0);
      ctx.lineTo(-18, 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-16, -4);
      ctx.lineTo(-28, 0);
      ctx.lineTo(-16, 4);
      ctx.closePath();
      ctx.fill();

      window.drawKirbyHat(ctx, 'jet', 0, 0, 1, true);
      ctx.restore();
      return;
    }

    // 커비 발
    ctx.fillStyle = '#ef4444';
    const footAnim = Math.sin(k.animTime * 2) * 3;
    const isJetKick = (k.isAttacking && window.gameState.currentAbility === 'jet');

    if (isJetKick) {
      // 불꽃을 두른 발로 차기 (발차기 연출)
      ctx.save();
      ctx.fillStyle = '#f97316';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.ellipse(14, 10, 14, 8, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(17, 10, 9, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.ellipse(-10, 14, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(-10, 14 + (k.isGrounded ? 0 : -footAnim), 9, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(10, 14 + (k.isGrounded ? 0 : footAnim), 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 커비 핑크 몸체 (2단 점프 도약 시 살짝 부풀어오름)
    const bodyScale = (k.jumpCount === 2 && k.vy < 0) ? 1.16 : 1.0;
    ctx.scale(bodyScale, bodyScale);

    const grad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 18);
    grad.addColorStop(0, '#ffb6c1');
    grad.addColorStop(0.7, '#ff69b4');
    grad.addColorStop(1, '#ff1493');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    // 눈
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(5, -2, 2.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(5, 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(5, -4, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // 볼터치
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(7, 4, 3, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 입 (2단 점프 공중 도약 시 공기 머금기)
    if (k.jumpCount === 2 && k.vy < 0) {
      ctx.fillStyle = '#9f1239';
      ctx.beginPath();
      ctx.arc(10, 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 샌드 능력: 모래손 렌더링 (지속시간 3초 동안 커비 손이 거대 모래손으로 변함)
    if (k.isSandHandActive) {
      ctx.save();
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#eab308';
      ctx.shadowBlur = 12;

      // 팔/손목 연결부
      ctx.beginPath();
      ctx.roundRect(8, -6, 14, 12, 4);
      ctx.fill();
      ctx.stroke();

      // 거대 모래 주먹
      ctx.beginPath();
      ctx.roundRect(16, -16, 26, 28, 8);
      ctx.fill();
      ctx.stroke();

      // 주먹 손가락 마디선
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 2;
      for (let f = -8; f <= 8; f += 8) {
        ctx.beginPath();
        ctx.moveTo(32, f);
        ctx.lineTo(42, f);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 비틀 능력: 기가뿔 급강하 렌더링
    if (k.isGigaHornDiving) {
      ctx.save();
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 20;

      // 거대 기가뿔
      ctx.beginPath();
      ctx.moveTo(10, -4);
      ctx.quadraticCurveTo(28, -22, 54, -28);
      ctx.quadraticCurveTo(58, -20, 42, -10);
      ctx.quadraticCurveTo(30, 0, 16, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 스워드 능력 필살기 2: 회전베기 오라 및 360도 참격 회오리 렌더링
    if (k.isSpinSlashing) {
      ctx.save();
      const spinAngle = k.animTime * 18;

      // 1. 외곽 고속 회전 검기 링 (에메랄드빛)
      ctx.save();
      ctx.rotate(spinAngle);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 6;
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 1.5);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0.3, Math.PI * 1.6);
      ctx.stroke();
      ctx.restore();

      // 2. 반대편 보조 검기 호
      ctx.save();
      ctx.rotate(spinAngle + Math.PI);
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 1.2);
      ctx.stroke();
      ctx.restore();

      // 3. 고속 회전하는 에메랄드 스워드 본체
      ctx.save();
      ctx.rotate(spinAngle);
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14, -4);
      ctx.lineTo(38, -2);
      ctx.lineTo(44, 0);
      ctx.lineTo(38, 2);
      ctx.lineTo(14, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 황금 코등이 & 손잡이
      ctx.fillStyle = '#facc15';
      ctx.fillRect(10, -7, 5, 14);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(4, -3, 6, 6);

      // 칼끝 스파크
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(43, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    // 커터 능력 필살기 2: 커터 백력참 대형 칼날 렌더링
    if (k.isCutterSmashing) {
      ctx.save();
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 18;

      ctx.beginPath();
      ctx.moveTo(8, -10);
      ctx.lineTo(28, -26);
      ctx.lineTo(34, -18);
      ctx.lineTo(16, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 프리즈 능력 필살기 2: 꽁꽁 프리즈 돔 방어막 렌더링
    if (k.isFreezeDomeActive) {
      ctx.save();
      const pulse = Math.sin(k.animTime * 6) * 2.5;
      const dRad = 46 + pulse;

      // 1. 돔 내부 반투명 빙결 오라
      const domeGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, dRad);
      domeGrad.addColorStop(0, 'rgba(224, 242, 254, 0.25)');
      domeGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.45)');
      domeGrad.addColorStop(0.85, 'rgba(56, 189, 248, 0.65)');
      domeGrad.addColorStop(1, 'rgba(14, 165, 233, 0.9)');
      ctx.fillStyle = domeGrad;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 20;

      // 돔 구체
      ctx.beginPath();
      ctx.arc(0, 0, dRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 2. 돔 광택 하이라이트 (상단 반원 호)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-4, -6, dRad * 0.75, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();

      // 3. 육각 빙결 결정 격자 패턴 (얼음 돔 표면 질감)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5;
      for (let ring = 0; ring < 3; ring++) {
        const ringRad = 18 + ring * 11;
        ctx.beginPath();
        for (let pt = 0; pt < 6; pt++) {
          const ptAng = (pt * Math.PI / 3) + (ring * 0.3) + k.animTime;
          const px = Math.cos(ptAng) * ringRad;
          const py = Math.sin(ptAng) * ringRad;
          if (pt === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }

      // 4. 외곽을 고속 회전하는 4개의 눈꽃 빙결 다이아몬드 결정
      for (let cr = 0; cr < 4; cr++) {
        const cAngle = k.animTime * 3.5 + (cr * Math.PI / 2);
        const cx = Math.cos(cAngle) * (dRad - 3);
        const cy = Math.sin(cAngle) * (dRad - 3);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(cAngle + Math.PI / 4);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#bae6fd';
        ctx.shadowBlur = 8;
        ctx.fillRect(-4, -4, 8, 8);
        ctx.restore();
      }

      // 5. 남은 지속시간 게이지 바 (3초 = 180프레임)
      const domeRatio = Math.max(0, k.freezeDomeTimer / 180);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(-20, -dRad - 12, 40, 6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-20, -dRad - 12, 40 * domeRatio, 6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-20, -dRad - 12, 40, 6);

      ctx.restore();
    }

    // 1.2 리프 능력: 리프 토네이도 렌더링 (지속시간 4초 동안 커비 주변 나뭇잎 회오리 & 게이지 바)
    if (k.isLeafTornadoActive) {
      ctx.save();
      const tRad = 55;
      const tAngle = k.animTime * 12;

      // 회오리 오라
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, tRad * 0.85, 0, Math.PI * 2);
      ctx.stroke();

      // 주변을 공전하는 6개의 나뭇잎
      for (let i = 0; i < 6; i++) {
        const ang = tAngle + (i * Math.PI / 3);
        const lx = Math.cos(ang) * tRad;
        const ly = Math.sin(ang) * (tRad * 0.65);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang + Math.PI / 2);
        ctx.fillStyle = (i % 2 === 0) ? '#10b981' : '#34d399';
        ctx.strokeStyle = '#047857';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 4초 게이지 바
      const leafRatio = Math.max(0, k.leafTornadoTimer / 240);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(-20, -tRad - 10, 40, 6);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(-20, -tRad - 10, 40 * leafRatio, 6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-20, -tRad - 10, 40, 6);
      ctx.restore();
    }

    // 4.3 요요 능력: 요요 거대 회전 렌더링 (지속시간 2.5초 동안 커비 주변 거대 요요 공전 & 게이지 바)
    if (k.isYoyoSpinActive) {
      ctx.save();
      const yRad = 62;
      const yAngle = k.animTime * 14;

      // 요요 회전 링
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, yRad, 0, Math.PI * 2);
      ctx.stroke();

      // 공전하는 2개의 거대 요요
      [0, Math.PI].forEach(offset => {
        const ang = yAngle + offset;
        const yx = Math.cos(ang) * yRad;
        const yy = Math.sin(ang) * yRad;

        // 실 연결
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(yx, yy);
        ctx.stroke();

        // 요요 헤드
        ctx.save();
        ctx.translate(yx, yy);
        ctx.rotate(ang * 2);
        ctx.fillStyle = '#a855f7';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // 2.5초 게이지 바
      const yoyoRatio = Math.max(0, k.yoyoSpinTimer / 150);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(-20, -yRad - 10, 40, 6);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(-20, -yRad - 10, 40 * yoyoRatio, 6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-20, -yRad - 10, 40, 6);
      ctx.restore();
    }

    // 2.2 윙 능력: 콘돌 박치기 상승 오라 렌더링
    if (k.isCondorHeadbutting) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-28, 10);
      ctx.quadraticCurveTo(-45, -30, 0, -50);
      ctx.quadraticCurveTo(45, -30, 28, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 모자 그리기
    window.drawKirbyHat(ctx, window.gameState.currentAbility, 0, 0, 1, k.isSpecial || k.isGigaHornDiving || k.isSpinSlashing || k.isCutterSmashing || k.isFreezeDomeActive || k.isRocketHeadbutting || k.isLeafTornadoActive || k.isYoyoSpinActive || k.isCondorHeadbutting);

    // 종이접기: 부채 휘두르기 이펙트
    if (k.origamiFanTimer > 0) {
      ctx.save();
      const prog = 1 - k.origamiFanTimer / 24;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 42 + prog * 55, 0, Math.PI * 2);
      ctx.stroke();
      // 종이 부채
      ctx.rotate(-0.8 + prog * 2.2);
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 34, -0.7, 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 종이접기: 페이퍼 크래프트 탑승 렌더링 (거미, 곰, 독수리, 벌)
    if (k.paperCraft) {
      ctx.save();
      const pc = k.paperCraft;
      const bob = Math.sin(k.animTime * 4) * 2;
      ctx.translate(0, 14 + bob);

      if (pc.type === 'spider') {
        // 종이거미
        ctx.strokeStyle = '#334155';
        ctx.fillStyle = '#475569';
        ctx.lineWidth = 2.5;
        for (let leg = -1; leg <= 1; leg += 2) {
          for (let j = 0; j < 3; j++) {
            ctx.beginPath();
            ctx.moveTo(leg * 12, -2 + j * 4);
            ctx.lineTo(leg * (24 + j * 4), -10 + j * 6);
            ctx.lineTo(leg * (30 + j * 4), 10 + j * 2);
            ctx.stroke();
          }
        }
        ctx.beginPath();
        ctx.moveTo(-18, -4);
        ctx.lineTo(0, -14);
        ctx.lineTo(18, -4);
        ctx.lineTo(14, 10);
        ctx.lineTo(-14, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(10, -4, 3, 0, Math.PI * 2);
        ctx.arc(4, -6, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (pc.type === 'bear') {
        // 종이곰
        ctx.fillStyle = '#b45309';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-22, 8);
        ctx.lineTo(-20, -12);
        ctx.lineTo(-8, -16);
        ctx.lineTo(14, -14);
        ctx.lineTo(24, -4);
        ctx.lineTo(20, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 귀
        ctx.beginPath();
        ctx.moveTo(8, -14);
        ctx.lineTo(12, -22);
        ctx.lineTo(18, -13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (pc.type === 'eagle') {
        // 종이독수리
        const wingFlap = Math.sin(k.animTime * 8) * 10;
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        // 날개
        ctx.beginPath();
        ctx.moveTo(-10, -2);
        ctx.lineTo(-32, -16 + wingFlap);
        ctx.lineTo(4, -6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 몸통
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.moveTo(-22, 4);
        ctx.lineTo(0, -8);
        ctx.lineTo(22, -2);
        ctx.lineTo(10, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 노란 부리
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(20, -4);
        ctx.lineTo(32, 0);
        ctx.lineTo(20, 4);
        ctx.closePath();
        ctx.fill();
      } else if (pc.type === 'bee') {
        // 종이벌
        const wingFlap = Math.sin(k.animTime * 16) * 7;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-4, -6);
        ctx.lineTo(-18, -24 + wingFlap);
        ctx.lineTo(6, -12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 줄무늬 몸통
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(-8, -10);
        ctx.lineTo(16, -8);
        ctx.lineTo(22, 2);
        ctx.lineTo(12, 10);
        ctx.lineTo(-12, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-6, -8, 5, 17);
        ctx.fillRect(4, -7, 5, 16);
      }

      // 페이퍼 크래프트 내구도 게이지 바
      const pcRatio = Math.max(0, pc.hp / pc.maxHp);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-20, -46, 40, 6);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-20, -46, 40 * pcRatio, 6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-20, -46, 40, 6);
      ctx.restore();
    }

    // 종이접기: 근접 공격 이펙트 (곰 할퀴기 / 독수리 부리 / 벌 깨물기)
    if (k.paperMeleeEffect) {
      ctx.save();
      const eff = k.paperMeleeEffect;
      ctx.strokeStyle = eff.type === 'bear_claw' ? '#f59e0b' : (eff.type === 'eagle_beak' ? '#facc15' : '#fde047');
      ctx.lineWidth = 3;
      if (eff.type === 'bear_claw') {
        for (let c = -1; c <= 1; c++) {
          ctx.beginPath();
          ctx.moveTo(14, c * 8 - 8);
          ctx.lineTo(44, c * 8 + 8);
          ctx.stroke();
        }
      } else if (eff.type === 'eagle_beak') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(18, -8);
        ctx.lineTo(48, 0);
        ctx.lineTo(18, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (eff.type === 'bee_bite') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(18, -12);
        ctx.lineTo(28, -2);
        ctx.lineTo(38, -12);
        ctx.moveTo(18, 12);
        ctx.lineTo(28, 2);
        ctx.lineTo(38, 12);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 비눗방울 속박 렌더링 (요구사항 1.2: 비눗방울 안에 갇힌 상태)
    if (k.isTrappedInBubble) {
      ctx.save();
      const wobble = Math.sin(k.animTime * 6) * 2;
      const bRad = 32 + wobble;
      const bGrad = ctx.createRadialGradient(-6, -6, 4, 0, 0, bRad);
      bGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      bGrad.addColorStop(0.4, 'rgba(56, 189, 248, 0.45)');
      bGrad.addColorStop(0.8, 'rgba(168, 85, 247, 0.35)');
      bGrad.addColorStop(1, 'rgba(56, 189, 248, 0.8)');
      ctx.fillStyle = bGrad;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(0, 0, bRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 반사광 하이라이트
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.ellipse(-10, -12, 7, 3.5, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}

window.StageScene = StageScene;
