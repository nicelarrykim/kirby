// Waddle Dee Town (Bird's Eye / Top-down View) Engine for Kirby Agent 1

class TownScene {
  constructor(game) {
    this.game = game;
    this.width = 1500;
    this.height = 1000;

    // 마을 내 커비 탑뷰 위치
    this.kirby = {
      x: 700,
      y: 520,
      radius: 20,
      vx: 0,
      vy: 0,
      speed: 4.5,
      dir: 1, // 1: 우, -1: 좌
      animTime: 0,
      isSwimming: false
    };

    // 카메라
    this.camera = {
      x: 0,
      y: 0,
      width: 1000,
      height: 625
    };

    // 3D 워터파크 시뮬레이터 입장관 건물
    this.waterparkBuilding = {
      x: 150,
      y: 440,
      w: 140,
      h: 115,
      doorX: 220,
      doorY: 535
    };

    // 웨이들 디 주민들 (구출된 수에 비례하여 마을에 스폰)
    this.villagers = [];
    this.initVillagers();

    // 상호작용 가능한 문 4개 (테스트 포탈, 노말 모드, 엑스트라 모드, 비스트의 해방)
    this.doors = [
      {
        id: 'test_portal',
        name: '🧪 테스트 포탈',
        x: 335,
        y: 110,
        width: 90,
        height: 110,
        color: '#06b6d4',
        glow: '#67e8f9',
        desc: '원하는 스테이지 자유 이동 (보상 반입 불가)'
      },
      {
        id: 'normal',
        name: '노말 모드 문',
        x: 520,
        y: 110,
        width: 90,
        height: 110,
        color: '#22c55e',
        glow: '#86efac',
        desc: '평화로운 정통 모험으로 떠납니다.'
      },
      {
        id: 'extra',
        name: '엑스트라 모드 문',
        x: 705,
        y: 110,
        width: 90,
        height: 110,
        color: '#ef4444',
        glow: '#fca5a5',
        desc: '강화된 몬스터와 보스의 맹독 패턴에 도전합니다!'
      },
      {
        id: 'beast',
        name: '비스트의 해방 문',
        x: 890,
        y: 110,
        width: 90,
        height: 110,
        color: '#a855f7',
        glow: '#d8b4fe',
        desc: '야성의 본능이 깨어나는 미지의 시련 (준비중)'
      }
    ];

    this.nearInteractable = null;
    this.promptText = '';
  }

  initVillagers() {
    this.villagers = [];
    const count = Math.min(25, Math.max(3, Math.floor(window.gameState.waddleDeeCount / 2)));
    for (let i = 0; i < count; i++) {
      this.villagers.push({
        x: 420 + Math.random() * 630,
        y: 300 + Math.random() * 450,
        radius: 16,
        vx: (Math.random() - 0.5) * 1.5,
        vy: (Math.random() - 0.5) * 1.5,
        changeTimer: Math.floor(Math.random() * 120),
        cheerAnim: Math.random() * Math.PI * 2
      });
    }
  }

  update(keys) {
    // 커비 탑다운 이동
    let dx = 0;
    let dy = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) dx -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) dx += 1;
    if (keys['ArrowUp'] || keys['KeyW']) dy -= 1;
    if (keys['ArrowDown'] || keys['KeyS']) dy += 1;

    if (dx !== 0 && dy !== 0) {
      dx *= 0.7071;
      dy *= 0.7071;
    }

    this.kirby.vx = dx * this.kirby.speed;
    this.kirby.vy = dy * this.kirby.speed;

    if (dx < 0) this.kirby.dir = -1;
    if (dx > 0) this.kirby.dir = 1;

    if (dx !== 0 || dy !== 0) {
      this.kirby.animTime += 0.25;
    }

    this.kirby.x = Math.max(60, Math.min(this.width - 60, this.kirby.x + this.kirby.vx));
    this.kirby.y = Math.max(120, Math.min(this.height - 60, this.kirby.y + this.kirby.vy));

    // 카메라 추적 (부드러운 러프)
    const targetCamX = this.kirby.x - this.camera.width / 2;
    const targetCamY = this.kirby.y - this.camera.height / 2;
    this.camera.x += (targetCamX - this.camera.x) * 0.1;
    this.camera.y += (targetCamY - this.camera.y) * 0.1;
    this.camera.x = Math.max(0, Math.min(this.width - this.camera.width, this.camera.x));
    this.camera.y = Math.max(0, Math.min(this.height - this.camera.height, this.camera.y));

    // 웨이들 디 주민들 AI
    this.villagers.forEach(v => {
      v.changeTimer--;
      if (v.changeTimer <= 0) {
        v.vx = (Math.random() - 0.5) * 1.5;
        v.vy = (Math.random() - 0.5) * 1.5;
        v.changeTimer = 80 + Math.floor(Math.random() * 140);
      }
      v.x = Math.max(150, Math.min(this.width - 150, v.x + v.vx));
      v.y = Math.max(250, Math.min(this.height - 150, v.y + v.vy));
      v.cheerAnim += 0.1;
    });

    // 인터랙션 검사
    this.checkInteractions(keys);
  }

  checkInteractions(keys) {
    this.nearInteractable = null;
    this.promptText = '';

    // 0. 3D 워터파크 시뮬레이터 입장 검사
    const distWp = Math.hypot(this.kirby.x - this.waterparkBuilding.doorX, this.kirby.y - this.waterparkBuilding.doorY);
    if (distWp < 75) {
      this.nearInteractable = { type: 'facility', id: 'waterpark3d' };
      this.promptText = '[E 또는 클릭] 🌊 3D 워터파크 시뮬레이터 입장하기!';
      if (keys['KeyE'] || keys['Space'] || keys['Enter']) {
        keys['KeyE'] = false;
        keys['Space'] = false;
        keys['Enter'] = false;
        this.game.enterWaterPark();
        return;
      }
    }

    // 1. 문 3개 검사
    for (const door of this.doors) {
      const dist = Math.hypot((this.kirby.x) - (door.x + door.width / 2), (this.kirby.y) - (door.y + door.height / 2));
      if (dist < 65) {
        this.nearInteractable = { type: 'door', data: door };
        this.promptText = `[E 또는 클릭] ${door.name} 입장`;
        if (keys['KeyE'] || keys['Space'] || keys['Enter']) {
          keys['KeyE'] = false;
          keys['Space'] = false;
          keys['Enter'] = false;
          this.interactWithDoor(door);
        }
        return;
      }
    }

    // 2. 무기 상점 검사 (웨이들디 5명 이상 해금)
    const weaponShopPos = { x: 220, y: 260 };
    const distShop = Math.hypot(this.kirby.x - weaponShopPos.x, this.kirby.y - weaponShopPos.y);
    if (distShop < 80) {
      if (window.gameState.isFacilityUnlocked('weapon_shop')) {
        this.nearInteractable = { type: 'facility', id: 'weapon_shop' };
        this.promptText = '[E 또는 클릭] 무기상점: 능력 무료 교체하기';
        if (keys['KeyE'] || keys['Space'] || keys['Enter']) {
          keys['KeyE'] = false;
          keys['Space'] = false;
          keys['Enter'] = false;
          this.game.openWeaponShop();
        }
      } else {
        this.promptText = '무기상점 (공사중 - 웨이들 디 5명 필요)';
      }
      return;
    }

    // 3. 레스토랑 검사 (40명)
    const restaurantPos = { x: 220, y: 750 };
    if (Math.hypot(this.kirby.x - restaurantPos.x, this.kirby.y - restaurantPos.y) < 80) {
      if (window.gameState.isFacilityUnlocked('restaurant')) {
        this.promptText = '[E] 레스토랑: 체력 완전 회복 & 🍅 맥시멈 토마토 구매!';
        if (keys['KeyE'] || keys['Space']) {
          keys['KeyE'] = false;
          window.gameState.kirbyHp = window.gameState.kirbyMaxHp;
          if (typeof window.gameState.tomatoCount !== 'number') window.gameState.tomatoCount = 0;
          if (window.gameState.tomatoCount < 5) {
            window.gameState.tomatoCount++;
            window.soundEngine.playWaddleRescue();
            this.game.showSpeech('셰프 웨이들 디', `어서오세요! 체력 완전 회복 완료!\n모험용 🍅 맥시멈 토마토를 구입했습니다! (현재 ${window.gameState.tomatoCount}/5개 보유, 모험 중 [V] 키로 사용)`);
          } else {
            window.soundEngine.playWaddleRescue();
            this.game.showSpeech('셰프 웨이들 디', `체력 완전 회복 완료!\n(🍅 맥시멈 토마토는 이미 최대 수량(5개)을 보유 중입니다! [V] 키로 사용하세요!)`);
          }
          if (this.game.updateHUD) this.game.updateHUD();
          window.gameState.save();
        }
      } else {
        this.promptText = '레스토랑 (공사중 - 웨이들 디 40명 필요)';
      }
      return;
    }

    // 4. 콜로세움 입장 검사 (웨이들 디 50명 이상 해금)
    const colosseumPos = { x: 1220, y: 500 };
    if (Math.hypot(this.kirby.x - colosseumPos.x, this.kirby.y - colosseumPos.y) < 85) {
      if (window.gameState.isFacilityUnlocked('colosseum')) {
        this.nearInteractable = { type: 'facility', id: 'colosseum' };
        this.promptText = '[E 또는 클릭] 🏟️ 콜로세움: 보스 토너먼트 입장하기!';
        if (keys['KeyE'] || keys['Space'] || keys['Enter']) {
          keys['KeyE'] = false;
          keys['Space'] = false;
          keys['Enter'] = false;
          this.game.openColosseum();
        }
      } else {
        this.promptText = '콜로세움 (공사중 - 웨이들 디 50명 필요)';
      }
      return;
    }

    // 5. 기타 시설 팻말 인터랙션 (수영장은 직접 입수/슬라이드 상호작용으로 대체)
    const otherFacilities = [
      { id: 'gyeongbokgung', name: '경복궁', x: 1180, y: 260, req: 65 },
      { id: 'minigame', name: '미니게임', x: 1120, y: 750, req: 80 },
      { id: 'warrior_road', name: '전사의 길', x: 700, y: 820, req: 100 },
      { id: 'golden_statue', name: '커비 황금동상', x: 700, y: 480, req: 200 }
    ];

    for (const fac of otherFacilities) {
      if (Math.hypot(this.kirby.x - fac.x, this.kirby.y - fac.y) < 80) {
        const unlocked = window.gameState.isFacilityUnlocked(fac.id);
        this.promptText = unlocked
          ? `${fac.name} (완성됨! 축하합니다)`
          : `${fac.name} (공사중 - 웨이들 디 ${fac.req}명 필요)`;
        return;
      }
    }
  }

  interactWithDoor(door) {
    window.soundEngine.playWarp();
    if (door.id === 'test_portal') {
      this.game.openTestPortal();
      return;
    }
    if (door.id === 'beast') {
      this.game.showSpeech('차원의 문', '비스트의 해방 모드는 아직 잠겨 있습니다. 추후 업데이트 예정!');
      return;
    }
    // 노말 또는 엑스트라 모드 설정 후 스테이지 선택 모달 팝업
    window.gameState.currentMode = door.id;
    this.game.openStageSelect();
  }

  draw(ctx) {
    const cx = this.camera.x;
    const cy = this.camera.y;

    // 1. 조감도 바닥 (부드러운 잔디 및 흙길 광장)
    ctx.fillStyle = '#68b04d';
    ctx.fillRect(0, 0, this.camera.width, this.camera.height);

    // 잔디 체크무늬 패턴
    ctx.save();
    ctx.translate(-cx, -cy);

    ctx.fillStyle = '#5fa444';
    for (let x = 0; x < this.width; x += 64) {
      for (let y = 0; y < this.height; y += 64) {
        if ((x / 64 + y / 64) % 2 === 0) {
          ctx.fillRect(x, y, 64, 64);
        }
      }
    }

    // 자갈/흙길 도로망
    ctx.fillStyle = '#deb887';
    // 중앙 광장
    ctx.beginPath();
    ctx.arc(700, 480, 160, 0, Math.PI * 2);
    ctx.fill();

    // 북쪽 문으로 이어지는 중앙 대로
    ctx.fillRect(320, 160, 680, 320);
    // 동서 횡단 도로
    ctx.fillRect(150, 450, 1200, 70);
    // 북서/북동 골목길
    ctx.fillRect(200, 240, 440, 50);
    ctx.fillRect(760, 240, 440, 50);
    // 남부 연결로
    ctx.fillRect(660, 480, 80, 360);

    // 돌 테두리
    ctx.strokeStyle = '#c29a65';
    ctx.lineWidth = 4;
    ctx.strokeRect(320, 160, 680, 320);
    ctx.strokeRect(150, 450, 1200, 70);

    // 2. 북쪽 성벽 및 차원문들 그리기
    this.drawTownGateAndDoors(ctx);

    // 3. 해금 시설들 조감도 렌더링
    this.drawFacilities(ctx);

    // 4. 주민 웨이들 디 렌더링
    this.villagers.forEach(v => {
      this.drawVillager(ctx, v);
    });

    // 5. 커비 탑뷰 렌더링
    this.drawTopDownKirby(ctx);

    ctx.restore();

    // 6. 상호작용 툴팁 HUD (화면 상단으로 이동)
    if (this.promptText) {
      ctx.save();
      ctx.font = 'bold 18px "Jua", sans-serif';
      const textWidth = ctx.measureText(this.promptText).width;
      const px = this.camera.width / 2;
      const py = 76;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = '#ffe600';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(px - textWidth / 2 - 16, py - 22, textWidth + 32, 40, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(this.promptText, px, py + 5);
      ctx.restore();
    }

    // 7. 수영장 공격 금지 알림 팝업 HUD (요구사항: 수영장에서는 공격은 불가능하다)
    if (this.noAttackAlertTimer > 0) {
      ctx.save();
      ctx.font = 'bold 18px "Jua", sans-serif';
      const alertMsg = '🚫 수영장에서는 공격할 수 없습니다 (평화 구역 🏊)';
      const textWidth = ctx.measureText(alertMsg).width;
      const px = this.camera.width / 2;
      const py = this.promptText ? 125 : 76;

      ctx.fillStyle = 'rgba(220, 38, 38, 0.95)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(px - textWidth / 2 - 18, py - 22, textWidth + 36, 40, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(alertMsg, px, py + 5);
      ctx.restore();
    }
  }

  drawTownGateAndDoors(ctx) {
    // 웅장한 아치 성벽 (테스트 포탈 포함 4개 문)
    ctx.fillStyle = '#475569';
    ctx.fillRect(280, 40, 760, 90);
    ctx.fillStyle = '#334155';
    for (let x = 280; x < 1040; x += 40) {
      ctx.fillRect(x, 25, 25, 20); // 성벽 흉벽
    }

    // 문 4개 렌더링
    this.doors.forEach(door => {
      ctx.save();
      // 아치 문 틀
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = door.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(door.x, door.y, door.width, door.height, [45, 45, 0, 0]);
      ctx.fill();
      ctx.stroke();

      // 포털 소용돌이 이펙트
      const time = Date.now() * 0.003;
      const cx = door.x + door.width / 2;
      const cy = door.y + door.height / 2 + 10;

      const grad = ctx.createRadialGradient(cx, cy, 5, cx, cy, 35);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, door.color);
      grad.addColorStop(1, '#000000');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.fill();

      // 문 상단 현판 명패
      ctx.fillStyle = door.color;
      ctx.font = 'bold 13px "Jua", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(door.name.replace(' 문', ''), cx, door.y - 8);

      ctx.restore();
    });
  }

  drawFacilities(ctx) {
    const facilities = window.gameState.getFacilities();

    // 1) 무기상점 (5명)
    const isWeaponOpen = window.gameState.isFacilityUnlocked('weapon_shop');
    this.drawBuilding(ctx, 160, 200, 130, 110, '#854d0e', '#a16207', '무기상점', '⚔️', isWeaponOpen);

    // 2) 3D 워터파크 시뮬레이터 입장관 (언제든 입장 가능!)
    this.drawWaterparkEntrance(ctx, 150, 440, 140, 115);

    // 3) 레스토랑 (40명)
    const isRestaurantOpen = window.gameState.isFacilityUnlocked('restaurant');
    this.drawBuilding(ctx, 150, 690, 140, 110, '#b91c1c', '#dc2626', '레스토랑', '🍅', isRestaurantOpen);

    // 4) 콜로세움 (50명)
    const isColosseumOpen = window.gameState.isFacilityUnlocked('colosseum');
    this.drawBuilding(ctx, 1150, 440, 150, 120, '#64748b', '#94a3b8', '콜로세움', '🏟️', isColosseumOpen);

    // 5) 경복궁 (65명)
    const isGyeongbokOpen = window.gameState.isFacilityUnlocked('gyeongbokgung');
    this.drawBuilding(ctx, 1120, 190, 160, 120, '#0f172a', '#1e3a8a', '경복궁', '🏯', isGyeongbokOpen);

    // 6) 미니게임존 (80명)
    const isMiniOpen = window.gameState.isFacilityUnlocked('minigame');
    this.drawBuilding(ctx, 1070, 690, 130, 110, '#d97706', '#f59e0b', '미니게임', '🎯', isMiniOpen);

    // 7) 전사의 길 (100명)
    const isWarriorOpen = window.gameState.isFacilityUnlocked('warrior_road');
    this.drawBuilding(ctx, 620, 780, 160, 100, '#4c1d95', '#7c3aed', '전사의 길', '🏆', isWarriorOpen);

    // 8) 커비 황금동상 (200명 - 중앙 분수 또는 동상)
    const isStatueOpen = window.gameState.isFacilityUnlocked('golden_statue');
    if (isStatueOpen) {
      // 거대한 황금 동상
      ctx.fillStyle = '#fbbf24';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(700, 470, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // 동상 받침대
      ctx.fillStyle = '#d97706';
      ctx.fillRect(660, 505, 80, 24);

      this.drawBuildingLabel(ctx, 700, 545, '커비 황금동상 (200명 달성!)', true);
    } else {
      // 평화로운 중앙 분수대
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(700, 480, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
      this.drawBuildingLabel(ctx, 700, 535, `웨이들 디 구출 (${window.gameState.waddleDeeCount}/200)`, false);
    }
  }

  drawBuilding(ctx, x, y, w, h, baseColor, roofColor, name, icon, isUnlocked) {
    if (!isUnlocked) {
      this.drawUnderConstruction(ctx, x, y, w, h, name);
      return;
    }

    ctx.save();
    // 건물 벽체
    ctx.fillStyle = baseColor;
    ctx.fillRect(x + 10, y + 25, w - 20, h - 25);

    // 지붕
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(x, y + 30);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x + w, y + 30);
    ctx.closePath();
    ctx.fill();

    // 문
    ctx.fillStyle = '#3e2723';
    ctx.fillRect(x + w / 2 - 16, y + h - 35, 32, 35);

    // 간판 아이콘
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(icon, x + w / 2, y + 45);

    this.drawBuildingLabel(ctx, x + w / 2, y + h + 18, name, true);
    ctx.restore();
  }

  drawUnderConstruction(ctx, x, y, w, h, name) {
    ctx.save();
    ctx.fillStyle = 'rgba(75, 85, 99, 0.45)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(x, y, w, h);
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 14px "Jua", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🚧 공사중', x + w / 2, y + h / 2 - 4);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px "Jua", sans-serif';
    ctx.fillText(name, x + w / 2, y + h / 2 + 16);
    ctx.restore();
  }

  drawBuildingLabel(ctx, x, y, text, isGold) {
    ctx.save();
    ctx.font = 'bold 14px "Jua", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isGold ? '#ffe600' : '#ffffff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  drawVillager(ctx, v) {
    ctx.save();
    ctx.translate(v.x, v.y + Math.sin(v.cheerAnim) * 2);

    // 웨이들 디 본체 (주황빛 타원)
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(0, 0, v.radius, v.radius * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 얼굴 살구색 부분
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.ellipse(0, 2, v.radius * 0.75, v.radius * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    // 두 눈
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(-4, 0, 2, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(4, 0, 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 노란 발
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.ellipse(-8, 12, 6, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(8, 12, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // --- 3D 워터파크 시뮬레이터 입장관 건물 렌더링 ---
  drawWaterparkEntrance(ctx, x, y, w, h) {
    ctx.save();
    // 1. 리조트 아치형 건물 외벽 (청량한 오션블루 그라데이션)
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(1, '#0369a1');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x, y + 20, w, h - 20, 16);
    ctx.fill();
    ctx.stroke();

    // 2. 상단 파도 모양 아치 지붕
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 26);
    ctx.quadraticCurveTo(x + w * 0.25, y - 6, x + w * 0.5, y + 14);
    ctx.quadraticCurveTo(x + w * 0.75, y - 6, x + w + 6, y + 26);
    ctx.lineTo(x + w, y + 36);
    ctx.lineTo(x, y + 36);
    ctx.closePath();
    ctx.fill();

    // 지붕 위 미니어처 워터 슬라이드 & 야자수 장식
    ctx.font = '28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌴 🌊 🐬', x + w / 2, y + 10);

    // 3. 유리 자동 회전문 (수영장 입구)
    const doorW = 54;
    const doorH = 50;
    const doorX = x + (w - doorW) / 2;
    const doorY = y + h - doorH;

    // 문 틀
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#ffe600';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(doorX, doorY, doorW, doorH, [12, 12, 0, 0]);
    ctx.fill();
    ctx.stroke();

    // 문 내부 수영장 푸른 물결 홀로그램
    const time = Date.now() * 0.003;
    const waterGrad = ctx.createLinearGradient(doorX, doorY, doorX, doorY + doorH);
    waterGrad.addColorStop(0, '#38bdf8');
    waterGrad.addColorStop(0.5, '#0ea5e9');
    waterGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(doorX + 4, doorY + 4, doorW - 8, doorH - 4);

    // 문 속 반짝이는 파동
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(doorX + doorW / 2, doorY + doorH / 2 + Math.sin(time) * 4, 12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px "Jua", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('3D 입장', doorX + doorW / 2, doorY + doorH - 12);

    // 4. 전면 간판
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x + 10, y + 34, w - 20, 24, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 13px "Jua", sans-serif';
    ctx.fillText('🌊 워터파크 (3D)', x + w / 2, y + 51);

    // 5. 하단 명패
    this.drawBuildingLabel(ctx, x + w / 2, y + h + 18, '워터파크 시뮬레이터 (3D)', true);

    ctx.restore();
  }

  drawTopDownKirby(ctx) {
    const k = this.kirby;
    const bounce = Math.abs(Math.sin(k.animTime)) * 3;

    ctx.save();
    ctx.translate(k.x, k.y - bounce);
    ctx.scale(k.dir, 1);

    // 그림자
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, bounce + 14, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 커비 발 (붉은색 타원)
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(-10, 10, 8, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(10, 10, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 커비 몸체 (핑크빛 그라데이션)
    const grad = ctx.createRadialGradient(-5, -5, 2, 0, 0, k.radius);
    grad.addColorStop(0, '#ffb6c1');
    grad.addColorStop(0.7, '#ff69b4');
    grad.addColorStop(1, '#ff1493');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, k.radius, 0, Math.PI * 2);
    ctx.fill();

    // 커비 눈
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(4, -3, 2.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(4, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4, -5, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // 볼터치
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(6, 4, 3, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 모자 그리기
    window.drawKirbyHat(ctx, window.gameState.currentAbility, 0, 0, 1);

    ctx.restore();
  }
}

window.TownScene = TownScene;
