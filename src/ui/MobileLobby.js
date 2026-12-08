import { getSchool } from '../render/CosplayRenderer.js';

export class MobileLobby {
  constructor() {
    this.sidebar = document.querySelector('.sidebar');
    this.workspace = document.querySelector('.workspace');
    this.toolbar = document.createElement('div');
    this.toolbar.className = 'mobile-lobby';
    this.toolbar.innerHTML = '<div><span id="mobile-mode">单人练习</span><strong id="mobile-world">武道气功</strong></div><button class="secondary" id="mobile-settings" aria-haspopup="dialog">流派 / 联机 <span>☰</span></button>';
    document.querySelector('.arena-shell').prepend(this.toolbar);
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'mobile-settings';
    this.dialog.setAttribute('aria-labelledby', 'mobile-settings-title');
    this.dialog.innerHTML = '<div class="mobile-settings-head"><h2 id="mobile-settings-title">对战设置</h2><button class="icon-btn" aria-label="关闭对战设置">×</button></div><div class="mobile-settings-body"></div><div class="mobile-settings-foot"><button class="primary">回到擂台</button></div>';
    document.body.append(this.dialog);
    this.toolbar.querySelector('button').onclick = () => this.dialog.showModal();
    this.dialog.querySelectorAll('button').forEach(button => button.onclick = () => this.dialog.close());
    this.media = matchMedia('(max-width: 760px), (max-width: 1050px) and (max-height: 500px)');
    this.media.addEventListener('change', () => this.mount());
    this.mount();
  }
  mount() {
    if (this.media.matches) this.dialog.querySelector('.mobile-settings-body').append(this.sidebar);
    else { this.dialog.close(); this.workspace.prepend(this.sidebar); }
  }
  update(mode, school) {
    this.toolbar.querySelector('#mobile-mode').textContent = mode === 'ai' ? '单人练习' : '双人联机';
    this.toolbar.querySelector('#mobile-world').textContent = getSchool(school).name;
  }
}
