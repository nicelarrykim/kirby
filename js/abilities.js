// Kirby Copy Abilities System for Kirby Agent 1

const ABILITIES = {
  sword: {
    id: 'sword',
    name: '스워드',
    icon: '⚔️',
    color: '#34c759',
    specialName: '스워드 빔',
    desc: '예리한 칼날을 휘두르는 칼질 공격 (공격력 1).',
    specialDesc: '칼질과 함께 강력한 레이저빔 발사! (공격력 6, 쿨타임 10초)',
    special2Name: '회전베기',
    special2Desc: '커비가 회전하면서 앞의 적들을 쓰러트립니다 (공격력 3, 쿨타임 5초). [C키]',
    cooldown: 0,
    specialMaxCooldown: 600, // 10초 (60fps * 10)
    special2MaxCooldown: 300, // 5초
    implemented: true
  },
  cutter: {
    id: 'cutter',
    name: '커터',
    icon: '🪃',
    color: '#ff9500',
    specialName: '마이티 커터',
    desc: '부메랑을 던져 원거리의 적을 공격합니다 (공격력 1). 돌아올 때도 피해를 줍니다.',
    specialDesc: '더 거대하고 강력한 황금 부메랑을 던져 적들을 관통합니다 (공격력 5, 쿨타임 10초).',
    special2Name: '커터 백력참',
    special2Desc: '커터를 들고 앞의 적을 내리찍습니다 (공격력 4, 쿨타임 7초). [C키]',
    cooldown: 0,
    specialMaxCooldown: 600, // 10초 (60fps * 10)
    special2MaxCooldown: 420, // 7초
    implemented: true
  },
  fire: {
    id: 'fire',
    name: '파이어',
    icon: '🔥',
    color: '#ff3b30',
    specialName: '파이어 대시',
    desc: '전방으로 뜨거운 불을 뿜는 화염 방사 공격.',
    specialDesc: '불꽃에 휩싸여 무적 상태로 전방을 향해 맹렬히 돌진합니다 (공격력 6, 쿨타임 10초).',
    special2Name: '화산폭발',
    special2Desc: '머리 위에서 대미지 4짜리 파이어볼 5개가 여러 방향으로 쏟아집니다 (쿨타임 4초). [C키]',
    cooldown: 0,
    specialMaxCooldown: 600, // 10초 (60fps * 10)
    special2MaxCooldown: 240, // 4초
    implemented: true
  },
  ice: {
    id: 'ice',
    name: '아이스',
    icon: '❄️',
    color: '#5ac8fa',
    specialName: '꽁꽁 가드',
    desc: '얼음을 뿜어 적을 얼립니다. 얼린 적은 걷어차서 날릴 수 있습니다.',
    specialDesc: '커비가 꽁꽁 얼어서 모든 공격에 방어가 가능합니다 (지속시간 3초, 쿨타임 10초).',
    special2Name: '꽁꽁 프리즈',
    special2Desc: '돔 형태의 프리즈 방어막이 생겨 부딪히는 적에게 피해를 줍니다 (공격력 4, 지속시간 3초, 쿨타임 8초). [C키]',
    cooldown: 0,
    specialMaxCooldown: 600, // 10초 (60fps * 10)
    special2MaxCooldown: 480, // 8초
    implemented: true
  },
  // TBD 능력들
  sand: {
    id: 'sand',
    name: '샌드',
    icon: '🏜️',
    color: '#eab308',
    desc: '모래를 뿌려 전방의 적들을 공격합니다 (공격력 2).',
    specialName: '모래성 소환',
    specialDesc: '커비 앞과 뒤로 거대한 모래성이 솟아오릅니다 (공격력 8, 쿨타임 10초).',
    special2Name: '모래손 펀치',
    special2Desc: '손이 모래로 변해 적을 때립니다 (공격력 5, 쿨타임 7초, 지속시간 3초). [C키]',
    cooldown: 0,
    specialMaxCooldown: 600, // 10초
    special2MaxCooldown: 420, // 7초
    implemented: true
  },
  beetle: {
    id: 'beetle',
    name: '비틀',
    icon: '🪲',
    color: '#16a34a',
    desc: '바닥에서 예리한 뿔이 솟아나 적을 찌릅니다 (공격력 2).',
    specialName: '스파이럴 뿔',
    specialDesc: '거대한 나선 뿔이 솟아올라 적을 공중으로 솟구치게 합니다 (공격력 8, 낙하대미지 1, 쿨타임 12초).',
    special2Name: '기가뿔 급강하',
    special2Desc: '공중으로 날아올랐다가 대각선으로 내려꽂습니다 (공격력 5, 쿨타임 6초). [C키]',
    cooldown: 0,
    specialMaxCooldown: 720, // 12초
    special2MaxCooldown: 360, // 6초
    implemented: true
  },
  origami: {
    id: 'origami',
    name: '종이접기',
    icon: '🦢',
    color: '#f59e0b',
    desc: '종이학을 날려 공격합니다 (데미지 3).',
    specialName: '부채 휘두르기',
    specialDesc: '부채로 바람을 일으켜 주변 적들을 날립니다 (데미지 5, 쿨타임 6초).',
    special2Name: '페이퍼 크래프트',
    special2Desc: '거미·곰·독수리·벌로 랜덤 변신해 탑승합니다 (내구도 10, 파괴 후 쿨타임 30초). [C키]',
    cooldown: 0,
    specialMaxCooldown: 360, // 6초
    special2MaxCooldown: 1800, // 30초
    implemented: true
  },
  jet: {
    id: 'jet',
    name: '제트',
    icon: '🚀',
    color: '#06b6d4',
    desc: '발에 불꽃을 두른 채로 발로 찬다 (공격력 4).',
    specialName: '제트 커터',
    specialDesc: '제트 커터 날개를 2개 발사합니다 (공격력 6, 쿨타임 8초).',
    special2Name: '로켓 박치기',
    special2Desc: '로켓처럼 초고속으로 날아가 머리로 박치기합니다 (공격력 10, 쿨타임 10초). [C키]',
    cooldown: 0,
    specialMaxCooldown: 480, // 8초 (60fps * 8)
    special2MaxCooldown: 600, // 10초 (60fps * 10)
    implemented: true
  },
  armor: {
    id: 'armor',
    name: '아머',
    icon: '🤖',
    color: '#8b5cf6',
    desc: '강력한 하이테크 레이저를 발사합니다 (공격력 3).',
    specialName: '점핑 파이어볼',
    specialDesc: '벽을 뛰어넘을 수 있는 파이어볼을 포물선으로 발사합니다 (공격력 5, 쿨타임 8초).',
    special2Name: '플라즈마 기관포',
    special2Desc: '불꽃과 전기가 섞인 기관포를 넓은 범위로 일제 난사합니다 (공격력 7, 쿨타임 10초). [C키]',
    cooldown: 0,
    specialMaxCooldown: 480, // 8초 (60fps * 8)
    special2MaxCooldown: 600, // 10초 (60fps * 10)
    implemented: true
  },
  leaf: {
    id: 'leaf',
    name: '리프',
    icon: '🍃',
    color: '#10b981',
    desc: '날카로운 나뭇잎을 던진다. (데미지 3)',
    specialName: '리프 토네이도',
    specialDesc: '몸에 나뭇잎을 두른 채로 공격한다. (데미지 9, 쿨타임 14초, 지속시간 4초)',
    special2Name: '리프 어퍼컷',
    special2Desc: '나뭇잎으로 줄기를 만들어 어퍼컷으로 공격한다. (데미지 5, 쿨타임 6초) [C키]',
    cooldown: 0,
    specialMaxCooldown: 840, // 14초 (60fps * 14)
    special2MaxCooldown: 360, // 6초 (60fps * 6)
    implemented: true
  },
  wing: {
    id: 'wing',
    name: '윙',
    icon: '🪽',
    color: '#38bdf8',
    desc: '날개 깃털을 날려 공격한다 (데미지 3). 연속 3번 점프 가능!',
    specialName: '콘돌 박치기',
    specialDesc: '머리로 현재 층에서 바로 윗층으로 어퍼컷 박치기! 현재층과 윗층 몹 동시 타격 (데미지 7, 쿨타임 10초)',
    special2Name: '폭풍',
    special2Desc: '폭풍 바람을 앞으로 발사한다 (데미지 4, 쿨타임 10초) [C키]',
    cooldown: 0,
    specialMaxCooldown: 600, // 10초
    special2MaxCooldown: 600, // 10초
    implemented: true
  },
  magic: {
    id: 'magic',
    name: '매직',
    icon: '🪄',
    color: '#ec4899',
    desc: '카드를 발사한다. 거리가 길다 (데미지 2).',
    specialName: '삐에로 소환',
    specialDesc: '삐에로를 설치한다. 삐에로는 앞으로 달려가 4명의 적을 처치하고 사라진다 (보스 공격 불가, 1층만 이동, 함정 낙하) (데미지 8, 쿨타임 10초)',
    special2Name: '갈매기 소환',
    special2Desc: '갈매기 두 마리를 소환하여 벽과 발판을 뚫고 적을 찾아 날아가 자폭 광역 공격 (데미지 5, 쿨타임 5초) [C키]',
    cooldown: 0,
    specialMaxCooldown: 600, // 10초
    special2MaxCooldown: 300, // 5초
    implemented: true
  },
  yoyo: {
    id: 'yoyo',
    name: '요요',
    icon: '🪀',
    color: '#a855f7',
    desc: '요요를 앞으로 뻗고 한바퀴 빙글 돌고 회수 (부딪힌 몹 모두 데미지 3).',
    specialName: '요요 해머 스매시',
    specialDesc: '요요를 크게 만들어 망치처럼 찍는다! (데미지 9, 쿨타임 13초)',
    special2Name: '요요 휠 스핀',
    special2Desc: '요요를 크게 회전시킨다 (데미지 5, 쿨타임 6초, 지속 2.5초) [C키]',
    cooldown: 0,
    specialMaxCooldown: 780, // 13초
    special2MaxCooldown: 360, // 6초
    implemented: true
  },
  origami: {
    id: 'origami',
    name: '종이접기',
    icon: '🦢',
    color: '#f59e0b',
    desc: '종이학을 날려 공격합니다 (데미지 3).',
    specialName: '부채 휘두르기',
    specialDesc: '부채로 바람을 일으켜 주변 적들을 날립니다 (데미지 5, 쿨타임 6초).',
    special2Name: '페이퍼 크래프트',
    special2Desc: '거미·곰·독수리·벌로 랜덤 변신해 탑승합니다 (내구도 10, 파괴 후 쿨타임 30초). [C키]',
    cooldown: 0,
    specialMaxCooldown: 360, // 6초
    special2MaxCooldown: 1800, // 30초
    implemented: true
  },
  stick: { id: 'stick', name: '스틱', icon: '🥢', desc: '신축자재 여의봉 공격 능력 (준비중)', implemented: false },
  crash: { id: 'crash', name: '크래쉬', icon: '💥', desc: '화면 전체를 초토화하는 파멸의 일격 (준비중)', implemented: false },
  ninja: { id: 'ninja', name: '닌자', icon: '🥷', desc: '표창 투척과 인술을 펼치는 능력 (준비중)', implemented: false },
  hypnotist: { id: 'hypnotist', name: '최면술사', icon: '🌀', desc: '적을 조종하고 혼란시키는 신규 능력 (준비중)', implemented: false },
  star: { id: 'star', name: '스타', icon: '⭐', desc: '별의 힘을 응축해 쏘는 신규 능력 (준비중)', implemented: false },
  swim: { id: 'swim', name: '스윔', icon: '🤿', desc: '수중을 자유자재로 지배하는 신규 능력 (준비중)', implemented: false },
  book: { id: 'book', name: '북', icon: '📖', desc: '마도서의 마법을 소환하는 신규 능력 (준비중)', implemented: false },
  sound: { id: 'sound', name: '사운드', icon: '🎵', desc: '음파 진동으로 적을 분쇄하는 신규 능력 (준비중)', implemented: false },
  possession: { id: 'possession', name: '포제션', icon: '👻', desc: '적에게 빙의하여 조종하는 신규 능력 (준비중)', implemented: false },
  frankenstein: { id: 'frankenstein', name: '프랑켄슈타인', icon: '⚡', desc: '번개 에너지와 괴력을 발휘하는 신규 능력 (준비중)', implemented: false },
  adventure: { id: 'adventure', name: '어드벤처', icon: '🧭', desc: '탐험가의 도구들을 다루는 신규 능력 (준비중)', implemented: false },
  ultimate: { id: 'ultimate', name: '얼티메이트', icon: '👑', desc: '모든 힘이 각성한 전설의 특수 카피 능력 (준비중)', implemented: false }
};

// 공격 및 투사체 클래스 모음
class Projectile {
  constructor(x, y, vx, vy, type, options = {}) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.type = type;
    this.radius = options.radius || 12;
    this.damage = options.damage || 20;
    this.life = options.life || 60;
    this.dir = options.dir || 1;
    this.isReturning = false;
    this.owner = options.owner || null;
    this.isPiercing = options.isPiercing || false;
    this.hitEntities = new Set();
    this.hitBoss = false;
    this.markedForRemoval = false;
    this.color = options.color || '#fff';
    this.gravity = options.gravity || 0;
    this.angle = 0;
    // 요요 등 특수 투사체 상태 머신
    this.phase = options.phase || 'extend'; // 'extend', 'loop', 'return'
    this.loopAngle = 0;
    this.loopProgress = 0;
    this.loopRadius = options.loopRadius || 32;
    this.loopCenter = null;
    this.extendMax = options.extendMax || 140;
    this.currentExtend = 0;
  }

  update(stage) {
    this.life--;
    if (this.life <= 0) {
      this.markedForRemoval = true;
      return;
    }

    // 커터 부메랑 로직
    if (this.type === 'cutter') {
      this.angle += 0.4;
      if (!this.isReturning) {
        this.vx *= 0.94;
        if (Math.abs(this.vx) < 0.8 || this.life < 40) {
          this.isReturning = true;
        }
      } else if (this.owner) {
        const dx = (this.owner.x + this.owner.width / 2) - this.x;
        const dy = (this.owner.y + this.owner.height / 2) - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 25) {
          this.markedForRemoval = true;
          return;
        }
        this.vx = (dx / dist) * 9;
        this.vy = (dy / dist) * 9;
      }
    } else if (this.type === 'mighty_cutter') {
      this.angle += 0.5;
    } else if (this.type === 'fire_breath') {
      this.radius += 0.3;
      this.vy += (Math.random() - 0.5) * 0.4;
    } else if (this.type === 'ice_breath') {
      this.radius += 0.25;
    } else if (this.type === 'sand_scatter') {
      this.radius += 0.35;
      this.vy += (Math.random() - 0.5) * 0.4;
    } else if (this.type === 'sand_castle') {
      if (this.vy < 0) {
        this.vy *= 0.88;
        if (Math.abs(this.vy) < 0.1) this.vy = 0;
      }
    } else if (this.type === 'beetle_horn') {
      if (this.vy < 0) {
        this.vy *= 0.85;
      }
    } else if (this.type === 'spiral_horn') {
      this.angle += 0.35;
      this.radius += 0.4;
    } else if (this.type === 'jet_cutter') {
      this.angle += 0.45;
    } else if (this.type === 'jet_kick_flame') {
      this.radius += 0.5;
    } else if (this.type === 'armor_fireball') {
      this.angle += 0.25;
      // 벽을 뛰어넘을 수 있는 파이어볼: 지면 근접 시 또는 적 타격 시 거대 폭발
      if (stage && (this.y >= stage.groundY - 12 || (this.vy > 0 && stage.checkTileCollision(this.x, this.y + 10)))) {
        this.markedForRemoval = true;
        stage.spawnExplosion(this.x, this.y);
        stage.addScreenShake(6);
        window.soundEngine.playBombExplode();
        stage.checkMeleeHitbox(this.x - 35, this.y - 35, 70, 70, this.damage);
      }
    } else if (this.type === 'armor_vulcan') {
      this.angle += 0.35;
    } else if (this.type === 'leaf_cutter') {
      this.angle += 0.35;
      this.vy = Math.sin(this.life * 0.3) * 1.5;
    } else if (this.type === 'wing_feather') {
      this.angle = (this.dir > 0 ? 0 : Math.PI);
    } else if (this.type === 'wing_storm') {
      this.angle += 0.45;
      this.radius = Math.min(38, this.radius + 0.25);
    } else if (this.type === 'magic_card') {
      this.angle += 0.35;
    } else if (this.type === 'paper_crane') {
      this.angle = Math.sin(this.life * 0.25) * 0.12;
      this.vy = Math.sin(this.life * 0.2) * 0.8;
    } else if (this.type === 'paper_web') {
      this.angle += 0.18 * this.dir;
    } else if (this.type === 'magic_seagull') {
      this.angle = Math.sin(this.life * 0.3) * 0.25;
      // 가장 가까운 적(보스 포함) 호밍 유도 비행
      if (stage) {
        let nearest = null;
        let minDist = 750;
        for (const e of stage.enemies) {
          if (e.isDead) continue;
          const d = Math.hypot((e.x + e.width / 2) - this.x, (e.y + e.height / 2) - this.y);
          if (d < minDist) {
            minDist = d;
            nearest = { x: e.x + e.width / 2, y: e.y + e.height / 2 };
          }
        }
        if (stage.boss && !stage.boss.isDead) {
          const b = stage.boss;
          const d = Math.hypot((b.x + b.width / 2) - this.x, (b.y + b.height / 2) - this.y);
          if (d < minDist) {
            minDist = d;
            nearest = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
          }
        }
        if (nearest) {
          const dx = nearest.x - this.x;
          const dy = nearest.y - this.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 15) {
            this.vx += (dx / dist) * 0.9;
            this.vy += (dy / dist) * 0.9;
            const curSpd = Math.hypot(this.vx, this.vy);
            if (curSpd > 10.5) {
              this.vx = (this.vx / curSpd) * 10.5;
              this.vy = (this.vy / curSpd) * 10.5;
            }
          }
          if (dist < 32 || this.life <= 2) {
            this.markedForRemoval = true;
            stage.spawnExplosion(this.x, this.y);
            stage.addScreenShake(6);
            if (window.soundEngine && window.soundEngine.playBombExplode) window.soundEngine.playBombExplode();
            stage.checkMeleeHitbox(this.x - 55, this.y - 55, 110, 110, this.damage);
            return;
          }
        } else if (this.life <= 2) {
          this.markedForRemoval = true;
          stage.spawnExplosion(this.x, this.y);
          stage.checkMeleeHitbox(this.x - 55, this.y - 55, 110, 110, this.damage);
          return;
        }
      }
    } else if (this.type === 'yoyo_throw') {
      // 4.1 요요 기본 공격: 앞으로 뻗고 한바퀴 빙글 돌고 회수 (부딪힌 몹 모두 데미지)
      if (this.phase === 'extend') {
        this.angle += 0.5 * this.dir;
        this.currentExtend += Math.abs(this.vx);
        if (this.currentExtend >= this.extendMax || this.life < 44) {
          this.phase = 'loop';
          this.loopRadius = 32;
          this.loopCenter = { x: this.x, y: this.y - this.loopRadius };
          this.loopProgress = 0;
          this.loopAngle = Math.PI / 2;
          this.hitEntities.clear(); // 회전하며 부딪히는 몹들 타격할 수 있도록 초기화
          this.hitBoss = false;
          this.vx = 0;
          this.vy = 0;
          if (window.soundEngine && window.soundEngine.playYoyoThrow) window.soundEngine.playYoyoThrow();
        }
      } else if (this.phase === 'loop') {
        // 끝에서 한 바퀴 360도 빙글 돌기
        const step = 0.38;
        this.loopProgress += step;
        this.loopAngle += step * this.dir;
        this.x = this.loopCenter.x + Math.sin(this.loopAngle) * this.loopRadius * this.dir;
        this.y = this.loopCenter.y + Math.cos(this.loopAngle) * this.loopRadius;
        this.vx = 0;
        this.vy = 0;
        this.angle += 0.7 * this.dir;

        // 회전 구간 반경 35px 내의 몹들 타격 가능하도록 주기적 리셋
        if (this.hitEntities.size > 0 && this.loopProgress < Math.PI * 1.5) {
          // 다단히트가 자연스럽게 들어가도록 지원
        }

        if (stage && Math.random() < 0.7) {
          stage.particles.push({
            x: this.x,
            y: this.y,
            vx: (Math.random() - 0.5) * 3,
            vy: (Math.random() - 0.5) * 3,
            color: ['#a855f7', '#c084fc', '#facc15', '#fde047'][Math.floor(Math.random() * 4)],
            radius: 3,
            life: 12
          });
        }

        if (this.loopProgress >= Math.PI * 2) {
          this.phase = 'return';
          this.isReturning = true;
          this.hitEntities.clear(); // 회수될 때 부딪히는 몹들도 타격할 수 있도록 초기화
          this.hitBoss = false;
        }
      } else if (this.phase === 'return' || this.isReturning) {
        this.angle += 0.5 * this.dir;
        if (this.owner) {
          const ox = this.owner.x + this.owner.width / 2;
          const oy = this.owner.y + this.owner.height / 2;
          const dx = ox - this.x;
          const dy = oy - this.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 26) {
            this.markedForRemoval = true;
            return;
          }
          this.vx = (dx / dist) * 12;
          this.vy = (dy / dist) * 12;
        } else {
          this.markedForRemoval = true;
          return;
        }
      }
    } else if (this.type === 'yoyo_hammer') {
      this.angle += 0.25;
      if (stage && (this.y >= stage.groundY - 12 || (this.vy > 0 && stage.checkTileCollision(this.x, this.y + 14)))) {
        this.markedForRemoval = true;
        stage.spawnExplosion(this.x, this.y);
        stage.addScreenShake(8);
        if (window.soundEngine && window.soundEngine.playYoyoHammer) window.soundEngine.playYoyoHammer();
        else if (window.soundEngine && window.soundEngine.playBombExplode) window.soundEngine.playBombExplode();
        stage.checkMeleeHitbox(this.x - 50, this.y - 35, 100, 70, this.damage);
      }
    } else if (this.type === 'leaf_uppercut') {
      this.angle += 0.2;
      this.radius = Math.min(32, this.radius + 0.3);
    }

    if (this.gravity) {
      this.vy += this.gravity;
    }

    this.x += this.vx;
    this.y += this.vy;

    // 지형 충돌 검사 (관통 무기, 벽을 뛰어넘는 파이어볼 및 벽과 발판을 뚫는 매직 갈매기 제외)
    if (!this.isPiercing && stage) {
      if (this.type === 'armor_fireball' || this.type === 'magic_seagull') {
        // 벽과 발판을 뚫고 자유롭게 날아감!
      } else if (stage.checkTileCollision(this.x, this.y)) {
        if (this.type === 'cutter') {
          this.isReturning = true;
        } else if (this.type === 'yoyo_throw') {
          if (this.phase === 'extend') {
            this.phase = 'loop';
            this.loopRadius = 32;
            this.loopCenter = { x: this.x, y: this.y - this.loopRadius };
            this.loopProgress = 0;
            this.loopAngle = Math.PI / 2;
            this.hitEntities.clear();
            this.hitBoss = false;
            this.vx = 0;
            this.vy = 0;
          }
        } else {
          this.markedForRemoval = true;
        }
      }
    }
  }

  draw(ctx, cameraX = 0, cameraY = 0) {
    const rx = this.x - cameraX;
    const ry = this.y - cameraY;

    ctx.save();
    ctx.translate(rx, ry);

    if (this.type === 'sword_slash') {
      // 칼날 참격 이펙트 (반원 호)
      ctx.rotate(this.angle);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 6;
      ctx.shadowColor = '#86efac';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 1.5, -Math.PI / 3, Math.PI / 3, false);
      ctx.stroke();

      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (this.type === 'sword_beam') {
      // 스워드 빔: 반짝이는 에메랄드 초승달 레이저 검기
      ctx.scale(this.dir, 1);
      ctx.fillStyle = '#facc15';
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 18;

      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 45, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 30, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'cutter') {
      // 일반 부메랑 커터
      ctx.rotate(this.angle);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-16, -6);
      ctx.lineTo(16, -6);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (this.type === 'mighty_cutter') {
      // 마이티 커터: 거대한 황금 톱니 부메랑
      ctx.rotate(this.angle);
      ctx.fillStyle = '#f59e0b';
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 20;

      // 4각 대형 수리검 형태
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.lineTo(35, 0);
        ctx.lineTo(12, 12);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'fire_breath') {
      // 불꽃 입자
      const gradient = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.3, '#fde047');
      gradient.addColorStop(0.7, '#ef4444');
      gradient.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'ice_breath') {
      // 냉기 서리 입자
      const gradient = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.4, '#7dd3fc');
      gradient.addColorStop(0.8, '#0284c7');
      gradient.addColorStop(1, 'rgba(2, 132, 199, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'laser_beam') {
      // 레이저 몹 빔 렌더링 (청록색 레이저 빔)
      ctx.strokeStyle = '#00ffff';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#06b6d4';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(-this.vx * 1.4, -this.vy * 1.4);
      ctx.lineTo(this.vx * 1.4, this.vy * 1.4);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (this.type === 'volcano_fireball') {
      // 화산 파이어볼 (화염 마그마 구체)
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, '#fef08a');
      grad.addColorStop(0.6, '#f97316');
      grad.addColorStop(0.9, '#dc2626');
      grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();

      // 마그마 핵
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'sand_scatter') {
      // 모래 뿌리기 입자 구름
      const gradient = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius);
      gradient.addColorStop(0, '#fef08a');
      gradient.addColorStop(0.4, '#eab308');
      gradient.addColorStop(0.8, '#ca8a04');
      gradient.addColorStop(1, 'rgba(202, 138, 4, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();

      // 모래 알갱이 점들
      ctx.fillStyle = '#fde047';
      for (let s = 0; s < 4; s++) {
        const sx = Math.sin(s * 2.3 + this.life) * this.radius * 0.7;
        const sy = Math.cos(s * 1.7 + this.life) * this.radius * 0.7;
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }
    } else if (this.type === 'sand_castle') {
      // 솟아오르는 모래성
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#eab308';
      ctx.shadowBlur = 14;

      // 성벽 본체
      ctx.beginPath();
      ctx.roundRect(-24, -30, 48, 50, [6, 6, 0, 0]);
      ctx.fill();
      ctx.stroke();

      // 성벽 상단 성채 톱니 (3개 요철)
      for (let c = -20; c <= 12; c += 16) {
        ctx.fillRect(c, -38, 10, 10);
        ctx.strokeRect(c, -38, 10, 10);
      }

      // 중앙 첨탑 & 깃발
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(14, -42);
      ctx.lineTo(0, -36);
      ctx.closePath();
      ctx.fill();

      // 성문
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(0, 10, 10, Math.PI, Math.PI * 2);
      ctx.lineTo(10, 20);
      ctx.lineTo(-10, 20);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === 'beetle_horn') {
      // 바닥에서 솟아나는 장수풍뎅이 뿔
      ctx.scale(this.dir, 1);
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 10;

      ctx.beginPath();
      ctx.moveTo(-12, 14);
      ctx.quadraticCurveTo(-6, -10, 8, -26);
      ctx.quadraticCurveTo(18, -32, 22, -28);
      ctx.quadraticCurveTo(10, -12, 6, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 보조 뿔 돌기
      ctx.beginPath();
      ctx.moveTo(4, -10);
      ctx.lineTo(14, -14);
      ctx.lineTo(6, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (this.type === 'spiral_horn') {
      // 스파이럴 나선 뿔
      ctx.rotate(this.angle);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 18;

      // 나선 회오리 뿔
      ctx.beginPath();
      ctx.moveTo(-18, 30);
      ctx.quadraticCurveTo(-26, -15, 0, -45);
      ctx.quadraticCurveTo(26, -15, 18, 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 내부 나선 광채
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 1.5);
      ctx.stroke();
    } else if (this.type === 'jet_cutter') {
      // 제트 커터 날개 (초음속 에어로다이내믹 블레이드)
      ctx.rotate(this.angle);
      ctx.scale(this.dir, 1);
      // 후방 제트 버너 트레일
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-30, -6);
      ctx.lineTo(-24, 0);
      ctx.lineTo(-30, 6);
      ctx.closePath();
      ctx.fill();

      // 제트 날개 본체
      ctx.fillStyle = '#06b6d4';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(-14, -18);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-14, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 중심 고속 에너지 코어
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(4, 0, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'jet_kick_flame') {
      // 제트 킥 화염 돌진파
      ctx.scale(this.dir, 1);
      const kickGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, this.radius);
      kickGrad.addColorStop(0, '#ffffff');
      kickGrad.addColorStop(0.3, '#fde047');
      kickGrad.addColorStop(0.7, '#f97316');
      kickGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = kickGrad;
      ctx.beginPath();
      ctx.ellipse(8, 0, this.radius * 1.5, this.radius * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'armor_laser') {
      // 아머 하이테크 레이저 빔
      ctx.scale(this.dir, 1);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 8;
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.lineTo(28, 0);
      ctx.stroke();

      // 중앙 순백 레이저
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(26, 0);
      ctx.stroke();

      // 선단 플라즈마 탄두
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(26, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'armor_fireball') {
      // 아머 점핑 파이어볼 (벽을 뛰어넘는 고에너지 화염탄)
      ctx.rotate(this.angle);
      const fGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, this.radius);
      fGrad.addColorStop(0, '#ffffff');
      fGrad.addColorStop(0.3, '#fde047');
      fGrad.addColorStop(0.65, '#ea580c');
      fGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();

      // 메카 회전 링 오비탈
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.7, 0, Math.PI * 1.5);
      ctx.stroke();
    } else if (this.type === 'armor_vulcan') {
      // 아머 불꽃 & 전기 하이브리드 기관포 탄환
      ctx.rotate(this.angle);
      ctx.fillStyle = '#f97316';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // 번개 전기 아크
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, -6);
      ctx.lineTo(0, -10);
      ctx.lineTo(10, -5);
      ctx.moveTo(-8, 6);
      ctx.lineTo(2, 9);
      ctx.lineTo(9, 6);
      ctx.stroke();
    } else if (this.type === 'leaf_cutter') {
      // 1.1 리프 기본 공격: 회전 나뭇잎
      ctx.rotate(this.angle);
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#34d399';
      ctx.shadowBlur = 10;

      // 나뭇잎 형태
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.quadraticCurveTo(0, -12, 16, 0);
      ctx.quadraticCurveTo(0, 12, -16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 잎맥
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
    } else if (this.type === 'wing_feather') {
      // 2.1 윙 기본 공격: 날개 깃털
      ctx.rotate(this.angle);
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#7dd3fc';
      ctx.shadowBlur = 8;

      // 깃털 형태
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.quadraticCurveTo(-6, -8, 18, 0);
      ctx.quadraticCurveTo(-6, 8, -18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 깃대 축
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
    } else if (this.type === 'wing_storm') {
      // 2.3 윙 필살기 2: 폭풍
      ctx.rotate(this.angle);
      const stormGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, this.radius);
      stormGrad.addColorStop(0, '#ffffff');
      stormGrad.addColorStop(0.4, '#bae6fd');
      stormGrad.addColorStop(0.8, '#38bdf8');
      stormGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = stormGrad;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();

      // 소용돌이 날개 4갈래
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 0.75, i * Math.PI / 2, i * Math.PI / 2 + 1.1);
        ctx.stroke();
      }
    } else if (this.type === 'magic_card') {
      // 3.1 매직 기본 공격: 트럼프 카드
      ctx.rotate(this.angle);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = 10;

      // 직사각형 카드
      ctx.beginPath();
      ctx.roundRect(-12, -18, 24, 36, 4);
      ctx.fill();
      ctx.stroke();

      // 카드 안 하트/스페이드 문양
      ctx.fillStyle = '#db2777';
      ctx.beginPath();
      ctx.arc(-3, -3, 3, Math.PI, 0);
      ctx.arc(3, -3, 3, Math.PI, 0);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === 'magic_seagull') {
      // 3.3 매직 필살기 2: 자폭 갈매기
      ctx.scale(this.dir, 1);
      ctx.rotate(this.angle);
      const wingFlap = Math.sin(this.life * 0.5) * 8;

      // 몸통
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 날개 펄럭임
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(-2, -16 + wingFlap);
      ctx.lineTo(8, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 노란 부리
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(14, -2);
      ctx.lineTo(24, 0);
      ctx.lineTo(14, 3);
      ctx.closePath();
      ctx.fill();

      // 눈
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(10, -2, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // 마법 별빛 파티클 오라
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(-16, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'yoyo_throw') {
      // 4.1 요요 기본 공격: 앞으로 뻗고 한바퀴 빙글 돌고 회수
      // 한 바퀴 빙글 돌 때(loop 페이즈) 회전 궤적 링 렌더링
      if (this.phase === 'loop' && this.loopCenter) {
        ctx.save();
        const lcx = this.loopCenter.x - this.x;
        const lcy = this.loopCenter.y - this.y;
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(lcx, lcy, this.loopRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 커비 손과 이어진 실(string) 그리기
      if (this.owner) {
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        // owner(커비) 중심 좌표의 상대 위치
        const ox = (this.owner.x + this.owner.width / 2) - this.x;
        const oy = (this.owner.y + this.owner.height / 2) - this.y;
        ctx.lineTo(ox, oy);
        ctx.stroke();
        ctx.restore();
      }

      ctx.rotate(this.angle);
      // 요요 외부 휠
      ctx.fillStyle = '#a855f7';
      ctx.strokeStyle = '#7e22ce';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 요요 내부 휠 & 별무늬
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'paper_crane') {
      // 종이학 투사체 (기본공격: 데미지 3)
      ctx.scale(this.dir, 1);
      ctx.rotate(this.angle);
      const flap = Math.sin(this.life * 0.4) * 5;
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.8;

      // 뒷날개
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-10, -14 + flap);
      ctx.lineTo(6, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 몸통
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.lineTo(-4, 2);
      ctx.lineTo(10, 2);
      ctx.lineTo(15, -7);
      ctx.lineTo(19, -4);
      ctx.lineTo(12, 5);
      ctx.lineTo(-6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 앞날개
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(-3, 2);
      ctx.lineTo(-8, -12 - flap * 0.7);
      ctx.lineTo(7, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (this.type === 'paper_web') {
      // 종이거미 거미줄 투사체 (데미지 2, 명중 시 속박)
      ctx.rotate(this.angle);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#e2e8f0';
      ctx.shadowBlur = 8;
      // 거미줄 방사형
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
        ctx.stroke();
      }
      // 동심원 그물
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();

      // 회전 스포크 선
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(13, 0);
      ctx.moveTo(0, -13);
      ctx.lineTo(0, 13);
      ctx.stroke();
    } else if (this.type === 'yoyo_hammer') {
      // 4.2 요요 필살기 1: 요요 거대 망치 찍기
      ctx.rotate(this.angle);
      // 거대 요요 바디
      ctx.fillStyle = '#9333ea';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 황금 메가 링
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 3;
      ctx.stroke();

      // 중앙 메카 코어
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'leaf_uppercut') {
      // 1.3 리프 필살기 2: 리프 어퍼컷 줄기
      ctx.scale(this.dir, 1);
      ctx.rotate(this.angle);
      ctx.fillStyle = '#059669';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 14;

      // 솟구치는 가시덩굴 어퍼컷 형상
      ctx.beginPath();
      ctx.moveTo(-16, 25);
      ctx.quadraticCurveTo(0, -20, 24, -35);
      ctx.quadraticCurveTo(12, 10, -16, 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 줄기 양옆 나뭇잎
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.ellipse(8, -12, 14, 7, -0.6, 0, Math.PI * 2);
      ctx.ellipse(-4, 6, 12, 6, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

// 얼어붙은 적 (아이스 능력으로 얼린 상태)
class FrozenEnemy {
  constructor(x, y, width, height, originalEnemy) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.vx = 0;
    this.vy = 0;
    this.originalEnemy = originalEnemy;
    this.isSliding = false;
    this.meltTimer = 300; // 5초 후 자동 녹음
    this.isBroken = false;
  }

  kick(dir) {
    this.isSliding = true;
    this.vx = dir * 13;
    window.soundEngine.playIceShatter();
  }

  update(stage) {
    if (this.isBroken) return;
    this.meltTimer--;
    if (this.meltTimer <= 0) {
      this.isBroken = true;
      return;
    }

    if (this.isSliding) {
      this.x += this.vx;
      this.vy += 0.5;
      this.y += this.vy;

      // 지형 충돌
      if (stage.checkTileCollision(this.x + (this.vx > 0 ? this.width : 0), this.y + this.height / 2)) {
        // 벽에 부딪히면 깨짐!
        this.break(stage);
      }
      if (stage.checkTileCollision(this.x + this.width / 2, this.y + this.height)) {
        this.vy = 0;
        this.y = Math.floor(this.y / 32) * 32;
      }
    }
  }

  break(stage) {
    if (this.isBroken) return;
    this.isBroken = true;
    window.soundEngine.playIceShatter();
    // 얼음 파편 파티클 생성
    if (stage) {
      stage.spawnIceDebris(this.x + this.width / 2, this.y + this.height / 2);
    }
  }

  draw(ctx, cameraX, cameraY) {
    if (this.isBroken) return;
    const rx = this.x - cameraX;
    const ry = this.y - cameraY;

    ctx.save();
    // 얼음 큐브 그리기
    ctx.fillStyle = 'rgba(186, 230, 253, 0.75)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#bae6fd';
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.roundRect(rx - 4, ry - 4, this.width + 8, this.height + 8, 8);
    ctx.fill();
    ctx.stroke();

    // 얼음 하이라이트 광택
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + 15, ry);
    ctx.lineTo(rx + 5, ry + 15);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

// 모자 렌더러 (스워드, 커터, 파이어, 아이스)
function drawKirbyHat(ctx, abilityId, x, y, dir, isSpecial = false) {
  ctx.save();
  ctx.translate(x, y - 18);
  ctx.scale(dir, 1);

  if (abilityId === 'sword') {
    // 녹색 링크 모자
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.quadraticCurveTo(-22, -18, -32, -6);
    ctx.quadraticCurveTo(-10, -26, 12, 0);
    ctx.closePath();
    ctx.fill();

    // 황금 이마 띠 & 보석
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-16, 2, 28, 5);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-2, 4, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (abilityId === 'cutter') {
    // 황금 챙 헬멧
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, 16, Math.PI, Math.PI * 2);
    ctx.fill();
    // 노란 깃털 날개
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(-14, -6, 10, 4, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (abilityId === 'fire') {
    // 불꽃 왕관
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-18, 4);
    ctx.lineTo(-14, -14);
    ctx.lineTo(-6, -6);
    ctx.lineTo(0, -22);
    ctx.lineTo(6, -6);
    ctx.lineTo(14, -14);
    ctx.lineTo(18, 4);
    ctx.closePath();
    ctx.fill();

    // 불꽃 중심부 노란빛
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -2, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (abilityId === 'ice') {
    // 얼음 결정 티아라
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#bae6fd';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.lineTo(-10, -12);
    ctx.lineTo(-4, -4);
    ctx.lineTo(0, -18);
    ctx.lineTo(4, -4);
    ctx.lineTo(10, -12);
    ctx.lineTo(16, 4);
    ctx.closePath();
    ctx.fill();

    // 눈꽃 결정 장식
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -2, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (abilityId === 'sand') {
    // 샌드: 아라비안 황금 모래 터번 & 루비 보석
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(0, -6, 20, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // 터번 주름 띠
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -6, 18, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // 전면 중앙 루비 보석
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 깃털
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(-6, -24, -14, -28);
    ctx.quadraticCurveTo(-8, -18, 0, -12);
    ctx.fill();
  } else if (abilityId === 'beetle') {
    // 비틀: 에메랄드 장수풍뎅이 투구와 황금 대형 뿔
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 12, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 머리 위로 우뚝 솟은 장수풍뎅이 황금 대형 뿔
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -10);
    ctx.quadraticCurveTo(8, -26, 22, -36);
    ctx.quadraticCurveTo(24, -30, 14, -20);
    ctx.quadraticCurveTo(6, -14, 4, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 뿔 앞쪽 갈래 (Y자 분기)
    ctx.beginPath();
    ctx.moveTo(18, -32);
    ctx.lineTo(26, -34);
    ctx.lineTo(20, -26);
    ctx.fill();
    ctx.stroke();
  } else if (abilityId === 'jet') {
    // 제트: 초음속 제트기 헬멧 & 파일럿 바이저 & 에어로 윙
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 14, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 청록색 중앙 레이싱 스트라이프
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(-4, -14, 8, 14);

    // 상단 수직 제트 미익 (Tail Fin)
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(6, -28);
    ctx.lineTo(12, -14);
    ctx.closePath();
    ctx.fill();

    // 파일럿 황금 바이저
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-14, -6, 24, 8, 4);
    ctx.fill();
    ctx.stroke();

    // 후방 제트 배기구 & 부스터 불꽃
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.lineTo(-28 + (isSpecial ? -10 : 0), -2);
    ctx.lineTo(-18, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-18, -2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (abilityId === 'armor') {
    // 아머: 육중한 미래형 메카 티타늄 투구 & 사이버 바이저 & 숄더 캐논
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(-16, -14, 32, 18, [8, 8, 2, 2]);
    ctx.fill();
    ctx.strokeStyle = '#8b5cf6';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 네온 사이버 바이저
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.roundRect(-12, -4, 22, 6, 3);
    ctx.fill();

    // 안테나 레이더
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, -14);
    ctx.lineTo(16, -24);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(16, -24, 3, 0, Math.PI * 2);
    ctx.fill();

    // 마이크로 숄더 캐논
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-18, -10, 6, 12);
  } else if (abilityId === 'leaf') {
    // 리프: 초록색 나뭇잎 왕관 & 싱그러운 잎사귀 다발
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 10, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 황금 잎맥 이마 밴드
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-16, 0, 32, 4);

    // 머리 위 3장의 싱그러운 에메랄드 나뭇잎
    [-12, 0, 12].forEach((offset, idx) => {
      ctx.fillStyle = idx === 1 ? '#34d399' : '#10b981';
      ctx.strokeStyle = '#047857';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(offset, -4);
      ctx.quadraticCurveTo(offset + (idx - 1) * 6, -24 - (idx === 1 ? 6 : 0), offset + (idx - 1) * 3, -16);
      ctx.quadraticCurveTo(offset - (idx - 1) * 3, -8, offset, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  } else if (abilityId === 'wing') {
    // 윙: 흰색 깃털 인디언 티아라 & 에메랄드 이마 보석 & 날개 귀 장식
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 8, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 깃털 밴드
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-16, -2, 32, 5);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    // 뒤로 뻗은 하얀 천사의 날개 깃털들
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = (i % 2 === 0) ? '#ffffff' : '#bae6fd';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-10 - i * 3, -2);
      ctx.quadraticCurveTo(-18 - i * 6, -14 - i * 4, -8 - i * 2, -22 - i * 2);
      ctx.quadraticCurveTo(-4 - i * 2, -10 - i * 2, -6 - i * 3, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (abilityId === 'magic') {
    // 매직: 마술사 블랙 실크햇(탑햇) & 레드 리본 & 골드 스타
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 2;

    // 챙 (Brim)
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 모자 몸체
    ctx.beginPath();
    ctx.roundRect(-12, -26, 24, 26, [4, 4, 0, 0]);
    ctx.fill();
    ctx.stroke();

    // 빨간 실크 리본
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-12, -4, 24, 6);

    // 황금 마법 별
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -1, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (abilityId === 'yoyo') {
    // 요요: 뒤로 쓴 보라색 스트리트 힙합 스냅백 & 오렌지 챙
    ctx.fillStyle = '#7e22ce';
    ctx.beginPath();
    ctx.arc(0, 0, 18, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 뒤로 뻗은 스냅백 챙
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-24, -2, 16, 6, 3);
    ctx.fill();
    ctx.stroke();

    // 모자 중앙 노란 별 패치
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(4, -8, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7e22ce';
    ctx.beginPath();
    ctx.arc(4, -8, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (abilityId === 'origami') {
    // 종이접기: 접힌 선이 있는 종이 투구/왕관 모자
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, 2);
    ctx.lineTo(-10, -14);
    ctx.lineTo(0, -4);
    ctx.lineTo(10, -18);
    ctx.lineTo(18, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 종이 접힌 선 & 포인트
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, 2);
    ctx.moveTo(-10, -14);
    ctx.lineTo(-4, 2);
    ctx.stroke();

    // 중앙 종이별 장식
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(4, -7);
    ctx.lineTo(0, -3);
    ctx.lineTo(-4, -7);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// ==========================================
// 3.2 매직 능력 필살기 1: 삐에로 클래스
// 4명의 적을 처치하고 사라짐. 보스는 공격 못함. 1층만 이동, 함정이 나오면 빠짐
// ==========================================
class MagicClown {
  constructor(x, y, dir, stage) {
    this.x = x;
    this.y = y;
    this.width = 34;
    this.height = 42;
    this.dir = dir;
    this.vx = dir * 5.2;
    this.vy = 0;
    this.killedCount = 0; // 4명 처치 시 소멸
    this.isDead = false;
    this.stage = stage;
    this.animTime = 0;
    this.hitCooldowns = new Map();
    this.isFalling = false;
  }

  update(stage) {
    if (this.isDead) return;
    this.animTime += 0.25;
    this.x += this.vx;

    // 1층(바닥) 이동 및 함정(구덩이) 체크
    const footX = this.x + this.width / 2;
    const footY = this.y + this.height;

    let onGround = false;
    if (stage && stage.platforms) {
      for (const p of stage.platforms) {
        if (p.y >= stage.groundY - 15) { // 1층 바닥 플랫폼
          if (footX >= p.x && footX <= p.x + p.w && footY >= p.y - 12 && footY <= p.y + 16) {
            onGround = true;
            this.y = p.y - this.height;
            this.vy = 0;
            this.isFalling = false;
            break;
          }
        }
      }
    }

    if (!onGround) {
      // 발밑에 1층 지형이 없거나 함정(구덩이)을 만나면 빠져서 추락!
      this.isFalling = true;
      this.vy += 0.65;
      this.y += this.vy;
      if (this.y > (stage ? stage.groundY + 70 : 650)) {
        this.isDead = true; // 함정에 빠져 소멸!
        return;
      }
    }

    // 쿨다운 감소
    for (const [e, cd] of this.hitCooldowns.entries()) {
      if (cd > 0) this.hitCooldowns.set(e, cd - 1);
    }

    // 적 충돌 검사 (★ 중요 요구사항: 4명의 적을 처치하고 사라진다. 보스는 공격하지 못한다!)
    if (stage && stage.enemies && !this.isFalling) {
      for (const e of stage.enemies) {
        if (e.isDead) continue;
        if (
          this.x < e.x + e.width &&
          this.x + this.width > e.x &&
          this.y < e.y + e.height &&
          this.y + this.height > e.y
        ) {
          const cd = this.hitCooldowns.get(e) || 0;
          if (cd <= 0) {
            this.hitCooldowns.set(e, 20);
            e.hp -= 8; // 데미지 8
            e.vx = this.dir * 6;
            window.soundEngine.playHit();
            stage.spawnExplosion(e.x + e.width / 2, e.y + e.height / 2);
            if (e.hp <= 0) {
              stage.killEnemy(e);
              this.killedCount++;
              if (this.killedCount >= 4) {
                // 4명의 적을 처치하고 화려하게 사라짐!
                this.isDead = true;
                stage.spawnExplosion(this.x + this.width / 2, this.y + this.height / 2);
                stage.addScreenShake(6);
                return;
              }
            }
          }
        }
      }
    }
  }

  draw(ctx, cameraX, cameraY) {
    if (this.isDead) return;
    const rx = this.x - cameraX;
    const ry = this.y - cameraY;

    ctx.save();
    ctx.translate(rx + this.width / 2, ry + this.height / 2);
    ctx.scale(this.dir, 1);

    const legOffset = Math.sin(this.animTime * 2) * 5;

    // 삐에로 옷 & 몸체
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.roundRect(-10, -6, 20, 20, 6);
    ctx.fill();

    // 알록달록 무늬
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-10, -6, 10, 20);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.arc(0, 8, 3, 0, Math.PI * 2);
    ctx.fill();

    // 삐에로 다리
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-8, 14, 5, 8 + legOffset);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(3, 14, 5, 8 - legOffset);

    // 삐에로 신발 (앞코가 둥글고 위로 올라간 광대 신발)
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(-6, 22 + legOffset, 4, 0, Math.PI * 2);
    ctx.arc(5, 22 - legOffset, 4, 0, Math.PI * 2);
    ctx.fill();

    // 머리
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, -12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 눈과 빨간 둥근 코
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(3, -13, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(6, -10, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // 익살스러운 미소
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(4, -8, 5, 0.2, Math.PI * 0.8);
    ctx.stroke();

    // 광대 3지창 방울 모자
    ctx.fillStyle = '#8b5cf6';
    ctx.beginPath();
    ctx.moveTo(-11, -18);
    ctx.lineTo(11, -18);
    ctx.lineTo(8, -30);
    ctx.lineTo(0, -22);
    ctx.lineTo(-8, -30);
    ctx.closePath();
    ctx.fill();

    // 방울
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-8, -30, 3, 0, Math.PI * 2);
    ctx.arc(8, -30, 3, 0, Math.PI * 2);
    ctx.arc(0, -18, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 처치 카운트 표시 (4마리 중 처치한 수)
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${this.killedCount}/4`, 0, -34);

    ctx.restore();
  }
}

window.ABILITIES = ABILITIES;
window.Projectile = Projectile;
window.FrozenEnemy = FrozenEnemy;
window.MagicClown = MagicClown;
window.drawKirbyHat = drawKirbyHat;
