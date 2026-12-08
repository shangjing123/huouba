export const API_SETTINGS_KEY = 'huouba:api-settings:v1';

export function normalizeAPISettings(value) {
  const apiKey = String(value.apiKey || '').trim();
  const model = String(value.model || '').trim();
  let baseURL = String(value.baseURL || '').trim();
  if (apiKey.length > 4096 || /[\r\n\0]/.test(apiKey)) throw new Error('API Key 格式不正确');
  if (model.length > 160) throw new Error('模型名称过长');
  if (baseURL) {
    let url;
    try { url = new URL(baseURL); } catch { throw new Error('请填写完整的 HTTPS 接口地址'); }
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password || url.search || url.hash) {
      throw new Error('接口地址需使用 HTTPS（本机服务可用 HTTP），且不包含密码或查询参数');
    }
    baseURL = url.href.replace(/\/$/, '');
  }
  return { apiKey, baseURL, model };
}

// Configuration only: this module does not fetch, log, or synchronize credentials.
export class APISettingsStore {
  constructor({ session, local } = {}) { this.session = session; this.local = local; }
  read() {
    for (const [storage, remember] of [[this.session, false], [this.local, true]]) {
      try {
        const raw = storage?.getItem(API_SETTINGS_KEY);
        if (raw) return { ...normalizeAPISettings(JSON.parse(raw)), remember };
      } catch { /* Broken or unavailable browser storage must not prevent playing. */ }
    }
    return { apiKey: '', baseURL: '', model: '', remember: false };
  }
  save(value, remember = false) {
    const clean = normalizeAPISettings(value);
    const target = remember ? this.local : this.session;
    if (!target) throw new Error('当前浏览器无法保存配置，请检查浏览器存储权限');
    try {
      target.setItem(API_SETTINGS_KEY, JSON.stringify(clean));
      (remember ? this.session : this.local)?.removeItem(API_SETTINGS_KEY);
    } catch { throw new Error('配置未能完整保存，请检查浏览器存储权限'); }
    return { configured: Boolean(clean.apiKey), remember };
  }
  clear() {
    try { this.session?.removeItem(API_SETTINGS_KEY); this.local?.removeItem(API_SETTINGS_KEY); }
    catch { throw new Error('无法清除浏览器配置，请检查浏览器存储权限'); }
  }
}

export function browserAPISettings() {
  let session, local;
  try { session = window.sessionStorage; } catch {}
  try { local = window.localStorage; } catch {}
  return new APISettingsStore({ session, local });
}
