// Boss AI and Pattern Implementation for Kirby Agent 1
// 1st Boss: Clay (클레이) - Master of Earth & Vines

class ClayBoss {
  constructor(x, y, mode = 'normal') {
    this.x = x;
    this.y = y;
    this.width = 90;
    this.height = 95;
    this.mode = mode; // 'normal' or 'extra'
    // 능력치 (요구사항: 보스 클레이 에너지 25)
    this.maxHp = 25;
    this.hp = this.maxHp;
    this.vx = 0;
    this.vy = 0;
    this.facing = -1; // -1: 좌, 1: 우
    this.isDead = false;
    this.state = 'intro'; // 'intro', 'idle', 'skill1_throw', 'skill1_dash', 'skill2_sphere', 'skill3_vine', 'skill4_poison', 'hurt'
    this.stateTimer = 80;

    // 스킬 관련
    this.clayShotsRemaining = 0;
    this.sphereShotsRemaining = 0;
    this.vineTarget = null;
    this.vines = [];
    this.poisonPools = [];

    // 애니메이션
    this.animTime = 0;
    this.color = (mode === 'extra') ? '#7f1d1d' : '#92400e'; // 엑스트라는 암적색 점토
    this.glowColor = (mode === 'extra') ? '#ef4444' : '#f59e0b';
    this.shake = 0;
    this.isDodgeJumping = false;
  }

  takeDamage(amount) {
    if (this.isDead || this.state === 'intro') return;
    this.hp = Math.max(0, this.hp - amount);
    this.shake = 6;
    window.soundEngine.playHit();

    if (this.hp <= 0) {
      this.isDead = true;
      this.state = 'dead';
      this.stateTimer = 180;
      window.soundEngine.playBossRoar();
    }
  }

  update(kirby, stage) {
    this.animTime += 0.1;
    if (this.shake > 0) this.shake *= 0.8;

    // 보스 사망 연출
    if (this.isDead) {
      this.stateTimer--;
      if (Math.random() < 0.3) {
        stage.spawnExplosion(this.x + Math.random() * this.width, this.y + Math.random() * this.height);
      }
      return;
    }

    // 커비 방향 바라보기 (돌진 중이 아닐 때)
    if (this.state !== 'skill1_dash') {
      this.facing = (kirby.x < this.x + this.width / 2) ? -1 : 1;
    }

    // 독 웅덩이 업데이트 (요구사항: 바닥에 떨어진 독을 밟고 있는 동안 1초에 2씩 데미지)
    for (let i = this.poisonPools.length - 1; i >= 0; i--) {
      const p = this.poisonPools[i];
      p.life--;
      if (p.life <= 0) {
        this.poisonPools.splice(i, 1);
        continue;
      }
      // 커비 접촉 데미지 (1초에 2씩 데미지: 30프레임마다 1 데미지)
      if (Math.hypot(kirby.x + 16 - p.x, kirby.y + 16 - p.y) < p.radius) {
        if (kirby.isIceGuarding) continue; // 꽁꽁 가드 완전 방어!
        if (!p.damageTimer) p.damageTimer = 0;
        p.damageTimer++;
        if (p.damageTimer >= 30) {
          p.damageTimer = 0;
          if (stage && stage.kirbyTakeDamage) {
            stage.kirbyTakeDamage(1, false);
          } else if (typeof kirby.takeDamage === 'function') {
            kirby.takeDamage(1, false);
          }
        }
      }
    }

    // 덩굴 업데이트 (요구사항: 공격력 4)
    for (let i = this.vines.length - 1; i >= 0; i--) {
      const v = this.vines[i];
      v.length += v.speed;
      v.life--;
      // 덩굴 충돌 판정
      const tipX = v.startX + Math.cos(v.angle) * v.length;
      const tipY = v.startY + Math.sin(v.angle) * v.length;
      if (Math.hypot(kirby.x + 16 - tipX, kirby.y + 16 - tipY) < 28) {
        if (kirby.isIceGuarding) {
          // 꽁꽁 가드에 덩굴이 부딪혀 산산조각남!
          v.life = 0;
          window.soundEngine.playIceGuard();
          if (stage && stage.spawnIceDebris) stage.spawnIceDebris(tipX, tipY);
          continue;
        }
        if (stage && stage.kirbyTakeDamage) {
          stage.kirbyTakeDamage(4, true); // 공격력 4
        } else if (typeof kirby.takeDamage === 'function') {
          kirby.takeDamage(4, true);
        }
        // 커비 속박 효과: 잠시 이동 정지 및 살짝 넉백
        kirby.vx = (this.facing === 1 ? -3 : 3);
        kirby.vy = -3;
        v.life = 0; // 덩굴 맞고 소멸
      }
      if (v.life <= 0 || v.length > 500) {
        this.vines.splice(i, 1);
      }
    }

    // 상태 머신
    this.stateTimer--;

    switch (this.state) {
      case 'intro':
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 40;
        }
        break;

      case 'idle':
        // 커비 추격 이동 (커비가 도망가더라도 스테이지 전체를 쫓아감)
        const distToKirbyClay = Math.abs((kirby.x + 18) - (this.x + this.width / 2));
        if (distToKirbyClay > 110) {
          const chaseSpeed = (this.mode === 'extra') ? 5.5 : 4.0;
          this.vx = this.facing * chaseSpeed;
          this.x += this.vx;
          const bLeft = stage.bossArenaLeft !== undefined ? stage.bossArenaLeft : 0;
          const bRight = stage.bossArenaRight !== undefined ? stage.bossArenaRight : stage.mapWidth;
          this.x = Math.max(bLeft, Math.min(bRight - this.width, this.x));
        } else {
          this.vx *= 0.8;
        }
        if (this.stateTimer <= 0) {
          this.chooseNextSkill();
        }
        break;

      // ==========================================
      // 기술 1: 클레이 투척 & 돌진
      // 노말: 클레이 3개 투척 후 돌진
      // 엑스트라: 클레이 4개 투척 후 돌진
      // ==========================================
      case 'skill1_throw':
        if (this.stateTimer % 22 === 0 && this.clayShotsRemaining > 0) {
          this.shootClay(kirby, stage);
          this.clayShotsRemaining--;
        }
        if (this.clayShotsRemaining <= 0 && this.stateTimer <= 0) {
          // 돌진 준비
          this.state = 'skill1_dash';
          this.stateTimer = 65;
          const dashSpeed = (this.mode === 'extra') ? 14 : 10;
          this.vx = this.facing * dashSpeed;
          window.soundEngine.playBossRoar();
        }
        break;

      case 'skill1_dash':
        this.x += this.vx;
        // 커비 충돌 체크 (돌진 데미지)
        if (this.checkCollisionWithKirby(kirby)) {
          if (kirby.isIceGuarding) {
            // 꽁꽁 가드 얼음 돔에 부딪혀 보스가 튕겨남!
            this.vx = -this.vx * 0.5;
            window.soundEngine.playIceGuard();
            if (stage && stage.addScreenShake) stage.addScreenShake(6);
          } else {
            const dmg = (this.mode === 'extra') ? 5 : 4;
            if (stage && stage.kirbyTakeDamage) {
              stage.kirbyTakeDamage(dmg, true);
            } else if (typeof kirby.takeDamage === 'function') {
              kirby.takeDamage(dmg, true);
            }
          }
        }
        // 벽 충돌 시 쿵!
        const bLeft = stage.bossArenaLeft !== undefined ? stage.bossArenaLeft : 0;
        const bRight = stage.bossArenaRight !== undefined ? stage.bossArenaRight : stage.mapWidth;
        if (this.x < bLeft || this.x + this.width > bRight) {
          this.x = Math.max(bLeft, Math.min(bRight - this.width, this.x));
          this.vx = 0;
          this.state = 'idle';
          this.stateTimer = 50;
          stage.addScreenShake(8);
          window.soundEngine.playBombExplode();
        }
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 45;
        }
        break;

      // ==========================================
      // 기술 2: 커다란 구체 투척
      // 노말: 거대 구체 1개
      // 엑스트라: 거대 구체 2개 연속 투척
      // ==========================================
      case 'skill2_sphere':
        if (this.stateTimer === 45 || (this.mode === 'extra' && this.stateTimer === 15)) {
          this.throwGiantSphere(kirby, stage);
        }
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 55;
        }
        break;

      // ==========================================
      // 기술 3: 덩굴을 던져서 커비를 잡는다
      // 엑스트라 모드에서는 덩굴 속도가 빨라진다!
      // ==========================================
      case 'skill3_vine':
        if (this.stateTimer === 40) {
          this.shootVine(kirby, stage);
        }
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 50;
        }
        break;

      // ==========================================
      // 기술 4 (★ 엑스트라 모드 전용 ★): 입에서 독을 발사!
      // ==========================================
      case 'skill4_poison':
        if (this.stateTimer % 6 === 0 && this.stateTimer > 20) {
          this.spitPoison(kirby, stage);
        }
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 60;
        }
        break;
    }

    // 바닥 중력
    this.vy += 0.6;
    this.y += this.vy;
    if (this.y + this.height > stage.groundY) {
      this.y = stage.groundY - this.height;
      this.vy = 0;
      this.isDodgeJumping = false;
      if (this.isKnockedUp) {
        this.isKnockedUp = false;
        this.takeDamage(1); // 스파이럴 뿔 낙하 대미지 1
        stage.spawnExplosion(this.x + this.width / 2, this.y + this.height);
        stage.addScreenShake(6);
        window.soundEngine.playHit();
      }
    }
  }

  chooseNextSkill() {
    const skills = ['skill1', 'skill2', 'skill3'];
    if (this.mode === 'extra') {
      skills.push('skill4'); // 엑스트라 모드 독 발사
    }

    const chosen = skills[Math.floor(Math.random() * skills.length)];

    if (chosen === 'skill1') {
      this.state = 'skill1_throw';
      this.clayShotsRemaining = (this.mode === 'extra') ? 4 : 3;
      this.stateTimer = this.clayShotsRemaining * 22 + 10;
    } else if (chosen === 'skill2') {
      this.state = 'skill2_sphere';
      this.stateTimer = (this.mode === 'extra') ? 70 : 60;
    } else if (chosen === 'skill3') {
      this.state = 'skill3_vine';
      this.stateTimer = 60;
    } else if (chosen === 'skill4') {
      this.state = 'skill4_poison';
      this.stateTimer = 80;
      window.soundEngine.playBossRoar();
    }
  }

  shootClay(kirby, stage) {
    const startX = (this.facing === 1) ? this.x + this.width : this.x;
    const startY = this.y + 35;
    const dx = (kirby.x + 16) - startX;
    const dy = (kirby.y + 16) - startY;
    const angle = Math.atan2(dy, dx);
    const speed = (this.mode === 'extra') ? 7.5 : 5.5;

    stage.bossProjectiles.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 12,
      damage: 3, // 요구사항: 일반 클레이 던지기 공격력 3
      type: 'clay_bullet',
      life: 120,
      color: '#d97706'
    });
    window.soundEngine.playHit();
  }

  throwGiantSphere(kirby, stage) {
    const startX = this.x + this.width / 2;
    const startY = this.y - 10;
    const dir = this.facing;
    const speedX = dir * ((this.mode === 'extra') ? 6.5 : 5);

    stage.bossProjectiles.push({
      x: startX,
      y: startY,
      vx: speedX,
      vy: -5,
      radius: 26,
      damage: 5, // 요구사항: 큰 클레이 던지기는 데미지 5
      type: 'giant_sphere',
      gravity: 0.35,
      life: 160,
      color: '#78350f'
    });
    window.soundEngine.playBossRoar();
  }

  shootVine(kirby, stage) {
    const startX = this.x + this.width / 2;
    const startY = this.y + this.height - 15;
    const dx = (kirby.x + 16) - startX;
    const dy = (kirby.y + 16) - startY;
    const angle = Math.atan2(dy, dx);
    const speed = (this.mode === 'extra') ? 16 : 9; // 엑스트라는 덩굴 속도 대폭 증가!

    this.vines.push({
      startX,
      startY,
      angle,
      length: 0,
      speed,
      life: 45
    });
  }

  spitPoison(kirby, stage) {
    const startX = (this.facing === 1) ? this.x + this.width : this.x;
    const startY = this.y + 40;
    const spread = (Math.random() - 0.5) * 3;
    const vx = this.facing * (6 + Math.random() * 4);
    const vy = -2 + spread;

    stage.bossProjectiles.push({
      x: startX,
      y: startY,
      vx,
      vy,
      radius: 10,
      damage: 8,
      type: 'poison_spit',
      gravity: 0.3,
      life: 90,
      onGround: (bx, by) => {
        // 착지 시 바닥 독 웅덩이 생성
        this.poisonPools.push({
          x: bx,
          y: by,
          radius: 28,
          life: 180 // 3초간 잔류
        });
      }
    });
  }

  checkCollisionWithKirby(kirby) {
    return (
      kirby.x < this.x + this.width &&
      kirby.x + 32 > this.x &&
      kirby.y < this.y + this.height &&
      kirby.y + 32 > this.y
    );
  }

  draw(ctx, cameraX, cameraY) {
    const rx = this.x - cameraX + (Math.random() - 0.5) * this.shake;
    const ry = this.y - cameraY;

    ctx.save();

    // 1. 독 웅덩이 그리기
    this.poisonPools.forEach(p => {
      ctx.fillStyle = 'rgba(168, 85, 247, 0.65)';
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(p.x - cameraX, p.y - cameraY, p.radius, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // 2. 덩굴 그리기
    this.vines.forEach(v => {
      const sx = v.startX - cameraX;
      const sy = v.startY - cameraY;
      const ex = sx + Math.cos(v.angle) * v.length;
      const ey = sy + Math.sin(v.angle) * v.length;

      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 10;
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + ex) / 2, (sy + ey) / 2 - 25, ex, ey);
      ctx.stroke();

      // 덩굴 끝 가시 클로
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.arc(ex, ey, 9, 0, Math.PI * 2);
      ctx.fill();
    });

    // 3. 보스 클레이 본체
    ctx.translate(rx + this.width / 2, ry + this.height / 2);
    ctx.scale(this.facing, 1);

    // 점토 골렘 형태 바디
    ctx.fillStyle = this.color;
    ctx.strokeStyle = this.glowColor;
    ctx.lineWidth = 4;
    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 14;

    // 몸통
    ctx.beginPath();
    ctx.roundRect(-this.width / 2, -this.height / 2, this.width, this.height, 24);
    ctx.fill();
    ctx.stroke();

    // 거대한 바위 주먹들
    ctx.fillStyle = '#78350f';
    const punchAnim = Math.sin(this.animTime * 3) * 6;
    ctx.beginPath();
    ctx.arc(38, 12 + punchAnim, 20, 0, Math.PI * 2);
    ctx.arc(-38, 12 - punchAnim, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 붉은 발광 눈
    ctx.fillStyle = (this.mode === 'extra') ? '#ef4444' : '#facc15';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(14, -12, 6, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(-14, -12, 6, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 입 (독을 뿜을 땐 크게 벌림)
    if (this.state === 'skill4_poison') {
      ctx.fillStyle = '#581c87';
      ctx.beginPath();
      ctx.arc(0, 16, 16, 0, Math.PI);
      ctx.fill();
    } else {
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(-18, 12, 36, 6);
    }

    // 이마의 고대 문양
    ctx.fillStyle = this.glowColor;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚡', 0, -24);

    // 필살기 점프 회피 시각적 연출 (요구사항 1)
    if (this.isDodgeJumping) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 15px "Jua", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💨 점프 회피!', 0, -this.height / 2 - 14);
    }

    ctx.restore();
  }
}

// ============================================================================
// 2nd Boss: Scratch (스크래치) - Terror of the Splash Beach
// ============================================================================
class ScratchBoss {
  constructor(x, y, mode = 'normal') {
    this.name = '스크래치';
    this.x = x;
    this.y = y;
    this.width = 96;
    this.height = 96;
    this.mode = mode; // 'normal' or 'extra'

    // 능력치 (요구사항 1.9: 에너지는 40)
    this.maxHp = (mode === 'extra') ? 45 : 40;
    this.hp = this.maxHp;
    this.vx = 0;
    this.vy = 0;
    this.speed = (mode === 'extra') ? 2.6 : 2.0;
    this.facing = -1; // -1: 좌, 1: 우
    this.isDead = false;
    this.isGrounded = false;
    this.state = 'intro'; // 'intro', 'chase', 'hand_strike', 'bubble_attack', 'homing_ink', 'seed_attack', 'ink_blind', 'summon_mobs'
    this.stateTimer = 80;

    // 점프 및 발판 이동 AI
    this.jumpCooldown = 0;
    this.dropCooldown = 0;
    this.isDropping = false;
    this.dropTimer = 0;
    this.dropFromPlatform = null;

    // 공격 패턴 변수
    this.bubblesRemaining = 0;
    this.bubbleTimer = 0;
    this.dodgeChance = 0.50; // 요구사항 1.7: 커비의 필살 공격을 50%의 확률로 점프 피한다
    this.isDodgeJumping = false;

    // 쿨타임 관리
    this.patternCooldowns = {
      hand: 0,
      bubble: 0,
      ink: 0,
      seed: 0,
      blind: 0,
      summon: 1800 // 첫 소환은 30초 후부터
    };

    // 애니메이션
    this.animTime = 0;
    this.shake = 0;
    this.handSwipeAnim = 0;
    this.roarAnim = 0;
  }

  takeDamage(amount) {
    if (this.isDead || this.state === 'intro') return;
    this.hp = Math.max(0, this.hp - amount);
    this.shake = 7;
    window.soundEngine.playHit();

    if (this.hp <= 0) {
      this.isDead = true;
      this.state = 'dead';
      this.stateTimer = 180;
      window.soundEngine.playBossRoar();
    }
  }

  update(kirby, stage) {
    this.animTime += 0.12;
    if (this.shake > 0) this.shake *= 0.82;
    if (this.jumpCooldown > 0) this.jumpCooldown--;
    if (this.dropCooldown > 0) this.dropCooldown--;

    // 쿨타임 감소
    for (const k in this.patternCooldowns) {
      if (this.patternCooldowns[k] > 0) this.patternCooldowns[k]--;
    }

    // 사망 연출
    if (this.isDead) {
      this.stateTimer--;
      if (Math.random() < 0.35) {
        stage.spawnExplosion(this.x + Math.random() * this.width, this.y + Math.random() * this.height);
      }
      return;
    }

    // 커비와의 상대 위치
    const dx = (kirby.x + 18) - (this.x + this.width / 2);
    const dy = (kirby.y + 18) - (this.y + this.height / 2);
    const dist = Math.hypot(dx, dy);

    // 돌진/휘두르기 중이 아닐 때 커비 바라보기
    if (this.state !== 'hand_strike') {
      this.facing = dx > 0 ? 1 : -1;
    }

    // 1.8 스크래치는 일반 몹들과 마찬가지로 발판을 밟으면서 이동 가능하고 커비를 쫓아갈 수 있다.
    this.updatePlatformAI(kirby, stage, dx, dy, dist);

    // 상태 머신 업데이트
    this.stateTimer--;

    switch (this.state) {
      case 'intro':
        this.vx = 0;
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 60;
        }
        break;

      case 'chase':
        // 커비 추격 이동
        if (Math.abs(dx) > 40) {
          this.vx = this.facing * this.speed;
        } else {
          this.vx *= 0.6;
        }

        // 패턴 선택 검사
        if (this.stateTimer <= 0 || dist < 120) {
          this.chooseNextPattern(kirby, stage, dist);
        }
        break;

      // 1.1 손으로 때리기 (공격력 5)
      case 'hand_strike':
        this.handSwipeAnim += 0.18;
        if (this.stateTimer > 30) {
          // 전방 맹렬한 대시
          this.vx = this.facing * (this.mode === 'extra' ? 10 : 8);
          // 커비 충돌 검사
          if (this.checkCollisionWithKirby(kirby)) {
            if (stage && stage.kirbyTakeDamage) {
              stage.kirbyTakeDamage(5, true);
            }
            this.stateTimer = 25; // 타격 후 마무리 딜레이
          }
        } else {
          this.vx *= 0.7;
        }
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 50;
          this.patternCooldowns.hand = 120;
        }
        break;

      // 1.2 큰 비누방울 연속 날리기 (노말 2개, 엑스트라 3개)
      case 'bubble_attack':
        this.vx *= 0.5;
        this.bubbleTimer--;
        if (this.bubbleTimer <= 0 && this.bubblesRemaining > 0) {
          this.shootLargeBubble(kirby, stage);
          this.bubblesRemaining--;
          this.bubbleTimer = (this.mode === 'extra') ? 22 : 28;
        }
        if (this.bubblesRemaining <= 0 && this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 45;
          this.patternCooldowns.bubble = 180;
        }
        break;

      // 1.3 유도 먹물 발사 (추적 후 근처 폭발 공격력 10)
      case 'homing_ink':
        this.vx *= 0.5;
        if (this.stateTimer === 35) {
          this.shootHomingInk(kirby, stage);
          if (this.mode === 'extra') {
            // 엑스트라는 살짝 시간차로 하나 더 발사
            setTimeout(() => {
              if (!this.isDead && stage) this.shootHomingInk(kirby, stage);
            }, 300);
          }
        }
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 50;
          this.patternCooldowns.ink = 200;
        }
        break;

      // 1.4 씨앗 공격 (에너지 50% 이하일 때: 씨앗 공격력 3, 떨어진 자리 덩굴 생성, 덩굴 부딪힘 5, 덩굴 에너지 3)
      case 'seed_attack':
        this.vx *= 0.3;
        if (this.stateTimer === 45) {
          this.shootSeeds(kirby, stage);
        }
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 60;
          this.patternCooldowns.seed = 240;
        }
        break;

      // 1.5 먹물 공격 (5초간 화면의 1/3을 먹물로 가림)
      case 'ink_blind':
        this.vx = 0;
        if (this.stateTimer === 35) {
          if (stage && stage.triggerInkBlind) {
            stage.triggerInkBlind(5); // 5초간 화면 1/3 가림
          }
          window.soundEngine.playBossRoar();
          stage.addScreenShake(6);
        }
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 55;
          this.patternCooldowns.blind = 360;
        }
        break;

      // 1.6 몹 소환 (노말 3마리, 엑스트라 5마리 랜덤 소환)
      case 'summon_mobs':
        this.vx = 0;
        if (this.stateTimer === 35) {
          this.summonBeachMobs(stage);
          window.soundEngine.playBossRoar();
          stage.addScreenShake(5);
        }
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 60;
          this.patternCooldowns.summon = 3600; // 1분(60fps × 60초)
        }
        break;
    }

    // 물리 및 플랫폼 이동 적용
    this.applyPhysics(stage);
  }

  // 1.8 발판 AI (점프 도약, 드롭다운, 커비 추적)
  updatePlatformAI(kirby, stage, dx, dy, dist) {
    if (this.state === 'hand_strike') return;

    // 1. 커비가 위층(dy < -35)에 있을 때 상단 발판으로 점프 도약
    if (dy < -35 && this.isGrounded && this.jumpCooldown <= 0) {
      const upperPlat = stage.platforms.find(p =>
        p.y < this.y && p.y >= this.y - 150 &&
        this.x + this.width + 60 > p.x && this.x - 60 < p.x + p.w
      );
      if (upperPlat) {
        this.vy = -12.5;
        this.isGrounded = false;
        this.jumpCooldown = 60;
        window.soundEngine.playJump();
        stage.spawnJumpStars(this.x + this.width / 2, this.y + this.height);
        return;
      }
    }

    // 2. 커비가 아래층(dy > 35)에 있을 때 아래 발판으로 드롭다운
    if (dy > 35 && this.isGrounded && this.y < stage.groundY - 50 && this.dropCooldown <= 0 && !this.isDropping) {
      this.isDropping = true;
      this.dropTimer = 22;
      this.dropCooldown = 75;
      this.dropFromPlatform = stage.platforms.find(p =>
        this.x + this.width > p.x && this.x < p.x + p.w &&
        Math.abs(this.y + this.height - p.y) < 15
      );
      return;
    }

    // 3. 발판 끝자락 갭 점프 (전방에 바닥이 없을 때 도약하여 건너감)
    if (this.isGrounded && !this.hasGroundAhead(stage, this.x, this.y, this.width, this.height, this.facing)) {
      if (this.jumpCooldown <= 0) {
        this.vy = -11.5;
        this.vx = this.facing * Math.max(this.speed * 2.2, 6.0);
        this.isGrounded = false;
        this.jumpCooldown = 50;
        window.soundEngine.playJump();
        stage.spawnJumpStars(this.x + this.width / 2, this.y + this.height);
      } else {
        this.vx = 0;
      }
    }
  }

  hasGroundAhead(stage, x, y, w, h, facing) {
    const checkX = x + (facing > 0 ? w + 16 : -16);
    const checkY = y + h + 16;
    return stage.platforms.some(p =>
      checkX >= p.x && checkX <= p.x + p.w &&
      checkY >= p.y && checkY <= p.y + p.h + 24
    );
  }

  applyPhysics(stage) {
    // 수평 이동 및 스테이지 전체 이동 제한
    this.x += this.vx;
    const bLeft = (stage.bossArenaLeft !== undefined) ? stage.bossArenaLeft : 0;
    const bRight = (stage.bossArenaRight !== undefined) ? stage.bossArenaRight : stage.mapWidth;
    if (this.x < bLeft) {
      this.x = bLeft;
      this.vx = 0;
    }
    if (this.x + this.width > bRight) {
      this.x = bRight - this.width;
      this.vx = 0;
    }

    // 드롭다운 타이머
    if (this.dropTimer > 0) {
      this.dropTimer--;
      if (this.dropTimer <= 0) {
        this.isDropping = false;
        this.dropFromPlatform = null;
      }
    }

    // 중력
    this.vy = Math.min(13, this.vy + 0.65);
    this.y += this.vy;

    // 발판 착지
    this.isGrounded = false;
    for (const p of stage.platforms) {
      if (this.isDropping && (p === this.dropFromPlatform || p.y <= this.y + 20)) {
        continue;
      }
      if (
        this.x + this.width > p.x &&
        this.x < p.x + p.w &&
        this.y + this.height >= p.y &&
        this.y + this.height <= p.y + p.h + 16 &&
        this.vy >= 0
      ) {
        this.y = p.y - this.height;
        this.vy = 0;
        this.isGrounded = true;
        this.isDropping = false;
        this.dropFromPlatform = null;
        this.isDodgeJumping = false;
        if (this.isKnockedUp) {
          this.isKnockedUp = false;
          this.takeDamage(1); // 스파이럴 뿔 낙하 대미지 1
          stage.spawnExplosion(this.x + this.width / 2, this.y + this.height);
          stage.addScreenShake(6);
          window.soundEngine.playHit();
        }
        break;
      }
    }

    // 최하단 지면 착지
    if (this.y + this.height >= stage.groundY) {
      this.y = stage.groundY - this.height;
      this.vy = 0;
      this.isGrounded = true;
      this.isDropping = false;
      this.isDodgeJumping = false;
      if (this.isKnockedUp) {
        this.isKnockedUp = false;
        this.takeDamage(1); // 스파이럴 뿔 낙하 대미지 1
        stage.spawnExplosion(this.x + this.width / 2, this.y + this.height);
        stage.addScreenShake(6);
        window.soundEngine.playHit();
      }
    }
  }

  chooseNextPattern(kirby, stage, dist) {
    const available = [];

    // 근접 시 손으로 때리기 우선
    if (dist < 130 && this.patternCooldowns.hand <= 0) {
      available.push('hand_strike', 'hand_strike');
    }

    if (this.patternCooldowns.bubble <= 0) available.push('bubble_attack');
    if (this.patternCooldowns.ink <= 0) available.push('homing_ink');

    // 1.4 보스의 에너지가 50 이하(또는 50% 이하)로 떨어지면 씨앗 공격 가능!
    const isHalfHp = (this.hp <= 50 && (this.hp <= 20 || this.hp <= this.maxHp * 0.5));
    if (isHalfHp && this.patternCooldowns.seed <= 0) {
      available.push('seed_attack', 'seed_attack');
    }

    if (this.patternCooldowns.blind <= 0) available.push('ink_blind');
    if (this.patternCooldowns.summon <= 0) available.push('summon_mobs');

    if (available.length === 0) {
      this.state = 'chase';
      this.stateTimer = 40;
      return;
    }

    const next = available[Math.floor(Math.random() * available.length)];
    this.state = next;

    if (next === 'hand_strike') {
      this.stateTimer = 55;
      this.handSwipeAnim = 0;
      window.soundEngine.playBossRoar();
    } else if (next === 'bubble_attack') {
      this.bubblesRemaining = (this.mode === 'extra') ? 2 : 1; // 수정: 노말 1개, 엑스트라 2개
      this.bubbleTimer = 10;
      this.stateTimer = this.bubblesRemaining * 35 + 20;
    } else if (next === 'homing_ink') {
      this.stateTimer = 55;
      window.soundEngine.playHit();
    } else if (next === 'seed_attack') {
      this.stateTimer = 65;
      window.soundEngine.playBossRoar();
    } else if (next === 'ink_blind') {
      this.stateTimer = 55;
    } else if (next === 'summon_mobs') {
      this.stateTimer = 60;
    }
  }

  // 1.2 큰 비누방울 발사
  shootLargeBubble(kirby, stage) {
    const startX = (this.facing === 1) ? this.x + this.width + 10 : this.x - 10;
    const startY = this.y + 35;
    const dx = (kirby.x + 18) - startX;
    const dy = (kirby.y + 18) - startY;
    const angle = Math.atan2(dy, dx);
    const speed = (this.mode === 'extra') ? 5.8 : 4.6;

    stage.bossProjectiles.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 30, // 큰 비누방울
      damage: 0, // 직접 피해보다는 비눗방울에 갇히는 효과
      type: 'scratch_bubble',
      life: 200,
      animTime: 0,
      color: '#38bdf8',
      onHitKirby: () => {
        // 커비가 비눗방울에 부딪히면 갇힘!
        if (stage && stage.trapKirbyInBubble) {
          stage.trapKirbyInBubble();
        }
      }
    });

    window.soundEngine.playJump();
  }

  // 1.3 유도 먹물 발사 (호밍 + 근처에서 공격력 10 폭발)
  shootHomingInk(kirby, stage) {
    const startX = this.x + this.width / 2;
    const startY = this.y + 15;

    stage.bossProjectiles.push({
      x: startX,
      y: startY,
      vx: this.facing * 4,
      vy: -5,
      radius: 15,
      damage: 10, // 요구사항 1.3: 커비의 근처에 가면 10의 공격력으로 폭발
      type: 'homing_ink',
      life: 220,
      homing: true,
      homingSpeed: (this.mode === 'extra') ? 5.2 : 4.2,
      explodeRadius: 65,
      hasExploded: false,
      color: '#0f172a'
    });

    window.soundEngine.playHit();
  }

  // 1.4 씨앗 발사 (공격력 3, 착지 시 덩굴 생성)
  shootSeeds(kirby, stage) {
    const seedCount = (this.mode === 'extra') ? 4 : 3;
    for (let i = 0; i < seedCount; i++) {
      const spreadVx = this.facing * (4 + i * 2.2) + (Math.random() - 0.5) * 2;
      const startX = this.x + this.width / 2;
      const startY = this.y + 10;

      stage.bossProjectiles.push({
        x: startX,
        y: startY,
        vx: spreadVx,
        vy: -7 - Math.random() * 3,
        radius: 10,
        damage: 3, // 요구사항 1.4: 씨앗에 맞으면 공격력 3
        type: 'vine_seed',
        gravity: 0.38,
        life: 140,
        color: '#15803d',
        onGround: (sx, sy) => {
          // 씨앗이 떨어진 자리에 덩굴 생성! (부딪히면 5, 체력 3)
          if (stage && stage.spawnScratchVine) {
            stage.spawnScratchVine(sx, sy);
          }
        }
      });
    }
  }

  // 1.6 몹 소환 (노말 3마리, 엑스트라 5마리 랜덤 소환)
  summonBeachMobs(stage) {
    const count = (this.mode === 'extra') ? 5 : 3;
    const mobTypes = ['laser_mob', 'squid_mob', 'fish_mob'];

    for (let i = 0; i < count; i++) {
      const chosenType = mobTypes[Math.floor(Math.random() * mobTypes.length)];
      const spawnX = Math.max(stage.bossArenaLeft + 50, Math.min(stage.bossArenaRight - 60, this.x + (i - Math.floor(count / 2)) * 140));
      const spawnY = this.y - 30;

      const newMob = stage.createEnemy(spawnX, spawnY, chosenType);
      stage.enemies.push(newMob);
      stage.spawnExplosion(spawnX + 16, spawnY + 16);
    }
    stage.game.showSpeech('스크래치의 포효!', `스크래치가 해변의 부하 몹 ${count}마리를 소환했습니다!`);
  }

  checkCollisionWithKirby(kirby) {
    return (
      kirby.x < this.x + this.width &&
      kirby.x + 32 > this.x &&
      kirby.y < this.y + this.height &&
      kirby.y + 32 > this.y
    );
  }

  draw(ctx, cameraX, cameraY) {
    const rx = this.x - cameraX + (Math.random() - 0.5) * this.shake;
    const ry = this.y - cameraY;

    ctx.save();
    ctx.translate(rx + this.width / 2, ry + this.height / 2);
    ctx.scale(this.facing, 1);

    // 1. 거대한 등껍질 및 본체
    const bodyColor = (this.mode === 'extra') ? '#1e3a5f' : '#0f766e'; // 짙은 해양 청록색
    const shellColor = (this.mode === 'extra') ? '#0c1b2f' : '#134e4a';
    const accentColor = (this.mode === 'extra') ? '#ef4444' : '#06b6d4';

    // 등껍질 가시들
    ctx.fillStyle = shellColor;
    for (let a = -1.2; a <= 1.2; a += 0.6) {
      ctx.beginPath();
      ctx.moveTo(-10 + Math.cos(a) * 35, -10 + Math.sin(a) * 35);
      ctx.lineTo(-24 + Math.cos(a) * 55, -20 + Math.sin(a) * 55);
      ctx.lineTo(10 + Math.cos(a) * 35, 10 + Math.sin(a) * 35);
      ctx.fill();
    }

    // 메인 몸통 (육중한 갑각)
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-this.width / 2 + 6, -this.height / 2 + 10, this.width - 12, this.height - 20, 26);
    ctx.fill();
    ctx.stroke();

    // 먹물 주머니 (등 뒤에 불룩 솟아오른 보라빛 먹물샘)
    ctx.fillStyle = '#311042';
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-22, -26, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 두 눈 (흉포한 눈빛)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(16, -14, 8, 11, 0.2, 0, Math.PI * 2);
    ctx.ellipse(32, -14, 7, 10, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = (this.mode === 'extra') ? '#ef4444' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(19, -14, 4, 0, Math.PI * 2);
    ctx.arc(34, -14, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // 입과 날카로운 이빨
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(10, 8, 32, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let tx = 14; tx <= 36; tx += 6) {
      ctx.beginPath();
      ctx.moveTo(tx, 8);
      ctx.lineTo(tx + 3, 14);
      ctx.lineTo(tx + 6, 8);
      ctx.fill();
    }

    // 2. 거대한 스크래치 손/집게발 (손 때리기 애니메이션 포함)
    ctx.save();
    let clawAngle = (this.state === 'hand_strike') ? Math.sin(this.handSwipeAnim * 4) * 1.2 : Math.sin(this.animTime * 2) * 0.25;
    ctx.translate(28, 12);
    ctx.rotate(clawAngle);

    // 손목/팔
    ctx.fillStyle = shellColor;
    ctx.fillRect(0, -10, 26, 20);

    // 3개의 날카로운 거대 손톱
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    for (let c = -1; c <= 1; c++) {
      ctx.beginPath();
      ctx.moveTo(24, c * 8 - 4);
      ctx.lineTo(48, c * 14);
      ctx.lineTo(24, c * 8 + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 뒷손
    ctx.fillStyle = '#0b524c';
    ctx.beginPath();
    ctx.arc(-26, 18, 14, 0, Math.PI * 2);
    ctx.fill();

    // 1.7 점프 회피 텍스트
    if (this.isDodgeJumping) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 15px "Jua", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💨 50% 점프 회피!', 0, -this.height / 2 - 16);
    }

    // 비눗방울 발사 중 연출
    if (this.state === 'bubble_attack') {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(38, 12, 10 + Math.sin(this.animTime * 10) * 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

window.ClayBoss = ClayBoss;
window.ScratchBoss = ScratchBoss;

// ============================================================================
// 3rd Boss: Wild (와일드) - Savage Ruler of Blizzard Frozen Peak
// ============================================================================
class WildBoss {
  constructor(x, y, mode = 'normal') {
    this.name = '와일드';
    this.x = x;
    this.y = y;
    this.width = 96;
    this.height = 68;
    this.mode = mode; // 'normal' or 'extra'

    // 능력치 (요구사항: 체력 40)
    this.maxHp = (mode === 'extra') ? 45 : 40;
    this.hp = this.maxHp;
    this.vx = 0;
    this.vy = 0;
    this.speed = (mode === 'extra') ? 3.0 : 2.4;
    this.facing = -1; // -1: 좌, 1: 우
    this.isDead = false;
    this.isGrounded = false;

    // 보스 상태 머신
    // 'intro', 'chase', 'soundwave', 'horn_charge', 'ice_boulder', 'clones', 'snowball_barrage', 'eye_laser', 'water_stream'
    this.state = 'intro';
    this.stateTimer = 70;

    // 공격 패턴 쿨타임 및 변수
    this.patternCooldowns = {
      soundwave: 100,
      horn_charge: 160,
      ice_boulder: 140,
      clones: 280,
      snowball_barrage: 320,
      eye_laser: 180,
      water_stream: 350
    };

    // 분신술로 생성된 분신들
    this.clones = [];

    // 눈덩이 폭격용 대기 큐 및 타이머
    this.pendingSnowballs = [];
    this.snowballTimer = 0;

    // 엑스트라 모드 전용 물줄기 방출 타이머 (2초 = 120프레임)
    this.waterStreamTimer = 0;
    this.isSprayingWater = false;

    // 레이저 타이머
    this.laserTimer = 0;

    // 애니메이션 변수
    this.animTime = 0;
    this.hitFlashTimer = 0;
    this.hornGlow = 0;
  }

  takeDamage(amount) {
    if (this.isDead) return;
    this.hp -= amount;
    this.hitFlashTimer = 8;
    if (this.hp <= 0) {
      this.hp = 0;
      this.isDead = true;
      this.state = 'defeat';
      this.stateTimer = 120;
      window.soundEngine.playBombExplode();
    }
  }

  update(kirby, stage) {
    this.animTime += 0.15;
    if (this.hitFlashTimer > 0) this.hitFlashTimer--;

    // 분신들 업데이트 (체력 1, 공격력 3)
    for (let ci = this.clones.length - 1; ci >= 0; ci--) {
      const clone = this.clones[ci];
      if (clone.isDead) {
        this.clones.splice(ci, 1);
        continue;
      }
      this.updateClone(clone, kirby, stage);
    }

    // 사망 상태
    if (this.isDead) {
      this.vx *= 0.85;
      this.vy += 0.5;
      this.y += this.vy;
      this.handleBossGround(stage);
      this.stateTimer--;
      if (this.stateTimer % 10 === 0) {
        stage.spawnExplosion(
          this.x + Math.random() * this.width,
          this.y + Math.random() * this.height
        );
      }
      return;
    }

    // 쿨타임 감소
    for (const key in this.patternCooldowns) {
      if (this.patternCooldowns[key] > 0) this.patternCooldowns[key]--;
    }

    // 1. 발구르기 눈덩이 폭격 진행 처리 (눈덩이 떨어지는 3초간 와일드는 공격 중지)
    if (this.state === 'snowball_barrage') {
      this.vx = 0;
      this.vy += 0.5;
      this.y += this.vy;
      this.handleBossGround(stage);
      this.stateTimer--;

      // 3초간 10개의 눈덩이를 순차적으로 떨어뜨림
      this.updateSnowballBarrage(stage);

      if (this.stateTimer <= 0) {
        this.state = 'chase';
        this.stateTimer = 60;
        this.patternCooldowns.snowball_barrage = 420;
      }
      return;
    }

    // 2. 엑스트라 전용 물줄기 방출 처리 (2초간 물을 내뿜고 플레이어 휩쓸림)
    if (this.state === 'water_stream') {
      this.vx = 0;
      this.vy += 0.5;
      this.y += this.vy;
      this.handleBossGround(stage);
      this.stateTimer--;

      this.updateWaterStream(kirby, stage);

      if (this.stateTimer <= 0) {
        this.isSprayingWater = false;
        this.state = 'chase';
        this.stateTimer = 60;
        this.patternCooldowns.water_stream = 400;
      }
      return;
    }

    // 3. 상태 머신
    switch (this.state) {
      case 'intro':
        this.stateTimer--;
        this.facing = (kirby.x < this.x) ? -1 : 1;
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 70;
        }
        break;

      case 'chase':
        this.facing = (kirby.x < this.x) ? -1 : 1;
        this.vx = this.facing * this.speed;
        this.vy += 0.55;
        this.x += this.vx;
        this.y += this.vy;
        this.handleBossGround(stage);

        // 아레나 경계 유지
        this.clampInArena(stage);

        // 커비와 접촉 시 기본 충돌 공격력 3
        if (this.checkKirbyCollision(kirby)) {
          kirby.takeDamage(3);
          stage.spawnExplosion(kirby.x + kirby.width / 2, kirby.y + kirby.height / 2);
        }

        this.stateTimer--;
        if (this.stateTimer <= 0) {
          this.pickNextPattern();
        }
        break;

      case 'soundwave':
        // 2.2 소리를 지르면 음파가 직진으로 발사된다 (공격력 3)
        this.vx = 0;
        this.facing = (kirby.x < this.x) ? -1 : 1;
        this.stateTimer--;

        // 준비 동작 후 음파 3연발 발사
        if (this.stateTimer === 35 || this.stateTimer === 25 || this.stateTimer === 15) {
          this.fireSoundwave(stage);
        }

        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 65;
          this.patternCooldowns.soundwave = 200;
        }
        break;

      case 'horn_charge':
        // 2.3 머리의 뿔을 이용해서 돌진한다 (공격력 5, 발판 없는 곳 무시 대쉬, 막힌벽 파괴)
        this.stateTimer--;
        this.hornGlow = 1.0;
        this.vy = 0; // 발판 없는 곳도 무시하고 공중/지면 수평 직진 돌진!
        this.x += this.facing * (this.mode === 'extra' ? 12.5 : 10.5);

        // 돌진 시 막힌 벽 및 파괴벽 파괴
        this.breakWallsInPath(stage);

        // 커비 타격 (공격력 5)
        if (this.checkKirbyCollision(kirby)) {
          kirby.takeDamage(5);
          stage.spawnExplosion(kirby.x + kirby.width / 2, kirby.y + kirby.height / 2);
          stage.addScreenShake(8);
        }

        // 아레나/스테이지 끝에 부딪히면 쿵 소리와 함께 스턴 후 복귀
        const bLeft = (stage.bossArenaLeft !== undefined) ? stage.bossArenaLeft : 0;
        const bRight = (stage.bossArenaRight !== undefined) ? stage.bossArenaRight : stage.mapWidth;
        if (this.x <= bLeft + 30 || this.x >= bRight - this.width - 30 || this.stateTimer <= 0) {
          window.soundEngine.playBombExplode();
          stage.addScreenShake(10);
          this.state = 'chase';
          this.stateTimer = 50;
          this.patternCooldowns.horn_charge = 260;
        }
        break;

      case 'ice_boulder':
        // 2.4 얼음 덩어리를 던진다 (데미지 5, 엑스트라 6)
        this.vx = 0;
        this.stateTimer--;
        this.facing = (kirby.x < this.x) ? -1 : 1;

        if (this.stateTimer === 25) {
          this.throwIceBoulder(kirby, stage);
        }

        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 60;
          this.patternCooldowns.ice_boulder = 220;
        }
        break;

      case 'clones':
        // 2.5 분신술을 통해 2개의 와일드를 더 만들어낸다 (분신 공격력 3, 체력 1, 엑스트라 4마리)
        this.vx = 0;
        this.stateTimer--;

        if (this.stateTimer === 25) {
          this.spawnClones(stage);
        }

        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 70;
          this.patternCooldowns.clones = 450;
        }
        break;

      case 'eye_laser':
        // 2.7 (엑스트라 모드 전용) 눈에서 레이저가 나온다. 수평 방향으로만 날아간다 (데미지 7)
        this.vx = 0;
        this.facing = (kirby.x < this.x) ? -1 : 1;
        this.stateTimer--;

        if (this.stateTimer === 30) {
          this.fireEyeLaser(stage);
        }

        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 60;
          this.patternCooldowns.eye_laser = 280;
        }
        break;
    }
  }

  pickNextPattern() {
    const candidates = [];
    if (this.patternCooldowns.soundwave <= 0) candidates.push('soundwave');
    if (this.patternCooldowns.horn_charge <= 0) candidates.push('horn_charge');
    if (this.patternCooldowns.ice_boulder <= 0) candidates.push('ice_boulder');
    if (this.patternCooldowns.clones <= 0 && this.clones.length === 0) candidates.push('clones');
    if (this.patternCooldowns.snowball_barrage <= 0) candidates.push('snowball_barrage');

    if (this.mode === 'extra') {
      if (this.patternCooldowns.eye_laser <= 0) candidates.push('eye_laser');
      if (this.patternCooldowns.water_stream <= 0) candidates.push('water_stream');
    }

    if (candidates.length === 0) {
      this.state = 'chase';
      this.stateTimer = 50;
      return;
    }

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.state = chosen;

    switch (chosen) {
      case 'soundwave':
        this.stateTimer = 50;
        break;
      case 'horn_charge':
        this.stateTimer = 65;
        this.facing = (this.x < 11800) ? 1 : -1; // 넓은 공간을 향해 돌진
        window.soundEngine.playJump();
        break;
      case 'ice_boulder':
        this.stateTimer = 45;
        break;
      case 'clones':
        this.stateTimer = 45;
        break;
      case 'snowball_barrage':
        // 2.6 발구르기 시전 및 10개 눈덩이 스케줄링 (3초 = 180프레임)
        this.stateTimer = 180;
        this.initSnowballBarrage();
        window.soundEngine.playBombExplode();
        break;
      case 'eye_laser':
        this.stateTimer = 55;
        break;
      case 'water_stream':
        this.stateTimer = 120; // 2초간 물 내뿜기
        this.isSprayingWater = true;
        window.soundEngine.playWaterSplash();
        break;
    }
  }

  // ==========================================
  // 공격 패턴 1: 음파 직진 발사 (공격력 3)
  // ==========================================
  fireSoundwave(stage) {
    if (window.soundEngine && window.soundEngine.playCutterThrow) {
      window.soundEngine.playCutterThrow();
    }
    const waveX = (this.facing > 0) ? this.x + this.width + 10 : this.x - 20;
    const waveY = this.y + 40;

    stage.bossProjectiles.push({
      type: 'wild_soundwave',
      x: waveX,
      y: waveY,
      vx: this.facing * 8.5,
      vy: 0,
      radius: 22,
      damage: 3,
      life: 140,
      facing: this.facing,
      animTime: 0
    });

    stage.addScreenShake(3);
  }

  // ==========================================
  // 공격 패턴 2: 뿔 돌진 중 벽 파괴
  // ==========================================
  breakWallsInPath(stage) {
    const checkBox = {
      x: this.facing > 0 ? this.x + this.width : this.x - 30,
      y: this.y + 10,
      w: 40,
      h: this.height - 20
    };

    // 1. 파괴벽 부수기
    for (const dw of stage.destructibleWalls) {
      if (!dw.isBroken) {
        if (checkBox.x < dw.x + dw.w && checkBox.x + checkBox.w > dw.x &&
            checkBox.y < dw.y + dw.h && checkBox.y + checkBox.h > dw.y) {
          dw.isBroken = true;
          window.soundEngine.playBombExplode();
          stage.spawnExplosion(dw.x + dw.w / 2, dw.y + dw.h / 2);
          stage.addScreenShake(8);
        }
      }
    }

    // 2. 막힌 벽도 파괴
    for (const sw of stage.solidWalls) {
      if (!sw.isBroken) {
        if (checkBox.x < sw.x + sw.w && checkBox.x + checkBox.w > sw.x &&
            checkBox.y < sw.y + sw.h && checkBox.y + checkBox.h > sw.y) {
          sw.isBroken = true;
          window.soundEngine.playBombExplode();
          stage.spawnExplosion(sw.x + sw.w / 2, sw.y + sw.h / 2);
          stage.addScreenShake(10);
        }
      }
    }
  }

  // ==========================================
  // 공격 패턴 3: 얼음 덩어리 투척 (데미지 5 / 엑스트라 6)
  // ==========================================
  throwIceBoulder(kirby, stage) {
    if (window.soundEngine && window.soundEngine.playJump) {
      window.soundEngine.playJump();
    }
    const bX = (this.facing > 0) ? this.x + this.width + 10 : this.x - 20;
    const bY = this.y + 20;

    const dx = (kirby.x + 18) - bX;
    const dist = Math.abs(dx);
    const vx = Math.sign(dx) * Math.min(8.5, Math.max(4.5, dist / 40));
    const vy = -8.0;

    const dmg = (this.mode === 'extra') ? 6 : 5;

    stage.bossProjectiles.push({
      type: 'wild_ice_boulder',
      x: bX,
      y: bY,
      vx: vx,
      vy: vy,
      radius: 26,
      damage: dmg,
      life: 200,
      rot: 0
    });
  }

  // ==========================================
  // 공격 패턴 4: 분신술 (2마리 / 엑스트라 4마리, 체력 1, 공격력 3)
  // 와일드 분신은 본체와 완전히 똑같이 생겨서 진짜와 구분되지 않으며,
  // 죽을 때 폭발 효과 없이 투명하게 페이드아웃되어 사라짐.
  // ==========================================
  spawnClones(stage) {
    window.soundEngine.playBombExplode();
    stage.addScreenShake(6);

    const count = (this.mode === 'extra') ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const offsetX = (i % 2 === 0 ? -1 : 1) * (100 + Math.floor(i / 2) * 90);
      const clone = {
        isClone: true,
        x: Math.max(stage.bossArenaLeft + 50, Math.min(stage.bossArenaRight - 100, this.x + offsetX)),
        y: this.y,
        width: this.width, // 본체와 완전히 동일한 크기 (90px)
        height: this.height, // 본체와 완전히 동일한 크기 (85px)
        hp: 1,
        maxHp: 1,
        attackPower: 3,
        vx: 0,
        vy: -7,
        facing: (offsetX < 0) ? 1 : -1,
        speed: (this.mode === 'extra') ? 3.4 : 2.8,
        jumpTimer: 20 + Math.floor(Math.random() * 30),
        animTime: Math.random() * 10,
        hitFlashTimer: 0,
        isDead: false,
        isDying: false,
        fadeAlpha: 1.0,
        takeDamage: function(amount) {
          if (this.isDying || this.isDead) return;
          this.hp -= amount;
          this.hitFlashTimer = 6;
          window.soundEngine.playHit();
          if (this.hp <= 0) {
            this.isDying = true;
            this.fadeAlpha = 1.0;
          }
        }
      };
      this.clones.push(clone);
      stage.spawnExplosion(clone.x + clone.width / 2, clone.y + clone.height / 2);
    }
  }

  updateClone(clone, kirby, stage) {
    // 분신 사망 처리: 폭발이나 효과 없이 조용히 투명하게 사라짐
    if (clone.isDying) {
      clone.fadeAlpha -= 0.06;
      clone.vx = 0;
      clone.vy = 0;
      if (clone.fadeAlpha <= 0) {
        clone.isDead = true;
      }
      return;
    }

    clone.animTime += 0.15;
    if (clone.hitFlashTimer > 0) clone.hitFlashTimer--;

    clone.facing = (kirby.x < clone.x) ? -1 : 1;
    clone.vx = clone.facing * clone.speed;
    clone.vy += 0.55;

    clone.x += clone.vx;
    clone.y += clone.vy;

    // 지면 착지
    if (clone.y + clone.height >= stage.groundY) {
      clone.y = stage.groundY - clone.height;
      clone.vy = 0;
    }

    // 도약 점프
    clone.jumpTimer--;
    if (clone.jumpTimer <= 0) {
      clone.vy = -9.5;
      clone.jumpTimer = 50 + Math.floor(Math.random() * 40);
    }

    // 커비와 충돌 (공격력 3)
    if (
      kirby.x < clone.x + clone.width &&
      kirby.x + kirby.width > clone.x &&
      kirby.y < clone.y + clone.height &&
      kirby.y + kirby.height > clone.y
    ) {
      kirby.takeDamage(clone.attackPower);
    }
  }

  // ==========================================
  // 공격 패턴 5: 발구르기 & 10개 눈덩이 폭격 (3초간 랜덤 시간/위치, 그림자 표시, 데미지 6)
  // ==========================================
  initSnowballBarrage() {
    this.pendingSnowballs = [];
    // 3초 = 180프레임 내에 10개의 눈덩이 드롭 스케줄링
    const dropTimes = [160, 145, 130, 115, 100, 85, 70, 55, 40, 25];
    for (let i = 0; i < 10; i++) {
      const dropTime = dropTimes[i];
      // 아레나 전역 (bossArenaLeft ~ bossArenaRight) 랜덤 위치
      const targetX = 11300 + Math.floor(Math.random() * 1250);
      this.pendingSnowballs.push({
        fireTimer: dropTime,
        targetX: targetX,
        spawned: false
      });
    }
  }

  updateSnowballBarrage(stage) {
    for (const sb of this.pendingSnowballs) {
      // 발사 전 35프레임 동안 바닥에 위험 그림자 표시
      if (this.stateTimer <= sb.fireTimer + 35 && !sb.spawned) {
        // 그림자 지속
      }
      if (this.stateTimer <= sb.fireTimer && !sb.spawned) {
        sb.spawned = true;
        // 하늘 위에서 거대한 눈덩이 투하
        stage.bossProjectiles.push({
          type: 'wild_falling_snowball',
          x: sb.targetX,
          y: -80,
          targetX: sb.targetX,
          targetY: stage.groundY,
          vx: 0,
          vy: 9.5,
          radius: 28,
          damage: 6,
          life: 120,
          hasExploded: false
        });
      }
    }
  }

  // ==========================================
  // 공격 패턴 6: (엑스트라) 눈 수평 레이저 (데미지 7)
  // ==========================================
  fireEyeLaser(stage) {
    if (window.soundEngine && window.soundEngine.playHit) {
      window.soundEngine.playHit();
    }
    const lx = (this.facing > 0) ? this.x + this.width : this.x;
    const ly = this.y + 28;

    stage.bossProjectiles.push({
      type: 'wild_eye_laser',
      x: lx,
      y: ly,
      vx: this.facing * 16,
      vy: 0,
      w: 80,
      h: 18,
      damage: 7,
      facing: this.facing,
      life: 80
    });

    stage.addScreenShake(6);
  }

  // ==========================================
  // 공격 패턴 7: (엑스트라) 바닥 물줄기 방출 (2초간 분출, 플레이어 휩쓸림)
  // ==========================================
  updateWaterStream(kirby, stage) {
    // 2초간 바닥으로 거센 물보라 생성
    if (Math.random() < 0.6) {
      stage.particles.push({
        x: this.x + (this.facing > 0 ? this.width : 0),
        y: stage.groundY - 10 + Math.random() * 8,
        vx: this.facing * (10 + Math.random() * 6),
        vy: (Math.random() - 0.5) * 2,
        color: ['#38bdf8', '#0ea5e9', '#bae6fd'][Math.floor(Math.random() * 3)],
        radius: 6 + Math.random() * 8,
        life: 25
      });
    }

    // 커비가 물줄기 범위에 있으면 강한 유속으로 구멍 쪽으로 밀려남
    const streamMinX = Math.min(this.x, this.x + this.facing * 500);
    const streamMaxX = Math.max(this.x, this.x + this.facing * 500);

    if (kirby.x >= streamMinX && kirby.x <= streamMaxX && kirby.y >= stage.groundY - 55) {
      kirby.vx += this.facing * 4.5; // 거센 물살로 밀어냄!
      if (Math.random() < 0.2) kirby.takeDamage(1, false);
    }
  }

  handleBossGround(stage) {
    if (this.y + this.height >= stage.groundY) {
      this.y = stage.groundY - this.height;
      this.vy = 0;
      this.isGrounded = true;
    }
  }

  clampInArena(stage) {
    const bLeft = ((stage.bossArenaLeft !== undefined) ? stage.bossArenaLeft : 0) + 20;
    const bRight = ((stage.bossArenaRight !== undefined) ? stage.bossArenaRight : stage.mapWidth) - this.width - 20;
    if (this.x < bLeft) {
      this.x = bLeft;
      this.vx = 0;
    } else if (this.x > bRight) {
      this.x = bRight;
      this.vx = 0;
    }
  }

  checkKirbyCollision(kirby) {
    return (
      kirby.x < this.x + this.width &&
      kirby.x + kirby.width > this.x &&
      kirby.y < this.y + this.height &&
      kirby.y + kirby.height > this.y
    );
  }

  // ==========================================
  // 보스 렌더링 (설산의 야수 와일드 & 거대한 얼음 뿔)
  // ==========================================
  draw(ctx) {
    // 1. 눈덩이 폭격 시 바닥 위험 그림자 표시
    if (this.state === 'snowball_barrage') {
      for (const sb of this.pendingSnowballs) {
        if (!sb.spawned && this.stateTimer <= sb.fireTimer + 35) {
          const progress = Math.min(1.0, (sb.fireTimer + 35 - this.stateTimer) / 35);
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          ctx.beginPath();
          ctx.ellipse(sb.targetX, 530, 28 * progress, 12 * progress, 0, 0, Math.PI * 2);
          ctx.fill();

          // 위험 경고 아이콘
          ctx.fillStyle = '#ef4444';
          ctx.font = 'bold 14px "Jua", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚠️', sb.targetX, 515);
          ctx.restore();
        }
      }
    }

    // 2. 분신들 그리기 (본체와 100% 동일한 외형, 사망 시 페이드아웃)
    for (const c of this.clones) {
      this.drawWildEntity(ctx, c.x, c.y, c.width, c.height, c.facing, c.hitFlashTimer, c.fadeAlpha || 1.0);
    }

    // 3. 본체 그리기
    this.drawWildEntity(ctx, this.x, this.y, this.width, this.height, this.facing, this.hitFlashTimer, 1.0);
  }

  // 와일드 엔티티 렌더링 (스케치 wild.jpg 기반: 무시무시한 설산의 제왕 와일드)
  // 본체와 분신이 100% 동일한 외형과 색상으로 렌더링되어 완벽히 구별 불가능
  drawWildEntity(ctx, x, y, w, h, facing, hitFlash, alpha = 1.0) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    if (facing > 0) ctx.scale(-1, 1);

    ctx.globalAlpha = Math.max(0, Math.min(1.0, alpha));

    const shakeX = (hitFlash > 0) ? (Math.random() - 0.5) * 8 : 0;
    ctx.translate(shakeX, 0);

    const isExtra = (this.mode === 'extra');
    const mainCol = hitFlash > 0 ? '#ffffff' : (isExtra ? '#1e1b4b' : '#090d16');
    const spineGlowCol = (this.hornGlow > 0.1) ? '#22d3ee' : (isExtra ? '#c084fc' : '#38bdf8');

    // 1. 길게 치솟은 채찍 꼬리 (스케치: 위로 길게 휘어지는 채찍형 꼬리)
    const tailWhip = Math.sin(this.animTime * 4) * 6;
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.28, h * 0.05);
    ctx.quadraticCurveTo(w * 0.44, -h * 0.35 + tailWhip, w * 0.52, -h * 0.65 + tailWhip * 1.5);
    ctx.stroke();

    // 꼬리 테두리 냉기 라인
    ctx.strokeStyle = spineGlowCol;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 꼬리 끝 가시
    ctx.fillStyle = spineGlowCol;
    ctx.beginPath();
    ctx.moveTo(w * 0.50, -h * 0.60 + tailWhip * 1.5);
    ctx.lineTo(w * 0.55, -h * 0.74 + tailWhip * 1.5);
    ctx.lineTo(w * 0.56, -h * 0.62 + tailWhip * 1.5);
    ctx.closePath();
    ctx.fill();

    // 2. 등의 거대한 가시 돛 / 등가시 (스케치: 등 전체를 뒤덮은 거대 톱니형 가시 돛!)
    ctx.save();
    ctx.fillStyle = mainCol;
    ctx.strokeStyle = spineGlowCol;
    ctx.lineWidth = 3;
    ctx.shadowColor = spineGlowCol;
    ctx.shadowBlur = (this.hornGlow > 0.1) ? 14 : 6;

    // 지그재그 6단 거대 가시 플레이트
    ctx.beginPath();
    ctx.moveTo(-w * 0.12, -h * 0.25);
    ctx.lineTo(-w * 0.08, -h * 0.54);
    ctx.lineTo(-w * 0.02, -h * 0.30);
    ctx.lineTo(w * 0.05, -h * 0.65);
    ctx.lineTo(w * 0.10, -h * 0.32);
    ctx.lineTo(w * 0.18, -h * 0.68);
    ctx.lineTo(w * 0.22, -h * 0.34);
    ctx.lineTo(w * 0.28, -h * 0.58);
    ctx.lineTo(w * 0.32, -h * 0.28);
    ctx.lineTo(w * 0.36, -h * 0.44);
    ctx.lineTo(w * 0.38, -h * 0.10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 3. 우람한 뒷다리 (스케치: 꺾인 맹수의 관절과 강력한 뒷허벅지)
    ctx.fillStyle = mainCol;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 0.18, h * 0.15, w * 0.16, h * 0.24, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 뒷발 & 갈고리 발톱
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(w * 0.20, h * 0.42, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    [w * 0.12, w * 0.18, w * 0.24].forEach(bx => {
      ctx.beginPath();
      ctx.moveTo(bx - 3, h * 0.43);
      ctx.lineTo(bx - 6, h * 0.54);
      ctx.lineTo(bx + 3, h * 0.43);
      ctx.closePath();
      ctx.fill();
    });

    // 4. 거대한 맹수 몸체 (근육질 흉부 & 복부)
    ctx.fillStyle = mainCol;
    ctx.beginPath();
    ctx.ellipse(-w * 0.02, h * 0.06, w * 0.36, h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 복부 서리 흉갑 주름
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-w * 0.05, h * 0.10, w * 0.22, 0.2, 1.2);
    ctx.stroke();

    // 5. 우람한 앞다리 (스케치: 바닥을 짚는 거대한 근육질 팔)
    ctx.fillStyle = mainCol;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-w * 0.22, h * 0.20, w * 0.14, h * 0.22, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 앞발 & 날카로운 3단 발톱
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-w * 0.25, h * 0.44, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    [-w * 0.34, -w * 0.27, -w * 0.20].forEach(fx => {
      ctx.beginPath();
      ctx.moveTo(fx - 4, h * 0.45);
      ctx.lineTo(fx - 8, h * 0.56);
      ctx.lineTo(fx + 3, h * 0.45);
      ctx.closePath();
      ctx.fill();
    });

    // 6. 머리 베이스 & 사나운 가시관 (스케치: 머리 위로 솟아오른 뾰족뾰족 W-M 가시 갈기)
    ctx.fillStyle = mainCol;
    ctx.strokeStyle = spineGlowCol;
    ctx.lineWidth = 2;
    // 머리 위 가시관
    ctx.beginPath();
    ctx.moveTo(-w * 0.34, -h * 0.22);
    ctx.lineTo(-w * 0.32, -h * 0.48); // 가시 1
    ctx.lineTo(-w * 0.26, -h * 0.28);
    ctx.lineTo(-w * 0.22, -h * 0.52); // 가시 2
    ctx.lineTo(-w * 0.16, -h * 0.26);
    ctx.lineTo(-w * 0.12, -h * 0.46); // 가시 3
    ctx.lineTo(-w * 0.08, -h * 0.20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 두개골 머리 본체
    ctx.fillStyle = mainCol;
    ctx.beginPath();
    ctx.ellipse(-w * 0.22, -h * 0.12, w * 0.20, h * 0.22, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 7. 전방 수평 나선형 거대 드릴 뿔 (스케치: 주둥이에서 앞으로 길게 뻗은 나선형 뿔!)
    ctx.save();
    const hornLength = w * 0.38;
    const hornBaseX = -w * 0.30;
    const hornBaseY = -h * 0.14;
    const hornTipX = hornBaseX - hornLength;

    // 뿔 본체
    ctx.fillStyle = spineGlowCol;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.shadowColor = spineGlowCol;
    ctx.shadowBlur = (this.hornGlow > 0.1) ? 18 : 8;

    ctx.beginPath();
    ctx.moveTo(hornBaseX, hornBaseY - 12);
    ctx.lineTo(hornTipX, hornBaseY); // 날카로운 뿔 끝
    ctx.lineTo(hornBaseX, hornBaseY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 나선형 줄무늬 밴드 (스케치의 가로/대각 줄무늬 드릴 디테일)
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.5;
    for (let si = 1; si <= 4; si++) {
      const sx = hornBaseX - (hornLength * si / 5);
      const halfH = 12 * (1 - si / 5.5);
      ctx.beginPath();
      ctx.moveTo(sx - 3, hornBaseY - halfH);
      ctx.lineTo(sx + 3, hornBaseY + halfH);
      ctx.stroke();
    }
    ctx.restore();

    // 8. 으르렁거리는 입 & 날카로운 상하 교차 송곳니 (스케치: 쩍 벌린 턱과 뾰족한 이빨)
    ctx.fillStyle = '#05070a';
    ctx.beginPath();
    ctx.moveTo(-w * 0.36, -h * 0.04);
    ctx.lineTo(-w * 0.22, -h * 0.02);
    ctx.lineTo(-w * 0.30, h * 0.10);
    ctx.closePath();
    ctx.fill();

    // 위아래 송곳니
    ctx.fillStyle = '#ffffff';
    // 위 송곳니
    ctx.beginPath();
    ctx.moveTo(-w * 0.34, -h * 0.04);
    ctx.lineTo(-w * 0.31, h * 0.06);
    ctx.lineTo(-w * 0.28, -h * 0.04);
    ctx.closePath();
    ctx.fill();
    // 아래 송곳니
    ctx.beginPath();
    ctx.moveTo(-w * 0.30, h * 0.09);
    ctx.lineTo(-w * 0.26, -0.01);
    ctx.lineTo(-w * 0.23, h * 0.09);
    ctx.closePath();
    ctx.fill();

    // 9. 스케치 최고의 공포 요소: 단안 사이클롭스 눈 (스케치: 중앙의 거대한 무서운 외눈!)
    // 짙고 사나운 찡그린 눈썹
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w * 0.30, -h * 0.24);
    ctx.lineTo(-w * 0.15, -h * 0.18);
    ctx.lineTo(-w * 0.16, -h * 0.13);
    ctx.lineTo(-w * 0.30, -h * 0.17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 거대한 단안 안구
    ctx.save();
    ctx.fillStyle = isExtra ? '#fee2e2' : '#fef3c7'; // 핏빛/살벌한 안구
    ctx.beginPath();
    ctx.ellipse(-w * 0.22, -h * 0.14, 11, 9, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 핏발 선 혈관 라인
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-w * 0.29, -h * 0.16); ctx.lineTo(-w * 0.25, -h * 0.14);
    ctx.moveTo(-w * 0.15, -h * 0.13); ctx.lineTo(-w * 0.18, -h * 0.14);
    ctx.stroke();

    // 이글거리는 홍채
    const eyeIrisCol = (this.state === 'laser' || this.state === 'wild_roar' || isExtra) ? '#ef4444' : '#f59e0b';
    ctx.fillStyle = eyeIrisCol;
    ctx.shadowColor = eyeIrisCol;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(-w * 0.22, -h * 0.14, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // 살벌한 세로 슬릿 동공
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(-w * 0.22, -h * 0.14, 2, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 섬뜩한 반사광
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-w * 0.24, -h * 0.17, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }
}

window.WildBoss = WildBoss;

// ==========================================
// [스테이지 4 보스: 전갈 파이톤 (Scorpion Python)]
// 체력 60, 사막의 폭군 뱀과 전갈의 합성 괴수 (스케치 기반)
// ==========================================
class ScorpionPythonBoss {
  constructor(x, y, mode = 'normal') {
    this.name = '전갈 파이톤';
    this.x = x;
    this.y = y;
    this.width = 135;
    this.height = 90;
    this.width = 160;
    this.height = 100;
    this.mode = mode; // 'normal' or 'extra'

    // 능력치 (요구사항 1.1: 체력 60)
    this.maxHp = 60;
    this.hp = this.maxHp;
    this.vx = 0;
    this.vy = 0;
    this.speed = (mode === 'extra') ? 3.0 : 2.4;
    this.facing = -1; // -1: 좌, 1: 우
    this.isDead = false;
    this.isGrounded = false;

    // 보스 상태 머신
    // 'intro', 'chase', 'tail_sting', 'horn_boomerang', 'legs_attack', 'air_jump_slam', 'bite_swallow', 'swallowing', 'forward_roll', 'summon_snakes', 'steel_body', 'stunned', 'defeat'
    this.state = 'intro';
    this.stateTimer = 80;

    // 공격 패턴 쿨타임
    this.patternCooldowns = {
      tail_sting: 90,
      horn_boomerang: 140,
      legs_attack: 110,
      air_jump_slam: 190,
      bite_swallow: 220,
      forward_roll: 170,
      summon_snakes: 320, // 엑스트라 전용
      steel_body: 360     // 엑스트라 전용
    };

    // 특수 상태 플래그
    this.isSteelBody = false; // 1.9 강철의 몸 (5초 = 300프레임)
    this.steelBodyTimer = 0;
    this.hornThrown = false; // 1.3 뿔 부메랑 투척 중 여부
    this.rollAngle = 0; // 1.7 앞구르기 회전 각도
    this.slamPhase = 'none'; // 1.5 점프 내려찍기 세부 단계: 'jump', 'hover', 'slam'
    this.slamTimer = 0;
    this.tailStabProgress = 0; // 1.2 꼬리 찌르기 진행도
    this.biteLungeTimer = 0; // 1.6 삼키기 돌진 타이머

    // 애니메이션 변수
    this.animTime = 0;
    this.hitFlashTimer = 0;
    this.dodgeChance = 0.25;
  }

  takeDamage(amount, hitX, hitY, stage) {
    if (this.isDead) return false;
    const activeStage = stage || this.stage;
    const activeKirby = (activeStage && activeStage.kirby) || this.kirby;

    // 요구사항 1.9: 강철의 몸 (엑스트라 모드 전용)
    // 몸이 강철로 변하고, 머리에 뿔을 빼면 모든 공격은 방어가 된다. 지속시간 5초.
    if (this.isSteelBody) {
      const hornOffset = (this.facing > 0) ? (this.width * 0.75) : (this.width * 0.25);
      const hornX = this.x + hornOffset;
      const hornY = this.y + 14;

      let isHornHit = false;
      if (hitX !== undefined && hitY !== undefined) {
        // 정확한 타격 좌표가 뿔 반경(45px) 내인지 검사
        isHornHit = (Math.hypot(hitX - hornX, hitY - hornY) <= 45);
      } else if (activeKirby) {
        // 공격 좌표 미제공 시 커비 위치(상단/전면 뿔 위치) 검사
        const kx = activeKirby.x + (activeKirby.width || 36) / 2;
        const ky = activeKirby.y + (activeKirby.height || 36) / 2;
        isHornHit = (Math.hypot(kx - hornX, ky - hornY) <= 60) || (ky <= hornY + 25 && Math.abs(kx - hornX) <= 45);
      }

      if (!isHornHit) {
        // 몸체 타격: 강철로 인해 완전 방어!
        if (activeStage) {
          activeStage.addScreenShake(3);
          const px = (hitX !== undefined) ? hitX : (this.x + this.width / 2);
          const py = (hitY !== undefined) ? hitY : (this.y + this.height / 2);
          for (let i = 0; i < 6; i++) {
            activeStage.particles.push({
              x: px, y: py,
              vx: (Math.random() - 0.5) * 5,
              vy: (Math.random() - 0.5) * 5,
              color: '#f1f5f9', radius: 3.5, life: 16
            });
          }
          if (window.soundEngine && window.soundEngine.playIceGuard) {
            window.soundEngine.playIceGuard();
          }
          if (activeStage.spawnFloatingText) {
            activeStage.spawnFloatingText(px, py - 16, '🛡️ 강철 방어! (뿔만 피격)', '#94a3b8');
          }
        }
        return false;
      } else {
        // 뿔 약점 타격 적중!
        if (activeStage) {
          activeStage.addScreenShake(6);
          if (activeStage.spawnFloatingText) {
            activeStage.spawnFloatingText(hornX, hornY - 20, '💥 뿔 약점 타격!', '#facc15');
          }
        }
      }
    }

    this.hp -= amount;
    this.hitFlashTimer = 8;
    if (this.hp <= 0) {
      this.hp = 0;
      this.isDead = true;
      this.state = 'defeat';
      this.stateTimer = 120;
      if (window.soundEngine && window.soundEngine.playBossRoar) {
        window.soundEngine.playBossRoar();
      }
    }
    return true;
  }

  update(kirby, stage) {
    this.stage = stage;
    this.kirby = kirby;
    this.animTime += 0.15;
    if (this.hitFlashTimer > 0) this.hitFlashTimer--;

    // 1.9 강철의 몸 타이머 업데이트 (5초 = 300프레임)
    if (this.isSteelBody) {
      this.steelBodyTimer--;
      if (this.steelBodyTimer <= 0) {
        this.isSteelBody = false;
        if (stage && stage.spawnFloatingText) {
          stage.spawnFloatingText(this.x + this.width / 2, this.y - 20, '강철의 몸 해제', '#38bdf8');
        }
      }
    }

    // 사망 처리
    if (this.isDead) {
      this.vx *= 0.85;
      this.vy += 0.55;
      this.y += this.vy;
      if (this.y >= stage.groundY - this.height) {
        this.y = stage.groundY - this.height;
        this.vy = 0;
      }
      this.stateTimer--;
      if (this.stateTimer % 8 === 0) {
        stage.spawnExplosion(
          this.x + Math.random() * this.width,
          this.y + Math.random() * this.height
        );
      }
      return;
    }

    // 쿨타임 감소
    for (const key in this.patternCooldowns) {
      if (this.patternCooldowns[key] > 0) this.patternCooldowns[key]--;
    }

    // 요구사항 1.10: 보스가 키가 커도 각 스테이지 발판에 걸려서 좌우 이동이 안되는 경우는 발생하지 않는다.
    // -> 공중 발판과의 가로 충돌을 무시하고 오직 지면(groundY)만을 기준으로 물리 적용
    if (this.state !== 'air_jump_slam') {
      this.vy += 0.55;
      this.y += this.vy;
      if (this.y >= stage.groundY - this.height) {
        this.y = stage.groundY - this.height;
        this.vy = 0;
        this.isGrounded = true;
      }
    }

    // 좌우 스테이지 전체 이동 가능 (보스가 스테이지 전체를 이동하며 커비를 추적)
    this.x += this.vx;
    const leftBound = ((stage.bossArenaLeft !== undefined) ? stage.bossArenaLeft : 0) + 15;
    const rightBound = ((stage.bossArenaRight !== undefined) ? stage.bossArenaRight : stage.mapWidth) - this.width - 15;
    if (this.x < leftBound) {
      this.x = leftBound;
      if (this.state === 'forward_roll') this.vx = Math.abs(this.vx);
    } else if (this.x > rightBound) {
      this.x = rightBound;
      if (this.state === 'forward_roll') this.vx = -Math.abs(this.vx);
    }

    // 커비와의 상대 위치 및 방향
    const distToKirby = Math.hypot(
      (kirby.x + 18) - (this.x + this.width / 2),
      (kirby.y + 18) - (this.y + this.height / 2)
    );
    if (this.state === 'chase' || this.state === 'legs_attack') {
      this.facing = (kirby.x + 18 > this.x + this.width / 2) ? 1 : -1;
    }

    // ==========================================
    // 상태별 패턴 머신
    // ==========================================
    switch (this.state) {
      case 'intro':
        this.vx = 0;
        this.stateTimer--;
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 60;
        }
        break;

      case 'chase':
        // 커비를 향해 전갈 다리로 기어가며 추적 (커비가 도망가더라도 스테이지 전체를 맹렬히 추격!)
        const chaseSpd = (distToKirby > 350) ? (this.speed * 1.6) : this.speed;
        this.vx = this.facing * chaseSpd;
        this.stateTimer--;

        // 패턴 트리거 선택
        if (this.stateTimer <= 0) {
          this.chooseNextPattern(distToKirby, stage);
        }
        break;

      case 'tail_sting':
        // 1.2 전갈 꼬리로 찌르기 공격 (데미지 1씩 5초간 중독 발생)
        this.vx *= 0.7;
        this.tailStabProgress++;
        if (this.tailStabProgress === 25) {
          // 찌르기 발동 순간!
          window.soundEngine.playHit();
          stage.addScreenShake(6);
          // 찌르기 히트박스 검사 (꼬리 끝 위치: 보스 앞쪽 50~100px)
          const stingerX = this.x + (this.facing > 0 ? this.width + 30 : -30);
          const stingerY = this.y + this.height / 2;
          if (Math.hypot((kirby.x + 18) - stingerX, (kirby.y + 18) - stingerY) < 70) {
            stage.applyPoison(5); // 1.2 요구사항: 데미지 1씩 5초간 중독 발생
            stage.kirbyTakeDamage(2);
          }
        }
        if (this.tailStabProgress >= 45) {
          this.tailStabProgress = 0;
          this.state = 'chase';
          this.stateTimer = 50 + Math.floor(Math.random() * 30);
        }
        break;

      case 'horn_boomerang':
        // 1.3 머리에 달린 뿔을 부메랑 처럼 던진다. 날아갈 때와 돌아올 때 데미지 4
        this.vx *= 0.5;
        this.stateTimer--;
        if (this.stateTimer === 35 && !this.hornThrown) {
          this.hornThrown = true;
          const hornStartX = this.x + (this.facing > 0 ? this.width : 0);
          const hornStartY = this.y + 18;
          stage.bossProjectiles.push({
            x: hornStartX,
            y: hornStartY,
            vx: this.facing * 9.5,
            vy: 0,
            radius: 20,
            damage: 4, // 1.3 데미지 4
            type: 'horn_boomerang',
            startX: hornStartX,
            maxDist: 550,
            isReturning: false,
            bossRef: this,
            life: 160,
            hitCooldown: 0,
            color: '#facc15'
          });
          window.soundEngine.playCutterThrow();
        }
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 50;
        }
        break;

      case 'legs_attack':
        // 1.4 전갈 다리로 공격, 공격력 3
        this.vx = this.facing * (this.speed * 2.2);
        this.stateTimer--;
        // 접촉 피해 검사
        if (Math.abs((kirby.x + 18) - (this.x + this.width / 2)) < (this.width / 2 + 18) &&
            Math.abs((kirby.y + 18) - (this.y + this.height / 2)) < (this.height / 2 + 18)) {
          stage.kirbyTakeDamage(3);
        }
        if (this.stateTimer <= 0) {
          this.vx = 0;
          this.state = 'chase';
          this.stateTimer = 50;
        }
        break;

      case 'air_jump_slam':
        // 1.5 공중 점프하여 내려찍는다. 공격력 5
        if (this.slamPhase === 'jump') {
          this.vy = -14.5;
          this.y += this.vy;
          this.vx = (kirby.x + 18 - (this.x + this.width / 2)) * 0.04;
          if (this.y <= 120) {
            this.slamPhase = 'hover';
            this.slamTimer = 22;
          }
        } else if (this.slamPhase === 'hover') {
          this.vx = 0;
          this.vy = 0;
          this.x += (kirby.x + 18 - (this.x + this.width / 2)) * 0.12;
          this.slamTimer--;
          if (this.slamTimer <= 0) {
            this.slamPhase = 'slam';
            this.vy = 20;
          }
        } else if (this.slamPhase === 'slam') {
          this.y += this.vy;
          if (this.y >= stage.groundY - this.height) {
            this.y = stage.groundY - this.height;
            this.vy = 0;
            this.isGrounded = true;
            this.slamPhase = 'land';
            this.stateTimer = 35;
            stage.addScreenShake(14);
            window.soundEngine.playBombExplode();

            // 내려찍기 직접 피격 판정 (공격력 5)
            if (Math.abs((kirby.x + 18) - (this.x + this.width / 2)) < (this.width / 2 + 35) &&
                kirby.y + 36 >= stage.groundY - 30) {
              stage.kirbyTakeDamage(5);
            }

            // 좌우 모래 충격파 발사 (공격력 3)
            [-1, 1].forEach(dir => {
              stage.bossProjectiles.push({
                x: this.x + this.width / 2 + dir * 30,
                y: stage.groundY - 15,
                vx: dir * 7.5,
                vy: 0,
                radius: 18,
                damage: 3,
                type: 'sand_shockwave',
                life: 60,
                color: '#d97706'
              });
            });
          }
        } else if (this.slamPhase === 'land') {
          this.vx = 0;
          this.stateTimer--;
          if (this.stateTimer <= 0) {
            this.state = 'chase';
            this.stateTimer = 50;
          }
        }
        break;

      case 'bite_swallow':
        // 1.6 입으로 깨물어 삼킨다
        this.vx = this.facing * 7.8;
        this.biteLungeTimer--;
        // 커비 삼키기 접촉 판정
        if (Math.hypot((kirby.x + 18) - (this.x + (this.facing > 0 ? this.width : 0)),
                       (kirby.y + 18) - (this.y + this.height / 2)) < 55) {
          if (!kirby.invulnerableTimer && !kirby.isIceGuarding) {
            stage.trapKirbyInSwallow(this);
            this.state = 'swallowing';
            this.stateTimer = 600; // 최대 10초간 물려있음
            this.vx = 0;
          }
        }
        if (this.biteLungeTimer <= 0 && this.state !== 'swallowing') {
          this.vx = 0;
          this.state = 'chase';
          this.stateTimer = 50;
        }
        break;

      case 'swallowing':
        // 커비가 삼켜진 상태 (1초당 1 공격력, 15회 연타 탈출 대기)
        this.vx = 0;
        this.stateTimer--;
        if (this.stateTimer <= 0) {
          // 10초 만료 시 자연 뱉기
          stage.releaseKirbyFromSwallow();
          this.state = 'stunned';
          this.stateTimer = 60;
        }
        break;

      case 'forward_roll':
        // 1.7 몸을 앞구르기로 빠르게 굴러가며 공격한다. 공격력 5
        this.rollAngle += this.facing * 0.35;
        this.stateTimer--;
        // 구르기 중 흙먼지 파티클
        if (Math.random() < 0.6) {
          stage.particles.push({
            x: this.x + this.width / 2,
            y: stage.groundY - 10,
            vx: -this.facing * (2 + Math.random() * 3),
            vy: -1 - Math.random() * 2,
            color: '#f59e0b',
            radius: 4,
            life: 20
          });
        }
        // 피격 판정 (공격력 5)
        if (Math.abs((kirby.x + 18) - (this.x + this.width / 2)) < (this.width / 2 + 15) &&
            Math.abs((kirby.y + 18) - (this.y + this.height / 2)) < (this.height / 2 + 15)) {
          stage.kirbyTakeDamage(5);
        }
        if (this.stateTimer <= 0) {
          this.vx = 0;
          this.state = 'chase';
          this.stateTimer = 50;
        }
        break;

      case 'summon_snakes':
        // 1.8 뱀 몹 3마리를 소환한다. (엑스트라 모드 전용)
        this.vx = 0;
        this.stateTimer--;
        if (this.stateTimer === 35) {
          window.soundEngine.playBossRoar();
          stage.addScreenShake(8);
          // 3마리의 스네이크 몹 보스 주변 소환
          for (let s = 0; s < 3; s++) {
            const spawnX = Math.max(leftBound + 30, Math.min(rightBound - 30, this.x + (s - 1) * 90));
            stage.enemies.push(stage.createEnemy(spawnX, stage.groundY - 36, 'snake'));
            stage.spawnExplosion(spawnX, stage.groundY - 36);
          }
          if (stage.spawnFloatingText) {
            stage.spawnFloatingText(this.x + this.width / 2, this.y - 25, '🐍 뱀 3마리 소환!', '#4ade80');
          }
        }
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 50;
        }
        break;

      case 'steel_body':
        // 1.9 강철의 몸 (엑스트라 모드 전용, 5초간 지속)
        this.vx = this.facing * (this.speed * 0.9);
        this.stateTimer--;
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 40;
        }
        break;

      case 'stunned':
        this.vx = 0;
        this.stateTimer--;
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.stateTimer = 40;
        }
        break;
    }
  }

  chooseNextPattern(distToKirby, stage) {
    const isExtra = (this.mode === 'extra');

    // 1. 엑스트라 전용: 강철의 몸 (쿨타임 도래 시 우선)
    if (isExtra && this.patternCooldowns.steel_body <= 0 && !this.isSteelBody && Math.random() < 0.6) {
      this.state = 'steel_body';
      this.stateTimer = 300; // 5초 = 300프레임
      this.isSteelBody = true;
      this.steelBodyTimer = 300;
      this.patternCooldowns.steel_body = 500;
      if (stage && stage.spawnFloatingText) {
        stage.spawnFloatingText(this.x + this.width / 2, this.y - 25, '⚙️ 강철의 몸 발동! (뿔만 피격)', '#e2e8f0');
      }
      window.soundEngine.playIceGuard();
      return;
    }

    // 2. 엑스트라 전용: 뱀 몹 3마리 소환
    if (isExtra && this.patternCooldowns.summon_snakes <= 0 && Math.random() < 0.5) {
      this.state = 'summon_snakes';
      this.stateTimer = 55;
      this.patternCooldowns.summon_snakes = 550;
      return;
    }

    // 3. 근거리 시 깨물어 삼키기 또는 꼬리 찌르기
    if (distToKirby < 130) {
      if (this.patternCooldowns.bite_swallow <= 0 && Math.random() < 0.5) {
        this.state = 'bite_swallow';
        this.biteLungeTimer = 30;
        this.patternCooldowns.bite_swallow = 220;
        return;
      }
      if (this.patternCooldowns.tail_sting <= 0) {
        this.state = 'tail_sting';
        this.tailStabProgress = 0;
        this.patternCooldowns.tail_sting = 110;
        return;
      }
    }

    // 4. 원거리 시 뿔 부메랑 또는 점프 내려찍기 또는 앞구르기
    const rnd = Math.random();
    if (this.patternCooldowns.horn_boomerang <= 0 && !this.hornThrown && rnd < 0.35) {
      this.state = 'horn_boomerang';
      this.stateTimer = 45;
      this.patternCooldowns.horn_boomerang = 160;
      return;
    }
    if (this.patternCooldowns.air_jump_slam <= 0 && rnd < 0.7) {
      this.state = 'air_jump_slam';
      this.slamPhase = 'jump';
      this.patternCooldowns.air_jump_slam = 210;
      return;
    }
    if (this.patternCooldowns.forward_roll <= 0) {
      this.state = 'forward_roll';
      this.stateTimer = 90;
      this.vx = this.facing * 8.5;
      this.patternCooldowns.forward_roll = 180;
      window.soundEngine.playHit();
      return;
    }

    // 기본: 다리 공격
    this.state = 'legs_attack';
    this.stateTimer = 35;
    this.patternCooldowns.legs_attack = 120;
  }

  // ==========================================
  // [초현실적 고퀄리티 렌더링: 사막의 폭군 전갈 파이톤]
  // 1. 거대한 맹독 뱀 몸통 (3D 원통형 명암, 다이아몬드 비늘망, 복부 늑골판)
  // 2. 척추를 따라 솟아오른 7겹의 전갈 등갑판 (Tergites) & 흑단 가시 갈고리
  // 3. 다관절 4족 전갈 다리 (외골격 관절 마디, 이중 낫 발톱) & 위협적인 전방 집게발 (Pedipalps)
  // 4. 5단 관절 원호 전갈 꼬리 (Metasoma I~V), 팽창된 독낭(Telson) & 뚝뚝 떨어지는 맹독 침(Aculeus)
  // 5. 날카로운 살인마 살무사 두개골, 지옥불 뱀눈, 맹독 송곳니, 날름거리는 갈라진 혀 & 고대 전투 뿔
  // ==========================================
  draw(ctx, cameraX = 0, cameraY = 0) {
    const rx = this.x - cameraX;
    const ry = this.y - cameraY;

    ctx.save();
    ctx.translate(rx + this.width / 2, ry + this.height / 2);

    // 피격 시 백색 섬광
    if (this.hitFlashTimer > 0) {
      ctx.filter = 'brightness(2.2)';
    }

    // 1.7 앞구르기 회전 바퀴 상태
    if (this.state === 'forward_roll') {
      ctx.rotate(this.rollAngle);
      this.drawRolledWheel(ctx);
      ctx.restore();
      return;
    }

    // 기본 좌우 방향 반전
    ctx.scale(this.facing, 1);

    const isExtra = (this.mode === 'extra');

    // 테마별 색상 설정 (노말: 사막 맹독 살무사 / 엑스트라: 흑요석 마계 살무사 / 강철의 몸: 티타늄 금속)
    let mainBodyCol = '#92400e';
    let subBodyCol = '#b45309';
    let highlightCol = '#d97706';
    let bellyCol = '#fef08a';
    let darkScaleCol = '#2a0e03';
    let dorsalSpineCol = '#451a03';
    let eyeIrisCol = '#f59e0b';
    let eyePupilCol = '#dc2626';
    let venomGlowCol = '#c084fc';
    let clawCol = '#170803';

    if (this.isSteelBody) {
      mainBodyCol = '#475569';
      subBodyCol = '#64748b';
      highlightCol = '#94a3b8';
      bellyCol = '#f1f5f9';
      darkScaleCol = '#0f172a';
      dorsalSpineCol = '#cbd5e1';
      eyeIrisCol = '#38bdf8';
      eyePupilCol = '#0284c7';
      venomGlowCol = '#38bdf8';
      clawCol = '#1e293b';
    } else if (isExtra) {
      mainBodyCol = '#0f0f11';
      subBodyCol = '#1c1917';
      highlightCol = '#292524';
      bellyCol = '#7f1d1d';
      darkScaleCol = '#000000';
      dorsalSpineCol = '#991b1b';
      eyeIrisCol = '#ef4444';
      eyePupilCol = '#000000';
      venomGlowCol = '#ef4444';
      clawCol = '#000000';
    }

    // 엑스트라 모드 전용: 전신을 휘감는 검붉은 마기 오라
    if (isExtra && !this.isSteelBody) {
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.lineWidth = 14;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(0, 5, this.width * 0.44, this.height * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 1. 후방 전갈 다리들 (깊이 -1)
    this.drawLegs(ctx, -1, subBodyCol, darkScaleCol, clawCol);

    // 2. 후방 전갈 집게발 (깊이 -1)
    this.drawPincerArm(ctx, -1, subBodyCol, darkScaleCol, clawCol);

    // 3. 5단 다관절 맹독 전갈 꼬리 & 독낭 & 독침
    this.drawTail(ctx, mainBodyCol, subBodyCol, darkScaleCol, venomGlowCol, isExtra);

    // 4. 거대한 맹독 파이톤 뱀 몸통 & 등갑판
    this.drawBody(ctx, mainBodyCol, subBodyCol, highlightCol, bellyCol, darkScaleCol, dorsalSpineCol, isExtra);

    // 5. 전방 전갈 다리들 (깊이 1)
    this.drawLegs(ctx, 1, mainBodyCol, darkScaleCol, clawCol);

    // 6. 전방 전갈 집게발 (깊이 1)
    this.drawPincerArm(ctx, 1, mainBodyCol, darkScaleCol, clawCol);

    // 7. 살무사 두개골 머리, 맹독 송곳니, 지옥불 뱀눈, 날름거리는 혀 & 고대 전투 뿔
    this.drawHead(ctx, mainBodyCol, subBodyCol, highlightCol, darkScaleCol, bellyCol, eyeIrisCol, eyePupilCol, venomGlowCol, isExtra);

    // 8. 강철의 몸일 때 금속 역장 쉴드
    if (this.isSteelBody) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#0284c7';
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // ── [1. 다관절 4족 전갈 다리 (외골격 관절 & 이중 낫 발톱)] ──
  drawLegs(ctx, depth, bodyCol, darkCol, clawCol) {
    const w = this.width;
    const h = this.height;
    const legYBase = h * 0.16;
    const legXPositions = [-0.28, -0.12, 0.04, 0.20]; // 4개의 다리

    ctx.save();
    legXPositions.forEach((lx, idx) => {
      // 보행 시 교차 보행 다리 키네마틱스 애니메이션
      const stepPhase = this.animTime * 3.2 + idx * 1.57 + (depth > 0 ? 0 : Math.PI);
      const isStepping = Math.abs(this.vx) > 0.1 || this.state === 'legs_attack';
      const lift = isStepping ? Math.max(0, Math.sin(stepPhase) * 12) : 0;
      const sway = isStepping ? Math.cos(stepPhase) * 10 : 0;

      const hipX = w * lx;
      const hipY = legYBase + (depth > 0 ? 10 : -4);

      // 관절 1: 허벅지 (Coxa/Femur) - 굵고 단단한 외골격 마디
      const kneeX = hipX + (depth * 16) + sway * 0.6;
      const kneeY = hipY - 14 - lift * 0.5;

      // 관절 2: 정강이 (Tibia) - 아래로 꺾여 지면을 찍는 마디
      const ankleX = hipX + (depth * 28) + sway;
      const ankleY = h * 0.46 - lift;

      // 1) 대퇴부(허벅지 마디) 렌더링
      ctx.lineWidth = (depth > 0) ? 6.5 : 4.5;
      ctx.strokeStyle = darkCol;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.stroke();

      ctx.lineWidth = (depth > 0) ? 4.5 : 3.0;
      ctx.strokeStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.stroke();

      // 무릎 관절 마디 링
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(kneeX, kneeY, depth > 0 ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();

      // 2) 하퇴부(정강이 마디) 렌더링
      ctx.lineWidth = (depth > 0) ? 5.5 : 3.5;
      ctx.strokeStyle = darkCol;
      ctx.beginPath();
      ctx.moveTo(kneeX, kneeY);
      ctx.lineTo(ankleX, ankleY);
      ctx.stroke();

      ctx.lineWidth = (depth > 0) ? 3.5 : 2.0;
      ctx.strokeStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(kneeX, kneeY);
      ctx.lineTo(ankleX, ankleY);
      ctx.stroke();

      // 3) 끝단의 날카로운 이중 낫 발톱 (Tarsus Claws)
      ctx.fillStyle = clawCol;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ankleX, ankleY - 4);
      ctx.lineTo(ankleX + (depth * 9), ankleY + 5);
      ctx.lineTo(ankleX - 3, ankleY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  // ── [2. 전방 전갈 집게발 (Pedipalp Pincer Arms)] ──
  drawPincerArm(ctx, depth, bodyCol, darkCol, clawCol) {
    const w = this.width;
    const h = this.height;
    const shoulderX = w * 0.28;
    const shoulderY = h * 0.08 + (depth > 0 ? 8 : -8);

    // 집게발 스냅/공격 애니메이션
    const isAttacking = (this.state === 'legs_attack' || this.state === 'bite_swallow');
    const snapCycle = Math.sin(this.animTime * 4.0 + (depth > 0 ? 0 : 1.2));
    const armExtend = isAttacking ? 22 : 6 + snapCycle * 5;
    const clawGape = isAttacking ? (0.35 + Math.abs(snapCycle) * 0.4) : (0.18 + Math.sin(this.animTime * 2.0) * 0.1);

    const elbowX = shoulderX + (depth * 14) + armExtend * 0.5;
    const elbowY = shoulderY - 12;
    const wristX = shoulderX + (depth * 18) + armExtend;
    const wristY = shoulderY + 4;

    ctx.save();
    // 1) 팔 뼈대 (상완 & 전완 마디)
    ctx.lineWidth = (depth > 0) ? 7 : 5;
    ctx.strokeStyle = darkCol;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(wristX, wristY);
    ctx.stroke();

    ctx.lineWidth = (depth > 0) ? 5 : 3;
    ctx.strokeStyle = bodyCol;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(wristX, wristY);
    ctx.stroke();

    // 2) 거대한 집게발 뭉치 (Chela Hand)
    ctx.save();
    ctx.translate(wristX, wristY);
    ctx.rotate(0.2 + (depth > 0 ? 0.1 : -0.1));

    // 집게 손바닥 (두터운 키틴질 껍질)
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = darkCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 위쪽 고정 집게날 (Fixed Finger - 톱니 가시 이빨)
    ctx.fillStyle = clawCol;
    ctx.beginPath();
    ctx.moveTo(4, -4);
    ctx.quadraticCurveTo(16, -16 - clawGape * 10, 24, -4);
    ctx.quadraticCurveTo(14, -2, 4, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 아래쪽 가동 집게날 (Movable Dactyl Finger)
    ctx.beginPath();
    ctx.moveTo(4, 3);
    ctx.quadraticCurveTo(15, 14 + clawGape * 10, 24, -2);
    ctx.quadraticCurveTo(14, 2, 4, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 집게날 안쪽 날카로운 톱니
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    for (let ti = 8; ti <= 18; ti += 4) {
      ctx.beginPath();
      ctx.moveTo(ti, -3);
      ctx.lineTo(ti + 1, 0);
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  // ── [3. 5단 다관절 맹독 전갈 꼬리 & 독낭 & 독침 (Metasoma & Telson/Aculeus)] ──
  drawTail(ctx, mainCol, subCol, darkCol, venomGlowCol, isExtra) {
    const w = this.width;
    const h = this.height;

    // 꼬리 흔들림 및 찌르기 진행 상태
    let stabProg = 0;
    if (this.state === 'tail_sting') {
      const p = this.tailStabProgress;
      stabProg = (p < 25) ? -(p / 25) * 0.6 : ((p - 25) / 20) * 1.4;
    }

    // 꼬리 기저부 (몸통 뒤쪽 연결점)
    const baseOriginX = -w * 0.38;
    const baseOriginY = h * 0.12;

    // 5개의 전갈 마디 정점 계산 (유기적인 베지어 곡선 호를 이루며 위로 치솟아 머리 위를 감쌈)
    const segments = [];
    const segCount = 5;
    for (let i = 0; i < segCount; i++) {
      const t = (i + 1) / segCount;
      // 기본 아치 곡선: 뒤로 나갔다가 위로 치솟아 앞으로 휘어지는 형태
      let segX = baseOriginX + (-w * 0.22 * (1 - t) + (w * 0.38 + stabProg * 50) * Math.pow(t, 1.8));
      let segY = baseOriginY - (h * 1.05 * Math.sin(t * Math.PI * 0.88)) - (stabProg * 25 * t);
      segX += Math.sin(this.animTime * 2.0 + i * 0.8) * 4;
      segments.push({ x: segX, y: segY, r: 12 - i * 1.4 });
    }

    ctx.save();

    // 1) 꼬리 마디들을 연결하는 마디 근육선
    ctx.lineWidth = 12;
    ctx.strokeStyle = darkCol;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseOriginX, baseOriginY);
    segments.forEach(s => ctx.lineTo(s.x, s.y));
    ctx.stroke();

    // 2) 5개 외골격 마디통 렌더링 (각각 3D 입체 그라디언트 + 척추 능선 테두리)
    let prevPt = { x: baseOriginX, y: baseOriginY };
    segments.forEach((seg, sIdx) => {
      const segGrad = ctx.createLinearGradient(prevPt.x, prevPt.y, seg.x, seg.y);
      segGrad.addColorStop(0, darkCol);
      segGrad.addColorStop(0.4, subCol);
      segGrad.addColorStop(0.7, mainCol);
      segGrad.addColorStop(1, darkCol);

      ctx.fillStyle = segGrad;
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 2;

      // 마디의 각도 계산
      const ang = Math.atan2(seg.y - prevPt.y, seg.x - prevPt.x);
      const midX = (prevPt.x + seg.x) / 2;
      const midY = (prevPt.y + seg.y) / 2;

      ctx.save();
      ctx.translate(midX, midY);
      ctx.rotate(ang);

      const segLen = Math.hypot(seg.x - prevPt.x, seg.y - prevPt.y);
      ctx.beginPath();
      ctx.ellipse(0, 0, segLen * 0.55, seg.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 마디 뒤편의 날카로운 쐐기 가시 (Tergite Spines)
      ctx.fillStyle = '#2a0e03';
      ctx.beginPath();
      ctx.moveTo(-segLen * 0.3, -seg.r);
      ctx.lineTo(-segLen * 0.4, -seg.r - 5);
      ctx.lineTo(-segLen * 0.1, -seg.r + 1);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
      prevPt = seg;
    });

    // 3) 꼬리 끝 거대 독낭 (Telson)
    const tip = segments[segments.length - 1];
    const preTip = segments[segments.length - 2];
    const tipAngle = Math.atan2(tip.y - preTip.y, tip.x - preTip.x);

    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(tipAngle);

    // 독낭 몸체 (부풀어 오른 팽대부 구체)
    const telsonGrad = ctx.createRadialGradient(-2, -3, 2, 0, 0, 15);
    telsonGrad.addColorStop(0, '#581c87');
    telsonGrad.addColorStop(0.5, '#78350f');
    telsonGrad.addColorStop(1, '#170803');
    ctx.fillStyle = telsonGrad;
    ctx.strokeStyle = darkCol;
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    ctx.ellipse(4, 0, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4) 치명적인 초승달 흑요석 독침 (Aculeus)
    ctx.fillStyle = '#0f0502';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(14, -4);
    ctx.quadraticCurveTo(28, -12, 34, 10); // 날카롭게 휘어지는 주사바늘 끝
    ctx.quadraticCurveTo(24, 2, 14, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 독침 능선 반사광 하이라이트
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(17, -2);
    ctx.quadraticCurveTo(27, -6, 33, 9);
    ctx.stroke();

    // 5) 뚝뚝 떨어지는 맹독 방울 & 맹독 발광 아우라
    ctx.fillStyle = venomGlowCol;
    ctx.shadowColor = venomGlowCol;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(34, 10, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // 떨어지는 독 방울
    const dripY = 14 + (Math.sin(this.animTime * 4.5) * 4 + 4);
    ctx.beginPath();
    ctx.ellipse(34, dripY, 2.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  // ── [4. 거대한 맹독 파이톤 뱀 몸통 & 등갑판 (Python Body & Carapace Tergites)] ──
  drawBody(ctx, mainCol, subCol, highCol, bellyCol, darkCol, dorsalCol, isExtra) {
    const w = this.width;
    const h = this.height;

    ctx.save();

    // 1) 뱀 몸통 3D 볼륨 입체 그라디언트
    const bodyGrad = ctx.createLinearGradient(-w * 0.45, -h * 0.3, w * 0.35, h * 0.4);
    bodyGrad.addColorStop(0, darkCol);
    bodyGrad.addColorStop(0.2, subCol);
    bodyGrad.addColorStop(0.5, mainCol);
    bodyGrad.addColorStop(0.8, highCol);
    bodyGrad.addColorStop(1, darkCol);

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = darkCol;
    ctx.lineWidth = 3;

    // 유연하게 굽이치는 거대 파이톤의 근육질 실루엣
    ctx.beginPath();
    ctx.moveTo(-w * 0.44, h * 0.16);
    ctx.quadraticCurveTo(-w * 0.22, h * 0.44, 0, h * 0.28);
    ctx.quadraticCurveTo(w * 0.26, h * 0.12, w * 0.38, -h * 0.06);
    ctx.quadraticCurveTo(w * 0.24, -h * 0.22, 0, -h * 0.08);
    ctx.quadraticCurveTo(-w * 0.26, h * 0.04, -w * 0.44, h * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2) 뱀 복부 늑골판 (Ventral Belly Scutes)
    const bellyGrad = ctx.createLinearGradient(0, h * 0.1, 0, h * 0.42);
    bellyGrad.addColorStop(0, bellyCol);
    bellyGrad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = bellyGrad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.40, h * 0.24);
    ctx.quadraticCurveTo(-w * 0.16, h * 0.45, w * 0.10, h * 0.30);
    ctx.quadraticCurveTo(-w * 0.16, h * 0.22, -w * 0.40, h * 0.24);
    ctx.closePath();
    ctx.fill();

    // 배판 분절선 (가로 늑골 마디선)
    ctx.strokeStyle = darkCol;
    ctx.lineWidth = 1.5;
    for (let bi = -0.36; bi <= 0.08; bi += 0.05) {
      ctx.beginPath();
      ctx.moveTo(w * bi, h * 0.24 + Math.sin(bi * 6) * 4);
      ctx.lineTo(w * (bi + 0.02), h * 0.36 + Math.sin(bi * 6) * 4);
      ctx.stroke();
    }

    // 3) 뱀 등쪽 다이아몬드 비늘 격자 무늬
    ctx.strokeStyle = 'rgba(42, 14, 3, 0.45)';
    ctx.lineWidth = 1.2;
    for (let si = -0.35; si <= 0.30; si += 0.08) {
      ctx.beginPath();
      ctx.moveTo(w * si, -h * 0.08 + Math.sin(si * 5) * 6);
      ctx.lineTo(w * (si + 0.05), h * 0.20 + Math.sin(si * 5) * 6);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(w * (si + 0.05), -h * 0.08 + Math.sin(si * 5) * 6);
      ctx.lineTo(w * si, h * 0.20 + Math.sin(si * 5) * 6);
      ctx.stroke();
    }

    // 4) 척추를 따라 덮고 있는 7개의 전갈 등갑판 (Articulated Tergite Armor Plates)
    for (let ti = 0; ti < 7; ti++) {
      const tPos = -0.32 + ti * 0.09;
      const plateX = w * tPos;
      const plateY = -h * 0.06 + Math.sin(tPos * 4.5) * 7;

      ctx.save();
      ctx.translate(plateX, plateY);
      ctx.rotate(-0.15 + ti * 0.04);

      // 등갑판 판금
      ctx.fillStyle = dorsalCol;
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-9, 5);
      ctx.lineTo(0, -9);
      ctx.lineTo(9, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 등갑판 중심 능선 가시 돌기
      ctx.fillStyle = '#170803';
      ctx.beginPath();
      ctx.moveTo(-3, -2);
      ctx.lineTo(-6, -15); // 뒤쪽으로 날카롭게 뻗친 가시
      ctx.lineTo(2, -7);
      ctx.closePath();
      ctx.fill();

      // 금빛/핏빛 하이라이트
      ctx.strokeStyle = isExtra ? '#ef4444' : '#fde047';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-1, -7);
      ctx.lineTo(-6, -15);
      ctx.stroke();

      ctx.restore();
    }

    ctx.restore();
  }

  // ── [5. 살무사 두개골 머리, 맹독 송곳니, 지옥불 뱀눈 & 고대 전투 뿔] ──
  drawHead(ctx, mainCol, subCol, highCol, darkCol, bellyCol, eyeIris, eyePupil, venomGlow, isExtra) {
    const w = this.width;
    const h = this.height;
    const headX = w * 0.36;
    const headY = -h * 0.09;

    ctx.save();
    ctx.translate(headX, headY);

    // 공격 상태에 따른 턱 개폐 애니메이션 (삼키기/물기 시 90도 극단 개방!)
    const isBiting = (this.state === 'bite_swallow' || this.state === 'swallowing');
    const mouthAngle = isBiting ? 0.75 : 0.12 + Math.sin(this.animTime * 2.0) * 0.04;

    // 1) 두개골 상부 (살무사 특유의 넓은 삼각형 두부와 눈썹 뼈 융기)
    ctx.save();
    const headGrad = ctx.createLinearGradient(-18, -25, 24, 10);
    headGrad.addColorStop(0, darkCol);
    headGrad.addColorStop(0.35, subCol);
    headGrad.addColorStop(0.7, mainCol);
    headGrad.addColorStop(1, darkCol);

    ctx.fillStyle = headGrad;
    ctx.strokeStyle = darkCol;
    ctx.lineWidth = 2.5;

    // 삼각형 살무사 머리 윤곽
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.quadraticCurveTo(-18, -18, 0, -22); // 후두부
    ctx.quadraticCurveTo(18, -24, 28, -6);  // 콧등
    ctx.quadraticCurveTo(34, -2, 28, 4);   // 윗주둥이 끝
    ctx.lineTo(4, 3);                      // 입천장
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 콧구멍 & 열감지 피트 기관 (Thermal Pit Organ)
    ctx.fillStyle = '#0a0301';
    ctx.beginPath();
    ctx.arc(22, -4, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(16, -6, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // 날카로운 눈썹 뼈 돌기 (Supraocular Brow Horns)
    ctx.fillStyle = '#2a0e03';
    ctx.beginPath();
    ctx.moveTo(2, -18);
    ctx.lineTo(8, -25);
    ctx.lineTo(16, -17);
    ctx.closePath();
    ctx.fill();

    // 2) 윗턱 거대 독니 (Recurved Viper Fangs)
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1;

    // 전방 주 독니
    ctx.beginPath();
    ctx.moveTo(21, 2);
    ctx.quadraticCurveTo(24, 12, 17, 20); // 안쪽으로 휘어진 긴 주사바늘 송곳니
    ctx.quadraticCurveTo(19, 10, 16, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 독니 끝단 맹독 방울
    ctx.fillStyle = venomGlow;
    ctx.beginPath();
    ctx.arc(17, 20, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 보조 톱니 이빨들
    ctx.fillStyle = '#ffffff';
    for (let fi = 6; fi <= 18; fi += 4) {
      ctx.beginPath();
      ctx.moveTo(fi, 3);
      ctx.lineTo(fi + 2, 8);
      ctx.lineTo(fi + 3, 3);
      ctx.fill();
    }
    ctx.restore();

    // 3) 아래턱 (Lower Jaw - unhinging flex)
    ctx.save();
    ctx.rotate(mouthAngle);

    ctx.fillStyle = subCol;
    ctx.strokeStyle = darkCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.lineTo(26, 4);
    ctx.quadraticCurveTo(28, 12, 20, 14);
    ctx.lineTo(-6, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 아래턱 날카로운 송곳니들
    ctx.fillStyle = '#ffffff';
    for (let ji = 8; ji <= 22; ji += 5) {
      ctx.beginPath();
      ctx.moveTo(ji, 4);
      ctx.lineTo(ji + 2, -2);
      ctx.lineTo(ji + 4, 4);
      ctx.fill();
    }

    // 4) 날름거리는 갈라진 뱀 혀 (Bifurcated Tongue)
    if (!isBiting) {
      const tongueFlicker = Math.sin(this.animTime * 6.0) * 4;
      ctx.strokeStyle = isExtra ? '#ef4444' : '#dc2626';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(24, 5);
      ctx.lineTo(34 + tongueFlicker, 5);
      // 갈라진 끝부분
      ctx.lineTo(40 + tongueFlicker, 2);
      ctx.moveTo(34 + tongueFlicker, 5);
      ctx.lineTo(40 + tongueFlicker, 8);
      ctx.stroke();
    }
    ctx.restore();

    // 5) 살벌한 파충류 눈 (Slit-Pupil Predator Eye)
    ctx.save();
    ctx.translate(8, -14);

    // 눈 구개부 그림자
    ctx.fillStyle = '#170803';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 5.5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // 지옥불 홍채 (타오르는 노랑/붉은빛)
    ctx.fillStyle = eyeIris;
    ctx.shadowColor = eyeIris;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.0, 4.2, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // 세로로 찢어진 칼날 동공 (Vertical Slit Pupil)
    ctx.fillStyle = eyePupil;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.4, 4.0, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // 눈동자 하이라이트 광택
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(-2, -1.8, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6) 머리 꼭대기의 고대 전투 뿔 (The Ancient Obsidian/Amber Horn)
    if (!this.hornThrown) {
      ctx.save();
      const hornGrad = ctx.createLinearGradient(-10, -18, 18, -55);
      if (this.isSteelBody) {
        hornGrad.addColorStop(0, '#475569');
        hornGrad.addColorStop(0.5, '#cbd5e1');
        hornGrad.addColorStop(1, '#ffffff');
      } else if (isExtra) {
        hornGrad.addColorStop(0, '#000000');
        hornGrad.addColorStop(0.6, '#991b1b');
        hornGrad.addColorStop(1, '#ef4444');
      } else {
        hornGrad.addColorStop(0, '#451a03');
        hornGrad.addColorStop(0.4, '#b45309');
        hornGrad.addColorStop(0.8, '#f59e0b');
        hornGrad.addColorStop(1, '#fef08a');
      }

      ctx.fillStyle = hornGrad;
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 2.5;

      // 앞쪽으로 날카롭게 굽어지는 묵직한 거대 낫 뿔 (Dragon-Crest Horn)
      ctx.beginPath();
      ctx.moveTo(-6, -18);
      ctx.quadraticCurveTo(-22, -48, 14, -54); // 날카로운 칼날 뿔 끝
      ctx.quadraticCurveTo(-1, -38, 8, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 뿔의 결골선 및 전투 상흔 홈 (Battle Scars & Striations)
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, -24);
      ctx.quadraticCurveTo(-15, -44, 10, -51);
      ctx.stroke();

      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 1.5;
      for (let hi = 1; hi <= 3; hi++) {
        const hOffset = hi * 8;
        ctx.beginPath();
        ctx.moveTo(-10 + hi * 3, -22 - hOffset);
        ctx.lineTo(-5 + hi * 4, -20 - hOffset);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  // ── [6. 앞구르기 회전 데스 휠 (Rolling Death Wheel)] ──
  drawRolledWheel(ctx) {
    const r = this.height * 0.48;
    const isExtra = (this.mode === 'extra');
    const bodyCol = this.isSteelBody ? '#94a3b8' : (isExtra ? '#18181b' : '#b45309');
    const rimCol = this.isSteelBody ? '#f1f5f9' : (isExtra ? '#dc2626' : '#f59e0b');

    ctx.save();
    // 바퀴 본체 원형
    const wheelGrad = ctx.createRadialGradient(0, 0, 5, 0, 0, r);
    wheelGrad.addColorStop(0, '#170803');
    wheelGrad.addColorStop(0.7, bodyCol);
    wheelGrad.addColorStop(1, rimCol);
    ctx.fillStyle = wheelGrad;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 바퀴 둘레에 솟아오른 8개의 날카로운 전갈 뿔 가시들
    ctx.fillStyle = rimCol;
    ctx.strokeStyle = '#2a0e03';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * (r - 6), Math.sin(ang) * (r - 6));
      ctx.lineTo(Math.cos(ang) * (r + 20), Math.sin(ang) * (r + 20));
      ctx.lineTo(Math.cos(ang + 0.18) * (r - 6), Math.sin(ang + 0.18) * (r - 6));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 중심 맹독 소용돌이
    ctx.fillStyle = isExtra ? '#ef4444' : '#a855f7';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

}

window.ScorpionPythonBoss = ScorpionPythonBoss;

// ==========================================
// 5th Boss: Elemental (엘리멘탈) - Master of Earth, Fire, Water, Wood & Lightning
// ==========================================
class ElementalBoss {
  constructor(x, y, mode = 'normal') {
    this.name = '엘리멘탈';
    this.x = x;
    this.y = y;
    this.width = 96;
    this.height = 104;
    this.mode = mode; // 'normal' or 'extra'
    this.maxHp = 50;
    this.hp = this.maxHp;
    this.vx = 0;
    this.vy = 0;
    this.facing = -1;
    this.isDead = false;
    this.state = 'intro';
    this.stateTimer = 80;
    this.animTime = 0;
    this.shake = 0;
    this.isGrounded = true;
    this.isDodgeJumping = false;
    this.isKnockedUp = false;

    // 무적 상태 (엑스트라 모드 숲풀 숨기)
    this.isInvincibleInGrass = false;
    this.grassHide = null; // { x, y, w, h, timer, waveCount }

    // 저글링 불덩이 상태
    this.juggleBalls = [];

    // 바닥 나무 뿌리 배열
    this.woodRoots = []; // { x, y, w, h, state: 'warn'|'erupt'|'retract', timer, maxH, curH, hitKirby }

    // 번개창 소환 대기 배열
    this.pendingSpears = [];

    // 쓰나미 예고 상태
    this.tsunamiWarning = null; // { tierY, dir, timer }

    this.patternIndex = 0;
  }

  takeDamage(amount, hitX, hitY, stage) {
    if (this.isDead || this.state === 'intro') return;
    if (this.isInvincibleInGrass) {
      // 숲풀에 숨은 엘리멘탈은 무적!
      if (window.soundEngine && window.soundEngine.playIceGuard) window.soundEngine.playIceGuard();
      if (stage && stage.spawnFloatingText) {
        stage.spawnFloatingText(this.x + this.width / 2, this.y - 10, '🛡️ 숲풀 은신 무적!', '#4ade80');
      }
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.shake = 6;
    window.soundEngine.playHit();

    if (this.hp <= 0) {
      this.isDead = true;
      this.state = 'dead';
      this.stateTimer = 180;
      this.isInvincibleInGrass = false;
      this.grassHide = null;
      this.juggleBalls = [];
      this.pendingSpears = [];
      this.tsunamiWarning = null;
      window.soundEngine.playBossRoar();
    }
  }

  update(kirby, stage) {
    this.animTime += 0.1;
    if (this.shake > 0) this.shake *= 0.82;

    if (this.isDead) {
      this.stateTimer--;
      if (Math.random() < 0.35 && stage) {
        stage.spawnExplosion(this.x + Math.random() * this.width, this.y + Math.random() * this.height);
      }
      return;
    }

    const groundY = stage ? stage.groundY : 530;
    const arenaLeft = (stage && stage.bossArenaLeft !== undefined) ? stage.bossArenaLeft : 11150;
    const arenaRight = (stage && stage.bossArenaRight !== undefined) ? stage.bossArenaRight : 12700;

    // 중력 및 착지 처리
    if (!this.isGrounded || this.vy !== 0) {
      this.vy += 0.6;
      this.y += this.vy;
      if (this.y + this.height >= groundY) {
        this.y = groundY - this.height;
        this.vy = 0;
        this.isGrounded = true;
        this.isDodgeJumping = false;
        this.isKnockedUp = false;
      }
    } else {
      this.y = groundY - this.height;
    }

    // 나무 뿌리 업데이트 (공격력 5)
    for (let i = this.woodRoots.length - 1; i >= 0; i--) {
      const r = this.woodRoots[i];
      r.timer--;
      if (r.state === 'warn') {
        if (r.timer <= 0) {
          r.state = 'erupt';
          r.timer = 32;
          if (window.soundEngine && window.soundEngine.playBeetleHorn) window.soundEngine.playBeetleHorn();
          if (stage) stage.addScreenShake(4);
        }
      } else if (r.state === 'erupt') {
        r.curH = Math.min(r.maxH, r.curH + 14);
        // 커비 충돌 판정 (데미지 5)
        if (!r.hitKirby && kirby.invulnerableTimer <= 0 && !kirby.isIceGuarding) {
          if (
            kirby.x < r.x + r.w &&
            kirby.x + kirby.width > r.x &&
            kirby.y < r.y &&
            kirby.y + kirby.height > r.y - r.curH
          ) {
            r.hitKirby = true;
            if (stage && stage.kirbyTakeDamage) stage.kirbyTakeDamage(5, true);
          }
        }
        if (r.timer <= 0) {
          r.state = 'retract';
          r.timer = 15;
        }
      } else if (r.state === 'retract') {
        r.curH = Math.max(0, r.curH - 10);
        if (r.timer <= 0) {
          this.woodRoots.splice(i, 1);
        }
      }
    }

    if (this.state === 'intro') {
      this.stateTimer--;
      if (this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = 45;
      }
      return;
    }

    this.facing = (kirby.x + kirby.width / 2 < this.x + this.width / 2) ? -1 : 1;

    switch (this.state) {
      case 'idle': {
        this.stateTimer--;
        // 아레나 내 서서히 이동
        const dist = (kirby.x + kirby.width / 2) - (this.x + this.width / 2);
        if (Math.abs(dist) > 260) {
          this.x += Math.sign(dist) * 2.2;
        }
        this.x = Math.max(arenaLeft + 20, Math.min(arenaRight - this.width - 20, this.x));

        if (this.stateTimer <= 0) {
          this.pickNextPattern(kirby, stage);
        }
        break;
      }

      case 'roll_boulder': {
        this.stateTimer--;
        if (this.stateTimer === 20 && stage) {
          window.soundEngine.playBombExplode();
          stage.addScreenShake(6);
          const dir = this.facing;
          stage.bossProjectiles.push({
            x: this.x + this.width / 2 + dir * 45,
            y: groundY - 26,
            vx: dir * (this.mode === 'extra' ? 9.2 : 7.5),
            vy: 0,
            radius: 26,
            damage: 4,
            type: 'elemental_boulder',
            color: '#78716c',
            angle: 0,
            dir,
            life: 180
          });
        }
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 40;
        }
        break;
      }

      case 'fire_juggle': {
        this.stateTimer--;
        // 불덩이 3개 저글링 애니메이션
        for (let i = 0; i < this.juggleBalls.length; i++) {
          const jb = this.juggleBalls[i];
          const phase = this.animTime * 2.2 + (i * (Math.PI * 2 / 3));
          jb.x = this.x + this.width / 2 + Math.cos(phase) * 46;
          jb.y = this.y - 24 - Math.abs(Math.sin(phase)) * 42;
        }

        if (this.stateTimer === 10 && stage) {
          // 3개 동시에 커비 방향으로 발사! (데미지 3)
          if (window.soundEngine.playFireDash) window.soundEngine.playFireDash();
          const kx = kirby.x + kirby.width / 2;
          const ky = kirby.y + kirby.height / 2;
          for (let i = 0; i < this.juggleBalls.length; i++) {
            const jb = this.juggleBalls[i];
            const dx = kx - jb.x;
            const dy = ky - jb.y;
            const baseAng = Math.atan2(dy, dx) + (i - 1) * 0.14;
            const spd = 8.5;
            stage.bossProjectiles.push({
              x: jb.x,
              y: jb.y,
              vx: Math.cos(baseAng) * spd,
              vy: Math.sin(baseAng) * spd,
              radius: 15,
              damage: 3,
              type: 'elemental_fireball',
              color: '#f97316',
              life: 140
            });
          }
          this.juggleBalls = [];
        }
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 42;
        }
        break;
      }

      case 'water_tsunami': {
        this.stateTimer--;
        if (this.tsunamiWarning) {
          this.tsunamiWarning.timer--;
          if (this.tsunamiWarning.timer <= 0 && stage) {
            const tw = this.tsunamiWarning;
            this.tsunamiWarning = null;
            if (window.soundEngine.playWindStorm) window.soundEngine.playWindStorm();
            stage.addScreenShake(8);
            const startX = (tw.dir > 0) ? arenaLeft : arenaRight;
            stage.bossProjectiles.push({
              x: startX,
              y: tw.tierY - 38,
              vx: tw.dir * 10.5,
              vy: 0,
              w: 90,
              h: 76,
              radius: 42,
              damage: 5,
              dir: tw.dir,
              type: 'elemental_tsunami',
              color: '#0ea5e9',
              life: 160
            });
          }
        }
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 45;
        }
        break;
      }

      case 'wood_roots': {
        this.stateTimer--;
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 45;
        }
        break;
      }

      case 'forest_hide': {
        // (엑스트라 모드 전용) 숲풀에 숨어 무적 상태 + 사방 충격파 발사 (데미지 8)
        this.stateTimer--;
        if (this.grassHide) {
          this.grassHide.timer++;
          // 주기적으로 숲풀이 흔들리며 사방(좌/우/대각선)으로 충격파 발사
          if (this.grassHide.timer % 38 === 0 && stage) {
            window.soundEngine.playBossRoar();
            stage.addScreenShake(7);
            const gx = this.x + this.width / 2;
            const gy = groundY - 24;
            const dirs = [
              { vx: -9.5, vy: 0 },
              { vx: 9.5, vy: 0 },
              { vx: -6.5, vy: -6.5 },
              { vx: 6.5, vy: -6.5 }
            ];
            dirs.forEach(d => {
              stage.bossProjectiles.push({
                x: gx,
                y: gy,
                vx: d.vx,
                vy: d.vy,
                radius: 20,
                damage: 8,
                type: 'elemental_grass_wave',
                color: '#22c55e',
                life: 130
              });
            });
          }
        }
        if (this.stateTimer <= 0) {
          this.isInvincibleInGrass = false;
          this.grassHide = null;
          this.state = 'idle';
          this.stateTimer = 40;
        }
        break;
      }

      case 'lightning_spears': {
        // (엑스트라 모드 전용) 번개창 5개 소환 후 커비를 향해 한꺼번에 투척 (데미지 5)
        this.stateTimer--;
        if (this.stateTimer === 12 && stage) {
          if (window.soundEngine.playSwordBeam) window.soundEngine.playSwordBeam();
          stage.addScreenShake(7);
          const kx = kirby.x + kirby.width / 2;
          const ky = kirby.y + kirby.height / 2;
          for (const sp of this.pendingSpears) {
            const dx = kx - sp.x;
            const dy = ky - sp.y;
            const dist = Math.max(1, Math.hypot(dx, dy));
            const spd = 12.5;
            stage.bossProjectiles.push({
              x: sp.x,
              y: sp.y,
              vx: (dx / dist) * spd,
              vy: (dy / dist) * spd,
              angle: Math.atan2(dy, dx),
              radius: 16,
              damage: 5,
              type: 'elemental_lightning_spear',
              color: '#facc15',
              life: 130
            });
          }
          this.pendingSpears = [];
        }
        if (this.stateTimer <= 0) {
          this.state = 'idle';
          this.stateTimer = 40;
        }
        break;
      }
    }
  }

  pickNextPattern(kirby, stage) {
    const groundY = stage ? stage.groundY : 530;
    const arenaLeft = (stage && stage.bossArenaLeft !== undefined) ? stage.bossArenaLeft : 11150;
    const arenaRight = (stage && stage.bossArenaRight !== undefined) ? stage.bossArenaRight : 12700;

    const normalPatterns = ['roll_boulder', 'fire_juggle', 'water_tsunami', 'wood_roots'];
    const extraPatterns = ['roll_boulder', 'fire_juggle', 'water_tsunami', 'wood_roots', 'forest_hide', 'lightning_spears'];
    const pool = (this.mode === 'extra') ? extraPatterns : normalPatterns;

    const chosen = pool[this.patternIndex % pool.length];
    this.patternIndex++;
    this.state = chosen;

    if (chosen === 'roll_boulder') {
      this.stateTimer = 38;
    } else if (chosen === 'fire_juggle') {
      this.stateTimer = 65;
      this.juggleBalls = [
        { x: this.x + this.width / 2, y: this.y - 30 },
        { x: this.x + this.width / 2, y: this.y - 30 },
        { x: this.x + this.width / 2, y: this.y - 30 }
      ];
    } else if (chosen === 'water_tsunami') {
      this.stateTimer = 65;
      // 커비와 가까운 층 또는 1/2/3층 중 하나 선택
      const tiers = [groundY, 420, 300];
      let chosenTier = tiers[Math.floor(Math.random() * tiers.length)];
      if (Math.random() < 0.65) {
        if (kirby.y < 330) chosenTier = 300;
        else if (kirby.y < 450) chosenTier = 420;
        else chosenTier = groundY;
      }
      const dir = (this.x + this.width / 2 > (arenaLeft + arenaRight) / 2) ? -1 : 1;
      this.tsunamiWarning = { tierY: chosenTier, dir, timer: 28 };
    } else if (chosen === 'wood_roots') {
      this.stateTimer = 60;
      // 커비 근처 및 아레나 바닥 4곳에서 나무 뿌리 솟아오름
      const positions = [
        kirby.x + kirby.width / 2,
        kirby.x + kirby.width / 2 - 140,
        kirby.x + kirby.width / 2 + 140,
        (arenaLeft + arenaRight) / 2 + (Math.random() - 0.5) * 300
      ];
      positions.forEach(rx => {
        const clampedX = Math.max(arenaLeft + 25, Math.min(arenaRight - 55, rx));
        this.woodRoots.push({
          x: clampedX - 18,
          y: groundY,
          w: 36,
          h: 90,
          maxH: 90,
          curH: 0,
          state: 'warn',
          timer: 28,
          hitKirby: false
        });
      });
    } else if (chosen === 'forest_hide') {
      this.stateTimer = 140;
      this.isInvincibleInGrass = true;
      this.grassHide = {
        x: this.x - 24,
        y: groundY - 125,
        w: this.width + 48,
        h: 125,
        timer: 0
      };
    } else if (chosen === 'lightning_spears') {
      this.stateTimer = 42;
      this.pendingSpears = [];
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI * 0.85 + (i / 4) * Math.PI * 0.7;
        this.pendingSpears.push({
          x: this.x + this.width / 2 + Math.cos(ang) * 75,
          y: this.y + 10 + Math.sin(ang) * 65
        });
      }
    }
  }

  draw(ctx, cameraX = 0, cameraY = 0) {
    const rx = this.x - cameraX + (Math.random() - 0.5) * this.shake;
    const ry = this.y - cameraY + (Math.random() - 0.5) * this.shake;

    // 1. 나무 뿌리 렌더링
    for (const r of this.woodRoots) {
      const rrx = r.x - cameraX;
      const rry = r.y - cameraY;
      ctx.save();
      if (r.state === 'warn') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.5)';
        ctx.fillRect(rrx, rry - 8, r.w, 8);
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rrx, rry);
        ctx.lineTo(rrx + r.w, rry);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(rrx, rry);
        ctx.lineTo(rrx + r.w * 0.25, rry - r.curH * 0.6);
        ctx.lineTo(rrx + r.w * 0.5, rry - r.curH);
        ctx.lineTo(rrx + r.w * 0.75, rry - r.curH * 0.65);
        ctx.lineTo(rrx + r.w, rry);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 뿌리 잎사귀 가시
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(rrx + r.w * 0.5, rry - r.curH, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. 물 쓰나미 예고선 렌더링
    if (this.tsunamiWarning) {
      ctx.save();
      const wy = this.tsunamiWarning.tierY - cameraY;
      ctx.fillStyle = 'rgba(14, 165, 233, 0.35)';
      ctx.fillRect(0, wy - 45, 1000, 45);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(0, wy - 22);
      ctx.lineTo(1000, wy - 22);
      ctx.stroke();
      ctx.restore();
    }

    // 3. 엘리멘탈 본체 (숲풀에 숨었을 때는 반투명 실루엣 + 무적 숲풀)
    ctx.save();
    if (this.isDead) ctx.globalAlpha = Math.max(0, this.stateTimer / 180);

    if (!this.isInvincibleInGrass) {
      ctx.translate(rx + this.width / 2, ry + this.height / 2);
      const floatY = Math.sin(this.animTime * 1.4) * 5;
      ctx.translate(0, floatY);

      const isExtra = (this.mode === 'extra');
      const outlineColor = isExtra ? '#facc15' : '#1e293b';
      const bodyFill = isExtra ? '#3b0764' : '#334155';
      const headFill = isExtra ? '#1e1b4b' : '#475569';
      const eyeColor = isExtra ? '#ef4444' : '#facc15';
      const spikeFill = isExtra ? '#dc2626' : '#f97316';
      const boltColor = isExtra ? '#fde047' : '#facc15';

      // 4대 원소 공전 구체 (불, 물, 땅, 풀) - 배경 궤도
      const orbColors = ['#ef4444', '#0ea5e9', '#a16207', '#22c55e'];
      for (let i = 0; i < 4; i++) {
        const ang = this.animTime * 1.2 + (i * Math.PI / 2);
        const ox = Math.cos(ang) * 62;
        const oy = Math.sin(ang) * 26;
        ctx.fillStyle = orbColors[i];
        ctx.shadowColor = orbColors[i];
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(ox, oy, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // 방향에 따라 좌우 반전 (기본 그림 기준: 왼쪽 코일 발톱 팔, 오른쪽 번개 든 팔)
      ctx.save();
      ctx.scale(this.facing === -1 ? -1 : 1, 1);

      // 1. 두 다리 (굵고 튼튼한 다리)
      ctx.fillStyle = bodyFill;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 2.5;
      // 왼쪽 다리
      ctx.beginPath();
      ctx.moveTo(-18, 22);
      ctx.lineTo(-24, 48);
      ctx.quadraticCurveTo(-22, 56, -12, 55);
      ctx.lineTo(-6, 48);
      ctx.lineTo(-4, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 오른쪽 다리
      ctx.beginPath();
      ctx.moveTo(4, 24);
      ctx.lineTo(8, 52);
      ctx.quadraticCurveTo(16, 58, 25, 53);
      ctx.lineTo(22, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 2. 왼쪽 팔 (화면 왼쪽: 소용돌이/코일 팔 + 5개 발톱 손)
      ctx.save();
      // 코일 팔 연결선
      ctx.strokeStyle = isExtra ? '#c084fc' : '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-18, -14);
      ctx.bezierCurveTo(-30, -24, -34, -4, -42, -14);
      ctx.bezierCurveTo(-48, -22, -52, -2, -60, -10);
      ctx.stroke();
      // 코일 고리들
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 2;
      for (let c = 0; c < 3; c++) {
        ctx.beginPath();
        ctx.ellipse(-28 - c * 13, -13, 8, 6, -0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 둥근 손목 + 5개 날카로운 발톱
      ctx.fillStyle = bodyFill;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-66, -10, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let cl = 0; cl < 5; cl++) {
        const ang = Math.PI * 0.65 + (cl - 2) * 0.28;
        ctx.beginPath();
        ctx.moveTo(-68, -10 + (cl - 2) * 3);
        ctx.lineTo(-68 + Math.cos(ang) * 18, -10 + Math.sin(ang) * 16);
        ctx.stroke();
      }
      ctx.restore();

      // 3. 오른쪽 팔 (화면 오른쪽: 뻗은 팔 + 뾰족한 손 + 거대한 지그재그 번개)
      ctx.save();
      // 팔 본체
      ctx.fillStyle = bodyFill;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(18, -16);
      ctx.lineTo(54, -4);
      ctx.lineTo(48, 8);
      ctx.lineTo(14, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 뾰족한 손가락/발톱
      ctx.fillStyle = spikeFill;
      ctx.beginPath();
      ctx.moveTo(50, -6);
      ctx.lineTo(66, -10);
      ctx.lineTo(58, -2);
      ctx.lineTo(69, 2);
      ctx.lineTo(58, 6);
      ctx.lineTo(65, 12);
      ctx.lineTo(48, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 손에 쥔 거대한 지그재그 번개
      ctx.strokeStyle = boltColor;
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = boltColor;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(86, -36);
      ctx.lineTo(70, -14);
      ctx.lineTo(79, -10);
      ctx.lineTo(58, 12);
      ctx.lineTo(66, 16);
      ctx.lineTo(44, 44);
      ctx.lineTo(58, 22);
      ctx.lineTo(50, 18);
      ctx.lineTo(68, -4);
      ctx.lineTo(60, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 번개 손잡이 주변 소용돌이 기운
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(60, 4, 10, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();

      // 4. 양쪽 어깨 가시 갑옷 (3~4개 뾰족한 가시)
      ctx.fillStyle = spikeFill;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 2.5;
      // 왼쪽 어깨 가시
      ctx.beginPath();
      ctx.moveTo(-14, -18);
      ctx.lineTo(-42, -46);
      ctx.lineTo(-28, -26);
      ctx.lineTo(-30, -52);
      ctx.lineTo(-18, -28);
      ctx.lineTo(-16, -48);
      ctx.lineTo(-8, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 오른쪽 어깨 가시
      ctx.beginPath();
      ctx.moveTo(14, -18);
      ctx.lineTo(22, -48);
      ctx.lineTo(26, -26);
      ctx.lineTo(38, -50);
      ctx.lineTo(32, -22);
      ctx.lineTo(46, -40);
      ctx.lineTo(24, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 5. 몸통 (둥근 타원 + 가슴 각진 문양 2개)
      ctx.fillStyle = bodyFill;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 4, 22, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 가슴 각진 문양 2개 (그림의 가슴 다이아/방패 문양)
      ctx.fillStyle = isExtra ? '#ef4444' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-9, -4);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 5);
      ctx.lineTo(-12, 1);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(13, -3);
      ctx.lineTo(12, 6);
      ctx.lineTo(4, 6);
      ctx.closePath();
      ctx.fill();

      // 6. 머리 (동그란 머리 + 톱니 이빨/목선 + 화난 눈)
      ctx.fillStyle = headFill;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -34, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 머리 아래 날카로운 지그재그 이빨/칼라
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-16, -22);
      for (let t = 0; t < 6; t++) {
        const tx = -16 + (t + 0.5) * (32 / 6);
        const bx = -16 + (t + 1) * (32 / 6);
        ctx.lineTo(tx, -12);
        ctx.lineTo(bx, -22);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 화난 눈 (안쪽으로 기울어진 날카로운 눈)
      ctx.fillStyle = eyeColor;
      ctx.shadowColor = eyeColor;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(-12, -40);
      ctx.lineTo(-3, -35);
      ctx.lineTo(-11, -32);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(12, -40);
      ctx.lineTo(3, -35);
      ctx.lineTo(11, -32);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.restore();
    }
    ctx.restore();

    // 4. 엑스트라 모드 숲풀 은신 렌더링
    if (this.isInvincibleInGrass && this.grassHide) {
      const gx = this.grassHide.x - cameraX;
      const gy = this.grassHide.y - cameraY;
      const gw = this.grassHide.w;
      const gh = this.grassHide.h;
      const sway = Math.sin(this.animTime * 4) * 8;

      ctx.save();
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 15;
      for (let i = 0; i < 5; i++) {
        const bx = gx + (i / 4) * gw;
        ctx.beginPath();
        ctx.moveTo(bx - 22, gy + gh);
        ctx.quadraticCurveTo(bx + sway, gy + 15, bx + sway * 1.4, gy);
        ctx.quadraticCurveTo(bx + 22, gy + 45, bx + 22, gy + gh);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#bbf7d0';
      ctx.font = 'bold 13px "Jua", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🌿 무적 은신 중!', gx + gw / 2, gy - 10);
      ctx.restore();
    }

    // 5. 저글링 불덩이 렌더링
    for (const jb of this.juggleBalls) {
      ctx.save();
      ctx.fillStyle = '#f97316';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(jb.x - cameraX, jb.y - cameraY, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(jb.x - cameraX, jb.y - cameraY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. 소환된 번개창 5개 대기 렌더링
    for (const sp of this.pendingSpears) {
      ctx.save();
      ctx.translate(sp.x - cameraX, sp.y - cameraY);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(18, 0);
      ctx.lineTo(10, -6);
      ctx.moveTo(18, 0);
      ctx.lineTo(10, 6);
      ctx.stroke();
      ctx.restore();
    }
  }
}

window.ElementalBoss = ElementalBoss;

// ==========================================
// 6th Boss: Robobo (로보보) - Future City Mecha Boss (HP 60)
// ==========================================
class RoboboBoss {
  constructor(x, y, mode = 'normal') {
    this.name = '로보보';
    this.x = x;
    this.y = y;
    this.width = 96;
    this.height = 108;
    this.mode = mode; // 'normal' or 'extra'
    this.maxHp = 60;
    this.hp = this.maxHp;
    this.vx = 0;
    this.vy = 0;
    this.facing = -1;
    this.isDead = false;
    this.state = 'intro';
    this.stateTimer = 80;
    this.animTime = 0;
    this.shake = 0;
    this.isGrounded = true;
    this.isDodgeJumping = false;
    this.isKnockedUp = false;

    this.mines = [];       // 바닥 지뢰 { x, y, timer, radius }
    this.shockwaves = [];  // 주변 충격파 { x, y, radius, maxRadius, hitKirby }
    this.drillTraps = [];  // 드릴 함정 { x, y, w, timer, triggered }
    this.chargeOrbs = 0;   // 돌진 시 몸 주변 에너지 구슬 개수 (노멀 3, 엑스트라 5)
    this.eyeLaser = null;  // 엑스트라 전용 추적 레이저 { angle, timer, tickCooldown }
    this.hasDrillHand = false;
    this.patternIndex = 0;
  }

  takeDamage(amount, hitX, hitY, stage) {
    if (this.isDead || this.state === 'intro') return;
    this.hp = Math.max(0, this.hp - amount);
    this.shake = 6;
    window.soundEngine.playHit();

    if (this.hp <= 0) {
      this.isDead = true;
      this.state = 'dead';
      this.stateTimer = 180;
      this.mines = [];
      this.shockwaves = [];
      this.drillTraps = [];
      this.chargeOrbs = 0;
      this.eyeLaser = null;
      this.hasDrillHand = false;
      if (window.soundEngine && window.soundEngine.playBombExplode) window.soundEngine.playBombExplode();
      if (stage) stage.addScreenShake(12);
    }
  }

  update(kirby, stage) {
    this.animTime += 0.08;
    if (this.shake > 0) this.shake *= 0.85;

    const groundY = stage ? stage.groundY : 530;
    const arenaLeft = (stage && stage.bossArenaLeft !== undefined) ? stage.bossArenaLeft : 11250;
    const arenaRight = (stage && stage.bossArenaRight !== undefined) ? stage.bossArenaRight : 12700;

    if (this.isDead) {
      this.stateTimer--;
      if (stage && this.stateTimer % 8 === 0) {
        stage.spawnExplosion(
          this.x + Math.random() * this.width,
          this.y + Math.random() * this.height
        );
      }
      return;
    }

    const kCenterX = kirby.x + kirby.width / 2;
    const kCenterY = kirby.y + kirby.height / 2;
    const bCenterX = this.x + this.width / 2;
    const bCenterY = this.y + this.height / 2;
    const dx = kCenterX - bCenterX;
    if (this.state !== 'orb_charge') {
      this.facing = dx >= 0 ? 1 : -1;
    }

    // 1. 지뢰 업데이트 (밟으면 데미지 4, 10초(600프레임) 후 주변 데미지 4 폭발)
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.timer--;

      const stepped = Math.abs(kCenterX - m.x) < 28 && Math.abs((kirby.y + kirby.height) - m.y) < 26;
      if (stepped || m.timer <= 0) {
        const blastR = stepped ? 36 : 95;
        if (Math.hypot(kCenterX - m.x, kCenterY - (m.y - 10)) <= blastR) {
          kirby.takeDamage(4, true);
        }
        if (stage) {
          stage.spawnExplosion(m.x, m.y - 10);
          stage.addScreenShake(6);
        }
        if (window.soundEngine && window.soundEngine.playBombExplode) window.soundEngine.playBombExplode();
        this.mines.splice(i, 1);
      }
    }

    // 2. 충격파 업데이트 (주변 데미지 3)
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += 7.5;
      if (!sw.hitKirby) {
        const dist = Math.hypot(kCenterX - sw.x, kCenterY - sw.y);
        if (Math.abs(dist - sw.radius) < 24) {
          sw.hitKirby = true;
          kirby.takeDamage(3, true);
        }
      }
      if (sw.radius >= sw.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    // 3. 드릴 함정 업데이트 (밟으면 데미지 5 + 2초(120프레임) 정지)
    for (let i = this.drillTraps.length - 1; i >= 0; i--) {
      const dt = this.drillTraps[i];
      dt.timer--;
      if (!dt.triggered && Math.abs(kCenterX - dt.x) < dt.w / 2 && (kirby.y + kirby.height) >= dt.y - 12 && kirby.y < dt.y + 20) {
        dt.triggered = true;
        kirby.takeDamage(5, false);
        kirby.drillTrapTimer = 120; // 2초간 멈춤
        kirby.vx = 0;
        kirby.vy = 0;
        if (stage) {
          stage.addScreenShake(6);
          stage.spawnExplosion(dt.x, dt.y - 10);
        }
      }
      if (dt.timer <= 0 || dt.triggered) {
        if (dt.triggered || dt.timer <= 0) this.drillTraps.splice(i, 1);
      }
    }

    // 4. 중력 및 위치 경계
    this.vy = Math.min(14, this.vy + 0.6);
    this.x += this.vx;
    this.y += this.vy;
    if (this.y + this.height >= groundY) {
      this.y = groundY - this.height;
      this.vy = 0;
      this.isGrounded = true;
      this.isDodgeJumping = false;
    }
    this.x = Math.max(arenaLeft + 20, Math.min(arenaRight - this.width - 20, this.x));

    // 상태 머신
    this.stateTimer--;

    if (this.state === 'intro') {
      if (this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = 40;
      }
      return;
    }

    if (this.state === 'idle') {
      this.vx *= 0.8;
      if (this.stateTimer <= 0) {
        this.pickNextPattern(kirby, stage);
      }
    } else if (this.state === 'place_mines') {
      this.vx *= 0.8;
      if (this.stateTimer === 30) {
        // 바닥에 지뢰 3개 설치
        const offsets = [-180, 0, 180];
        offsets.forEach(off => {
          const mx = Math.max(arenaLeft + 60, Math.min(arenaRight - 60, kCenterX + off + (Math.random() - 0.5) * 60));
          this.mines.push({ x: mx, y: groundY, timer: 600, radius: 14 });
        });
        window.soundEngine.playJump();
      }
      if (this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = 45;
      }
    } else if (this.state === 'mouth_orb') {
      this.vx *= 0.8;
      if (this.stateTimer === 24 && stage) {
        const ang = Math.atan2(kCenterY - (this.y + 42), kCenterX - bCenterX);
        stage.bossProjectiles.push({
          x: bCenterX + this.facing * 26,
          y: this.y + 42,
          vx: Math.cos(ang) * 8.5,
          vy: Math.sin(ang) * 8.5,
          radius: 16,
          damage: 3,
          type: 'robobo_blue_orb',
          life: 140
        });
        window.soundEngine.playCutterThrow();
      }
      if (this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = 40;
      }
    } else if (this.state === 'shockwave') {
      this.vx *= 0.8;
      if (this.stateTimer === 28) {
        this.shockwaves.push({
          x: bCenterX,
          y: groundY - 24,
          radius: 20,
          maxRadius: 270,
          hitKirby: false
        });
        if (window.soundEngine && window.soundEngine.playBombExplode) window.soundEngine.playBombExplode();
        if (stage) stage.addScreenShake(7);
      }
      if (this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = 45;
      }
    } else if (this.state === 'orb_charge') {
      // 몸에 에너지 구슬 3개(엑스트라 5개) 두르고 돌진 (구슬 데미지 5)
      const orbCount = this.chargeOrbs;
      for (let i = 0; i < orbCount; i++) {
        const ang = this.animTime * 4 + (i * Math.PI * 2) / orbCount;
        const ox = bCenterX + Math.cos(ang) * 62;
        const oy = bCenterY + Math.sin(ang) * 62;
        if (Math.hypot(kCenterX - ox, kCenterY - oy) < 28) {
          kirby.takeDamage(5, true);
        }
      }
      if (this.stateTimer <= 0) {
        this.vx = 0;
        this.chargeOrbs = 0;
        this.state = 'idle';
        this.stateTimer = 45;
      }
    } else if (this.state === 'drill_trap') {
      this.vx *= 0.8;
      if (this.stateTimer === 26) {
        // 드릴로 땅을 파서 함정 생성
        const tx = Math.max(arenaLeft + 80, Math.min(arenaRight - 80, kCenterX));
        this.drillTraps.push({
          x: tx,
          y: groundY,
          w: 72,
          timer: 420,
          triggered: false
        });
        if (window.soundEngine && window.soundEngine.playBombExplode) window.soundEngine.playBombExplode();
        if (stage) stage.addScreenShake(6);
      }
      if (this.stateTimer <= 0) {
        this.hasDrillHand = false;
        this.state = 'idle';
        this.stateTimer = 45;
      }
    } else if (this.state === 'eye_laser') {
      // 엑스트라 모드 전용: 3초(180프레임) 동안 커비를 따라다니는 눈 레이저 (지속 데미지 1)
      this.vx *= 0.8;
      if (this.eyeLaser) {
        const eyeX = bCenterX + this.facing * 14;
        const eyeY = this.y + 26;
        const targetAng = Math.atan2(kCenterY - eyeY, kCenterX - eyeX);
        let diff = targetAng - this.eyeLaser.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.eyeLaser.angle += Math.sign(diff) * Math.min(Math.abs(diff), 0.045);

        if (this.eyeLaser.tickCooldown > 0) this.eyeLaser.tickCooldown--;

        // 레이저 선분과 커비 충돌 판정
        const lx2 = eyeX + Math.cos(this.eyeLaser.angle) * 750;
        const ly2 = eyeY + Math.sin(this.eyeLaser.angle) * 750;
        const segLen = 750;
        const t = Math.max(0, Math.min(1, ((kCenterX - eyeX) * (lx2 - eyeX) + (kCenterY - eyeY) * (ly2 - eyeY)) / (segLen * segLen)));
        const projX = eyeX + t * (lx2 - eyeX);
        const projY = eyeY + t * (ly2 - eyeY);
        if (Math.hypot(kCenterX - projX, kCenterY - projY) < 22 && this.eyeLaser.tickCooldown <= 0) {
          kirby.takeDamage(1, false);
          this.eyeLaser.tickCooldown = 18;
        }
      }
      if (this.stateTimer <= 0) {
        this.eyeLaser = null;
        this.state = 'idle';
        this.stateTimer = 45;
      }
    }

    // 본체 접촉 데미지
    if (
      kirby.invulnerableTimer <= 0 && !kirby.isIceGuarding && !kirby.isTrappedInBubble &&
      kirby.x < this.x + this.width && kirby.x + kirby.width > this.x &&
      kirby.y < this.y + this.height && kirby.y + kirby.height > this.y
    ) {
      kirby.takeDamage(this.state === 'orb_charge' ? 5 : 3, true);
    }
  }

  pickNextPattern(kirby, stage) {
    const normalPool = ['place_mines', 'mouth_orb', 'shockwave', 'orb_charge', 'drill_trap'];
    const extraPool = ['place_mines', 'mouth_orb', 'shockwave', 'orb_charge', 'drill_trap', 'eye_laser'];
    const pool = (this.mode === 'extra') ? extraPool : normalPool;

    const chosen = pool[this.patternIndex % pool.length];
    this.patternIndex++;
    this.state = chosen;

    if (chosen === 'place_mines') {
      this.stateTimer = 45;
    } else if (chosen === 'mouth_orb') {
      this.stateTimer = 45;
    } else if (chosen === 'shockwave') {
      this.stateTimer = 45;
    } else if (chosen === 'orb_charge') {
      this.stateTimer = 75;
      this.chargeOrbs = (this.mode === 'extra') ? 5 : 3;
      const dir = (kirby.x + kirby.width / 2 >= this.x + this.width / 2) ? 1 : -1;
      this.facing = dir;
      this.vx = dir * ((this.mode === 'extra') ? 7.8 : 6.2);
    } else if (chosen === 'drill_trap') {
      this.stateTimer = 50;
      this.hasDrillHand = true;
    } else if (chosen === 'eye_laser') {
      this.stateTimer = 180; // 3초
      const eyeX = this.x + this.width / 2 + this.facing * 14;
      const eyeY = this.y + 26;
      const initAng = Math.atan2((kirby.y + kirby.height / 2) - eyeY, (kirby.x + kirby.width / 2) - eyeX);
      this.eyeLaser = { angle: initAng, tickCooldown: 0 };
    }
  }

  draw(ctx, cameraX = 0, cameraY = 0) {
    const rx = this.x - cameraX + (Math.random() - 0.5) * this.shake;
    const ry = this.y - cameraY + (Math.random() - 0.5) * this.shake;

    // 1. 드릴 함정 렌더링
    for (const dt of this.drillTraps) {
      const tx = dt.x - cameraX;
      const ty = dt.y - cameraY;
      ctx.save();
      ctx.fillStyle = '#090d16';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(tx, ty + 2, dt.w / 2, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠️ 함정', tx, ty - 10);
      ctx.restore();
    }

    // 2. 지뢰 렌더링
    for (const m of this.mines) {
      const mx = m.x - cameraX;
      const my = m.y - cameraY;
      const blink = Math.floor(m.timer / 10) % 2 === 0;
      ctx.save();
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my - 4, 12, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = blink ? '#ef4444' : '#7f1d1d';
      ctx.beginPath();
      ctx.arc(mx, my - 12, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. 충격파 렌더링
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.globalAlpha = Math.max(0.15, 1 - sw.radius / sw.maxRadius);
      ctx.beginPath();
      ctx.arc(sw.x - cameraX, sw.y - cameraY, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. 로보보 본체 (로봇 형태)
    ctx.save();
    if (this.isDead) ctx.globalAlpha = Math.max(0, this.stateTimer / 180);
    ctx.translate(rx + this.width / 2, ry + this.height / 2);
    const bob = Math.sin(this.animTime * 2) * 2;
    ctx.translate(0, bob);

    const isExtra = (this.mode === 'extra');
    const armorColor = isExtra ? '#312e81' : '#475569';
    const trimColor = isExtra ? '#f43f5e' : '#38bdf8';

    // 다리
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 2;
    ctx.fillRect(-26, 26, 18, 26);
    ctx.strokeRect(-26, 26, 18, 26);
    ctx.fillRect(8, 26, 18, 26);
    ctx.strokeRect(8, 26, 18, 26);

    // 몸통 (메카 흉부)
    ctx.fillStyle = armorColor;
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-34, -18, 68, 48, 8);
    ctx.fill();
    ctx.stroke();

    // 가슴 리액터 코어
    ctx.fillStyle = trimColor;
    ctx.shadowColor = trimColor;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 6, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // 양팔 (드릴 상태면 앞손에 드릴 장착)
    ctx.fillStyle = '#334155';
    ctx.fillRect(-46, -12, 12, 34);
    ctx.fillRect(34, -12, 12, 34);
    if (this.hasDrillHand) {
      ctx.save();
      ctx.translate(this.facing * 42, 24);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 머리 (로봇 헤드 + 바이저 눈 + 입 포구)
    ctx.fillStyle = armorColor;
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-24, -50, 48, 34, 6);
    ctx.fill();
    ctx.stroke();

    // 안테나
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.lineTo(0, -64);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -64, 4, 0, Math.PI * 2);
    ctx.fill();

    // 로봇 눈 (바이저)
    ctx.fillStyle = isExtra ? '#ef4444' : '#38bdf8';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 10;
    ctx.fillRect(-16 + this.facing * 4, -40, 28, 8);
    ctx.shadowBlur = 0;

    // 입 (에너지 구슬 포구)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-10 + this.facing * 4, -26, 20, 6);

    // 몸 주변 회전 에너지 구슬 (3개 or 엑스트라 5개)
    if (this.chargeOrbs > 0) {
      for (let i = 0; i < this.chargeOrbs; i++) {
        const ang = this.animTime * 4 + (i * Math.PI * 2) / this.chargeOrbs;
        const ox = Math.cos(ang) * 62;
        const oy = Math.sin(ang) * 62;
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#0ea5e9';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(ox, oy, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }

    ctx.restore();

    // 5. 엑스트라 모드 추적 눈 레이저 렌더링
    if (this.eyeLaser) {
      const eyeX = rx + this.width / 2 + this.facing * 14;
      const eyeY = ry + 26;
      const lx2 = eyeX + Math.cos(this.eyeLaser.angle) * 750;
      const ly2 = eyeY + Math.sin(this.eyeLaser.angle) * 750;
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(eyeX, eyeY);
      ctx.lineTo(lx2, ly2);
      ctx.stroke();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(eyeX, eyeY);
      ctx.lineTo(lx2, ly2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

window.RoboboBoss = RoboboBoss;
