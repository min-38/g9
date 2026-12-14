import {
  LoopOnce,
  LoopRepeat,
  type AnimationAction,
  type AnimationClip,
  type AnimationMixer,
} from "three";

/** 상태가 바뀔 때 섞는 시간 (s). 문서에 값 없음 */
const BLEND = 0.2;

/** 재생할 클립. seq가 바뀌면 once 클립을 처음부터 다시 재생 */
export interface AnimRequest {
  name: string;
  seq: number;
  /** 한 번 재생하고 마지막 자세 유지 */
  once: boolean;
}

/**
 * 클립 가중치를 직접 섞는다. three의 crossFadeTo는 섞는 도중 방향이 바뀌면
 * 가중치를 1·0에서 다시 시작해서 자세가 튐(상승↔부유를 짧게 반복할 때)
 */
export function createAnimator(mixer: AnimationMixer, clips: AnimationClip[]) {
  const weights = new Map<AnimationAction, number>();
  let target: AnimationAction | null = null;
  let last: AnimRequest | null = null;

  return {
    play(req: AnimRequest) {
      if (last && last.name === req.name && (!req.once || last.seq === req.seq))
        return;
      last = { ...req };
      const clip = clips.find((c) => c.name === req.name);
      if (!clip) return; // 클립이 없으면 하던 동작을 계속함
      const action = mixer.clipAction(clip);
      // 아직 섞이는 중인 반복 클립은 이어서 재생. 새로 들어오거나 once면 처음부터
      if (req.once || !weights.has(action)) {
        action.reset();
        action.setLoop(req.once ? LoopOnce : LoopRepeat, Infinity);
        action.clampWhenFinished = req.once;
        action.play();
      }
      if (!weights.has(action)) weights.set(action, target ? 0 : 1);
      target = action;
    },
    update(delta: number) {
      const k = delta / BLEND;
      let sum = 0;
      for (const [a, w] of weights) {
        const next = a === target ? Math.min(1, w + k) : Math.max(0, w - k);
        if (next === 0) {
          a.stop();
          weights.delete(a);
        } else {
          weights.set(a, next);
          sum += next;
        }
      }
      // 합이 1이 아니면 기본 자세가 섞여 들어가므로 정규화
      for (const [a, w] of weights) a.setEffectiveWeight(w / sum);
      mixer.update(delta);
    },
  };
}
