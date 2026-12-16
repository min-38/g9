// 렌더 상한과 저사양 모드 해상도. docs/tech/architecture.md '성능 기준'
// 저사양 모드(그림자 끄기, 파티클·위성 수 줄이기, 렌더 해상도 낮추기)를 켜는 값은 설정 탭의 prefs.lowQuality(g9.prefs, G9-59)
// maxFps·maxDpr: 렌더 상한(G9-57). 열람실에 오래 켜 둬도 화면 주사율·레티나 해상도를 그대로 따라가지 않게
// lowDpr: 저사양 모드의 기기 픽셀 비율 상한(G9-59). 1배 화면에서도 픽셀 수가 줄게 1보다 작게
export const quality = { maxFps: 60, maxDpr: 1.5, lowDpr: 0.75 };
