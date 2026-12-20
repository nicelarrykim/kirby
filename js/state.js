// Global Game State Management for Kirby Agent 1
const STORAGE_KEY = 'kirby_agent_1_save_v1';

class GameState {
  constructor() {
    this.resetToDefault();
    this.load();
  }

  resetToDefault() {
    this.waddleDeeCount = 0; // 총 구출 수 (최대 200명)
    this.currentAbility = 'sword'; // 초기 능력은 스워드
    this.currentMode = 'normal'; // 'normal', 'extra', 'beast'
    this.currentMainStage = 1; // 1: 네이쳐 가든
    this.kirbyHp = 35; // 커비 기본 에너지 35
    this.kirbyMaxHp = 35;
    this.tomatoCount = 0; // 휴대용 맥시멈 토마토 (식당에서 구매, V키로 즉시 회복)
    this.specialCooldown = 0; // 필살기 1 쿨타임
    this.special2Cooldown = 0; // 필살기 2 쿨타임

    // 서브 스테이지별 구출한 웨이들 디 ID 기록 (중복 방지)
    // 예: '1-1_underground': true, '1-1_goal': true
    this.rescuedRecord = {};

    // 클리어한 메인 스테이지 기록 (1: 네이쳐 가든 -> 2: 첨벙첨벙 해수욕장 -> 3: 블리자드 꽁꽁 -> 4: 사막의 길 -> 5: 땅속의 시련)
    this.clearedMainStages = { 1: false, 2: false, 3: false, 4: false, 5: false };

    // 테스트 포탈 모드 플래그 및 백업 데이터
    this.isTestRun = false;
    this.testRunBackup = null;

    // 씬 상태: 'story', 'town', 'stage', 'underground', 'boss', 'gameover', 'victory'
    this.currentScene = 'story'; 

    // 이전 지상 위치 (지하에서 구출 후 폭탄 있던 지상 위치로 복귀할 때 사용)
    this.savedOvergroundPos = { x: 300, y: 350 };
  }

  // 스테이지 해금 여부 확인 (1 -> 2 -> 3 -> 4 -> 5)
  isStageUnlocked(stageId) {
    if (stageId === 1) return true;
    if (stageId === 2) return Boolean(this.clearedMainStages && this.clearedMainStages[1]);
    if (stageId === 3) return Boolean(this.clearedMainStages && this.clearedMainStages[2]);
    if (stageId === 4) return Boolean(this.clearedMainStages && this.clearedMainStages[3]);
    if (stageId === 5) return Boolean(this.clearedMainStages && this.clearedMainStages[4]);
    if (stageId === 6) return Boolean(this.clearedMainStages && this.clearedMainStages[5]);
    return false;
  }

  getClearedBossStageIds() {
    const list = [];
    for (let id = 1; id <= 6; id++) {
      if (this.clearedMainStages && this.clearedMainStages[id]) {
        list.push(id);
      }
    }
    return list;
  }

  markStageCleared(stageId) {
    if (this.isTestRun) return; // 테스트 포탈 중에는 영구 클리어 반영 안 됨!
    if (!this.clearedMainStages) this.clearedMainStages = {};
    this.clearedMainStages[stageId] = true;
    this.save();
  }

  // 테스트 포탈 진입 시 현재 상태 백업
  startTestRun() {
    this.isTestRun = true;
    this.testRunBackup = {
      waddleDeeCount: this.waddleDeeCount,
      rescuedRecord: JSON.parse(JSON.stringify(this.rescuedRecord)),
      clearedMainStages: JSON.parse(JSON.stringify(this.clearedMainStages || {})),
      kirbyHp: this.kirbyHp,
      tomatoCount: this.tomatoCount || 0
    };
  }

  // 테스트 포탈 종료 후 마을 복귀 시 상태 롤백 (테스트 포탈에서 획득된 모든 것은 반입 불가!)
  rollbackTestRun() {
    if (!this.isTestRun) return;
    if (this.testRunBackup) {
      this.waddleDeeCount = this.testRunBackup.waddleDeeCount;
      this.rescuedRecord = this.testRunBackup.rescuedRecord;
      this.clearedMainStages = this.testRunBackup.clearedMainStages;
      this.kirbyHp = this.kirbyMaxHp;
      this.tomatoCount = this.testRunBackup.tomatoCount || 0;
    }
    this.isTestRun = false;
    this.testRunBackup = null;
  }

  // 시설 해금 기준
  getFacilities() {
    return [
      { id: 'weapon_shop', name: '무기상점', req: 5, desc: '무기를 무료로 자유롭게 교체할 수 있습니다!' },
      { id: 'swimming_pool', name: '3D 워터파크', req: 0, desc: '1인칭 커비 뷰로 즐기는 신나는 3D 워터파크 시뮬레이터' },
      { id: 'restaurant', name: '레스토랑', req: 40, desc: '맛있는 음식으로 체력을 가득 채워요' },
      { id: 'colosseum', name: '콜로세움', req: 50, desc: '강적들과 진검승부를 펼치는 투기장' },
      { id: 'gyeongbokgung', name: '경복궁', req: 65, desc: '아름다운 기와와 단청의 전통 궁궐' },
      { id: 'minigame', name: '미니게임', req: 80, desc: '웨이들 디들과 함께 즐기는 신나는 놀이' },
      { id: 'warrior_road', name: '전사의 길', req: 100, desc: '진정한 용사들만이 도전할 수 있는 시련의 길' },
      { id: 'golden_statue', name: '커비황금동상', req: 200, desc: '200명 전원 구출을 기념하는 영광의 황금동상' }
    ];
  }

  isFacilityUnlocked(facilityId) {
    const f = this.getFacilities().find(item => item.id === facilityId);
    return f ? this.waddleDeeCount >= f.req : false;
  }

  addWaddleDee(id, amount = 1) {
    if (this.isTestRun) {
      // 테스트 포탈에서는 화면상 구출 연출만 표시하고 세이브에 영구 저장하지 않음
      return true;
    }
    if (!this.rescuedRecord[id]) {
      this.rescuedRecord[id] = true;
      this.waddleDeeCount = Math.min(200, this.waddleDeeCount + amount);
      this.save();
      return true;
    }
    return false;
  }

  setAbility(abilityId) {
    this.currentAbility = abilityId;
    this.specialCooldown = 0;
    this.special2Cooldown = 0;
    if (!this.isTestRun) this.save();
  }

  save() {
    if (this.isTestRun) return; // 테스트 모드 중에는 로컬스토리지 영구 저장 금지!
    try {
      const data = {
        waddleDeeCount: this.waddleDeeCount,
        currentAbility: this.currentAbility,
        currentMode: this.currentMode,
        rescuedRecord: this.rescuedRecord,
        clearedMainStages: this.clearedMainStages,
        tomatoCount: this.tomatoCount || 0
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('LocalStorage save failed', e);
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (typeof data.waddleDeeCount === 'number') this.waddleDeeCount = data.waddleDeeCount;
        if (data.currentAbility) this.currentAbility = data.currentAbility;
        if (data.currentMode) this.currentMode = data.currentMode;
        if (data.rescuedRecord) this.rescuedRecord = data.rescuedRecord;
        if (data.clearedMainStages) this.clearedMainStages = data.clearedMainStages;
        if (typeof data.tomatoCount === 'number') this.tomatoCount = data.tomatoCount;
      }
    } catch (e) {
      console.warn('LocalStorage load failed', e);
    }
  }

  clearSave() {
    localStorage.removeItem(STORAGE_KEY);
    this.resetToDefault();
  }
}

window.gameState = new GameState();
