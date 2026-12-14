"use client";

import { Canvas } from "@react-three/fiber";

export default function Scene() {
  return (
    <Canvas camera={{ position: [0, 6, 10], fov: 50 }}>
      <color attach="background" args={["#000"]} />
      <ambientLight intensity={0.3} />
      <directionalLight position={[10, 20, 5]} intensity={2} />
      {/* 테스트용 바닥 평면. G9-3에서 지형으로 바뀜 */}
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#9a948a" />
      </mesh>
    </Canvas>
  );
}
