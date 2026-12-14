import type { AnimationClip, Object3D } from "three";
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
    p = fetch(url, { method: "HEAD" }).then(async (res) => {
      if (!res.ok) return null;
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const { scene, animations } = await loader.loadAsync(url);
      return { scene, animations };
    });
    cache.set(name, p);
  }
  return p;
}
