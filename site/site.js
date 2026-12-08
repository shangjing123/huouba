import { APISettings } from './shared/ui/APISettings.js';
const settings = new APISettings();
document.querySelectorAll('.api-open').forEach(button => button.addEventListener('click', () => settings.open()));
