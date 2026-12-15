// 외부 API(CelesTrak·NASA GIBS) 호출 공통. docs/tech/external-apis.md
/** 상위 서버가 응답하지 않으면 이 시간 뒤 끊고 503 */
export const UPSTREAM_TIMEOUT_MS = 10_000;
/** 실패한 요청은 이 시간 동안 다시 묻지 않음. 막힌 뒤 계속 요청하면 CelesTrak이 IP를 차단함 */
export const UPSTREAM_RETRY_MS = 15 * 60_000;

/** 키별로 실패 시각을 기억해 retryMs 안에는 run을 부르지 않고 바로 던짐 */
export function retryGuard(
  retryMs = UPSTREAM_RETRY_MS,
  now = () => Date.now(),
) {
  const failedAt = new Map<string, number>();
  return async function guarded<T>(
    key: string,
    run: () => Promise<T>,
  ): Promise<T> {
    if (now() - (failedAt.get(key) ?? -Infinity) < retryMs)
      throw new Error(`${key}: retry later`);
    try {
      return await run();
    } catch (e) {
      failedAt.set(key, now());
      throw e;
    }
  };
}
