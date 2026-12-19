// Story Cutscene Engine for Kirby Agent 1

class StoryScene {
  constructor(game) {
    this.game = game;
    this.timer = 0;
    this.step = 0;
    this.shipY = -200;
    this.shipX = 500;
    this.skyDarkness = 0;
    this.beamAlpha = 0;
    this.waddlesCaptured = false;

    this.steps = [
      {
        duration: 180,
        text: '어느 화창한 오후, 커비는 푸른 언덕에서 기분 좋게 낮잠을 자고 있었습니다... Zzz'
      },
      {
        duration: 220,
        text: '쿠구구궁...! 갑자기 하늘이 어두워지며 거대한 하늘 전함이 모습을 드러냈습니다!'
      },
      {
        duration: 240,
        text: '전함에서 정체불명의 포획 광선이 쏟아져 나와, 평화롭던 웨이들 디들을 몽땅 납치해 갑니다!!'
      },
      {
        duration: 240,
        text: '깜짝 놀라 잠에서 깬 커비! 소중한 웨이들 디들을 구출하기 위해 머나먼 모험을 떠납니다!'
      }
    ];
  }

  update() {
    this.timer++;
    const current = this.steps[this.step];

    // 스텝별 애니메이션
    if (this.step === 1) {
      // 거대 전함 강림 및 하늘 어두워짐
      this.skyDarkness = Math.min(0.65, this.skyDarkness + 0.008);
      if (this.shipY < 120) this.shipY += 2.5;
    } else if (this.step === 2) {
      // 포획 광선 발사
      if (this.beamAlpha < 0.8) this.beamAlpha += 0.03;
      this.waddlesCaptured = true;
    } else if (this.step === 3) {
      // 전함 떠나감 & 커비 각성
      this.beamAlpha = Math.max(0, this.beamAlpha - 0.05);
      this.shipX += 5;
    }

    if (this.timer >= current.duration) {
      this.timer = 0;
      this.step++;
      if (this.step >= this.steps.length) {
        this.finishStory();
      }
    }
  }

  finishStory() {
    this.game.enterTown();
  }

  draw(ctx) {
    const width = 1000;
    const height = 625;

    // 1. 하늘 배경
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#60a5fa');
    sky.addColorStop(1, '#93c5fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // 구름
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(200, 150, 45, 0, Math.PI * 2);
    ctx.arc(260, 140, 60, 0, Math.PI * 2);
    ctx.arc(320, 150, 45, 0, Math.PI * 2);
    ctx.fill();

    // 2. 어두워지는 하늘 연출
    if (this.skyDarkness > 0) {
      ctx.fillStyle = `rgba(15, 23, 42, ${this.skyDarkness})`;
      ctx.fillRect(0, 0, width, height);
    }

    // 3. 언덕 지형
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(500, 900, 520, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(500, 930, 520, 0, Math.PI * 2);
    ctx.fill();

    // 4. 거대한 배 (스텝 1 이후 출현)
    if (this.step >= 1) {
      this.drawBattleship(ctx, this.shipX, this.shipY);
    }

    // 5. 포획 광선
    if (this.beamAlpha > 0) {
      const grad = ctx.createLinearGradient(0, this.shipY + 100, 0, 500);
      grad.addColorStop(0, `rgba(239, 68, 68, ${this.beamAlpha})`);
      grad.addColorStop(1, `rgba(251, 191, 36, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(this.shipX - 40, this.shipY + 80);
      ctx.lineTo(this.shipX + 40, this.shipY + 80);
      ctx.lineTo(this.shipX + 220, 500);
      ctx.lineTo(this.shipX - 220, 500);
      ctx.closePath();
      ctx.fill();
    }

    // 6. 캐릭터들
    if (!this.waddlesCaptured) {
      // 평화롭게 놀고 있는 웨이들 디들
      this.drawWaddle(ctx, 360, 420, false);
      this.drawWaddle(ctx, 640, 430, false);
      this.drawWaddle(ctx, 720, 415, false);
    } else if (this.step === 2) {
      // 광선에 빨려 올라가는 웨이들 디들
      const lift = (this.timer / this.steps[2].duration) * 160;
      this.drawWaddle(ctx, 420, 420 - lift, true);
      this.drawWaddle(ctx, 500, 410 - lift * 1.2, true);
      this.drawWaddle(ctx, 580, 430 - lift * 0.9, true);
    }

    // 커비 (낮잠 자다가 깸)
    if (this.step < 3) {
      this.drawSleepingKirby(ctx, 480, 440);
    } else {
      this.drawAwakenedKirby(ctx, 480, 430);
    }

    // 7. 상단 자막 대화창 (화면 상단으로 이동)
    const current = this.steps[this.step];
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(100, 30, 800, 100, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe600';
    ctx.font = 'bold 16px "Jua", sans-serif';
    ctx.fillText('📖 프롤로그 스토리', 130, 58);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px "Jua", sans-serif';
    this.drawWrappedText(ctx, current.text, 130, 86, 740, 24);

    // 스킵 안내
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px "Jua", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('[스페이스바 또는 클릭 시 스킵]', 870, 118);
    ctx.textAlign = 'left';
  }

  drawBattleship(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);

    // 거대한 강철 전함 본체
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 15;

    ctx.beginPath();
    ctx.moveTo(-180, 0);
    ctx.lineTo(180, 0);
    ctx.lineTo(130, 70);
    ctx.lineTo(-130, 70);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 함교 및 굴뚝
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-60, -45, 120, 45);

    // 붉은 발광 창문들
    ctx.fillStyle = '#ef4444';
    for (let wx = -40; wx <= 40; wx += 20) {
      ctx.fillRect(wx, -25, 10, 12);
    }

    ctx.restore();
  }

  drawSleepingKirby(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);

    // 누워있는 핑크 커비
    ctx.fillStyle = '#ff69b4';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // 감은 눈 (평화로운 ⌒ ⌒)
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-5, -2, 4, Math.PI, 0);
    ctx.arc(5, -2, 4, Math.PI, 0);
    ctx.stroke();

    // 발
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(14, 6, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 말풍선 Z z z
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px "Nunito", sans-serif';
    const bob = Math.sin(Date.now() * 0.005) * 4;
    ctx.fillText('Z z z...', 18, -14 + bob);

    ctx.restore();
  }

  drawAwakenedKirby(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);

    // 각성한 커비 몸체
    ctx.fillStyle = '#ff69b4';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    // 결의에 찬 눈빛 (> < 또는 또렷한 눈)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-6, -4, 3, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(6, -4, 3, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 불끈 쥔 주먹
    ctx.fillStyle = '#ff69b4';
    ctx.beginPath();
    ctx.arc(-22, 2, 7, 0, Math.PI * 2);
    ctx.arc(22, 2, 7, 0, Math.PI * 2);
    ctx.fill();

    // 붉은 발
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(-12, 18, 9, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(12, 18, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 스워드 모자 착용!
    window.drawKirbyHat(ctx, 'sword', 0, 0, 1);

    ctx.restore();
  }

  drawWaddle(ctx, x, y, isScared) {
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.ellipse(0, 2, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000';
    if (isScared) {
      // 놀란 눈 (O O)
      ctx.beginPath();
      ctx.arc(-4, 0, 3, 0, Math.PI * 2);
      ctx.arc(4, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(-3, 0, 2, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(3, 0, 2, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      const testWidth = metrics.width;
      if (testWidth > maxWidth && n > 0) {
        ctx.fillText(line, x, y);
        line = words[n] + ' ';
        y += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, x, y);
  }
}

window.StoryScene = StoryScene;
