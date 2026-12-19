// 3D Waterpark Simulator & 1st-Person Kirby View for Kirby Agent 1
// Powered by Three.js WebGL

class Waterpark3DScene {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;

    // 1. Three.js 핵심 렌더러 & 씬 & 카메라 설정
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(1000, 625);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x70c5ff); // 화창한 리조트 하늘색
    this.scene.fog = new THREE.FogExp2(0x70c5ff, 0.009);

    this.camera = new THREE.PerspectiveCamera(65, 1000 / 625, 0.1, 500);

    // 2. 1인칭 커비 플레이어 상태
    this.player = {
      x: 0,
      y: 1.7,
      z: 16,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,           // 시선 수평 각도 (수영장을 정면으로 바라보도록 0으로 설정)
      pitch: -0.05,     // 시선 수직 각도 (약간 아래 수영장을 내려다봄)
      speed: 0.18,
      isSwimming: false,
      isGrounded: true,
      walkTime: 0,
      isRidingSlide: false,
      slideProgress: 0,
      slideSpeed: 0.007
    };

    // 마우스 회전 제어
    this.mouse = {
      isDown: false,
      lastX: 0,
      lastY: 0
    };

    // 알림 및 상호작용
    this.interactionPrompt = '';
    this.peaceAlertTimer = 0;
    this.waterTime = 0;

    // 3. 씬 구성요소 및 이펙트 리스트
    this.waddleDees = [];
    this.waterMesh = null;
    this.slideCurve = null;
    this.slideMesh = null;
    this.slideTowerPos = { x: -18, y: 0, z: -16, topY: 16.0 };
    this.poolBounds = { minX: -15, maxX: 15, minZ: -11, maxZ: 11, waterY: 0, depth: 6.0 };

    // 파티클 및 워터 스플래시 시스템
    this.sprayParticles = [];
    this.bubbleParticles = [];
    this.rippleRings = [];
    this.screenSplashDrops = [];
    this.screenSplashAlpha = 0;
    this.splashCanvas = document.getElementById('waterSplashCanvas');
    this.splashCtx = this.splashCanvas ? this.splashCanvas.getContext('2d') : null;

    // 빌드 시작
    this.initLights();
    this.initEnvironment();
    this.initPool();
    this.initWaterSlide();
    this.initWaddleDees();
    this.initFirstPersonHands();
    this.initControls();
  }

  // ==========================================
  // 조명 설정 (햇살 가득한 열대 리조트 분위기)
  // ==========================================
  initLights() {
    // 따뜻한 앰비언트 라이트
    const ambientLight = new THREE.AmbientLight(0xfff6e6, 0.65);
    this.scene.add(ambientLight);

    // 반구 조명 (하늘 푸른빛 + 바닥 모래빛 반사)
    const hemiLight = new THREE.HemisphereLight(0x70c5ff, 0xd2b48c, 0.4);
    this.scene.add(hemiLight);

    // 태양 직사광
    const sunLight = new THREE.DirectionalLight(0xfffaed, 0.95);
    sunLight.position.set(35, 50, 25);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 150;
    const d = 40;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    this.scene.add(sunLight);
  }

  // ==========================================
  // 리조트 바닥 및 조경 (야자수, 파라솔, 선베드, 마을 복귀문)
  // ==========================================
  initEnvironment() {
    // 1. 리조트 메인 바닥 (따뜻한 석재 데크)
    const deckGeo = new THREE.PlaneGeometry(90, 90);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.8,
      metalness: 0.1
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = 0;
    deck.receiveShadow = true;
    this.scene.add(deck);

    // 바닥 테두리 풀밭
    const grassGeo = new THREE.PlaneGeometry(160, 160);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.9 });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.05;
    this.scene.add(grass);

    // 2. 야자수들 (Palm Trees) 배치
    const palmPositions = [
      { x: -22, z: 14 }, { x: 22, z: 14 },
      { x: -24, z: -4 }, { x: 24, z: -4 },
      { x: -22, z: -20 }, { x: 22, z: -20 },
      { x: 0, z: -22 }, { x: 14, z: 22 }
    ];
    palmPositions.forEach(pos => {
      this.createPalmTree(pos.x, pos.z);
    });

    // 3. 파라솔 및 선베드 휴식 구역 (풀사이드)
    const umbrellaColors = [0xef4444, 0x0ea5e9, 0xf59e0b, 0x10b981, 0xa855f7, 0xf43f5e];
    const loungerPositions = [
      { x: -18, z: 4, col: umbrellaColors[0] },
      { x: -18, z: -2, col: umbrellaColors[1] },
      { x: 18, z: 4, col: umbrellaColors[2] },
      { x: 18, z: -2, col: umbrellaColors[3] },
      { x: -8, z: 16, col: umbrellaColors[4] },
      { x: 8, z: 16, col: umbrellaColors[5] }
    ];
    loungerPositions.forEach(lp => {
      this.createUmbrellaAndLounger(lp.x, lp.z, lp.col);
    });

    // 4. 열대 스낵 & 주스 바 (Tiki Juice Stand)
    this.createJuiceStand(-14, 21);

    // 5. 마을로 돌아가는 아치 게이트 (Exit Gate)
    this.createExitArch(0, 23);
  }

  createPalmTree(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // 야자수 기둥 (약간 굽은 원통)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.85 });
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 7, 8);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 3.5;
    trunk.rotation.z = (Math.random() - 0.5) * 0.15;
    trunk.castShadow = true;
    group.add(trunk);

    // 야자수 잎사귀들
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6, side: THREE.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const leafGeo = new THREE.ConeGeometry(0.9, 3.8, 4);
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(Math.cos(angle) * 1.5, 6.8, Math.sin(angle) * 1.5);
      leaf.rotation.x = Math.PI / 2.4;
      leaf.rotation.y = angle;
      leaf.castShadow = true;
      group.add(leaf);
    }

    this.scene.add(group);
  }

  createUmbrellaAndLounger(x, z, color) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // 파라솔 기둥
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 1.6;
    pole.castShadow = true;
    group.add(pole);

    // 파라솔 캐노피 (원뿔)
    const canopyGeo = new THREE.ConeGeometry(1.8, 0.9, 10);
    const canopyMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.5 });
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.y = 2.9;
    canopy.castShadow = true;
    group.add(canopy);

    // 선베드 (비치체어)
    const bedGeo = new THREE.BoxGeometry(0.9, 0.25, 2.2);
    const bedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.position.set(0.6, 0.15, 0);
    bed.castShadow = true;
    group.add(bed);

    this.scene.add(group);
  }

  createJuiceStand(x, z) {
    const stand = new THREE.Group();
    stand.position.set(x, 0, z);

    // 카운터 본체
    const baseGeo = new THREE.BoxGeometry(4, 1.2, 2.2);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0xd97706 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.6;
    base.castShadow = true;
    stand.add(base);

    // 지붕 기둥 4개
    const pMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
    [-1.8, 1.8].forEach(px => {
      [-0.9, 0.9].forEach(pz => {
        const pGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6);
        const p = new THREE.Mesh(pGeo, pMat);
        p.position.set(px, 1.8, pz);
        stand.add(p);
      });
    });

    // 짚풀 지붕
    const roofGeo = new THREE.ConeGeometry(3.2, 1.2, 4);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.9 });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 3.4;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    stand.add(roof);

    this.scene.add(stand);
  }

  createExitArch(x, z) {
    const arch = new THREE.Group();
    arch.position.set(x, 0, z);

    // 아치 기둥 2개
    const colMat = new THREE.MeshStandardMaterial({ color: 0x0284c7 });
    const colGeo = new THREE.CylinderGeometry(0.35, 0.35, 4.2, 10);
    [-2.2, 2.2].forEach(cx => {
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(cx, 2.1, 0);
      col.castShadow = true;
      arch.add(col);
    });

    // 아치 상단 바
    const beamGeo = new THREE.BoxGeometry(5.2, 0.7, 0.8);
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8 });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 4.2;
    beam.castShadow = true;
    arch.add(beam);

    // 차원문 빛나는 포털
    const portalGeo = new THREE.PlaneGeometry(3.8, 3.8);
    const portalMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide
    });
    const portal = new THREE.Mesh(portalGeo, portalMat);
    portal.position.y = 2.0;
    arch.add(portal);

    this.exitArch = arch;
    this.scene.add(arch);
  }

  // ==========================================
  // 수영장 수조 (Water Basin: 수심 6.0m 다이빙 풀) 및 역동적 수면
  // ==========================================
  initPool() {
    const poolW = 30; // X폭 (-15 ~ +15)
    const poolL = 22; // Z길이 (-11 ~ +11)
    const depth = 6.0; // 깊어진 6.0m 다이빙 수영장

    // 1. 수영장 수조 바닥 및 내벽 (선명한 수영장 타일)
    const basinMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.25,
      metalness: 0.1
    });

    // 바닥 (y = -6.0)
    const floorGeo = new THREE.PlaneGeometry(poolW, poolL);
    const floor = new THREE.Mesh(floorGeo, basinMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -depth;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // 바닥 수영 레인 라인 (4개 레인)
    const laneMat = new THREE.MeshBasicMaterial({ color: 0x075985 });
    [-9, -3, 3, 9].forEach(lx => {
      const lineGeo = new THREE.PlaneGeometry(0.35, poolL - 2);
      const lineMesh = new THREE.Mesh(lineGeo, laneMat);
      lineMesh.rotation.x = -Math.PI / 2;
      lineMesh.position.set(lx, -depth + 0.01, 0);
      this.scene.add(lineMesh);

      // 레인 끝 T자 마커
      [-8, 8].forEach(tz => {
        const tGeo = new THREE.PlaneGeometry(1.6, 0.35);
        const tMesh = new THREE.Mesh(tGeo, laneMat);
        tMesh.rotation.x = -Math.PI / 2;
        tMesh.position.set(lx, -depth + 0.012, tz);
        this.scene.add(tMesh);
      });
    });

    // 슬라이드 낙하 지점 타겟 원형 마크 (x: -2, z: 5, y: -5.98)
    const targetRingGeo = new THREE.RingGeometry(1.2, 1.6, 32);
    const targetRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
    const targetRing = new THREE.Mesh(targetRingGeo, targetRingMat);
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.position.set(-2, -depth + 0.015, 5);
    this.scene.add(targetRing);

    // 벽 4면 (수심 6.0m 깊이에 맞게 높이 6.0m, 중심 y = -3.0)
    const wallNorth = new THREE.Mesh(new THREE.PlaneGeometry(poolW, depth), basinMat);
    wallNorth.position.set(0, -depth / 2, -poolL / 2);
    this.scene.add(wallNorth);

    const wallSouth = new THREE.Mesh(new THREE.PlaneGeometry(poolW, depth), basinMat);
    wallSouth.rotation.y = Math.PI;
    wallSouth.position.set(0, -depth / 2, poolL / 2);
    this.scene.add(wallSouth);

    const wallWest = new THREE.Mesh(new THREE.PlaneGeometry(poolL, depth), basinMat);
    wallWest.rotation.y = Math.PI / 2;
    wallWest.position.set(-poolW / 2, -depth / 2, 0);
    this.scene.add(wallWest);

    const wallEast = new THREE.Mesh(new THREE.PlaneGeometry(poolL, depth), basinMat);
    wallEast.rotation.y = -Math.PI / 2;
    wallEast.position.set(poolW / 2, -depth / 2, 0);
    this.scene.add(wallEast);

    // 수심 표시 타일 띠 (수심 3m 및 6m 안내)
    const lineMat3m = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const lineNorth3m = new THREE.Mesh(new THREE.PlaneGeometry(poolW, 0.2), lineMat3m);
    lineNorth3m.position.set(0, -3.0, -poolL / 2 + 0.01);
    this.scene.add(lineNorth3m);

    // 2. 수영장 테두리 코핑 (Coping stones)
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const curbNorth = new THREE.Mesh(new THREE.BoxGeometry(poolW + 1.2, 0.25, 0.8), curbMat);
    curbNorth.position.set(0, 0.12, -poolL / 2 - 0.4);
    this.scene.add(curbNorth);

    const curbSouth = new THREE.Mesh(new THREE.BoxGeometry(poolW + 1.2, 0.25, 0.8), curbMat);
    curbSouth.position.set(0, 0.12, poolL / 2 + 0.4);
    this.scene.add(curbSouth);

    const curbWest = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.25, poolL + 1.2), curbMat);
    curbWest.position.set(-poolW / 2 - 0.4, 0.12, 0);
    this.scene.add(curbWest);

    const curbEast = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.25, poolL + 1.2), curbMat);
    curbEast.position.set(poolW / 2 + 0.4, 0.12, 0);
    this.scene.add(curbEast);

    // 3. 투명하고 맑은 6m 수면 (Water Surface)
    const waterGeo = new THREE.PlaneGeometry(poolW, poolL, 36, 36);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.68,
      roughness: 0.05,
      metalness: 0.18
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = 0;
    this.scene.add(this.waterMesh);

    // 수중 내부 은은한 조명 (맑고 투명한 깊은 물 분위기)
    const underwaterLight1 = new THREE.PointLight(0x38bdf8, 1.4, 30);
    underwaterLight1.position.set(0, -3.0, 0);
    this.scene.add(underwaterLight1);

    const underwaterLight2 = new THREE.PointLight(0x06b6d4, 1.0, 22);
    underwaterLight2.position.set(-8, -3.0, 4);
    this.scene.add(underwaterLight2);

    const underwaterLight3 = new THREE.PointLight(0x06b6d4, 1.0, 22);
    underwaterLight3.position.set(8, -3.0, -4);
    this.scene.add(underwaterLight3);

    // 4. 수심 6m 풀용 사다리 (Ladders - 깊은 바닥까지 연결)
    this.createPoolLadder(poolW / 2 - 0.1, -2, Math.PI / 2, depth);
    this.createPoolLadder(-poolW / 2 + 0.1, 4, -Math.PI / 2, depth);

    // 5. 다이빙대 (Diving Board)
    this.createDivingBoard(poolW / 2 - 0.2, -6);
  }

  createPoolLadder(x, z, rotY, depth = 6.0) {
    const ladder = new THREE.Group();
    ladder.position.set(x, 0, z);
    ladder.rotation.y = rotY;

    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, metalness: 0.85, roughness: 0.18 });
    const railLength = depth + 1.2;

    // 양쪽 긴 강철 손잡이 레일
    [-0.35, 0.35].forEach(rx => {
      const railGeo = new THREE.CylinderGeometry(0.04, 0.04, railLength, 8);
      const rail = new THREE.Mesh(railGeo, metalMat);
      rail.position.set(rx, -(depth - 1.2) / 2, 0.15);
      ladder.add(rail);

      // 지상 상단 아치 손잡이
      const handleGeo = new THREE.TorusGeometry(0.2, 0.04, 8, 16, Math.PI);
      const handle = new THREE.Mesh(handleGeo, metalMat);
      handle.position.set(rx, 0.6, 0.05);
      handle.rotation.y = Math.PI / 2;
      ladder.add(handle);
    });

    // 6m 수심에 맞춘 10개의 발판 스텝
    const stepCount = 10;
    for (let i = 0; i < stepCount; i++) {
      const stepGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.7, 8);
      const step = new THREE.Mesh(stepGeo, metalMat);
      step.rotation.z = Math.PI / 2;
      step.position.set(0, -0.3 - i * 0.55, 0.15);
      ladder.add(step);
    }

    this.scene.add(ladder);
  }

  createDivingBoard(x, z) {
    const boardGroup = new THREE.Group();
    boardGroup.position.set(x, 0, z);

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
    const bGeo = new THREE.BoxGeometry(0.8, 0.8, 1.2);
    const b = new THREE.Mesh(bGeo, baseMat);
    b.position.set(0.6, 0.4, 0);
    boardGroup.add(b);

    const plankMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 });
    const plankGeo = new THREE.BoxGeometry(3.6, 0.14, 0.9);
    const plank = new THREE.Mesh(plankGeo, plankMat);
    plank.position.set(-0.9, 0.87, 0);
    plank.castShadow = true;
    boardGroup.add(plank);

    this.scene.add(boardGroup);
  }

  // ==========================================
  // 3D 워터 슬라이드 구조물 (Tower & Spiral Flume)
  // ==========================================
  initWaterSlide() {
    const tX = this.slideTowerPos.x;
    const tZ = this.slideTowerPos.z;
    const tY = this.slideTowerPos.topY;

    // 1. 거대한 출발 타워 (더 높고 웅장해진 16m 타워)
    const towerGroup = new THREE.Group();
    towerGroup.position.set(tX, 0, tZ);

    // 4개 강철 주기둥
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    [-2.2, 2.2].forEach(px => {
      [-2.2, 2.2].forEach(pz => {
        const pillarGeo = new THREE.CylinderGeometry(0.2, 0.25, tY, 8);
        const pillar = new THREE.Mesh(pillarGeo, steelMat);
        pillar.position.set(px, tY / 2, pz);
        pillar.castShadow = true;
        towerGroup.add(pillar);
      });
    });

    // 탑승 플랫폼 데크
    const platGeo = new THREE.BoxGeometry(5.6, 0.4, 5.6);
    const platMat = new THREE.MeshStandardMaterial({ color: 0x0284c7 });
    const plat = new THREE.Mesh(platGeo, platMat);
    plat.position.y = tY;
    plat.castShadow = true;
    towerGroup.add(plat);

    // 안전 난간
    const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15 });
    const railGeo = new THREE.BoxGeometry(5.4, 1.0, 0.1);
    [-2.6, 2.6].forEach(rz => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(0, tY + 0.6, rz);
      towerGroup.add(rail);
    });

    // 깃발
    const flagGeo = new THREE.ConeGeometry(0.7, 2.2, 3);
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xef4444 });
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(2.2, tY + 2.8, 2.2);
    towerGroup.add(flag);

    // 타워 사다리 / 계단 구조
    const ladderMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b });
    for (let h = 0.5; h < tY; h += 0.85) {
      const stepGeo = new THREE.BoxGeometry(1.8, 0.08, 0.35);
      const step = new THREE.Mesh(stepGeo, ladderMat);
      step.position.set(0, h, 2.3);
      towerGroup.add(step);
    }

    this.scene.add(towerGroup);

    // 2. 3D 곡선 롱 워터 슬라이드 수로 (16구간의 긴 스파이럴 및 코너링 트랙)
    this.slideCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tX, tY + 0.2, tZ),              // P0: 타워 탑승대 출발
      new THREE.Vector3(tX + 5, tY - 1.2, tZ + 2),       // P1: 완만한 초기 슬로프
      new THREE.Vector3(tX + 11, tY - 2.5, tZ - 1),      // P2: 북쪽 외곽 코너링
      new THREE.Vector3(-2, tY - 4.0, -17),             // P3: 북측 풀 상공 활강
      new THREE.Vector3(6, tY - 5.5, -15),              // P4: 북동쪽 고공 커브
      new THREE.Vector3(14, tY - 7.0, -9),              // P5: 동쪽 데크 상공 급커브
      new THREE.Vector3(16, tY - 8.5, -1),              // P6: 동쪽 파라솔 구역 상공
      new THREE.Vector3(12, tY - 10.0, 7),              // P7: 남동쪽 헤어핀 턴
      new THREE.Vector3(4, tY - 11.4, 10),              // P8: 남쪽 풀 외곽 가로지르기
      new THREE.Vector3(-4, tY - 12.6, 7),              // P9: 수면 근접 스위핑
      new THREE.Vector3(-11, tY - 13.6, 1),             // P10: 서쪽 루프 턴 진입
      new THREE.Vector3(-8, tY - 14.5, -5),             // P11: 내부 나선형 트위스트
      new THREE.Vector3(0, tY - 15.2, -2),              // P12: 풀 중앙 가로지르기
      new THREE.Vector3(6, 1.8, 2),                     // P13: 속도감 있는 어프로치
      new THREE.Vector3(2, 0.8, 5),                     // P14: 최종 하강 램프
      new THREE.Vector3(-2, 0.1, 5)                     // P15: 수영장 첨벙 다이빙 입수!
    ]);

    // 튜브 메쉬 생성 (길어진 트랙에 맞추어 260 세그먼트로 매끄럽게 렌더링)
    const tubeGeo = new THREE.TubeGeometry(this.slideCurve, 260, 1.15, 16, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    this.slideMesh = new THREE.Mesh(tubeGeo, tubeMat);
    this.slideMesh.castShadow = true;
    this.scene.add(this.slideMesh);

    // 튜브 지지대 기둥들 (Support struts)
    [0.08, 0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.78, 0.88, 0.94].forEach(t => {
      const p = this.slideCurve.getPointAt(t);
      if (p.y > 0.4) {
        const strutGeo = new THREE.CylinderGeometry(0.12, 0.15, p.y, 8);
        const strut = new THREE.Mesh(strutGeo, steelMat);
        strut.position.set(p.x, p.y / 2, p.z);
        strut.castShadow = true;
        this.scene.add(strut);
      }
    });
  }

  // ==========================================
  // 수영장에서 물놀이하는 3D 웨이들 디들
  // ==========================================
  initWaddleDees() {
    this.waddleDees = [];
    const count = 6;
    const tubeColors = [
      { outer: 0xef4444, inner: 0xffffff }, // 빨강/흰색
      { outer: 0x0ea5e9, inner: 0xfef08a }, // 파랑/노랑
      { outer: 0xf43f5e, inner: 0x67e8f9 }, // 핑크/민트
      { outer: 0x84cc16, inner: 0xffffff }, // 라임/흰색
      { outer: 0xa855f7, inner: 0xfde047 }, // 보라/황금
      { outer: 0xf97316, inner: 0x38bdf8 }  // 주황/하늘
    ];

    const spawns = [
      { x: -7, z: -4 }, { x: 7, z: -5 },
      { x: -4, z: 4 }, { x: 8, z: 2 },
      { x: 0, z: -1 }, { x: -8, z: 0 }
    ];

    for (let i = 0; i < count; i++) {
      const col = tubeColors[i % tubeColors.length];
      const pos = spawns[i];
      const deeGroup = this.create3DWaddleDee(col.outer, col.inner);
      deeGroup.position.set(pos.x, 0.15, pos.z);

      this.scene.add(deeGroup);
      this.waddleDees.push({
        mesh: deeGroup,
        baseX: pos.x,
        baseZ: pos.z,
        vx: (Math.random() - 0.5) * 0.02,
        vz: (Math.random() - 0.5) * 0.02,
        animTime: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.015
      });
    }

    // HUD에 현재 손님 인원 반영
    const countEl = document.getElementById('wp-waddle-count');
    if (countEl) countEl.textContent = `웨이들디 ${count}명`;
  }

  create3DWaddleDee(tubeColor, stripeColor) {
    const group = new THREE.Group();

    // 1. 도넛 물놀이 튜브 (Torus)
    const tubeGeo = new THREE.TorusGeometry(0.75, 0.28, 12, 24);
    const tubeMat = new THREE.MeshStandardMaterial({ color: tubeColor, roughness: 0.4 });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.y = 0;
    tube.castShadow = true;
    group.add(tube);

    // 2. 웨이들 디 본체 (둥근 오렌지빛 구)
    const bodyGeo = new THREE.SphereGeometry(0.55, 16, 16);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.35;
    body.castShadow = true;
    group.add(body);

    // 3. 얼굴 살구색 부분
    const faceGeo = new THREE.SphereGeometry(0.42, 12, 12);
    faceGeo.scale(1, 0.85, 0.5);
    const faceMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.7 });
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(0, 0.38, 0.32);
    group.add(face);

    // 4. 두 눈
    const eyeGeo = new THREE.SphereGeometry(0.08, 8, 8);
    eyeGeo.scale(0.6, 1.4, 0.4);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    [-0.14, 0.14].forEach(ex => {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.42, 0.52);
      group.add(eye);
    });

    // 5. 튜브에 얹은 귀여운 양 손
    const handGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const handMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa });
    [-0.55, 0.55].forEach(hx => {
      const hand = new THREE.Mesh(handGeo, handMat);
      hand.position.set(hx, 0.35, 0.3);
      group.add(hand);
    });

    return group;
  }

  // ==========================================
  // 1인칭 커비 양손 뷰모델 (FPS Kirby Hands)
  // ==========================================
  initFirstPersonHands() {
    this.handsGroup = new THREE.Group();
    this.camera.add(this.handsGroup);
    this.scene.add(this.camera);

    const handGeo = new THREE.SphereGeometry(0.18, 16, 16);
    const handMat = new THREE.MeshStandardMaterial({
      color: 0xff69b4,
      roughness: 0.4,
      metalness: 0.05
    });

    this.leftHand = new THREE.Mesh(handGeo, handMat);
    this.leftHand.position.set(-0.48, -0.36, -0.85);
    this.handsGroup.add(this.leftHand);

    this.rightHand = new THREE.Mesh(handGeo, handMat);
    this.rightHand.position.set(0.48, -0.36, -0.85);
    this.handsGroup.add(this.rightHand);
  }

  // ==========================================
  // 1인칭 마우스 조작 이벤트
  // ==========================================
  initControls() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.mouse.isDown = true;
      this.mouse.lastX = e.clientX;
      this.mouse.lastY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.mouse.isDown) return;
      const dx = e.clientX - this.mouse.lastX;
      const dy = e.clientY - this.mouse.lastY;
      this.mouse.lastX = e.clientX;
      this.mouse.lastY = e.clientY;

      // 시점 회전 (Yaw & Pitch)
      this.player.yaw -= dx * 0.004;
      this.player.pitch -= dy * 0.003;
      // 피치 상하 각도 제한 (-80도 ~ +80도)
      this.player.pitch = Math.max(-1.4, Math.min(1.4, this.player.pitch));
    });

    window.addEventListener('pointerup', () => {
      this.mouse.isDown = false;
    });
  }

  // 플레이어 위치 초기화
  resetPlayer() {
    this.player.x = 0;
    this.player.y = 1.7;
    this.player.z = 16;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = 0; // 수영장 정면 응시
    this.player.pitch = -0.05;
    this.player.isSwimming = false;
    this.player.isRidingSlide = false;
    this.player.slideProgress = 0;
  }

  // ==========================================
  // 메인 업데이트 루프 (물리, 이동, 수영, 슬라이드)
  // ==========================================
  update(keys) {
    this.waterTime += 0.03;

    // 1. 수면 웨이브 파동 애니메이션
    if (this.waterMesh) {
      const posAttr = this.waterMesh.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const u = posAttr.getX(i);
        const v = posAttr.getY(i);
        const z = Math.sin(u * 0.4 + this.waterTime) * 0.08 + Math.cos(v * 0.4 + this.waterTime * 0.8) * 0.06;
        posAttr.setZ(i, z);
      }
      posAttr.needsUpdate = true;
    }

    // 2. 웨이들 디 AI 및 튜브 둥둥 떠다니기
    this.waddleDees.forEach(dee => {
      dee.animTime += 0.04;
      dee.mesh.position.y = 0.15 + Math.sin(dee.animTime) * 0.08;
      dee.mesh.rotation.y += dee.rotSpeed;

      dee.mesh.position.x += dee.vx;
      dee.mesh.position.z += dee.vz;

      // 수영장 벽 충돌 반사
      if (dee.mesh.position.x < this.poolBounds.minX + 2 || dee.mesh.position.x > this.poolBounds.maxX - 2) {
        dee.vx *= -1;
      }
      if (dee.mesh.position.z < this.poolBounds.minZ + 2 || dee.mesh.position.z > this.poolBounds.maxZ - 2) {
        dee.vz *= -1;
      }
    });

    // 3. 워터 슬라이드 탑승 중일 때의 1인칭 카메라 이동
    if (this.player.isRidingSlide) {
      this.updateSlideRide();
      return;
    }

    // 1. 키보드 시점 회전 (좌우 방향키)
    if (keys['ArrowLeft']) this.player.yaw += 0.04;
    if (keys['ArrowRight']) this.player.yaw -= 0.04;

    // 2. 이동 입력 수집 (WASD 및 방향키 지원)
    let moveForward = 0;
    let moveRight = 0;
    if (keys['KeyW'] || keys['ArrowUp']) moveForward += 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveForward -= 1;
    if (keys['KeyA']) moveRight -= 1;
    if (keys['KeyD']) moveRight += 1;

    // 3. 수영 판정 (수심 6.0m 풀 구역 진입 확인)
    const inPoolArea = (
      this.player.x >= this.poolBounds.minX &&
      this.player.x <= this.poolBounds.maxX &&
      this.player.z >= this.poolBounds.minZ &&
      this.player.z <= this.poolBounds.maxZ
    );

    const prevSwimming = this.player.isSwimming;

    // 수영 상태 판정: 풀 영역 안에서 수면(0.4) 이하로 내려가면 입수 수영 모드 돌입
    if (inPoolArea && this.player.y <= 0.4) {
      this.player.isSwimming = true;
    } else if (!inPoolArea && this.player.y > 0.4) {
      this.player.isSwimming = false;
    }

    // 육지에서 수영장으로 첨벙 뛰어들었을 때의 입수 스플래시 효과
    if (!prevSwimming && this.player.isSwimming && !this.player.isRidingSlide) {
      this.triggerEntrySplash(this.player.x, this.player.z);
    }

    const currentSpeed = this.player.isSwimming ? 0.15 : this.player.speed;

    // 4. 1인칭 카메라 기준 전진/후진 및 좌우 스트레이프 방향 벡터 계산 (Three.js 좌표계 완벽 정합)
    // Three.js 카메라 forward 방향: (-sinY, -cosY)
    // Three.js 카메라 right 방향: (cosY, -sinY)
    if (moveForward !== 0 || moveRight !== 0) {
      const len = Math.hypot(moveForward, moveRight);
      const forwardNorm = moveForward / len;
      const rightNorm = moveRight / len;

      const sinY = Math.sin(this.player.yaw);
      const cosY = Math.cos(this.player.yaw);

      // 전진 방향과 좌우 스트레이프 방향을 합성하여 정확한 이동 방향 산출
      const dirX = (forwardNorm * -sinY) + (rightNorm * cosY);
      const dirZ = (forwardNorm * -cosY) + (rightNorm * -sinY);

      this.player.vx = dirX * currentSpeed;
      this.player.vz = dirZ * currentSpeed;
      this.player.walkTime += this.player.isSwimming ? 0.15 : 0.2;

      // 시선 방향(Pitch) 3D 수영 (수영 중 앞으로 전진 시: 내려다보면 잠수, 올려다보면 상승)
      if (this.player.isSwimming && moveForward > 0) {
        const pitchFactor = Math.sin(this.player.pitch);
        this.player.vy += pitchFactor * 0.045;
      }
    } else {
      this.player.vx *= this.player.isSwimming ? 0.82 : 0.75;
      this.player.vz *= this.player.isSwimming ? 0.82 : 0.75;
      if (Math.abs(this.player.vx) < 0.001) this.player.vx = 0;
      if (Math.abs(this.player.vz) < 0.001) this.player.vz = 0;
    }

    // 5. 점프 및 수영/잠수 부력 물리
    if (this.player.isSwimming) {
      // --- 수영 및 잠수 모드 ---
      const isDiving = keys['KeyC'] || keys['ShiftLeft'] || keys['ShiftRight'];
      if (isDiving) {
        // [C 또는 Shift] 깊은 수심으로 자유 잠수 (Dive down)
        this.player.vy = Math.max(-0.16, this.player.vy - 0.03);
      }

      // [Space] 수영 중 조작 (수중에서는 상승, 수면에서는 물 밖 점프/탈출)
      if (keys['Space']) {
        if (this.player.y < 0.1) {
          // 수중에서는 위로 힘차게 스트로크 상승
          this.player.vy = Math.min(0.18, this.player.vy + 0.038);
        } else {
          // 수면에서는 시원하게 점프 / 풀 밖으로 기어오르기
          keys['Space'] = false;
          this.player.vy = 0.26;
          if (window.soundEngine && window.soundEngine.playWaterSplash) {
            window.soundEngine.playWaterSplash();
          }

          // 가장자리 벽 근처에서 점프하면 수영장 데크 위로 탈출
          const nearEdge = (
            Math.abs(this.player.x) >= this.poolBounds.maxX - 1.2 ||
            Math.abs(this.player.z) >= this.poolBounds.maxZ - 1.2
          );
          if (nearEdge) {
            this.player.y = 1.7;
            this.player.isSwimming = false;
            this.player.isGrounded = true;
          }
        }
      }

      // 자연 부력 (자유롭게 떠있을 때 수면 y ≈ 0.22 로 서서히 떠오름)
      if (!isDiving && Math.sin(this.player.pitch) > -0.2) {
        if (this.player.y < 0.2) {
          this.player.vy += 0.006;
        } else if (this.player.y >= 0.2 && this.player.y <= 0.35) {
          // 수면에 안정적으로 떠서 둥둥 흔들림
          this.player.vy *= 0.5;
          this.player.y = 0.22 + Math.sin(this.waterTime * 2.8) * 0.04;
        }
      }

      // 수직 감쇠 및 이동
      this.player.vy *= 0.88;
      this.player.y += this.player.vy;

      // 6m 수심 바닥 도달 제한 (눈높이 최저 -5.3)
      if (this.player.y < -5.3) {
        this.player.y = -5.3;
        this.player.vy = 0;
      }
      if (this.player.y > 0.8) {
        this.player.y = 0.8;
      }

      // 수중 공기방울 생성
      if (this.player.y < -0.1 && Math.random() < 0.22) {
        this.spawnBubble();
      }

      // 가장자리 벽 부딪힘 & 데크 방향으로 헤엄치면 자연스럽게 지상으로 올라서기
      if (inPoolArea && this.player.y >= -0.6) {
        if (
          (this.player.x > this.poolBounds.maxX - 0.9 && this.player.vx > 0.04) ||
          (this.player.x < this.poolBounds.minX + 0.9 && this.player.vx < -0.04) ||
          (this.player.z > this.poolBounds.maxZ - 0.9 && this.player.vz > 0.04) ||
          (this.player.z < this.poolBounds.minZ + 0.9 && this.player.vz < -0.04)
        ) {
          this.player.y = 1.7;
          this.player.isSwimming = false;
          this.player.isGrounded = true;
        }
      }
    } else {
      // --- 육지 상태: 중력 및 점프 ---
      if (keys['Space'] && this.player.isGrounded) {
        keys['Space'] = false;
        this.player.vy = 0.28;
        this.player.isGrounded = false;
        if (window.soundEngine && window.soundEngine.playJump) {
          window.soundEngine.playJump();
        }
      }

      this.player.y += this.player.vy;
      this.player.vy -= 0.016; // 중력

      // 지면 착지
      const groundY = 1.7;
      if (this.player.y <= groundY && !inPoolArea) {
        this.player.y = groundY;
        this.player.vy = 0;
        this.player.isGrounded = true;
      }
    }

    // 위치 갱신 및 맵 바운더리 제한
    this.player.x += this.player.vx;
    this.player.z += this.player.vz;
    this.player.x = Math.max(-42, Math.min(42, this.player.x));
    this.player.z = Math.max(-42, Math.min(38, this.player.z));

    // 6. 1인칭 카메라 위치 및 회전 반영
    const headBob = (!this.player.isSwimming && (moveForward !== 0 || moveRight !== 0))
      ? Math.sin(this.player.walkTime * 2) * 0.06
      : 0;

    this.camera.position.set(this.player.x, this.player.y + headBob, this.player.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.player.yaw;
    this.camera.rotation.x = this.player.pitch;
    this.camera.rotation.z = 0;

    // 수중 / 수상 안개 및 조명 색상 동적 전환
    if (this.camera.position.y < 0) {
      // 수중 시야: 깊고 푸른 바닷속 느낌
      this.scene.fog.color.setHex(0x0284c7);
      this.scene.fog.density = 0.038;
      this.scene.background.setHex(0x0369a1);
    } else {
      // 수상 시야: 화창한 하늘
      this.scene.fog.color.setHex(0x70c5ff);
      this.scene.fog.density = 0.009;
      this.scene.background.setHex(0x70c5ff);
    }

    // 7. 1인칭 커비 양손 패들링/워킹 애니메이션
    if (this.leftHand && this.rightHand) {
      if (this.player.isSwimming) {
        // 수영 패들링
        const paddleL = Math.sin(this.player.walkTime * 2.5) * 0.12;
        const paddleR = Math.sin(this.player.walkTime * 2.5 + Math.PI) * 0.12;
        this.leftHand.position.set(-0.48, -0.32 + paddleL, -0.85);
        this.rightHand.position.set(0.48, -0.32 + paddleR, -0.85);
      } else {
        // 걷기 핸드 밥
        const armBobL = Math.sin(this.player.walkTime) * 0.04;
        const armBobR = -armBobL;
        this.leftHand.position.set(-0.48, -0.36 + armBobL, -0.85);
        this.rightHand.position.set(0.48, -0.36 + armBobR, -0.85);
      }
    }

    // 파티클 & 스플래시 효과 갱신
    this.updateParticles();

    // 8. 상호작용 검사 (사다리, 타워, 슬라이드 탑승, 마을 복귀)
    this.checkInteractions(keys);

    // 9. 평화 구역 공격 차단 (수영 중 잠수 키인 C는 제외)
    const attackKeys = this.player.isSwimming ? ['KeyJ', 'KeyZ', 'KeyX', 'KeyL'] : ['KeyJ', 'KeyZ', 'KeyX', 'KeyL', 'KeyC'];
    for (const ak of attackKeys) {
      if (keys[ak]) {
        keys[ak] = false;
        this.showPeaceAlert();
      }
    }

    if (this.peaceAlertTimer > 0) {
      this.peaceAlertTimer--;
    }

    // HUD 상호작용 툴팁 및 평화 구역 경고 배너 업데이트
    const promptEl = document.getElementById('wp-prompt');
    const promptTextEl = document.getElementById('wp-prompt-text');
    if (promptEl && promptTextEl) {
      if (this.interactionPrompt) {
        promptEl.style.display = 'block';
        promptTextEl.textContent = this.interactionPrompt;
      } else {
        promptEl.style.display = 'none';
      }
    }

    const alertEl = document.getElementById('wp-alert');
    if (alertEl) {
      alertEl.style.display = (this.peaceAlertTimer > 0) ? 'block' : 'none';
    }
  }

  // ==========================================
  // 상호작용 (수영장 사다리, 슬라이드 타워, 슬라이드 탑승, 마을 복귀)
  // ==========================================
  checkInteractions(keys) {
    this.interactionPrompt = '';

    // 0. 수영장 사다리 상호작용 (동쪽 x: 14.8, z: -2 / 서쪽 x: -14.8, z: 4)
    const distLadderEast = Math.hypot(this.player.x - 14.6, this.player.z - (-2));
    const distLadderWest = Math.hypot(this.player.x - (-14.6), this.player.z - 4);

    if (distLadderEast < 2.6) {
      this.interactionPrompt = '[E] 🪜 수영장 사다리 타고 올라가기';
      if (keys['KeyE'] || keys['Enter'] || keys['Space']) {
        keys['KeyE'] = false;
        keys['Enter'] = false;
        keys['Space'] = false;
        this.player.x = 16.0;
        this.player.y = 1.7;
        this.player.z = -2;
        this.player.isSwimming = false;
        this.player.isGrounded = true;
        if (window.soundEngine && window.soundEngine.playJump) window.soundEngine.playJump();
        return;
      }
    }

    if (distLadderWest < 2.6) {
      this.interactionPrompt = '[E] 🪜 수영장 사다리 타고 올라가기';
      if (keys['KeyE'] || keys['Enter'] || keys['Space']) {
        keys['KeyE'] = false;
        keys['Enter'] = false;
        keys['Space'] = false;
        this.player.x = -16.0;
        this.player.y = 1.7;
        this.player.z = 4;
        this.player.isSwimming = false;
        this.player.isGrounded = true;
        if (window.soundEngine && window.soundEngine.playJump) window.soundEngine.playJump();
        return;
      }
    }

    // 1. 슬라이드 타워 지상 계단 -> 꼭대기 플랫폼 이동
    const distTowerBase = Math.hypot(this.player.x - this.slideTowerPos.x, this.player.z - (this.slideTowerPos.z + 2.5));
    if (distTowerBase < 3.2 && this.player.y < 5) {
      this.interactionPrompt = '[E 또는 Space] 🌊 워터 슬라이드 탑승대로 올라가기!';
      if (keys['KeyE'] || keys['Enter'] || keys['Space']) {
        keys['KeyE'] = false;
        keys['Enter'] = false;
        keys['Space'] = false;
        this.player.x = this.slideTowerPos.x;
        this.player.y = this.slideTowerPos.topY + 1.2;
        this.player.z = this.slideTowerPos.z;
        this.player.yaw = Math.PI / 2;
        if (window.soundEngine && window.soundEngine.playJump) {
          window.soundEngine.playJump();
        }
        return;
      }
    }

    // 2. 타워 상단 슬라이드 입구 탑승
    const distSlideStart = Math.hypot(this.player.x - this.slideTowerPos.x, this.player.z - this.slideTowerPos.z);
    if (distSlideStart < 3.0 && this.player.y >= this.slideTowerPos.topY) {
      this.interactionPrompt = '[E 또는 Space] 🎢 짜릿한 3D 워터 슬라이드 출발!';
      if (keys['KeyE'] || keys['Enter'] || keys['Space']) {
        keys['KeyE'] = false;
        keys['Enter'] = false;
        keys['Space'] = false;
        this.startSlideRide();
        return;
      }
    }

    // 2-1. 타워 상단에서 지상으로 내려가기
    if (this.player.y >= this.slideTowerPos.topY && distSlideStart >= 2.5) {
      this.interactionPrompt = '[E] 🪜 지상으로 내려가기';
      if (keys['KeyE'] || keys['Enter']) {
        keys['KeyE'] = false;
        keys['Enter'] = false;
        this.player.x = this.slideTowerPos.x;
        this.player.y = 1.7;
        this.player.z = this.slideTowerPos.z + 3.5;
        return;
      }
    }

    // 3. 마을 복귀 아치 게이트
    const distExit = Math.hypot(this.player.x, this.player.z - 23);
    if (distExit < 3.5) {
      this.interactionPrompt = '[E 또는 ESC] 🚪 마을로 돌아가기';
      if (keys['KeyE'] || keys['Enter']) {
        keys['KeyE'] = false;
        keys['Enter'] = false;
        this.game.enterTown();
        return;
      }
    }
  }

  // ==========================================
  // 1인칭 워터 슬라이드 탑승 시뮬레이션
  // ==========================================
  startSlideRide() {
    this.player.isRidingSlide = true;
    this.player.slideProgress = 0;
    this.player.slideSpeed = 0.0016; // 여유롭고 부드러운 시작 속도
    if (window.soundEngine && window.soundEngine.playJump) {
      window.soundEngine.playJump();
    }
    this.game.showSpeech('워터 슬라이드', '우와아아~! 신나게 미끄러진다~!');
  }

  updateSlideRide() {
    // 슬라이드 가속도 적용 (속도를 줄여 주변 경치를 감상하며 즐길 수 있는 쾌적한 속도)
    this.player.slideSpeed = Math.min(0.0034, this.player.slideSpeed + 0.000008);
    this.player.slideProgress += this.player.slideSpeed;

    const t = Math.min(0.999, this.player.slideProgress);
    const pt = this.slideCurve.getPointAt(t);
    const nextPt = this.slideCurve.getPointAt(Math.min(1.0, t + 0.012));

    // 카메라를 슬라이드 탑승 위치에 고정
    this.camera.position.set(pt.x, pt.y + 0.6, pt.z);
    this.camera.lookAt(nextPt.x, nextPt.y + 0.5, nextPt.z);

    // 커브 턴 시 자연스러운 좌우 카메라 뱅킹
    const bank = Math.sin(t * Math.PI * 6) * 0.22;
    this.camera.rotation.z = bank;

    // 1인칭 만세 손 애니메이션 (흥겨운 흔들림)
    if (this.leftHand && this.rightHand) {
      this.leftHand.position.set(-0.35, 0.25 + Math.sin(t * 30) * 0.08, -0.65);
      this.rightHand.position.set(0.35, 0.25 + Math.sin(t * 30 + 1) * 0.08, -0.65);
    }

    // 슬라이드 끝 도착 -> 6m 깊은 수영장으로 시원하게 첨벙 다이빙 입수!
    if (this.player.slideProgress >= 1) {
      this.player.isRidingSlide = false;
      this.player.slideProgress = 0;
      this.player.x = -2;
      this.player.y = -0.7; // 물속으로 깊게 다이빙!
      this.player.z = 5;
      this.player.vy = -0.15; // 다이빙 관성
      this.player.yaw = 0;
      this.player.pitch = -0.05;
      this.player.isSwimming = true;

      // 웅장한 물보라 폭발 효과 & 첨벙 사운드 & 화면 물방울 튀김
      this.triggerBigSplash(-2, 0, 5);
      this.game.showSpeech('🌊 쿠구궁~ 첨~벙!! 🌊', '엄청난 물보라를 뿜어내며 6m 깊은 풀장으로 완벽 다이빙 입수!');
    }
  }

  // ==========================================
  // 워터 슬라이드 거대 스플래시 & 일반 입수 스플래시
  // ==========================================
  triggerBigSplash(x, y, z) {
    if (window.soundEngine && window.soundEngine.playBigWaterSplash) {
      window.soundEngine.playBigWaterSplash();
    } else if (window.soundEngine && window.soundEngine.playWaterSplash) {
      window.soundEngine.playWaterSplash();
    }

    // 1. 3D 물보라 물기둥 & 물방울 파티클 (65개 사방 분출)
    const splashMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88
    });
    const dropletGeo = new THREE.SphereGeometry(0.12, 6, 6);

    for (let i = 0; i < 65; i++) {
      const drop = new THREE.Mesh(dropletGeo, splashMat);
      drop.position.set(
        x + (Math.random() - 0.5) * 0.9,
        y + 0.15,
        z + (Math.random() - 0.5) * 0.9
      );
      this.scene.add(drop);

      const angle = Math.random() * Math.PI * 2;
      const spread = 0.08 + Math.random() * 0.38;
      const upSpeed = 0.22 + Math.random() * 0.42;

      this.sprayParticles.push({
        mesh: drop,
        vx: Math.cos(angle) * spread,
        vy: upSpeed,
        vz: Math.sin(angle) * spread,
        life: 1.0,
        decay: 0.016 + Math.random() * 0.012
      });
    }

    // 2. 수면 원형 파동 링 (Ripple Rings 3중 파동)
    for (let r = 0; r < 3; r++) {
      const ringGeo = new THREE.RingGeometry(0.3, 0.65, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.03, z);
      this.scene.add(ring);

      this.rippleRings.push({
        mesh: ring,
        radius: 0.4,
        maxRadius: 7.2 + r * 1.6,
        growth: 0.08 + r * 0.03,
        opacity: 0.9,
        delay: r * 8
      });
    }

    // 3. 1인칭 화면 물방울 튀김 이펙트 (Screen Splash Overlay)
    this.screenSplashAlpha = 1.0;
    this.screenSplashDrops = [];
    for (let i = 0; i < 32; i++) {
      this.screenSplashDrops.push({
        x: Math.random() * 1000,
        y: Math.random() * 550,
        r: 6 + Math.random() * 18,
        speed: 1.0 + Math.random() * 3.5,
        wobble: Math.random() * Math.PI * 2,
        alpha: 0.7 + Math.random() * 0.3
      });
    }
  }

  triggerEntrySplash(x, z) {
    if (window.soundEngine && window.soundEngine.playWaterSplash) {
      window.soundEngine.playWaterSplash();
    }

    const splashMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85
    });
    const dropletGeo = new THREE.SphereGeometry(0.09, 6, 6);

    for (let i = 0; i < 24; i++) {
      const drop = new THREE.Mesh(dropletGeo, splashMat);
      drop.position.set(x, 0.1, z);
      this.scene.add(drop);

      const angle = Math.random() * Math.PI * 2;
      const spread = 0.05 + Math.random() * 0.22;

      this.sprayParticles.push({
        mesh: drop,
        vx: Math.cos(angle) * spread,
        vy: 0.14 + Math.random() * 0.24,
        vz: Math.sin(angle) * spread,
        life: 1.0,
        decay: 0.02 + Math.random() * 0.015
      });
    }

    const ringGeo = new THREE.RingGeometry(0.2, 0.45, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.03, z);
    this.scene.add(ring);

    this.rippleRings.push({
      mesh: ring,
      radius: 0.3,
      maxRadius: 3.8,
      growth: 0.07,
      opacity: 0.75,
      delay: 0
    });

    this.screenSplashAlpha = Math.max(this.screenSplashAlpha, 0.55);
    for (let i = 0; i < 10; i++) {
      this.screenSplashDrops.push({
        x: Math.random() * 1000,
        y: Math.random() * 500,
        r: 4 + Math.random() * 12,
        speed: 1.2 + Math.random() * 2.2,
        wobble: Math.random() * Math.PI * 2,
        alpha: 0.65
      });
    }
  }

  spawnBubble() {
    if (this.bubbleParticles.length > 25) return;
    const geo = new THREE.SphereGeometry(0.05 + Math.random() * 0.04, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      this.player.x + (Math.random() - 0.5) * 0.6,
      this.player.y - 0.2 + (Math.random() - 0.5) * 0.3,
      this.player.z + (Math.random() - 0.5) * 0.6
    );
    this.scene.add(mesh);
    this.bubbleParticles.push({
      mesh,
      vy: 0.03 + Math.random() * 0.035,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.1 + Math.random() * 0.1
    });
  }

  updateParticles() {
    // 1. 물방울 튀김 파티클 갱신
    for (let i = this.sprayParticles.length - 1; i >= 0; i--) {
      const p = this.sprayParticles[i];
      p.mesh.position.x += p.vx;
      p.mesh.position.y += p.vy;
      p.mesh.position.z += p.vz;
      p.vy -= 0.016; // 중력
      p.life -= p.decay;
      p.mesh.material.opacity = Math.max(0, p.life * 0.88);

      if (p.life <= 0 || p.mesh.position.y <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.sprayParticles.splice(i, 1);
      }
    }

    // 2. 수면 원형 파동 링 갱신
    for (let i = this.rippleRings.length - 1; i >= 0; i--) {
      const r = this.rippleRings[i];
      if (r.delay > 0) {
        r.delay--;
        continue;
      }
      r.radius += r.growth;
      const progress = r.radius / r.maxRadius;
      r.mesh.scale.set(r.radius, r.radius, 1);
      r.mesh.material.opacity = Math.max(0, r.opacity * (1 - progress));

      if (progress >= 1.0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.rippleRings.splice(i, 1);
      }
    }

    // 3. 수중 공기방울 갱신
    for (let i = this.bubbleParticles.length - 1; i >= 0; i--) {
      const b = this.bubbleParticles[i];
      b.mesh.position.y += b.vy;
      b.wobble += b.wobbleSpeed;
      b.mesh.position.x += Math.sin(b.wobble) * 0.012;

      // 수면(y >= 0)에 도달하면 퐁~ 터짐
      if (b.mesh.position.y >= 0) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        this.bubbleParticles.splice(i, 1);
      }
    }

    // 4. 화면 물방울 튀김 오버레이 갱신
    if (this.screenSplashAlpha > 0) {
      this.screenSplashAlpha = Math.max(0, this.screenSplashAlpha - 0.012);
      for (let i = 0; i < this.screenSplashDrops.length; i++) {
        const d = this.screenSplashDrops[i];
        d.y += d.speed;
        d.wobble += 0.05;
        d.x += Math.sin(d.wobble) * 0.3;
      }
    }
  }

  // ==========================================
  // 화면 물방울 튐 2D 오버레이 렌더링
  // ==========================================
  drawScreenSplashOverlay() {
    if (!this.splashCtx || !this.splashCanvas) return;
    this.splashCtx.clearRect(0, 0, 1000, 625);

    if (this.screenSplashAlpha <= 0) return;

    const ctx = this.splashCtx;
    ctx.save();
    ctx.globalAlpha = this.screenSplashAlpha;

    // 1. 화면 테두리 시원한 물보라 비네트 (Radial Splash Vignette)
    const grad = ctx.createRadialGradient(500, 312, 180, 500, 312, 600);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.16)');
    grad.addColorStop(1, 'rgba(14, 165, 233, 0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1000, 625);

    // 2. 화면 렌즈에 튄 생생한 입체 물방울들 (Water Droplets on Lens)
    for (const d of this.screenSplashDrops) {
      if (d.y > 635) continue;
      // 물방울 그림자/외곽선
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 132, 199, 0.35)';
      ctx.fill();

      // 물방울 본체 (반투명 밝은 청록)
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * 0.9, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.6)';
      ctx.fill();

      // 물방울 반사 하이라이트 (Glossy Glint)
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fill();

      // 물방울 아래쪽 굴절광
      ctx.beginPath();
      ctx.arc(d.x + d.r * 0.2, d.y + d.r * 0.2, d.r * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.fill();
    }

    ctx.restore();
  }

  showPeaceAlert() {
    this.peaceAlertTimer = 70;
    if (window.soundEngine && window.soundEngine.playWaterSplash) {
      window.soundEngine.playWaterSplash();
    }
  }

  // ==========================================
  // 렌더링
  // ==========================================
  draw() {
    this.renderer.render(this.scene, this.camera);
    this.drawScreenSplashOverlay();
  }
}

window.Waterpark3DScene = Waterpark3DScene;
