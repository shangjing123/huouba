import { browserAPISettings } from '../config/APISettingsStore.js';

export class APISettings {
  constructor() {
    this.store = browserAPISettings();
    this.el = document.createElement('dialog');
    this.el.className = 'api-settings';
    this.el.setAttribute('aria-labelledby', 'api-settings-title');
    this.el.innerHTML = `<form class="api-form">
      <div class="api-heading"><div><span>供后续模型接入使用</span><h2 id="api-settings-title">API 设置</h2></div><button type="button" class="api-close" aria-label="关闭 API 设置">×</button></div>
      <p class="api-explainer">这是预留配置入口。当前体感识别与基础对战不需要 API Key，保存配置不会发起模型请求。</p>
      <label for="api-base-url">接口地址 <small>可留空</small></label><input id="api-base-url" name="baseURL" type="url" placeholder="https://你的服务地址/v1" autocomplete="off" spellcheck="false">
      <label for="api-key">API Key</label><div class="api-secret"><input id="api-key" name="apiKey" type="password" placeholder="填写你自己的 API Key" autocomplete="off" spellcheck="false" autocapitalize="none"><button class="api-toggle" type="button" aria-label="显示 API Key" aria-pressed="false">显示</button></div>
      <label for="api-model">模型名称 <small>可留空</small></label><input id="api-model" name="model" placeholder="后续要接入的模型名称" autocomplete="off" spellcheck="false">
      <label class="api-remember"><input type="checkbox" name="remember">在此浏览器记住配置</label>
      <p class="api-storage-note">默认仅保留在当前标签页会话。勾选后保存在本浏览器；不会写入 GitHub 仓库或发送给其他玩家。</p>
      <p class="api-feedback" role="status" aria-live="polite"></p>
      <div class="api-actions"><button type="button" class="api-clear">清除配置</button><button type="submit" class="api-save">保存配置</button></div>
    </form>`;
    document.body.append(this.el);
    this.form = this.el.querySelector('form');
    this.el.querySelector('.api-close').onclick = () => this.el.close();
    this.el.querySelector('.api-toggle').onclick = () => {
      const reveal = this.form.elements.apiKey.type === 'password';
      this.form.elements.apiKey.type = reveal ? 'text' : 'password';
      const button = this.el.querySelector('.api-toggle');
      button.textContent = reveal ? '隐藏' : '显示';
      button.setAttribute('aria-label', reveal ? '隐藏 API Key' : '显示 API Key');
      button.setAttribute('aria-pressed', String(reveal));
    };
    this.form.onsubmit = event => {
      event.preventDefault();
      try {
        const fields = this.form.elements;
        this.store.save({ apiKey: fields.apiKey.value, baseURL: fields.baseURL.value, model: fields.model.value }, fields.remember.checked);
        this.feedback('已保存配置；尚未接入模型调用。');
      } catch (error) { this.feedback(error.message); }
    };
    this.el.querySelector('.api-clear').onclick = () => {
      try { this.store.clear(); this.form.reset(); this.mask(); this.feedback('已清除配置。'); }
      catch (error) { this.feedback(error.message); }
    };
    this.el.addEventListener('close', () => { this.form.elements.apiKey.value = ''; this.mask(); });
  }
  feedback(message) { this.el.querySelector('.api-feedback').textContent = message; }
  mask() {
    this.form.elements.apiKey.type = 'password';
    const toggle = this.el.querySelector('.api-toggle');
    toggle.textContent = '显示'; toggle.setAttribute('aria-label', '显示 API Key'); toggle.setAttribute('aria-pressed', 'false');
  }
  open() {
    const value = this.store.read(), fields = this.form.elements;
    fields.apiKey.value = value.apiKey; fields.baseURL.value = value.baseURL; fields.model.value = value.model; fields.remember.checked = value.remember;
    this.mask(); this.feedback('');
    if (!this.el.open) this.el.showModal();
  }
}
