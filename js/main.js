// Main Game Loop and Scene Controller for Kirby Agent 1

class KirbyAgentGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');

    // 입력 상태
    this.keys = {};

    // 씬 인스턴스
    this.storyScene = new window.StoryScene(this);
    this.townScene = new window.TownScene(this);
    this.stageScene = null;

    // 현재 씬: 초기 'story' (또는 'town')
    this.scene = window.gameState.currentScene || 'story';

    // HUD 엘리먼트 캐싱 (상단 상태바 및 인게임 오버레이)
    this.hpBarFill = document.getElementById('kirby-hp-fill');
    this.kirbyHpText = document.getElementById('kirby-hp-text');
    this.abilityBadge = document.getElementById('current-ability-badge');
    this.waddleCountText = document.getElementById('waddle-count-text');
    this.modeBadge = document.getElementById('mode-badge');
    this.bossHud = document.getElementById('boss-hud');
    this.bossBarFill = document.getElementById('boss-bar-fill');
    this.bossNameText = document.getElementById('boss-name-text');
    this.bossHpText = document.getElementById('boss-hp-text');
    this.speechBubble = document.getElementById('speech-bubble');
    this.speechSpeaker = document.getElementById('speech-speaker');
    this.speechText = document.getElementById('speech-text');

    // 모달 엘리먼트
    this.weaponModal = document.getElementById('weapon-modal');
    this.stageModal = document.getElementById('stage-modal');
    this.resetModal = document.getElementById('reset-modal');
    this.testPortalModal = document.getElementById('test-portal-modal');
    this.colosseumModal = document.getElementById('colosseum-modal');
    this.colosseumSelectedMode = 'normal';
    this.colosseumTournament = null;
    this.testModeBadge = document.getElementById('test-mode-badge');

    // 3D 워터파크 엘리먼트
    this.waterparkCanvas = document.getElementById('waterparkCanvas');
    this.waterparkHud = document.getElementById('waterpark-hud');
    this.waterparkScene = null;

    const wpExitBtn = document.getElementById('wp-exit-btn');
    if (wpExitBtn) {
      wpExitBtn.addEventListener('click', () => {
        this.enterTown();
      });
    }

    this.speechTimeout = null;

    this.bindEvents();
    this.initAbilityModalUI();
    this.initStageModalUI();
    this.initTestPortalModalUI();
    this.updateHUD();

    // 배경음악 시작
    if (this.scene === 'story') {
      window.soundEngine.playBGM('town');
    } else if (this.scene === 'town') {
      window.soundEngine.playBGM('town');
    }

    // 메인 루프 가동
    this.lastTime = 0;
    requestAnimationFrame((t) => this.loop(t));
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      window.soundEngine.init();

      // 스토리 씬에서 스페이스나 엔터 누르면 즉시 스킵
      if (this.scene === 'story' && (e.code === 'Space' || e.code === 'Enter')) {
        this.enterTown();
      }

      // V 키 누르면 휴대용 맥시멈 토마토 즉시 사용!
      if (e.code === 'KeyV') {
        this.useTomato();
      }

      // 보스 깨물어 삼키기 탈출 연타 감지 (요구사항 1.6: 아무 버튼이나 빠르게 15번 쳐서 탈출)
      if (this.stageScene && this.stageScene.kirby && this.stageScene.kirby.isSwallowedByBoss) {
        this.stageScene.handleSwallowKeyMash();
      }

      // ESC 누르면 워터파크에서 마을로 복귀하거나 모달창 닫기
      if (e.code === 'Escape') {
        if (this.scene === 'waterpark3d') {
          this.enterTown();
          return;
        }
        this.closeModals();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this.keys = {};
    });

    // 마우스 클릭 시 오디오 콘텍스트 언락 및 컷씬 스킵
    this.canvas.addEventListener('click', () => {
      window.soundEngine.init();
      if (this.scene === 'story') {
        this.enterTown();
      }
    });

    // 음소거 토글 버튼
    const audioBtn = document.getElementById('audio-toggle-btn');
    if (audioBtn) {
      audioBtn.addEventListener('click', () => {
        window.soundEngine.init();
        const isMuted = window.soundEngine.toggleMute();
        audioBtn.textContent = isMuted ? '🔇' : '🔊';
      });
    }

    // 초기화 버튼 이벤트 (요구사항: 화면에 초기화 버튼 하나 만들고 확인 팝업)
    const resetBtn = document.getElementById('reset-game-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        window.soundEngine.init();
        this.openResetModal();
      });
    }
    const confirmResetBtn = document.getElementById('btn-confirm-reset');
    if (confirmResetBtn) {
      confirmResetBtn.addEventListener('click', () => {
        this.confirmResetGame();
      });
    }
    const cancelResetBtn = document.getElementById('btn-cancel-reset');
    if (cancelResetBtn) {
      cancelResetBtn.addEventListener('click', () => {
        this.closeModals();
      });
    }

    // 테스트 포탈 버튼 이벤트 (요구사항: 테스트 포탈을 하나 만든다)
    const testPortalBtn = document.getElementById('test-portal-btn');
    if (testPortalBtn) {
      testPortalBtn.addEventListener('click', () => {
        window.soundEngine.init();
        this.openTestPortal();
      });
    }

    // 모달 닫기 버튼들
    document.querySelectorAll('.modal-close-btn').forEach(btn => {
      btn.addEventListener('click', () => this.closeModals());
    });

    // 모달 내 마우스 휠 스크롤 편의 지원
    ['ability-cards-grid', 'stage-cards-grid', 'test-portal-cards-grid'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        const modal = el.closest('.modal-content');
        if (modal) {
          modal.addEventListener('wheel', (e) => {
            el.scrollTop += e.deltaY;
          }, { passive: true });
        }
      }
    });
  }

  // ==========================================
  // 모달 UI 초기화
  // ==========================================
  initAbilityModalUI() {
    const grid = document.getElementById('ability-cards-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const current = window.gameState.currentAbility;

    Object.values(window.ABILITIES).forEach(ability => {
      const card = document.createElement('div');
      card.className = `ability-card ${ability.id === current ? 'active' : ''} ${ability.implemented ? '' : 'locked'}`;
      card.innerHTML = `
        <div class="ability-icon">${ability.icon}</div>
        <div class="ability-name" style="color:${ability.color || '#fff'}">${ability.name}</div>
        <div class="ability-desc">${ability.implemented ? ability.desc : '(추후 개방 TBD)'}</div>
        ${ability.specialName ? `<div style="font-size:11px;color:#fde047;margin-top:4px;font-weight:bold;">⚡ 필살기 1: ${ability.specialName}</div><div style="font-size:10px;color:#93c5fd;line-height:1.3;">${ability.specialDesc || ''}</div>` : ''}
        ${ability.special2Name ? `<div style="font-size:11px;color:#f472b6;margin-top:4px;font-weight:bold;">🌟 필살기 2 [C]: ${ability.special2Name}</div><div style="font-size:10px;color:#fbcfe8;line-height:1.3;">${ability.special2Desc || ''}</div>` : ''}
      `;

      if (ability.implemented) {
        card.addEventListener('click', () => {
          window.gameState.setAbility(ability.id);
          window.soundEngine.playWaddleRescue();
          this.showSpeech('무기 장인 웨이들 디', `능력을 [${ability.name}]으로 교체 완료했습니다! 멋진 모험 되세요!`);
          this.closeModals();
          this.updateHUD();
        });
      } else {
        card.addEventListener('click', () => {
          this.showSpeech('무기 장인 웨이들 디', `아직 연구 중인 신비한 능력입니다! 조금만 기다려주세요!`);
        });
      }

      grid.appendChild(card);
    });
  }

  initStageModalUI() {
    const grid = document.getElementById('stage-cards-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const stages = [
      { id: 1, name: '네이쳐 가든', desc: '울창한 숲과 보스 클레이의 영역', unlocked: true },
      { id: 2, name: '첨벙첨벙 해수욕장', desc: '시원한 파도와 해변, 보스 스크래치의 영역', unlocked: window.gameState.isStageUnlocked(2) },
      { id: 3, name: '블리자드 꽁꽁', desc: '하얀 설원과 눈보라, 보스 와일드의 영역', unlocked: window.gameState.isStageUnlocked(3) },
      { id: 4, name: '사막의 길', desc: '뜨거운 모래 언덕과 오아시스, 보스 전갈 파이톤의 영역', unlocked: window.gameState.isStageUnlocked(4) },
      { id: 5, name: '땅속의 시련', desc: '용암이 터지는 깊은 지하 동굴과 보스 엘리멘탈의 영역', unlocked: window.gameState.isStageUnlocked(5) },
      { id: 6, name: '미래도시', desc: 'SF 마천루와 궤도 폭격의 네온 시티, 보스 로보보의 영역', unlocked: window.gameState.isStageUnlocked(6) },
      { id: 7, name: '음식랜드', desc: '달콤한 디저트와 요리들의 천국 (TBD)', unlocked: false },
      { id: 8, name: '전함마이티', desc: '최종 결전의 하늘 요새 (TBD)', unlocked: false }
    ];

    stages.forEach(st => {
      const card = document.createElement('div');
      card.className = `stage-card ${st.unlocked ? '' : 'locked'}`;
      card.innerHTML = `
        <div class="stage-num">STAGE ${st.id}</div>
        <div class="stage-name">${st.name}</div>
        <div style="font-size:12px;color:#aaa">${st.desc}</div>
        ${!st.unlocked ? `<div style="font-size:11px;color:#f87171;margin-top:6px;">🔒 이전 스테이지 클리어 필요</div>` : `<div style="font-size:11px;color:#4ade80;margin-top:6px;">✨ 입장 가능</div>`}
      `;

      if (st.unlocked) {
        card.addEventListener('click', () => {
          this.closeModals();
          // 무조건 첫번째 서브 스테이지부터 시작!
          this.startSubStage(st.id, 1);
        });
      } else {
        card.addEventListener('click', () => {
          if (st.id === 2) {
            this.showSpeech('안내', '첫 번째 네이쳐 가든을 클리어해야 두 번째 첨벙첨벙 해수욕장이 열립니다! (테스트 포탈을 통해서는 바로 이동 가능)');
          } else if (st.id === 3) {
            this.showSpeech('안내', '두 번째 첨벙첨벙 해수욕장을 클리어해야 세 번째 블리자드 꽁꽁이 열립니다! (테스트 포탈을 통해서는 바로 이동 가능)');
          } else if (st.id === 4) {
            this.showSpeech('안내', '세 번째 블리자드 꽁꽁을 클리어해야 네 번째 사막의 길이 열립니다! (테스트 포탈을 통해서는 바로 이동 가능)');
          } else if (st.id === 5) {
            this.showSpeech('안내', '네 번째 사막의 길을 클리어해야 다섯 번째 땅속의 시련이 열립니다! (테스트 포탈을 통해서는 바로 이동 가능)');
          } else if (st.id === 6) {
            this.showSpeech('안내', '다섯 번째 땅속의 시련을 클리어해야 여섯 번째 미래도시가 열립니다! (테스트 포탈을 통해서는 바로 이동 가능)');
          } else {
            this.showSpeech('안내', '해당 메인 스테이지는 아직 잠겨 있습니다 (추후 업데이트 예정).');
          }
        });
      }

      grid.appendChild(card);
    });
  }

  // ==========================================
  // 테스트 포탈 모달 UI (요구사항: 이동 원하는 스테이지를 골라 바로 이동, 보상 반입 불가)
  // ==========================================
  initTestPortalModalUI() {
    const grid = document.getElementById('test-portal-cards-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const testStages = [
      { mainId: 1, subId: 1, isUnder: false, icon: '🌟', name: '1-1 네이쳐 가든', desc: '지상 평원 어드벤처 & 감옥 3명' },
      { mainId: 1, subId: 2, isUnder: false, icon: '🌟', name: '1-2 네이쳐 가든', desc: '협곡 지대 & 감옥 2명' },
      { mainId: 1, subId: 3, isUnder: false, icon: '👹', name: '1-3 보스: 클레이', desc: '대지 점토 골렘 결전 아레나' },
      { mainId: 1, subId: 1, isUnder: true,  icon: '🕳️', name: '1 비밀 지하 동굴', desc: '네이쳐 가든 심연 비밀 동굴' },
      { mainId: 2, subId: 1, isUnder: false, icon: '🌊', name: '2-1 첨벙첨벙 해수욕장', desc: '해변 백사장 & 몹 3종' },
      { mainId: 2, subId: 2, isUnder: false, icon: '🌊', name: '2-2 첨벙첨벙 해수욕장', desc: '산호초 절벽 & 감옥 2명' },
      { mainId: 2, subId: 3, isUnder: false, icon: '🦀', name: '2-3 보스: 스크래치', desc: '해변의 괴수 스크래치 결전 아레나' },
      { mainId: 2, subId: 1, isUnder: true,  icon: '🕳️', name: '2 비밀 해저 동굴', desc: '마린 그로토 비밀 해저 동굴' },
      { mainId: 3, subId: 1, isUnder: false, icon: '❄️', name: '3-1 블리자드 꽁꽁', desc: '하얀 설원 & 몹 4종 (길이 12800)' },
      { mainId: 3, subId: 2, isUnder: false, icon: '🏔️', name: '3-2 블리자드 꽁꽁', desc: '눈보라 협곡 & 감옥 2명 (길이 12800)' },
      { mainId: 3, subId: 3, isUnder: false, icon: '🦣', name: '3-3 보스: 와일드', desc: '설산의 지배자 와일드 결전 아레나' },
      { mainId: 4, subId: 1, isUnder: false, icon: '🏜️', name: '4-1 사막의 길', desc: '황금빛 모래언덕 & 사막 잡몹 3종 & 샌드웜' },
      { mainId: 4, subId: 2, isUnder: false, icon: '🏜️', name: '4-2 사막의 길', desc: '메마른 사막 협곡 & 감옥 2명 & 샌드웜' },
      { mainId: 4, subId: 1, isUnder: false, icon: '🏜️', name: '4-1 사막의 길', desc: '황금빛 모래언덕 & 사막 잡몹 3종 (엑스트라: 샌드웜)' },
      { mainId: 4, subId: 2, isUnder: false, icon: '🏜️', name: '4-2 사막의 길', desc: '메마른 사막 협곡 & 감옥 2명 (엑스트라: 샌드웜)' },
      { mainId: 4, subId: 3, isUnder: false, icon: '🦂', name: '4-3 보스: 전갈 파이톤', desc: '사막의 폭군 전갈 파이톤 결전 아레나' },
      { mainId: 4, subId: 1, isUnder: true,  icon: '🕳️', name: '4 비밀 사막 지하동굴', desc: '메마른 모래 지하 미궁' },
      { mainId: 5, subId: 1, isUnder: false, icon: '🌋', name: '5-1 땅속의 시련', desc: '용암 동굴 & 두더지/샌드웜새끼/다이아몬드' },
      { mainId: 5, subId: 2, isUnder: false, icon: '🌋', name: '5-2 땅속의 시련', desc: '마그마 지하 미궁 & 감옥 2명' },
      { mainId: 5, subId: 3, isUnder: false, icon: '🌿', name: '5-3 보스: 엘리멘탈', desc: '만물의 정령 엘리멘탈 결전 아레나' },
      { mainId: 5, subId: 1, isUnder: true,  icon: '🕳️', name: '5 비밀 용암 지하동굴', desc: '깊은 지하 용암 비밀 동굴' },
      { mainId: 6, subId: 1, isUnder: false, icon: '🏙️', name: '6-1 미래도시', desc: 'SF 마천루 & 드론/소드/닌드로이드 & 궤도 폭격' },
      { mainId: 6, subId: 2, isUnder: false, icon: '🏙️', name: '6-2 미래도시', desc: '네온 시티 협곡 & 감옥 2명 & 궤도 폭격' },
      { mainId: 6, subId: 3, isUnder: false, icon: '🤖', name: '6-3 보스: 로보보', desc: '첨단 전투 로봇 로보보 결전 아레나' }
    ];

    testStages.forEach(st => {
      const card = document.createElement('div');
      card.className = 'stage-card';
      card.style.borderColor = '#06b6d4';
      card.style.background = 'linear-gradient(135deg, #0e3b43 0%, #082229 100%)';
      card.innerHTML = `
        <div style="font-size:24px;margin-bottom:4px;">${st.icon}</div>
        <div class="stage-name" style="color:#67e8f9;">${st.name}</div>
        <div style="font-size:12px;color:#bae6fd;">${st.desc}</div>
        <div style="font-size:11px;color:#facc15;margin-top:6px;font-weight:bold;">⚡ 즉시 이동 (테스트 모드)</div>
      `;

      card.addEventListener('click', () => {
        this.closeModals();
        this.startTestStage(st.mainId, st.subId, st.isUnder);
      });

      grid.appendChild(card);
    });
  }

  openWeaponShop() {
    this.initAbilityModalUI();
    this.weaponModal.style.display = 'flex';
  }

  openStageSelect() {
    this.initStageModalUI();
    const modeTitle = document.getElementById('stage-modal-mode-title');
    if (modeTitle) {
      modeTitle.textContent = (window.gameState.currentMode === 'extra') ? '🔥 엑스트라 모드 - 스테이지 선택' : '🌟 노말 모드 - 스테이지 선택';
    }
    this.stageModal.style.display = 'flex';
  }

  openResetModal() {
    if (this.resetModal) {
      this.resetModal.style.display = 'flex';
    }
  }

  openTestPortal() {
    this.initTestPortalModalUI();
    if (this.testPortalModal) {
      this.testPortalModal.style.display = 'flex';
    }
  }

  confirmResetGame() {
    window.soundEngine.playBombExplode();
    window.gameState.clearSave();
    this.closeModals();
    this.enterTown();
    this.initStageModalUI();
    this.updateHUD();
    this.showSpeech('🔄 데이터 초기화 완료', '모든 스테이지 클리어 상황과 구출 데이터가 깨끗하게 초기화되었습니다!');
  }

  closeModals() {
    if (this.weaponModal) this.weaponModal.style.display = 'none';
    if (this.stageModal) this.stageModal.style.display = 'none';
    if (this.resetModal) this.resetModal.style.display = 'none';
    if (this.testPortalModal) this.testPortalModal.style.display = 'none';
    if (this.colosseumModal) this.colosseumModal.style.display = 'none';
  }

  openColosseum() {
    this.initColosseumModalUI();
    if (this.colosseumModal) {
      this.colosseumModal.style.display = 'flex';
    }
  }

  initColosseumModalUI() {
    const bracketEl = document.getElementById('colosseum-bracket-list');
    const btnNormal = document.getElementById('btn-colosseum-normal');
    const btnExtra = document.getElementById('btn-colosseum-extra');
    const btnStart = document.getElementById('btn-start-colosseum');

    const updateModeButtons = () => {
      if (btnNormal) {
        btnNormal.style.opacity = (this.colosseumSelectedMode === 'normal') ? '1' : '0.55';
        btnNormal.style.transform = (this.colosseumSelectedMode === 'normal') ? 'scale(1.06)' : 'scale(1)';
      }
      if (btnExtra) {
        btnExtra.style.opacity = (this.colosseumSelectedMode === 'extra') ? '1' : '0.55';
        btnExtra.style.transform = (this.colosseumSelectedMode === 'extra') ? 'scale(1.06)' : 'scale(1)';
      }
    };

    if (btnNormal && !btnNormal._bound) {
      btnNormal._bound = true;
      btnNormal.addEventListener('click', () => {
        this.colosseumSelectedMode = 'normal';
        updateModeButtons();
      });
    }
    if (btnExtra && !btnExtra._bound) {
      btnExtra._bound = true;
      btnExtra.addEventListener('click', () => {
        this.colosseumSelectedMode = 'extra';
        updateModeButtons();
      });
    }
    updateModeButtons();

    const clearedIds = window.gameState.getClearedBossStageIds();
    if (bracketEl) {
      bracketEl.innerHTML = '';
      if (clearedIds.length === 0) {
        bracketEl.innerHTML = '<div style="grid-column: 1 / -1; color: #f87171; padding: 16px; text-align: center;">아직 클리어한 스테이지 보스가 없습니다!<br>스테이지를 클리어하고 콜로세움에 도전하세요.</div>';
      } else {
        const icons = { 1: '👹', 2: '🦀', 3: '🦣', 4: '🦂', 5: '🌋' };
        clearedIds.forEach((id, idx) => {
          const card = document.createElement('div');
          card.className = 'stage-card';
          card.style.borderColor = '#facc15';
          card.innerHTML = `
            <div style="font-size:22px;">${icons[id] || '👑'}</div>
            <div class="stage-num">ROUND ${idx + 1}</div>
            <div class="stage-name" style="color:#fde047;">${this.getBossName(id)}</div>
            <div style="font-size:11px;color:#cbd5e1;">${this.getStageName(id)} 보스</div>
          `;
          bracketEl.appendChild(card);
        });
      }
    }

    if (btnStart && !btnStart._bound) {
      btnStart._bound = true;
      btnStart.addEventListener('click', () => {
        const list = window.gameState.getClearedBossStageIds();
        if (list.length === 0) {
          this.showSpeech('콜로세움 안내', '먼저 스테이지 1 이상의 보스를 클리어해야 토너먼트에 참가할 수 있습니다!');
          return;
        }
        this.closeModals();
        this.startColosseumTournament(this.colosseumSelectedMode, list);
      });
    }
  }

  startColosseumTournament(mode, bossList) {
    this.colosseumTournament = {
      mode,
      list: bossList,
      index: 0
    };
    window.gameState.kirbyHp = window.gameState.kirbyMaxHp;
    this.launchColosseumRound();
  }

  launchColosseumRound() {
    if (!this.colosseumTournament) return;
    const t = this.colosseumTournament;
    const stageId = t.list[t.index];
    this.scene = 'stage';
    window.gameState.currentScene = 'stage';
    window.gameState.currentMainStage = stageId;
    window.gameState.currentSubStage = 3;

    this.stageScene = new window.StageScene(this, stageId, 3, false, {
      isColosseum: true,
      colosseumMode: t.mode,
      colosseumRound: t.index + 1,
      colosseumTotalRounds: t.list.length
    });
    window.soundEngine.playBGM('boss');
    this.updateHUD();
    const modeLabel = (t.mode === 'extra') ? '엑스트라' : '일반';
    this.showSpeech(`🏟️ 콜로세움 ROUND ${t.index + 1}/${t.list.length}`, `[${modeLabel} 보스] ${this.getBossName(stageId)}과의 대결이 시작됩니다!`);
  }

  onColosseumBossDefeated() {
    if (!this.colosseumTournament) {
      this.enterTown();
      return;
    }
    const t = this.colosseumTournament;
    t.index++;
    if (t.index < t.list.length) {
      // 다음 라운드로! (체력 +10 회복)
      window.gameState.kirbyHp = Math.min(window.gameState.kirbyMaxHp, window.gameState.kirbyHp + 10);
      this.updateHUD();
      window.soundEngine.playWaddleRescue();
      this.showSpeech('🏆 라운드 승리!', `체력을 10 회복하고 다음 도전자 [${this.getBossName(t.list[t.index])}]와 맞붙습니다!`);
      setTimeout(() => {
        if (this.colosseumTournament) this.launchColosseumRound();
      }, 1600);
    } else {
      // 토너먼트 최종 우승!
      window.soundEngine.playWaddleRescue();
      this.colosseumTournament = null;
      this.showSpeech('👑 콜로세움 최종 우승!', '모든 보스를 물리치고 콜로세움 챔피언이 되었습니다!');
      setTimeout(() => {
        this.enterTown();
      }, 2200);
    }
  }

  showSpeech(speaker, text) {
    if (this.speechTimeout) clearTimeout(this.speechTimeout);
    this.speechSpeaker.textContent = speaker;
    this.speechText.textContent = text;
    this.speechBubble.style.display = 'block';

    this.speechTimeout = setTimeout(() => {
      this.speechBubble.style.display = 'none';
    }, 4500);
  }

  // ==========================================
  // 씬 전환 관리
  // ==========================================
  enterTown() {
    this.colosseumTournament = null;
    // 테스트 모드에서 마을로 돌아올 때는 모든 획득물을 반입 불가로 롤백!
    if (window.gameState.isTestRun) {
      window.gameState.rollbackTestRun();
      this.showSpeech('마을 귀환', '테스트 포탈 탐험이 종료되어 획득물이 마을로 반입되지 않고 초기화되었습니다.');
    }
    if (this.testModeBadge) {
      this.testModeBadge.style.display = 'none';
    }

    // ── 스크래치 잔류 이펙트 완전 초기화 ──
    // 먹물 시야 차단 캔버스 지우기 (스크래치의 먹물 공격이 마을에서도 보이는 버그 수정)
    const inkCanvas = document.getElementById('inkCanvas');
    if (inkCanvas) {
      const inkCtx = inkCanvas.getContext('2d');
      inkCtx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
    }

    // 비눗방울 속박 HUD 강제 숨김 (비눗방울에 갇힌 채 마을 복귀 시 HUD 잔류 버그 수정)
    const bubbleHud = document.getElementById('bubble-escape-hud');
    if (bubbleHud) {
      bubbleHud.style.display = 'none';
    }

    // stageScene 내부 상태도 함께 초기화
    if (this.stageScene) {
      // 먹물 타이머 리셋
      this.stageScene.inkBlindTimer = 0;
      if (this.stageScene.inkCtx) {
        this.stageScene.inkCtx.clearRect(0, 0, 1000, 625);
      }
      // 커비 비눗방울 속박 상태 해제
      if (this.stageScene.kirby) {
        this.stageScene.kirby.isTrappedInBubble = false;
        this.stageScene.kirby.bubbleEscapeCount = 15;
        this.stageScene.kirby.bubbleDamageTimer = 0;
      }
      this.stageScene = null;
    }

    this.scene = 'town';
    window.gameState.currentScene = 'town';

    // 3D 워터파크 캔버스 숨기고 메인 2D 캔버스 활성화
    if (this.waterparkCanvas) this.waterparkCanvas.style.display = 'none';
    if (this.waterparkHud) this.waterparkHud.style.display = 'none';
    const splashCanvas = document.getElementById('waterSplashCanvas');
    if (splashCanvas) splashCanvas.style.display = 'none';
    this.canvas.style.display = 'block';

    // 마을에 돌아왔을 때는 언제나 에너지가 꽉 찬 상태(35/35)로 완전 회복!
    window.gameState.kirbyHp = window.gameState.kirbyMaxHp;
    this.townScene.initVillagers();
    window.soundEngine.playBGM('town');
    this.bossHud.style.display = 'none';
    this.updateHUD();
  }

  // ==========================================
  // 3D 워터파크 시뮬레이터 씬 진입
  // ==========================================
  enterWaterPark() {
    this.closeModals();
    this.scene = 'waterpark3d';
    window.gameState.currentScene = 'waterpark3d';

    // 2D 캔버스 숨기고 3D WebGL 캔버스 노출
    this.canvas.style.display = 'none';
    if (this.waterparkCanvas) this.waterparkCanvas.style.display = 'block';
    if (this.waterparkHud) this.waterparkHud.style.display = 'block';
    const splashCanvas = document.getElementById('waterSplashCanvas');
    if (splashCanvas) splashCanvas.style.display = 'block';

    if (!this.waterparkScene && window.Waterpark3DScene) {
      this.waterparkScene = new window.Waterpark3DScene(this, this.waterparkCanvas);
    } else if (this.waterparkScene) {
      this.waterparkScene.resetPlayer();
    }

    window.soundEngine.playBGM('stage');
    this.bossHud.style.display = 'none';
    this.updateHUD();
    this.showSpeech('🌊 3D 워터파크 입장!', '워터파크 시뮬레이터에 오신 것을 환영합니다! (ESC: 마을 복귀)');
  }

  getStageName(mainStageId) {
    if (mainStageId === 6) return '미래도시';
    if (mainStageId === 5) return '땅속의 시련';
    if (mainStageId === 4) return '사막의 길';
    if (mainStageId === 3) return '블리자드 꽁꽁';
    if (mainStageId === 2) return '첨벙첨벙 해수욕장';
    return '네이쳐 가든';
  }

  getBossName(mainStageId) {
    if (mainStageId === 6) return '로보보';
    if (mainStageId === 5) return '엘리멘탈';
    if (mainStageId === 4) return '전갈 파이톤';
    if (mainStageId === 3) return '와일드';
    if (mainStageId === 2) return '스크래치';
    return '클레이';
  }

  useTomato() {
    if ((window.gameState.tomatoCount || 0) > 0) {
      if (window.gameState.kirbyHp >= window.gameState.kirbyMaxHp) {
        this.showSpeech('커비', '이미 체력이 가득 차 있습니다! (35/35)');
        return;
      }
      window.gameState.tomatoCount--;
      window.gameState.kirbyHp = window.gameState.kirbyMaxHp;
      window.soundEngine.playWaddleRescue();
      if (this.stageScene) {
        this.stageScene.spawnHealEffect();
      }
      this.updateHUD();
      window.gameState.save();
      this.showSpeech('🍅 맥시멈 토마토 사용!', `맛있는 토마토를 먹고 체력이 100% 가득 찼습니다! (남은 토마토: ${window.gameState.tomatoCount}개)`);
    } else {
      this.showSpeech('알림', '보유한 🍅 토마토가 없습니다! 마을 레스토랑에서 구매하세요.');
    }
  }

  startSubStage(mainStageId, subStageId) {
    this.scene = 'stage';
    window.gameState.currentScene = 'stage';
    window.gameState.currentMainStage = mainStageId;
    window.gameState.currentSubStage = subStageId;

    this.stageScene = new window.StageScene(this, mainStageId, subStageId, false);

    window.soundEngine.playBGM('stage');
    this.bossHud.style.display = 'none';

    this.updateHUD();
    const stageName = this.getStageName(mainStageId);
    this.showSpeech('모험 시작!', `${stageName} ${mainStageId}-${subStageId} 서브 스테이지에 진입했습니다!`);
  }

  startUnderground(mainStageId, subStageId) {
    this.scene = 'underground';
    window.gameState.currentScene = 'underground';
    this.stageScene = new window.StageScene(this, mainStageId, subStageId, true);
    window.soundEngine.playBGM('underground');
    this.bossHud.style.display = 'none';
    this.updateHUD();
    const stageName = this.getStageName(mainStageId);
    this.showSpeech('비밀 지하 진입!', `${stageName}의 신비로운 비밀 지하에 도달했습니다!`);
  }

  startTestStage(mainStageId, subStageId, isUnderground) {
    window.gameState.startTestRun();
    if (this.testModeBadge) {
      this.testModeBadge.style.display = 'block';
    }

    if (isUnderground) {
      this.startUnderground(mainStageId, subStageId);
    } else {
      this.startSubStage(mainStageId, subStageId);
    }
    this.showSpeech('🧪 테스트 포탈 진입', '테스트 모드로 이동했습니다. 이곳에서 획득된 모든 것은 마을로 반입되지 않습니다!');
  }

  returnToOverground() {
    this.scene = 'stage';
    window.gameState.currentScene = 'stage';
    const mainId = window.gameState.currentMainStage;
    const subId = window.gameState.currentSubStage;

    this.stageScene = new window.StageScene(this, mainId, subId, false);
    const saved = window.gameState.savedOvergroundPos;
    if (saved) {
      this.stageScene.kirby.x = saved.x;
      this.stageScene.kirby.y = saved.y;
    }

    if (subId === 3 && saved && saved.x >= 5100) {
      window.soundEngine.playBGM('boss');
      this.bossHud.style.display = 'flex';
    } else {
      window.soundEngine.playBGM('stage');
      this.bossHud.style.display = 'none';
    }

    this.updateHUD();
  }

  returnToTown() {
    window.soundEngine.playWaddleRescue();
    const stageName = this.getStageName(window.gameState.currentMainStage);
    this.showSpeech('스테이지 클리어!', `${stageName}의 모든 시련을 통과하고 마을로 금의환향했습니다!`);
    this.enterTown();
  }

  victory() {
    window.soundEngine.playWaddleRescue();
    const bossName = this.getBossName(window.gameState.currentMainStage);
    this.showSpeech(`보스 ${bossName} 격파!`, `보스 [${bossName}]를 물리쳤습니다! 황금 별 문으로 다가가 다음으로 전진하세요!`);
  }

  gameOver(reason) {
    window.soundEngine.playBossRoar();
    this.showSpeech('에너지 소진', reason || '커비의 에너지가 다했습니다! 마을로 돌아가 에너지를 가득 채웁니다!');
    window.gameState.kirbyHp = window.gameState.kirbyMaxHp; // 35 완충!
    setTimeout(() => {
      this.enterTown();
    }, 1800);
  }

  // ==========================================
  // HUD 업데이트
  // ==========================================
  updateHUD() {
    // 1. HP 바
    const hpPercent = Math.max(0, Math.min(100, (window.gameState.kirbyHp / window.gameState.kirbyMaxHp) * 100));
    this.hpBarFill.style.width = `${hpPercent}%`;
    if (this.kirbyHpText) {
      this.kirbyHpText.textContent = `${Math.ceil(window.gameState.kirbyHp)} / ${window.gameState.kirbyMaxHp}`;
    }

    // 1-2. 토마토 카운터
    const tomatoCountEl = document.getElementById('tomato-count-text');
    if (tomatoCountEl) {
      tomatoCountEl.textContent = `${window.gameState.tomatoCount || 0} / 5`;
    }

    // 2. 능력 뱃지
    const current = window.ABILITIES[window.gameState.currentAbility];
    if (current) {
      let badgeHtml = `${current.icon} ${current.name} `;
      if (window.gameState.specialCooldown > 0) {
        const sec = (window.gameState.specialCooldown / 60).toFixed(1);
        badgeHtml += `<span style="font-size:11px;color:#94a3b8;margin-left:4px;">(⚡1:${sec}s)</span>`;
      } else {
        badgeHtml += `<span style="font-size:11px;color:#4ade80;margin-left:4px;">(⚡1:READY)</span>`;
      }

      if (current.special2Name) {
        const activeCraft = (this.stageScene && this.stageScene.kirby && this.stageScene.kirby.paperCraft) ? this.stageScene.kirby.paperCraft : null;
        if (activeCraft) {
          badgeHtml += `<span style="font-size:11px;color:#fde047;margin-left:4px;">(🌟2:탑승 ${Math.max(0, Math.ceil(activeCraft.hp))}/10)</span>`;
        } else if (window.gameState.special2Cooldown > 0) {
          const sec2 = (window.gameState.special2Cooldown / 60).toFixed(1);
          badgeHtml += `<span style="font-size:11px;color:#fbcfe8;margin-left:4px;">(🌟2:${sec2}s)</span>`;
        } else {
          badgeHtml += `<span style="font-size:11px;color:#f472b6;margin-left:4px;">(🌟2:C)</span>`;
        }
      }

      this.abilityBadge.innerHTML = badgeHtml;
      this.abilityBadge.style.borderColor = current.color || '#ffe600';
    }

    // 3. 웨이들 디 카운터
    this.waddleCountText.textContent = `${window.gameState.waddleDeeCount} / 200`;

    // 4. 모드 뱃지
    const mode = window.gameState.currentMode;
    this.modeBadge.className = `mode-badge mode-${mode}`;
    this.modeBadge.textContent = (mode === 'extra') ? 'EXTRA' : (mode === 'beast' ? 'BEAST' : 'NORMAL');

    // 5. 보스 체력바
    if (this.stageScene && this.stageScene.boss && !this.stageScene.boss.isDead) {
      const boss = this.stageScene.boss;
      const bPercent = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
      this.bossBarFill.style.width = `${bPercent}%`;
      if (this.bossHpText) {
        this.bossHpText.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
      }
    }
  }

  // ==========================================
  // 메인 게임 루프
  // ==========================================
  loop(timestamp) {
    // 씬 업데이트 및 렌더링
    if (this.scene === 'story') {
      this.storyScene.update();
      this.storyScene.draw(this.ctx);
    } else if (this.scene === 'town') {
      this.townScene.update(this.keys);
      this.townScene.draw(this.ctx);
    } else if (this.scene === 'stage' || this.scene === 'underground') {
      if (this.stageScene) {
        this.stageScene.update(this.keys);
        this.stageScene.draw(this.ctx);
      }
    } else if (this.scene === 'waterpark3d') {
      if (this.waterparkScene) {
        this.waterparkScene.update(this.keys);
        this.waterparkScene.draw();
      }
    }

    this.updateHUD();

    requestAnimationFrame((t) => this.loop(t));
  }
}

// 게임 시작
window.addEventListener('DOMContentLoaded', () => {
  window.gameApp = new KirbyAgentGame();
});
