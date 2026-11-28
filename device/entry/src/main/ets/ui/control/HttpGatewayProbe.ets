import { http } from '@kit.NetworkKit';
import { GatewayProbe } from './AgentControl';

const TIMEOUT_MS = 3000;

export class HttpGatewayProbe implements GatewayProbe {
  async reachable(gateway: string): Promise<boolean> {
    const request = http.createHttp();
    try {
      const options: http.HttpRequestOptions = {
        method: http.RequestMethod.GET,
        connectTimeout: TIMEOUT_MS,
        readTimeout: TIMEOUT_MS,
        usingCache: false
      };
      const response = await request.request(`${gateway}/api/health`, options);
      return response.responseCode === 200;
    } catch (err) {
      return false;
    } finally {
      request.destroy();
    }
  }
}
