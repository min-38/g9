import { AnimationUtils, type AnimationClip, type Object3D } from "three";
import { CLIP_FPS, STUDY_EXIT_FRAME } from "@g9/shared";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export interface LoadedModel {
  scene: Object3D;
  animations: AnimationClip[];
}

const cache = new Map<string, Promise<LoadedModel | null>>();

/**
 * public/models/{name}.glb가 있으면 그 장면과 애니메이션을, 없으면 null(임시 모델을 쓰라는 뜻)을 준다.
 * shortcut: Draco 압축 glb는 못 읽음(디코더 파일 호스팅 필요), Codex가 Draco로 내보내면 DRACOLoader 추가
 */
export function loadModel(name: string): Promise<LoadedModel | null> {
  let p = cache.get(name);
  if (!p) {
    const url = `/models/${name}.glb`;
    // GET 한 번으로 받음. 없으면(404) 임시 모델, 파일이 있는데 파싱이 실패하면 오류를 그대로 던짐
    p = fetch(url).then(async (res) => {
      if (!res.ok) return null;
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const { scene, animations } = await loader.parseAsync(
        await res.arrayBuffer(),
        "/models/",
      );
      // 공부 자세에서 손을 거두는 마무리 구간. 재생 중인 sit_study와 섞으려면 따로 된 클립이어야 함
      // 시작 프레임 - 0.5: float32 키 시간 x fps가 정수보다 조금 작게 나옴
      const study = animations.find((c) => c.name === "sit_study");
      if (study)
        animations.push(
          AnimationUtils.subclip(
            study,
            "sit_study_exit",
            STUDY_EXIT_FRAME - 0.5,
            Infinity,
            CLIP_FPS,
          ),
        );
      return { scene, animations };
    });
    cache.set(name, p);
  }
  return p;
}
