// WebAudio 효과음 (2026-12-14 ChatGPT GPT-6.3 Astra 설계, Claude 통합). 파일 없이 합성, 주 음량과 컴프레서, 40ms 중복 방지, 동시 16개 제한
// iOS 는 사용자가 누른 순간에 sfx.unlock() 이 불려야 소리가 난다. 기존 메서드 이름(target, hit, tick, rep, start, end, fail, deke, combo, heal, go, beam)은 그대로
const LIMIT = 16; // 예약된 음까지 포함한 소스 수
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const index = (n, max) => clamp(Math.trunc(Number(n)) || 1, 1, max) - 1;
const SCALE = [196,220,247,262,294,330,370,392,440,494,
               523,587,659,740,784,880,988,1047,1175,1319];

// 주파수 Hz, 길이 초, 진폭, 지연 초, 끝 주파수 Hz, 파형/Q, 어택 초
const tone = (f,d,v,t=0,to=f,w='sine',a=.004) => [f,d,v,t,to,w,a];
const air = (f,d,v,t=0,to=f,q=.8,a=.004) => [f,d,v,t,to,q,a];
const wood = (f,v) => [
  tone(f,.062,v,0,f*.70,'triangle',.002),
  air(2050,.033,v*.85,0,1000,1,.0015)
];
const horn = () => [
  tone(294,.27,.085,0,294,'triangle',.026),
  tone(441,.25,.056,.007,440,'triangle',.026),
  air(720,.19,.052,0,520,1,.022)
];
const crowd = () => [
  air(610,.72,.115,.045,960,.75,.16),
  air(1550,.63,.065,.095,1080,1,.14)
];
const run = (notes,step=.085,v=.105) => notes.map((f,i) =>
  tone(f,i===notes.length-1 ? .36 : .19,v,i*step)
);

export class Sfx {
  constructor() {
    this.ctx = null;
    this._enabled = true;
    this._volume = .65;
    this._last = new Map();
    this._voices = new Set();
  }
  get enabled() { return this._enabled; }
  set enabled(on) {
    this._enabled = !!on;
    this._sync();
  }
  get volume() { return this._volume; }
  set volume(v) {
    if (!Number.isFinite(v)) return;
    this._volume = clamp(v,0,1);
    this._sync();
  }
  _sync() {
    const c = this.ctx;
    if (!c || c.state === 'closed') return;
    const v = this.enabled ? this.volume : 0;
    const p = this._master.gain;
    p.cancelScheduledValues(c.currentTime);
    p.setTargetAtTime(v,c.currentTime,.004);
    if (!v) this._clear();
  }
  async unlock() {
    if (typeof window === 'undefined') return false;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      if (!this.ctx || this.ctx.state === 'closed') this._init(new AC());
      const c = this.ctx;
      // 사용자 제스처가 유효한 동안 resume과 무음 소스 시작을 함께 요청
      if (c.state === 'running' && this._unlocked === c) return true;
      const ready = c.state === 'running' ? null : c.resume();
      const silent = c.createBufferSource();
      silent.buffer = c.createBuffer(1,1,c.sampleRate);
      silent.connect(c.destination);
      silent.onended = () => silent.disconnect();
      silent.start();
      await ready;
      if (c.state === 'running') this._unlocked = c;
      return c.state === 'running';
    } catch { return false; }
  }
  _init(c) {
    this._clear();
    this.ctx = c;
    const comp = this._bus = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 4;
    comp.ratio.value = 20;
    comp.attack.value = .002;
    comp.release.value = .12;
    // 컴프레서의 어택 구간에 생기는 피크도 제한
    const peak = c.createWaveShaper();
    peak.curve = Float32Array.from({length:2049},(_,i) =>
      .85*Math.tanh((i/1024-1)/.85));
    const master = this._master = c.createGain();
    master.gain.value = this.enabled ? this.volume : 0;
    comp.connect(peak);
    peak.connect(master);
    master.connect(c.destination);
    const buf = this._noise = c.createBuffer(1,c.sampleRate,c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
    c.onstatechange = () => {
      if (this.ctx === c && c.state !== 'running') this._clear();
    };
  }
  _drop(x) {
    if (!this._voices.delete(x)) return;
    x.src.onended = null;
    x.src.disconnect();
    if (x.filter) x.filter.disconnect();
    x.env.disconnect();
  }
  _stop(x) {
    try { x.src.stop(); } catch {}
    this._drop(x);
  }
  _clear() {
    for (const x of this._voices) this._stop(x);
    this._last.clear();
  }
  // 우선순위 0 반복음, 1 동작, 2 신호, 3 보상. 공간이 없으면 낮은 순부터 정리
  _play(name,parts,priority=1,ms=40) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || !this.enabled || !this.volume) return;
    const now = c.currentTime;
    if ((now-(this._last.get(name) ?? -1))*1000 < ms-.001) return;
    const need = this._voices.size+parts.length-LIMIT;
    if (need>0) {
      const old = [...this._voices].filter(x => x.priority<priority)
        .sort((a,b) => a.priority-b.priority || a.end-b.end);
      if (old.length<need) return;
      for (let i=0;i<need;i++) this._stop(old[i]);
    }
    this._last.set(name,now);
    for (const part of parts) this._voice(part,now+.004,priority);
  }
  _voice([f,d,v,delay,to,w,a],base,priority) {
    const c = this.ctx, t = base+delay, end = t+d;
    const env = c.createGain();
    let src, filter, freq;
    if (typeof w === 'number') {
      src = c.createBufferSource();
      src.buffer = this._noise;
      filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = w;
      freq = filter.frequency;
      src.connect(filter);
      filter.connect(env);
    } else {
      src = c.createOscillator();
      src.type = w;
      freq = src.frequency;
      src.connect(env);
    }
    freq.setValueAtTime(f,t);
    if (to!==f) freq.exponentialRampToValueAtTime(to,end);
    const g = env.gain;
    g.setValueAtTime(0,t);
    g.linearRampToValueAtTime(v,t+a);
    g.exponentialRampToValueAtTime(v*.12,t+a+(d-a)*.62);
    g.linearRampToValueAtTime(0,end);
    env.connect(this._bus);
    const x = {src,filter,env,priority,end};
    this._voices.add(x);
    src.onended = () => this._drop(x);
    if (filter) src.start(t,Math.random()*(1-d)*.96);
    else src.start(t);
    src.stop(end+.003);
  }

  // 기존 범용 호출부도 보존
  _tone(freq,dur,type='sine',gain=.18,slideTo=null) {
    if (!(freq>0 && dur>0 && gain>0) || !Number.isFinite(freq+dur+gain)) return;
    const w = ['sine','triangle','square','sawtooth'].includes(type) ? type : 'sine';
    const to = Number.isFinite(slideTo) && slideTo>0 ? slideTo : freq;
    this._play('_tone',[tone(freq,Math.max(.01,dur),clamp(gain,.0001,.3),0,to,w)]);
  }
  // 기존 호출부
  target() { this._play('target',[
    tone(590,.115,.125,0,784),air(1800,.04,.065)
  ]); }
  hit() { this._play('hit',[
    ...wood(280,.12),tone(138,.11,.082,0,92)
  ],1,75); }
  tick() { this._play('tick',[tone(910,.044,.062,0,840)],0); }
  rep() { this._play('rep',wood(490,.105),0); }
  start() { this._play('start',run([392,494,587],.078),2,240); }
  end() { this._play('end',[
    tone(587,.20,.095),tone(392,.35,.12,.11),air(1600,.24,.063,0,620)
  ],2,350); }
  go() { this._play('go',[
    tone(784,.16,.135),tone(1175,.13,.057),air(2400,.055,.06)
  ],2,180); }
  fail() { this._play('fail',[
    tone(330,.145,.082,0,294),tone(247,.23,.072,.095)
  ],1,220); }
  deke() { this._play('deke',[
    air(720,.17,.16,0,3100,.85,.021),tone(392,.09,.047,.02,587)
  ],1,85); }
  combo() { this._play('combo',run([587,880],.052,.092),1,85); }
  heal() { this._play('heal',[
    tone(440,.29,.084,0,494,'sine',.035),tone(659,.32,.065,.07)
  ],1,160); }
  beam() { this._play('beam',[
    air(3300,.18,.115,0,650),tone(784,.135,.066,0,220,'triangle')
  ],1,90); }

  // UI 및 플레이
  uiMove() { this._play('uiMove',[tone(530,.055,.048,0,480)],0,90); }
  uiConfirm() { this._play('uiConfirm',[
    tone(494,.09,.078),tone(740,.15,.088,.056)
  ],2,160); }
  countdown(n) {
    const f = [659,587,523][index(n,3)];
    this._play('countdown',[tone(f,.12,.11),...wood(330,.065)],2,120);
  }
  coin() { this._play('coin',[
    tone(988,.09,.082),tone(1319,.14,.067,.034),tone(2630,.068,.017,.034)
  ]); }
  gate() { this._play('gate',[
    air(2600,.16,.13,0,760,.9,.015),tone(659,.125,.095,.033,784)
  ]); }
  comboStep(n) {
    const i = index(n,20);
    this._play('comboStep',[tone(SCALE[i],.106,.102-i*.0019)],0);
  }
  feverStart() { this._play('feverStart',[
    ...horn(),...run([587,740,880],.072,.087),air(620,.33,.12,0,2600,1,.065)
  ],2,550); }
  feverPulse() { this._play('feverPulse',[
    tone(185,.098,.092,0,110),air(2100,.04,.057)
  ],0,95); }
  feverEnd() { this._play('feverEnd',[
    air(2700,.30,.102,0,550),tone(587,.17,.076),tone(392,.24,.077,.09)
  ],2,280); }
  softMiss() { this._play('softMiss',[
    tone(247,.115,.059,0,210,'sine',.012),air(730,.082,.048)
  ],0,130); }

  // 보상. star(1), star(2), star(3)은 별이 찍히는 프레임마다 한 번 호출
  star(i) {
    const k = index(i,3), f = [587,740,880][k], v = .083+.023*k;
    this._play('star',[
      tone(f,.24+k*.073,v),tone(f*2,.16+k*.04,v*.29,.012),
      ...(k===2 ? [tone(1175,.31,.06,.074)] : [])
    ],3,80);
  }
  record() { this._play('record',[
    ...horn(),...crowd(),...run([784,988,1175],.088,.084)
  ],3,800); }
  levelUp() { this._play('levelUp',[
    ...run([392,494,587,784,988],.084),tone(392,.40,.072,.336)
  ],3,750); }
  badge() { this._play('badge',[
    ...wood(670,.075),tone(880,.24,.088,.043),tone(1767,.19,.026,.052)
  ],3,300); }
  stamp() { this._play('stamp',[
    ...wood(195,.145),air(880,.11,.17,0,360),tone(118,.139,.095,0,76)
  ],2,220); }
  missionDone() { this._play('missionDone',[
    ...run([494,587,784],.066,.092),tone(988,.21,.042,.132)
  ],3,430); }
}