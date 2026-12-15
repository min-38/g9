// 저사양 모드. docs/tech/architecture.md '성능 기준': 그림자 끄기, 파티클·위성 수 줄이기, 렌더 해상도 낮추기
// shortcut: 지금은 위성 수만 따르고 디버그 패널(quality.low)에서만 켬. 설정 화면이 생기면 거기로 옮김
// maxFps·maxDpr: 렌더 상한(G9-57). 열람실에 오래 켜 둬도 화면 주사율·레티나 해상도를 그대로 따라가지 않게
export const quality = { low: false, maxFps: 60, maxDpr: 1.5 };
